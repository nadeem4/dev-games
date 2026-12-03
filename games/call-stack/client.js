import * as L from './logic.js';

const T = { title: 'Call Stack', goal: 'Stack 12 frames to return clean.', how: ['Each frame slides side to side. Tap or press Space to drop it.', 'Only the part that overlaps the frame below stays.', 'Miss the stack or wait too long and the run ends.'], start: 'Tap to run', win: 'Returned clean', crash: 'Stack crashed', timeout: 'Request timed out', again: 'Run again', best: 'Best' };
const C = { bg: '#14101f', bg2: '#221a36', grid: '#2e2548', text: '#f6f2ff', ink: '#14101f', warn: '#ff5d73' };
const NAMES = ['main()', 'init()', 'loadConfig()', 'connectDb()', 'route()', 'auth()', 'getUser()', 'query()', 'parse()', 'render()', 'respond()', 'log()', 'return'];
const hue = level => `hsl(${(265 + level * 22) % 360} 85% 68%)`;

const canvas = document.getElementById('game'), g = canvas.getContext('2d');
const ui = { card: document.getElementById('card'), title: document.getElementById('card-title'), sub: document.getElementById('card-sub'), how: document.getElementById('card-how'), btn: document.getElementById('start'), hud: document.getElementById('hud'), mute: document.getElementById('mute') };
const STORE = 'call-stack-best';
const ctx = { tick: 0, now: 0 };
let state = L.setup(ctx, ['player-1']), running = false, lastEvent = 0;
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
  else if (state.result) { send({ type: 'restart' }); lastEvent = 0; ui.card.hidden = true; }
  else send({ type: 'drop' });
}
addEventListener('keydown', e => {
  if (e.code !== 'Space' && e.code !== 'Enter') return;
  e.preventDefault(); if (!e.repeat) tap();
});
canvas.addEventListener('pointerdown', tap);
ui.card.addEventListener('click', tap);
ui.mute.addEventListener('click', () => { audio.muted = !audio.muted; ui.mute.setAttribute('aria-pressed', audio.muted); });

const fx = { shake: 0, flash: 0, falling: [], rings: [] };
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
const SCALE = [262, 294, 330, 392, 440, 523, 587, 659, 784, 880, 1047, 1175];
function onEvent(e) {
  if (e.kind === 'place') {
    audio.blip(SCALE[state.frames - 1] ?? 1175, 0.14, 'triangle', 0.09);
    if (e.perfect) { fx.rings.push({ x: e.x, z: e.z, life: 1 }); audio.blip(1568, 0.18, 'sine', 0.05); }
    else { fx.falling.push({ ...e.cut, z: e.z, vz: 0.05, color: hue(state.stack.length - 1) }); fx.shake = 5; }
  }
  if (e.kind === 'crash' || e.kind === 'timeout') { fx.falling.push({ x: e.x, w: e.w, z: e.z, vz: 0.05, color: C.warn }); fx.shake = 16; fx.flash = 1; audio.blip(150, 0.4, 'sawtooth', 0.09, -100); navigator.vibrate?.(60); }
  if (e.kind === 'win') audio.blip(880, 0.5, 'triangle', 0.09, 500);
  if (e.kind === 'win' || e.kind === 'crash' || e.kind === 'timeout') {
    state.best = Math.max(state.best, state.frames); try { localStorage.setItem(STORE, state.best); } catch {}
    ui.title.textContent = T[e.kind]; ui.sub.textContent = `${state.frames}/${L.config.targetFrames} frames · ${T.best} ${state.best}`; ui.how.hidden = true; ui.btn.textContent = T.again; ui.card.hidden = false;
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

function block(x, z, w, color, label) {
  const u = scale, h = L.config.frameH * u, px = sx(x - w / 2), pz = sz(z);
  g.fillStyle = color; g.beginPath(); g.roundRect(px, pz + 0.04 * u, w * u, h - 0.08 * u, 0.12 * u); g.fill();
  g.font = `700 ${Math.round(0.34 * u)}px ui-monospace,Consolas,monospace`;
  if (g.measureText(label).width < w * u - 0.3 * u) { g.fillStyle = C.ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, sx(x), pz + h / 2); }
}

function draw() {
  const { W, H, frameH, baseZ, patience } = L.config, u = scale;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = C.bg; g.fillRect(0, 0, canvas.width, canvas.height);
  const s = fx.shake > 0.3 ? fx.shake * dpr : 0; fx.shake *= 0.85; g.translate((Math.random() - .5) * s, (Math.random() - .5) * s);
  const grad = g.createLinearGradient(0, oy, 0, oy + H * u); grad.addColorStop(0, C.bg2); grad.addColorStop(1, C.bg);
  g.fillStyle = grad; g.fillRect(ox, oy, W * u, H * u);
  g.strokeStyle = C.grid; g.lineWidth = Math.max(1, 0.03 * u); g.beginPath();
  for (let z = baseZ + frameH; z > 0; z -= frameH) { g.moveTo(sx(0.5), sz(z)); g.lineTo(sx(W - 0.5), sz(z)); }
  g.stroke();

  state.stack.forEach((f, i) => block(f.x, baseZ - i * frameH, f.w, hue(i), NAMES[i]));

  if (!state.result) {
    const c = state.current, level = state.stack.length, z = baseZ - level * frameH;
    block(c.x, z, c.w, hue(level), NAMES[level]);
    const left = 1 - (state.tick - c.born) / patience;
    g.fillStyle = left < 0.3 ? C.warn : C.text; g.fillRect(sx(c.x - c.w / 2), sz(z) - 0.16 * u, c.w * u * Math.max(0, left), 0.08 * u);
  }

  for (const f of fx.falling) { f.z += f.vz; f.vz += 0.02; g.globalAlpha = Math.max(0, 1 - (f.z - 6) / 12); block(f.x, f.z, f.w, f.color, ''); }
  fx.falling = fx.falling.filter(f => f.z < H + 2); g.globalAlpha = 1;
  for (const r of fx.rings) { r.life -= 0.05; g.globalAlpha = Math.max(0, r.life); g.strokeStyle = C.text; g.lineWidth = 0.08 * u; g.beginPath(); g.roundRect(sx(0.5) - (1 - r.life) * u, sz(r.z) - (1 - r.life) * 0.4 * u, (W - 1) * u + (1 - r.life) * 2 * u, frameH * u + (1 - r.life) * 0.8 * u, 0.2 * u); g.stroke(); }
  fx.rings = fx.rings.filter(r => r.life > 0); g.globalAlpha = 1;
  if (fx.flash > 0.02) { g.fillStyle = `rgba(255,93,115,${fx.flash * 0.35})`; g.fillRect(0, 0, canvas.width, canvas.height); fx.flash *= 0.85; }

  ui.hud.textContent = `${state.frames}/${L.config.targetFrames} frames`;
}

window.__omGame = {
  getState: () => ({ ...state, phase: running ? state.phase : 'ready', players: { [state.selfId]: { ...state.players[state.selfId], y: 0 } }, rules: L.config }),
  getStats: () => ({ fps, drawCalls: 0, triangles: 0, entities: state.stack.length + 1, tick: state.tick }),
  sendAction: a => { if (!running) tap(); send(a); },
  runSelfTests: () => {
    const top = state.stack.at(-1);
    return {
      frameInsidePlayfield: { pass: top.x - top.w / 2 >= -1e-9 && top.x + top.w / 2 <= L.config.W + 1e-9, detail: `x ${top.x.toFixed(2)} w ${top.w.toFixed(2)}` },
      stackNeverWidens: { pass: state.stack.every((f, i) => i === 0 || f.w <= state.stack[i - 1].w + 1e-9), detail: state.stack.length + ' frames' },
    };
  },
};
ui.how.replaceChildren(...T.how.map(s => Object.assign(document.createElement('li'), { textContent: s })));
ui.title.textContent = T.title; ui.sub.textContent = T.goal; ui.btn.textContent = T.start; document.title = T.title;
document.documentElement.dataset.orientation = 'portrait';
if (new URLSearchParams(location.search).has('autostart')) tap();
requestAnimationFrame(frame);
