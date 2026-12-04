# Load Balancer

A one-thumb 9:16 browser game built with [OpenGame](https://github.com/nexu-io/opengame). It teaches load balancing with least connections.

Requests arrive at the top, one at a time. Each is small, medium or large, which is how long it holds a connection once routed. Three servers hold 4 connections each. Tap the server with the fewest open connections. Send a request to a full server and it is dropped with a 503 error: three of those end the run. Leave a request waiting too long and the gateway times out. Serve all 40 requests to win.

<img src="cover.png" alt="Load Balancer: a waiting request above three servers with different numbers of open connections" width="270">

## What it teaches

The game rule is the real rule:

```
server = min(servers, key=lambda s: s.connections)
server.connections += 1
```

- A request holds a connection until it finishes. Big requests hold it longer.
- Round robin ignores that, so one server can fill up while the others sit idle.
- Least connections sends each request where there is the most room.

Each server shows its open connections as a stack and a count such as 2/4. The Learn deck also covers why to balance load and hashing. The end card shows the code above and one sentence about why the run ended.

## Play

Play it in the browser: https://games.codewithnk.com/games/load-balancer/

To run it locally: the game is static files with ES modules, so it needs a local web server:

```
npx serve ../..
```

Open the printed URL and pick Load Balancer, or serve this folder alone with `npx serve .`.

| Input | Action |
|---|---|
| Tap or click a server, or press 1 to 3 | Route the waiting request to it |
| Tap, Space or Enter | Start, restart |
| Arrow button, top left | Back to the home page |
| Speaker button, top right | Sound on or off |

The start card lists how to play.

## Files

| File | Holds |
|---|---|
| `logic.js` | The rules. Deterministic: no `Math.random`, no clock. Runs in the browser and in OpenGame's simulator. |
| `client.js` | Canvas drawing, input, Web Audio sound, and the `window.__omGame` hook OpenGame's playtest reads. |
| `learn.js` | The Learn deck: four animated concept cards (why balance load, round robin, least connections, hashing) shown before the first play, and again from "Learn the concept" on the title card. |
| `index.html`, `style.css` | The page, HUD and title card. |
| `logic.test.mjs` | Rule tests. |

No images, no audio files, no API keys.

## Test

```
node --test logic.test.mjs
```

## The player check

| Player | Result |
|---|---|
| Skilled (`pilot` in `logic.js`) | Wins at tick 1019, about 34 seconds, with no strike |
| Round robin (servers 1, 2, 3 in turn, routed the moment each request arrives) | 503 at tick 732 with 28 of 40 served |
| Always server 1 | 503 at tick 239 with 4 of 40 served |
| Idle (no input) | Times out at tick 150 |
