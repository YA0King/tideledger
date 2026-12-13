# TIDELEDGER — a lantern-lit fishing day

[![make.fun](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/c/best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/YA0King/tideledger/rank.svg)](https://make.fun/c/best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/YA0King/tideledger/reward.svg)](https://make.fun/c/best-fishing-game-20261213-1200)

One day on a mountain lake, from first light to fireflies. Cast from the
dock, watch the bobber, strike the instant it plunges, then fight the fish
on a living tension line — reel while it rests, ease off while it surges,
lean against its runs or hear the line snap. Every catch is weighed, sold
and written into the day ledger: twelve species to log, a tackle shop to
spend the coins in, and a day target to beat before dusk closes the book.

The lake is a side-on cross-section, so you see the whole story at once:
sky, shore and cabin above the waterline; god rays, weed beds and fifteen
swimming fish below it; your line running from the bending rod to the
bobber, and the fish on the end of it when the fight is on. Dawn, morning,
midday, afternoon and dusk repaint the scene as the sun crosses; rare fish
rise at first and last light, and the dock lantern earns its keep after
sunset. Every sound — cast, splash, bite, straining line, coin — is
synthesised live with WebAudio. No assets, no network, no build step.

## How to play

Serve the `game/` folder with any static HTTP server and open it in a
desktop browser:

```sh
python3 -m http.server -d game 8080   # then open http://localhost:8080
```

| Input | Action |
| --- | --- |
| Mouse / ↑ ↓ | Aim the cast |
| Hold SPACE or mouse | Charge cast power, release to throw |
| SPACE / click | Strike when the bobber plunges |
| Hold SPACE | Reel in during the fight |
| A / D or ← / → | Lean against the fish's surge |
| L or B | Open the ledger & tackle shop (1–4 or click to buy) |
| P | Pause |
| M | Mute |

A day lasts six minutes. Earn 650 coins to beat the day target; log all
twelve species — from the Ember Minnow to the dusk-only Aurora Kingfish —
for a perfect ledger. Streaks pay a bonus, perfect hooks start the fight
in your favour, and four upgrade tracks (rod, line, bait, lantern) turn a
good morning into a legendary evening.

## Layout

- `game/` — the playable game: `index.html` plus ES modules in `game/src/`
  (`game.js` simulation, `art.js` procedural scenery and fish, `render.js`
  HUD/ledger, `species.js` the twelve residents and shop, `audio.js`
  synthesised sound, `input.js`, `staging.js` deterministic screenshots).
- `main.ts` — Node 22 hand-in program: copies `game/` and `screenshots/`
  to the output directory and writes `dossier.json` via
  `vendor/makefun-game.ts` (copied unchanged from the competition kit).
- `screenshots/` — four real renders of the game's own code
  (`?shot=cover|cast|fight|ledger&seed=7`, see `shots.json`).

MIT licensed. Original art, names and code throughout.
