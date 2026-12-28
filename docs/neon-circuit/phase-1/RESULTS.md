# Neon Circuit — Phase 1 in-game trial (Lantern Night stretch)

Trial runs only behind the URL flag `?neon=trial` (optional `&bloom=0` to turn
the selective glow off). Without the flag the race is unchanged.

## What the trial draws (stretch `s = 22..136 s` of the lap only)

| Layer | Module | Notes |
| --- | --- | --- |
| Road slab + hex texture + edge bounce spill | `src/raceNeonTrialLayer.ts` | dark hex deck, cyan spill streak along both edges |
| Trim rails | `src/raceNeonTrialLayer.ts` | cyan/orange emissive rails, in the selective glow layer |
| Corner chevrons | `src/raceNeonTrial.ts` + layer | point toward the bend (`dir` +1 = +lat = screen-left) |
| Wheel neon rings | `src/raceNeonTrialLayer.ts` | one Torus per wheel, each racer's own accent colour |
| Two wheel trails | `src/raceTrails.hot.ts` + layer | additive strips, 420 ms life, per racer accent |
| Boost window | `src/raceNeonTrial.ts` | 7 s boost when the racer enters the stretch |

Rocks, autopilot steering cap and corner list live in `src/raceNeonTrial.ts`;
the zero-allocation trail ring buffer lives in `src/raceTrails.hot.ts`
(AST-checked by `src/hot.test.ts`).

## Frame-time observation (desktop Chrome, Apple Silicon, 500x844 CSS px)

Bench: `?neon=trial&bench=<label>` records per-frame deltas for a full lap and
prints `n / p50 / p95 / p99 / max / mean` plus `raceSec`.

| Run | n | p50 ms | p95 ms | p99 ms | mean ms | raceSec |
| --- | --- | --- | --- | --- | --- | --- |
| Baseline (no trial) | 5196 | 16.7 | 16.8 | 16.8 | 16.71 | 86.8 |
| Trial final, bloom on | 5205 | 16.7 | 16.7 | 16.8 | 16.67 | 86.7 |
| Trial final, bloom off (`&bloom=0`) | 5153 | 16.7 | 16.7 | 16.8 | 16.67 | 85.9 |

All three runs sit at the 60 fps vsync ceiling. This is a desktop Chrome
observation only; no phone measurement was taken, so no claim is made about
mobile devices.

## Layer toggles (frozen frame at 8 s)

Toggling each layer off while the race was paused changed the rendered pixels
(`changed` = pixels differing by more than 12 levels):
chevrons 15926, trails 4500, rings 10914, road 139876, trim 68840, spill 40277.

## Screenshots

`baseline-e*.png` — same moments with no flag.
`trial-e*.png` — `?neon=trial`, bloom on.
`trial-nobloom-e10.5.png` — `?neon=trial&bloom=0`.
