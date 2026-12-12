// Seeded procedural maze: recursive backtracker for the skeleton, then
// "braiding" knocks down extra walls at dead ends so the market has loops —
// shortcuts that reward a good chalk map and punish a confident wrong turn.
import { DIRS, bfsDistances, cellIndex } from "./pathfinding.js";
import { SHARDS_PER_LEVEL } from "./levels.js";

// Small deterministic PRNG so ?seed= reproduces a maze exactly.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function carvePassages(cols, rows, rng) {
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, seen: false });
    }
  }
  const at = (x, y) => cells[y * cols + x];
  const stack = [at(0, 0)];
  at(0, 0).seen = true;
  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = cur.x + d.dx;
      const ny = cur.y + d.dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !at(nx, ny).seen;
    });
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const d = options[Math.floor(rng() * options.length)];
    const next = at(cur.x + d.dx, cur.y + d.dy);
    cur.walls[d.wall] = false;
    next.walls[d.opposite] = false;
    next.seen = true;
    stack.push(next);
  }
  return cells;
}

// Remove a share of dead-end walls, turning cul-de-sacs into loops.
function braidLoops(cells, cols, rows, rng, braidShare) {
  const at = (x, y) => cells[y * cols + x];
  for (const cell of cells) {
    const closed = DIRS.filter((d) => cell.walls[d.wall]);
    if (closed.length !== 3) continue; // only true dead ends
    if (rng() > braidShare) continue;
    const knockable = closed.filter((d) => {
      const nx = cell.x + d.dx;
      const ny = cell.y + d.dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows;
    });
    if (knockable.length === 0) continue;
    const d = knockable[Math.floor(rng() * knockable.length)];
    cell.walls[d.wall] = false;
    at(cell.x + d.dx, cell.y + d.dy).walls[d.opposite] = false;
  }
}

// Pick cells that are far apart in walking distance, so shards and the exit
// force a real journey instead of clustering near the start.
function pickSpreadCells(maze, start, count, rng, reserved) {
  const dist = bfsDistances(maze, start);
  const candidates = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const i = cellIndex(maze, x, y);
      if (dist[i] < 6 || reserved.has(i)) continue;
      candidates.push({ x, y, dist: dist[i], jitter: rng() });
    }
  }
  candidates.sort((a, b) => b.dist + b.jitter * 6 - (a.dist + a.jitter * 6));
  const picked = [];
  for (const cand of candidates) {
    if (picked.length >= count) break;
    const farEnough = picked.every(
      (p) => Math.abs(p.x - cand.x) + Math.abs(p.y - cand.y) >= Math.floor(maze.cols / 3),
    );
    if (farEnough) picked.push(cand);
  }
  // Relax the spacing if the maze is small and we still need cells.
  for (const cand of candidates) {
    if (picked.length >= count) break;
    if (!picked.includes(cand)) picked.push(cand);
  }
  return picked.map(({ x, y }) => ({ x, y }));
}

function pickRandomCells(maze, count, rng, reserved, minDistFromStart) {
  const dist = bfsDistances(maze, maze.start);
  const pool = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const i = cellIndex(maze, x, y);
      if (reserved.has(i) || dist[i] < minDistFromStart) continue;
      pool.push({ x, y });
    }
  }
  const picked = [];
  while (picked.length < count && pool.length > 0) {
    const i = Math.floor(rng() * pool.length);
    picked.push(pool.splice(i, 1)[0]);
  }
  return picked;
}

export function generateMaze(config, seed) {
  const rng = mulberry32(seed);
  const cells = carvePassages(config.cols, config.rows, rng);
  braidLoops(cells, config.cols, config.rows, rng, config.braid);

  const maze = {
    cols: config.cols,
    rows: config.rows,
    cells,
    start: { x: 0, y: config.rows - 1 },
    exit: null,
    shards: [],
    flasks: [],
    chalks: [],
    bells: [],
    puddles: [],
    mothSpawns: [],
    seed,
  };

  const reserved = new Set([cellIndex(maze, maze.start.x, maze.start.y)]);
  const far = pickSpreadCells(maze, maze.start, SHARDS_PER_LEVEL + 1, rng, reserved);
  maze.exit = far[0];
  maze.shards = far.slice(1, 1 + SHARDS_PER_LEVEL);
  for (const p of far) reserved.add(cellIndex(maze, p.x, p.y));

  maze.flasks = pickRandomCells(maze, config.flasks, rng, reserved, 4);
  maze.chalks = pickRandomCells(maze, config.chalks, rng, reserved, 3);
  maze.bells = pickRandomCells(maze, config.bells, rng, reserved, 5);
  maze.puddles = pickRandomCells(maze, config.puddles, rng, reserved, 3);
  maze.mothSpawns = pickRandomCells(maze, config.moths, rng, reserved, 8);
  for (const group of [maze.flasks, maze.chalks, maze.bells]) {
    for (const p of group) reserved.add(cellIndex(maze, p.x, p.y));
  }
  return maze;
}

// Per-cell decoration dice, stable for a given seed so the market does not
// reshuffle its rugs and crates between frames.
export function decorRoll(seed, x, y, salt) {
  let h = (seed ^ Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263) ^ Math.imul(salt + 1, 2246822519)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
