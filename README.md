# maze-lantern-game

[![make.fun bounty](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/rerepertiwi-glitch/maze-lantern-game/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/rerepertiwi-glitch/maze-lantern-game/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

**Lantern Keeper — Nara and the Night-Market Maze.** Guide Nara through a shifting night-market maze: gather three moon shards, mind your lantern oil, and follow your chalk map to the glowing exit.

Nara is the last lantern keeper of an underground night market whose stalls rearrange themselves every evening. Five seeded procedural mazes grow larger and meaner: braided loops offer shortcuts that may be traps, shadow moths drift toward your light in the dark, and market puddles slow your steps. Every wrong turn burns lantern oil — when the oil dies, so does the light. Pick up oil flasks to burn brighter, chalk bundles to mark your trail and reveal the chalk map around you, and ring a dawn bell to ping the direction of the exit gate. The gate only opens once all three moon shards are in your satchel.

## Run it

No build step, no dependencies, no network. Serve the folder with any static file server and open the game page, for example:

```sh
python3 -m http.server 8080
# then open the local address it prints, path /game/
```

Or simply open `game/index.html` in a desktop browser. Controls: WASD / arrow keys to walk, click a corridor to set a waypoint and auto-walk there, `P` pause, `R` restart, `M` mute, `H` help. A `?seed=` and `?level=` query parameter reproduce any maze exactly.

Entered on [make.fun](https://make.fun/bounty/best-maze-game-20261212-1200?ref=rerepopo18) for the "Make the best maze game" bounty.
