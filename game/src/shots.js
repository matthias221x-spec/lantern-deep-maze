// Screenshot scenes (?shot=play|start|win|deep&seed=N): an autopilot walks the real
// rules along BFS routes — to a key, chalking turns — so each frame is a genuine run.
import { STEP } from './config.js';
import { bfs, pathTo } from './maze.js';
import { SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

function walkTo(world, tx, ty, maxSteps, chalkEvery) {
  const state = world.state;
  const { parent } = bfs(state.maze, state.player.cellX, state.player.cellY);
  const path = pathTo(state.maze, parent, tx, ty);
  let nodeIndex = 1;
  let sinceChalk = 0;
  for (let i = 0; i < maxSteps && nodeIndex < path.length; i += 1) {
    const node = path[nodeIndex];
    const dx = node.x + 0.5 - state.player.x;
    const dy = node.y + 0.5 - state.player.y;
    if (Math.hypot(dx, dy) < 0.08) { nodeIndex += 1; continue; }
    sinceChalk += 1;
    const chalk = chalkEvery > 0 && sinceChalk > chalkEvery && state.chalkLeft > 2;
    if (chalk) sinceChalk = 0;
    const input = Math.abs(dx) > Math.abs(dy) ? { dx: Math.sign(dx), dy: dy * 2 } : { dx: dx * 2, dy: Math.sign(dy) };
    world.step(STEP, { ...input, sprint: true, chalk, hint: false });
    if (state.won) break;
  }
}

export function stageShot(name, world) {
  const state = world.state;
  world.resetRun();
  if (name === 'start') {
    walkTo(world, state.keys[0].x, state.keys[0].y, 60 * 6, 0);
    return { screen: SCREEN_TITLE, best: 3 };
  }
  if (name === 'deep') {
    world.startLevel(3);
    walkTo(world, state.keys[0].x, state.keys[0].y, 60 * 30, 140);
    const next = state.keys.find((k) => !k.taken) || state.exit;
    walkTo(world, next.x, next.y, 60 * 8, 140);
    world.step(STEP, { dx: 0, dy: 0, sprint: false, chalk: false, hint: true });
    return { screen: SCREEN_PLAY, best: 3 };
  }
  // play + win: fetch every key, then head for the gate.
  for (const key of [...state.keys]) {
    if (!key.taken) walkTo(world, key.x, key.y, 60 * 40, 140);
  }
  if (name === 'win') {
    walkTo(world, state.exit.x, state.exit.y, 60 * 40, 0);
    return { screen: SCREEN_WIN, best: 2 };
  }
  walkTo(world, state.exit.x, state.exit.y, 60 * 2, 140);
  world.step(STEP, { dx: 0, dy: 0, sprint: false, chalk: false, hint: true });
  return { screen: SCREEN_PLAY, best: 2 };
}
