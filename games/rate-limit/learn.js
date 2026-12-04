import { txt, rect, dot } from '../../assets/learn.js';

// Request times in seconds; every animation loops over 8 seconds.
const LOOP = 8, LIMIT = 4, WINDOW = 2;
const ARRIVALS = [0.3, 0.7, 1.5, 1.7, 1.8, 2.1, 2.2, 2.3, 2.4, 3.0, 4.5, 5.5, 6.2, 6.4];
const BURSTS = [1, 1.12, 1.24, 1.36, 1.48, 1.6, 1.72, 3.4, 4.2, 5, 6.2, 6.32, 6.44];

function popup(g, text, x, y, age, color) {
  if (age < 0 || age > 0.9) return;
  g.globalAlpha = 1 - age / 0.9; txt(g, text, x, y - age * 22, color, 13); g.globalAlpha = 1;
}

function whyLimit(g, t, w, h, c) {
  const gate = w * 0.5, mid = h / 2 - 6;
  rect(g, w - 78, mid - 30, 62, 60, c.line, 8, true); txt(g, 'server', w - 47, mid, c.text);
  g.strokeStyle = c.tint; g.lineWidth = 3; g.beginPath(); g.moveTo(gate, 34); g.lineTo(gate, h - 44); g.stroke();
  txt(g, 'rate limiter', gate, 18, c.tint);
  for (let k = Math.max(0, Math.floor(t / 0.15) - 14); k <= t / 0.15; k++) {
    const x = 10 + (t - k * 0.15) * 180, y = mid + ((k * 37) % 70) - 35, pass = k % 3 === 0;
    if (x < gate) dot(g, x, y, c.text);
    else if (pass) { if (x < w - 84) dot(g, x, y, c.ok); }
    else popup(g, '429', gate - 16, y, (x - gate) / 180, c.warn);
  }
  txt(g, 'too many requests: some are turned away', w / 2, h - 16, c.dim, 11);
}

function tokenBucket(g, t, w, h, c) {
  const now = t % LOOP, cap = 5, rate = 1.25, bx = w / 2 - 42, top = 26, slot = 26;
  let tokens = cap, last = 0; const results = [];
  for (const a of BURSTS) {
    if (a > now) break;
    tokens = Math.min(cap, tokens + (a - last) * rate); last = a;
    const ok = tokens >= 1; if (ok) tokens--; results.push([a, ok]);
  }
  tokens = Math.min(cap, tokens + (now - last) * rate);
  for (let i = 0; i < cap; i++) {
    const fill = Math.min(1, Math.max(0, tokens - i));
    if (fill > 0) { g.globalAlpha = fill === 1 ? 1 : 0.35; rect(g, bx + 5, top + (cap - 1 - i) * slot + 3, 74, slot - 6, c.tint, 5); g.globalAlpha = 1; }
  }
  g.strokeStyle = c.text; g.lineWidth = 3; g.beginPath(); g.moveTo(bx, top - 6); g.lineTo(bx, top + cap * slot); g.lineTo(bx + 84, top + cap * slot); g.lineTo(bx + 84, top - 6); g.stroke();
  for (const a of BURSTS) { const d = a - now; if (d > 0 && d < 0.6) dot(g, bx - 16 - d * 150, h / 2, c.text); }
  if (results.length) { const [a, ok] = results.at(-1); popup(g, ok ? '200 OK' : '429', bx + 132, h / 2, now - a, ok ? c.ok : c.warn); }
  txt(g, 'requests', 36, h / 2 - 16, c.dim, 11); txt(g, '+1 token every 0.8 s', w / 2, h - 14, c.dim, 11);
}

function fixedWindow(g, t, w, h, c) {
  const now = t % LOOP, start = Math.floor(now / WINDOW) * WINDOW, x0 = 28, bw = w - 56;
  let count = 0; const results = [];
  for (const a of ARRIVALS) {
    if (a > now) break;
    const fresh = a >= start, n = ARRIVALS.filter(b => b < a && Math.floor(b / WINDOW) === Math.floor(a / WINDOW)).length, ok = n < LIMIT;
    if (fresh && ok) count++; results.push([a, ok]);
  }
  txt(g, `window ${start / WINDOW + 1}: ${count} of ${LIMIT} used`, w / 2, 22, c.text, 13);
  for (let i = 0; i < LIMIT; i++) rect(g, x0 + i * (bw / LIMIT) + 4, 42, bw / LIMIT - 8, 46, i < count ? c.tint : c.line, 8, i >= count);
  rect(g, x0, 102, bw, 6, c.line, 3); rect(g, x0, 102, bw * (now - start) / WINDOW, 6, c.tint, 3);
  txt(g, 'time used in this 2 s window', w / 2, 122, c.dim, 11);
  if (results.length) { const [a, ok] = results.at(-1); popup(g, ok ? '200 OK' : '429', w / 2, 160, now - a, ok ? c.ok : c.warn); }
  if (now - start < 0.5 && start > 0) txt(g, 'count reset to 0', w / 2, h - 14, c.tint, 12);
  else if (now > 1.5 && now < 3.2) txt(g, '6 got in within 1 second, limit is 4', w / 2, h - 14, c.warn, 12);
}

function slidingWindow(g, t, w, h, c) {
  const now = t % LOOP, pps = 62, nowX = w - 44, axis = 104, accepted = []; let last = null;
  for (const a of ARRIVALS) {
    if (a > now) break;
    const ok = accepted.filter(b => b > a - WINDOW).length < LIMIT; if (ok) accepted.push(a);
    const x = nowX - (now - a) * pps;
    if (x > 8) { if (ok) dot(g, x, axis, c.ok, 6); else txt(g, 'x', x, axis - 22, c.warn, 14); }
    last = [a, ok];
  }
  if (last) popup(g, last[1] ? '200 OK' : '429', nowX, 30, now - last[0], last[1] ? c.ok : c.warn);
  const inside = accepted.filter(b => b > now - WINDOW).length;
  g.strokeStyle = c.line; g.lineWidth = 2; g.beginPath(); g.moveTo(8, axis + 14); g.lineTo(w - 8, axis + 14); g.stroke();
  rect(g, nowX - WINDOW * pps, axis - 34, WINDOW * pps, 62, c.tint, 10, true);
  txt(g, `last ${WINDOW} s: ${inside} of ${LIMIT}`, nowX - WINDOW * pps / 2, axis - 48, c.tint, 12);
  txt(g, 'now', nowX, axis + 44, c.dim, 11); txt(g, 'the window moves with time, it never resets', w / 2, h - 14, c.dim, 11);
}

function leakyBucket(g, t, w, h, c) {
  const now = t % LOOP, cap = 5, every = 0.6, bx = w / 2 - 42, top = 24, slot = 24;
  let queue = 0, nextLeak = every, lastLeak = -9, lastDrop = -9, k = 0;
  for (let s = 0; s <= now; s += 0.02) {
    while (k < BURSTS.length && BURSTS[k] <= s) { if (queue < cap) queue++; else lastDrop = BURSTS[k]; k++; }
    if (s >= nextLeak) { if (queue > 0) { queue--; lastLeak = s; } nextLeak += every; }
  }
  for (let i = 0; i < queue; i++) rect(g, bx + 5, top + (cap - 1 - i) * slot + 3, 74, slot - 6, c.text, 5);
  g.strokeStyle = c.text; g.lineWidth = 3; g.beginPath(); g.moveTo(bx, top - 6); g.lineTo(bx, top + cap * slot); g.lineTo(bx + 34, top + cap * slot);
  g.moveTo(bx + 50, top + cap * slot); g.lineTo(bx + 84, top + cap * slot); g.lineTo(bx + 84, top - 6); g.stroke();
  const fall = now - lastLeak; if (fall < 0.5) dot(g, bx + 42, top + cap * slot + 6 + fall * 50, c.ok, 6);
  for (const a of BURSTS) { const d = a - now; if (d > 0 && d < 0.6) dot(g, bx + 42, top - 12 - d * 60, c.text); }
  popup(g, 'dropped', bx + 132, 50, now - lastDrop, c.warn);
  txt(g, 'queue', bx - 30, top + 60, c.dim, 11); txt(g, 'one leaves every 0.6 s, no matter what', w / 2, h - 14, c.dim, 11);
}

export const cards = [
  { title: 'Why limit requests?', draw: whyLimit, text: 'A server can only do so much work each second. One busy client can use all of it. A rate limiter stands in front and decides which requests get in.' },
  { title: 'Token bucket', draw: tokenBucket, text: 'Tokens drip into a bucket at a steady rate. A request spends one. Saved tokens let a short burst through, then you move at the refill speed. This is the one you will play.' },
  { title: 'Fixed window', draw: fixedWindow, text: 'Count the requests in each clock window, then reset to zero. It is the simplest limiter. The flaw: a client can use up one window at its end and the next at its start.' },
  { title: 'Sliding window', draw: slidingWindow, text: 'Count the requests in the last few seconds, measured from now. Nothing resets, so the double burst is gone. The cost: it must remember when each request came.' },
  { title: 'Leaky bucket', draw: leakyBucket, text: 'Requests wait in a queue and leave at one steady speed. The server sees a perfectly even flow. A burst has to wait, and when the queue is full new requests are dropped.' },
];
