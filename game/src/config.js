// Ember Banner — static design data: board geometry, terrain, unit classes and the
// two campaign maps. Everything the balance pass might tune lives in this one file,
// so the rules in world.js and the painter in render.js never hard-code a number.

export const VIEW_W = 1280;
export const VIEW_H = 800;

// The board: 12 x 9 tiles of 68px, anchored left so the right rail can carry the
// unit card, the damage forecast and the battle log at all times.
export const COLS = 12;
export const ROWS = 9;
export const TILE = 68;
export const BOARD_X = 24;
export const BOARD_Y = 84;
export const RAIL_X = 864;
export const RAIL_W = 392;

// Terrain table. `cost` is movement points to enter (Infinity = impassable),
// `def` is added to a defender standing there, `atk` to an attacker standing
// there, `avoid` subtracts from an attacker's hit chance, `heal` restores HP
// at the start of the owner's phase.
export const TERRAIN = {
  '.': { name: 'Emberfield', cost: 1, def: 0, atk: 0, avoid: 0, heal: 0,
         blurb: 'Open ground. No bonus.' },
  'F': { name: 'Cinderwood', cost: 2, def: 2, atk: 0, avoid: 15, heal: 0,
         blurb: '+2 DEF, attackers -15% hit. Costs 2 to enter.' },
  'H': { name: 'Ashen Hill', cost: 2, def: 1, atk: 2, avoid: 5, heal: 0,
         blurb: '+2 ATK, +1 DEF. Archers here reach +1 range.' },
  'T': { name: 'Banner Fort', cost: 1, def: 2, atk: 0, avoid: 10, heal: 4,
         blurb: '+2 DEF, heals 4 HP each phase.' },
  'W': { name: 'Blackwater', cost: Infinity, def: 0, atk: 0, avoid: 0, heal: 0,
         blurb: 'Impassable.' },
  '#': { name: 'Ruin Wall', cost: Infinity, def: 0, atk: 0, avoid: 0, heal: 0,
         blurb: 'Impassable.' },
};

// Unit classes. range is [min, max] in Manhattan tiles. `splash` is damage dealt
// to enemies adjacent to the target; `heal` lets the unit restore an ally instead
// of attacking; `guard` reduces damage to adjacent allies.
export const CLASSES = {
  knight: { label: 'Knight', hp: 30, move: 4, atk: 9, def: 3, range: [1, 1],
            skill: 'Aegis Guard', skillText: 'Adjacent allies take -2 damage.',
            glyph: 'sword', color: '#e8b34b', dark: '#8a5a17' },
  archer: { label: 'Archer', hp: 20, move: 5, atk: 9, def: 1, range: [2, 3],
            skill: 'Hillshot', skillText: '+1 max range from a hill. Cannot counter up close.',
            glyph: 'bow', color: '#7fc46a', dark: '#3c6b2e' },
  mage:   { label: 'Ember Mage', hp: 18, move: 4, atk: 11, def: 0, range: [1, 2],
            skill: 'Cinder Splash', skillText: 'Hits splash 3 damage to enemies beside the target.',
            glyph: 'flame', color: '#e06a4e', dark: '#8a2f1c', splash: 3 },
  cleric: { label: 'Cleric', hp: 21, move: 5, atk: 5, def: 1, range: [1, 2],
            skill: 'Kindle Mend', skillText: 'Click a wounded ally in range to heal 12 HP.',
            glyph: 'sun', color: '#f2e3b3', dark: '#9a7d33', heal: 12 },
  raider: { label: 'Raider', hp: 19, move: 5, atk: 7, def: 1, range: [1, 1],
            skill: 'Reckless', skillText: 'Fast, hits hard, poorly armoured.',
            glyph: 'axe', color: '#b0563f', dark: '#5f2417' },
  skirmisher: { label: 'Skirmisher', hp: 15, move: 5, atk: 6, def: 0, range: [2, 3],
            skill: 'Hillshot', skillText: '+1 max range from a hill.',
            glyph: 'bow', color: '#9a6ab0', dark: '#4c2f5e' },
  brute:  { label: 'Brute', hp: 30, move: 3, atk: 10, def: 3, range: [1, 1],
            skill: 'Thick Hide', skillText: 'Slow wall of muscle. Focus fire.',
            glyph: 'club', color: '#7a5c48', dark: '#3d2a1c' },
  hexer:  { label: 'Hexer', hp: 14, move: 4, atk: 9, def: 0, range: [1, 2],
            skill: 'Cinder Splash', skillText: 'Splashes 3 damage beside the target.',
            glyph: 'flame', color: '#5e7fb8', dark: '#27395e', splash: 3 },
  warlord:{ label: 'Warlord', hp: 28, move: 4, atk: 11, def: 3, range: [1, 1],
            skill: 'Dread Banner', skillText: 'The ash-company captain. Kill him last, or first?',
            glyph: 'banner', color: '#c23b4e', dark: '#5e1420' },
};

// The player's named squad — the same four heroes carry into map two, healed.
export const SQUAD = [
  { name: 'Bram', cls: 'knight' },
  { name: 'Sella', cls: 'archer' },
  { name: 'Orin', cls: 'mage' },
  { name: 'Mira', cls: 'cleric' },
];

// Campaign maps. Rows are terrain strings; spawns are [col, row] per unit.
export const MAPS = [
  {
    id: 'ford',
    title: 'Map 1 — The Blackwater Ford',
    intro: 'Raiders hold the far bank. Cross, use the wood and hill, break them all.',
    rows: [
      '..F....F..F.',
      '.F..H...#...',
      '....WW...F..',
      '.H..WW..H...',
      '....WW...T..',
      '..F.WW......',
      '....WW..F.H.',
      '.T..WW......',
      '..F....F..F.',
    ],
    playerSpawns: [[1, 4], [0, 3], [0, 5], [1, 6]],
    enemies: [
      { name: 'Ghor', cls: 'raider', at: [8, 3] },
      { name: 'Vex', cls: 'skirmisher', at: [10, 2] },
      { name: 'Mud', cls: 'brute', at: [9, 5] },
      { name: 'Sable', cls: 'hexer', at: [10, 6] },
      { name: 'Rook', cls: 'raider', at: [7, 6] },
      { name: 'Pell', cls: 'skirmisher', at: [9, 1] },
    ],
  },
  {
    id: 'ruin',
    title: 'Map 2 — Ruin of the Ashen Banner',
    intro: 'The warlord waits in his fort. The walls funnel you — splash and hillshots win here.',
    rows: [
      '.F..#....F..',
      '....#..H....',
      '..H.#....#..',
      '....##..#T..',
      '.F......#...',
      '....WW......',
      '..H.WW..F...',
      '....WW...H..',
      '.T..WW..F...',
    ],
    playerSpawns: [[1, 4], [0, 3], [0, 5], [1, 6]],
    enemies: [
      { name: 'Ghor', cls: 'raider', at: [7, 2] },
      { name: 'Vex', cls: 'skirmisher', at: [9, 1] },
      { name: 'Mud', cls: 'brute', at: [7, 5] },
      { name: 'Sable', cls: 'hexer', at: [9, 6] },
      { name: 'Rook', cls: 'raider', at: [6, 3] },
      { name: 'Captain Varg', cls: 'warlord', at: [9, 3] },
    ],
  },
];

// Difficulty multiplies enemy attack and HP at spawn time.
export const DIFFICULTIES = {
  normal: { label: 'Normal', atkBonus: 0, hpBonus: 0 },
  hard: { label: 'Hard', atkBonus: 1, hpBonus: 3 },
};

export const PHASE_LABEL = { player: 'PLAYER PHASE', enemy: 'ENEMY PHASE' };
