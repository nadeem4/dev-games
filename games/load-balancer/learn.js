import { txt, rect, dot } from '../../assets/learn.js';

const ease = k => (k < 0 ? 0 : k > 1 ? 1 : k * k * (3 - 2 * k));
const CAP = 4;

function stack(g, x, y, w, filled, c, bad = false) {
  const sh = 18;
  for (let k = 0; k < CAP; k++) {
    const sy = y + (CAP - 1 - k) * (sh + 4);
    if (k < filled) rect(g, x, sy, w, sh, c.tint, 5); else rect(g, x, sy, w, sh, c.line, 5, true);
  }
  rect(g, x - 4, y - 4, w + 8, CAP * (sh + 4) + 4, bad ? c.warn : c.line, 8, true);
}

function whyBalance(g, t, w, h, c) {
  const k = Math.floor((t % 6) * 2), one = Math.min(CAP, k), rejected = Math.max(0, k - CAP);
  const shared = [0, 1, 2].map(j => Math.floor((k + 2 - j) / 3)), lost = Math.max(0, k - 3 * CAP);
  txt(g, 'one server', 50, 18, c.dim, 12); txt(g, 'three servers', 224, 18, c.dim, 12);
  stack(g, 24, 34, 52, one, c, rejected > 0);
  txt(g, `${rejected} rejected`, 50, 152, rejected ? c.warn : c.ok, 12);
  shared.forEach((n, j) => stack(g, 128 + j * 70, 34, 52, n, c));
  txt(g, `${lost} rejected`, 224, 152, lost ? c.warn : c.ok, 12);
  txt(g, `${k} ${k === 1 ? 'request' : 'requests'} so far`, w / 2, h - 14, c.dim, 11);
}

const STEP = 0.8, LAST = 12;
const life = m => (m % 3 === 0 ? 14 : 2);
function run(pick, n) {
  const conns = [[], [], []]; let j = 0, dropped = false;
  for (let m = 0; m <= n; m++) {
    conns.forEach((list, i) => { conns[i] = list.filter(end => end > m); });
    j = pick(m, conns); dropped = conns[j].length >= CAP;
    if (!dropped) conns[j].push(m + life(m));
  }
  return { conns, j, dropped };
}
function servers(g, t, w, h, c, pick, caption) {
  const n = Math.min(LAST, Math.floor(t / STEP) % (LAST + 3)), k = ease((t % STEP) / 0.4);
  const { conns, j, dropped } = run(pick, n), busiest = list => Math.max(...list.map(l => l.length)), size = life(n) > 2 ? 'large' : 'small';
  const xs = [0, 1, 2].map(i => 40 + i * 100);
  txt(g, `request ${n + 1}: ${size}`, w / 2, 16, c.text, 12);
  conns.forEach((list, i) => { stack(g, xs[i], 40, 56, list.length, c, i === j && dropped); txt(g, `${list.length}/${CAP}`, xs[i] + 28, 156, list.length === CAP ? c.warn : c.text, 12); });
  const cx = w / 2 + (xs[j] + 28 - w / 2) * k, cy = 28 + 8 * k;
  dot(g, cx, cy, dropped ? c.warn : c.ok, 6);
  txt(g, dropped ? `503: server ${j + 1} is full` : `goes to server ${j + 1}`, w / 2, 176, dropped ? c.warn : c.ok, 12);
  txt(g, caption(busiest(conns), busiest(run(turn, n).conns)), w / 2, h - 10, c.dim, 11);
}

const turn = m => m % 3;
const fewest = (m, conns) => conns.reduce((best, list, i) => (list.length < conns[best].length ? i : best), 0);
const roundRobin = (g, t, w, h, c) => servers(g, t, w, h, c, turn, () => 'turns: 1, 2, 3, 1, 2, 3');
const leastConnections = (g, t, w, h, c) => servers(g, t, w, h, c, fewest, (here, rr) => `busiest server: ${here} of ${CAP}. round robin: ${rr} of ${CAP}`);

const USERS = ['ann', 'bob', 'sam', 'dee'];
const hash = name => [...name].reduce((a, ch) => a + ch.charCodeAt(0), 0);
function hashing(g, t, w, h, c) {
  const n = Math.floor(t / 1.1) % (USERS.length * 2), k = ease((t % 1.1) / 0.5), user = USERS[n % USERS.length], j = hash(user) % 3;
  const xs = [0, 1, 2].map(i => 40 + i * 100), seen = USERS.slice(0, Math.min(n + 1, USERS.length));
  txt(g, `${user} sends a request`, w / 2, 16, c.text, 12);
  xs.forEach((x, i) => {
    rect(g, x, 40, 56, 100, i === j ? c.tint : c.line, 8, true); txt(g, `server ${i + 1}`, x + 28, 54, c.dim, 11);
    seen.filter(u => hash(u) % 3 === i).forEach((u, r) => txt(g, u, x + 28, 76 + r * 18, u === user ? c.text : c.dim, 12));
  });
  const cx = w / 2 + (xs[j] + 28 - w / 2) * k, cy = 28 + 12 * k;
  dot(g, cx, cy, c.ok, 6);
  txt(g, `hash("${user}") % 3 = ${j}: server ${j + 1}`, w / 2, 164, c.ok, 12);
  txt(g, 'the same user always lands on the same server', w / 2, h - 10, c.dim, 11);
}

export const cards = [
  { title: 'Why balance load?', draw: whyBalance, text: 'One server can only hold so many connections. When it is full, it rejects new requests. Three servers share the work, so none of them fills up.' },
  { title: 'Round robin', draw: roundRobin, text: 'Take turns: server 1, 2, 3, then 1, 2, 3 again. It is simple, but requests are not equal. A big request holds its connection for a long time, so one server can pile up while the others sit idle.' },
  { title: 'Least connections', draw: leastConnections, text: 'Send each request to the server with the fewest open connections. A server stuck with big requests gets no more, so the load stays even. This is the one you will play.' },
  { title: 'Hashing', draw: hashing, text: 'Hash the user id to pick the server. The same user always goes to the same server. Their session or cache stays right there.' },
];
