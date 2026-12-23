# City map items

The small 3D pictures on the city map (`src/assets/map/*.webp`) are drawn from the
models in `items.ts` with Babylon.js, all from one camera angle and in one light.

To change one: edit `items.ts`, run `npx vite`, open `/scripts/map-items/index.html`,
click the picture to save it, and put it in `src/assets/map/`.
A new place needs an item here with the same name as its id in `src/cityPlaces.ts`.
