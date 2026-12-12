// Breadth-first search over maze cells. One tool serves four masters:
// placing shards far from the start, the click-to-walk waypoint, the moths
// homing in the dark, and the solvability tests.
export const DIRS = [
  { dx: 0, dy: -1, wall: "n", opposite: "s" },
  { dx: 1, dy: 0, wall: "e", opposite: "w" },
  { dx: 0, dy: 1, wall: "s", opposite: "n" },
  { dx: -1, dy: 0, wall: "w", opposite: "e" },
];

export function cellIndex(maze, x, y) {
  return y * maze.cols + x;
}

export function openNeighbours(maze, x, y) {
  const cell = maze.cells[cellIndex(maze, x, y)];
  const out = [];
  for (const d of DIRS) {
    if (cell.walls[d.wall]) continue;
    const nx = x + d.dx;
    const ny = y + d.dy;
    if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) continue;
    out.push({ x: nx, y: ny });
  }
  return out;
}

// Distance (in cells) from a start cell to every reachable cell, -1 if none.
export function bfsDistances(maze, start) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [start];
  dist[cellIndex(maze, start.x, start.y)] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const d = dist[cellIndex(maze, cur.x, cur.y)];
    for (const next of openNeighbours(maze, cur.x, cur.y)) {
      const i = cellIndex(maze, next.x, next.y);
      if (dist[i] !== -1) continue;
      dist[i] = d + 1;
      queue.push(next);
    }
  }
  return dist;
}

// Shortest cell path from start to goal, both ends included, or null.
export function bfsPath(maze, start, goal) {
  if (start.x === goal.x && start.y === goal.y) return [{ ...start }];
  const cameFrom = new Int32Array(maze.cols * maze.rows).fill(-2);
  cameFrom[cellIndex(maze, start.x, start.y)] = -1;
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const next of openNeighbours(maze, cur.x, cur.y)) {
      const i = cellIndex(maze, next.x, next.y);
      if (cameFrom[i] !== -2) continue;
      cameFrom[i] = cellIndex(maze, cur.x, cur.y);
      if (next.x === goal.x && next.y === goal.y) {
        const path = [next];
        let at = i;
        while (cameFrom[at] !== -1) {
          at = cameFrom[at];
          path.push({ x: at % maze.cols, y: Math.floor(at / maze.cols) });
        }
        return path.reverse();
      }
      queue.push(next);
    }
  }
  return null;
}
