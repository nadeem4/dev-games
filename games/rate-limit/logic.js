// Rate Limit rules: a token bucket. Deterministic, runs in the browser and in openmotion_game_simulate.
export const meta = { minPlayers: 1, maxPlayers: 1, tickRate: 30, serverTick: true };

const bursts = [4, 6, 5, 8, 6, 9, 7, 5];
export const config = {
  W: 9, H: 16,
  capacity: 5,
  refillTicks: 24,
  strikes: 3,
  queueMax: 10,
  firstWave: 30,
  waveTicks: 144,
  gap: 3,
  bursts,
  goal: bursts.reduce((a, b) => a + b, 0),
};

function place(state) {
  const p = state.players[state.selfId];
  p.x = 2 + state.credit / config.refillTicks; p.z = 9;
}

// credit counts ticks of refill, so one token is refillTicks of credit and the maths stays in integers.
export function setup(ctx, players) {
  const id = players[0] ?? 'player-1';
  const state = { selfId: id, players: { [id]: { id, x: 0, z: 0, connected: true } }, credit: config.capacity * config.refillTicks,
    queue: 0, served: 0, strikes: 0, events: [], phase: 'playing', result: null, best: 0, tick: ctx.tick, serial: 0 };
  place(state);
  return state;
}

export function validateAction(state, playerId, action, ctx) {
  if (!action || typeof action !== 'object' || !state.players[playerId]) return false;
  if (action.type === 'restart') return !!state.result;
  return action.type === 'send' && !state.result && state.queue > 0;
}

function event(state, kind) {
  state.events.push({ id: ++state.serial, kind, tick: state.tick });
  if (state.events.length > 40) state.events.shift();
}
function end(state, result, kind) { state.result = result; state.phase = result; event(state, kind); }

function send(state) {
  if (state.credit < config.refillTicks) {
    state.strikes++; event(state, 'limited');
    if (state.strikes >= config.strikes) end(state, 'loss', 'banned');
    return;
  }
  state.credit -= config.refillTicks; state.queue--; state.served++; event(state, 'ok');
  if (state.served >= config.goal) end(state, 'win', 'win');
}

function arrives(tick) {
  const t = tick - config.firstWave;
  if (t < 0) return false;
  const wave = Math.floor(t / config.waveTicks), offset = t % config.waveTicks;
  return wave < bursts.length && offset % config.gap === 0 && offset / config.gap < bursts[wave];
}

export function applyAction(state, playerId, action, ctx) {
  if (playerId === null && action.type === 'membership') {
    const m = state.players[action.player]; if (m) m.connected = action.connected; return state;
  }
  if (playerId !== null) {
    if (!validateAction(state, playerId, action, ctx)) return state;
    if (action.type === 'restart') { const s = setup(ctx, [playerId]); s.best = Math.max(state.best, state.served); return s; }
    send(state); place(state);
    return state;
  }
  if (action.type !== 'tick' || state.result) return state;
  state.tick = ctx.tick;
  state.credit = Math.min(config.capacity * config.refillTicks, state.credit + 1);
  if (arrives(ctx.tick)) { state.queue++; event(state, 'arrive'); }
  place(state);
  if (state.queue > config.queueMax) end(state, 'loss', 'timeout');
  return state;
}

export function isGameOver(state, ctx) { return { over: !!state.result, winners: state.result === 'win' ? [state.selfId] : [] }; }
export function viewFor(state, playerId, ctx) { return { ...state, rules: config, tickRate: meta.tickRate }; }

// A competent player: sends a waiting request only when a whole token is in the bucket.
export function pilot(state) {
  return state.queue > 0 && state.credit >= config.refillTicks ? { type: 'send' } : null;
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
  return { phase: state.result ?? state.phase, served: state.served, strikes: state.strikes, queue: state.queue, tick: state.tick };
}
