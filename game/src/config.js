// Lantern Deep tuning: field, palette, level growth, tools and hazards in one place.
export const FIELD = { width: 1280, height: 720 };
export const MAZE_BOX = { x: 28, y: 92, width: 872, height: 600 };
export const PANEL = { x: 928, y: 28, width: 324, height: 664 };
export const STEP = 1 / 60;
export const BEST_KEY = 'lantern-deep.best-level';

export const PLAYER = { radius: 0.30, speed: 4.6, sprint: 1.55, stamina: 2.4 };
export const TOOLS = {
  chalkPerLevel: 9,
  hintCostSeconds: 5,
  hintSeconds: 2.6,
  wispPenaltySeconds: 5,
};
export const LEVELS = [
  { cols: 15, rows: 11, keys: 2, wisps: 1, braid: 0.10, par: 75 },
  { cols: 19, rows: 13, keys: 3, wisps: 2, braid: 0.08, par: 110 },
  { cols: 23, rows: 15, keys: 3, wisps: 3, braid: 0.07, par: 150 },
  { cols: 27, rows: 17, keys: 4, wisps: 4, braid: 0.06, par: 195 },
  { cols: 31, rows: 19, keys: 4, wisps: 5, braid: 0.05, par: 245 },
];
export function levelSpec(level) {
  if (level <= LEVELS.length) return LEVELS[level - 1];
  const extra = level - LEVELS.length;
  return { cols: 31 + extra * 2, rows: 19 + extra, keys: 5, wisps: 5 + extra, braid: 0.05, par: 245 + extra * 45 };
}
export const PALETTE = {
  backdrop: '#0b0e17', panel: '#151b2c', panelEdge: '#2b3552',
  floor: '#1d2742', floorSeen: '#27335a', wall: '#46598c', wallTop: '#6f87bd',
  fog: '#0d1120', text: '#f2f4fb', muted: '#9aa7c7',
  lantern: '#ffd166', ember: '#ff9f43', exit: '#3ddc97', wisp: '#b388ff',
  chalk: '#ffffff', danger: '#ff6b6b', trail: '#7fd1ff',
};
export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
