// Staged screenshot scenes (?shot=cover|battle|enemy|victory&seed=7). Each one
// arranges a real mid-battle state through the same fields normal play uses —
// positions, HP, selection, forecast, log — so the screenshots are honest
// renders of the game, deterministic for a given seed.

import { MAPS } from './config.js';
import { attackTiles, forecast, key, parseMap } from './world.js';

function place(state, name, x, y, hp) {
  const u = state.units.find((unit) => unit.name === name);
  if (!u) return null;
  u.x = x; u.y = y; u.px = x; u.py = y;
  if (hp !== undefined) u.hp = hp;
  u.alive = u.hp > 0;
  return u;
}

function midBattle(state) {
  state.turn = 3; state.totalTurns = 3; state.phase = 'player'; state.overlay = null;
  place(state, 'Bram', 6, 4, 19);
  place(state, 'Sella', 3, 3, 14);
  place(state, 'Orin', 6, 6, 16);
  place(state, 'Mira', 3, 5, 12);
  place(state, 'Ghor', 7, 4, 11);
  place(state, 'Rook', 8, 6, 19);
  place(state, 'Mud', 9, 5, 24);
  place(state, 'Vex', 10, 3, 16);
  place(state, 'Sable', 10, 6, 9);
  place(state, 'Pell', 10, 1, 15);
  state.log = [
    { text: '— Turn 2 · Enemy phase —', kind: 'phase' },
    { text: 'Ghor hits Bram for 5 — armour turns the rest.', kind: 'bad' },
    { text: 'Sable splashes Orin for 3.', kind: 'bad' },
    { text: '— Turn 3 · Player phase —', kind: 'phase' },
    { text: 'Mira mends Bram +8 HP.', kind: 'good' },
    { text: 'Orin blasts Sable for 9 — splash singes Rook.', kind: 'good' },
  ];
  state.stats = { kills: 0, dealt: 23, taken: 17, healed: 8, survivors: 4 };
}

export function stageShot(state, name, api) {
  midBattle(state);
  if (name === 'cover') {
    const bram = state.units.find((u) => u.name === 'Bram');
    api.selectUnit(bram);
    state.hover = { x: 6, y: 3 };
    state.cursor = { x: 6, y: 4 };
    state.message = 'Bram selected — blue tiles are his move.';
  } else if (name === 'battle') {
    place(state, 'Sella', 6, 2, 14);
    place(state, 'Vex', 9, 2, 10);
    const sella = state.units.find((u) => u.name === 'Sella');
    const vex = state.units.find((u) => u.name === 'Vex');
    api.selectUnit(sella);
    sella.moved = true;
    state.reachable = null;
    state.attackSet = attackTiles(sella, state.tiles);
    state.healSet = new Set();
    state.pendingTarget = vex;
    state.pendingHeal = false;
    state.forecastData = forecast(sella, vex, state.tiles, state.units);
    state.hover = { x: 9, y: 2 };
    state.hoverUnit = vex;
    state.cursor = { x: 9, y: 2 };
    state.log.push({ text: 'Sella draws on Vex — forecast shown.', kind: 'good' });
    state.message = 'Forecast first: damage, hit %, counter.';
  } else if (name === 'enemy') {
    state.phase = 'enemy';
    state.banner = { text: 'ENEMY PHASE', sub: 'The ash-company strikes back', t: 1.25, color: '#b03a2e' };
    const ghor = state.units.find((u) => u.name === 'Ghor');
    state.selected = ghor;
    state.reachable = null;
    state.attackSet = attackTiles(ghor, state.tiles);
    state.healSet = new Set();
    state.hover = { x: 7, y: 4 };
    state.hoverUnit = ghor;
    state.cursor = { x: 7, y: 4 };
    state.log = [
      { text: '— Turn 3 · Player phase —', kind: 'phase' },
      { text: 'Sella hits Vex for 7 from the hill.', kind: 'good' },
      { text: 'Bram holds the ford. End turn.', kind: 'info' },
      { text: '— Turn 3 · Enemy phase —', kind: 'phase' },
      { text: 'Ghor charges Bram — armour holds, 5 dmg.', kind: 'bad' },
      { text: 'Mud lumbers toward Orin…', kind: 'bad' },
      { text: 'Sable eyes Mira, the healer.', kind: 'bad' },
    ];
    state.message = 'Enemy AI: focuses the wounded, hunts the healer.';
  } else if (name === 'victory') {
    state.tiles = parseMap(MAPS[1]);
    state.mapIndex = 1;
    state.mapTitle = MAPS[1].title;
    for (const u of state.units) if (u.side === 'enemy') { u.alive = false; u.hp = 0; }
    place(state, 'Bram', 7, 4, 15);
    place(state, 'Sella', 7, 3, 14);
    place(state, 'Orin', 6, 6, 9);
    place(state, 'Mira', 6, 5, 12);
    state.message = '';
    state.turn = 9; state.totalTurns = 17;
    state.stats = { kills: 12, dealt: 164, taken: 74, healed: 41, survivors: 4 };
    state.overlay = 'victory';
    state.selected = null; state.reachable = null; state.attackSet = null;
    state.log.push({ text: 'Captain Varg falls! The banner holds.', kind: 'good' });
  }
  // Keep the heal-set type consistent for the renderer.
  if (!state.healSet) state.healSet = new Set([key(-1, -1)]);
}
