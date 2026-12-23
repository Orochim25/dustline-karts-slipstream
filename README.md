# DUSTLINE KARTS: SLIPSTREAM CHAIN — 5 Tracks, 12 Racers, Chain Boost x3

[![make.fun](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/Orochim25/dustline-karts-slipstream/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/Orochim25/dustline-karts-slipstream/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

A desert kart racer built around one verb: **tail, chain, blast**.
Sit in a rival's slipstream to stack chain links — cash out early for a
small boost, or hold the draft to **chain x3** and fire a mega-boost
through the pack.

## The game

- **5 circuits** — Coyote Canyon, Mirage Oasis, Salt Flat Sprint, Sunken
  Ruins and the Dust Storm Final, each with its own scenery and shortcut.
- **12 racers** — 11 named rivals with fair rubber-banding who also hunt
  your slipstream and use their items.
- **Slipstream chain** — drafting tugs you forward; every link is a
  decision: spend it or risk it for the mega-boost.
- **6 mirage items** — Turbo Cactus, Dust Devil, Mirage Shield,
  Tumbleweed Bomb, Sun Flare and Oasis Surge, drawn with
  position-weighted comeback odds.
- **3 laps**, live standings, pinned minimap, clock-detailed
  speedometer, race log and a podium ceremony.

## Controls

| Key | Action |
| --- | --- |
| Arrows / WASD | Drive |
| Space / Shift | Drift |
| E | Use item |
| Enter | Start / next track |
| ← → on cover | Choose circuit |

## Run it

Static files, no build step, no network: serve `game/` with any static
server and open `index.html` in desktop Chrome. The hand-in program is
`main.ts` (Node 22): it copies `game/` and `screenshots/` to the output
directory and writes `dossier.json`.

Source layout: `game/src/config.js` (tuning), `tracks.js` (circuits),
`kart.js` (physics, AI, slipstream), `items.js`, `render.js` (world),
`hud.js` (interface and screens), `audio.js` (synth), `main.js` (loop).
