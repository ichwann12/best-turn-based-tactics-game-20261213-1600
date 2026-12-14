# GALECHART — Captains of the Shattered Sky

[![make.fun competition](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/ichwann12/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/ichwann12/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

A turn-based tactics game on floating sky-islands where **the wind is a
weapon**. Five captains — Skyblade, Gale Archer, Stormcaller, Windwarden and
Ropehook Raider — fight the Hollow Fleet across three missions of rope
bridges, storm vents, high spires and void gaps.

- **Wind system:** direction and strength turn every round (compass HUD).
  Ranged shots hit harder downwind and weaker upwind; shoves travel an
  extra tile downwind. Positioning *is* the strategy.
- **The sky kills:** shove or drag enemies into void gaps for a fatal fall.
- **Forecast before you commit:** hit % and damage as big badges, HP bars
  with the incoming damage ghosted red, counter-attack, shove arrow into
  the void, and every modifier named — downwind, spire, cover rock, shield.
- **The gale is visible:** wind streaks stream across the isles in the
  round's direction, the compass shows strength pips, void gaps are deep
  indigo holes, and the boss's 3×3 tempest telegraphs in opaque violet.
- **Terrain that changes the plan:** spires (+range), cover rocks, storm
  vents that shove you, shrine stones, bridge chokepoints.
- **Campaign:** 3 escalating missions, a Tempest Warden boss with a
  telegraphed 3×3 storm, and a pick-1-of-3 boon between missions.
- Enemy AI hunts the wounded, takes spires, and shoves captains off ledges.
- Canvas 2D, keyboard + mouse, WebAudio synth sounds, fully offline.

## Play

Serve `game/` with any static HTTP server and open `index.html`, e.g.
`python3 -m http.server -d game 8080`. Click a captain, move on blue tiles,
click an enemy in the red range ring, confirm the forecast. `H` = help,
`Tab` = next captain, `U` = undo move, `E` = end turn, `M` = mute.

## Layout

- `game/js/board.js` — grid, terrain, wind, pathfinding
- `game/js/units.js` — captain classes, enemies, damage forecast
- `game/js/missions.js` — three maps and campaign boons
- `game/js/ai.js` — Hollow Fleet planning and boss telegraphs
- `game/js/render.js` — sky, isles, unit figures, HUD, screens
- `game/js/game.js` — turn flow, combat resolution, campaign state
- `game/js/input.js` — mouse and keyboard commands
- `game/js/audio.js` — WebAudio synth effects
- `main.ts` — hands in `game/`, `screenshots/` and `dossier.json`
