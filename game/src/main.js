// Lantern Keeper — entry point. Wires input, simulation, rendering and sound
// together, and stages the deterministic ?shot= scenes used for screenshots
// and the ?demo= attract mode that plays itself behind the title.
import { LEVEL_CONFIGS } from "./levels.js";
import { createRun, revealAround, ringDawnBell, setWaypoint, updateRun } from "./game-state.js";
import { bfsPath, cellIndex, openNeighbours } from "./pathfinding.js";
import { drawScene, screenToCell, VIEW } from "./renderer.js";
import { Input } from "./input.js";
import { LanternAudio } from "./audio.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(window.location.search);
const baseSeed = Number.parseInt(params.get("seed") || "20261212", 10) || 20261212;
const shotMode = params.get("shot");
const demoMode = params.get("demo") === "1";

const audio = new LanternAudio();
const ui = { screen: "title", paused: false, showHelp: false, showMap: false, muted: false };
let levelNumber = Math.min(5, Math.max(1, Number.parseInt(params.get("level") || "1", 10) || 1));
let carried = { score: 0, totalTime: 0, totalSteps: 0, bellsHeld: 1 };
let state = freshRun(levelNumber);

function levelSeed(level) {
  return baseSeed + (level - 1) * 7919;
}

function freshRun(level) {
  return createRun(LEVEL_CONFIGS[level - 1], level, levelSeed(level), carried);
}

function startGame() {
  audio.ensureStarted();
  carried = { score: 0, totalTime: 0, totalSteps: 0, bellsHeld: 1 };
  levelNumber = Math.min(5, Math.max(1, Number.parseInt(params.get("level") || "1", 10) || 1));
  state = freshRun(levelNumber);
  ui.screen = "playing";
  ui.paused = false;
}

function advanceAfterOverlay() {
  audio.ensureStarted();
  if (state.phase === "won") {
    carried = { score: state.score, totalTime: state.totalTime, totalSteps: state.totalSteps, bellsHeld: state.bellsHeld };
    levelNumber = Math.min(5, levelNumber + 1);
    state = freshRun(levelNumber);
  } else if (state.phase === "complete") {
    startGame();
    return;
  } else if (state.phase === "lost") {
    carried = { score: carried.score, totalTime: carried.totalTime, totalSteps: carried.totalSteps, bellsHeld: Math.max(1, state.bellsHeld) };
    state = freshRun(levelNumber);
  }
  ui.screen = "playing";
  ui.paused = false;
}

// ---- Screenshot staging: real game states, reached deterministically. ----
function stageExploredPath(target) {
  const path = bfsPath(state.maze, state.maze.start, target) || [];
  for (const cell of path) {
    state.trail.add(cellIndex(state.maze, cell.x, cell.y));
    revealAround(state, cell.x, cell.y, 1);
  }
  return path;
}

function placePlayer(cell) {
  state.player.x = cell.x + 0.5;
  state.player.y = cell.y + 0.5;
  state.lastCell = cellIndex(state.maze, cell.x, cell.y);
  revealAround(state, cell.x, cell.y, 2);
}

function stageShot(name) {
  ui.screen = "playing";
  if (name === "cover") {
    levelNumber = 2;
    state = freshRun(2);
    // Mid-run: two shards held, walking toward the third, exit in sight.
    state.shards[0].taken = true;
    state.shards[1].taken = true;
    state.shardsHeld = 2;
    const goal = state.shards[2];
    const path = bfsPath(state.maze, state.maze.start, goal) || [];
    const stand = path[Math.max(0, path.length - 3)] || goal;
    stageExploredPath(stand);
    placePlayer(stand);
    state.oil = 64;
    state.time = 87;
    state.steps = 142;
    state.clock = 40;
    state.message = "One moon shard left — then the EXIT gate opens.";
    state.messageUntil = 999;
  } else if (name === "tools") {
    levelNumber = 4;
    state = freshRun(4);
    state.shards[0].taken = true;
    state.shardsHeld = 1;
    const path = bfsPath(state.maze, state.maze.start, state.maze.exit) || [];
    const stand = path[Math.floor(path.length * 0.45)] || state.maze.start;
    stageExploredPath(stand);
    placePlayer(stand);
    // Set the stall goods beside her so the tools read in one frame.
    const neighbours = openNeighbours(state.maze, stand.x, stand.y);
    if (neighbours[0]) { state.flasks[0].x = neighbours[0].x; state.flasks[0].y = neighbours[0].y; }
    if (neighbours[1]) { state.chalks[0].x = neighbours[1].x; state.chalks[0].y = neighbours[1].y; }
    if (neighbours[2]) { state.bells[0].x = neighbours[2].x; state.bells[0].y = neighbours[2].y; }
    if (state.moths[0] && neighbours[0]) {
      state.moths[0].x = neighbours[0].x + 0.5;
      state.moths[0].y = neighbours[0].y + 0.2;
    }
    state.oil = 47;
    state.time = 164;
    state.steps = 231;
    state.clock = 80;
    state.bellsHeld = 2;
    ringDawnBell(state);
    state.bellPing = 2.7;
    state.message = "The dawn bell rings — follow the golden ping to EXIT.";
    state.messageUntil = 999;
  } else if (name === "map") {
    levelNumber = 3;
    state = freshRun(3);
    state.shards[0].taken = true;
    state.shards[1].taken = true;
    state.shardsHeld = 2;
    const path = bfsPath(state.maze, state.maze.start, state.maze.exit) || [];
    const stand = path[Math.floor(path.length * 0.7)] || state.maze.start;
    stageExploredPath(stand);
    // A long night of sketching: nearly the whole market is on the slate.
    for (let y = 0; y < state.maze.rows; y++) {
      for (let x = 0; x < state.maze.cols; x++) {
        if ((x * 7 + y * 13) % 11 !== 0) state.explored.add(cellIndex(state.maze, x, y));
      }
    }
    placePlayer(stand);
    state.exitRevealed = true;
    state.oil = 58;
    state.time = 203;
    state.steps = 318;
    state.clock = 120;
    ui.showMap = true;
  } else if (name === "finish") {
    levelNumber = 2;
    state = freshRun(2);
    for (const shard of state.shards) shard.taken = true;
    state.shardsHeld = 3;
    stageExploredPath(state.maze.exit);
    placePlayer(state.maze.exit);
    state.oil = 41;
    state.time = 132;
    state.steps = 204;
    state.clock = 160;
    state.score = 2846;
    state.phase = "won";
  } else if (name === "title") {
    ui.screen = "title";
  }
}

if (shotMode) {
  document.body.classList.add("shot");
  stageShot(shotMode);
}
if (demoMode) ui.screen = "title";

// Attract mode: behind the title, Nara walks the market by herself.
function attractStep(dt) {
  if (!state.waypointPath || state.waypointPath.length === 0) {
    const target = state.shards.find((s) => !s.taken) || state.maze.exit;
    setWaypoint(state, target);
  }
  state.oil = Math.max(state.oil, 70);
  updateRun(state, dt, null);
  if (state.phase !== "playing") {
    carried = { score: 0, totalTime: 0, totalSteps: 0, bellsHeld: 1 };
    state = freshRun(levelNumber);
  }
}

function playEventSounds() {
  for (const event of state.events) {
    if (event === "step") audio.footstep(false);
    else if (event === "splash") audio.footstep(true);
    else if (event === "bump") audio.wallBump();
    else if (event === "shard") audio.pickupShard(state.shardsHeld);
    else if (event === "tool") audio.pickupTool();
    else if (event === "bell") audio.dawnBell();
    else if (event === "mothBite") audio.mothBite();
    else if (event === "locked") audio.gateLocked();
    else if (event === "won") audio.levelWon();
    else if (event === "lost") audio.oilOut();
  }
}

const input = new Input(canvas, {
  onKey(key) {
    audio.ensureStarted();
    if (key === "m") { ui.muted = audio.toggleMute(); return; }
    if (ui.screen === "title") {
      if (key === "enter" || key === " ") startGame();
      return;
    }
    if (key === "h") { ui.showHelp = !ui.showHelp; return; }
    if (key === "tab" || key === "c") { ui.showMap = !ui.showMap; return; }
    if (ui.showHelp || ui.showMap) return;
    if (key === "p" || key === "escape") { ui.paused = !ui.paused; return; }
    if (key === "r") { state = freshRun(levelNumber); ui.paused = false; return; }
    if (state.phase !== "playing") {
      if (key === "enter" || key === " ") advanceAfterOverlay();
      return;
    }
    if (key === " " || key === "b") ringDawnBell(state);
  },
  onPointer(x, y) {
    audio.ensureStarted();
    if (ui.screen === "title") { startGame(); return; }
    if (ui.showHelp) { ui.showHelp = false; return; }
    if (ui.showMap) { ui.showMap = false; return; }
    if (state.phase !== "playing") { advanceAfterOverlay(); return; }
    if (x >= VIEW.x && x < VIEW.x + VIEW.w && y >= VIEW.y && y < VIEW.y + VIEW.h) {
      const cell = screenToCell(state, x, y);
      if (cell.x >= 0 && cell.y >= 0 && cell.x < state.maze.cols && cell.y < state.maze.rows) {
        setWaypoint(state, cell);
      }
    } else if (x >= 896) {
      // Clicking the satchel panel rings the dawn bell.
      ringDawnBell(state);
    }
  },
});

let lastTimestamp = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  if (!shotMode) {
    if (ui.screen === "title") {
      attractStep(dt);
    } else if (!ui.paused && !ui.showHelp && !ui.showMap) {
      updateRun(state, dt, input.walkVector());
      playEventSounds();
    } else {
      state.clock += dt; // keep lanterns flickering behind overlays
    }
  }
  drawScene(ctx, state, ui);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
