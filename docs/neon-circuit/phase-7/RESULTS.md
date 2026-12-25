# Neon Circuit — concept-match pass (request 47d29ec7)

All results below were observed on this working tree build (`npm run build`,
served locally by `vite dev` on `localhost:5173`). Anything not measured is
listed under "What was not verified" rather than implied.

## What changed

- **Near-black hex deck** (`src/raceNeonTrackLayer.ts`): the neon road material
  is now `#05080F` lit with a `#02050A` self-emission, so the deck reads almost
  black like the concept screenshots instead of slate blue. The rail base paint
  went to `#070C15` and the deck side to `#05080E`.
- **Glowing rails on both sides, seen from outside:** the rail top bar sits at
  `RAIL_TOP_H = 0.414` with the cyan emissive material at gain 1.2 and bloom
  factor 0.75; a new outer rail glow wall (`railGlowBatch`, `RAIL_GLOW_H0 =
  ROAD_H + 0.20` up to `RAIL_TOP_H`, bloom factor 0.9) runs along the outside
  of both rails so the tube reads as a bright cyan line with halo from the
  plaza. A new near-black skirt wall (`skirtBatch`, `UNDER_H1 = ROAD_H - 0.56`
  to `ROAD_H`) hides the grey deck edge and girder underneath from outside
  views. Both batches are merged into the existing layer materials.
- **Dark base ribbon** (`src/city.ts`): the road ribbon slab under the neon
  skin is now `#070c15` (deep edge girders `#08101c`, elevated guard base
  `#0b1727`). The old blocky lane stripe (`#526070`), cream edge lines
  (`#fff4da`), yellow centre dashes (`#ffd478`), corner kerbs and lime guard
  markers (`#d3f65a`) sat at almost the same height as the neon deck and bled
  through it; they are now skipped when the Neon Circuit skin is on
  (`neonTrack` flag threaded `lobby.ts` → `walkway.ts` → `makeCity` →
  `city.ts`). With `?neon=off` (or the `neonTrack` default `false`) the legacy
  markings still build as before.
- **Glow wiring** (`src/walkway.ts`, `src/city.ts`): no change to the glow
  layer itself; the existing `setGlowHook(addGlow, removeGlow)` registration
  and exterior `setCityNeon` / `stepCityNeon` / `restoreCityNeon` flow from
  phase 6 keep the neon skin lit while walking outside the arena walls.

## Evidence

Captured in desktop Chrome (Apple Silicon macOS) via `chrome-devtools-axi`,
emulated `390 x 844` CSS px, DPR 2, mobile + touch, UI hidden for the camera
shots (`__lobbyCam.go`). Before shots are from the pre-change build captured
earlier at the same camera positions.

| File | State |
| --- | --- |
| `before-bowl-east.png` | Before: east side of the bowl, grey/slate deck, faint thin rail lines. |
| `before-bowl-north.png` | Before: north bowl, wide grey rails and apron, deck not black. |
| `exterior-plaza-bowl.png` | After: plaza looking at the bowl. Near-black deck, cyan edge lines and rail glow inside the bowl, yellow boost chevrons, no legacy stripes. |
| `exterior-north-bowl.png` | After: north bowl, dark deck slab with glowing cyan rail outline all round. |
| `exterior-east-straight.png` | After: east straight; near-black hex deck, bright cyan rail tube with halo, outer glow wall and dark skirt visible from outside. |
| `exterior-gate.png` | After: TRON gate from the plaza; dark pad, cyan lane grid, neon track visible behind it. |
| `race-e6-start.png` | After: `?neon=trial` Lantern Night race start; darker deck, cyan rails, yellow chevrons. |
| `race-e24-helix.png` | After: mid-race on the helix, dark navy sky, glowing cyan rails. |
| `race-e40-rail.png` | After: long rail straight, near-black hex deck and bright cyan rail line. |

## Automated checks (run after the last edit)

| Command | Result |
| --- | --- |
| `npm test` (`vitest run`, Node v24.19.0) | exit 0 — 139 test files passed, 1633 tests passed (duration 100.35 s on the final run; an earlier identical pass reported 103.81 s) |
| `npm run build` (`tsc --noEmit && vite build`) | exit 0 — `✓ built in 536ms`; one non-fatal `[INEFFECTIVE_DYNAMIC_IMPORT] src/fishingSave.ts` warning, same as before this work |
| `git diff --check` | exit 0, no output |

`src/racePresentation.test.ts:68` still asserts the lane mesh `#526070` exists
with `neonTrack` defaulting to `false` in the test build path, so that test is
unchanged and passes.

## What was not verified

- Real-phone frame time for the extra rail-glow and skirt strips (the phase 5
  p95 was measured before this pass; no new perf sample was taken).
- Daytime and `?quality=3` captures of the exterior track after the marking
  removal; 360×640 viewport smoke.
- Outside the arena the plaza keeps its sunset sky (the Neon Circuit sky is
  applied during a race); changing the walking sky was not requested and was
  left out of scope.
