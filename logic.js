// Deploy Day rules: deterministic, runs in the browser and in openmotion_game_simulate.
export const meta = { minPlayers: 1, maxPlayers: 1, tickRate: 30, serverTick: true };

export const config = {
  W: 9, H: 16,
  lanes: [1.5, 4.5, 7.5],
  duration: 75 * 30,
  targetCommits: 20,
  lives: 3,
  spawnEvery: [20, 10],
  fallSpeed: [0.11, 0.2],
  bugShare: [0.35, 0.55],
  bugChase: 0.6,
  hitRange: 0.75,
  hurtGrace: 30,
};

const lerp = (a, b, t) => a + (b - a) * Math.min(1, Math.max(0, t));
function rand(state) {
  let t = (state.seed = (state.seed + 0x6d2b79f5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function newPlayer(id) {
  return { id, lane: 1, x: config.lanes[1], z: config.H - 2.4, connected: true, lives: config.lives, safeUntil: 0 };
}

export function setup(ctx, players) {
  const id = players[0] ?? 'player-1';
  return { selfId: id, players: { [id]: newPlayer(id) }, objects: [], events: [], phase: 'playing', result: null,
    commits: 0, best: 0, tick: ctx.tick, startTick: ctx.tick, nextSpawn: ctx.tick + 20, serial: 0, seed: 20261202 };
}

export function validateAction(state, playerId, action, ctx) {
  if (!action || typeof action !== 'object' || !state.players[playerId]) return false;
  if (action.type === 'restart') return !!state.result;
  if (state.result) return false;
  if (action.type === 'move') {
    const lane = state.players[playerId].lane + action.dir;
    return (action.dir === 1 || action.dir === -1) && lane >= 0 && lane < config.lanes.length;
  }
  return false;
}

function event(state, kind, x, z, extra = {}) {
  state.events.push({ id: ++state.serial, kind, x, z, tick: state.tick, ...extra });
  if (state.events.length > 40) state.events.shift();
}

function spawn(state, p, t) {
  const bug = rand(state) < lerp(config.bugShare[0], config.bugShare[1], t);
  const others = [0, 1, 2].filter(l => l !== p.lane);
  // Bugs chase the rocket's lane and commits never land in it, so standing still cannot win.
  const lane = bug
    ? (rand(state) < config.bugChase ? p.lane : others[Math.floor(rand(state) * 2)])
    : others[Math.floor(rand(state) * 2)];
  state.objects.push({ id: ++state.serial, kind: bug ? 'bug' : 'commit', lane, x: config.lanes[lane], z: -0.6,
    vz: lerp(config.fallSpeed[0], config.fallSpeed[1], t) });
}

export function applyAction(state, playerId, action, ctx) {
  if (playerId === null && action.type === 'membership') {
    const m = state.players[action.player]; if (m) m.connected = action.connected; return state;
  }
  if (playerId !== null) {
    if (!validateAction(state, playerId, action, ctx)) return state;
    if (action.type === 'restart') { const s = setup(ctx, [playerId]); s.best = Math.max(state.best, state.commits); return s; }
    const p = state.players[playerId];
    p.lane += action.dir;
    event(state, 'move', config.lanes[p.lane], p.z);
    return state;
  }
  if (action.type !== 'tick' || state.result) return state;
  state.tick = ctx.tick;
  const p = state.players[state.selfId], t = (ctx.tick - state.startTick) / config.duration;
  p.x += (config.lanes[p.lane] - p.x) * 0.4;
  if (ctx.tick >= state.nextSpawn) {
    spawn(state, p, t);
    state.nextSpawn = ctx.tick + Math.round(lerp(config.spawnEvery[0], config.spawnEvery[1], t));
  }
  for (const o of state.objects) o.z += o.vz;
  state.objects = state.objects.filter(o => {
    const hit = o.lane === p.lane && Math.abs(o.z - p.z) < config.hitRange;
    if (hit && o.kind === 'commit') { state.commits++; event(state, 'pickup', o.x, o.z, { commits: state.commits }); return false; }
    if (hit && o.kind === 'bug' && ctx.tick >= p.safeUntil) { p.lives--; p.safeUntil = ctx.tick + config.hurtGrace; event(state, 'hurt', o.x, o.z); return false; }
    return o.z <= config.H + 1;
  });
  if (state.commits >= config.targetCommits) { state.result = 'win'; state.phase = 'win'; event(state, 'win', p.x, p.z); }
  else if (p.lives <= 0) { state.result = 'loss'; state.phase = 'loss'; event(state, 'loss', p.x, p.z); }
  else if (ctx.tick - state.startTick >= config.duration) { state.result = 'loss'; state.phase = 'loss'; event(state, 'timeout', p.x, p.z); }
  return state;
}

export function isGameOver(state, ctx) { return { over: !!state.result, winners: state.result === 'win' ? [state.selfId] : [] }; }
export function viewFor(state, playerId, ctx) { return { ...state, rules: config, tickRate: meta.tickRate }; }

// A competent player: reads only what is on screen and returns one lane step, or null to hold.
export function pilot(state) {
  const p = state.players[state.selfId];
  const eta = o => (p.z - o.z) / o.vz;
  const unsafe = lane => state.objects.some(o => o.kind === 'bug' && o.lane === lane && eta(o) > -4 && eta(o) < 12);
  const commit = state.objects.filter(o => o.kind === 'commit' && o.z < p.z && eta(o) < 40).sort((a, b) => eta(a) - eta(b))[0];
  let want = p.lane;
  if (commit && !unsafe(commit.lane)) want = commit.lane;
  else if (unsafe(p.lane)) want = [p.lane - 1, p.lane + 1].find(l => l >= 0 && l < 3 && !unsafe(l)) ?? p.lane;
  const dir = Math.sign(want - p.lane);
  if (!dir || unsafe(p.lane + dir)) return null;
  return { type: 'move', dir };
}

export function referenceRoute(playerIndex) {
  const ctx = { tick: 0, now: 0 }; let s = setup(ctx, ['player-1']); const route = [];
  for (let tick = 1; tick <= 6000 && !s.result; tick++) {
    ctx.tick = tick; const a = pilot(s);
    if (a) { route.push({ fromTick: tick, toTick: tick, action: a }); s = applyAction(s, s.selfId, a, ctx); }
    s = applyAction(s, null, { type: 'tick' }, ctx);
  }
  return route.slice(0, 1000);
}

export function summarize(state) {
  const p = state.players[state.selfId];
  return { phase: state.result ?? state.phase, commits: state.commits, lives: p?.lives, tick: state.tick, objects: state.objects.length };
}
