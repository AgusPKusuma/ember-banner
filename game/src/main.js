// Ember Banner — game orchestration: state, turn flow, combat sequences with
// animation, enemy phase, overlays and the render loop. Rules live in world.js,
// enemy decisions in ai.js, painting in render.js/hud.js, input in input.js.

import { CLASSES, DIFFICULTIES, MAPS } from './config.js';
import { makeRng, seedFromUrl } from './random.js';
import {
  attackTiles, battleOutcome, canHitFrom, forecast, healAmount, key, parseMap,
  reachableTiles, resolveStrike, spawnArmies, terrainAt, unitAt,
} from './world.js';
import { enemyOrder, planEnemy } from './ai.js';
import { isMuted, setMuted, sfx, strikeSfx } from './audio.js';
import { attachInput, fitCanvas } from './input.js';
import { drawGame, tileCenter } from './render.js';
import { buttonsFor } from './hud.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = seedFromUrl(location.search);
const rng = makeRng(seed);

const state = {
  tiles: [], units: [], turn: 1, totalTurns: 1, phase: 'player',
  mapIndex: 0, mapTitle: MAPS[0].title, difficultyKey: 'normal', difficultyLabel: 'Normal',
  selected: null, reachable: null, attackSet: null, healSet: new Set(),
  hover: null, hoverUnit: null, hoverPath: null, hoverButton: null, cursor: { x: 1, y: 4 },
  pendingTarget: null, pendingHeal: false, forecastData: null, undoPoint: null,
  log: [], banner: null, overlay: 'title', prevOverlay: null, busy: false,
  floaters: [], particles: [], buttons: [], message: '', muted: false, seed,
  stats: { kills: 0, dealt: 0, taken: 0, healed: 0, survivors: 4 },
};

const tweens = [];
function tween(dur, update) {
  return new Promise((resolve) => tweens.push({ t: 0, dur, update, resolve }));
}
const wait = (ms) => tween(ms / 1000, () => {});

function log(text, kind = 'info') {
  state.log.push({ text, kind });
  if (state.log.length > 80) state.log.splice(0, state.log.length - 80);
  statusEl.textContent = text;
}

function floater(x, y, text, color, size = 24) {
  const [cx, cy] = tileCenter(x, y);
  state.floaters.push({ x: cx, y: cy - 34, text, color, size, life: 1.15 });
}

function burst(x, y, color, n = 14) {
  const [cx, cy] = tileCenter(x, y);
  for (let i = 0; i < n; i++) {
    const a = rng.next() * Math.PI * 2, sp = 40 + rng.next() * 130;
    state.particles.push({
      x: cx, y: cy - 6, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60,
      r: 2 + rng.next() * 3.5, color, life: 0.55 + rng.next() * 0.4, maxLife: 0.9,
    });
  }
}

function showBanner(text, sub, color) {
  state.banner = { text, sub, color, t: 1.55 };
}

function refreshOverlays() {
  const sel = state.selected;
  if (!sel || !sel.alive) { state.reachable = null; state.attackSet = null; state.healSet = new Set(); return; }
  state.reachable = sel.side === 'player' && !sel.moved && !sel.acted
    ? reachableTiles(sel, state.tiles, state.units) : null;
  state.attackSet = attackTiles(sel, state.tiles);
  state.healSet = new Set();
  if (sel.heal) {
    for (const u of state.units) {
      if (u.alive && u.side === sel.side && u.id !== sel.id && u.hp < u.maxHp &&
          canHitFrom(sel, state.tiles, sel.x, sel.y, u)) state.healSet.add(key(u.x, u.y));
    }
  }
}

function selectUnit(unit) {
  state.selected = unit;
  state.pendingTarget = null; state.pendingHeal = false; state.forecastData = null;
  state.cursor = { x: unit.x, y: unit.y };
  refreshOverlays();
}

function clearSelection() {
  state.selected = null; state.reachable = null; state.attackSet = null;
  state.healSet = new Set(); state.pendingTarget = null; state.forecastData = null;
  state.hoverPath = null;
}

function loadMap(index) {
  const mapDef = MAPS[index];
  state.mapIndex = index;
  state.mapTitle = mapDef.title;
  state.tiles = parseMap(mapDef);
  const { players, enemies } = spawnArmies(mapDef, DIFFICULTIES[state.difficultyKey]);
  state.units = [...players, ...enemies];
  state.turn = 1; state.phase = 'player'; state.busy = false;
  state.undoPoint = null; clearSelection();
  log(`— ${mapDef.title} —`, 'phase');
  log(mapDef.intro, 'info');
  log('— Turn 1 · Player phase —', 'phase');
  const first = players[0];
  selectUnit(first);
  state.message = 'Bram selected. Blue = move, red = strike range.';
}

function newGame(difficultyKey) {
  state.difficultyKey = difficultyKey;
  state.difficultyLabel = DIFFICULTIES[difficultyKey].label;
  state.totalTurns = 1;
  state.stats = { kills: 0, dealt: 0, taken: 0, healed: 0, survivors: 4 };
  state.log = [];
  state.overlay = null;
  loadMap(0);
  showBanner('PLAYER PHASE', MAPS[0].title, '#2e5f8a');
  sfx.horn();
}

function updateSurvivors() {
  state.stats.survivors = state.units.filter((u) => u.side === 'player' && u.alive).length;
}

function checkOutcome() {
  const outcome = battleOutcome(state.units);
  if (!outcome) return false;
  updateSurvivors();
  clearSelection();
  if (outcome === 'victory' && state.mapIndex === 0) {
    state.overlay = 'mapclear'; sfx.victory();
    log('The ford is taken! The squad marches on, healed.', 'good');
  } else if (outcome === 'victory') {
    state.overlay = 'victory'; sfx.victory();
    log('Captain Varg falls! The banner holds.', 'good');
  } else {
    state.overlay = 'defeat'; sfx.defeat();
    log('Every hero has fallen.', 'bad');
  }
  return true;
}

async function animatePath(unit, path) {
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1], to = path[i];
    await tween(0.15, (k) => {
      unit.px = from.x + (to.x - from.x) * k;
      unit.py = from.y + (to.y - from.y) * k;
    });
  }
  unit.x = path[path.length - 1].x; unit.y = path[path.length - 1].y;
  unit.px = unit.x; unit.py = unit.y;
}

function describeEvents(events, attacker, defender, isCounter) {
  for (const e of events) {
    if (e.type === 'miss') {
      log(`${attacker.name} misses ${defender.name} — ${e.why}.`,
        defender.side === 'player' ? 'good' : 'bad');
      floater(defender.x, defender.y, 'MISS', '#e8e0cc', 20);
      sfx.miss();
    } else if (e.type === 'damage') {
      log(`${isCounter ? 'Counter! ' : ''}${attacker.name} hits ${defender.name} for ${e.amount}.`,
        defender.side === 'enemy' ? 'good' : 'bad');
      floater(defender.x, defender.y, `-${e.amount}`, defender.side === 'enemy' ? '#ffd95e' : '#ff7a6a', 27);
      burst(defender.x, defender.y, attacker.cls === 'mage' || attacker.cls === 'hexer' ? '#ff9a4e' : '#e8d98a');
      if (attacker.side === 'player') state.stats.dealt += e.amount; else state.stats.taken += e.amount;
    } else if (e.type === 'splash') {
      log(`Cinder splash singes ${e.unit.name} for ${e.amount}.`,
        e.unit.side === 'enemy' ? 'good' : 'bad');
      floater(e.unit.x, e.unit.y, `-${e.amount}`, '#ff9a4e', 20);
      burst(e.unit.x, e.unit.y, '#ff7a3e', 9);
      if (attacker.side === 'player') state.stats.dealt += e.amount; else state.stats.taken += e.amount;
    } else if (e.type === 'death') {
      log(`${e.unit.name} (${CLASSES[e.unit.cls].label}) falls!`,
        e.unit.side === 'enemy' ? 'good' : 'bad');
      floater(e.unit.x, e.unit.y, 'FALLEN', '#ffffff', 22);
      burst(e.unit.x, e.unit.y, e.unit.side === 'enemy' ? '#c23b4e' : '#7fb0e8', 22);
      if (e.unit.side === 'enemy') state.stats.kills++;
      sfx.death();
    }
  }
  updateSurvivors();
}

// One full exchange: attacker strikes, defender counters if alive and in range.
async function strikeExchange(attacker, defender) {
  attacker.lungeDir = [Math.sign(defender.x - attacker.x), Math.sign(defender.y - attacker.y)];
  strikeSfx(attacker.cls);
  await tween(0.26, (k) => { attacker.lunge = Math.sin(k * Math.PI); });
  attacker.lunge = 0;
  const first = resolveStrike(attacker, defender, state.tiles, state.units, rng);
  describeEvents(first.events, attacker, defender, false);
  await wait(420);
  if (defender.alive && attacker.alive &&
      canHitFrom(defender, state.tiles, defender.x, defender.y, attacker)) {
    defender.lungeDir = [Math.sign(attacker.x - defender.x), Math.sign(attacker.y - defender.y)];
    strikeSfx(defender.cls);
    await tween(0.26, (k) => { defender.lunge = Math.sin(k * Math.PI); });
    defender.lunge = 0;
    const counter = resolveStrike(defender, attacker, state.tiles, state.units, rng, true);
    describeEvents(counter.events, defender, attacker, true);
    await wait(420);
  }
}

async function confirmPending() {
  const attacker = state.selected, target = state.pendingTarget;
  if (!attacker || !target || state.busy) return;
  state.busy = true;
  const healing = state.pendingHeal;
  state.pendingTarget = null; state.forecastData = null; state.undoPoint = null;
  if (healing) {
    const amount = healAmount(attacker, target);
    target.hp += amount;
    state.stats.healed += amount;
    sfx.heal();
    log(`${attacker.name} mends ${target.name} +${amount} HP.`, 'good');
    floater(target.x, target.y, `+${amount}`, '#7fe08a', 26);
    burst(target.x, target.y, '#a8e8b0', 16);
    await wait(450);
  } else {
    await strikeExchange(attacker, target);
  }
  attacker.acted = true;
  state.busy = false;
  clearSelection();
  if (!checkOutcome()) autoSelectNext();
}

function autoSelectNext() {
  const next = state.units.find((u) => u.side === 'player' && u.alive && !u.acted);
  if (next) {
    selectUnit(next);
    state.message = `${next.name} is ready.`;
  } else if (state.phase === 'player' && !state.overlay) {
    state.message = 'All heroes have acted — END TURN (E).';
  }
}

async function moveSelectedTo(entry) {
  const unit = state.selected;
  state.busy = true;
  state.undoPoint = { unitId: unit.id, x: unit.x, y: unit.y };
  state.hoverPath = null;
  sfx.move();
  await animatePath(unit, entry.path);
  unit.moved = true;
  state.busy = false;
  const ground = terrainAt(state.tiles, unit.x, unit.y);
  log(`${unit.name} moves to ${ground.name}.`, 'info');
  state.message = `${unit.name} on ${ground.name}. Strike, heal, or Wait.`;
  refreshOverlays();
}

function clickTile(x, y) {
  if (state.overlay || state.busy || state.phase !== 'player') return;
  state.cursor = { x, y };
  const unit = unitAt(state.units, x, y);
  const sel = state.selected;
  if (state.pendingTarget && unit && unit.id === state.pendingTarget.id) { confirmPending(); return; }
  if (sel && unit && unit.side === 'enemy' && canHitFrom(sel, state.tiles, sel.x, sel.y, unit)) {
    state.pendingTarget = unit; state.pendingHeal = false;
    state.forecastData = forecast(sel, unit, state.tiles, state.units);
    sfx.select();
    state.message = `Forecast: ${sel.name} → ${unit.name}. Click again to strike.`;
    return;
  }
  if (sel && sel.heal && unit && unit.side === 'player' && unit.id !== sel.id &&
      unit.hp < unit.maxHp && canHitFrom(sel, state.tiles, sel.x, sel.y, unit)) {
    state.pendingTarget = unit; state.pendingHeal = true;
    state.forecastData = { healAmount: healAmount(sel, unit) };
    sfx.select();
    state.message = `Mend ${unit.name} for ${state.forecastData.healAmount} HP? Click again.`;
    return;
  }
  if (unit && unit.side === 'player' && !unit.acted) {
    if (!sel || sel.id !== unit.id) state.undoPoint = null;
    selectUnit(unit); sfx.select();
    state.message = `${unit.name} (${CLASSES[unit.cls].label}) selected.`;
    return;
  }
  if (sel && !sel.moved && state.reachable && state.reachable.has(key(x, y)) &&
      !(x === sel.x && y === sel.y)) {
    state.pendingTarget = null; state.forecastData = null;
    moveSelectedTo(state.reachable.get(key(x, y)));
    return;
  }
  sfx.denied();
  state.message = unit && unit.side === 'player' && unit.acted
    ? `${unit.name} has already acted.` : 'No move there. Blue tiles are reachable.';
}

function fortHealing(side) {
  for (const u of state.units) {
    if (!u.alive || u.side !== side) continue;
    const ground = terrainAt(state.tiles, u.x, u.y);
    if (ground.heal && u.hp < u.maxHp) {
      const amount = Math.min(ground.heal, u.maxHp - u.hp);
      u.hp += amount;
      log(`${u.name} rests in the Banner Fort +${amount} HP.`, side === 'player' ? 'good' : 'bad');
      floater(u.x, u.y, `+${amount}`, '#7fe08a', 20);
    }
  }
}

async function endTurn() {
  if (state.phase !== 'player' || state.busy || state.overlay) return;
  clearSelection(); state.undoPoint = null;
  state.phase = 'enemy'; state.busy = true;
  showBanner('ENEMY PHASE', 'The ash-company strikes back', '#b03a2e');
  sfx.drum();
  log(`— Turn ${state.turn} · Enemy phase —`, 'phase');
  fortHealing('enemy');
  await wait(900);
  for (const enemy of enemyOrder(state.units.filter((u) => u.side === 'enemy'), state.tiles, state.units)) {
    if (!enemy.alive) continue;
    if (battleOutcome(state.units)) break;
    const plan = planEnemy(enemy, state.tiles, state.units);
    state.selected = enemy; state.attackSet = attackTiles(enemy, state.tiles);
    state.reachable = null; state.cursor = { x: enemy.x, y: enemy.y };
    if (plan.path.length > 1) { sfx.move(); await animatePath(enemy, plan.path); }
    if (plan.target && plan.target.alive &&
        canHitFrom(enemy, state.tiles, enemy.x, enemy.y, plan.target)) {
      await strikeExchange(enemy, plan.target);
    } else {
      log(`${enemy.name} advances toward the squad.`, 'bad');
      await wait(260);
    }
    if (checkOutcome()) { state.busy = false; return; }
  }
  clearSelection();
  state.turn++; state.totalTurns++;
  state.phase = 'player'; state.busy = false;
  for (const u of state.units) if (u.side === 'player') { u.acted = false; u.moved = false; }
  showBanner('PLAYER PHASE', `Turn ${state.turn}`, '#2e5f8a');
  sfx.horn();
  log(`— Turn ${state.turn} · Player phase —`, 'phase');
  fortHealing('player');
  autoSelectNext();
}

function pressButton(id) {
  if (id === 'start-normal') newGame('normal');
  else if (id === 'start-hard') newGame('hard');
  else if (id === 'help') { state.prevOverlay = state.overlay; state.overlay = 'help'; }
  else if (id === 'close-help') state.overlay = state.prevOverlay;
  else if (id === 'next-map') { state.overlay = null; loadMap(1); showBanner('PLAYER PHASE', MAPS[1].title, '#2e5f8a'); sfx.horn(); }
  else if (id === 'restart') newGame(state.difficultyKey);
  else if (id === 'mute') { state.muted = !state.muted; setMuted(state.muted); }
  else if (id === 'end-turn') endTurn();
  else if (id === 'confirm') confirmPending();
  else if (id === 'wait' && state.selected) {
    const u = state.selected;
    u.acted = true; state.undoPoint = null;
    log(`${u.name} waits, holding position.`, 'info');
    clearSelection(); autoSelectNext();
  } else if (id === 'undo' && state.undoPoint && state.selected) {
    const u = state.selected;
    u.x = state.undoPoint.x; u.y = state.undoPoint.y; u.px = u.x; u.py = u.y;
    u.moved = false; state.undoPoint = null;
    state.pendingTarget = null; state.forecastData = null;
    log(`${u.name} steps back — move undone.`, 'info');
    refreshOverlays();
  }
}

function onKey(k) {
  const lower = k.toLowerCase();
  if (lower === 'm') { pressButton('mute'); return; }
  if (lower === 'h') {
    if (state.overlay === 'help') pressButton('close-help'); else pressButton('help');
    return;
  }
  if (state.overlay === 'title') {
    if (k === 'Enter') newGame('normal');
    return;
  }
  if (state.overlay === 'mapclear' && k === 'Enter') { pressButton('next-map'); return; }
  if ((state.overlay === 'victory' || state.overlay === 'defeat') && (k === 'Enter' || lower === 'r')) {
    newGame(state.difficultyKey); return;
  }
  if (state.overlay) return;
  if (lower === 'r') { newGame(state.difficultyKey); return; }
  if (state.busy || state.phase !== 'player') return;
  const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  if (arrows[k]) {
    state.cursor = {
      x: Math.max(0, Math.min(11, state.cursor.x + arrows[k][0])),
      y: Math.max(0, Math.min(8, state.cursor.y + arrows[k][1])),
    };
    state.hover = { ...state.cursor };
    state.hoverUnit = unitAt(state.units, state.cursor.x, state.cursor.y);
    updateHoverPath();
  } else if (k === 'Enter') clickTile(state.cursor.x, state.cursor.y);
  else if (k === 'Tab') {
    const ready = state.units.filter((u) => u.side === 'player' && u.alive && !u.acted);
    if (ready.length) {
      const idx = state.selected ? ready.findIndex((u) => u.id === state.selected.id) : -1;
      state.undoPoint = null;
      selectUnit(ready[(idx + 1) % ready.length]); sfx.select();
    }
  } else if (lower === 'e') endTurn();
  else if (lower === 'u') pressButton('undo');
  else if (k === ' ') pressButton('wait');
  else if (k === 'Escape') {
    if (state.pendingTarget) { state.pendingTarget = null; state.forecastData = null; }
    else clearSelection();
  } else if (['1', '2', '3', '4'].includes(k)) {
    const hero = state.units.filter((u) => u.side === 'player')[Number(k) - 1];
    if (hero && hero.alive && !hero.acted) { state.undoPoint = null; selectUnit(hero); }
  }
}

function updateHoverPath() {
  state.hoverPath = null;
  if (state.selected && state.reachable && state.hover) {
    const entry = state.reachable.get(key(state.hover.x, state.hover.y));
    if (entry) state.hoverPath = entry.path;
  }
}

attachInput(canvas, {
  onHover(px, py, tile) {
    state.hover = tile;
    state.hoverUnit = tile ? unitAt(state.units, tile.x, tile.y) : null;
    if (tile) state.cursor = { ...tile };
    const b = state.buttons.find((btn) => px >= btn.x && px <= btn.x + btn.w && py >= btn.y && py <= btn.y + btn.h);
    state.hoverButton = b ? b.id : null;
    canvas.style.cursor = b && b.enabled ? 'pointer' : tile ? 'crosshair' : 'default';
    updateHoverPath();
  },
  onPress(px, py, tile) {
    const b = state.buttons.find((btn) => btn.enabled &&
      px >= btn.x && px <= btn.x + btn.w && py >= btn.y && py <= btn.y + btn.h);
    if (b) { pressButton(b.id); return; }
    if (tile) clickTile(tile.x, tile.y);
  },
  onKey,
});

// Boot: normal play shows the title over a live board; ?shot= stages a scene.
loadMap(0);
state.overlay = 'title';
const shotName = params.get('shot');
if (shotName) {
  state.overlay = null;
  stageShot(state, shotName, { selectUnit });
}
fitCanvas(canvas);
window.addEventListener('resize', () => fitCanvas(canvas));

let last = performance.now();
let frames = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  for (let i = tweens.length - 1; i >= 0; i--) {
    const t = tweens[i];
    t.t += dt;
    t.update(Math.min(1, t.t / t.dur));
    if (t.t >= t.dur) { tweens.splice(i, 1); t.resolve(); }
  }
  for (const u of state.units) if (u.flash > 0) u.flash = Math.max(0, u.flash - dt * 2.4);
  if (state.banner) state.banner.t -= dt;
  state.floaters = state.floaters.filter((f) => (f.life -= dt) > 0);
  for (const f of state.floaters) f.y -= dt * 34;
  state.particles = state.particles.filter((p) => (p.life -= dt) > 0);
  for (const p of state.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; }
  state.buttons = buttonsFor(state);
  drawGame(ctx, state, now / 1000);
  frames++;
  if (shotName && frames >= 4) window.__shotReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Test/debug handle (also handy for curious players in the console).
window.__ember = { state, clickTile, endTurn, newGame, pressButton, isMuted };
