import { txt, rect, dot } from '../../assets/learn.js';

const ease = k => (k < 0 ? 0 : k > 1 ? 1 : k * k * (3 - 2 * k));

function whyCache(g, t, w, h, c) {
  const y = h / 2 - 8, xs = [40, w / 2, w - 44], names = ['you', 'cache', 'database'];
  g.strokeStyle = c.line; g.lineWidth = 2; g.beginPath(); g.moveTo(xs[0], y); g.lineTo(xs[2], y); g.stroke();
  names.forEach((n, i) => { rect(g, xs[i] - 34, y - 20, 68, 40, c.panel, 8); rect(g, xs[i] - 34, y - 20, 68, 40, i === 1 ? c.tint : c.line, 8, true); txt(g, n, xs[i], y, c.text, 11); });
  const fast = (t % 1) / 1, fx = xs[0] + (xs[1] - xs[0]) * (fast < 0.5 ? fast * 2 : 2 - fast * 2);
  dot(g, fx, y - 34, c.ok, 6); txt(g, 'hit: 1 ms', (xs[0] + xs[1]) / 2, y - 52, c.ok, 12);
  const slow = (t % 5) / 5, sx = xs[0] + (xs[2] - xs[0]) * (slow < 0.5 ? slow * 2 : 2 - slow * 2);
  dot(g, sx, y + 34, c.warn, 6); txt(g, 'miss: 100 ms', w / 2, y + 54, c.warn, 12);
}

const KEYS = ['/cart', '/user', '/feed', '/img'];
function slots(g, w, y, keys, c, x = i => i) {
  const sw = (w - 40) / 4;
  keys.forEach((key, i) => { const px = 20 + x(i) * sw; g.globalAlpha = [1, 0.62, 0.36, 0.18][Math.round(x(i))] ?? 0.18; rect(g, px + 4, y, sw - 8, 46, c.tint, 8); g.globalAlpha = 1; txt(g, key, px + sw / 2, y + 23, x(i) < 1.5 ? '#0e0d12' : c.text, 12); });
}

function fullCache(g, t, w, h, c) {
  const sw = (w - 40) / 4, pick = Math.floor(t / 0.6) % 4, bob = Math.sin(t * 4) * 4;
  rect(g, w / 2 - 44, 20 + bob, 88, 38, c.panel, 8); rect(g, w / 2 - 44, 20 + bob, 88, 38, c.warn, 8, true); txt(g, 'GET /pay', w / 2, 39 + bob, c.text, 12);
  slots(g, w, 92, KEYS, c);
  rect(g, 22 + pick * sw, 90, sw - 4, 50, c.warn, 9, true); txt(g, '?', 20 + pick * sw + sw / 2, 158, c.warn, 16);
  txt(g, 'the cache is full: one key has to go', w / 2, h - 14, c.dim, 11);
}

// Each step: the request, whether it hits, and the cache order after it, most recent first.
const STEPS = [
  ['/feed', true, ['/feed', '/cart', '/user', '/img']],
  ['/pay', false, ['/pay', '/feed', '/cart', '/user']],
  ['/user', true, ['/user', '/pay', '/feed', '/cart']],
  ['/img', false, ['/img', '/user', '/pay', '/feed']],
];
function lru(g, t, w, h, c) {
  const n = Math.floor(t / 1.8) % STEPS.length, k = ease((t % 1.8) / 0.7);
  const before = n ? STEPS[n - 1][2] : KEYS, [key, hit, after] = STEPS[n], out = before.find(b => !after.includes(b));
  txt(g, `GET ${key}`, w / 2, 24, c.text, 14);
  txt(g, hit ? 'hit: it moves to the front' : `miss: ${out} is evicted`, w / 2, 46, hit ? c.ok : c.warn, 12);
  slots(g, w, 84, after, c, i => { const from = before.indexOf(after[i]); return from < 0 ? i : from + (i - from) * k; });
  if (out && k < 1) { g.globalAlpha = 1 - k; txt(g, out, w - 20 - (w - 40) / 8, 150 + k * 16, c.warn, 12); g.globalAlpha = 1; }
  txt(g, 'just used', 50, 70, c.dim, 11); txt(g, 'used longest ago', w - 70, 70, c.dim, 11);
  txt(g, 'the key at the far end is always the one to go', w / 2, h - 14, c.dim, 11);
}

export const cards = [
  { title: 'Why cache?', draw: whyCache, text: 'Asking the database is slow. A cache keeps recent answers in memory, right next to you. Finding the answer there is a hit. Going to the database is a miss.' },
  { title: 'A cache is small', draw: fullCache, text: 'Memory is limited, so the cache holds only a few keys. When it is full and a new key arrives, one old key must be thrown out. Choosing which is the eviction policy.' },
  { title: 'LRU: least recently used', draw: lru, text: 'Evict the key that was used longest ago. A key used a moment ago is likely to be used again, so every hit moves it to the front. This is the one you will play.' },
];
