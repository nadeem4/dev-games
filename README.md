# Dev Games

Small one-thumb 9:16 browser games, built with [OpenGame](https://github.com/nexu-io/opengame). Plain code: no images to generate, no audio files, no API keys.

## Games

| Game | What you do |
|---|---|
| [Deploy Day](games/deploy-day/README.md) | Catch 20 commits, dodge the bugs, ship to prod |

## Run

The site is static files, so it needs a local web server:

```
npx serve .
```

Open the printed URL and pick a game from the menu.

## Layout

| Path | Holds |
|---|---|
| `index.html` | The menu: one card per game |
| `games/<name>/` | One game: its page, rules, tests, cover and README |

## Add a game

1. Put the game in `games/<name>/` with an `index.html` and a `cover.png` (720x1280).
2. Add one `<li>` card for it in the root `index.html`.
3. Add one row to the Games table above.

## Test

```
node --test
```
