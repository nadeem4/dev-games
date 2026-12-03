# Dev Games

Small one-thumb 9:16 browser games, built with [OpenGame](https://github.com/nexu-io/opengame). Plain code: no images to generate, no audio files, no API keys.

## Games

| Game | What you do |
|---|---|
| [Deploy Day](games/deploy-day/README.md) | Catch 20 commits, dodge the bugs, ship to prod |
| [Call Stack](games/call-stack/README.md) | Drop 12 stack frames, keep only the overlap |
| [Rate Limit](games/rate-limit/README.md) | Send 50 requests through a token bucket without a `429` |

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

1. Put the game in `games/<name>/` with an `index.html` and a `cover.png` (720x1280).
2. Give the game page a back link to the menu (`<a id="back" href="../../" target="_top">`, as in the other games).
3. Add one `<li>` row for it in the `.games` list in the root `index.html`.
4. Add one row to the Games table above.

## Test

```
node --test
```
