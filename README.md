# ember-banner

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/AgusPKusuma/ember-banner/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/AgusPKusuma/ember-banner/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Ember Banner** — a turn-based tactics game about four heroes and the ground they
stand on. Lead Bram the knight, Sella the archer, Orin the ember mage and Mira the
cleric across the Blackwater Ford and into the ruined fort of Captain Varg: two
maps, six foes on each map, and terrain that changes every plan. Cinderwood blunts
blows, ashen hills extend an archer's reach, the banner fort mends whoever holds
it, and blackwater funnels both armies into killing ground.

Every strike is previewed before it lands — damage, hit chance, splash, and the
counterattack you would eat — and the battle log explains every miss. The enemy
captain thinks: his raiders focus the wounded, hunt your healer, take kills when
offered and refuse suicidal counters. Bram guards adjacent allies, Sella
hillshots at range four, Orin's fire splashes onto clustered foes, and Mira's
mend turns a losing trade around. Normal and Hard difficulties, a seeded RNG
(`?seed=123` replays the same battle), procedural art and WebAudio sound, no
assets and no network: vanilla JavaScript canvas, keyboard and mouse.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Hand in the entry (copies `game/` and `screenshots/` to `out/` and writes the dossier):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Logic tests for the pure rules (movement BFS, forecast, AI):

```sh
node tests/logic.test.mjs
```

## How to play

- **Select & move** — click a hero: blue tiles are reachable (forest and hill cost
  2, water and walls block, foes block, allies can be passed). Click a blue tile
  to move; **U** undoes the move before you attack.
- **Attack** — red tiles are strike range. Click a foe to read the damage
  forecast, click again (or Confirm) to strike. A surviving foe counterattacks
  if you stand in its range — archers cannot counter up close.
- **Classes** — Bram (Knight) guards adjacent allies for −2 damage. Sella
  (Archer) shoots 2–3 tiles, 4 from a hill. Orin (Ember Mage) splashes 3 damage
  to foes beside his target. Mira (Cleric) clicks a wounded ally in range to
  heal 12 HP.
- **Turns** — each hero acts once, then **END TURN (E)**. The enemy phase moves
  and strikes with intent. Forts heal 4 HP at the start of the owner's phase.
- **Keys** — Tab next hero, arrows + Enter full keyboard play, Esc cancel,
  Space wait, 1–4 select hero, H help, M mute, R restart.
- **Win / lose** — defeat every foe on both maps to win; if all four heroes
  fall, the banner falls. The end screen reports turns, kills and survivors.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
