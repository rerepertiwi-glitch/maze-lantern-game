// All drawing: the night-market stalls, lantern fog, Nara, the HUD and the
// chalk-map panel. Canvas only, every sprite sketched in code — no images.
import { decorRoll } from "./maze-generator.js";
import { cellIndex } from "./pathfinding.js";
import { drawChalkMap, drawMoonGlyph, roundRect } from "./minimap.js";
import { OIL_MAX, SHARDS_PER_LEVEL } from "./levels.js";

export const VIEW = { x: 0, y: 64, w: 896, h: 736 };
export const PANEL = { x: 896, y: 64, w: 384, h: 736 };
export const CELL = 54;

const INK = "#0b1026";
const CREAM = "#fff6e0";
const AMBER = "#ffb347";
const GOLD = "#ffd75e";

function cameraFor(state) {
  const worldW = state.maze.cols * CELL;
  const worldH = state.maze.rows * CELL;
  let camX = state.player.x * CELL - VIEW.w / 2;
  let camY = state.player.y * CELL - VIEW.h / 2;
  camX = worldW <= VIEW.w ? (worldW - VIEW.w) / 2 : Math.max(0, Math.min(worldW - VIEW.w, camX));
  camY = worldH <= VIEW.h ? (worldH - VIEW.h) / 2 : Math.max(0, Math.min(worldH - VIEW.h, camY));
  return { camX, camY };
}

export function screenToCell(state, sx, sy) {
  const { camX, camY } = cameraFor(state);
  return {
    x: Math.floor((sx - VIEW.x + camX) / CELL),
    y: Math.floor((sy - VIEW.y + camY) / CELL),
  };
}

const RUG_COLOURS = ["#7a2e4d", "#20555a", "#6b4a1f", "#3c2e6e", "#27513a"];

function drawFloorAndDecor(ctx, state, camX, camY) {
  const { maze } = state;
  const x0 = Math.max(0, Math.floor(camX / CELL));
  const y0 = Math.max(0, Math.floor(camY / CELL));
  const x1 = Math.min(maze.cols - 1, Math.ceil((camX + VIEW.w) / CELL));
  const y1 = Math.min(maze.rows - 1, Math.ceil((camY + VIEW.h) / CELL));
  for (let cy = y0; cy <= y1; cy++) {
    for (let cx = x0; cx <= x1; cx++) {
      const px = VIEW.x + cx * CELL - camX;
      const py = VIEW.y + cy * CELL - camY;
      ctx.fillStyle = (cx + cy) % 2 === 0 ? "#2c3568" : "#252d5c";
      ctx.fillRect(px, py, CELL, CELL);
      // Woven market rug in some stalls.
      const rug = decorRoll(maze.seed, cx, cy, 1);
      if (rug < 0.30) {
        ctx.fillStyle = RUG_COLOURS[Math.floor(decorRoll(maze.seed, cx, cy, 2) * RUG_COLOURS.length)];
        roundRect(ctx, px + 7, py + 7, CELL - 14, CELL - 14, 5);
        ctx.fill();
        ctx.strokeStyle = "rgba(255, 214, 150, 0.35)";
        ctx.lineWidth = 1.5;
        roundRect(ctx, px + 12, py + 12, CELL - 24, CELL - 24, 4);
        ctx.stroke();
      }
      // Crate or barrel tucked in a corner of quieter cells.
      const crate = decorRoll(maze.seed, cx, cy, 3);
      if (crate < 0.16) {
        const cornerX = decorRoll(maze.seed, cx, cy, 4) < 0.5 ? px + 4 : px + CELL - 20;
        const cornerY = decorRoll(maze.seed, cx, cy, 5) < 0.5 ? py + 4 : py + CELL - 20;
        ctx.fillStyle = "#8a5a2b";
        ctx.fillRect(cornerX, cornerY, 16, 16);
        ctx.strokeStyle = "#5e3c1a";
        ctx.lineWidth = 2;
        ctx.strokeRect(cornerX + 1, cornerY + 1, 14, 14);
        ctx.beginPath();
        ctx.moveTo(cornerX, cornerY);
        ctx.lineTo(cornerX + 16, cornerY + 16);
        ctx.moveTo(cornerX + 16, cornerY);
        ctx.lineTo(cornerX, cornerY + 16);
        ctx.stroke();
      }
      // Puddle of spilled market water.
      if (state.puddleCells.has(cellIndex(maze, cx, cy))) {
        const wobble = Math.sin(state.clock * 2 + cx * 1.3 + cy) * 1.5;
        ctx.fillStyle = "rgba(64, 190, 196, 0.5)";
        ctx.beginPath();
        ctx.ellipse(px + CELL / 2, py + CELL / 2 + 4, CELL * 0.38 + wobble, CELL * 0.26, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(190, 245, 240, 0.55)";
        ctx.beginPath();
        ctx.ellipse(px + CELL * 0.38, py + CELL * 0.44, CELL * 0.14, CELL * 0.06, -0.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawWalls(ctx, state, camX, camY) {
  const { maze } = state;
  const x0 = Math.max(0, Math.floor(camX / CELL) - 1);
  const y0 = Math.max(0, Math.floor(camY / CELL) - 1);
  const x1 = Math.min(maze.cols - 1, Math.ceil((camX + VIEW.w) / CELL));
  const y1 = Math.min(maze.rows - 1, Math.ceil((camY + VIEW.h) / CELL));
  const segments = [];
  for (let cy = y0; cy <= y1; cy++) {
    for (let cx = x0; cx <= x1; cx++) {
      const walls = maze.cells[cellIndex(maze, cx, cy)].walls;
      const px = VIEW.x + cx * CELL - camX;
      const py = VIEW.y + cy * CELL - camY;
      if (walls.n) segments.push([px, py, px + CELL, py, cx, cy, "h"]);
      if (walls.w) segments.push([px, py, px, py + CELL, cx, cy, "v"]);
      if (cy === maze.rows - 1 && walls.s) segments.push([px, py + CELL, px + CELL, py + CELL, cx, cy, "h"]);
      if (cx === maze.cols - 1 && walls.e) segments.push([px + CELL, py, px + CELL, py + CELL, cx, cy, "v"]);
    }
  }
  // Stall fronts: deep teal brick with a warm top edge, thick enough to read
  // as "wall" at a glance and in a shrunken screenshot.
  ctx.lineCap = "round";
  for (const [ax, ay, bx, by] of segments) {
    ctx.strokeStyle = "#0e3a3f";
    ctx.lineWidth = 15;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    ctx.strokeStyle = "#1e7d89";
    ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    ctx.strokeStyle = "rgba(255, 190, 110, 0.5)";
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(ax, ay - 3); ctx.lineTo(bx, by - 3); ctx.stroke();
  }
  // Striped awnings over some horizontal stall fronts.
  for (const [ax, ay, bx, , cx, cy, kind] of segments) {
    if (kind !== "h" || decorRoll(maze.seed, cx, cy, 6) >= 0.34) continue;
    const stripes = 6;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? "#c94f4f" : "#f2e3c2";
      const sx = ax + (i * CELL) / stripes;
      ctx.beginPath();
      ctx.moveTo(sx, ay - 8);
      ctx.lineTo(sx + CELL / stripes, ay - 8);
      ctx.lineTo(sx + CELL / stripes - 3, ay + 3);
      ctx.lineTo(sx + 3, ay + 3);
      ctx.closePath();
      ctx.fill();
    }
  }
  // Hanging paper lanterns at some wall corners.
  for (let cy = y0; cy <= y1; cy++) {
    for (let cx = x0; cx <= x1; cx++) {
      if (decorRoll(maze.seed, cx, cy, 7) >= 0.20) continue;
      const px = VIEW.x + cx * CELL - camX;
      const py = VIEW.y + cy * CELL - camY;
      const sway = Math.sin(state.clock * 1.6 + cx * 2.1 + cy * 1.3) * 2;
      const glow = ctx.createRadialGradient(px + sway, py + 8, 1, px + sway, py + 8, 26);
      glow.addColorStop(0, "rgba(255, 190, 90, 0.55)");
      glow.addColorStop(1, "rgba(255, 190, 90, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(px + sway, py + 8, 26, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = decorRoll(maze.seed, cx, cy, 8) < 0.5 ? "#ff9d5c" : "#ffd75e";
      ctx.beginPath();
      ctx.ellipse(px + sway, py + 8, 5.5, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawExitGate(ctx, state, camX, camY, afterFog) {
  const { maze } = state;
  const ex = VIEW.x + (maze.exit.x + 0.5) * CELL - camX;
  const ey = VIEW.y + (maze.exit.y + 0.5) * CELL - camY;
  const open = state.shardsHeld >= SHARDS_PER_LEVEL;
  const pulse = 1 + Math.sin(state.clock * 4) * 0.08;
  const glowColour = open ? "125, 255, 154" : "255, 215, 94";
  const glow = ctx.createRadialGradient(ex, ey, 4, ex, ey, 78 * pulse);
  glow.addColorStop(0, `rgba(${glowColour}, ${afterFog ? 0.5 : 0.75})`);
  glow.addColorStop(1, `rgba(${glowColour}, 0)`);
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(ex, ey, 78 * pulse, 0, Math.PI * 2); ctx.fill();
  if (afterFog) return;
  // Gate arch with two posts and a hanging sign.
  ctx.fillStyle = "#4a2f18";
  ctx.fillRect(ex - 24, ey - 22, 8, 44);
  ctx.fillRect(ex + 16, ey - 22, 8, 44);
  ctx.fillStyle = open ? "#1d7a44" : "#8a6a1f";
  roundRect(ctx, ex - 27, ey - 34, 54, 15, 6);
  ctx.fill();
  ctx.fillStyle = open ? "#d8ffe2" : "#3a2a05";
  ctx.font = "bold 13px Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("EXIT", ex, ey - 26);
  // Shard pips on the gate: filled as shards are gathered.
  for (let i = 0; i < SHARDS_PER_LEVEL; i++) {
    const pipX = ex + (i - 1) * 15;
    drawMoonGlyph(ctx, pipX, ey + 12, 6.5, i < state.shardsHeld ? "#ffe9a8" : "rgba(255,233,168,0.28)");
  }
  if (open) {
    ctx.fillStyle = "rgba(190, 255, 205, 0.85)";
    ctx.beginPath();
    ctx.ellipse(ex, ey + 2, 15, 20, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPickups(ctx, state, camX, camY) {
  const toPx = (item) => [
    VIEW.x + (item.x + 0.5) * CELL - camX,
    VIEW.y + (item.y + 0.5) * CELL - camY,
  ];
  for (const shard of state.shards) {
    if (shard.taken) continue;
    const [x, y] = toPx(shard);
    const bob = Math.sin(state.clock * 3 + shard.x) * 3;
    const glow = ctx.createRadialGradient(x, y + bob, 2, x, y + bob, 34);
    glow.addColorStop(0, "rgba(255, 233, 168, 0.8)");
    glow.addColorStop(1, "rgba(255, 233, 168, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y + bob, 34, 0, Math.PI * 2); ctx.fill();
    drawMoonGlyph(ctx, x, y + bob, 13, "#ffe9a8");
    ctx.fillStyle = "#fffbe8";
    ctx.font = "bold 11px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("MOON SHARD", x, y + bob + 26);
  }
  for (const flask of state.flasks) {
    if (flask.taken) continue;
    const [x, y] = toPx(flask);
    const bob = Math.sin(state.clock * 2.4 + flask.y * 2) * 2;
    ctx.fillStyle = "rgba(255, 150, 50, 0.35)";
    ctx.beginPath(); ctx.arc(x, y + bob, 20, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#e07b24";
    roundRect(ctx, x - 7, y - 8 + bob, 14, 20, 5); ctx.fill();
    ctx.fillStyle = "#8a4a12";
    ctx.fillRect(x - 3.5, y - 14 + bob, 7, 7);
    ctx.fillStyle = "#ffe2b0";
    ctx.font = "bold 10px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("OIL", x, y + 24 + bob);
  }
  for (const chalk of state.chalks) {
    if (chalk.taken) continue;
    const [x, y] = toPx(chalk);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.5);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-11, -3, 22, 5);
    ctx.fillStyle = "#d9e6e2";
    ctx.fillRect(-11, 3, 22, 5);
    ctx.restore();
    ctx.fillStyle = "#eef6f2";
    ctx.font = "bold 10px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("CHALK", x, y + 22);
  }
  for (const bell of state.bells) {
    if (bell.taken) continue;
    const [x, y] = toPx(bell);
    const bob = Math.sin(state.clock * 2.8 + bell.x * 3) * 2;
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.moveTo(x - 10, y + 8 + bob);
    ctx.quadraticCurveTo(x - 9, y - 10 + bob, x, y - 12 + bob);
    ctx.quadraticCurveTo(x + 9, y - 10 + bob, x + 10, y + 8 + bob);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#8a6a1f";
    ctx.beginPath(); ctx.arc(x, y + 11 + bob, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffeec2";
    ctx.font = "bold 10px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("BELL", x, y + 26 + bob);
  }
}

function drawTrailAndWaypoint(ctx, state, camX, camY) {
  ctx.fillStyle = "rgba(255, 252, 240, 0.5)";
  for (const i of state.trail) {
    const cx = i % state.maze.cols;
    const cy = Math.floor(i / state.maze.cols);
    const px = VIEW.x + (cx + 0.5) * CELL - camX;
    const py = VIEW.y + (cy + 0.5) * CELL - camY;
    if (px < VIEW.x - 20 || px > VIEW.x + VIEW.w + 20 || py < VIEW.y - 20 || py > VIEW.y + VIEW.h + 20) continue;
    ctx.beginPath(); ctx.arc(px, py + 12, 2.6, 0, Math.PI * 2); ctx.fill();
  }
  if (state.waypointMarker) {
    const px = VIEW.x + (state.waypointMarker.x + 0.5) * CELL - camX;
    const py = VIEW.y + (state.waypointMarker.y + 0.5) * CELL - camY;
    const pulse = 10 + Math.sin(state.clock * 6) * 3;
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(px, py, pulse, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.beginPath(); ctx.arc(px, py, 3.5, 0, Math.PI * 2); ctx.fill();
  }
}

function drawMoths(ctx, state, camX, camY) {
  for (const moth of state.moths) {
    const x = VIEW.x + moth.x * CELL - camX;
    const y = VIEW.y + moth.y * CELL - camY + Math.sin(moth.wingPhase * 0.4) * 3;
    const flap = Math.sin(moth.wingPhase) * 0.7;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "rgba(70, 55, 120, 0.92)";
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.rotate(side * (0.5 + flap * 0.5));
      ctx.beginPath();
      ctx.ellipse(side * 11, -2, 12, 6, side * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = "#2c2148";
    ctx.beginPath(); ctx.ellipse(0, 0, 5, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ff8fb0";
    ctx.beginPath(); ctx.arc(-2.4, -6, 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(2.4, -6, 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

function drawNara(ctx, state, camX, camY) {
  const p = state.player;
  const x = VIEW.x + p.x * CELL - camX;
  const y = VIEW.y + p.y * CELL - camY;
  const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * 3 : Math.sin(state.clock * 2) * 0.8;
  const flicker = state.clock < state.invulnerableUntil && Math.floor(state.clock * 12) % 2 === 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1.18, 1.18);
  ctx.translate(-x, -y);
  if (flicker) ctx.globalAlpha = 0.45;
  // Shadow.
  ctx.fillStyle = "rgba(0, 0, 0, 0.4)";
  ctx.beginPath(); ctx.ellipse(x, y + 17, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
  // Cloak and hood, red so she reads instantly against the teal stalls.
  ctx.fillStyle = "#b3352c";
  ctx.beginPath();
  ctx.moveTo(x, y - 20 - bob);
  ctx.quadraticCurveTo(x + 15, y - 8 - bob, x + 12, y + 16 - bob * 0.4);
  ctx.quadraticCurveTo(x, y + 21, x - 12, y + 16 - bob * 0.4);
  ctx.quadraticCurveTo(x - 15, y - 8 - bob, x, y - 20 - bob);
  ctx.fill();
  ctx.fillStyle = "#8e2721";
  ctx.beginPath();
  ctx.moveTo(x, y - 20 - bob);
  ctx.quadraticCurveTo(x + 10, y - 14 - bob, x + 9, y + 4 - bob);
  ctx.quadraticCurveTo(x, y + 8 - bob, x - 9, y + 4 - bob);
  ctx.quadraticCurveTo(x - 10, y - 14 - bob, x, y - 20 - bob);
  ctx.fill();
  // Face.
  ctx.fillStyle = "#f2c79b";
  ctx.beginPath(); ctx.arc(x, y - 10 - bob, 7.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#33231a";
  ctx.beginPath(); ctx.arc(x + p.facing * 2.6 - 2.4, y - 11 - bob, 1.3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + p.facing * 2.6 + 2.4, y - 11 - bob, 1.3, 0, Math.PI * 2); ctx.fill();
  // Scarf.
  ctx.fillStyle = GOLD;
  ctx.fillRect(x - 7, y - 3.5 - bob, 14, 4.5);
  // Lantern arm, swinging as she walks.
  const swing = p.moving ? Math.sin(p.walkPhase) * 4 : Math.sin(state.clock * 1.8) * 1.6;
  const lx = x + p.facing * 17;
  const ly = y + 6 - bob + swing * 0.4;
  ctx.strokeStyle = "#8e2721";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(x + p.facing * 8, y + 1 - bob); ctx.lineTo(lx, ly - 8); ctx.stroke();
  const flame = 1 + Math.sin(state.clock * 11) * 0.12;
  const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 44 * flame);
  glow.addColorStop(0, "rgba(255, 200, 100, 0.85)");
  glow.addColorStop(1, "rgba(255, 200, 100, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(lx, ly, 44 * flame, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#3a2a18";
  roundRect(ctx, lx - 6, ly - 9, 12, 17, 3); ctx.fill();
  ctx.fillStyle = "#ffcf7a";
  roundRect(ctx, lx - 4, ly - 6, 8, 11, 2); ctx.fill();
  ctx.fillStyle = "#fff3d0";
  ctx.beginPath(); ctx.ellipse(lx, ly, 2.4, 4 * flame, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawFogAndPing(ctx, state, camX, camY) {
  const p = state.player;
  const px = VIEW.x + p.x * CELL - camX;
  const py = VIEW.y + p.y * CELL - camY;
  // Lantern light radius shrinks as the oil runs low.
  const radius = CELL * (3.0 + (state.oil / OIL_MAX) * 2.4);
  const fog = ctx.createRadialGradient(px, py, radius * 0.35, px, py, radius);
  fog.addColorStop(0, "rgba(6, 8, 28, 0)");
  fog.addColorStop(0.72, "rgba(6, 8, 28, 0.30)");
  fog.addColorStop(1, "rgba(6, 8, 28, 0.74)");
  ctx.fillStyle = fog;
  ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  // Warm tint inside the light.
  const warm = ctx.createRadialGradient(px, py, 8, px, py, radius * 0.8);
  warm.addColorStop(0, "rgba(255, 190, 90, 0.20)");
  warm.addColorStop(1, "rgba(255, 190, 90, 0)");
  ctx.fillStyle = warm;
  ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  // The exit glow and nearby shards pierce the fog: always findable.
  drawExitGate(ctx, state, camX, camY, true);
  // The EXIT sign itself shines through the fog so the goal is always findable.
  {
    const ex = VIEW.x + (state.maze.exit.x + 0.5) * CELL - camX;
    const ey = VIEW.y + (state.maze.exit.y + 0.5) * CELL - camY;
    if (ex > VIEW.x - 30 && ex < VIEW.x + VIEW.w + 30 && ey > VIEW.y - 30 && ey < VIEW.y + VIEW.h + 30) {
      ctx.fillStyle = state.shardsHeld >= SHARDS_PER_LEVEL ? "#1d7a44" : "#8a6a1f";
      roundRect(ctx, ex - 27, ey - 34, 54, 15, 6);
      ctx.fill();
      ctx.fillStyle = state.shardsHeld >= SHARDS_PER_LEVEL ? "#d8ffe2" : "#fff3d0";
      ctx.font = "bold 13px Georgia, serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("EXIT", ex, ey - 26);
    }
  }
  for (const shard of state.shards) {
    if (shard.taken) continue;
    const sx = VIEW.x + (shard.x + 0.5) * CELL - camX;
    const sy = VIEW.y + (shard.y + 0.5) * CELL - camY;
    if (sx < VIEW.x - 40 || sx > VIEW.x + VIEW.w + 40 || sy < VIEW.y - 40 || sy > VIEW.y + VIEW.h + 40) continue;
    drawMoonGlyph(ctx, sx, sy, 10, "rgba(255, 233, 168, 0.9)");
  }
  // Dawn-bell ping: expanding rings plus an arrow toward the exit.
  if (state.bellPing > 0) {
    const ex = VIEW.x + (state.maze.exit.x + 0.5) * CELL - camX;
    const ey = VIEW.y + (state.maze.exit.y + 0.5) * CELL - camY;
    const age = 3.2 - state.bellPing;
    for (let i = 0; i < 3; i++) {
      const r = ((age * 190 + i * 90) % 270) + 18;
      ctx.strokeStyle = `rgba(255, 215, 94, ${Math.max(0, 0.75 - r / 380)})`;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.stroke();
    }
    const angle = Math.atan2(ey - py, ex - px);
    const ax = px + Math.cos(angle) * 86;
    const ay = py + Math.sin(angle) * 86;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(angle);
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.moveTo(17, 0); ctx.lineTo(-7, -9); ctx.lineTo(-2, 0); ctx.lineTo(-7, 9);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = GOLD;
    ctx.font = "bold 17px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("EXIT", px, py - 104);
  }
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

function hudStat(ctx, x, label, value, colour = CREAM) {
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = AMBER;
  ctx.font = "bold 13px Georgia, serif";
  ctx.fillText(label, x, 24);
  ctx.fillStyle = colour;
  ctx.font = "bold 30px Georgia, serif";
  ctx.fillText(value, x, 54);
}

function drawHud(ctx, state, ui) {
  ctx.fillStyle = "#121736";
  ctx.fillRect(0, 0, 1280, 64);
  ctx.fillStyle = AMBER;
  ctx.fillRect(0, 62, 1280, 2);
  ctx.textAlign = "left";
  ctx.fillStyle = CREAM;
  ctx.font = "bold 21px Georgia, serif";
  ctx.fillText("LANTERN KEEPER", 18, 30);
  ctx.fillStyle = "#b9c4e8";
  ctx.font = "14px Georgia, serif";
  ctx.fillText(`Level ${state.levelNumber} · ${state.config.name}`, 18, 52);

  hudStat(ctx, 300, "TIME", formatTime(state.time));
  hudStat(ctx, 430, "STEPS", String(state.steps));
  // Shards as moon glyphs plus a count.
  ctx.fillStyle = AMBER;
  ctx.font = "bold 13px Georgia, serif";
  ctx.fillText("SHARDS", 560, 24);
  for (let i = 0; i < SHARDS_PER_LEVEL; i++) {
    drawMoonGlyph(ctx, 578 + i * 30, 42, 11, i < state.shardsHeld ? "#ffe9a8" : "rgba(255,233,168,0.25)");
  }
  ctx.fillStyle = CREAM;
  ctx.font = "bold 30px Georgia, serif";
  ctx.fillText(`${state.shardsHeld}/${SHARDS_PER_LEVEL}`, 668, 54);
  // Oil bar.
  ctx.fillStyle = AMBER;
  ctx.font = "bold 13px Georgia, serif";
  ctx.fillText("OIL", 760, 24);
  ctx.fillStyle = "#2a3054";
  roundRect(ctx, 760, 32, 190, 18, 8); ctx.fill();
  const oilFrac = Math.max(0, state.oil / OIL_MAX);
  const oilGrad = ctx.createLinearGradient(760, 0, 950, 0);
  oilGrad.addColorStop(0, oilFrac < 0.25 ? "#ff5a4e" : "#e07b24");
  oilGrad.addColorStop(1, GOLD);
  ctx.fillStyle = oilGrad;
  if (oilFrac > 0.01) { roundRect(ctx, 762, 34, 186 * oilFrac, 14, 7); ctx.fill(); }
  ctx.fillStyle = CREAM;
  ctx.font = "bold 20px Georgia, serif";
  ctx.fillText(`${Math.ceil(state.oil)}%`, 958, 50);
  hudStat(ctx, 1040, "LEVEL", `${state.levelNumber} / 5`);
  ctx.fillStyle = "#b9c4e8";
  ctx.font = "15px Georgia, serif";
  ctx.textAlign = "right";
  ctx.fillText(ui.muted ? "MUTED [M]" : "SOUND [M]", 1262, 30);
  ctx.fillText("HELP [H]", 1262, 52);
}

function drawPanel(ctx, state) {
  ctx.fillStyle = "#141a3d";
  ctx.fillRect(PANEL.x, PANEL.y, PANEL.w, PANEL.h);
  ctx.fillStyle = "rgba(255, 179, 71, 0.65)";
  ctx.fillRect(PANEL.x, PANEL.y, 2, PANEL.h);
  const x = PANEL.x + 24;
  ctx.textAlign = "left";
  ctx.fillStyle = CREAM;
  ctx.font = "bold 26px Georgia, serif";
  ctx.fillText("CHALK MAP", x, PANEL.y + 42);
  ctx.fillStyle = "#b9c4e8";
  ctx.font = "15px Georgia, serif";
  const exploredShare = Math.round((state.explored.size / (state.maze.cols * state.maze.rows)) * 100);
  ctx.fillText(`${exploredShare}% of the market sketched`, x, PANEL.y + 66);
  drawChalkMap(ctx, state, x, PANEL.y + 82, 336, 300);

  let y = PANEL.y + 430;
  ctx.fillStyle = AMBER;
  ctx.font = "bold 16px Georgia, serif";
  ctx.fillText("TONIGHT'S ERRAND", x, y);
  ctx.fillStyle = CREAM;
  ctx.font = "17px Georgia, serif";
  const errand = state.shardsHeld >= SHARDS_PER_LEVEL
    ? "The gate is open — run for the EXIT!"
    : `Gather ${SHARDS_PER_LEVEL - state.shardsHeld} more moon shard(s), then reach EXIT.`;
  wrapText(ctx, errand, x, y + 26, 336, 22);

  y += 104;
  ctx.fillStyle = AMBER;
  ctx.font = "bold 16px Georgia, serif";
  ctx.fillText("IN YOUR SATCHEL", x, y);
  ctx.font = "17px Georgia, serif";
  ctx.fillStyle = CREAM;
  ctx.fillText(`Dawn bells: ${state.bellsHeld}   [SPACE = ping EXIT]`, x, y + 28);
  ctx.fillStyle = "#b9c4e8";
  ctx.font = "15px Georgia, serif";
  ctx.fillText("Oil flask = brighter light · Chalk = map reveal", x, y + 54);
  ctx.fillText("Shadow moths drink oil. Puddles slow you.", x, y + 76);

  ctx.fillStyle = "#8f9cc9";
  ctx.font = "15px Georgia, serif";
  ctx.fillText("WASD / arrows walk · click a corridor to auto-walk", x, 756);
  ctx.fillText("TAB big map · P pause · R restart · H help", x, 780);
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(" ");
  let line = "";
  let cy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, cy);
  return cy;
}

function drawMessage(ctx, state) {
  if (!state.message || state.clock > state.messageUntil) return;
  ctx.save();
  ctx.font = "bold 21px Georgia, serif";
  const w = ctx.measureText(state.message).width + 44;
  const x = VIEW.x + (VIEW.w - w) / 2;
  const y = VIEW.y + VIEW.h - 64;
  ctx.fillStyle = "rgba(10, 13, 36, 0.88)";
  roundRect(ctx, x, y, w, 42, 12); ctx.fill();
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, 42, 12); ctx.stroke();
  ctx.fillStyle = CREAM;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(state.message, VIEW.x + VIEW.w / 2, y + 22);
  ctx.restore();
}

function overlayPanel(ctx, title, lines, footer) {
  ctx.fillStyle = "rgba(6, 8, 28, 0.72)";
  ctx.fillRect(0, 0, 1280, 800);
  const w = 640;
  const h = 150 + lines.length * 34;
  const x = (1280 - w) / 2;
  const y = (800 - h) / 2;
  ctx.fillStyle = "#171d45";
  roundRect(ctx, x, y, w, h, 18); ctx.fill();
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 18); ctx.stroke();
  ctx.textAlign = "center";
  ctx.fillStyle = GOLD;
  ctx.font = "bold 40px Georgia, serif";
  ctx.fillText(title, 640, y + 62);
  ctx.fillStyle = CREAM;
  ctx.font = "21px Georgia, serif";
  lines.forEach((line, i) => ctx.fillText(line, 640, y + 112 + i * 34));
  if (footer) {
    ctx.fillStyle = AMBER;
    ctx.font = "bold 20px Georgia, serif";
    ctx.fillText(footer, 640, y + h - 30);
  }
}

function drawOverlays(ctx, state, ui) {
  if (ui.screen === "title") {
    ctx.fillStyle = "rgba(6, 8, 28, 0.55)";
    ctx.fillRect(0, 0, 1280, 800);
    ctx.textAlign = "center";
    ctx.fillStyle = GOLD;
    ctx.font = "bold 64px Georgia, serif";
    ctx.fillText("LANTERN KEEPER", 640, 240);
    ctx.fillStyle = CREAM;
    ctx.font = "italic 27px Georgia, serif";
    ctx.fillText("Nara and the Night-Market Maze", 640, 284);
    ctx.font = "21px Georgia, serif";
    const lines = [
      "The stalls rearrange every night. Gather 3 moon shards,",
      "mind your lantern oil, sketch the chalk map, and reach EXIT.",
      "Shadow moths drink your light. Wrong turns burn oil.",
    ];
    lines.forEach((line, i) => ctx.fillText(line, 640, 348 + i * 32));
    ctx.fillStyle = AMBER;
    ctx.font = "bold 25px Georgia, serif";
    ctx.fillText("Press ENTER or click to light the lantern", 640, 500);
    ctx.fillStyle = "#b9c4e8";
    ctx.font = "18px Georgia, serif";
    ctx.fillText("WASD / arrows · click to auto-walk · SPACE dawn bell · TAB map · H help", 640, 544);
    return;
  }
  if (ui.showHelp) {
    overlayPanel(ctx, "HOW TO KEEP THE LIGHT", [
      "WASD / arrow keys — walk the market corridors",
      "Click a corridor — set a waypoint, Nara auto-walks there",
      "Collect 3 MOON SHARDS to unlock the EXIT gate",
      "OIL drains as you walk; wrong turns cost light",
      "OIL flask refills · CHALK reveals your chalk map",
      "SPACE rings a DAWN BELL: golden ping toward EXIT",
      "Shadow moths home in the dark and drink oil on touch",
      "Puddles slow you down · TAB big map · P pause · R restart",
    ], "Press H to return to the market");
    return;
  }
  if (ui.showMap) {
    ctx.fillStyle = "rgba(6, 8, 28, 0.94)";
    ctx.fillRect(0, 0, 1280, 800);
    ctx.textAlign = "center";
    ctx.fillStyle = CREAM;
    ctx.font = "bold 34px Georgia, serif";
    ctx.fillText("CHALK MAP — THE WHOLE MARKET SO FAR", 640, 66);
    drawChalkMap(ctx, state, 290, 100, 700, 590, { big: true });
    ctx.fillStyle = AMBER;
    ctx.font = "bold 20px Georgia, serif";
    ctx.fillText("TAB to fold the map away", 640, 742);
    return;
  }
  if (ui.paused && state.phase === "playing") {
    overlayPanel(ctx, "PAUSED", ["The market holds its breath.", `Time ${formatTime(state.time)} · Steps ${state.steps} · Oil ${Math.ceil(state.oil)}%`], "P to keep walking");
    return;
  }
  if (state.phase === "won") {
    overlayPanel(ctx, `LEVEL ${state.levelNumber} CLEAR!`, [
      `Time ${formatTime(state.time)}   ·   Steps ${state.steps}`,
      `Shards ${state.shardsHeld}/${SHARDS_PER_LEVEL}   ·   Oil left ${Math.ceil(state.oil)}%`,
      `Score so far: ${state.score}`,
      "The stalls shuffle themselves deeper into the dark…",
    ], "ENTER — next night");
  } else if (state.phase === "complete") {
    overlayPanel(ctx, "DAWN BREAKS OVER THE MARKET", [
      "Nara carried every moon shard home.",
      `Total time ${formatTime(state.totalTime)}   ·   Total steps ${state.totalSteps}`,
      `Final score: ${state.score}`,
      "The lantern keeper's light outlasted the maze.",
    ], "ENTER — play again from night one");
  } else if (state.phase === "lost") {
    overlayPanel(ctx, "THE LANTERN WENT OUT", [
      "Darkness folds over the stalls.",
      `You held ${state.shardsHeld} of ${SHARDS_PER_LEVEL} moon shards, ${state.steps} steps in.`,
      "Sketch the map, ring the bell earlier, waste no oil.",
    ], "ENTER — relight and retry this level");
  }
}

export function drawScene(ctx, state, ui) {
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, 1280, 800);
  const { camX, camY } = cameraFor(state);
  ctx.save();
  ctx.beginPath();
  ctx.rect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  ctx.clip();
  ctx.fillStyle = "#191f42";
  ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  drawFloorAndDecor(ctx, state, camX, camY);
  drawTrailAndWaypoint(ctx, state, camX, camY);
  drawWalls(ctx, state, camX, camY);
  drawExitGate(ctx, state, camX, camY, false);
  drawPickups(ctx, state, camX, camY);
  drawMoths(ctx, state, camX, camY);
  drawNara(ctx, state, camX, camY);
  for (const particle of state.particles) {
    const alpha = Math.max(0, particle.life / particle.maxLife);
    ctx.fillStyle = particle.colour;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(VIEW.x + particle.x * CELL - camX, VIEW.y + particle.y * CELL - camY, particle.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  drawFogAndPing(ctx, state, camX, camY);
  ctx.restore();
  drawHud(ctx, state, ui);
  drawPanel(ctx, state);
  drawMessage(ctx, state);
  drawOverlays(ctx, state, ui);
}
