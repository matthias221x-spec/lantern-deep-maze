// Drawing only. Left: the lantern-lit maze (fog over unexplored cells, explored floor
// stays dimly mapped). Right: a minimap that fills as you explore, plus the run's
// timer, step count, keys, chalk and stamina — everything readable in a thumbnail.
import { FIELD, FONT, MAZE_BOX, PALETTE, PANEL, PLAYER } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_WIN = 'win';

export function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  let clock = 0;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    view.x = (canvas.width - FIELD.width * view.scale) / 2;
    view.y = (canvas.height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align = 'left', weight = 600) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }
  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }

  function cellSize(state) {
    return Math.min(MAZE_BOX.width / state.maze.cols, MAZE_BOX.height / state.maze.rows);
  }
  function mazeOrigin(state) {
    const size = cellSize(state);
    return {
      size,
      x: MAZE_BOX.x + (MAZE_BOX.width - size * state.maze.cols) / 2,
      y: MAZE_BOX.y + (MAZE_BOX.height - size * state.maze.rows) / 2,
    };
  }

  function drawMaze(state) {
    const { size, x: ox, y: oy } = mazeOrigin(state);
    const { maze, player } = state;
    ctx.fillStyle = '#10162a';
    roundRect(MAZE_BOX.x - 10, MAZE_BOX.y - 10, MAZE_BOX.width + 20, MAZE_BOX.height + 20, 18);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();

    for (const cell of maze.cells) {
      const px = ox + cell.x * size;
      const py = oy + cell.y * size;
      if (!cell.explored) {
        ctx.fillStyle = PALETTE.fog;
        ctx.fillRect(px, py, size, size);
        continue;
      }
      const near = Math.hypot(cell.x + 0.5 - player.x, cell.y + 0.5 - player.y);
      ctx.fillStyle = near < 2.6 ? PALETTE.floorSeen : PALETTE.floor;
      ctx.fillRect(px, py, size, size);
    }
    // Exit gate: always marked, brighter once every key is held.
    const gateOpen = state.keysHeld >= state.spec.keys;
    const ex = ox + (state.exit.x + 0.5) * size;
    const ey = oy + (state.exit.y + 0.5) * size;
    const pulse = 0.75 + Math.sin(clock * 4) * 0.25;
    ctx.save();
    ctx.shadowColor = PALETTE.exit;
    ctx.shadowBlur = gateOpen ? 26 * pulse : 12;
    ctx.fillStyle = gateOpen ? PALETTE.exit : '#1f7a57';
    roundRect(ex - size * 0.34, ey - size * 0.42, size * 0.68, size * 0.84, size * 0.3);
    ctx.fill();
    ctx.restore();
    text(gateOpen ? 'EXIT' : '🔒', ex, ey + size * 0.16, Math.max(11, size * 0.34), '#06281a', 'center', 800);

    for (const key of state.keys) {
      if (key.taken) continue;
      const cell = maze.at(key.x, key.y);
      if (!cell.explored) continue;
      const kx = ox + (key.x + 0.5) * size;
      const ky = oy + (key.y + 0.5) * size + Math.sin(clock * 3 + key.x) * size * 0.06;
      ctx.save();
      ctx.shadowColor = PALETTE.ember;
      ctx.shadowBlur = 18;
      ctx.fillStyle = PALETTE.ember;
      ctx.beginPath();
      ctx.arc(kx - size * 0.12, ky, size * 0.17, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(kx, ky - size * 0.05, size * 0.34, size * 0.1);
      ctx.fillRect(kx + size * 0.2, ky, size * 0.09, size * 0.2);
      ctx.restore();
    }

    for (const chalk of state.chalks) {
      const cx = ox + (chalk.x + 0.5) * size;
      const cy = oy + (chalk.y + 0.5) * size;
      ctx.strokeStyle = PALETTE.chalk;
      ctx.lineWidth = Math.max(2, size * 0.09);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - size * 0.2, cy - size * 0.2);
      ctx.lineTo(cx + size * 0.2, cy + size * 0.2);
      ctx.moveTo(cx + size * 0.2, cy - size * 0.2);
      ctx.lineTo(cx - size * 0.2, cy + size * 0.2);
      ctx.stroke();
    }

    if (state.hintLeft > 0 && state.hintPath.length > 1) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, state.hintLeft / 0.8);
      ctx.strokeStyle = PALETTE.lantern;
      ctx.lineWidth = Math.max(3, size * 0.14);
      ctx.lineCap = 'round';
      ctx.setLineDash([size * 0.3, size * 0.22]);
      ctx.beginPath();
      state.hintPath.forEach((cell, i) => {
        const px = ox + (cell.x + 0.5) * size;
        const py = oy + (cell.y + 0.5) * size;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.restore();
    }

    // Walls on explored cells (and their foggy neighbours' shared edge).
    ctx.lineCap = 'round';
    for (const cell of maze.cells) {
      if (!cell.explored) continue;
      const px = ox + cell.x * size;
      const py = oy + cell.y * size;
      ctx.strokeStyle = PALETTE.wall;
      ctx.lineWidth = Math.max(3, size * 0.16);
      ctx.beginPath();
      if (cell.walls[0]) { ctx.moveTo(px, py); ctx.lineTo(px + size, py); }
      if (cell.walls[1]) { ctx.moveTo(px + size, py); ctx.lineTo(px + size, py + size); }
      if (cell.walls[2]) { ctx.moveTo(px, py + size); ctx.lineTo(px + size, py + size); }
      if (cell.walls[3]) { ctx.moveTo(px, py); ctx.lineTo(px, py + size); }
      ctx.stroke();
      ctx.strokeStyle = PALETTE.wallTop;
      ctx.lineWidth = Math.max(1, size * 0.05);
      ctx.beginPath();
      if (cell.walls[0]) { ctx.moveTo(px, py - 1); ctx.lineTo(px + size, py - 1); }
      if (cell.walls[3]) { ctx.moveTo(px - 1, py); ctx.lineTo(px - 1, py + size); }
      ctx.stroke();
    }

    for (const wisp of state.wisps) {
      const cell = maze.at(Math.floor(wisp.x), Math.floor(wisp.y));
      if (!cell || !cell.explored) continue;
      const wx = ox + wisp.x * size;
      const wy = oy + wisp.y * size + Math.sin(wisp.phase) * size * 0.08;
      ctx.save();
      ctx.shadowColor = PALETTE.wisp;
      ctx.shadowBlur = 20;
      ctx.fillStyle = PALETTE.wisp;
      ctx.beginPath();
      ctx.arc(wx, wy, size * 0.26, Math.PI, 0);
      ctx.lineTo(wx + size * 0.26, wy + size * 0.3);
      ctx.lineTo(wx + size * 0.1, wy + size * 0.16);
      ctx.lineTo(wx - size * 0.05, wy + size * 0.3);
      ctx.lineTo(wx - size * 0.26, wy + size * 0.16);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#1b1030';
      ctx.beginPath();
      ctx.arc(wx - size * 0.09, wy - size * 0.05, size * 0.045, 0, Math.PI * 2);
      ctx.arc(wx + size * 0.09, wy - size * 0.05, size * 0.045, 0, Math.PI * 2);
      ctx.fill();
    }

    // The lantern keeper, with a warm light pool.
    const px = ox + player.x * size;
    const py = oy + player.y * size;
    const glow = ctx.createRadialGradient(px, py, size * 0.2, px, py, size * 2.7);
    glow.addColorStop(0, 'rgba(255,209,102,0.34)');
    glow.addColorStop(1, 'rgba(255,209,102,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(px, py, size * 2.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.shadowColor = PALETTE.lantern;
    ctx.shadowBlur = 22;
    ctx.fillStyle = PALETTE.lantern;
    ctx.beginPath();
    ctx.arc(px, py, size * PLAYER.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Hooded keeper: teal cloak, face, and the lantern held out front.
    ctx.fillStyle = '#2ec4b6';
    ctx.beginPath();
    ctx.moveTo(px, py - size * 0.34);
    ctx.lineTo(px + size * 0.3, py + size * 0.34);
    ctx.lineTo(px - size * 0.3, py + size * 0.34);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe0bd';
    ctx.beginPath();
    ctx.arc(px, py - size * 0.1, size * 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#123';
    ctx.beginPath();
    ctx.arc(px - size * 0.05, py - size * 0.12, size * 0.03, 0, Math.PI * 2);
    ctx.arc(px + size * 0.05, py - size * 0.12, size * 0.03, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawMinimap(state, x, y, width) {
    const { maze } = state;
    const size = Math.min(width / maze.cols, 250 / maze.rows);
    const ox = x + (width - size * maze.cols) / 2;
    text('MAP — fills as you explore', x, y - 10, 17, PALETTE.muted, 'left', 700);
    for (const cell of maze.cells) {
      if (!cell.explored) continue;
      ctx.fillStyle = '#33436e';
      ctx.fillRect(ox + cell.x * size, y + cell.y * size, size - 0.5, size - 0.5);
    }
    ctx.fillStyle = PALETTE.exit;
    ctx.fillRect(ox + state.exit.x * size - 1, y + state.exit.y * size - 1, size + 2, size + 2);
    for (const key of state.keys) {
      if (key.taken || !maze.at(key.x, key.y).explored) continue;
      ctx.fillStyle = PALETTE.ember;
      ctx.beginPath();
      ctx.arc(ox + (key.x + 0.5) * size, y + (key.y + 0.5) * size, Math.max(3, size * 0.4), 0, Math.PI * 2);
      ctx.fill();
    }
    for (const chalk of state.chalks) {
      ctx.fillStyle = PALETTE.chalk;
      ctx.fillRect(ox + chalk.x * size + 1, y + chalk.y * size + 1, Math.max(2, size - 2), Math.max(2, size - 2));
    }
    ctx.fillStyle = PALETTE.lantern;
    ctx.beginPath();
    ctx.arc(ox + state.player.x * size, y + state.player.y * size, Math.max(4, size * 0.55), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0b0e17';
    ctx.lineWidth = 2;
    ctx.stroke();
    return y + size * maze.rows;
  }

  function drawPanel(state, best) {
    ctx.fillStyle = PALETTE.panel;
    roundRect(PANEL.x, PANEL.y, PANEL.width, PANEL.height, 18);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    const x = PANEL.x + 24;
    const width = PANEL.width - 48;
    text('LANTERN DEEP', x, PANEL.y + 44, 30, PALETTE.lantern, 'left', 800);
    text(`Level ${state.level}  ·  Best ${Math.max(best, state.level)}`, x, PANEL.y + 72, 18, PALETTE.muted);

    const mapBottom = drawMinimap(state, x, PANEL.y + 116, width);
    const exploredPct = Math.round((state.exploredCount / state.maze.cells.length) * 100);
    text(`Explored ${exploredPct}%`, x, mapBottom + 26, 17, PALETTE.muted);

    let y = mapBottom + 66;
    const rows = [
      ['⏱ Time', `${formatTime(state.time)}  (par ${formatTime(state.spec.par)})`],
      ['👣 Steps', String(state.steps)],
      ['🔑 Ember keys', `${state.keysHeld} / ${state.spec.keys}`],
      ['✕ Chalk marks', `${state.chalkLeft} left`],
      ['★ Score', String(state.score)],
    ];
    for (const [label, value] of rows) {
      text(label, x, y, 20, PALETTE.muted);
      text(value, x + width, y, 21, PALETTE.text, 'right', 750);
      y += 32;
    }
    text('Sprint stamina', x, y + 4, 16, PALETTE.muted);
    ctx.fillStyle = '#232c47';
    roundRect(x, y + 12, width, 12, 6);
    ctx.fill();
    ctx.fillStyle = PALETTE.trail;
    roundRect(x, y + 12, width * (state.player.stamina / PLAYER.stamina), 12, 6);
    ctx.fill();
    y += 52;
    const help = [
      'Move  WASD / arrows      Sprint  Shift',
      'Chalk  C or click        Compass  H (+5s)',
      'Wisps send you to your last chalk (+5s).',
    ];
    for (const line of help) {
      text(line, x, y, 15.5, PALETTE.muted);
      y += 24;
    }
  }

  function drawHeader(state) {
    text('🔦 Find the ember keys. Reach the green EXIT gate.', MAZE_BOX.x, 48, 27, PALETTE.text, 'left', 750);
    if (state.messageLeft > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, state.messageLeft);
      text(state.message, MAZE_BOX.x, 78, 19, PALETTE.lantern);
      ctx.restore();
    }
  }

  function drawOverlay(title, lines, prompt) {
    ctx.fillStyle = 'rgba(6,8,15,0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const w = 680;
    const h = 186 + lines.length * 36;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2;
    ctx.fillStyle = PALETTE.panel;
    roundRect(x, y, w, h, 22);
    ctx.fill();
    ctx.strokeStyle = PALETTE.lantern;
    ctx.lineWidth = 3;
    ctx.stroke();
    text(title, FIELD.width / 2, y + 76, 52, PALETTE.lantern, 'center', 850);
    lines.forEach((line, i) => text(line, FIELD.width / 2, y + 128 + i * 36, 23, PALETTE.text, 'center'));
    text(prompt, FIELD.width / 2, y + h - 34, 24, PALETTE.exit, 'center', 800);
  }

  function draw(state, screen, best) {
    clock += 1 / 60;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawHeader(state);
    drawMaze(state);
    drawPanel(state, best);
    if (screen === SCREEN_TITLE) {
      drawOverlay('LANTERN DEEP', [
        'A foggy maze, ember keys, and one green gate.',
        'Your map fills as you explore. Chalk your turns —',
        'wisps drag you back to the last mark.',
        `Best level reached: ${best}`,
      ], 'Press Space or click to descend');
    } else if (screen === SCREEN_PAUSED) {
      drawOverlay('Paused', ['The wisps wait with you.'], 'Press P to keep exploring');
    } else if (screen === SCREEN_WIN) {
      drawOverlay(`Level ${state.level} clear!`, [
        `Time ${formatTime(state.time)}   ·   Steps ${state.steps}   ·   Keys ${state.keysHeld}/${state.spec.keys}`,
        `Map explored ${Math.round((state.exploredCount / state.maze.cells.length) * 100)}%   ·   Level score +${state.levelScore}`,
        `Total score ${state.score}   ·   Run time ${formatTime(state.runTime)}`,
        'Deeper mazes, more keys, faster wisps await.',
      ], `Press Space for level ${state.level + 1}`);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
