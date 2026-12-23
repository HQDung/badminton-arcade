# Safari Island Implementation Plan

**Goal:** Build the approved safari draft into the game as an island west of the city, reached by a new bridge.

**Architecture:** Pure rules decide the land, the animals and the cars; one Babylon stage, loaded only when a visitor walks west, draws them; one React overlay holds the ticket desk and the action buttons. The lobby keeps moving the walker and the camera, and hands steering to the safari only while the visitor sits in a car.

**Tech Stack:** TypeScript, Babylon.js, React, Vitest, Forma 3D.

**Spec:** [the approved draft](../specs/2026-12-23-safari-island-prototype.html), at its largest size only (k = 1.45).

## Global Constraints

- Feeding, petting, photographs and play only. No hunting, trapping or harm.
- The name is "Safari Island" / "Đảo Safari". Never use the city's present name on anything new.
- English by default, Vietnamese through `src/i18n.ts`.
- Little or no text on screen outside the ticket desk; buttons are icons with aria-labels.
- Every existing HUD element and control stays.
- The visitor stays the original sharp block figure; scenery and animals have softened edges.
- Animals, cars and goods use Forma models, with the same shapes in code as the fallback.
- Per-frame code lives in `*.hot.ts` and allocates nothing.

## World placement

Draft (x, z) at k = 1.45 becomes world (x − 491, z + 30.2), and heights drop by 2.3 so the bridge deck is at the city's ground level. The bridge runs x −230…−170. The ticket desk stands on its own landing over the water at x −184…−170, so no city lot is taken.

## Tasks

1. **Land** — `src/safariLand.ts`, `src/safariLand.test.ts`: `groundY(x, z)`, `habitatShares(x, z, out)`, `habitatAt(x, z)`, `road`, `nearestRoad(x, z)`, `stepOnLand(from, dx, dz, wheels)`, `landRoute(from, to)`, `plants`, `huts`. Tests: road closed and climbable, every habitat reachable from the bridge on foot, no step into the sea, plants off the road.
2. **Walking** — `src/walkmap.ts`: landing, bridge and island join `regions.open`; `walkSurfaceY`, `constrain` and `route` follow the land; stop `safari`. Tests: route from the club to the desk and on to every habitat, and back.
3. **Kinds and shapes** — `src/safariKinds.ts`, `src/safariParts.ts`: 22 species, 4 cars, 5 goods, their prices and part lists.
4. **Behaviour** — `src/safariSim.ts`, `src/safariSim.hot.ts`: animals, cars, food, decoys, damage and mending. Tests: a predator hunts, claws and gives up; a caught walker is tossed and unharmed; the truck is never scratched; the shock, horn, fish and decoy work; a lap by autopilot never sticks.
5. **Stage** — `src/safariStage.ts`, `src/safariStage.hot.ts`: terrain, water, plants, huts, animals, cars, sky and weather; `src/lobby.ts`: speed, steering, camera, light.
6. **Forma models** — `src/assets/safari/**`, `src/safariModels.ts`, export and verify scripts, `docs/ASSETS.md`.
7. **Screen** — `src/SafariOverlay.tsx`, `src/i18n.ts`, `src/i18n.vi.ts`, `src/App.tsx`, wallet, both maps.
8. **Checks** — full tests, build, whitespace, and the game itself at 390 × 844 and on a desktop size.

## Review Focus

- The visitor buys a ride with too few coins: the pay button stays closed and nothing is taken.
- The visitor leaves the island while driving, or opens a match from the car: they are on foot again and the city looks as before.
- A walker is caught at the water's edge: they land on ground.
- Night: the island darkens with the rest of the game.
- A model file fails to load: the animal, car or item is still there.
