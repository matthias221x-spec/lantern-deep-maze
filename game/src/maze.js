// Maze generation: recursive-backtracker perfect maze, then braid a few loops so a wrong
// turn can be recovered and wisps can circle. Cells store walls [N,E,S,W].
import { shuffle } from './random.js';

export const DIRS = [
  { dx: 0, dy: -1, wall: 0, opposite: 2 },
  { dx: 1, dy: 0, wall: 1, opposite: 3 },
  { dx: 0, dy: 1, wall: 2, opposite: 0 },
  { dx: -1, dy: 0, wall: 3, opposite: 1 },
];

export function generateMaze(random, cols, rows, braid) {
  const cells = [];
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) cells.push({ x, y, walls: [true, true, true, true], seen: false, explored: false });
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows ? null : cells[y * cols + x]);
  const stack = [at(0, 0)];
  stack[0].seen = true;
  while (stack.length) {
    const cell = stack[stack.length - 1];
    const options = DIRS
      .map((dir) => ({ dir, next: at(cell.x + dir.dx, cell.y + dir.dy) }))
      .filter(({ next }) => next && !next.seen);
    if (!options.length) { stack.pop(); continue; }
    const { dir, next } = options[Math.floor(random() * options.length)];
    cell.walls[dir.wall] = false;
    next.walls[dir.opposite] = false;
    next.seen = true;
    stack.push(next);
  }
  // Braid: knock through a fraction of remaining interior walls to make loops.
  for (const cell of cells) {
    for (const dir of [DIRS[1], DIRS[2]]) {
      const next = at(cell.x + dir.dx, cell.y + dir.dy);
      if (next && cell.walls[dir.wall] && random() < braid) {
        cell.walls[dir.wall] = false;
        next.walls[dir.opposite] = false;
      }
    }
  }
  return { cols, rows, cells, at };
}

/** Breadth-first distances + parents from a cell; the backbone of hints, wisps and placement. */
export function bfs(maze, sx, sy) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const parent = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [sy * maze.cols + sx];
  dist[queue[0]] = 0;
  for (let head = 0; head < queue.length; head += 1) {
    const index = queue[head];
    const cell = maze.cells[index];
    for (const dir of DIRS) {
      if (cell.walls[dir.wall]) continue;
      const next = maze.at(cell.x + dir.dx, cell.y + dir.dy);
      if (!next) continue;
      const ni = next.y * maze.cols + next.x;
      if (dist[ni] !== -1) continue;
      dist[ni] = dist[index] + 1;
      parent[ni] = index;
      queue.push(ni);
    }
  }
  return { dist, parent };
}

export function pathTo(maze, parent, tx, ty) {
  const path = [];
  let index = ty * maze.cols + tx;
  while (index !== -1) {
    path.push(maze.cells[index]);
    index = parent[index];
  }
  return path.reverse();
}

/** Farthest reachable cell from (sx,sy): where the exit gate belongs. */
export function farthestCell(maze, sx, sy) {
  const { dist } = bfs(maze, sx, sy);
  let best = maze.at(sx, sy);
  let bestDist = -1;
  for (const cell of maze.cells) {
    const d = dist[cell.y * maze.cols + cell.x];
    if (d > bestDist) { bestDist = d; best = cell; }
  }
  return { cell: best, distance: bestDist };
}

/** Dead ends (one opening), shuffled: natural hiding places for ember keys. */
export function deadEnds(maze, random) {
  return shuffle(random, maze.cells.filter((cell) => cell.walls.filter(Boolean).length === 3));
}
