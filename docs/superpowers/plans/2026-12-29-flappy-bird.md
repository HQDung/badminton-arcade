# Flappy Bird Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A 3D flappy bird on free lot 7, across the lane from the circus.

**Architecture:** Pure rules and camera in `gameplay/`, one Babylon scene in `rendering/`, a React overlay in `ui/`. App opens it the way it opens the circus, with the city standing still behind it.

**Tech Stack:** TypeScript, Babylon.js, React, Forma 0.4.2, Vitest. Nothing new to install.

**Spec:** `docs/superpowers/specs/2026-12-29-flappy-bird-design.md`

## Global Constraints

- Rules import neither Babylon nor the DOM. Code run every frame in the scene lives in `*.hot.ts` and allocates nothing.
- Bird and ring are Forma models with source, spec, GLB and a smooth copy in `soft/`.
- Words come from `i18n.ts` and `i18n.vi.ts`; icons are drawn; no CSS borders.
- Lot 7 is x -102.6 to -89.1, z 33.2 to 49.8. Other free lots keep their numbers.
- Stop and place id: `flappy-bird`. Storage key: `badminton-arcade.flappy-bird-best`.
- Main size 390 x 844. Commit only when the user asks.

## Review Focus

1. A slow frame: the bird must not pass through a rim, nor miss a point (Task 1).
2. Flying past a ring, then back through it from behind: it counts, and the camera does not jump (Task 1).
3. Leaving the window or tab: the round waits and does not end (Task 3).
4. The click on Play Again must not also flap or steer (Task 3).
5. Broken or missing saved best: read as 0 (Task 3).

---

### Task 1: Flight rules and camera

**Files:** create `src/games/flappy-bird/gameplay/{flight,camera}.ts`; tests beside them.

**Interfaces, produced:**
- `type Ring = { x: number; y: number; z: number; yaw: number }` (y is up)
- `type Flight = { x; y; z; heading; vy; score; time: number; rings: Ring[]; state: 'ready' | 'flying' | 'over'; cause: 'rim' | 'sea' | null; hit: number | null }`
- `createFlight(seed: number): Flight`, `flap(f): void`, `turn(f, radians): void`, `stepFlight(f, seconds): void`
- `type Eye = { x; y; z; azimuth; pitch; pitchSpeed: number }`, `createEye(f): Eye`, `stepEye(eye, f, seconds): void`, `heightAt(f, t: number): number`

**Values:** speed 9 m/s; gravity 18; flap sets `vy` to 6.8; bird radius 0.5; ring radius 2.4, tube 0.17; rings 13 to 17 m apart, heights 3.5 to 9, turning at most 0.5 rad from one to the next; eye 7 m behind. Steps are cut to at most 1/120 s. The first flap starts the round.

- [x] Write failing tests: the same seed gives the same rings; ready holds still until `flap`; through the middle scores 1; on the rim gives `over`, `rim` and `hit`; on the post likewise; `y <= 0.5` gives `sea`; flying wide scores 0 and stays `flying`; back through from behind scores 1; one 0.25 s step gives the same result as thirty small ones; there are always 8 rings ahead.
- [x] Write failing camera tests: `heightAt(f, n)` equals the height of ring n; the eye stays 7 m behind on the ground plane; height changes by less than 0.1 m in the step a ring is crossed; pitch settles on the bird within 2 s without swinging past by more than 10%.
- [x] Implement. Height is a Catmull-Rom spline at `n + d_n / (d_n + d_(n+1))`, where place 0 is the start.
- [x] Run `npx vitest run src/games/flappy-bird`. Expected: all pass.

### Task 2: Models and scene

**Files:** create `rendering/{shapes,models,scene}.ts`, `rendering/scene.hot.ts`, `src/assets/flappy-bird/` (`bird`, `ring`), `scripts/make-flight-forma.mjs`, `scripts/soft/flight.mjs`; modify `scripts/verify-forma-models.mjs`, `src/lookRules.test.ts`, `docs/ASSETS.md`.

**Interfaces, produced:** `mountFlight(canvas, { calm, onSeen }): FlightView`, where `Seen = { state, score, cause }` and `FlightView = { ready: Promise<void>; flap(); steer(pixels: number); again(); pause(); resume(); resize(); dispose() }`.

- [x] Shapes from the screenshots: a round yellow bird with two white eyes at the top front, a red-orange beak, two flat wings that beat and a small tail; a green ring on a straight post, separate groups so that the ring hit can turn red.
- [x] Generate both models, add them to the `animals` and `things` lists. Run `node scripts/verify-forma-models.mjs` and `npx vitest run src/lookRules.test.ts`. Expected: pass.
- [x] Scene: sky `#96d3ec`, sea `#235f82` with faint large grid lines, haze that melts the far sea into the sky, soft shadows on the sea, rings reused from a pool.
- [x] Test with `NullEngine`: the pool follows the rings, only the hit ring is red, `again()` clears it, `dispose()` leaves no scene.

### Task 3: Screen

**Files:** create `ui/FlightOverlay.tsx`, `ui/flight.css`, `save/flightSave.ts`, `index.ts`; tests beside them; modify `src/i18n.ts`, `src/i18n.vi.ts`, `src/cloudSave/schema.ts` (key `flappy-bird-best` in `arcade`).

**Interfaces, produced:** `loadFlight()`, `readBest(raw): number`, `flightStorageKey`, and `FlightOverlay` with props `{ text, reduced, best, onBest(score), onClose, mount? }`.

- [x] Failing tests: `readBest` of null, `''`, `'x'` and `'-3'` is 0; a click flaps; mouse movement steers; blur pauses; Play Again calls `again()` once and `flap()` never; a better score calls `onBest`; `tellPlayed` is said once a round; Escape leaves.
- [x] Build it: score at the top; GAME OVER in pink-red, `Score: n` with a yellow number, the cause in small grey, purple Play Again and dark Exit. Causes: `Crashed into the ring rim!` and `Fell into the sea!`. The best score goes under the cause.
- [x] Desktop hides and holds the mouse while flying and lets it go at Game Over; without that permission, plain mouse movement steers. Touch: press flaps, drag steers. Space flaps, arrow keys and A/D steer.
- [x] Run `npx vitest run src/games/flappy-bird src/i18n.test.ts src/cloudSave`. Expected: pass.

### Task 4: On lot 7 and on the maps

**Files:** create `src/flightLayout.ts` and its test; modify `cityPlan.ts`, `walkmap.ts`, `walkway.ts`, `cityPlaces.ts`, `cityPlaceArt.ts`, `cityGround.ts`, `cityMap.ts`, `actionIcons.tsx`, `App.tsx`, both i18n files, `scripts/map-items/{items,grounds}.ts`, `src/assets/map/flappy-bird.webp`, `AGENTS.md`.

- [x] Failing test: everything solid lies inside lot 7; free lots are 1, 2, 3, 4, 5, 8, 9, 12, 13; the stop can be walked to; `gamePlaces` has `flappy-bird`. Update the two older tests that list free lots.
- [x] A large ring with the bird before it at (-95.85, 42), its paved way north to the lane at z 51. Map mark `[525, 203]`, lane up to 151.
- [x] Pill button at the stop opens the game; closing gives the city back and focus to the pill.
- [x] Run `npx vitest run src/flightLayout.test.ts src/circusLayout.test.ts src/casiloCity.test.ts src/streetTrip.test.ts src/cityPlaces.test.ts src/cityMap.test.ts src/walkmap.test.ts`. Expected: pass.

### Task 5: Whole check

- [x] `npm test`, `npm run build`, `node scripts/verify-forma-models.mjs`, `git diff --check`. Report exact results; compare any failure with `main`.
- [x] In the browser at 390 x 844 and on desktop: walk to lot 7, play, score, hit a rim, fall in the sea, play again, leave. Compare with the five screenshots, and tune speed and gravity by feel.
