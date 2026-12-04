# Dev Games

Small one-thumb browser games for developers, and a page per concept they teach. Live at games.codewithnk.com.

## Constraints
- Who uses it: developers learning one concept in a spare few minutes, on a phone or a desktop. One maintainer.
- Scale: 5 games and 3 concepts today; expected to pass 8 concepts and gain story games.
- Optimises for: static files with no build step and no dependencies; a new game added in under an hour.
- Will not spend effort on: accounts, a backend, frameworks, analytics.

## Check and release

Check command: node --test

Release targets:
- site: vercel, from ., auto-release: yes

## Commands
- Setup: none
- Run: `npx serve .`

## Layout
- `index.html`: home page with the Concepts, Arcade and Stories shelves; rows are written by hand
- `concepts/<game>/index.html`: one concept page per game that has `learn.js`; cards come from `assets/concept.js`
- `games/<name>/`: one game (page, rules, tests, cover, README); `learn.js` exports its concept `cards`
- `assets/site.css`: shared styles for the home and concept pages
- `assets/concept.js`: runs the cards of a concept page and plays the game in the phone frame
- `assets/learn.js`, `assets/learn.css`: the card overlay a game shows inside itself
- `assets/fonts/`: self-hosted Bricolage Grotesque
- `assets/readme/`: README card images
- `site.test.mjs`: fails when a game is not linked from home, has cards but no concept page, or its home row shows the wrong card count

## Conventions
- Pages are plain HTML, CSS and ES modules. No build step, no npm packages, no network fonts.
- Buttons have a 10px corner radius; filled ones carry `box-shadow: inset 0 -3px 0 #00000040`. No pills.
- Each game has one tint, set as `--tint` on its rows and concept page.
- Game pages and rules do not change for the site; a concept page imports the game's own `learn.js`.
- Numbers shown on a page that copy data held elsewhere (card counts) are checked by a test.
