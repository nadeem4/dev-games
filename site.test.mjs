import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';

const games = readdirSync('games', { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name);
const home = readFileSync('index.html', 'utf8');

test('every game folder is linked from the home page', () => {
  const missing = games.filter(g => !home.includes(`href="./games/${g}/"`));
  assert.deepEqual(missing, [], `games not linked from index.html: ${missing.join(', ')}`);
});

test('every game with a learn.js has a concept page', () => {
  const missing = games.filter(g => existsSync(`games/${g}/learn.js`) && !existsSync(`concepts/${g}/index.html`));
  assert.deepEqual(missing, [], `games with cards but no concepts/<name>/index.html: ${missing.join(', ')}`);
});
