// Pointer and keyboard input. Translates raw events into board tiles, button
// ids and named keys; all game decisions stay in main.js. The canvas is a fixed
// 1280x800 logical surface scaled by CSS, so coordinates are un-scaled here.

import { BOARD_X, BOARD_Y, COLS, ROWS, TILE, VIEW_H, VIEW_W } from './config.js';

export function tileFromPoint(px, py) {
  const x = Math.floor((px - BOARD_X) / TILE);
  const y = Math.floor((py - BOARD_Y) / TILE);
  return x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y } : null;
}

export function attachInput(canvas, handlers) {
  const toLogical = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      px: ((event.clientX - rect.left) / rect.width) * VIEW_W,
      py: ((event.clientY - rect.top) / rect.height) * VIEW_H,
    };
  };

  canvas.addEventListener('pointermove', (event) => {
    const { px, py } = toLogical(event);
    handlers.onHover(px, py, tileFromPoint(px, py));
  });
  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    const { px, py } = toLogical(event);
    handlers.onPress(px, py, tileFromPoint(px, py));
  });
  canvas.addEventListener('pointerleave', () => handlers.onHover(-1, -1, null));

  window.addEventListener('keydown', (event) => {
    const k = event.key;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Tab'].includes(k)) {
      event.preventDefault();
    }
    handlers.onKey(k, event);
  });
}

export function fitCanvas(canvas) {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
}
