// The chalk map: Nara sketches every corridor she walks on a slate. Only
// explored cells are drawn, in white chalk strokes, so the map visibly fills
// in as the run progresses — and a chalk bundle reveals the cells around her.
import { cellIndex } from "./pathfinding.js";

export function drawChalkMap(ctx, state, x, y, width, height, { big = false } = {}) {
  const { maze, explored, trail } = state;
  ctx.save();
  // Slate board with a wooden frame.
  ctx.fillStyle = "#3a2a1c";
  roundRect(ctx, x - 6, y - 6, width + 12, height + 12, 10);
  ctx.fill();
  ctx.fillStyle = "#16302e";
  roundRect(ctx, x, y, width, height, 6);
  ctx.fill();

  const cw = width / maze.cols;
  const ch = height / maze.rows;
  const cellPx = Math.min(cw, ch);
  const ox = x + (width - cellPx * maze.cols) / 2;
  const oy = y + (height - cellPx * maze.rows) / 2;

  // Explored corridors as chalk-washed squares.
  for (let cy = 0; cy < maze.rows; cy++) {
    for (let cx = 0; cx < maze.cols; cx++) {
      if (!explored.has(cellIndex(maze, cx, cy))) continue;
      ctx.fillStyle = "rgba(214, 232, 222, 0.20)";
      ctx.fillRect(ox + cx * cellPx + 0.5, oy + cy * cellPx + 0.5, cellPx - 1, cellPx - 1);
    }
  }
  // Chalk trail dots where Nara has actually walked.
  ctx.fillStyle = "rgba(255, 252, 240, 0.85)";
  for (const i of trail) {
    const cx = i % maze.cols;
    const cy = Math.floor(i / maze.cols);
    ctx.beginPath();
    ctx.arc(ox + (cx + 0.5) * cellPx, oy + (cy + 0.5) * cellPx, Math.max(1.4, cellPx * 0.09), 0, Math.PI * 2);
    ctx.fill();
  }
  // Walls of explored cells, chalk lines.
  ctx.strokeStyle = "rgba(240, 246, 238, 0.9)";
  ctx.lineWidth = big ? 2.4 : 1.6;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (let cy = 0; cy < maze.rows; cy++) {
    for (let cx = 0; cx < maze.cols; cx++) {
      if (!explored.has(cellIndex(maze, cx, cy))) continue;
      const walls = maze.cells[cellIndex(maze, cx, cy)].walls;
      const px = ox + cx * cellPx;
      const py = oy + cy * cellPx;
      if (walls.n) { ctx.moveTo(px, py); ctx.lineTo(px + cellPx, py); }
      if (walls.w) { ctx.moveTo(px, py); ctx.lineTo(px, py + cellPx); }
      if (walls.e) { ctx.moveTo(px + cellPx, py); ctx.lineTo(px + cellPx, py + cellPx); }
      if (walls.s) { ctx.moveTo(px, py + cellPx); ctx.lineTo(px + cellPx, py + cellPx); }
    }
  }
  ctx.stroke();

  // Moon shards still waiting, if their cell has been seen.
  for (const shard of state.shards) {
    if (shard.taken || !explored.has(cellIndex(maze, shard.x, shard.y))) continue;
    drawMoonGlyph(ctx, ox + (shard.x + 0.5) * cellPx, oy + (shard.y + 0.5) * cellPx, Math.max(4, cellPx * 0.34), "#ffe9a8");
  }
  // The exit gate, once seen or once a dawn bell has pinged it.
  const exitSeen = explored.has(cellIndex(maze, maze.exit.x, maze.exit.y)) || state.bellPing > 0 || state.exitRevealed;
  if (exitSeen) {
    const ex = ox + (maze.exit.x + 0.5) * cellPx;
    const ey = oy + (maze.exit.y + 0.5) * cellPx;
    const pulse = 1 + Math.sin(state.clock * 5) * 0.18;
    ctx.fillStyle = state.shardsHeld >= 3 ? "#7dff9a" : "#ffd75e";
    ctx.beginPath();
    ctx.arc(ex, ey, Math.max(4.5, cellPx * 0.36) * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = `bold ${Math.max(9, cellPx * 0.52)}px Georgia, serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (big || cellPx > 13) {
      ctx.fillStyle = "rgba(6, 20, 16, 0.85)";
      const labelY = ey - cellPx * 0.85;
      ctx.fillRect(ex - cellPx * 0.85, labelY - cellPx * 0.32, cellPx * 1.7, cellPx * 0.64);
      ctx.fillStyle = "#b6ffc4";
      ctx.fillText("EXIT", ex, labelY);
    }
  }
  // Nara herself: a red chalk dot with a white ring.
  const px = ox + state.player.x * cellPx;
  const py = oy + state.player.y * cellPx;
  ctx.fillStyle = "#ff5a4e";
  ctx.beginPath();
  ctx.arc(px, py, Math.max(3.5, cellPx * 0.3), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#fff8ea";
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.restore();
}

export function drawMoonGlyph(ctx, x, y, r, colour) {
  ctx.save();
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(x, y, r, Math.PI * 0.35, Math.PI * 1.65);
  ctx.arc(x + r * 0.55, y, r * 0.78, Math.PI * 1.5, Math.PI * 0.5, true);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
