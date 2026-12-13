// Board painter: terrain with procedural detail, movement/attack overlays that
// never hide the ground, unit tokens with distinct class silhouettes, HP bars,
// floating damage numbers and ember particles. The rail and overlays live in
// hud.js; this file owns everything inside the board frame.

import { BOARD_X, BOARD_Y, CLASSES, COLS, ROWS, TILE } from './config.js';
import { tileHash } from './random.js';
import { drawBanner, drawBottomStrip, drawButton, drawOverlay, drawRail, drawTopBar, roundRect } from './hud.js';

export const tileCenter = (x, y) => [BOARD_X + x * TILE + TILE / 2, BOARD_Y + y * TILE + TILE / 2];

const GROUND = {
  '.': ['#a8bf6e', '#9db563'], 'F': ['#7fa35c', '#759a54'], 'H': ['#c2a468', '#b8995c'],
  'T': ['#b8a888', '#ac9c7c'], 'W': ['#3d6e8f', '#356380'], '#': ['#8d8578', '#7e7668'],
};

function drawTerrain(ctx, state, time) {
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const ch = state.tiles[y][x];
    const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
    ctx.fillStyle = GROUND[ch][(x + y) % 2];
    ctx.fillRect(px, py, TILE, TILE);
    const h1 = tileHash(x, y, 1), h2 = tileHash(x, y, 2), h3 = tileHash(x, y, 3);
    if (ch === '.') {
      ctx.strokeStyle = 'rgba(90,120,50,0.55)'; ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const gx = px + 10 + tileHash(x, y, 10 + i) * 48, gy = py + 16 + tileHash(x, y, 20 + i) * 40;
        ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 3, gy - 8);
        ctx.moveTo(gx + 4, gy); ctx.lineTo(gx + 6, gy - 9); ctx.stroke();
      }
      if (h1 > 0.82) { ctx.fillStyle = '#e8d98a'; ctx.beginPath(); ctx.arc(px + 14 + h2 * 40, py + 14 + h3 * 40, 3, 0, 7); ctx.fill(); }
    } else if (ch === 'F') {
      for (const [ox, oy, s] of [[18, 44, 1], [42, 38, 1.15], [30, 56, 0.85]]) {
        const tx = px + ox + (h1 - 0.5) * 6, ty = py + oy;
        ctx.fillStyle = '#5a4028'; ctx.fillRect(tx - 3, ty - 8, 6, 12);
        ctx.fillStyle = '#2f5d33';
        ctx.beginPath(); ctx.moveTo(tx, ty - 40 * s); ctx.lineTo(tx - 15 * s, ty - 6); ctx.lineTo(tx + 15 * s, ty - 6); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#3a7040';
        ctx.beginPath(); ctx.moveTo(tx, ty - 46 * s); ctx.lineTo(tx - 10 * s, ty - 20 * s); ctx.lineTo(tx + 10 * s, ty - 20 * s); ctx.closePath(); ctx.fill();
      }
    } else if (ch === 'H') {
      ctx.fillStyle = '#a8894f';
      ctx.beginPath(); ctx.moveTo(px + 6, py + 58); ctx.lineTo(px + 34, py + 16); ctx.lineTo(px + 62, py + 58); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#cbb27c';
      ctx.beginPath(); ctx.moveTo(px + 34, py + 16); ctx.lineTo(px + 62, py + 58); ctx.lineTo(px + 40, py + 58); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#efe3c2';
      ctx.beginPath(); ctx.moveTo(px + 27, py + 27); ctx.lineTo(px + 34, py + 16); ctx.lineTo(px + 41, py + 27); ctx.lineTo(px + 34, py + 31); ctx.closePath(); ctx.fill();
    } else if (ch === 'W') {
      ctx.strokeStyle = 'rgba(190,225,245,0.75)'; ctx.lineWidth = 2.5;
      for (let i = 0; i < 3; i++) {
        const wy = py + 16 + i * 18, off = Math.sin(time * 1.6 + x * 1.3 + y + i * 2) * 4;
        ctx.beginPath();
        ctx.moveTo(px + 8 + off, wy); ctx.quadraticCurveTo(px + 24 + off, wy - 6, px + 40 + off, wy);
        ctx.quadraticCurveTo(px + 52 + off, wy + 5, px + 62 + off, wy); ctx.stroke();
      }
    } else if (ch === '#') {
      ctx.fillStyle = '#6e665a'; ctx.fillRect(px + 4, py + 10, TILE - 8, TILE - 16);
      ctx.strokeStyle = '#554e44'; ctx.lineWidth = 2;
      for (let r = 0; r < 3; r++) {
        const by = py + 10 + r * 16;
        ctx.beginPath(); ctx.moveTo(px + 4, by + 16); ctx.lineTo(px + TILE - 4, by + 16); ctx.stroke();
        for (let cx2 = 0; cx2 < 3; cx2++) {
          const bx = px + 4 + ((cx2 + (r % 2) * 0.5) * (TILE - 8)) / 3;
          ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, by + 16); ctx.stroke();
        }
      }
      ctx.fillStyle = 'rgba(60,90,50,0.6)';
      ctx.beginPath(); ctx.arc(px + 12 + h1 * 40, py + 14, 7, 0, 7); ctx.fill();
    } else if (ch === 'T') {
      ctx.fillStyle = '#9a8a6c'; ctx.fillRect(px + 12, py + 26, 44, 34);
      ctx.fillStyle = '#7e7057';
      for (let i = 0; i < 4; i++) ctx.fillRect(px + 12 + i * 12, py + 18, 8, 10);
      ctx.fillStyle = '#4a3b28'; roundRect(ctx, px + 27, py + 40, 14, 20, 6); ctx.fill();
      ctx.strokeStyle = '#4a3b28'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(px + 34, py + 18); ctx.lineTo(px + 34, py + 2); ctx.stroke();
      ctx.fillStyle = '#e06a4e';
      const wave = Math.sin(time * 3 + x) * 2;
      ctx.beginPath(); ctx.moveTo(px + 34, py + 3); ctx.lineTo(px + 54, py + 8 + wave); ctx.lineTo(px + 34, py + 14); ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(43,33,24,0.28)'; ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
  }
}

function drawOverlays(ctx, state, time) {
  const pulse = 0.16 + Math.sin(time * 4) * 0.05;
  if (state.reachable && state.selected && !state.selected.moved) {
    for (const t of state.reachable.values()) {
      if (t.x === state.selected.x && t.y === state.selected.y) continue;
      const px = BOARD_X + t.x * TILE, py = BOARD_Y + t.y * TILE;
      ctx.fillStyle = `rgba(64,140,255,${pulse + 0.12})`; ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(30,90,200,0.8)'; ctx.lineWidth = 2; ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
    }
  }
  if (state.attackSet) {
    for (const t of state.attackSet) {
      const px = BOARD_X + t.x * TILE, py = BOARD_Y + t.y * TILE;
      const heal = state.healSet && state.healSet.has(`${t.x},${t.y}`);
      ctx.fillStyle = heal ? 'rgba(70,190,90,0.34)' : `rgba(220,60,45,${pulse + 0.1})`;
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = heal ? 'rgba(35,140,60,0.95)' : 'rgba(180,35,25,0.9)';
      ctx.lineWidth = 2.5; ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
    }
  }
  // Path preview to the hovered destination.
  if (state.hoverPath && state.hoverPath.length > 1) {
    ctx.fillStyle = '#fff6e0'; ctx.strokeStyle = '#2b2118';
    for (const step of state.hoverPath.slice(1)) {
      const [cx, cy] = tileCenter(step.x, step.y);
      ctx.beginPath(); ctx.arc(cx, cy, 6, 0, 7); ctx.fill(); ctx.stroke();
    }
  }
  if (state.cursor) {
    const px = BOARD_X + state.cursor.x * TILE, py = BOARD_Y + state.cursor.y * TILE;
    ctx.strokeStyle = '#fff6e0'; ctx.lineWidth = 3;
    const c = 14;
    for (const [ox, oy, dx, dy] of [[0, 0, 1, 1], [TILE, 0, -1, 1], [0, TILE, 1, -1], [TILE, TILE, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(px + ox + dx * c, py + oy); ctx.lineTo(px + ox, py + oy); ctx.lineTo(px + ox, py + oy + dy * c);
      ctx.stroke();
    }
  }
  if (state.pendingTarget) {
    const [cx, cy] = tileCenter(state.pendingTarget.x, state.pendingTarget.y);
    ctx.strokeStyle = '#ffdf5e'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(cx, cy - 4, 30 + Math.sin(time * 6) * 3, 0, 7); ctx.stroke();
  }
}

// Class silhouette glyphs drawn inside the token — readable at contact-sheet size.
function drawGlyph(ctx, glyph, cx, cy, s, ink) {
  ctx.save(); ctx.strokeStyle = ink; ctx.fillStyle = ink; ctx.lineWidth = 3.4 * s; ctx.lineCap = 'round';
  if (glyph === 'sword') {
    ctx.beginPath(); ctx.moveTo(cx - 9 * s, cy + 11 * s); ctx.lineTo(cx + 10 * s, cy - 12 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 3 * s, cy - 8 * s); ctx.lineTo(cx + 6 * s, cy + 1 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 10 * s, cy - 12 * s); ctx.lineTo(cx + 5 * s, cy - 13 * s); ctx.lineTo(cx + 11 * s, cy - 6 * s); ctx.closePath(); ctx.fill();
  } else if (glyph === 'bow') {
    ctx.beginPath(); ctx.arc(cx - 2 * s, cy, 13 * s, -1.25, 1.25); ctx.stroke();
    ctx.lineWidth = 1.8 * s;
    ctx.beginPath(); ctx.moveTo(cx + 2 * s, cy - 12 * s); ctx.lineTo(cx + 2 * s, cy + 12 * s); ctx.stroke();
    ctx.lineWidth = 3 * s;
    ctx.beginPath(); ctx.moveTo(cx - 10 * s, cy); ctx.lineTo(cx + 13 * s, cy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 13 * s, cy); ctx.lineTo(cx + 6 * s, cy - 4 * s); ctx.lineTo(cx + 6 * s, cy + 4 * s); ctx.closePath(); ctx.fill();
  } else if (glyph === 'flame') {
    // Wavy twin-tongue flame, deliberately unlike a droplet.
    ctx.beginPath();
    ctx.moveTo(cx + 2 * s, cy - 16 * s);
    ctx.quadraticCurveTo(cx + 3 * s, cy - 8 * s, cx + 9 * s, cy - 6 * s);
    ctx.quadraticCurveTo(cx + 7 * s, cy - 1 * s, cx + 10 * s, cy + 4 * s);
    ctx.quadraticCurveTo(cx + 11 * s, cy + 13 * s, cx, cy + 14 * s);
    ctx.quadraticCurveTo(cx - 11 * s, cy + 13 * s, cx - 9 * s, cy + 3 * s);
    ctx.quadraticCurveTo(cx - 8 * s, cy - 3 * s, cx - 4 * s, cy - 7 * s);
    ctx.quadraticCurveTo(cx - 5 * s, cy - 12 * s, cx + 2 * s, cy - 16 * s);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,214,120,0.95)';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 4 * s);
    ctx.quadraticCurveTo(cx + 6 * s, cy + 3 * s, cx + 4 * s, cy + 9 * s);
    ctx.quadraticCurveTo(cx, cy + 13 * s, cx - 4 * s, cy + 9 * s);
    ctx.quadraticCurveTo(cx - 5 * s, cy + 2 * s, cx, cy - 4 * s);
    ctx.fill();
  } else if (glyph === 'sun') {
    ctx.beginPath(); ctx.arc(cx, cy, 7 * s, 0, 7); ctx.fill();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 10 * s, cy + Math.sin(a) * 10 * s);
      ctx.lineTo(cx + Math.cos(a) * 15 * s, cy + Math.sin(a) * 15 * s); ctx.stroke();
    }
  } else if (glyph === 'axe') {
    ctx.beginPath(); ctx.moveTo(cx - 8 * s, cy + 13 * s); ctx.lineTo(cx + 7 * s, cy - 10 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 1 * s, cy - 14 * s);
    ctx.quadraticCurveTo(cx + 16 * s, cy - 8 * s, cx + 12 * s, cy + 4 * s);
    ctx.quadraticCurveTo(cx + 5 * s, cy - 2 * s, cx + 3 * s, cy - 5 * s); ctx.closePath(); ctx.fill();
  } else if (glyph === 'club') {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(0.7);
    roundRect(ctx, -5 * s, -16 * s, 10 * s, 30 * s, 5 * s); ctx.fill();
    ctx.restore();
  } else if (glyph === 'banner') {
    ctx.beginPath(); ctx.moveTo(cx - 7 * s, cy + 15 * s); ctx.lineTo(cx - 7 * s, cy - 15 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 7 * s, cy - 15 * s); ctx.lineTo(cx + 14 * s, cy - 9 * s);
    ctx.lineTo(cx - 7 * s, cy - 2 * s); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawUnits(ctx, state, time) {
  const sorted = [...state.units].filter((u) => u.alive).sort((a, b) => a.py - b.py);
  for (const u of sorted) {
    const c = CLASSES[u.cls];
    const [cx, cy] = tileCenter(u.px, u.py);
    const bob = u.acted ? 0 : Math.sin(time * 2.4 + u.id * 1.7) * 1.6;
    const lungeX = u.lunge * u.lungeDir[0] * 16, lungeY = u.lunge * u.lungeDir[1] * 16;
    const x = cx + lungeX, y = cy - 4 + bob + lungeY;
    // Shadow + side ring
    ctx.fillStyle = 'rgba(30,25,15,0.35)';
    ctx.beginPath(); ctx.ellipse(cx, cy + 24, 22, 7, 0, 0, 7); ctx.fill();
    const isSel = state.selected && state.selected.id === u.id;
    ctx.beginPath(); ctx.arc(x, y, 25, 0, 7);
    ctx.fillStyle = u.flash > 0 ? '#fff2f2' : c.color; ctx.fill();
    ctx.lineWidth = isSel ? 5 : 3.5;
    ctx.strokeStyle = isSel ? '#ffdf5e' : u.side === 'player' ? '#2456a6' : '#8f1f16';
    ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, 20.5, 0, 7);
    ctx.strokeStyle = c.dark; ctx.lineWidth = 2; ctx.stroke();
    if (u.acted) { ctx.fillStyle = 'rgba(60,55,45,0.45)'; ctx.beginPath(); ctx.arc(x, y, 25, 0, 7); ctx.fill(); }
    drawGlyph(ctx, c.glyph, x, y, 1, '#fff8e8');
    // Name plate
    ctx.font = 'bold 12.5px Georgia, serif'; ctx.textAlign = 'center';
    const label = u.name;
    const w = ctx.measureText(label).width + 10;
    ctx.fillStyle = u.side === 'player' ? 'rgba(36,86,166,0.92)' : 'rgba(143,31,22,0.92)';
    roundRect(ctx, cx - w / 2, cy - 42 + bob, w, 17, 6); ctx.fill();
    ctx.fillStyle = '#fff8e8'; ctx.fillText(label, cx, cy - 29.5 + bob);
    // HP bar with numbers
    const bw = 46;
    ctx.fillStyle = 'rgba(30,25,15,0.75)'; roundRect(ctx, cx - bw / 2 - 1, cy + 27, bw + 2, 11, 4); ctx.fill();
    const frac = Math.max(0, u.hp / u.maxHp);
    ctx.fillStyle = frac > 0.5 ? '#57c46a' : frac > 0.25 ? '#e0aa3e' : '#e05252';
    if (frac > 0) { roundRect(ctx, cx - bw / 2, cy + 28, bw * frac, 9, 4); ctx.fill(); }
    ctx.fillStyle = '#fff8e8'; ctx.font = 'bold 10px Georgia, serif';
    ctx.fillText(`${u.hp}`, cx, cy + 36.5);
    if (u.acted && u.side === 'player') {
      ctx.fillStyle = '#fff8e8'; ctx.font = 'bold 15px Georgia, serif';
      ctx.fillText('✓', x + 19, y - 16);
    }
  }
}

function drawEffects(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.min(1, f.life / 0.4);
    ctx.font = `bold ${f.size || 24}px Georgia, serif`;
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(30,20,10,0.85)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

export function drawGame(ctx, state, time) {
  ctx.fillStyle = '#2e3a2e'; ctx.fillRect(0, 0, 1280, 800);
  drawTopBar(ctx, state);
  // Board frame
  ctx.fillStyle = '#4a3b28';
  roundRect(ctx, BOARD_X - 8, BOARD_Y - 8, COLS * TILE + 16, ROWS * TILE + 16, 12); ctx.fill();
  ctx.strokeStyle = '#c98a2d'; ctx.lineWidth = 2;
  roundRect(ctx, BOARD_X - 8, BOARD_Y - 8, COLS * TILE + 16, ROWS * TILE + 16, 12); ctx.stroke();
  drawTerrain(ctx, state, time);
  drawOverlays(ctx, state, time);
  drawUnits(ctx, state, time);
  drawEffects(ctx, state);
  drawRail(ctx, state);
  drawBottomStrip(ctx, state);
  drawBanner(ctx, state);
  drawOverlay(ctx, state);
  for (const b of state.buttons) drawButton(ctx, b, state.hoverButton === b.id);
}
