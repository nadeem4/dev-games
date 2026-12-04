// Load Balancer rules: route each request to the server with the fewest connections. Deterministic, runs in the browser and in openmotion_game_simulate.
export const meta = { minPlayers: 1, maxPlayers: 1, tickRate: 30, serverTick: true };

export const config = {
  W: 9, H: 16,
  servers: 3,
  capacity: 4,
  sizes: [90, 180, 330],
  sizeWeights: [40, 30, 30],
  goal: 40,
  strikes: 3,
  firstRequest: 30,
  gap: [22, 14],
  patience: [120, 60],
  seed: 3,
};

const lerp = (range, k) => Math.round(range[0] + (range[1] - range[0]) * k);
const progress = state => Math.min(1, state.routed / config.goal);

function place(state) {
  const p = state.players[state.selfId];
  p.x = 1 + (state.served % 8); p.z = 9;
}

// servers[i] holds the tick at which each open connection finishes.
export function setup(ctx, players) {
  const id = players[0] ?? 'player-1';
  const state = { selfId: id, players: { [id]: { id, x: 0, z: 0, connected: true } }, servers: Array.from({ length: config.servers }, () => []),
    pending: null, nextAt: ctx.tick + config.firstRequest, routed: 0, served: 0, strikes: 0, seed: config.seed,
    events: [], phase: 'playing', result: null, best: 0, tick: ctx.tick, serial: 0 };
  place(state);
  return state;
}

export function leastLoaded(state) {
  let best = 0;
  for (let i = 1; i < state.servers.length; i++) if (state.servers[i].length < state.servers[best].length) best = i;
  return best;
}

export function validateAction(state, playerId, action, ctx) {
  if (!action || typeof action !== 'object' || !state.players[playerId]) return false;
  if (action.type === 'restart') return !!state.result;
  return action.type === 'route' && !state.result && !!state.pending && Number.isInteger(action.server) && action.server >= 0 && action.server < state.servers.length;
}

function event(state, kind, data) {
  state.events.push({ id: ++state.serial, kind, tick: state.tick, ...data });
  if (state.events.length > 40) state.events.shift();
}
function end(state, result, kind) { state.result = result; state.phase = result; event(state, kind); }

function rand(state, n) {
  state.seed = (Math.imul(state.seed, 1103515245) + 12345) & 0x7fffffff;
  return (state.seed >>> 8) % n;
}

function nextRequest(state) {
  let r = rand(state, config.sizeWeights.reduce((a, b) => a + b)), size = 0;
  while (r >= config.sizeWeights[size]) r -= config.sizeWeights[size++];
  state.pending = { size, born: state.tick, patience: lerp(config.patience, progress(state)) };
  event(state, 'request', { size });
}

function route(state, server) {
  const { size } = state.pending;
  state.pending = null; state.routed++;
  state.nextAt = state.tick + lerp(config.gap, progress(state));
  if (state.servers[server].length >= config.capacity) {
    state.strikes++; event(state, 'drop', { server });
    if (state.strikes >= config.strikes) end(state, 'loss', 'overload');
    return;
  }
  state.servers[server].push(state.tick + config.sizes[size]);
  event(state, 'route', { server, size });
}

function finish(state) {
  state.servers.forEach((conns, server) => {
    const open = conns.filter(t => t > state.tick);
    for (let n = conns.length - open.length; n > 0 && !state.result; n--) {
      state.served++; event(state, 'done', { server });
      if (state.served >= config.goal) end(state, 'win', 'win');
    }
    state.servers[server] = open;
  });
}

export function applyAction(state, playerId, action, ctx) {
  if (playerId === null && action.type === 'membership') {
    const m = state.players[action.player]; if (m) m.connected = action.connected; return state;
  }
  if (playerId !== null) {
    if (!validateAction(state, playerId, action, ctx)) return state;
    if (action.type === 'restart') { const s = setup(ctx, [playerId]); s.best = Math.max(state.best, state.served); return s; }
    route(state, action.server); place(state);
    return state;
  }
  if (action.type !== 'tick' || state.result) return state;
  state.tick = ctx.tick;
  finish(state);
  if (!state.result) {
    if (state.pending) { if (ctx.tick - state.pending.born >= state.pending.patience) end(state, 'loss', 'timeout'); }
    else if (state.routed < config.goal && ctx.tick >= state.nextAt) nextRequest(state);
  }
  place(state);
  return state;
}

export function isGameOver(state, ctx) { return { over: !!state.result, winners: state.result === 'win' ? [state.selfId] : [] }; }
export function viewFor(state, playerId, ctx) { return { ...state, rules: config, tickRate: meta.tickRate }; }

// A competent player: routes each request to the server with the fewest open connections.
export function pilot(state) {
  return state.pending ? { type: 'route', server: leastLoaded(state) } : null;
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
  return { phase: state.result ?? state.phase, served: state.served, routed: state.routed, strikes: state.strikes, tick: state.tick };
}
