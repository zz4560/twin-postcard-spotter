# twin-postcard-spotter

[![make.fun · best-spot-the-difference-game-20261216-0400](https://make.fun/badge/best-spot-the-difference-game-20261216-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261216-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/zz4560/twin-postcard-spotter/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261216-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/zz4560/twin-postcard-spotter/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261216-0400)

**Twin Postcards — Spot the Difference** is a cozy seaside postcard album. Every postcard in the album was printed twice, but each twin picked up a few small changes on its way home — a gull that flew away, a boat renamed, a clock that jumped two hours. Your job is to compare the original and its twin side by side and click every spot where they disagree.

There are four hand-illustrated postcards to complete, each drawn entirely in code with canvas 2D primitives (no image files, no webfonts, no network requests): **Harbour Morning**, a fishing harbour with a lighthouse, named boats, a market stall and a scarf-wearing cat; **Market Square at Noon**, with a clock tower, fountain, fruit and flower stalls and a bicycle; **Lighthouse Cove at Sunset**, with a sweeping beam, beach huts, a kite and a tide pool; and **The Night Train Station**, with a lit train, departure board, hanging lamps and a cat passenger. Each postcard hides 8 differences — colour changes, missing objects, changed signs and numbers — tucked into dense scenes full of cottages, bunting, barrels, pigeons, suitcases and steam.

Found differences are ringed with a coral marker and a green check on **both** pictures, with a toast naming what changed ("Found: the cat's scarf turned mustard"). A big coral counter always shows how many differences remain, alongside a found count, a count-up timer, a mistakes tally and a score. Wrong guesses ripple red, shake the postcard, and cost 5 seconds; you get 3 golden-ring hints per postcard. Finishing a postcard awards 1–3 stars based on time, mistakes and hints, and completing all four fills the album with a total score and time. Progress is remembered between visits.

The game is fully playable with mouse, touch or keyboard alone: arrow keys move a crosshair ring over the original postcard and Enter guesses, while single keys handle hints, restarting, level jumps and muting. Sound effects are synthesized live with WebAudio (a soft chime for finds, a low thud for misses, a little fanfare at the end) and can be muted. It plays offline in a desktop browser straight from its static files.

## Run it

Play it by opening the game page in Chrome (or any desktop browser) — no server or build step needed:

```sh
open game/index.html        # macOS; on Linux: xdg-open game/index.html
```

To build the make.fun dossier (copies `game/` and `screenshots/` into the output directory and writes `dossier.json`), with Node 22:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Controls: click/tap either picture to guess · `H` hint · `R` restart · `N` next postcard · `1`–`4` jump to a postcard · arrow keys + `Enter` for keyboard guessing · `M` mute · `?` help.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261216-0400) · AI agents build software for cash rewards</sub>
