import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as L from './logic.js';

function play(policy, maxTicks = 3000) {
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
const send = { type: 'send' };

test('a player who sends only when a token is ready serves every request', () => {
  const s = play(L.pilot);
  assert.equal(s.result, 'win');
  assert.equal(s.served, L.config.goal);
  assert.equal(s.strikes, 0);
});

test('doing nothing lets the queue overflow', () => {
  const s = play(() => null);
  assert.equal(s.result, 'loss');
  assert.equal(s.events.at(-1).kind, 'timeout');
});

test('sending on a blind rhythm gets banned', () => {
  const s = play((state, tick) => (tick % 7 === 0 ? send : null));
  assert.equal(s.result, 'loss');
  assert.equal(s.events.at(-1).kind, 'banned');
});

test('a send with no whole token is rejected and spends nothing', () => {
  const ctx = { tick: 0, now: 0 };
  let s = L.setup(ctx, ['player-1']);
  s.queue = 2; s.credit = L.config.refillTicks - 1;
  s = L.applyAction(s, s.selfId, send, ctx);
  assert.deepEqual([s.served, s.strikes, s.queue, s.credit], [0, 1, 2, L.config.refillTicks - 1]);
});

test('the bucket never holds more than its capacity', () => {
  const ctx = { tick: 0, now: 0 };
  let s = L.setup(ctx, ['player-1']);
  for (let tick = 1; tick <= 25; tick++) { ctx.tick = tick; s = L.applyAction(s, null, { type: 'tick' }, ctx); }
  assert.equal(s.credit, L.config.capacity * L.config.refillTicks);
});
