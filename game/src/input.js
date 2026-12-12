// Keyboard and mouse, translated into plain intentions the game loop reads.
// Held keys drive smooth walking; a click on a corridor becomes a waypoint.
const KEY_TO_DIR = {
  arrowup: { x: 0, y: -1 }, w: { x: 0, y: -1 },
  arrowdown: { x: 0, y: 1 }, s: { x: 0, y: 1 },
  arrowleft: { x: -1, y: 0 }, a: { x: -1, y: 0 },
  arrowright: { x: 1, y: 0 }, d: { x: 1, y: 0 },
};

export class Input {
  constructor(canvas, hooks) {
    this.held = new Set();
    this.hooks = hooks;
    window.addEventListener("keydown", (event) => {
      const key = event.key.toLowerCase();
      if (KEY_TO_DIR[key] || key === " " || key === "tab") event.preventDefault();
      if (KEY_TO_DIR[key]) this.held.add(key);
      if (!event.repeat) hooks.onKey(key);
    });
    window.addEventListener("keyup", (event) => {
      this.held.delete(event.key.toLowerCase());
    });
    canvas.addEventListener("pointerdown", (event) => {
      const rect = canvas.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
      const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
      hooks.onPointer(x, y);
    });
  }

  // Current walk direction from held keys, normalised, or null.
  walkVector() {
    let x = 0;
    let y = 0;
    for (const key of this.held) {
      const d = KEY_TO_DIR[key];
      if (d) { x += d.x; y += d.y; }
    }
    if (x === 0 && y === 0) return null;
    const len = Math.hypot(x, y);
    return { x: x / len, y: y / len };
  }
}
