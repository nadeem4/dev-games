# Rate Limit

A one-tap 9:16 browser game built with [OpenGame](https://github.com/nexu-io/opengame). It teaches the token bucket, the algorithm behind most API rate limits.

Requests arrive in bursts and queue at the top. Tap to send one. Each send costs one token. The bucket holds 5 tokens and gains one every 0.8 seconds. Send with no whole token and you get a `429`. Three `429`s and you are banned. Let 11 requests wait and the gateway times out. Serve all 50 to win.

## What it teaches

The game rule is the real rule:

```
tokens = min(5, tokens + seconds * 1.25)
if tokens >= 1:
    tokens -= 1
    send()
else:
    reject(429)
```

- Tokens refill at a fixed rate, so the long-run speed is capped.
- The bucket size is the largest burst you can send at once.
- A full bucket gains nothing: unused tokens above the cap are lost.

The end card shows this code and one sentence about why the run ended.

<img src="cover.png" alt="Rate Limit: a bucket of tokens under a queue of waiting requests" width="270">

## Play

Play it in the browser: https://games.codewithnk.com/games/rate-limit/

To run it locally: the game is static files with ES modules, so it needs a local web server:

```
npx serve ../..
```

Open the printed URL and pick Rate Limit, or serve this folder alone with `npx serve .`.

| Input | Action |
|---|---|
| Tap, click, Space or Enter | Start, send one request, restart |
| Arrow button, top left | Back to the home page |
| Speaker button, top right | Sound on or off |

The start card lists how to play.

## Files

| File | Holds |
|---|---|
| `logic.js` | The rules. Deterministic: no `Math.random`, no clock. Runs in the browser and in OpenGame's simulator. |
| `client.js` | Canvas drawing, input, Web Audio sound, and the `window.__omGame` hook OpenGame's playtest reads. |
| `learn.js` | The Learn deck: five animated concept cards (why limit, token bucket, fixed window, sliding window, leaky bucket) shown before the first play, and again from "Learn the concept" on the title card. |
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
| Skilled (`pilot` in `logic.js`) | Wins at tick 1182, about 39 seconds, with no `429` |
| Weak (sends on a blind rhythm, every 7 ticks) | Banned at tick 525 with 22 of 50 served |
| Idle (no input) | Times out at tick 318 |
