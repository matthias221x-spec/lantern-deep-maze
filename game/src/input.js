// Keyboard + mouse: WASD/arrows move, Shift sprints, C or click drops chalk,
// H or right-click pulses the compass, Space confirms, P/Esc pauses.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const KEYS = {
  ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
};

export function createInput(target) {
  const held = new Set();
  let actions = 0;
  let chalkQueued = false;
  let hintQueued = false;

  window.addEventListener('keydown', (event) => {
    if (KEYS[event.code] || event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
      held.add(event.code);
    } else if (event.code === 'Space' || event.code === 'Enter') {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyC') {
      if (!event.repeat) chalkQueued = true;
    } else if (event.code === 'KeyH') {
      if (!event.repeat) hintQueued = true;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());
  target.addEventListener('pointerdown', (event) => {
    if (event.button === 2) hintQueued = true;
    else if (event.button === 0) { actions |= ACTION_CONFIRM; chalkQueued = true; }
  });
  target.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    /** One frame of intent; one-shot flags are consumed by reading. */
    read() {
      let dx = 0; let dy = 0;
      for (const code of held) {
        const dir = KEYS[code];
        if (dir) { dx += dir[0]; dy += dir[1]; }
      }
      const frame = {
        dx, dy,
        sprint: held.has('ShiftLeft') || held.has('ShiftRight'),
        chalk: chalkQueued, hint: hintQueued,
      };
      chalkQueued = false; hintQueued = false;
      return frame;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
