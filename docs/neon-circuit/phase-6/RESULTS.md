# Neon Circuit — follow-up polish (request 093c999d)

All results below were observed on this working tree build (`npm run build`,
served locally by `vite preview` on `127.0.0.1:4194`). Anything not measured is
listed under "What was not verified" rather than implied.

## What changed

- **Wider track.** `streetHalfWidth` in `src/grandPrix.ts` went from 3.0 m to
  **3.4 m** (6.8 m road ribbon). The road ribbon, neon rails, edge strips and
  the tailwind strips all derive their geometry from `streetHalfWidth`, so they
  widened with it. A solid-clearance probe at 3.4 m found 0 solid hits; 3.6 m
  grazed `arenaTiers` (105 hits), so 3.4 m is the widest clean value.
- **Always-on exterior neon.** A city-level `cityNeonOn` flag (from
  `?neon=off` via `neonModeFromQuery`, default on) drives
  `setCityNeon`/`stepCityNeon` through `walkway.ts` into `lobby.ts`. While
  walking outside the arena walls (`open && !lite && !raceActive && z > wallZ`)
  the idle neon layer is shown and stepped each frame; `restoreCityNeon`
  replaces `hideNeonLayer` on both race-end paths. The track now glows from the
  plaza without starting a race.
- **TRON: Legacy entrance gate** (`src/city.ts`, main gate of the Grand Prix
  arena): rebuilt with angular white frames and white arch blades, cyan edge
  lights on pillars, lintel, keystone and blades; a dark glossy forecourt pad
  with cyan outline and lane grid; two portal kiosks flanking the entrance; and
  a glowing light-cycle plinth beside the left post, clear of the walking
  corridor. All TRON parts are batched by material and merged with
  `Mesh.MergeMeshes` into ~6 material meshes (was ~45 draw calls); the glow
  materials feed `raceLights` so bloom catches them.

## Evidence

Captured in desktop Chrome (Apple Silicon macOS) via `chrome-devtools-axi`,
emulated `390 x 844` CSS px, DPR 2, mobile + touch. The screenshots were copied
into this folder:

| File | State |
| --- | --- |
| `tron-gate-exterior.png` | Standing in the plaza looking at the TRON gate: white/cyan portal frame, dark glossy pad with cyan lane grid, plinth, neon track glowing inside the bowl. |
| `arena-walk-through-gate.png` | First walk-in view under the gate: cyan lane grid on the dark pad, track neon and start straight visible through the opening. |
| `race-start-6.8m-road.png` | `?neon=trial` Lantern Night race start, `1ST / 6`, `0:05.1`, richer 6.8 m road with cyan rail and lanterns. |
| `race-e27-lantern.png` | Mid-race, 6.8 m hex deck with cyan edge spill, coins and lanterns. |
| `race-e38-corner.png` | Corner approach with directional arrow and rail glow. |
| `race-e43-arrows.png` | Long straight, yellow boost chevrons and full HUD (`BOOST READY`, item slot, REAR). |

## Automated checks (run after the last edit)

| Command | Result |
| --- | --- |
| `npm test` (`vitest run`) | exit 0 — 138 test files, 1630 tests passed (86.60 s) |
| `npm run build` (`tsc --noEmit && vite build`) | exit 0 — `✓ built in 474ms`; one non-fatal `[INEFFECTIVE_DYNAMIC_IMPORT] src/fishingSave.ts` warning, same as before this work |
| `git diff --check` | exit 0, no output |

`src/invariants.test.ts` was adjusted for the wider street: the steady-hands
clamp case now passes `streetHalfWidth + 0.5` (3.0 was no longer outside the
new guard of `streetHalfWidth - 0.55 = 2.85`).

## What was not verified

- Real-phone frame time after the 3.4 m widening and TRON gate batching (the
  Phase 5 report's 16.8 ms p95 was measured at 3.0 m; no new perf sample was
  taken after the widening).
- Daytime and `?quality=3` captures of the new gate; 360×640 viewport smoke.
- Reduced-motion behaviour of the exterior neon and 3D gate.
