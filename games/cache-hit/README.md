# Cache Hit

A one-thumb 9:16 browser game built with [OpenGame](https://github.com/nexu-io/opengame). It teaches the LRU (least recently used) cache.

Requests for keys arrive at the top. A key already in the cache is a hit and needs nothing from you. The cache holds 4 keys. On a miss with a full cache, tap the key that was used longest ago to evict it. Evict any other key and it is a strike. Three strikes and the cache is thrashing. Leave a miss waiting too long and the gateway times out. Serve all 40 requests to win.

<img src="cover.png" alt="Cache Hit: a waiting request above four cache slots, the least recently used one darkest" width="270">

## What it teaches

The game rule is the real rule:

```
if key in cache:
  cache.move_to_end(key)
else:
  if len(cache) == 4:
    cache.popitem(last=False)
  cache[key] = load(key)
```

- A hit makes that key the most recently used.
- A miss on a full cache evicts the least recently used key.
- Evicting a key that is still in use makes it miss again.

Each slot shows how many requests ago its key was used. Brighter means more recent. The end card shows this code and one sentence about why the run ended.

## Play

Play it in the browser: https://games.codewithnk.com/games/cache-hit/

To run it locally: the game is static files with ES modules, so it needs a local web server:

```
npx serve ../..
```

Open the printed URL and pick Cache Hit, or serve this folder alone with `npx serve .`.

| Input | Action |
|---|---|
| Tap or click a cache slot, or press 1 to 4 | Evict that key |
| Tap, Space or Enter | Start, restart |
| Arrow button, top left | Back to the home page |
| Speaker button, top right | Sound on or off |

The start card lists how to play.

## Files

| File | Holds |
|---|---|
| `logic.js` | The rules. Deterministic: no `Math.random`, no clock. Runs in the browser and in OpenGame's simulator. |
| `client.js` | Canvas drawing, input, Web Audio sound, and the `window.__omGame` hook OpenGame's playtest reads. |
| `learn.js` | The Learn deck: three animated concept cards (why cache, a cache is small, LRU) shown before the first play, and again from "Learn the concept" on the title card. |
| `index.html`, `style.css` | The page, HUD and title card. |
| `logic.test.mjs` | Rule tests. |

No images, no audio files, no API keys.

## Test

```
node --test logic.test.mjs
```

## The three-player check

| Player | Result |
|---|---|
| Skilled (`pilot` in `logic.js`) | Wins at tick 928, about 31 seconds, with no strike |
| Weak (evicts slots in turn on a blind rhythm, every 9 ticks) | Thrashes at tick 441 with 14 of 40 served |
| Idle (no input) | Times out at tick 340 |
