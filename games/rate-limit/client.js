import * as L from './logic.js';

const { capacity, refillTicks, queueMax, goal, strikes: maxStrikes } = L.config;
const perSecond = +(L.meta.tickRate / refillTicks).toFixed(2);
const T = {
  title: 'Rate Limit',
  goal: `Serve all ${goal} requests.`,
  how: ['Requests queue at the top. Tap or press Space to send one.', 'Each send costs one token. The bucket refills slowly, so wait for a whole token.', 'Send with no token and you get a 429 (rejected). Three 429s, or 11 requests waiting, ends the run.'],
  start: 'Tap to start', again: 'Play again', best: 'Best',
  win: 'All requests served', banned: '429 Too Many Requests', timeout: '504 Gateway Timeout',
  lesson: {
    win: 'You just ran a token bucket. Tokens refill at a fixed rate. The bucket size is the largest burst.',
    banned: 'You sent without a token. A token bucket rejects the request; it does not queue it.',
    timeout: 'Requests waited too long. Spend saved tokens on the burst, then send one per refill.',
  },
  code: `tokens = min(${capacity}, tokens + seconds * ${perSecond})\nif tokens >= 1:\n    tokens -= 1\n    send()\nelse:\n    reject(429)`,
};
const C = { bg: '#0f1420', bg2: '#18213a', line: '#2a3656', text: '#f3f5fb', dim: '#9fabc6', ink: '#0f1420', token: '#ffb454', ok: '#3ddc84', warn: '#ff5d73' };

const canvas = document.getElementById('game'), g = canvas.getContext('2d');
const ui = { card: document.getElementById('card'), title: document.getElementById('card-title'), sub: document.getElementById('card-sub'), how: document.getElementById('card-how'), code: document.getElementById('card-code'), btn: document.getElementById('start'), hud: document.getElementById('hud'), mute: document.getElementById('mute') };
const STORE = 'rate-limit-best';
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

function send(action) {
  ctx.now = ctx.tick * 1000 / L.meta.tickRate;
  if (L.validateAction(state, state.selfId, action, ctx)) state = L.applyAction(state, state.selfId, action, ctx);
}
function tap() {
  if (!running) { running = true; ui.card.hidden = true; audio.unlock(); }
  else if (state.result) { if (ui.card.hidden || performance.now() - endedAt < 1000) return; send({ type: 'restart' }); lastEvent = 0; ui.card.hidden = true; }
  else send({ type: 'send' });
}
addEventListener('keydown', e => {
  if (e.code !== 'Space' && e.code !== 'Enter') return;
  e.preventDefault(); if (!e.repeat) tap();
});
canvas.addEventListener('pointerdown', tap);
ui.card.addEventListener('click', tap);
ui.mute.addEventListener('click', () => { audio.muted = !audio.muted; ui.mute.setAttribute('aria-pressed', audio.muted); });

const fx = { shake: 0, flash: 0, pops: [] };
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
  if (e.kind === 'arrive') audio.blip(220, 0.04, 'sine', 0.03);
  if (e.kind === 'ok') { fx.pops.push({ text: '200 OK', color: C.ok, life: 1 }); audio.blip(520 + 60 * Math.floor(state.credit / refillTicks), 0.1, 'triangle', 0.09); }
  if (e.kind === 'limited') { fx.pops.push({ text: '429 rejected', color: C.warn, life: 1.6, size: 0.9 }); fx.shake = 12; fx.flash = 1; audio.blip(150, 0.25, 'sawtooth', 0.09, -80); navigator.vibrate?.(60); }
  if (e.kind === 'timeout') { fx.shake = 16; fx.flash = 1; audio.blip(120, 0.5, 'sawtooth', 0.09, -70); }
  if (e.kind === 'win') audio.blip(880, 0.5, 'triangle', 0.09, 500);
  if (e.kind === 'win' || e.kind === 'banned' || e.kind === 'timeout') {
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

const B = { x: 2.5, w: 4, top: 5, slot: 1.3 };
function label(text, x, z, size, color, weight = 700) {
  g.font = `${weight} ${Math.round(size * scale)}px ui-monospace,Consolas,monospace`;
  g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, sx(x), sz(z));
}

function draw() {
  const { W, H } = L.config, u = scale;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = C.bg; g.fillRect(0, 0, canvas.width, canvas.height);
  const s = fx.shake > 0.3 ? fx.shake * dpr : 0; fx.shake *= 0.85; g.translate((Math.random() - .5) * s, (Math.random() - .5) * s);
  const grad = g.createLinearGradient(0, oy, 0, oy + H * u); grad.addColorStop(0, C.bg2); grad.addColorStop(1, C.bg);
  g.fillStyle = grad; g.fillRect(ox, oy, W * u, H * u);

  const slotW = (W - 1) / queueMax, crowded = state.queue >= queueMax - 2;
  label(`waiting ${state.queue}/${queueMax}`, W / 2, 2.2, 0.36, crowded ? C.warn : C.dim);
  for (let i = 0; i < queueMax; i++) {
    const px = sx(0.5 + i * slotW) + 0.05 * u, pz = sz(2.7), w = slotW * u - 0.1 * u, h = 0.9 * u;
    g.beginPath(); g.roundRect(px, pz, w, h, 0.14 * u);
    if (i < state.queue) { g.fillStyle = crowded ? C.warn : C.text; g.fill(); }
    else { g.strokeStyle = C.line; g.lineWidth = Math.max(1, 0.04 * u); g.stroke(); }
  }

  const bottom = B.top + capacity * B.slot, tokens = state.credit / refillTicks;
  for (let i = 0; i < capacity; i++) {
    const fill = Math.min(1, Math.max(0, tokens - i)), z = bottom - (i + 1) * B.slot, pad = 0.1;
    if (fill > 0) {
      g.globalAlpha = fill === 1 ? 1 : 0.4; g.fillStyle = C.token;
      const h = (B.slot - pad * 2) * fill;
      g.beginPath(); g.roundRect(sx(B.x + pad), sz(z + B.slot - pad - h), (B.w - pad * 2) * u, h * u, 0.14 * u); g.fill(); g.globalAlpha = 1;
    }
    if (fill === 1) label('token', B.x + B.w / 2, z + B.slot / 2, 0.4, C.ink);
    else if (fill > 0) label('refilling', B.x + B.w / 2, z + B.slot / 2, 0.34, C.dim, 500);
  }
  g.strokeStyle = fx.flash > 0.05 ? C.warn : C.text; g.lineWidth = 0.1 * u; g.lineJoin = 'round'; g.beginPath();
  g.moveTo(sx(B.x), sz(B.top - 0.3)); g.lineTo(sx(B.x), sz(bottom)); g.lineTo(sx(B.x + B.w), sz(bottom)); g.lineTo(sx(B.x + B.w), sz(B.top - 0.3)); g.stroke();
  label(`holds ${capacity}, refills ${perSecond} per second`, W / 2, bottom + 0.8, 0.34, C.dim, 500);

  for (let i = 0; i < maxStrikes; i++) {
    g.beginPath(); g.arc(sx(W / 2 + (i - (maxStrikes - 1) / 2) * 0.9), sz(bottom + 1.9), 0.26 * u, 0, Math.PI * 2);
    if (i < state.strikes) { g.fillStyle = C.warn; g.fill(); } else { g.strokeStyle = C.line; g.lineWidth = Math.max(1, 0.05 * u); g.stroke(); }
  }
  label(`429 strikes ${state.strikes}/${maxStrikes}`, W / 2, bottom + 2.7, 0.32, state.strikes ? C.warn : C.dim, 500);

  for (const p of fx.pops) { p.life -= 0.035; g.globalAlpha = Math.max(0, p.life); label(p.text, W / 2, 4.3 - (1 - p.life) * 0.7, p.size ?? 0.6, p.color, 800); }
  fx.pops = fx.pops.filter(p => p.life > 0); g.globalAlpha = 1;
  if (fx.flash > 0.02) { g.fillStyle = `rgba(255,93,115,${fx.flash * 0.35})`; g.fillRect(0, 0, canvas.width, canvas.height); fx.flash *= 0.85; }

  ui.hud.textContent = `${state.served}/${goal} served`;
}

window.__omGame = {
  getState: () => ({ ...state, phase: running ? state.phase : 'ready', players: { [state.selfId]: { ...state.players[state.selfId], y: 0 } }, rules: L.config }),
  getStats: () => ({ fps, drawCalls: 0, triangles: 0, entities: state.queue + capacity, tick: state.tick }),
  sendAction: a => { if (!running) tap(); send(a); },
  runSelfTests: () => ({
    bucketWithinCapacity: { pass: state.credit >= 0 && state.credit <= capacity * refillTicks, detail: `${(state.credit / refillTicks).toFixed(2)} tokens` },
    queueWithinLimit: { pass: state.queue >= 0 && state.queue <= queueMax + 1, detail: `${state.served} served, ${state.queue} waiting` },
  }),
};
ui.how.replaceChildren(...T.how.map(s => Object.assign(document.createElement('li'), { textContent: s })));
ui.title.textContent = T.title; ui.sub.textContent = T.goal; ui.btn.textContent = T.start; document.title = T.title;
document.documentElement.dataset.orientation = 'portrait';
if (new URLSearchParams(location.search).has('autostart')) tap();
requestAnimationFrame(frame);
import('../../assets/learn.js').then(async m => m.learn({ key: 'rate-limit', tint: C.token, cards: (await import('./learn.js')).cards })).catch(() => {});
