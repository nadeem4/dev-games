import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as L from './logic.js';

function play(policy, maxTicks = 4000, watch = () => {}) {
  const ctx = { tick: 0, now: 0 };
  let s = L.setup(ctx, ['player-1']);
  for (let tick = 1; tick <= maxTicks && !s.result; tick++) {
    ctx.tick = tick;
    s = L.applyAction(s, null, { type: 'tick' }, ctx);
    const a = s.result ? null : policy(s, tick);
    if (a) s = L.applyAction(s, s.selfId, a, ctx);
    watch(s);
  }
  return s;
}
function fullCache() {
  const ctx = { tick: 0, now: 0 };
  const s = L.setup(ctx, ['player-1']);
  s.slots = [{ key: '/a', used: 3 }, { key: '/b', used: 1 }, { key: '/c', used: 4 }, { key: '/d', used: 2 }];
  s.clock = 4; s.pending = { key: '/e', born: 0, patience: 90 };
  return [s, ctx];
}

test('a player who always evicts the least recently used key serves every request', () => {
  const s = play(L.pilot);
  assert.equal(s.result, 'win');
  assert.equal(s.served, L.config.goal);
  assert.equal(s.strikes, 0);
});

test('doing nothing lets a miss time out', () => {
  const s = play(() => null);
  assert.equal(s.result, 'loss');
  assert.equal(s.events.at(-1).kind, 'timeout');
});

test('always evicting the same slot ends in thrashing', () => {
  const s = play(state => (state.pending ? { type: 'evict', slot: 0 } : null));
  assert.equal(s.result, 'loss');
  assert.equal(s.events.at(-1).kind, 'thrash');
});

test('evicting the least recently used key replaces it with the requested key', () => {
  let [s, ctx] = fullCache();
  s = L.applyAction(s, s.selfId, { type: 'evict', slot: 1 }, ctx);
  assert.deepEqual([s.slots[1].key, s.pending, s.served, s.strikes], ['/e', null, 1, 0]);
});

test('evicting a more recently used key is a strike and evicts nothing', () => {
  let [s, ctx] = fullCache();
  s = L.applyAction(s, s.selfId, { type: 'evict', slot: 2 }, ctx);
  assert.deepEqual([s.slots[2].key, s.pending.key, s.served, s.strikes], ['/c', '/e', 0, 1]);
});

test('the cache never holds more keys than its capacity or the same key twice', () => {
  play(L.pilot, 4000, s => {
    const keys = s.slots.map(slot => slot.key);
    assert.ok(keys.length <= L.config.capacity);
    assert.equal(new Set(keys).size, keys.length);
  });
});
