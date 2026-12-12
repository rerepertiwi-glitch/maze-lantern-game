// The five nights of the underground market. Each night the stalls rearrange
// into a bigger maze, the oil burns faster, and more shadow moths drift
// toward Nara's light. Braiding (loop-making) rises too: more shortcuts,
// more wrong turns that look like shortcuts.
export const LEVEL_CONFIGS = [
  { name: "First Stalls",   cols: 13, rows: 11, braid: 0.10, moths: 1, puddles: 4,  oilDrain: 0.45, flasks: 2, chalks: 1, bells: 1 },
  { name: "Lantern Row",    cols: 16, rows: 13, braid: 0.16, moths: 2, puddles: 6,  oilDrain: 0.52, flasks: 2, chalks: 2, bells: 1 },
  { name: "Spice Alleys",   cols: 19, rows: 15, braid: 0.22, moths: 3, puddles: 9,  oilDrain: 0.60, flasks: 3, chalks: 2, bells: 1 },
  { name: "The Sunken Arcade", cols: 22, rows: 17, braid: 0.28, moths: 4, puddles: 12, oilDrain: 0.68, flasks: 3, chalks: 2, bells: 2 },
  { name: "Dawn Gate Deep", cols: 25, rows: 19, braid: 0.34, moths: 5, puddles: 15, oilDrain: 0.76, flasks: 4, chalks: 3, bells: 2 },
];

export const SHARDS_PER_LEVEL = 3;
export const OIL_MAX = 100;
export const FLASK_OIL = 38;
export const MOTH_OIL_BITE = 9;
