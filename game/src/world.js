// World rules, no drawing: smooth lantern movement with wall collision, fog exploration,
// ember keys, chalk marks, a paid compass hint, patrolling wisps, timer and step count.
import { PLAYER, TOOLS, levelSpec } from './config.js';
import { bfs, deadEnds, farthestCell, generateMaze, pathTo } from './maze.js';

export const EVENT_KEY = 1;
export const EVENT_WISP = 2;
export const EVENT_WIN = 4;
export const EVENT_CHALK = 8;
export const EVENT_HINT = 16;
export const EVENT_LOCKED = 32;

export function createWorld(random) {
  const state = {
    level: 1, maze: null, spec: null, time: 0, steps: 0, score: 0,
    player: { x: 0.5, y: 0.5, vx: 0, vy: 0, stamina: PLAYER.stamina, cellX: 0, cellY: 0, invulnerable: 0 },
    exit: null, keys: [], keysHeld: 0, chalks: [], chalkLeft: 0,
    wisps: [], hintPath: [], hintLeft: 0, exploredCount: 0,
    lastSafe: { x: 0.5, y: 0.5 }, message: '', messageLeft: 0, won: false,
    runTime: 0, runSteps: 0, levelScore: 0,
  };

  function say(text) { state.message = text; state.messageLeft = 2.6; }

  function reveal(cx, cy) {
    for (let y = cy - 2; y <= cy + 2; y += 1) {
      for (let x = cx - 2; x <= cx + 2; x += 1) {
        const cell = state.maze.at(x, y);
        if (!cell) continue;
        const d = Math.hypot(x - cx, y - cy);
        if (d <= 2.35 && !cell.explored) { cell.explored = true; state.exploredCount += 1; }
      }
    }
  }

  function startLevel(level) {
    state.level = level;
    state.spec = levelSpec(level);
    state.maze = generateMaze(random, state.spec.cols, state.spec.rows, state.spec.braid);
    const far = farthestCell(state.maze, 0, 0);
    state.exit = far.cell;
    const { dist } = bfs(state.maze, 0, 0);
    const spots = deadEnds(state.maze, random)
      .filter((cell) => dist[cell.y * state.maze.cols + cell.x] > far.distance * 0.3)
      .filter((cell) => cell !== state.exit && !(cell.x === 0 && cell.y === 0));
    state.keys = [];
    for (const spot of spots) {
      if (state.keys.length >= state.spec.keys) break;
      if (state.keys.some((k) => Math.abs(k.x - spot.x) + Math.abs(k.y - spot.y) < 5)) continue;
      state.keys.push({ x: spot.x, y: spot.y, taken: false });
    }
    while (state.keys.length < state.spec.keys) {
      const cell = state.maze.cells[Math.floor(random() * state.maze.cells.length)];
      if (cell !== state.exit && dist[cell.y * state.maze.cols + cell.x] > 6
        && !state.keys.some((k) => k.x === cell.x && k.y === cell.y)) {
        state.keys.push({ x: cell.x, y: cell.y, taken: false });
      }
    }
    state.wisps = [];
    for (let i = 0; i < state.spec.wisps; i += 1) {
      const cell = state.maze.cells[Math.floor(random() * state.maze.cells.length)];
      state.wisps.push({
        x: cell.x + 0.5, y: cell.y + 0.5, path: [], index: 0,
        speed: 1.55 + level * 0.16 + random() * 0.35, phase: random() * Math.PI * 2,
      });
    }
    state.player.x = 0.5; state.player.y = 0.5;
    state.player.cellX = 0; state.player.cellY = 0;
    state.player.stamina = PLAYER.stamina;
    state.player.invulnerable = 0;
    state.lastSafe = { x: 0.5, y: 0.5 };
    state.keysHeld = 0;
    state.chalks = [];
    state.chalkLeft = TOOLS.chalkPerLevel;
    state.hintPath = []; state.hintLeft = 0;
    state.time = 0; state.steps = 0; state.exploredCount = 0;
    state.won = false;
    reveal(0, 0);
    say(`Level ${level}: find ${state.spec.keys} ember keys, then the gate.`);
  }

  function resetRun() {
    state.score = 0; state.runTime = 0; state.runSteps = 0;
    startLevel(1);
  }

  function blocked(x, y) {
    // Circle vs the walls of the cells it overlaps.
    const r = PLAYER.radius;
    const minX = Math.floor(x - r); const maxX = Math.floor(x + r);
    const minY = Math.floor(y - r); const maxY = Math.floor(y + r);
    for (let cy = minY; cy <= maxY; cy += 1) {
      for (let cx = minX; cx <= maxX; cx += 1) {
        const cell = state.maze.at(cx, cy);
        if (!cell) return true;
        const nearX = Math.max(cx, Math.min(x, cx + 1));
        const nearY = Math.max(cy, Math.min(y, cy + 1));
        if (Math.hypot(x - nearX, y - nearY) >= r) continue;
        // Inside this cell's square: only its walls can block, checked per side below.
        if (cell.walls[0] && y - r < cy && x > cx - r && x < cx + 1 + r) return true;
        if (cell.walls[2] && y + r > cy + 1 && x > cx - r && x < cx + 1 + r) return true;
        if (cell.walls[3] && x - r < cx && y > cy - r && y < cy + 1 + r) return true;
        if (cell.walls[1] && x + r > cx + 1 && y > cy - r && y < cy + 1 + r) return true;
      }
    }
    return false;
  }

  function movePlayer(dt, input) {
    const p = state.player;
    let { dx, dy } = input;
    const length = Math.hypot(dx, dy);
    if (length > 1) { dx /= length; dy /= length; }
    const sprinting = input.sprint && length > 0 && p.stamina > 0;
    if (sprinting) p.stamina = Math.max(0, p.stamina - dt);
    else p.stamina = Math.min(PLAYER.stamina, p.stamina + dt * 0.55);
    const speed = PLAYER.speed * (sprinting ? PLAYER.sprint : 1);
    const nx = p.x + dx * speed * dt;
    if (!blocked(nx, p.y)) p.x = nx;
    const ny = p.y + dy * speed * dt;
    if (!blocked(p.x, ny)) p.y = ny;
    p.vx = dx; p.vy = dy;
    const cx = Math.floor(p.x); const cy = Math.floor(p.y);
    if (cx !== p.cellX || cy !== p.cellY) {
      p.cellX = cx; p.cellY = cy;
      state.steps += 1;
      reveal(cx, cy);
    }
  }

  function dropChalk() {
    if (state.chalkLeft <= 0) { say('No chalk left. The map is your memory now.'); return 0; }
    const { cellX, cellY } = state.player;
    if (state.chalks.some((c) => c.x === cellX && c.y === cellY)) return 0;
    state.chalks.push({ x: cellX, y: cellY });
    state.chalkLeft -= 1;
    state.lastSafe = { x: cellX + 0.5, y: cellY + 0.5 };
    say(`Chalk mark set. ${state.chalkLeft} left — wisps send you back here.`);
    return EVENT_CHALK;
  }

  function useHint() {
    const target = state.keys.find((k) => !k.taken) || state.exit;
    const { parent } = bfs(state.maze, state.player.cellX, state.player.cellY);
    state.hintPath = pathTo(state.maze, parent, target.x, target.y);
    state.hintLeft = TOOLS.hintSeconds;
    state.time += TOOLS.hintCostSeconds;
    say(`Compass pulse: +${TOOLS.hintCostSeconds}s. Follow the gold thread.`);
    return EVENT_HINT;
  }

  function moveWisps(dt) {
    let events = 0;
    for (const wisp of state.wisps) {
      wisp.phase += dt * 3;
      if (!wisp.path.length || wisp.index >= wisp.path.length) {
        const cx = Math.floor(wisp.x); const cy = Math.floor(wisp.y);
        const hunt = Math.hypot(state.player.x - wisp.x, state.player.y - wisp.y) < 6;
        const target = hunt
          ? { x: state.player.cellX, y: state.player.cellY }
          : state.maze.cells[Math.floor(random() * state.maze.cells.length)];
        const { parent } = bfs(state.maze, cx, cy);
        wisp.path = pathTo(state.maze, parent, target.x, target.y);
        wisp.index = 1;
      }
      const node = wisp.path[wisp.index];
      if (node) {
        const tx = node.x + 0.5; const ty = node.y + 0.5;
        const dx = tx - wisp.x; const dy = ty - wisp.y;
        const d = Math.hypot(dx, dy);
        if (d < 0.05) wisp.index += 1;
        else {
          wisp.x += (dx / d) * wisp.speed * dt;
          wisp.y += (dy / d) * wisp.speed * dt;
        }
      }
      if (state.player.invulnerable <= 0 && Math.hypot(state.player.x - wisp.x, state.player.y - wisp.y) < 0.42) {
        state.player.invulnerable = 2.5;
        state.time += TOOLS.wispPenaltySeconds;
        state.player.x = state.lastSafe.x;
        state.player.y = state.lastSafe.y;
        state.player.cellX = Math.floor(state.player.x);
        state.player.cellY = Math.floor(state.player.y);
        reveal(state.player.cellX, state.player.cellY);
        say(`A wisp caught you: +${TOOLS.wispPenaltySeconds}s, back to your chalk.`);
        events |= EVENT_WISP;
      }
    }
    return events;
  }

  function step(dt, input) {
    if (state.won) return 0;
    let events = 0;
    state.time += dt;
    if (state.player.invulnerable > 0) state.player.invulnerable -= dt;
    if (state.messageLeft > 0) state.messageLeft -= dt;
    if (state.hintLeft > 0) state.hintLeft -= dt;
    movePlayer(dt, input);
    if (input.chalk) events |= dropChalk();
    if (input.hint) events |= useHint();
    events |= moveWisps(dt);
    for (const key of state.keys) {
      if (!key.taken && key.x === state.player.cellX && key.y === state.player.cellY) {
        key.taken = true;
        state.keysHeld += 1;
        state.score += 150;
        say(state.keysHeld >= state.spec.keys
          ? 'All ember keys held — the gate is open. Run!'
          : `Ember key ${state.keysHeld}/${state.spec.keys}. The fog thins.`);
        events |= EVENT_KEY;
      }
    }
    if (state.player.cellX === state.exit.x && state.player.cellY === state.exit.y) {
      if (state.keysHeld >= state.spec.keys) {
        state.won = true;
        const parBonus = Math.max(0, Math.round((state.spec.par - state.time) * 4));
        const mapBonus = Math.round((state.exploredCount / state.maze.cells.length) * 200);
        state.levelScore = 500 + parBonus + mapBonus + state.chalkLeft * 15;
        state.score += state.levelScore;
        state.runTime += state.time;
        state.runSteps += state.steps;
        events |= EVENT_WIN;
      } else if (state.messageLeft <= 0) {
        say(`The gate needs ${state.spec.keys - state.keysHeld} more ember key(s).`);
        events |= EVENT_LOCKED;
      }
    }
    return events;
  }

  resetRun();
  return { state, step, startLevel, resetRun, reveal };
}
