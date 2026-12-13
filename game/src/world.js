// Ember Banner — pure tactics rules. No DOM, no canvas: the map, movement BFS,
// range checks, damage forecast and combat resolution live here so they can be
// unit-tested in Node (tests/logic.test.mjs) and reused by the enemy AI.

import { CLASSES, COLS, ROWS, SQUAD, TERRAIN } from './config.js';

export const key = (x, y) => `${x},${y}`;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const manhattan = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);

export function parseMap(mapDef) {
  const tiles = [];
  for (let y = 0; y < ROWS; y++) {
    const row = [];
    for (let x = 0; x < COLS; x++) row.push(mapDef.rows[y][x] || '.');
    tiles.push(row);
  }
  return tiles;
}

export const terrainAt = (tiles, x, y) => TERRAIN[tiles[y][x]] || TERRAIN['.'];

let nextId = 1;
export function makeUnit(name, cls, side, x, y, bonus = {}) {
  const c = CLASSES[cls];
  const maxHp = c.hp + (bonus.hpBonus || 0);
  return {
    id: nextId++, name, cls, side, x, y,
    px: x, py: y, // pixel-space position in tile units, for slide animation
    hp: maxHp, maxHp,
    move: c.move, atk: c.atk + (bonus.atkBonus || 0), def: c.def,
    range: [...c.range], splash: c.splash || 0, heal: c.heal || 0,
    acted: false, moved: false, alive: true, flash: 0, lunge: 0, lungeDir: [0, 0],
  };
}

export function spawnArmies(mapDef, difficulty) {
  const players = SQUAD.map((s, i) =>
    makeUnit(s.name, s.cls, 'player', mapDef.playerSpawns[i][0], mapDef.playerSpawns[i][1]));
  const enemies = mapDef.enemies.map((e) =>
    makeUnit(e.name, e.cls, 'enemy', e.at[0], e.at[1], difficulty));
  return { players, enemies };
}

export const unitAt = (units, x, y) =>
  units.find((u) => u.alive && u.x === x && u.y === y) || null;

// Effective attack range from a tile: archers (and skirmishers) on a hill reach
// one tile farther — the Hillshot skill.
export function rangeFrom(unit, tiles, x = unit.x, y = unit.y) {
  const [lo, hi] = unit.range;
  const hillBonus = (unit.cls === 'archer' || unit.cls === 'skirmisher') && tiles[y][x] === 'H' ? 1 : 0;
  return [lo, hi + hillBonus];
}

export function canHitFrom(unit, tiles, fromX, fromY, target) {
  const [lo, hi] = rangeFrom(unit, tiles, fromX, fromY);
  const d = manhattan(fromX, fromY, target.x, target.y);
  return d >= lo && d <= hi;
}

// Dijkstra over terrain costs. Enemy-occupied tiles block passage entirely;
// friendly tiles may be passed through but not stopped on. Returns a Map of
// "x,y" -> {x, y, cost, path:[{x,y}...]} for every tile the unit can end on,
// including its own tile at cost 0.
export function reachableTiles(unit, tiles, units) {
  const start = key(unit.x, unit.y);
  const best = new Map([[start, { x: unit.x, y: unit.y, cost: 0, path: [{ x: unit.x, y: unit.y }] }]]);
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    const curEntry = best.get(key(cur.x, cur.y));
    if (!curEntry || cur.cost > curEntry.cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBounds(nx, ny)) continue;
      const step = terrainAt(tiles, nx, ny).cost;
      if (!Number.isFinite(step)) continue;
      const occupant = unitAt(units, nx, ny);
      if (occupant && occupant.side !== unit.side) continue; // enemies block
      const cost = cur.cost + step;
      if (cost > unit.move) continue;
      const k = key(nx, ny);
      if (best.has(k) && best.get(k).cost <= cost) continue;
      best.set(k, { x: nx, y: ny, cost, path: [...curEntry.path, { x: nx, y: ny }] });
      frontier.push({ x: nx, y: ny, cost });
    }
  }
  // Cannot end the move standing on a friendly unit.
  for (const [k, entry] of [...best]) {
    const occupant = unitAt(units, entry.x, entry.y);
    if (occupant && occupant.id !== unit.id) best.delete(k);
  }
  return best;
}

// Every tile the unit could strike from where it stands (for the red overlay),
// plus the subset actually holding a hittable foe / healable ally.
export function attackTiles(unit, tiles) {
  const [lo, hi] = rangeFrom(unit, tiles);
  const out = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = manhattan(unit.x, unit.y, x, y);
    if (d >= lo && d <= hi) out.push({ x, y });
  }
  return out;
}

// Damage forecast: what the UI shows before the player confirms, and what the
// AI scores. Deterministic damage; hit chance is the only roll, and the log
// always explains a miss (forest cover, fort walls).
export function forecast(attacker, defender, tiles, units, fromX = attacker.x, fromY = attacker.y) {
  const atkGround = terrainAt(tiles, fromX, fromY);
  const defGround = terrainAt(tiles, defender.x, defender.y);
  // Bram's Aegis Guard: a living knight beside the defender blunts the blow.
  const guarded = units.some((u) => u.alive && u.side === defender.side && u.cls === 'knight' &&
    u.id !== defender.id && manhattan(u.x, u.y, defender.x, defender.y) === 1);
  const raw = attacker.atk + atkGround.atk - defender.def - defGround.def - (guarded ? 2 : 0);
  const damage = Math.max(1, raw);
  const hit = Math.max(35, Math.min(100, 92 - defGround.avoid));
  const kills = damage >= defender.hp;
  let counter = null;
  if (!kills && canHitFrom(defender, tiles, defender.x, defender.y, { x: fromX, y: fromY })) {
    const cGround = terrainAt(tiles, defender.x, defender.y);
    const aGround = terrainAt(tiles, fromX, fromY);
    const cGuarded = units.some((u) => u.alive && u.side === attacker.side && u.cls === 'knight' &&
      u.id !== attacker.id && manhattan(u.x, u.y, fromX, fromY) === 1);
    counter = {
      damage: Math.max(1, defender.atk + cGround.atk - attacker.def - aGround.def - (cGuarded ? 2 : 0) - 2),
      hit: Math.max(35, Math.min(100, 92 - aGround.avoid)),
    };
    counter.kills = counter.damage >= attacker.hp;
  }
  const splashTargets = attacker.splash
    ? units.filter((u) => u.alive && u.side === defender.side && u.id !== defender.id &&
        manhattan(u.x, u.y, defender.x, defender.y) === 1)
    : [];
  return { damage, hit, kills, counter, guarded, splash: attacker.splash, splashTargets,
           atkGround: atkGround.name, defGround: defGround.name };
}

// Resolve one strike. Returns event objects the caller turns into animation,
// floating numbers and battle-log lines. `rng` decides the hit roll.
export function resolveStrike(attacker, defender, tiles, units, rng, isCounter = false) {
  const f = forecast(attacker, defender, tiles, units);
  const events = [];
  const hitRoll = rng.next() * 100;
  if (hitRoll >= f.hit) {
    events.push({ type: 'miss', unit: defender, by: attacker,
      why: f.defGround === 'Emberfield' ? 'the blow went wide'
        : `${f.defGround} cover turned the blow` });
    return { events, hit: false, forecast: f };
  }
  // Counterattacks land softer (-2), exactly as the forecast promised.
  const amount = isCounter ? Math.max(1, f.damage - 2) : f.damage;
  defender.hp = Math.max(0, defender.hp - amount);
  defender.flash = 1;
  events.push({ type: 'damage', unit: defender, by: attacker, amount, counter: isCounter });
  if (defender.hp <= 0) {
    defender.alive = false;
    events.push({ type: 'death', unit: defender, by: attacker });
  }
  if (attacker.splash && !isCounter) {
    for (const extra of f.splashTargets) {
      if (!extra.alive) continue;
      extra.hp = Math.max(0, extra.hp - attacker.splash);
      extra.flash = 1;
      events.push({ type: 'splash', unit: extra, by: attacker, amount: attacker.splash });
      if (extra.hp <= 0) { extra.alive = false; events.push({ type: 'death', unit: extra, by: attacker }); }
    }
  }
  return { events, hit: true, forecast: f };
}

export function healAmount(healer, ally) {
  return Math.min(healer.heal, ally.maxHp - ally.hp);
}

// Win/lose check after any action: a side with no living units has lost.
export function battleOutcome(units) {
  const players = units.filter((u) => u.side === 'player' && u.alive).length;
  const enemies = units.filter((u) => u.side === 'enemy' && u.alive).length;
  if (enemies === 0) return 'victory';
  if (players === 0) return 'defeat';
  return null;
}
