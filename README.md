# Dev Games

Small one-thumb 9:16 browser games, built with [OpenGame](https://github.com/nexu-io/opengame). Plain code: no images to generate, no audio files, no API keys.

## Games

Click a game to play it in the browser. All games: https://games.codewithnk.com

| [<img src="games/deploy-day/cover.png" alt="Deploy Day: a rocket between lanes of green commits and red bugs" width="220">](https://games.codewithnk.com/games/deploy-day/) | [<img src="games/call-stack/cover.png" alt="Call Stack: coloured frames named after functions, stacked in a tower" width="220">](https://games.codewithnk.com/games/call-stack/) | [<img src="games/rate-limit/cover.png" alt="Rate Limit: a bucket of tokens under a queue of waiting requests" width="220">](https://games.codewithnk.com/games/rate-limit/) |
|:---:|:---:|:---:|
| **[Deploy Day](https://games.codewithnk.com/games/deploy-day/)** | **[Call Stack](https://games.codewithnk.com/games/call-stack/)** | **[Rate Limit](https://games.codewithnk.com/games/rate-limit/)** |
| Catch 20 commits, dodge the bugs, ship to prod. | Drop 12 stack frames, keep only the overlap. | Send 50 requests through a token bucket without a `429`. Teaches the token bucket. |
| [Rules and code](games/deploy-day/README.md) | [Rules and code](games/call-stack/README.md) | [Rules and code](games/rate-limit/README.md) |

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
| `games/<name>/` | One game: its page, rules, tests, cover and README |

## Add a game

1. Put the game in `games/<name>/` with an `index.html` and a `cover.png` (720x1280), a screenshot of the game in play. The menu and the READMEs both show it.
2. Give the game page a back link to the menu (`<a id="back" href="../../" target="_top">`, as in the other games).
3. Add one `<li>` row for it in the `.games` list in the root `index.html`.
4. Add one column for it to the Games table above: screenshot, name, one line, and README link.

## Test

```
node --test
```
