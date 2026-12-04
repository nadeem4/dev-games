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

test('each concept row on the home page shows its game\'s card count', () => {
  const wrong = [];
  for (const g of games.filter(g => existsSync(`games/${g}/learn.js`))) {
    // learn.js touches the DOM on import, so its cards are counted from the source.
    const count = readFileSync(`games/${g}/learn.js`, 'utf8').match(/\btitle:/g).length;
    const shown = home.slice(0, home.lastIndexOf(`./concepts/${g}/`)).match(/(\d+) cards/g)?.at(-1);
    if (shown !== `${count} cards`) wrong.push(`${g} shows ${shown}, has ${count}`);
  }
  assert.deepEqual(wrong, [], `card counts in index.html: ${wrong.join('; ')}`);
});
