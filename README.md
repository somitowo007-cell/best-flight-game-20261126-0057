# Sky Courier: Ring Run

![make.fun](https://make.fun/badge/best-flight-game-20261126-0057.svg)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/somitowo007-cell/best-flight-game-20261126-0057/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/somitowo007-cell/best-flight-game-20261126-0057/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

A complete, original flight game for the make.fun "best flight game" bounty.
You are a sky courier in a little prop plane: fly three sorties over rolling
fields, a winding river and mountain ridges — thread golden rings, dodge storm
cells, mind your fuel and hull, and finish by landing on the home runway.

## The sorties

1. **Ring Run** — fly through 8 golden rings.
2. **Canyon Dash** — 10 tighter rings with more storm cells.
3. **Home Landing** — 6 rings, then land: slow, low and centred on the runway.

Rings score more in a combo and return a little fuel. Red fuel cans top up the
tank. Storm cells and terrain scrapes damage the hull. Running dry means a
glide and a forced landing in a field. Landing smoothness pays a bonus.

## Controls

- **Bank / turn:** Arrow Left/Right or A/D
- **Climb / dive:** Arrow Up/Down
- **Throttle:** W/S (or + / −)
- **Mouse / touch:** hold and move — offset from centre steers
- **Pause:** P or Esc · **Mute:** M · **Restart:** R · **Start:** Space or click

The HUD shows altitude, speed, heading on a compass tape, vertical speed,
throttle, fuel, hull and an artificial horizon, with an arrow to the next ring.

## How to run

The game is static files under `game/` with no build step and no network
request. Serve it with the included server (Node 22.18+):

```sh
node serve.ts
# open http://localhost:8080
```

To hand the entry in (copies `game/` and `screenshots/` to the output
directory and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`?seed=N` fixes the course; `?shot=cover|title|landing|end&seed=N` stages the
deterministic scenes used for the screenshots in `screenshots/`.

## Layout

- `game/index.html` — the page; `game/src/` — one module per job:
  `config.js` (tuning, missions), `world.js` (flight model and rules),
  `render.js` (chase view and instruments), `input.js`, `audio.js`
  (generated WebAudio sound, no files), `random.js` (seeded course),
  `shots.js` (screenshot staging), `main.js` (boot and loop).
- `main.ts` — the entry program; `vendor/makefun-game.ts` — the kit's
  dossier library, unchanged. `serve.ts` — local static server.

MIT licensed — see `LICENSE`.
