// Cache Hit rules: a least-recently-used cache. Deterministic, runs in the browser and in openmotion_game_simulate.
export const meta = { minPlayers: 1, maxPlayers: 1, tickRate: 30, serverTick: true };

export const config = {
  W: 9, H: 16,
  capacity: 4,
  keys: ['/user', '/cart', '/feed', '/auth', '/search', '/img', '/pay'],
  goal: 40,
  strikes: 3,
  firstRequest: 30,
  gap: [30, 16],
  patience: [90, 50],
  hitPercent: 60,
  seed: 7,
};

const lerp = (range, k) => Math.round(range[0] + (range[1] - range[0]) * k);
const progress = state => Math.min(1, state.served / config.goal);

function place(state) {
  const p = state.players[state.selfId];
  p.x = 1 + (state.served % 8); p.z = 9;
}

// used holds the number of the request that last touched the slot, so the smallest is the least recently used.
export function setup(ctx, players) {
  const id = players[0] ?? 'player-1';
  const state = { selfId: id, players: { [id]: { id, x: 0, z: 0, connected: true } }, slots: [], clock: 0, pending: null,
    nextAt: ctx.tick + config.firstRequest, served: 0, hits: 0, misses: 0, strikes: 0, seed: config.seed,
    events: [], phase: 'playing', result: null, best: 0, tick: ctx.tick, serial: 0 };
  place(state);
  return state;
}

export function lruSlot(state) {
  let slot = 0;
  for (let i = 1; i < state.slots.length; i++) if (state.slots[i].used < state.slots[slot].used) slot = i;
  return slot;
}

export function validateAction(state, playerId, action, ctx) {
  if (!action || typeof action !== 'object' || !state.players[playerId]) return false;
  if (action.type === 'restart') return !!state.result;
  return action.type === 'evict' && !state.result && !!state.pending && Number.isInteger(action.slot) && action.slot >= 0 && action.slot < state.slots.length;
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

function served(state, kind, data) {
  state.served++; event(state, kind, data);
  state.nextAt = state.tick + lerp(config.gap, progress(state));
  if (state.served >= config.goal) end(state, 'win', 'win');
}

function request(state) {
  const full = state.slots.length === config.capacity;
  if (state.slots.length && rand(state, 100) < (full ? config.hitPercent : 40)) {
    const slot = rand(state, state.slots.length);
    state.slots[slot].used = ++state.clock; state.hits++;
    return served(state, 'hit', { slot, key: state.slots[slot].key });
  }
  const absent = config.keys.filter(k => !state.slots.some(s => s.key === k)), key = absent[rand(state, absent.length)];
  if (full) { state.pending = { key, born: state.tick, patience: lerp(config.patience, progress(state)) }; return event(state, 'miss', { key }); }
  state.slots.push({ key, used: ++state.clock }); state.misses++;
  served(state, 'fill', { slot: state.slots.length - 1, key });
}

function evict(state, slot) {
  if (slot !== lruSlot(state)) {
    state.strikes++; event(state, 'wrong', { slot });
    if (state.strikes >= config.strikes) end(state, 'loss', 'thrash');
    return;
  }
  const key = state.pending.key;
  state.slots[slot] = { key, used: ++state.clock }; state.pending = null; state.misses++;
  served(state, 'evict', { slot, key });
}

export function applyAction(state, playerId, action, ctx) {
  if (playerId === null && action.type === 'membership') {
    const m = state.players[action.player]; if (m) m.connected = action.connected; return state;
  }
  if (playerId !== null) {
    if (!validateAction(state, playerId, action, ctx)) return state;
    if (action.type === 'restart') { const s = setup(ctx, [playerId]); s.best = Math.max(state.best, state.served); return s; }
    evict(state, action.slot); place(state);
    return state;
  }
  if (action.type !== 'tick' || state.result) return state;
  state.tick = ctx.tick;
  if (state.pending) { if (ctx.tick - state.pending.born >= state.pending.patience) end(state, 'loss', 'timeout'); }
  else if (ctx.tick >= state.nextAt) request(state);
  place(state);
  return state;
}

export function isGameOver(state, ctx) { return { over: !!state.result, winners: state.result === 'win' ? [state.selfId] : [] }; }
export function viewFor(state, playerId, ctx) { return { ...state, rules: config, tickRate: meta.tickRate }; }

// A competent player: on a miss, evicts the least recently used key.
export function pilot(state) {
  return state.pending ? { type: 'evict', slot: lruSlot(state) } : null;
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
  return { phase: state.result ?? state.phase, served: state.served, hits: state.hits, misses: state.misses, strikes: state.strikes, tick: state.tick };
}
