import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as L from './logic.js';

function play(policy, maxTicks = 4000) {
  const ctx = { tick: 0, now: 0 };
  let s = L.setup(ctx, ['player-1']);
  for (let tick = 1; tick <= maxTicks && !s.result; tick++) {
    ctx.tick = tick;
    s = L.applyAction(s, null, { type: 'tick' }, ctx);
    const a = s.result ? null : policy(s, tick);
    if (a) s = L.applyAction(s, s.selfId, a, ctx);
  }
  return s;
}
function withPending(size = 0) {
  const ctx = { tick: 10, now: 0 };
  const s = L.setup(ctx, ['player-1']);
  s.pending = { size, born: 10, patience: 90 };
  return [s, ctx];
}

test('routing to a server with a free slot takes a slot', () => {
  let [s, ctx] = withPending();
  s = L.applyAction(s, s.selfId, { type: 'route', server: 1 }, ctx);
  assert.deepEqual([s.servers[1].length, s.pending, s.strikes], [1, null, 0]);
});

test('a routed request completes after its size and counts as served', () => {
  let [s, ctx] = withPending(0);
  s = L.applyAction(s, s.selfId, { type: 'route', server: 0 }, ctx);
  ctx.tick += L.config.sizes[0] - 1; s = L.applyAction(s, null, { type: 'tick' }, ctx);
  assert.deepEqual([s.servers[0].length, s.served], [1, 0]);
  ctx.tick++; s = L.applyAction(s, null, { type: 'tick' }, ctx);
  assert.deepEqual([s.servers[0].length, s.served], [0, 1]);
});

test('routing to a full server is a strike and three end the run with 503', () => {
  const s = play(state => (state.pending ? { type: 'route', server: 0 } : null));
  assert.equal(s.result, 'loss');
  assert.equal(s.strikes, L.config.strikes);
  assert.equal(s.events.at(-1).kind, 'overload');
});

test('a request left unrouted times out with 504', () => {
  const s = play(() => null);
  assert.equal(s.result, 'loss');
  assert.equal(s.events.at(-1).kind, 'timeout');
});

test('a player who always routes to the least loaded server wins with no strike', () => {
  const s = play(L.pilot);
  assert.equal(s.result, 'win');
  assert.equal(s.served, L.config.goal);
  assert.equal(s.strikes, 0);
});

test('the same seed gives the same run', () => {
  const a = play(L.pilot), b = play(L.pilot);
  assert.deepEqual(a, b);
});
