import * as L from './logic.js';

const { capacity, goal, strikes: maxStrikes } = L.config;
const T = {
  title: 'Cache Hit',
  goal: `Serve all ${goal} requests.`,
  how: ['Requests arrive at the top. A key already in the cache is a hit: nothing to do.', 'On a miss the cache is full. Tap the coldest key, the one used longest ago, to evict it. Keys: 1 to 4.', 'Evict the wrong key 3 times, or wait too long on a miss, and the run ends.'],
  start: 'Tap to start', again: 'Play again', best: 'Best',
  win: 'All requests served', thrash: 'Cache thrashing', timeout: '504 Gateway Timeout',
  lesson: {
    win: 'You just ran an LRU cache. A hit makes a key the most recent. A miss evicts the least recently used key.',
    thrash: 'You evicted keys that were still in use, so they miss again. LRU evicts the key used longest ago.',
    timeout: 'A miss waited too long. On a miss, evict the least recently used key and load the new one.',
  },
  code: `if key in cache:\n  cache.move_to_end(key)\nelse:\n  if len(cache) == ${capacity}:\n    cache.popitem(last=False)\n  cache[key] = load(key)`,
};
const C = { bg: '#0c1618', bg2: '#13262a', line: '#234349', text: '#f1f7f7', dim: '#93b1b5', ink: '#0c1618', hot: '#5ee6d0', ok: '#3ddc84', warn: '#ff5d73' };
const HEAT = [1, 0.6, 0.32, 0.12];

const canvas = document.getElementById('game'), g = canvas.getContext('2d');
const ui = { card: document.getElementById('card'), title: document.getElementById('card-title'), sub: document.getElementById('card-sub'), how: document.getElementById('card-how'), code: document.getElementById('card-code'), btn: document.getElementById('start'), hud: document.getElementById('hud'), mute: document.getElementById('mute') };
const STORE = 'cache-hit-best';
const ctx = { tick: 0, now: 0 };
let state = L.setup(ctx, ['player-1']), running = false, lastEvent = 0, endedAt = 0;
try { state.best = +localStorage.getItem(STORE) || 0; } catch {}

let scale = 1, ox = 0, oy = 0, dpr = 1;
function resize() {
  dpr = Math.min(2, devicePixelRatio || 1);
  canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
  scale = Math.min(canvas.width / L.config.W, canvas.height / L.config.H);
  ox = (canvas.width - L.config.W * scale) / 2; oy = (canvas.height - L.config.H * scale) / 2;
}
addEventListener('resize', resize); resize();
const sx = x => ox + x * scale, sz = z => oy + z * scale;

const SLOT = { x: [0.6, 4.65], z: [5.5, 8.5], w: 3.75, h: 2.7 };
const slotRect = i => ({ x: SLOT.x[i % 2], z: SLOT.z[i >> 1], w: SLOT.w, h: SLOT.h });

function send(action) {
  ctx.now = ctx.tick * 1000 / L.meta.tickRate;
  if (L.validateAction(state, state.selfId, action, ctx)) state = L.applyAction(state, state.selfId, action, ctx);
}
function begin() {
  if (!running) { running = true; ui.card.hidden = true; audio.unlock(); }
  else if (state.result && !ui.card.hidden && performance.now() - endedAt >= 1000) { send({ type: 'restart' }); lastEvent = 0; ui.card.hidden = true; }
}
addEventListener('keydown', e => {
  if (e.repeat) return;
  if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); return begin(); }
  const digit = /^(?:Digit|Numpad)([1-4])$/.exec(e.code);
  if (digit && running) send({ type: 'evict', slot: digit[1] - 1 });
});
canvas.addEventListener('pointerdown', e => {
  if (!running || state.result) return begin();
  const x = (e.clientX * dpr - ox) / scale, z = (e.clientY * dpr - oy) / scale;
  for (let i = 0; i < capacity; i++) {
    const r = slotRect(i);
    if (x >= r.x && x <= r.x + r.w && z >= r.z && z <= r.z + r.h) send({ type: 'evict', slot: i });
  }
});
ui.card.addEventListener('click', begin);
ui.mute.addEventListener('click', () => { audio.muted = !audio.muted; ui.mute.setAttribute('aria-pressed', audio.muted); });

const fx = { shake: 0, flash: 0, wrong: 0, glow: Array(capacity).fill(0), bad: Array(capacity).fill(0), last: null };
const audio = { ctx: null, muted: false,
  unlock() { try { this.ctx ??= new (window.AudioContext || window.webkitAudioContext)(); this.ctx.resume(); } catch {} },
  blip(freq, dur = 0.08, type = 'square', gain = 0.06, slide = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime, o = this.ctx.createOscillator(), v = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    v.gain.setValueAtTime(gain, t); v.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(v).connect(this.ctx.destination); o.start(t); o.stop(t + dur);
  } };
function onEvent(e) {
  if (e.kind === 'hit') { fx.last = { text: `GET ${e.key}`, note: 'HIT', color: C.ok, life: 1 }; fx.glow[e.slot] = 1; audio.blip(660, 0.07, 'triangle', 0.07); }
  if (e.kind === 'fill') { fx.last = { text: `GET ${e.key}`, note: 'MISS: cached in a free slot', color: C.dim, life: 1 }; fx.glow[e.slot] = 1; audio.blip(330, 0.07, 'sine', 0.05); }
  if (e.kind === 'miss') audio.blip(240, 0.12, 'square', 0.05);
  if (e.kind === 'evict') { fx.last = { text: `GET ${e.key}`, note: 'evicted the coldest key', color: C.ok, life: 1 }; fx.glow[e.slot] = 1; audio.blip(520, 0.1, 'triangle', 0.09, 200); }
  if (e.kind === 'wrong') { fx.wrong = 1; fx.bad[e.slot] = 1; fx.shake = 12; fx.flash = 1; audio.blip(150, 0.25, 'sawtooth', 0.09, -80); navigator.vibrate?.(60); }
  if (e.kind === 'timeout') { fx.shake = 16; fx.flash = 1; audio.blip(120, 0.5, 'sawtooth', 0.09, -70); }
  if (e.kind === 'win') audio.blip(880, 0.5, 'triangle', 0.09, 500);
  if (e.kind === 'win' || e.kind === 'thrash' || e.kind === 'timeout') {
    endedAt = performance.now(); state.best = Math.max(state.best, state.served); try { localStorage.setItem(STORE, state.best); } catch {}
    ui.title.textContent = T[e.kind]; ui.sub.textContent = `${T.lesson[e.kind]} ${state.served}/${goal} served. ${T.best} ${state.best}.`;
    ui.code.textContent = T.code; ui.code.hidden = false; ui.how.hidden = true; ui.btn.textContent = T.again; ui.card.hidden = false;
  }
}

const step = 1000 / L.meta.tickRate; let acc = 0, last = performance.now(), frames = 0, fps = 0, fpsT = last;
function frame(now) {
  const dt = Math.min(100, now - last); last = now; frames++;
  if (now - fpsT > 1000) { fps = frames; frames = 0; fpsT = now; }
  if (running && !state.result) {
    acc += dt;
    while (acc >= step && !state.result) { acc -= step; ctx.tick++; ctx.now = ctx.tick * step; state = L.applyAction(state, null, { type: 'tick' }, ctx); }
  }
  for (const e of state.events) if (e.id > lastEvent) { lastEvent = e.id; onEvent(e); }
  draw(); requestAnimationFrame(frame);
}

function label(text, x, z, size, color, weight = 700) {
  g.font = `${weight} ${Math.round(size * scale)}px ui-monospace,Consolas,monospace`;
  g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, sx(x), sz(z));
}
function box(x, z, w, h, r = 0.22) { g.beginPath(); g.roundRect(sx(x), sz(z), w * scale, h * scale, r * scale); }

function draw() {
  const { W, H } = L.config, u = scale;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = C.bg; g.fillRect(0, 0, canvas.width, canvas.height);
  const s = fx.shake > 0.3 ? fx.shake * dpr : 0; fx.shake *= 0.85; g.translate((Math.random() - .5) * s, (Math.random() - .5) * s);
  const grad = g.createLinearGradient(0, oy, 0, oy + H * u); grad.addColorStop(0, C.bg2); grad.addColorStop(1, C.bg);
  g.fillStyle = grad; g.fillRect(ox, oy, W * u, H * u);

  const p = state.pending;
  label('request', W / 2, 1.9, 0.34, C.dim, 500);
  box(1, 2.3, 7, 1.9); g.fillStyle = C.bg; g.fill(); g.strokeStyle = p ? C.warn : C.line; g.lineWidth = Math.max(1, 0.06 * u); g.stroke();
  if (p) {
    label(`GET ${p.key}`, W / 2, 2.95, 0.62, C.text, 800);
    label(fx.wrong > 0.05 ? 'wrong: that key was used more recently' : 'MISS: tap the coldest key', W / 2, 3.7, fx.wrong > 0.05 ? 0.3 : 0.34, C.warn); fx.wrong *= 0.985;
    const left = Math.max(0, 1 - (state.tick - p.born) / p.patience);
    box(1, 4.35, 7 * left, 0.16, 0.08); g.fillStyle = C.warn; g.fill();
  } else if (fx.last) {
    g.globalAlpha = Math.max(0.25, fx.last.life); fx.last.life -= 0.02;
    label(fx.last.text, W / 2, 2.95, 0.62, C.text, 800); label(fx.last.note, W / 2, 3.7, 0.34, fx.last.color); g.globalAlpha = 1;
  } else label('waiting', W / 2, 3.25, 0.4, C.dim, 500);

  label(`cache: holds ${capacity} keys`, W / 2, 5.05, 0.34, C.dim, 500);
  const order = state.slots.map((slot, i) => i).sort((a, b) => state.slots[b].used - state.slots[a].used);
  for (let i = 0; i < capacity; i++) {
    const r = slotRect(i), slot = state.slots[i], cx = r.x + r.w / 2;
    box(r.x, r.z, r.w, r.h); g.fillStyle = C.bg; g.fill();
    if (!slot) { g.strokeStyle = C.line; g.lineWidth = Math.max(1, 0.05 * u); g.stroke(); label('empty', cx, r.z + r.h / 2, 0.36, C.dim, 500); continue; }
    const rank = order.indexOf(i), age = state.clock - slot.used, dark = rank > 1;
    g.globalAlpha = HEAT[rank]; g.fillStyle = C.hot; g.fill(); g.globalAlpha = 1;
    label(slot.key, cx, r.z + 1.05, 0.56, dark ? C.text : C.ink, 800);
    label(age ? `used ${age} ago` : 'just used', cx, r.z + 1.85, 0.32, dark ? C.dim : C.ink, 600);
    label(String(i + 1), r.x + 0.4, r.z + 0.42, 0.28, dark ? C.dim : C.ink, 500);
    const glow = fx.glow[i], bad = fx.bad[i];
    if (glow > 0.03 || bad > 0.03) { g.globalAlpha = Math.max(glow, bad); g.strokeStyle = bad > glow ? C.warn : C.text; g.lineWidth = 0.14 * u; g.stroke(); g.globalAlpha = 1; }
    fx.glow[i] *= 0.9; fx.bad[i] *= 0.93;
  }
  label('bright = just used, dark = used longest ago', W / 2, 11.75, 0.3, C.dim, 500);

  for (let i = 0; i < maxStrikes; i++) {
    g.beginPath(); g.arc(sx(W / 2 + (i - (maxStrikes - 1) / 2) * 0.9), sz(12.9), 0.26 * u, 0, Math.PI * 2);
    if (i < state.strikes) { g.fillStyle = C.warn; g.fill(); } else { g.strokeStyle = C.line; g.lineWidth = Math.max(1, 0.05 * u); g.stroke(); }
  }
  label(`wrong evictions ${state.strikes}/${maxStrikes}`, W / 2, 13.7, 0.32, state.strikes ? C.warn : C.dim, 500);
  label(`hits ${state.hits}   misses ${state.misses}`, W / 2, 14.4, 0.32, C.dim, 500);

  if (fx.flash > 0.02) { g.fillStyle = `rgba(255,93,115,${fx.flash * 0.35})`; g.fillRect(0, 0, canvas.width, canvas.height); fx.flash *= 0.85; }
  ui.hud.textContent = `${state.served}/${goal} served`;
}

window.__omGame = {
  getState: () => ({ ...state, phase: running ? state.phase : 'ready', players: { [state.selfId]: { ...state.players[state.selfId], y: 0 } }, rules: L.config }),
  getStats: () => ({ fps, drawCalls: 0, triangles: 0, entities: state.slots.length + 1, tick: state.tick }),
  sendAction: a => { if (!running) begin(); send(a); },
  runSelfTests: () => ({
    cacheWithinCapacity: { pass: state.slots.length <= capacity, detail: `${state.slots.length} keys` },
    noDuplicateKeys: { pass: new Set(state.slots.map(slot => slot.key)).size === state.slots.length, detail: state.slots.map(slot => slot.key).join(' ') },
  }),
};
ui.how.replaceChildren(...T.how.map(s => Object.assign(document.createElement('li'), { textContent: s })));
ui.title.textContent = T.title; ui.sub.textContent = T.goal; ui.btn.textContent = T.start; document.title = T.title;
document.documentElement.dataset.orientation = 'portrait';
if (new URLSearchParams(location.search).has('autostart')) begin();
requestAnimationFrame(frame);
import('../../assets/learn.js').then(async m => m.learn({ key: 'cache-hit', tint: C.hot, cards: (await import('./learn.js')).cards })).catch(() => {});
