// Heads-up display: top bar, right rail (unit card, damage forecast, terrain,
// battle log), bottom action strip and the title / help / end overlays.
// buttonsFor() is the single source of button geometry — render draws it,
// input hit-tests it, so the two can never drift apart.

import { CLASSES, PHASE_LABEL, RAIL_W, RAIL_X, TERRAIN, VIEW_H, VIEW_W } from './config.js';

export const INK = '#2b2118';
export const PAPER = '#f6ead2';
export const PAPER_DIM = '#e9d9b8';
export const GOLD = '#c98a2d';
export const RED = '#b03a2e';
export const BLUE = '#2e5f8a';

export function buttonsFor(state) {
  const list = [];
  const add = (id, x, y, w, h, label, enabled = true) => list.push({ id, x, y, w, h, label, enabled });
  if (state.overlay === 'title') {
    add('start-normal', 440, 470, 190, 54, '▶  Normal');
    add('start-hard', 650, 470, 190, 54, '▶  Hard');
    add('help', 545, 540, 190, 44, 'How to play (H)');
    return list;
  }
  if (state.overlay === 'help') { add('close-help', 545, 660, 190, 48, 'Back to battle'); return list; }
  if (state.overlay === 'mapclear') { add('next-map', 505, 520, 270, 56, 'March to Map 2  ▶'); return list; }
  if (state.overlay === 'victory' || state.overlay === 'defeat') {
    add('restart', 505, 540, 270, 56, 'Play again  (R)'); return list;
  }
  // Bottom action strip.
  const sel = state.selected;
  add('wait', 24, 716, 150, 52, 'Wait  (Space)', !!sel && state.phase === 'player' && !state.busy);
  add('undo', 186, 716, 150, 52, 'Undo move  (U)', !!state.undoPoint && !state.busy);
  add('confirm', 348, 716, 220, 52,
    state.pendingHeal ? '✓ Confirm heal' : '⚔ Confirm attack', !!state.pendingTarget && !state.busy);
  add('end-turn', RAIL_X, 716, RAIL_W, 52, 'END TURN  (E)  ▶',
    state.phase === 'player' && !state.busy);
  add('help', 1090, 12, 76, 40, '? Help');
  add('mute', 1176, 12, 80, 40, state.muted ? '♪ Off' : '♪ On');
  return list;
}

export function drawButton(ctx, b, hovered) {
  const primary = b.id === 'end-turn' || b.id.startsWith('start') || b.id === 'next-map' || b.id === 'confirm';
  ctx.save();
  ctx.globalAlpha = b.enabled ? 1 : 0.38;
  ctx.fillStyle = primary ? (hovered ? '#a86f1d' : GOLD) : (hovered ? '#fff6e0' : PAPER);
  ctx.strokeStyle = INK; ctx.lineWidth = 2;
  roundRect(ctx, b.x, b.y, b.w, b.h, 10); ctx.fill(); ctx.stroke();
  ctx.fillStyle = primary ? '#fff8e8' : INK;
  ctx.font = `bold ${b.h > 50 ? 20 : 16}px Georgia, serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, fill = PAPER) {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, x + 3, y + 4, w, h, 12); ctx.fill();
  ctx.fillStyle = fill; ctx.strokeStyle = INK; ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 12); ctx.fill(); ctx.stroke();
  ctx.restore();
}

export function drawTopBar(ctx, state) {
  ctx.fillStyle = '#232a33'; ctx.fillRect(0, 0, VIEW_W, 68);
  ctx.fillStyle = GOLD; ctx.fillRect(0, 68, VIEW_W, 4);
  ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  // Ember banner mark: a little flag on a pole.
  ctx.strokeStyle = PAPER; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(34, 14); ctx.lineTo(34, 56); ctx.stroke();
  ctx.fillStyle = '#e06a4e';
  ctx.beginPath(); ctx.moveTo(34, 15); ctx.lineTo(66, 23); ctx.lineTo(34, 34); ctx.closePath(); ctx.fill();
  ctx.fillStyle = PAPER; ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText('EMBER BANNER', 78, 30);
  ctx.font = '15px Georgia, serif'; ctx.fillStyle = '#cbbd9d';
  ctx.fillText(state.mapTitle, 80, 54);

  const enemies = state.units.filter((u) => u.side === 'enemy' && u.alive).length;
  const heroes = state.units.filter((u) => u.side === 'player' && u.alive).length;
  ctx.textAlign = 'center';
  ctx.fillStyle = PAPER; ctx.font = 'bold 24px Georgia, serif';
  ctx.fillText(`TURN ${state.turn}`, 560, 26);
  const phaseColor = state.phase === 'player' ? '#3f7d4e' : RED;
  ctx.fillStyle = phaseColor; roundRect(ctx, 455, 40, 210, 24, 12); ctx.fill();
  ctx.fillStyle = '#fff8e8'; ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText(PHASE_LABEL[state.phase], 560, 53);
  ctx.font = 'bold 19px Georgia, serif'; ctx.fillStyle = PAPER;
  ctx.fillText(`Heroes ${heroes}/4    ·    Foes left ${enemies}`, 830, 36);
  ctx.font = '14px Georgia, serif'; ctx.fillStyle = '#cbbd9d';
  ctx.fillText('Objective: defeat every foe', 830, 57);
}

function wrap(ctx, text, x, y, maxW, lineH, maxLines = 3) {
  const words = text.split(' ');
  let line = '', lines = 0;
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`).width > maxW && line) {
      ctx.fillText(line, x, y + lines * lineH); lines++; line = word;
      if (lines >= maxLines) return lines;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line && lines < maxLines) { ctx.fillText(line, x, y + lines * lineH); lines++; }
  return lines;
}

export function drawRail(ctx, state) {
  const x = RAIL_X, w = RAIL_W;
  panel(ctx, x, 84, w, 612);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  let y = 84;

  // --- Unit card (hovered unit wins, else the selected hero) ---
  const focus = state.hoverUnit || state.selected;
  ctx.fillStyle = INK; ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText(focus ? 'UNIT' : 'SQUAD', x + 18, y + 28);
  if (focus) {
    const c = CLASSES[focus.cls];
    ctx.fillStyle = focus.side === 'player' ? BLUE : RED;
    ctx.font = 'bold 26px Georgia, serif';
    ctx.fillText(`${focus.name} — ${c.label}`, x + 18, y + 58);
    // HP bar
    ctx.fillStyle = '#d8c49a'; roundRect(ctx, x + 18, y + 68, w - 36, 18, 6); ctx.fill();
    const frac = Math.max(0, focus.hp / focus.maxHp);
    ctx.fillStyle = frac > 0.5 ? '#4d9a57' : frac > 0.25 ? '#d9a13b' : RED;
    if (frac > 0) { roundRect(ctx, x + 18, y + 68, (w - 36) * frac, 18, 6); ctx.fill(); }
    ctx.fillStyle = INK; ctx.font = 'bold 14px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(`HP ${focus.hp} / ${focus.maxHp}`, x + w / 2, y + 82);
    ctx.textAlign = 'left'; ctx.font = 'bold 18px Georgia, serif';
    const range = focus.range[0] === focus.range[1] ? `${focus.range[0]}` : `${focus.range[0]}–${focus.range[1]}`;
    ctx.fillText(`Move ${focus.move}    Range ${range}    ATK ${focus.atk}    DEF ${focus.def}`, x + 18, y + 112);
    ctx.font = 'italic 15px Georgia, serif'; ctx.fillStyle = '#6b5636';
    wrap(ctx, `${c.skill}: ${c.skillText}`, x + 18, y + 134, w - 36, 19, 2);
    if (focus.side === 'player') {
      ctx.font = 'bold 14px Georgia, serif';
      ctx.fillStyle = focus.acted ? '#8a7a5c' : '#3f7d4e';
      ctx.fillText(focus.acted ? '✓ Has acted this turn' : '● Ready to act', x + 18, y + 172);
    }
  } else {
    ctx.font = '16px Georgia, serif'; ctx.fillStyle = INK;
    state.units.filter((u) => u.side === 'player').forEach((u, i) => {
      ctx.fillStyle = u.alive ? INK : '#9a8a6c';
      ctx.fillText(`${u.acted || !u.alive ? '✓' : '●'} ${u.name} (${CLASSES[u.cls].label})  HP ${u.hp}/${u.maxHp}`,
        x + 18, y + 56 + i * 24);
    });
  }
  y += 188;
  ctx.strokeStyle = PAPER_DIM; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x + 14, y); ctx.lineTo(x + w - 14, y); ctx.stroke();

  // --- Forecast / terrain slot ---
  y += 8;
  if (state.forecastData && state.pendingTarget && state.selected) {
    const f = state.forecastData, a = state.selected, d = state.pendingTarget;
    ctx.fillStyle = RED; ctx.font = 'bold 17px Georgia, serif';
    ctx.fillText(state.pendingHeal ? '✚ HEAL FORECAST' : '⚔ DAMAGE FORECAST', x + 18, y + 22);
    ctx.fillStyle = INK; ctx.font = 'bold 18px Georgia, serif';
    if (state.pendingHeal) {
      ctx.fillText(`${a.name} mends ${d.name}: +${f.healAmount} HP`, x + 18, y + 50);
      ctx.font = '15px Georgia, serif';
      ctx.fillText(`${d.name} would stand at ${Math.min(d.maxHp, d.hp + f.healAmount)}/${d.maxHp} HP.`, x + 18, y + 74);
    } else {
      ctx.fillText(`${a.name} → ${d.name}: ${f.damage} dmg · ${f.hit}% hit${f.kills ? ' · LETHAL!' : ''}`, x + 18, y + 50);
      ctx.font = '15px Georgia, serif';
      const bits = [`${d.name} on ${f.defGround}${f.guarded ? ', guarded (-2)' : ''}`];
      if (f.splashTargets.length) bits.push(`splash ${f.splash} to ${f.splashTargets.map((t) => t.name).join(', ')}`);
      ctx.fillText(bits.join(' · '), x + 18, y + 74);
      ctx.fillStyle = f.counter ? RED : '#3f7d4e'; ctx.font = 'bold 15px Georgia, serif';
      ctx.fillText(f.counter
        ? `Counter: ${f.counter.damage} dmg · ${f.counter.hit}% hit${f.counter.kills ? ' · would kill you!' : ''}`
        : 'No counterattack — safe strike.', x + 18, y + 96);
    }
    ctx.fillStyle = '#6b5636'; ctx.font = 'italic 14px Georgia, serif';
    ctx.fillText('Click the target again (or Confirm) to strike. Esc cancels.', x + 18, y + 118);
  } else if (state.hover) {
    const t = TERRAIN[state.tiles[state.hover.y][state.hover.x]];
    ctx.fillStyle = INK; ctx.font = 'bold 17px Georgia, serif';
    ctx.fillText(`Terrain: ${t.name}`, x + 18, y + 22);
    ctx.font = '15px Georgia, serif'; ctx.fillStyle = '#57462c';
    wrap(ctx, t.blurb, x + 18, y + 46, w - 36, 19, 2);
    ctx.font = 'italic 14px Georgia, serif'; ctx.fillStyle = '#6b5636';
    ctx.fillText(state.selected
      ? 'Blue = move · Red = attack range · Green = heal'
      : 'Click a hero (blue ring) to move and strike.', x + 18, y + 92);
  }
  y += 132;
  ctx.strokeStyle = PAPER_DIM;
  ctx.beginPath(); ctx.moveTo(x + 14, y); ctx.lineTo(x + w - 14, y); ctx.stroke();

  // --- Battle log ---
  ctx.fillStyle = INK; ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText('BATTLE LOG', x + 18, y + 26);
  ctx.font = '14.5px Georgia, serif';
  const lines = state.log.slice(-11);
  lines.forEach((entry, i) => {
    ctx.fillStyle = entry.kind === 'bad' ? RED : entry.kind === 'good' ? '#3f7d4e'
      : entry.kind === 'phase' ? BLUE : '#453723';
    if (entry.kind === 'phase') ctx.font = 'bold 14.5px Georgia, serif';
    else ctx.font = '14.5px Georgia, serif';
    ctx.fillText(entry.text, x + 18, y + 50 + i * 21);
  });
}

export function drawBottomStrip(ctx, state) {
  ctx.fillStyle = '#232a33'; ctx.fillRect(0, 704, VIEW_W, VIEW_H - 704);
  ctx.fillStyle = GOLD; ctx.fillRect(0, 704, VIEW_W, 3);
  ctx.fillStyle = '#cbbd9d'; ctx.font = '14px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText('Click hero → blue move → red target · Tab next hero · Arrows+Enter keyboard · E end turn · U undo · H help · M mute · R restart',
    24, 790);
  if (state.message) {
    ctx.fillStyle = PAPER; ctx.font = 'italic bold 16px Georgia, serif';
    ctx.fillText(state.message, 590, 742);
  }
}

export function drawBanner(ctx, state) {
  if (!state.banner || state.banner.t <= 0 || state.overlay) return;
  const a = Math.min(1, state.banner.t / 0.35, (1.6 - state.banner.t) / 0.3 + 1);
  ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, a));
  ctx.fillStyle = state.banner.color || BLUE;
  ctx.fillRect(0, 344, 840, 74);
  ctx.fillStyle = GOLD; ctx.fillRect(0, 344, 840, 4); ctx.fillRect(0, 414, 840, 4);
  ctx.fillStyle = '#fff8e8'; ctx.textAlign = 'center';
  ctx.font = 'bold 38px Georgia, serif';
  ctx.fillText(state.banner.text, 420, 384);
  if (state.banner.sub) { ctx.font = 'italic 16px Georgia, serif'; ctx.fillText(state.banner.sub, 420, 407); }
  ctx.restore();
}

export function drawOverlay(ctx, state) {
  if (!state.overlay) return;
  ctx.save();
  ctx.fillStyle = 'rgba(24,20,16,0.62)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const cx = VIEW_W / 2;
  ctx.textAlign = 'center';
  if (state.overlay === 'title') {
    panel(ctx, 300, 130, 680, 520);
    ctx.fillStyle = '#e06a4e';
    ctx.beginPath(); ctx.moveTo(cx - 8, 168); ctx.lineTo(cx + 64, 186); ctx.lineTo(cx - 8, 208); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cx - 8, 164); ctx.lineTo(cx - 8, 238); ctx.stroke();
    ctx.fillStyle = INK; ctx.font = 'bold 58px Georgia, serif';
    ctx.fillText('EMBER BANNER', cx, 300);
    ctx.font = 'italic 20px Georgia, serif'; ctx.fillStyle = '#6b5636';
    ctx.fillText('Four heroes. Two maps. Terrain is a weapon.', cx, 334);
    ctx.font = '17px Georgia, serif'; ctx.fillStyle = INK;
    wrapCenter(ctx, 'Lead Bram, Sella, Orin and Mira across the Blackwater Ford and into the ruined fort. ' +
      'Every move previews its damage, every forest and hill changes the odds, and the enemy captain thinks before he strikes.',
      cx, 372, 580, 24);
    ctx.font = 'bold 16px Georgia, serif'; ctx.fillStyle = BLUE;
    ctx.fillText('Knight guards · Archer hillshots · Mage splashes · Cleric mends', cx, 448);
  } else if (state.overlay === 'help') {
    panel(ctx, 300, 90, 680, 620);
    ctx.fillStyle = INK; ctx.font = 'bold 36px Georgia, serif';
    ctx.fillText('How to play', cx, 148);
    ctx.textAlign = 'left'; ctx.font = '17px Georgia, serif';
    const rows = [
      ['Select & move', 'Click a hero: blue tiles are reachable (terrain costs apply). Click one to move; U undoes before attacking.'],
      ['Attack', 'Red tiles are strike range. Click a foe to see the damage forecast, click again to confirm. Survivors counter if you are in their range.'],
      ['Classes', 'Bram guards adjacent allies (-2 dmg). Sella shoots 2–3 tiles, +1 from a hill. Orin splashes 3 to foes beside his target. Mira clicks a wounded ally to heal 10.'],
      ['Terrain', 'Cinderwood +2 DEF / -15% to be hit. Ashen Hill +2 ATK. Banner Fort heals 4 and +2 DEF. Blackwater and ruin walls block.'],
      ['Turns', 'Each hero acts once, then END TURN (E): the enemy phase moves and strikes with intent — it focuses the wounded and hunts Mira.'],
      ['Keys', 'Tab next hero · Arrows move cursor · Enter select/confirm · Esc cancel · Space wait · H help · M mute · R restart.'],
      ['Win / lose', 'Defeat every foe on both maps to win. If all four heroes fall, the banner falls.'],
    ];
    let y = 186;
    for (const [head, body] of rows) {
      ctx.fillStyle = BLUE; ctx.font = 'bold 17px Georgia, serif';
      ctx.fillText(head, 340, y);
      ctx.fillStyle = INK; ctx.font = '15.5px Georgia, serif';
      y += 24 + wrap(ctx, body, 340, y + 24, 600, 20, 3) * 20 + 10;
    }
  } else {
    const won = state.overlay === 'victory' || state.overlay === 'mapclear';
    panel(ctx, 330, 180, 620, 440);
    ctx.fillStyle = won ? '#3f7d4e' : RED; ctx.font = 'bold 54px Georgia, serif';
    ctx.fillText(state.overlay === 'mapclear' ? 'FORD TAKEN!' : won ? 'VICTORY!' : 'THE BANNER FALLS',
      cx, 268);
    ctx.fillStyle = INK; ctx.font = 'italic 19px Georgia, serif';
    ctx.fillText(state.overlay === 'mapclear'
      ? 'The far bank is yours. Ahead, the warlord\'s ruined fort…'
      : won ? 'Captain Varg is broken and the ash-company scatters. The banner still flies.'
      : 'Every hero has fallen. The ember goes out — this time.', cx, 306);
    ctx.font = 'bold 21px Georgia, serif';
    const s = state.stats;
    ctx.fillText(`Turns ${state.totalTurns}   ·   Foes defeated ${s.kills}   ·   Heroes standing ${s.survivors}/4`, cx, 362);
    ctx.font = '17px Georgia, serif'; ctx.fillStyle = '#57462c';
    ctx.fillText(`Damage dealt ${s.dealt}   ·   Damage taken ${s.taken}   ·   Healing done ${s.healed}`, cx, 396);
    ctx.fillText(`Difficulty: ${state.difficultyLabel}   ·   Seed ${state.seed}`, cx, 428);
    if (state.overlay === 'victory') {
      ctx.fillStyle = GOLD; ctx.font = 'bold 20px Georgia, serif';
      ctx.fillText('★ Campaign complete — try Hard, or a new seed (?seed=123) ★', cx, 472);
    }
  }
  ctx.restore();
}

function wrapCenter(ctx, text, cx, y, maxW, lineH) {
  const words = text.split(' ');
  let line = '', lines = 0;
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`).width > maxW && line) {
      ctx.fillText(line, cx, y + lines * lineH); lines++; line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) ctx.fillText(line, cx, y + lines * lineH);
}
