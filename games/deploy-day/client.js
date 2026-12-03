import * as L from './logic.js';

const T = { title: 'Deploy Day', goal: 'Ship 20 commits before the 75 second window closes.', how: ['Tap left or right of the rocket to change lane. Keys: arrows or A and D.', 'Catch the green commits.', 'Dodge the red bugs. 3 hits and the deploy fails.'], start: 'Tap to deploy', win: 'Shipped to prod', loss: 'Deploy failed', timeout: 'Deploy window closed', again: 'Redeploy', best: 'Best' };
const C = { bg: '#0b1020', bg2: '#141c36', lane: '#232d52', rocket: '#f4f6fb', flame: '#ffb347', commit: '#3ddc84', bug: '#ff4d6d', text: '#f4f6fb', dim: '#8b95b8' };

const canvas = document.getElementById('game'), g = canvas.getContext('2d');
const ui = { card: document.getElementById('card'), title: document.getElementById('card-title'), sub: document.getElementById('card-sub'), how: document.getElementById('card-how'), btn: document.getElementById('start'), hud: document.getElementById('hud'), mute: document.getElementById('mute') };
const STORE = 'deploy-day-best';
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
function begin() {
  if (!running) { running = true; ui.card.hidden = true; audio.unlock(); }
  else if (state.result) { send({ type: 'restart' }); lastEvent = 0; ui.card.hidden = true; }
}
const move = dir => { if (!running || state.result) begin(); else send({ type: 'move', dir }); };

addEventListener('keydown', e => {
  if (['ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (e.code === 'Enter' || e.code === 'Space') return begin();
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') move(-1);
  if (e.code === 'ArrowRight' || e.code === 'KeyD') move(1);
});
canvas.addEventListener('pointerdown', e => move(e.clientX * dpr < sx(state.players[state.selfId].x) ? -1 : 1));
ui.card.addEventListener('click', begin);
ui.mute.addEventListener('click', () => { audio.muted = !audio.muted; ui.mute.setAttribute('aria-pressed', audio.muted); });

const fx = { shake: 0, flash: 0, particles: [], popups: [] };
function burst(x, z, color, n, speed) {
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = speed * (0.4 + Math.random()); fx.particles.push({ x, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, life: 1, color }); }
}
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
const BASS = [110, 110, 165, 131, 110, 110, 196, 165];
function onEvent(e) {
  if (e.kind === 'pickup') { burst(e.x, e.z, C.commit, 12, 0.18); fx.popups.push({ x: e.x, z: e.z, text: e.commits + '/' + L.config.targetCommits, life: 1 }); audio.blip(520 + e.commits * 30, 0.09, 'triangle', 0.08); }
  if (e.kind === 'hurt') { burst(e.x, e.z, C.bug, 24, 0.3); fx.shake = 16; fx.flash = 1; audio.blip(150, 0.3, 'sawtooth', 0.09, -100); navigator.vibrate?.(60); }
  if (e.kind === 'move') audio.blip(300, 0.05, 'triangle', 0.03, 200);
  if (e.kind === 'win' || e.kind === 'loss' || e.kind === 'timeout') {
    if (e.kind === 'win') burst(e.x, e.z, C.commit, 60, 0.45);
    audio.blip(e.kind === 'win' ? 880 : 180, 0.5, 'triangle', 0.09, e.kind === 'win' ? 500 : -110);
    state.best = Math.max(state.best, state.commits); try { localStorage.setItem(STORE, state.best); } catch {}
    ui.title.textContent = T[e.kind]; ui.sub.textContent = `${state.commits}/${L.config.targetCommits} commits · ${T.best} ${state.best}`; ui.how.hidden = true; ui.btn.textContent = T.again; ui.card.hidden = false;
  }
}

const step = 1000 / L.meta.tickRate; let acc = 0, last = performance.now(), frames = 0, fps = 0, fpsT = last;
function frame(now) {
  const dt = Math.min(100, now - last); last = now; frames++;
  if (now - fpsT > 1000) { fps = frames; frames = 0; fpsT = now; }
  if (running && !state.result) {
    acc += dt;
    while (acc >= step && !state.result) {
      acc -= step; ctx.tick++; ctx.now = ctx.tick * step;
      state = L.applyAction(state, null, { type: 'tick' }, ctx);
      if (ctx.tick % 8 === 0) audio.blip(BASS[(ctx.tick / 8) % 8], 0.2, 'triangle', 0.035);
    }
  }
  for (const e of state.events) if (e.id > lastEvent) { lastEvent = e.id; onEvent(e); }
  draw(); requestAnimationFrame(frame);
}

function draw() {
  const p = state.players[state.selfId], W = L.config.W, H = L.config.H, u = scale;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = C.bg; g.fillRect(0, 0, canvas.width, canvas.height);
  const s = fx.shake > 0.3 ? fx.shake * dpr : 0; fx.shake *= 0.85; g.translate((Math.random() - .5) * s, (Math.random() - .5) * s);
  const grad = g.createLinearGradient(0, oy, 0, oy + H * u); grad.addColorStop(0, C.bg2); grad.addColorStop(1, C.bg);
  g.fillStyle = grad; g.fillRect(ox, oy, W * u, H * u);

  g.strokeStyle = C.lane; g.lineWidth = 0.05 * u; g.setLineDash([0.5 * u, 0.5 * u]); g.lineDashOffset = -(ctx.tick * 0.12 * u);
  for (const x of [3, 6]) { g.beginPath(); g.moveTo(sx(x), oy); g.lineTo(sx(x), oy + H * u); g.stroke(); }
  g.setLineDash([]);

  g.fillStyle = C.lane; g.fillRect(sx(0.6), sz(1.5), (W - 1.2) * u, 0.22 * u);
  g.fillStyle = C.commit; g.fillRect(sx(0.6), sz(1.5), (W - 1.2) * u * Math.min(1, state.commits / L.config.targetCommits), 0.22 * u);

  for (const o of state.objects) {
    const x = sx(o.x), z = sz(o.z);
    if (o.kind === 'commit') {
      g.strokeStyle = C.commit; g.lineWidth = 0.14 * u;
      g.beginPath(); g.moveTo(x, z - 0.75 * u); g.lineTo(x, z + 0.75 * u); g.stroke();
      g.fillStyle = C.bg; g.beginPath(); g.arc(x, z, 0.38 * u, 0, 6.283); g.fill(); g.stroke();
    } else {
      g.strokeStyle = C.bug; g.lineWidth = 0.09 * u; g.beginPath();
      for (const dz of [-0.2, 0, 0.2]) { const w = Math.sin(ctx.tick * 0.5 + dz * 9) * 0.06 * u; g.moveTo(x - 0.62 * u, z + dz * u + w); g.lineTo(x + 0.62 * u, z + dz * u - w); }
      g.stroke();
      g.fillStyle = C.bug; g.beginPath(); g.ellipse(x, z, 0.36 * u, 0.46 * u, 0, 0, 6.283); g.fill();
      g.fillStyle = C.bg; g.beginPath(); g.arc(x - 0.14 * u, z + 0.2 * u, 0.07 * u, 0, 6.283); g.arc(x + 0.14 * u, z + 0.2 * u, 0.07 * u, 0, 6.283); g.fill();
    }
  }

  if (!(state.tick < p.safeUntil && (state.tick >> 2) % 2)) {
    const x = sx(p.x), z = sz(p.z);
    g.fillStyle = C.flame; g.beginPath(); g.moveTo(x - 0.22 * u, z + 0.55 * u); g.lineTo(x, z + (0.95 + Math.random() * 0.35) * u); g.lineTo(x + 0.22 * u, z + 0.55 * u); g.fill();
    g.fillStyle = C.rocket; g.beginPath(); g.moveTo(x, z - 0.8 * u); g.quadraticCurveTo(x + 0.42 * u, z - 0.2 * u, x + 0.3 * u, z + 0.55 * u); g.lineTo(x - 0.3 * u, z + 0.55 * u); g.quadraticCurveTo(x - 0.42 * u, z - 0.2 * u, x, z - 0.8 * u); g.fill();
    g.beginPath(); g.moveTo(x - 0.3 * u, z + 0.1 * u); g.lineTo(x - 0.6 * u, z + 0.65 * u); g.lineTo(x - 0.3 * u, z + 0.55 * u); g.moveTo(x + 0.3 * u, z + 0.1 * u); g.lineTo(x + 0.6 * u, z + 0.65 * u); g.lineTo(x + 0.3 * u, z + 0.55 * u); g.fill();
    g.fillStyle = C.bg2; g.beginPath(); g.arc(x, z - 0.15 * u, 0.15 * u, 0, 6.283); g.fill();
  }

  for (const q of fx.particles) { q.x += q.vx; q.z += q.vz; q.vz += 0.006; q.life -= 0.03; g.globalAlpha = Math.max(0, q.life); g.fillStyle = q.color; g.fillRect(sx(q.x) - 3 * dpr, sz(q.z) - 3 * dpr, 6 * dpr, 6 * dpr); }
  fx.particles = fx.particles.filter(q => q.life > 0);
  g.font = `800 ${Math.round(0.5 * u)}px system-ui,sans-serif`; g.textAlign = 'center';
  for (const t of fx.popups) { t.z -= 0.03; t.life -= 0.025; g.globalAlpha = Math.max(0, t.life); g.fillStyle = C.text; g.fillText(t.text, sx(t.x), sz(t.z)); }
  fx.popups = fx.popups.filter(t => t.life > 0); g.globalAlpha = 1;
  if (fx.flash > 0.02) { g.fillStyle = `rgba(255,77,109,${fx.flash * 0.35})`; g.fillRect(0, 0, canvas.width, canvas.height); fx.flash *= 0.85; }

  const left = Math.max(0, Math.ceil((L.config.duration - (state.tick - state.startTick)) / L.meta.tickRate));
  ui.hud.textContent = `${'♥'.repeat(Math.max(0, p.lives))}   ${state.commits}/${L.config.targetCommits} commits   ${left}s`;
}

window.__omGame = {
  getState: () => { const p = state.players[state.selfId]; return { ...state, phase: running ? state.phase : 'ready', players: { [state.selfId]: { ...p, y: 0 } }, rules: L.config }; },
  getStats: () => ({ fps, drawCalls: 0, triangles: 0, entities: state.objects.length, tick: state.tick }),
  sendAction: a => { if (!running) begin(); send(a); },
  runSelfTests: () => {
    const p = state.players[state.selfId];
    return {
      rocketInLane: { pass: p.lane >= 0 && p.lane < L.config.lanes.length, detail: 'lane ' + p.lane },
      objectsInPlayfield: { pass: state.objects.every(o => o.z <= L.config.H + 1), detail: state.objects.length + ' objects' },
    };
  },
};
ui.how.replaceChildren(...T.how.map(s => Object.assign(document.createElement('li'), { textContent: s })));
ui.title.textContent = T.title; ui.sub.textContent = T.goal; ui.btn.textContent = T.start; document.title = T.title;
document.documentElement.dataset.orientation = 'portrait';
if (new URLSearchParams(location.search).has('autostart')) begin();
requestAnimationFrame(frame);
