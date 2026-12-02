// Call Stack rules: deterministic, runs in the browser and in openmotion_game_simulate.
export const meta = { minPlayers: 1, maxPlayers: 1, tickRate: 30, serverTick: true };

export const config = {
  W: 9, H: 16,
  targetFrames: 12,
  baseWidth: 4.4,
  frameH: 0.8,
  baseZ: 14.2,
  speed: [0.11, 0.24],
  patience: 150,
  snap: 0.12,
  minWidth: 0.05,
};

const lerp = (a, b, t) => a + (b - a) * Math.min(1, Math.max(0, t));

function nextFrame(state, tick) {
  const level = state.stack.length, w = state.stack.at(-1).w, fromLeft = level % 2 === 1;
  state.current = { x: fromLeft ? w / 2 : config.W - w / 2, w, dir: fromLeft ? 1 : -1,
    v: lerp(config.speed[0], config.speed[1], (level - 1) / (config.targetFrames - 1)), born: tick };
  const p = state.players[state.selfId];
  p.x = state.current.x; p.z = config.baseZ - level * config.frameH;
}

export function setup(ctx, players) {
  const id = players[0] ?? 'player-1';
  const state = { selfId: id, players: { [id]: { id, x: 0, z: 0, connected: true } }, stack: [{ x: config.W / 2, w: config.baseWidth }],
    current: null, events: [], phase: 'playing', result: null, frames: 0, best: 0, tick: ctx.tick, serial: 0 };
  nextFrame(state, ctx.tick);
  return state;
}

export function validateAction(state, playerId, action, ctx) {
  if (!action || typeof action !== 'object' || !state.players[playerId]) return false;
  if (action.type === 'restart') return !!state.result;
  return action.type === 'drop' && !state.result;
}

function event(state, kind, extra = {}) {
  state.events.push({ id: ++state.serial, kind, tick: state.tick, ...extra });
  if (state.events.length > 40) state.events.shift();
}
function end(state, result, kind, extra) { state.result = result; state.phase = result; event(state, kind, extra); }

function drop(state, tick) {
  const c = state.current, top = state.stack.at(-1), z = state.players[state.selfId].z;
  if (Math.abs(c.x - top.x) <= config.snap) {
    state.stack.push({ x: top.x, w: c.w });
    event(state, 'place', { x: top.x, z, perfect: true });
  } else {
    const left = Math.max(c.x - c.w / 2, top.x - top.w / 2), right = Math.min(c.x + c.w / 2, top.x + top.w / 2), w = right - left;
    if (w <= config.minWidth) return end(state, 'loss', 'crash', { x: c.x, z, w: c.w });
    const cutW = c.w - w;
    state.stack.push({ x: (left + right) / 2, w });
    event(state, 'place', { x: (left + right) / 2, z, perfect: false, cut: { x: c.x > top.x ? right + cutW / 2 : left - cutW / 2, w: cutW } });
  }
  state.frames++;
  if (state.frames >= config.targetFrames) return end(state, 'win', 'win', { x: top.x, z });
  nextFrame(state, tick);
}

export function applyAction(state, playerId, action, ctx) {
  if (playerId === null && action.type === 'membership') {
    const m = state.players[action.player]; if (m) m.connected = action.connected; return state;
  }
  if (playerId !== null) {
    if (!validateAction(state, playerId, action, ctx)) return state;
    if (action.type === 'restart') { const s = setup(ctx, [playerId]); s.best = Math.max(state.best, state.frames); return s; }
    drop(state, ctx.tick);
    return state;
  }
  if (action.type !== 'tick' || state.result) return state;
  state.tick = ctx.tick;
  const c = state.current, min = c.w / 2, max = config.W - c.w / 2;
  c.x += c.dir * c.v;
  if (c.x >= max) { c.x = max; c.dir = -1; } else if (c.x <= min) { c.x = min; c.dir = 1; }
  state.players[state.selfId].x = c.x;
  if (ctx.tick - c.born >= config.patience) end(state, 'loss', 'timeout', { x: c.x, z: state.players[state.selfId].z, w: c.w });
  return state;
}

export function isGameOver(state, ctx) { return { over: !!state.result, winners: state.result === 'win' ? [state.selfId] : [] }; }
export function viewFor(state, playerId, ctx) { return { ...state, rules: config, tickRate: meta.tickRate }; }

// A competent player: drops when the sliding frame is as close to the stack as one tick allows.
export function pilot(state) {
  const c = state.current, top = state.stack.at(-1);
  return Math.abs(c.x - top.x) <= c.v / 2 + 1e-6 ? { type: 'drop' } : null;
}

// The simulator advances the tick before it applies that tick's inputs; the route is recorded in the same order.
export function referenceRoute(playerIndex) {
  const ctx = { tick: 0, now: 0 }; let s = setup(ctx, ['player-1']); const route = [];
  for (let tick = 1; tick <= 6000 && !s.result; tick++) {
    ctx.tick = tick; s = applyAction(s, null, { type: 'tick' }, ctx);
    const a = s.result ? null : pilot(s);
    if (a) { route.push({ fromTick: tick, toTick: tick, action: a }); s = applyAction(s, s.selfId, a, ctx); }
  }
  return route;
}

export function summarize(state) {
  return { phase: state.result ?? state.phase, frames: state.frames, width: +state.stack.at(-1).w.toFixed(2), tick: state.tick };
}
