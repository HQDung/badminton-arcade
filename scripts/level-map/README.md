# Level map

The pictures of the zombie game's level map (`src/assets/door/levels/*.webp`): one long scene with its
eleven maps, the clouds, the three stones and the player. Babylon.js draws them from the game's own shapes.
Every level, path and map edge comes from `src/games/zombie-door/ui/levelPath.ts`, so the
picture and the buttons on it cannot drift apart: move something there, then draw again.

To draw again: run `npx vite`, open `/scripts/level-map/index.html`, click a picture to save it
and put it in `src/assets/door/levels/`.
