# City map items

The small 3D pictures on the city map (`src/assets/map/*.webp`) are drawn from the
models in `items.ts`, each standing on its base from `grounds.ts`, with Babylon.js, all from one camera angle and in one light.

To change one: edit `items.ts` or `grounds.ts`, run `npx vite`, open `/scripts/map-items/index.html`,
click the picture to save it, and put it in `src/assets/map/`.
A new place needs an entry in both files under the same name as its id in `src/cityPlaces.ts`.
Items named `over-…` are for the map on the other side of the old gate (`src/overMap.ts`).
