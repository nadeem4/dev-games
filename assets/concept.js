const { game } = document.body.dataset, $ = s => document.querySelector(s);
const { cards } = await import(`../games/${game}/learn.js`);
// shortcut: palette copied from assets/learn.js, which does not export it; export it there when learn.js may change.
const colors = { tint: getComputedStyle(document.body).getPropertyValue('--tint').trim(), text: '#f3f0ea', dim: '#aba6b8', line: '#3a3644', panel: '#17151d', ok: '#3ddc84', warn: '#ff7d8f' };
const still = matchMedia('(prefers-reduced-motion: reduce)'), wide = matchMedia('(min-width:900px)');
const canvas = $('canvas'), next = $('#next'), back = $('#back'), play = $('#play-link'), screen = $('#screen');
let i = 0, t0 = 0;

const chips = cards.map((card, n) => {
  const li = document.createElement('li'), b = Object.assign(document.createElement('button'), { type: 'button', textContent: `${n + 1}. ${card.title}` });
  b.addEventListener('click', () => go(n));
  li.append(b); $('.chips').append(li); return b;
});

function show(n) {
  i = n; t0 = performance.now();
  $('.card h2').textContent = cards[i].title;
  $('.text').textContent = cards[i].text;
  canvas.setAttribute('aria-label', `Animation: ${cards[i].title}`);
  $('.progress').textContent = `Card ${i + 1} of ${cards.length}`;
  back.disabled = i === 0;
  next.textContent = i === cards.length - 1 ? 'Play the game' : 'Next';
  chips.forEach((b, k) => b.toggleAttribute('aria-current', k === i));
}

const go = n => { if (n >= 0 && n < cards.length) show(n); };

function start() {
  if (!wide.matches) { location.href = `${play.href}?autostart`; return; }
  screen.src = `${play.href}?autostart`; screen.hidden = false; $('#shot').hidden = true;
  screen.scrollIntoView({ block: 'center' }); screen.focus();
}

function frame(now) {
  requestAnimationFrame(frame);
  if (!screen.hidden) return;
  const g = canvas.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1), scale = canvas.clientWidth / 380;
  if (canvas.width !== Math.round(380 * scale * dpr)) { canvas.width = Math.round(380 * scale * dpr); canvas.height = Math.round(200 * scale * dpr); }
  g.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0); g.clearRect(0, 0, 380, 200); g.globalAlpha = 1;
  cards[i].draw(g, still.matches ? 2.5 : (now - t0) / 1000, 380, 200, colors);
}

back.addEventListener('click', () => go(i - 1));
next.addEventListener('click', () => (i === cards.length - 1 ? start() : go(i + 1)));
play.addEventListener('click', e => { if (wide.matches) { e.preventDefault(); start(); } });
addEventListener('keydown', e => {
  if (!screen.hidden || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.code === 'ArrowRight') go(i + 1); else if (e.code === 'ArrowLeft') go(i - 1);
});
show(0); requestAnimationFrame(frame);
