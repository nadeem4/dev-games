# Call Stack

A one-tap 9:16 browser game built with [OpenGame](https://github.com/nexu-io/opengame).

A stack frame slides from side to side. Drop it on the stack. Only the part that overlaps stays, so each miss makes the next frame narrower. Stack 12 frames to return clean. Miss the stack and it crashes. Wait 5 seconds on one frame and the request times out.

<img src="cover.png" alt="Call Stack: coloured frames named after functions, stacked in a tower" width="270">

## Play

Play it in the browser: https://games.codewithnk.com/games/call-stack/

To run it locally: the game is static files with ES modules, so it needs a local web server:

```
npx serve ../..
```

Open the printed URL and pick Call Stack, or serve this folder alone with `npx serve .`.

| Input | Action |
|---|---|
| Tap, click, Space or Enter | Start, drop the frame, restart |
| Arrow button, top left | Back to the home page |
| Speaker button, top right | Sound on or off |

The start card lists how to play.

## Files

| File | Holds |
|---|---|
| `logic.js` | The rules. Deterministic: no `Math.random`, no clock. Runs in the browser and in OpenGame's simulator. |
| `client.js` | Canvas drawing, input, Web Audio sound, and the `window.__omGame` hook OpenGame's playtest reads. |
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
| Skilled (`pilot` in `logic.js`) | Wins at tick 169, about 6 seconds |
| Weak (drops on a blind rhythm, every 37 ticks) | Crashes with 2 of 12 frames |
| Idle (no input) | Times out at tick 150 |
