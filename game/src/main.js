// Boot + loop: fixed-step simulation, title/play/pause/win screens, best level kept
// between visits. ?seed=N fixes the mazes; ?shot=play|start|win|deep stages a scene.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_CHALK, EVENT_HINT, EVENT_KEY, EVENT_LOCKED, EVENT_WIN, EVENT_WISP, createWorld,
} from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN, createRenderer } from './render.js';
import { stageShot } from './shots.js';
import { sound } from './audio.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try { return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '1', 10) || 1; } catch { return 1; }
}
function saveBest(level) {
  try { window.localStorage.setItem(BEST_KEY, String(level)); } catch { /* private window */ }
}

if (shot) {
  const scene = stageShot(shot, world);
  let painted = 0;
  const paint = () => {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
} else {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) { status.textContent = message; }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) {
      sound.unlock();
      if (screen === SCREEN_TITLE) {
        world.resetRun();
        screen = SCREEN_PLAY;
        announce('Exploring level 1. Find the ember keys.');
      } else if (screen === SCREEN_WIN) {
        world.startLevel(world.state.level + 1);
        best = Math.max(best, world.state.level);
        saveBest(best);
        screen = SCREEN_PLAY;
        announce(`Level ${world.state.level}.`);
      } else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, 0.25);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        const events = world.step(STEP, input.read());
        accumulator -= STEP;
        if (events & EVENT_KEY) { sound.key(); announce(`Key ${world.state.keysHeld} of ${world.state.spec.keys}.`); }
        if (events & EVENT_CHALK) sound.chalk();
        if (events & EVENT_HINT) sound.hint();
        if (events & EVENT_WISP) { sound.wisp(); announce('A wisp caught you. Back to your chalk.'); }
        if (events & EVENT_LOCKED) sound.locked();
        if (events & EVENT_WIN) {
          sound.win();
          screen = SCREEN_WIN;
          announce(`Level ${world.state.level} clear in ${Math.round(world.state.time)} seconds.`);
        }
      }
    } else {
      accumulator = 0;
      input.read();
    }
    renderer.draw(world.state, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) screen = SCREEN_PAUSED;
  });
  announce('Lantern Deep. Press Space or click to descend.');
  requestAnimationFrame(frame);
}
