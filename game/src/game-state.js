// The run itself: Nara, her oil, the moths, and everything she can pick up.
// Pure simulation with no drawing, so the maze logic can be tested headless.
import { generateMaze } from "./maze-generator.js";
import { bfsPath, cellIndex, openNeighbours } from "./pathfinding.js";
import { FLASK_OIL, MOTH_OIL_BITE, OIL_MAX, SHARDS_PER_LEVEL } from "./levels.js";

export function createRun(config, levelNumber, seed, carried) {
  const maze = generateMaze(config, seed);
  const state = {
    config,
    levelNumber,
    seed,
    maze,
    player: { x: maze.start.x + 0.5, y: maze.start.y + 0.5, vx: 0, vy: 0, facing: 1, walkPhase: 0, moving: false },
    oil: OIL_MAX,
    shardsHeld: 0,
    shards: maze.shards.map((p) => ({ ...p, taken: false })),
    flasks: maze.flasks.map((p) => ({ ...p, taken: false })),
    chalks: maze.chalks.map((p) => ({ ...p, taken: false })),
    bells: maze.bells.map((p) => ({ ...p, taken: false })),
    puddleCells: new Set(maze.puddles.map((p) => cellIndex(maze, p.x, p.y))),
    moths: maze.mothSpawns.map((p, i) => ({
      x: p.x + 0.5, y: p.y + 0.5, target: null, thinkAt: i * 0.3, fleeUntil: 0, wingPhase: i * 1.7,
    })),
    explored: new Set(),
    trail: new Set(),
    time: 0,
    steps: 0,
    clock: 0,
    bellsHeld: carried?.bellsHeld ?? 1,
    bellPing: 0,
    exitRevealed: false,
    waypointPath: null,
    waypointMarker: null,
    message: "",
    messageUntil: 0,
    particles: [],
    invulnerableUntil: 0,
    lastCell: cellIndex(maze, maze.start.x, maze.start.y),
    bumpCooldown: 0,
    footstepAcc: 0,
    phase: "playing", // playing | won | lost | complete
    score: carried?.score ?? 0,
    totalTime: carried?.totalTime ?? 0,
    totalSteps: carried?.totalSteps ?? 0,
    events: [],
  };
  revealAround(state, maze.start.x, maze.start.y, 2);
  state.trail.add(state.lastCell);
  return state;
}

export function revealAround(state, cx, cy, radius) {
  const { maze } = state;
  for (let y = cy - radius; y <= cy + radius; y++) {
    for (let x = cx - radius; x <= cx + radius; x++) {
      if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) continue;
      if (Math.abs(x - cx) + Math.abs(y - cy) <= radius + 1) {
        state.explored.add(cellIndex(maze, x, y));
      }
    }
  }
}

function say(state, text, seconds = 2.6) {
  state.message = text;
  state.messageUntil = state.clock + seconds;
}

function burst(state, x, y, colour, count, speed = 1.6) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const v = (0.4 + Math.random() * 0.6) * speed;
    state.particles.push({
      x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 0.4,
      life: 0.7 + Math.random() * 0.6, maxLife: 1.3, colour, size: 2 + Math.random() * 3,
    });
  }
}

// Move along one axis, clamped by the walls of the cells the body overlaps.
// Returns true when a wall stopped the move (a dead end you can feel).
function moveAxis(state, axis, delta) {
  const p = state.player;
  const r = 0.30;
  if (axis === "x") p.x += delta; else p.y += delta;
  let bumped = false;
  const minCx = Math.floor(p.x - r);
  const maxCx = Math.floor(p.x + r);
  const minCy = Math.floor(p.y - r);
  const maxCy = Math.floor(p.y + r);
  for (let cy = minCy; cy <= maxCy; cy++) {
    for (let cx = minCx; cx <= maxCx; cx++) {
      if (cx < 0 || cy < 0 || cx >= state.maze.cols || cy >= state.maze.rows) continue;
      const walls = state.maze.cells[cellIndex(state.maze, cx, cy)].walls;
      if (axis === "x") {
        if (delta > 0 && walls.e && p.x + r > cx + 1 && p.y > cy && p.y < cy + 1) { p.x = cx + 1 - r; bumped = true; }
        if (delta < 0 && walls.w && p.x - r < cx && p.y > cy && p.y < cy + 1) { p.x = cx + r; bumped = true; }
      } else {
        if (delta > 0 && walls.s && p.y + r > cy + 1 && p.x > cx && p.x < cx + 1) { p.y = cy + 1 - r; bumped = true; }
        if (delta < 0 && walls.n && p.y - r < cy && p.x > cx && p.x < cx + 1) { p.y = cy + r; bumped = true; }
      }
    }
  }
  p.x = Math.max(r, Math.min(state.maze.cols - r, p.x));
  p.y = Math.max(r, Math.min(state.maze.rows - r, p.y));
  return bumped;
}

function updateMoths(state, dt) {
  const p = state.player;
  for (const moth of state.moths) {
    moth.wingPhase += dt * 14;
    const cell = { x: Math.floor(moth.x), y: Math.floor(moth.y) };
    const distToPlayer = Math.hypot(p.x - moth.x, p.y - moth.y);
    const fleeing = state.clock < moth.fleeUntil;
    if (!moth.target || (Math.abs(moth.x - (moth.target.x + 0.5)) < 0.08 && Math.abs(moth.y - (moth.target.y + 0.5)) < 0.08)) {
      if (fleeing) {
        const options = openNeighbours(state.maze, cell.x, cell.y);
        options.sort((a, b) => Math.hypot(b.x - p.x, b.y - p.y) - Math.hypot(a.x - p.x, a.y - p.y));
        moth.target = options[0] || cell;
      } else if (distToPlayer < 3.4) {
        // In the dark near the light, a moth homes in along the corridors.
        const path = bfsPath(state.maze, cell, { x: Math.floor(p.x), y: Math.floor(p.y) });
        moth.target = path && path.length > 1 ? path[1] : cell;
      } else {
        const options = openNeighbours(state.maze, cell.x, cell.y);
        moth.target = options.length ? options[Math.floor(Math.random() * options.length)] : cell;
      }
    }
    const tx = moth.target.x + 0.5;
    const ty = moth.target.y + 0.5;
    const dx = tx - moth.x;
    const dy = ty - moth.y;
    const len = Math.hypot(dx, dy) || 1;
    const speed = fleeing ? 2.6 : 1.55;
    moth.x += (dx / len) * Math.min(len, speed * dt);
    moth.y += (dy / len) * Math.min(len, speed * dt);

    if (!fleeing && distToPlayer < 0.42 && state.clock >= state.invulnerableUntil) {
      state.oil = Math.max(0, state.oil - MOTH_OIL_BITE);
      state.invulnerableUntil = state.clock + 1.6;
      moth.fleeUntil = state.clock + 2.4;
      moth.target = null;
      const push = 0.55;
      const away = Math.atan2(p.y - moth.y, p.x - moth.x);
      moveAxis(state, "x", Math.cos(away) * push);
      moveAxis(state, "y", Math.sin(away) * push);
      burst(state, p.x, p.y, "#c9b8ff", 14, 2.2);
      say(state, "A shadow moth drank your light! Oil lost.");
      state.events.push("mothBite");
    }
  }
}

function checkPickups(state) {
  const p = state.player;
  const near = (item) => !item.taken && Math.hypot(p.x - (item.x + 0.5), p.y - (item.y + 0.5)) < 0.55;
  for (const shard of state.shards) {
    if (!near(shard)) continue;
    shard.taken = true;
    state.shardsHeld++;
    burst(state, shard.x + 0.5, shard.y + 0.5, "#ffe9a8", 22, 2.0);
    say(state, state.shardsHeld >= SHARDS_PER_LEVEL
      ? "All three moon shards! The exit gate is open."
      : `Moon shard ${state.shardsHeld} of ${SHARDS_PER_LEVEL}. The gate still sleeps.`);
    state.events.push("shard");
  }
  for (const flask of state.flasks) {
    if (!near(flask)) continue;
    flask.taken = true;
    state.oil = Math.min(OIL_MAX, state.oil + FLASK_OIL);
    burst(state, flask.x + 0.5, flask.y + 0.5, "#ffb347", 16, 1.6);
    say(state, "Oil flask! Your lantern burns brighter.");
    state.events.push("tool");
  }
  for (const chalk of state.chalks) {
    if (!near(chalk)) continue;
    chalk.taken = true;
    revealAround(state, chalk.x, chalk.y, 4);
    burst(state, chalk.x + 0.5, chalk.y + 0.5, "#ffffff", 16, 1.4);
    say(state, "Chalk bundle! Your map fills in around you.");
    state.events.push("tool");
  }
  for (const bell of state.bells) {
    if (!near(bell)) continue;
    bell.taken = true;
    state.bellsHeld++;
    burst(state, bell.x + 0.5, bell.y + 0.5, "#ffd75e", 16, 1.6);
    say(state, "Dawn bell! Press SPACE to ping the exit.");
    state.events.push("tool");
  }
}

export function ringDawnBell(state) {
  if (state.bellsHeld <= 0 || state.phase !== "playing") {
    if (state.phase === "playing") say(state, "No dawn bells left. Find one in the stalls.");
    return false;
  }
  state.bellsHeld--;
  state.bellPing = 3.2;
  state.exitRevealed = true;
  burst(state, state.player.x, state.player.y, "#ffd75e", 26, 2.6);
  say(state, "The dawn bell rings — follow the golden ping to EXIT.");
  state.events.push("bell");
  return true;
}

export function setWaypoint(state, cell) {
  const start = { x: Math.floor(state.player.x), y: Math.floor(state.player.y) };
  const path = bfsPath(state.maze, start, cell);
  if (!path || path.length < 2) return false;
  state.waypointPath = path.slice(1);
  state.waypointMarker = { ...cell };
  return true;
}

export function levelScore(state) {
  const shardPoints = state.shardsHeld * 500;
  const oilPoints = Math.round(state.oil) * 10;
  const timePenalty = Math.floor(state.time) * 2;
  const stepPenalty = state.steps;
  return Math.max(0, shardPoints + oilPoints + 1000 - timePenalty - stepPenalty);
}

export function updateRun(state, dt, walkVector) {
  state.clock += dt;
  state.events.length = 0;
  for (const particle of state.particles) {
    particle.life -= dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 1.2 * dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
  if (state.bellPing > 0) state.bellPing = Math.max(0, state.bellPing - dt);
  if (state.phase !== "playing") return;

  state.time += dt;
  state.oil -= state.config.oilDrain * dt;

  // Decide this frame's movement: held keys win over a clicked waypoint.
  let move = walkVector;
  if (move) {
    state.waypointPath = null;
    state.waypointMarker = null;
  } else if (state.waypointPath && state.waypointPath.length > 0) {
    const next = state.waypointPath[0];
    const dx = next.x + 0.5 - state.player.x;
    const dy = next.y + 0.5 - state.player.y;
    if (Math.hypot(dx, dy) < 0.09) {
      state.waypointPath.shift();
      if (state.waypointPath.length === 0) state.waypointMarker = null;
    } else {
      const len = Math.hypot(dx, dy);
      move = { x: dx / len, y: dy / len };
    }
  }

  const p = state.player;
  const here = cellIndex(state.maze, Math.floor(p.x), Math.floor(p.y));
  const inPuddle = state.puddleCells.has(here);
  p.moving = Boolean(move);
  if (move) {
    const speed = inPuddle ? 1.85 : 3.35; // cells per second; puddles drag
    const bumpedX = moveAxis(state, "x", move.x * speed * dt);
    const bumpedY = moveAxis(state, "y", move.y * speed * dt);
    if ((bumpedX || bumpedY) && state.clock >= state.bumpCooldown) {
      state.bumpCooldown = state.clock + 0.35;
      state.events.push("bump");
    }
    if (move.x !== 0) p.facing = move.x > 0 ? 1 : -1;
    p.walkPhase += dt * (inPuddle ? 6 : 10);
    state.footstepAcc += dt;
    if (state.footstepAcc > (inPuddle ? 0.42 : 0.3)) {
      state.footstepAcc = 0;
      state.events.push(inPuddle ? "splash" : "step");
      if (inPuddle) burst(state, p.x, p.y + 0.25, "#5fd4c4", 4, 0.7);
    }
  }

  const cellNow = cellIndex(state.maze, Math.floor(p.x), Math.floor(p.y));
  if (cellNow !== state.lastCell) {
    state.lastCell = cellNow;
    state.steps++;
    state.oil -= 0.045; // every corridor walked costs a breath of oil
    state.trail.add(cellNow);
    revealAround(state, Math.floor(p.x), Math.floor(p.y), 2);
  }

  updateMoths(state, dt);
  checkPickups(state);

  const atExit = Math.floor(p.x) === state.maze.exit.x && Math.floor(p.y) === state.maze.exit.y
    && Math.hypot(p.x - (state.maze.exit.x + 0.5), p.y - (state.maze.exit.y + 0.5)) < 0.5;
  if (atExit) {
    if (state.shardsHeld >= SHARDS_PER_LEVEL) {
      state.phase = state.levelNumber >= 5 ? "complete" : "won";
      state.score += levelScore(state);
      state.totalTime += state.time;
      state.totalSteps += state.steps;
      burst(state, p.x, p.y, "#7dff9a", 40, 2.8);
      state.events.push("won");
    } else if (state.clock >= state.bumpCooldown) {
      state.bumpCooldown = state.clock + 1.2;
      say(state, `The gate is locked. It wants ${SHARDS_PER_LEVEL - state.shardsHeld} more moon shard(s).`);
      state.events.push("locked");
    }
  }

  if (state.oil <= 0 && state.phase === "playing") {
    state.oil = 0;
    state.phase = "lost";
    state.events.push("lost");
  }
}
