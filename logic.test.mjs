import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as L from './logic.js';

function play(policy, maxTicks = 2500) {
  const ctx = { tick: 0, now: 0 };
  let s = L.setup(ctx, ['player-1']);
  for (let tick = 1; tick <= maxTicks && !s.result; tick++) {
    ctx.tick = tick;
    const a = policy(s, tick);
    if (a) s = L.applyAction(s, s.selfId, a, ctx);
    s = L.applyAction(s, null, { type: 'tick' }, ctx);
  }
  return s;
}

test('a skilled player ships 20 commits', () => {
  const s = play(L.pilot);
  assert.equal(s.result, 'win');
  assert.equal(s.commits, L.config.targetCommits);
});

test('doing nothing loses inside 2500 ticks', () => {
  const s = play(() => null);
  assert.equal(s.result, 'loss');
  assert.equal(L.isGameOver(s).winners.length, 0);
});

test('a blind left-right rhythm does not win', () => {
  const s = play((state, tick) => (tick % 45 === 0 ? { type: 'move', dir: (tick / 45) % 4 < 2 ? 1 : -1 } : null));
  assert.notEqual(s.result, 'win');
});

test('a move off the edge of the lanes is rejected', () => {
  const ctx = { tick: 1, now: 0 };
  let s = L.setup(ctx, ['player-1']);
  s = L.applyAction(s, s.selfId, { type: 'move', dir: 1 }, ctx);
  assert.equal(L.validateAction(s, s.selfId, { type: 'move', dir: 1 }, ctx), false);
});
