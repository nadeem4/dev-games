// The Learn deck: animated concept cards a game shows before its start card.
// usage: learn({ key, tint, cards: [{ title, text, draw(g, t, w, h, c) }] })
document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('./learn.css', import.meta.url) }));

export const txt = (g, s, x, y, color, size = 12, align = 'center') => {
  g.font = `600 ${size}px ui-monospace,Consolas,monospace`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y);
};
export const rect = (g, x, y, w, h, color, r = 6, stroke = false) => {
  g.beginPath(); g.roundRect(x, y, w, h, r);
  if (stroke) { g.strokeStyle = color; g.lineWidth = 2; g.stroke(); } else { g.fillStyle = color; g.fill(); }
};
export const dot = (g, x, y, color, r = 5) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = color; g.fill(); };

export function learn({ key, tint, cards }) {
  const store = `learn-${key}`, c = { tint, text: '#f3f0ea', dim: '#aba6b8', line: '#3a3644', panel: '#17151d', ok: '#3ddc84', warn: '#ff7d8f' };
  let el = null, i = 0, raf = 0, t0 = 0;

  const again = Object.assign(document.createElement('button'), { type: 'button', id: 'learn-open', textContent: 'Learn the concept' });
  again.addEventListener('click', e => { e.stopPropagation(); open(); });
  document.getElementById('card').append(again);

  function show(n) {
    i = n; t0 = performance.now();
    el.querySelector('.learn-step').textContent = `Concept ${i + 1} of ${cards.length}`;
    el.querySelector('h2').textContent = cards[i].title;
    el.querySelector('.learn-text').textContent = cards[i].text;
    el.querySelector('.learn-back').disabled = i === 0;
    el.querySelector('.learn-next').textContent = i === cards.length - 1 ? 'How to play' : 'Next';
  }
  function frame(now) {
    const canvas = el.querySelector('canvas'), g = canvas.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== w * dpr) { canvas.width = w * dpr; canvas.height = h * dpr; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h); g.globalAlpha = 1;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    cards[i].draw(g, still ? 2.5 : (now - t0) / 1000, w, h, c);
    raf = requestAnimationFrame(frame);
  }
  function keys(e) {
    const next = ['Space', 'Enter', 'ArrowRight'].includes(e.code);
    if (!next && e.code !== 'ArrowLeft' && e.code !== 'Escape') return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.code === 'Escape') close(); else if (next) step(1); else step(-1);
  }
  function step(d) {
    if (i + d >= cards.length) return close();
    if (i + d >= 0) show(i + d);
  }
  function open() {
    if (el) return;
    el = document.createElement('section'); el.id = 'learn'; el.style.setProperty('--tint', tint);
    el.innerHTML = '<div class="learn-box"><p class="learn-step"></p><canvas aria-hidden="true"></canvas><h2></h2><p class="learn-text"></p>'
      + '<div class="learn-nav"><button type="button" class="learn-back">Back</button><button type="button" class="learn-next"></button></div>'
      + '<button type="button" class="learn-skip">Skip to the game</button></div>';
    el.querySelector('.learn-back').addEventListener('click', () => step(-1));
    el.querySelector('.learn-next').addEventListener('click', () => step(1));
    el.querySelector('.learn-skip').addEventListener('click', close);
    document.body.append(el); addEventListener('keydown', keys, true);
    show(0); raf = requestAnimationFrame(frame);
  }
  function close() {
    cancelAnimationFrame(raf); removeEventListener('keydown', keys, true); el.remove(); el = null;
    try { localStorage.setItem(store, '1'); } catch {}
  }

  let seen = false; try { seen = !!localStorage.getItem(store); } catch {}
  if (!seen && !new URLSearchParams(location.search).has('autostart')) open();
}
