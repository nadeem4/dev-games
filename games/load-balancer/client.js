import * as L from './logic.js';

const { servers, capacity, goal, strikes: maxStrikes, sizes } = L.config;
const NAMES = ['small', 'medium', 'large'];
const T = {
  title: 'Load Balancer',
  goal: `Route all ${goal} requests.`,
  how: ['Requests arrive at the top. Each one holds a connection for a while: small, medium or large.', 'Tap the server with the fewest open connections. Keys: 1 to 3.', 'Send a request to a full server 3 times, or leave one waiting too long, and the run ends.'],
  start: 'Tap to start', again: 'Play again', best: 'Best',
  win: 'All requests served', overload: '503 Service Unavailable', timeout: '504 Gateway Timeout',
  lesson: {
    win: 'You just ran a least-connections balancer. Each request goes to the server with the fewest open connections, so no server fills up.',
    overload: 'You sent a request to a full server. Least connections avoids that: it always picks the server with the most room.',
    timeout: 'A request waited too long. Route each one right away, to the server with the fewest open connections.',
  },
  code: 'server = min(servers, key=lambda s: s.connections)\nserver.connections += 1',
};
const C = { bg: '#0b1220', bg2: '#12203a', line: '#233a5e', text: '#eef4ff', dim: '#8fa6c9', ink: '#0b1220', hot: '#6cb6ff', ok: '#3ddc84', warn: '#ff5d73' };

const canvas = document.getElementById('game'), g = canvas.getContext('2d');
const ui = { card: document.getElementById('card'), title: document.getElementById('card-title'), sub: document.getElementById('card-sub'), how: document.getElementById('card-how'), code: document.getElementById('card-code'), btn: document.getElementById('start'), hud: document.getElementById('hud'), mute: document.getElementById('mute') };
const STORE = 'load-balancer-best';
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

const SRV = { x: [0.3, 3.2, 6.1], z: 5.6, w: 2.6, h: 6.2, slot: 1.1 };
const srvRect = i => ({ x: SRV.x[i], z: SRV.z, w: SRV.w, h: SRV.h });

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
  const digit = /^(?:Digit|Numpad)([1-3])$/.exec(e.code);
  if (digit && running) send({ type: 'route', server: digit[1] - 1 });
});
canvas.addEventListener('pointerdown', e => {
  if (!running || state.result) return begin();
  const x = (e.clientX * dpr - ox) / scale, z = (e.clientY * dpr - oy) / scale;
  for (let i = 0; i < servers; i++) {
    const r = srvRect(i);
    if (x >= r.x && x <= r.x + r.w && z >= r.z && z <= r.z + r.h + 0.8) send({ type: 'route', server: i });
  }
});
ui.card.addEventListener('click', begin);
ui.mute.addEventListener('click', () => { audio.muted = !audio.muted; ui.mute.setAttribute('aria-pressed', audio.muted); });

const fx = { shake: 0, flash: 0, glow: Array(servers).fill(0), bad: Array(servers).fill(0), last: null };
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
  if (e.kind === 'request') audio.blip(240, 0.08, 'square', 0.04);
  if (e.kind === 'route') { fx.last = { text: `${NAMES[e.size]} request`, note: `routed to server ${e.server + 1}`, color: C.ok, life: 1 }; fx.glow[e.server] = 1; audio.blip(520, 0.1, 'triangle', 0.08, 200); }
  if (e.kind === 'done') audio.blip(700, 0.05, 'sine', 0.03);
  if (e.kind === 'drop') { fx.last = { text: '503', note: `server ${e.server + 1} is full`, color: C.warn, life: 1 }; fx.bad[e.server] = 1; fx.shake = 12; fx.flash = 1; audio.blip(150, 0.25, 'sawtooth', 0.09, -80); navigator.vibrate?.(60); }
  if (e.kind === 'timeout') { fx.shake = 16; fx.flash = 1; audio.blip(120, 0.5, 'sawtooth', 0.09, -70); }
  if (e.kind === 'win') audio.blip(880, 0.5, 'triangle', 0.09, 500);
  if (e.kind === 'win' || e.kind === 'overload' || e.kind === 'timeout') {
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
  label(p ? `route within ${Math.ceil((p.patience - (state.tick - p.born)) / L.meta.tickRate)} s` : 'request', W / 2, 1.9, 0.34, p ? C.warn : C.dim, 500);
  box(1, 2.3, 7, 1.9); g.fillStyle = C.bg; g.fill(); g.strokeStyle = p ? C.warn : C.line; g.lineWidth = Math.max(1, 0.06 * u); g.stroke();
  if (p) {
    label(`${NAMES[p.size].toUpperCase()} request`, W / 2, 2.95, 0.58, C.text, 800);
    label(`holds a connection for ${(sizes[p.size] / L.meta.tickRate).toFixed(0)} s`, W / 2, 3.7, 0.32, C.warn);
    const left = Math.max(0, 1 - (state.tick - p.born) / p.patience);
    box(1, 4.35, 7 * left, 0.16, 0.08); g.fillStyle = C.warn; g.fill();
  } else if (fx.last) {
    g.globalAlpha = Math.max(0.25, fx.last.life); fx.last.life -= 0.02;
    label(fx.last.text, W / 2, 2.95, 0.62, C.text, 800); label(fx.last.note, W / 2, 3.7, 0.34, fx.last.color); g.globalAlpha = 1;
  } else label('waiting', W / 2, 3.25, 0.4, C.dim, 500);

  label(`each server holds ${capacity} connections`, W / 2, 5.05, 0.34, C.dim, 500);
  const maxSize = Math.max(...sizes);
  for (let i = 0; i < servers; i++) {
    const r = srvRect(i), conns = state.servers[i], cx = r.x + r.w / 2, full = conns.length >= capacity;
    box(r.x, r.z, r.w, r.h); g.fillStyle = C.bg; g.fill();
    for (let k = 0; k < capacity; k++) {
      const z = r.z + r.h - 0.15 - (k + 1) * SRV.slot;
      box(r.x + 0.2, z, r.w - 0.4, SRV.slot - 0.15, 0.14);
      if (k < conns.length) { g.globalAlpha = 0.3 + 0.7 * Math.min(1, (conns[k] - state.tick) / maxSize); g.fillStyle = C.hot; g.fill(); g.globalAlpha = 1; }
      else { g.strokeStyle = C.line; g.lineWidth = Math.max(1, 0.04 * u); g.stroke(); }
    }
    box(r.x, r.z, r.w, r.h); g.strokeStyle = full ? C.warn : C.line; g.lineWidth = Math.max(1, 0.06 * u); g.stroke();
    label(String(i + 1), cx, r.z + 0.4, 0.34, C.dim, 600);
    label(`${conns.length}/${capacity}`, cx, r.z + r.h + 0.55, 0.5, full ? C.warn : C.text, 800);
    const glow = fx.glow[i], bad = fx.bad[i];
    if (glow > 0.03 || bad > 0.03) { box(r.x, r.z, r.w, r.h); g.globalAlpha = Math.max(glow, bad); g.strokeStyle = bad > glow ? C.warn : C.text; g.lineWidth = 0.14 * u; g.stroke(); g.globalAlpha = 1; }
    fx.glow[i] *= 0.9; fx.bad[i] *= 0.93;
  }
  label('bright = just routed, dim = about to finish', W / 2, 13.0, 0.3, C.dim, 500);

  for (let i = 0; i < maxStrikes; i++) {
    g.beginPath(); g.arc(sx(W / 2 + (i - (maxStrikes - 1) / 2) * 0.9), sz(13.9), 0.26 * u, 0, Math.PI * 2);
    if (i < state.strikes) { g.fillStyle = C.warn; g.fill(); } else { g.strokeStyle = C.line; g.lineWidth = Math.max(1, 0.05 * u); g.stroke(); }
  }
  label(`503 errors ${state.strikes}/${maxStrikes}`, W / 2, 14.7, 0.32, state.strikes ? C.warn : C.dim, 500);

  if (fx.flash > 0.02) { g.fillStyle = `rgba(255,93,115,${fx.flash * 0.35})`; g.fillRect(0, 0, canvas.width, canvas.height); fx.flash *= 0.85; }
  ui.hud.textContent = `${state.served}/${goal} served`;
}

window.__omGame = {
  getState: () => ({ ...state, phase: running ? state.phase : 'ready', players: { [state.selfId]: { ...state.players[state.selfId], y: 0 } }, rules: L.config }),
  getStats: () => ({ fps, drawCalls: 0, triangles: 0, entities: state.servers.flat().length + 1, tick: state.tick }),
  sendAction: a => { if (!running) begin(); send(a); },
  runSelfTests: () => ({
    serversWithinCapacity: { pass: state.servers.every(c => c.length <= capacity), detail: state.servers.map(c => c.length).join(' ') },
    strikesWithinLimit: { pass: state.strikes <= maxStrikes, detail: `${state.strikes}` },
  }),
};
ui.how.replaceChildren(...T.how.map(s => Object.assign(document.createElement('li'), { textContent: s })));
ui.title.textContent = T.title; ui.sub.textContent = T.goal; ui.btn.textContent = T.start; document.title = T.title;
document.documentElement.dataset.orientation = 'portrait';
if (new URLSearchParams(location.search).has('autostart')) begin();
requestAnimationFrame(frame);
import('../../assets/learn.js').then(async m => m.learn({ key: 'load-balancer', tint: C.hot, cards: (await import('./learn.js')).cards })).catch(() => {});
