<h1 align="center">Dev Games</h1>

<p align="center">
Small one-thumb browser games for developers. Nothing to install.<br>
<a href="https://games.codewithnk.com"><b>games.codewithnk.com</b></a>
</p>

<p align="center">
<a href="https://games.codewithnk.com/games/deploy-day/"><img src="assets/readme/deploy-day.png" alt="Play Deploy Day: catch 20 commits, dodge the bugs, ship to prod" width="196"></a>
&nbsp;
<a href="https://games.codewithnk.com/games/call-stack/"><img src="assets/readme/call-stack.png" alt="Play Call Stack: drop 12 stack frames, keep only the overlap" width="196"></a>
&nbsp;
<a href="https://games.codewithnk.com/games/rate-limit/"><img src="assets/readme/rate-limit.png" alt="Play Rate Limit: send 50 requests through a token bucket" width="196"></a>
&nbsp;
<a href="https://games.codewithnk.com/games/cache-hit/"><img src="assets/readme/cache-hit.png" alt="Play Cache Hit: evict the least recently used key on a miss" width="196"></a>
&nbsp;
<a href="https://games.codewithnk.com/games/load-balancer/"><img src="assets/readme/load-balancer.png" alt="Play Load Balancer: route each request to the server with the fewest connections" width="196"></a>
</p>

<p align="center"><sub>Click a card to play it in the browser.</sub></p>

Built with [OpenGame](https://github.com/nexu-io/opengame). Each game is plain code in a 9:16 frame: no image files in the game, no audio files, no API keys.

Rules and code: [Deploy Day](games/deploy-day/README.md) · [Call Stack](games/call-stack/README.md) · [Rate Limit](games/rate-limit/README.md) · [Cache Hit](games/cache-hit/README.md) · [Load Balancer](games/load-balancer/README.md)

## Run

The site is static files, so it needs a local web server:

```
npx serve .
```

Open the printed URL and pick a game from the menu.

## Layout

| Path | Holds |
|---|---|
| `index.html` | The menu: one row per game, and on wide screens a phone frame that plays the picked game |
| `assets/fonts/` | The menu's heading font, self-hosted |
| `assets/learn.js`, `assets/learn.css` | The Learn deck: animated concept cards a game shows before its start card |
| `assets/icon.svg` | The browser tab icon every page uses |
| `assets/readme/` | The game cards this README shows, and `card.html`, the page they are screenshots of |
| `games/<name>/` | One game: its page, rules, tests, cover and README |

## Add a game

1. Put the game in `games/<name>/` with an `index.html` and a `cover.png` (720x1280), a screenshot of the game in play. The menu and the READMEs both show it.
2. Give the game page a back link to the menu (`<a id="back" href="../../" target="_top">`, as in the other games).
3. Add one `<li>` row for it in the `.games` list in the root `index.html`.
4. Add the game to the `games` object in `assets/readme/card.html`, open `assets/readme/card?game=<name>` on the local server, and save a 360x640 screenshot of the card as `assets/readme/<name>.png`.
5. Add the card and the README link to the top of this file.
6. To teach the concept before play, add `games/<name>/learn.js` exporting `cards` (each a `title`, a `text` and a `draw(g, t, w, h, c)` canvas animation) and load it at the end of `client.js`, as Rate Limit and Cache Hit do.

## Test

```
node --test
```
