# PAPAN PASANG — Wayang Tide Tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/phothan26/makefun-tactics-game-20261213/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/phothan26/makefun-tactics-game-20261213/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

A turn-based tactics game where a **wayang shadow-puppet troupe** battles
sea-spirits on a **tidal stage-board** that physically changes every round.
You don't win by trading damage — you win by reading the tide and the marks.

## Four systems, one board

1. **🌊 Tide board** — a 4-phase tide (Low → Rising → High → Falling) floods
   and drains rows of the 10×7 grid each round. When the current runs, every
   unanchored unit **drifts** one tile (arrow badges preview it). Coral rock,
   bamboo stages, market stalls and volcano rock anchor you.
2. **☀≈ Role swap** — every puppet has two faces: a LAND role at low tide and
   a SEA role at high tide (Spearman ⇄ Harpooner, Shield-Bearer ⇄ Tide-Healer,
   Drummer ⇄ Storm-Caller, Dancer ⇄ Wave-Rider). Move, range, damage and
   special all change with the water; the unit card shows both faces.
3. **🪭 Telegraphed strikes** — spirits never hit instantly. They mark tiles
   with red wayang-fan glyphs one round ahead (single, line of 3, or cross of
   5); the strike lands next turn unless you step out, or kill / stun / shove
   the marker. You also get one Wave Trap per battle.
4. **🔔 Dalang's gamelan** — ending a puppet's turn on a glowing ♪ beat tile
   charges the meter; spend 4 on a board-wide **Gong Shock** that shoves every
   spirit one tile, scattering its telegraphs into deep water and rock.

## The campaign

Three battles on maps that end, with a star score (win / no deaths / beat the
round par): **Tidal Village → Flooded Night Market → Volcano Shore**, where
**Ratu Ombak, the Tide Queen** floods an extra row and marks a cross of doom.
Lose if the troupe is wiped out — or if Ki Dalang, the puppet-master, falls.

Initiative turn order, movement + attack-range highlights, damage forecast
before you commit, enemy AI that swims into marking range and aims at your
weakest puppet, help / pause / mute / restart, mouse + keyboard, and
WebAudio-synthesised gamelan plucks and gong (no audio files, no network,
no external assets — original canvas art throughout).

## Controls

| Input | Action |
| --- | --- |
| Mouse click | Select / move / attack / inspect |
| Arrows + Enter | Move cursor, confirm |
| Tab | Cycle puppets |
| 1 / 2 | Attack mode / special |
| Space | Done (end this puppet's turn) |
| H / P / M / R | Help / pause / mute / restart battle |

## Run it

Static files, no build step. Serve `game/` with any static server, or:

```sh
node serve.ts        # http://localhost:8077/
node main.ts         # hand-in: copies game/ + screenshots/ to $MAKEFUN_OUTPUT_DIR (or /output) and writes dossier.json
```

Deterministic screenshot scenes: `?shot=cover|roles|telegraph|victory&seed=1`
(see `shots.json`).

Built for the make.fun bounty
[best-turn-based-tactics-game-20261213-1600](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600).
New to make.fun? Join with referral code
[`t7e39kme`](https://make.fun/r/t7e39kme).

MIT licensed — see [LICENSE](LICENSE).
