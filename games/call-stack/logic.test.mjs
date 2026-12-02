import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as L from './logic.js';

function play(policy, maxTicks = 2500) {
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

test('a skilled player stacks 12 frames', () => {
  const s = play(L.pilot);
  assert.equal(s.result, 'win');
  assert.equal(s.frames, L.config.targetFrames);
});

test('doing nothing times out', () => {
  const s = play(() => null);
  assert.equal(s.result, 'loss');
  assert.equal(s.tick, L.config.patience);
});

test('tapping on a blind rhythm does not win', () => {
  const s = play((state, tick) => (tick % 37 === 0 ? { type: 'drop' } : null));
  assert.equal(s.result, 'loss');
});

test('an off-centre drop keeps only the overlap', () => {
  const ctx = { tick: 0, now: 0 };
  let s = L.setup(ctx, ['player-1']);
  for (let tick = 1; tick <= 10; tick++) { ctx.tick = tick; s = L.applyAction(s, null, { type: 'tick' }, ctx); }
  const offset = Math.abs(s.current.x - s.stack[0].x);
  s = L.applyAction(s, s.selfId, { type: 'drop' }, ctx);
  assert.ok(Math.abs(s.stack[1].w - (L.config.baseWidth - offset)) < 1e-9);
});

test('a drop that misses the stack crashes', () => {
  const ctx = { tick: 0, now: 0 };
  let s = L.setup(ctx, ['player-1']);
  s.stack[0].w = 0.5; s.current.w = 0.5; s.current.x = 0.25;
  s = L.applyAction(s, s.selfId, { type: 'drop' }, ctx);
  assert.equal(s.result, 'loss');
});
