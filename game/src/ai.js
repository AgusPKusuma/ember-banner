// Enemy brain. Each foe scores every tile it can reach combined with every
// hero it could strike from there — damage dealt, a kill, focus on the wounded,
// terrain it would stand on, minus the counterattack it would eat — and takes
// the best line. With nobody in reach it marches toward the nearest hero,
// preferring cover on the way. Pure functions over world.js rules.

import { canHitFrom, forecast, manhattan, reachableTiles, terrainAt } from './world.js';

function scoreStrike(enemy, dest, target, tiles, units) {
  const f = forecast(enemy, target, tiles, units, dest.x, dest.y);
  const expected = f.damage * (f.hit / 100);
  let score = expected * 10;
  if (f.kills) score += 120;                       // finish them
  score += (1 - target.hp / target.maxHp) * 35;    // focus the wounded
  if (target.cls === 'cleric') score += 18;        // kill the healer first
  if (target.cls === 'mage') score += 10;
  score += f.splashTargets.length * f.splash * 6;  // splash value
  if (f.counter) score -= f.counter.damage * (f.counter.hit / 100) * 7;
  if (f.counter && f.counter.kills) score -= 90;   // don't suicide
  const ground = terrainAt(tiles, dest.x, dest.y);
  score += ground.def * 4 + ground.atk * 3 + ground.avoid * 0.15;
  score -= dest.cost * 0.4;                        // slight economy of motion
  return score;
}

// Plan one enemy's whole activation: { path, dest, target|null }.
export function planEnemy(enemy, tiles, units) {
  const reach = reachableTiles(enemy, tiles, units);
  const heroes = units.filter((u) => u.alive && u.side === 'player');
  let best = null;
  for (const dest of reach.values()) {
    for (const hero of heroes) {
      if (!canHitFrom(enemy, tiles, dest.x, dest.y, hero)) continue;
      const score = scoreStrike(enemy, dest, hero, tiles, units);
      if (!best || score > best.score) best = { score, dest, target: hero };
    }
  }
  if (best) return { path: best.dest.path, dest: best.dest, target: best.target };

  // No strike available: close the distance to the nearest hero, favouring
  // defensive ground among equally-close tiles. The fort's heal also pulls.
  let march = null;
  for (const dest of reach.values()) {
    const nearest = Math.min(...heroes.map((h) => manhattan(dest.x, dest.y, h.x, h.y)));
    const ground = terrainAt(tiles, dest.x, dest.y);
    const score = -nearest * 10 + ground.def * 3 + ground.avoid * 0.1 +
      (ground.heal && enemy.hp < enemy.maxHp ? 8 : 0);
    if (!march || score > march.score) march = { score, dest };
  }
  return { path: march.dest.path, dest: march.dest, target: null };
}

// Order foes so the turn reads well: strikers who can kill go first.
export function enemyOrder(enemies, tiles, units) {
  return enemies.filter((e) => e.alive)
    .map((e) => ({ e, plan: planEnemy(e, tiles, units) }))
    .sort((a, b) => (b.plan.target ? 1 : 0) - (a.plan.target ? 1 : 0))
    .map(({ e }) => e);
}
