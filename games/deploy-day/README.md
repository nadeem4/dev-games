# Deploy Day

A one-thumb 9:16 browser game built with [OpenGame](https://github.com/nexu-io/opengame).

Steer the deploy rocket across three lanes. Catch 20 commits to ship to production. Three bug hits and the deploy fails. You have 75 seconds.

<img src="cover.png" alt="Deploy Day: a rocket between lanes of green commits and red bugs" width="270">

## Play

Play it in the browser: https://games.codewithnk.com/games/deploy-day/

To run it locally: the game is static files with ES modules, so it needs a local web server:

```
npx serve ../..
```

Open the printed URL and pick Deploy Day, or serve this folder alone with `npx serve .`.

| Input | Action |
|---|---|
| Left / Right arrow, or A / D | Change lane |
| Tap or click left or right of the rocket | Change lane |
| Enter or Space | Start, restart |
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

OpenGame does not accept a game until three simulated players get the right result. For this game:

| Player | Result |
|---|---|
| Skilled (`pilot` in `logic.js`) | Wins at tick 543, about 18 seconds |
| Weak (switches lane on a blind rhythm) | Loses with 10 of 20 commits |
| Idle (no input) | Loses at tick 648, under the 2,500 tick limit |

Two rules make idle lose: bugs favour the rocket's lane, and commits never spawn in it.
