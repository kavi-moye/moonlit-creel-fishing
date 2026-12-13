# Moonlit Creel

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Playable in browser](https://img.shields.io/badge/play-static%20HTML5-7fd8c9.svg)](game/index.html)
[![No build step](https://img.shields.io/badge/build-none-ffc46b.svg)](#run-it)
[![make.fun bounty](https://img.shields.io/badge/make.fun-fishing%20game-b4656f.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/kavi-moye/moonlit-creel-fishing/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/kavi-moye/moonlit-creel-fishing/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

A dusk fishing game in one static page. You fish from a lantern dock on a
quiet lake: aim with the mouse, charge the cast, read the bobber's nibbles,
strike when it plunges, then work the reel against a tension meter while
the fish runs left and right. Every catch is weighed, priced and written
into your catch log; coins buy better rods, lines, bait and lanterns.

![Moonlit Creel — waiting on the bobber](screenshots/1-moonlit-cover.jpg)

## The night

- **Four spots** — Reed Shallows, Lantern Jetty, The Deep Hole and the
  Sunken Bell — each with its own water depth, reeds and fish table.
  Landing near a spot's heart draws the shy, valuable fish; landing wide
  draws the bold little ones.
- **Eight invented species**, from the Silver Dace to the legendary Bell
  Sturgeon, each with its own colours, depth, fight and price. The log
  remembers counts, best weights and what each species has earned you.
- **A fight you read, not mash**: hold to reel, release to ease tension,
  lean ←/→ against the run. Trout leap, pike surge, carp plod — and twine
  snaps if you bully them.
- **Gear that changes the cast**: rod reach, line strength, bait allure
  and lantern glow, three tiers each in the tackle shop.
- **A living lake**: five named watches from first dusk to first grey,
  a climbing moon, fireflies, reed beds, and fully synthesised WebAudio —
  plops, reel clicks, a creaking line, crickets. No audio or image files.

![Fighting a Lantern Trout on the tension meter](screenshots/2-tension-fight.jpg)

## Controls

| Input | Action |
| --- | --- |
| Mouse | Aim the cast |
| Hold click / Space, release | Charge and throw |
| Click / Space when the bobber plunges | Strike |
| Hold | Reel in |
| Release | Ease tension |
| ← / → | Lean against the fish's run |
| 1–4 | Change fishing spot |
| L / B / M | Catch log / tackle shop / sound |
| R | Reel the bobber back in |

## Run it

Serve the `game/` folder with any static server and open `index.html`:

```sh
python3 -m http.server --directory game 8000
# then visit http://localhost:8000
```

Useful URL parameters: `?seed=any-text` replays the same lake,
`?bot=1` lets a tireless demo angler fish for you.

## Layout

- `game/index.html`, `game/styles.css` — page and interface chrome
- `game/src/fishing.js` — casting, bites and the fight (pure simulation)
- `game/src/render.js` — the painted lake, angler, fish and meters
- `game/src/species.js` — species, spots, gear and the night's watches
- `game/src/state.js` — creel, coins and the persistent catch log
- `game/src/ui.js` — HUD, spot tabs, log and shop panels
- `game/src/sound.js` — synthesised night sounds
- `game/src/rng.js` — seeded randomness
- `game/src/main.js` — input, prompts, demo bot, screenshot staging
- `main.ts` + `vendor/makefun-game.ts` — the make.fun hand-in program

MIT licensed. Built for the make.fun best-fishing-game bounty.
