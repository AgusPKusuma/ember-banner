// Node unit tests for the pure tactics rules (world.js + ai.js).
// Run: node tests/logic.test.mjs   — exits non-zero on the first failure count > 0.
import { MAPS, DIFFICULTIES } from '../game/src/config.js';
import { makeRng } from '../game/src/random.js';
import {
  battleOutcome, canHitFrom, forecast, key, parseMap, reachableTiles,
  resolveStrike, spawnArmies,
} from '../game/src/world.js';
import { planEnemy } from '../game/src/ai.js';

let passed = 0, failed = 0;
function check(name, cond) {
  if (cond) { passed++; console.log(`ok - ${name}`); }
  else { failed++; console.log(`FAIL - ${name}`); }
}

const tiles = parseMap(MAPS[0]);
const { players, enemies } = spawnArmies(MAPS[0], DIFFICULTIES.normal);
const units = [...players, ...enemies];
const [bram, sella, orin, mira] = players;

check('map parses to 12x9', tiles.length === 9 && tiles.every((r) => r.length === 12));
check('squad of 4 vs 6 foes on map 1', players.length === 4 && enemies.length === 6);
check('map 2 has 6 foes incl. warlord', MAPS[1].enemies.length === 6 &&
  MAPS[1].enemies.some((e) => e.cls === 'warlord'));

// Movement: Bram (move 4) cannot cross the Blackwater column (cols 4-5 rows 2-8)
// in one move from spawn, and cannot end on a friendly tile.
const reach = reachableTiles(bram, tiles, units);
check('reachable includes own tile at cost 0', reach.get(key(bram.x, bram.y)).cost === 0);
check('water is impassable', ![...reach.values()].some((t) => tiles[t.y][t.x] === 'W'));
check('cannot stop on Sella', !reach.has(key(sella.x, sella.y)));
check('all reachable costs within move', [...reach.values()].every((t) => t.cost <= bram.move));
check('paths start at unit and step adjacently', [...reach.values()].every((t) =>
  t.path[0].x === bram.x && t.path[0].y === bram.y &&
  t.path.every((p, i) => i === 0 ||
    Math.abs(p.x - t.path[i - 1].x) + Math.abs(p.y - t.path[i - 1].y) === 1)));

// Forest costs 2: a unit beside forest spends 2 entering it.
const forestReach = reachableTiles(sella, tiles, units);
const forestTile = [...forestReach.values()].find((t) => tiles[t.y][t.x] === 'F');
check('forest entry costs 2 (path cost >= 2)', !forestTile || forestTile.cost >= 2);

// Range: archer cannot hit adjacent, can hit at 3; hill extends to 4.
const dummy = { x: sella.x + 1, y: sella.y };
check('archer cannot hit adjacent', !canHitFrom(sella, tiles, sella.x, sella.y, dummy));
check('archer hits at range 3', canHitFrom(sella, tiles, sella.x, sella.y, { x: sella.x + 3, y: sella.y }));
// Hill at (4,1) on map 1 row1 '.F..H...#...' -> col4 is H.
check('hillshot extends archer to range 4', tiles[1][4] === 'H' &&
  canHitFrom(sella, tiles, 4, 1, { x: 8, y: 1 }));

// Forecast: knight vs raider on open ground; forest defender takes less, hit drops.
const ghor = enemies[0];
ghor.x = bram.x + 1; ghor.y = bram.y; // open ground beside Bram
const open = forecast(bram, ghor, tiles, units);
check('forecast damage = atk - def on open ground', open.damage === Math.max(1, bram.atk - ghor.def));
check('forecast hit 92 on open ground', open.hit === 92);
check('raider counters a melee attacker', open.counter !== null);
// Move Ghor into forest at (2,0): damage -2, hit -15.
const forestForecast = (() => {
  const gx = ghor.x, gy = ghor.y;
  ghor.x = 2; ghor.y = 0;
  const f = forecast(bram, ghor, tiles, units, 2, 1);
  ghor.x = gx; ghor.y = gy;
  return f;
})();
check('forest defender: -2 damage, 77% hit', forestForecast.damage === open.damage - 2 &&
  forestForecast.hit === 77);

// Aegis Guard: Sella beside Bram takes 2 less (same open attacker ground both times).
sella.x = 0; sella.y = 0;
const raiderAtk = forecast(ghor, sella, tiles, units, 1, 0);
sella.x = bram.x; sella.y = bram.y + 1; // beside Bram (temporarily)
const guarded = forecast(ghor, sella, tiles, units, 0, 5);
check('Aegis Guard blunts damage by 2 and is flagged', guarded.guarded && guarded.damage === raiderAtk.damage - 2);

// Mage splash targets: foes adjacent to the primary target.
const mud = enemies.find((e) => e.name === 'Mud');
mud.x = ghor.x + 1; mud.y = ghor.y;
const splashF = forecast(orin, ghor, tiles, units, ghor.x - 1, ghor.y);
check('mage forecast lists splash target', splashF.splash === 3 &&
  splashF.splashTargets.some((t) => t.name === 'Mud'));

// Deterministic combat: same seed, same outcome; lethal damage kills.
const rngA = makeRng(42), rngB = makeRng(42);
const hpBefore = ghor.hp;
const r1 = resolveStrike(bram, ghor, tiles, units, rngA);
const hpAfterFirst = ghor.hp;
ghor.hp = hpBefore; ghor.alive = true;
mud.hp = mud.maxHp; mud.alive = true;
const r2 = resolveStrike(bram, ghor, tiles, units, rngB);
check('seeded strike is deterministic', r1.hit === r2.hit && ghor.hp === hpAfterFirst);
// Counterattack damage matches the forecast's counter number (the -2 penalty).
ghor.hp = ghor.maxHp; ghor.alive = true;
const counterForecast = forecast(bram, ghor, tiles, units);
const bramHpBefore = bram.hp;
const counterStrike = resolveStrike(ghor, bram, tiles, units, { next: () => 0 }, true);
check('counter strike deals forecast counter damage',
  counterStrike.hit && bramHpBefore - bram.hp === counterForecast.counter.damage);
bram.hp = bram.maxHp;

ghor.hp = 1;
const lethal = resolveStrike(bram, ghor, tiles, units, { next: () => 0 });
check('lethal strike kills and reports death', lethal.hit && !ghor.alive &&
  lethal.events.some((e) => e.type === 'death'));
ghor.hp = ghor.maxHp; ghor.alive = true;

// AI: a raider next to a 1-HP hero takes the kill; a distant foe marches closer.
mira.hp = 1;
ghor.x = mira.x + 1; ghor.y = mira.y;
const killPlan = planEnemy(ghor, tiles, units);
check('AI takes the lethal strike on the wounded cleric',
  killPlan.target && killPlan.target.name === 'Mira');
mira.hp = mira.maxHp;
const far = enemies.find((e) => e.name === 'Pell');
const before = Math.min(...players.map((p) => Math.abs(p.x - far.x) + Math.abs(p.y - far.y)));
const marchPlan = planEnemy(far, tiles, units);
const after = Math.min(...players.map((p) =>
  Math.abs(p.x - marchPlan.dest.x) + Math.abs(p.y - marchPlan.dest.y)));
check('AI marches toward the squad when out of range', marchPlan.target === null && after < before);

// Outcome detection.
for (const e of enemies) e.alive = false;
check('all foes dead = victory', battleOutcome(units) === 'victory');
for (const e of enemies) e.alive = true;
for (const p of players) p.alive = false;
check('all heroes dead = defeat', battleOutcome(units) === 'defeat');

// Full AI-vs-AI sanity: simulate enemy plans repeatedly, no crashes, heroes take damage.
for (const u of units) { u.alive = true; u.hp = u.maxHp; }
const simRng = makeRng(7);
let heroDamage = 0;
for (let round = 0; round < 6; round++) {
  for (const e of enemies.filter((u) => u.alive)) {
    const plan = planEnemy(e, tiles, units);
    e.x = plan.dest.x; e.y = plan.dest.y;
    if (plan.target && plan.target.alive) {
      const hp = plan.target.hp;
      resolveStrike(e, plan.target, tiles, units, simRng);
      heroDamage += hp - plan.target.hp;
    }
  }
}
check('simulated enemy phases deal damage without crashing', heroDamage > 0);

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
