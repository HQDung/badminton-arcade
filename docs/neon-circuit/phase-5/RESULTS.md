# Neon Circuit — Phase 5 QA report

All results below were observed on this build (`npm run build`, served locally
by `vite preview` at `127.0.0.1:4193`). Anything not measured is listed under
"What was not verified" rather than implied.

## Environment

- Desktop Chrome (Apple Silicon macOS) driven through `chrome-devtools-axi`,
  previewed from the worktree `dist/`.
- Primary viewport: emulated `390 x 844` CSS px, DPR 2, mobile + touch.
  This is desktop Chrome with device emulation, **not a physical phone**.
- Other viewports: `320 x 700`, `430 x 932`, desktop `1280 x 800`.
- Low quality: `?quality=3` (forces governor level 3).
- Reduced motion: Chrome `prefers-reduced-motion: reduce` emulation.
- Autopilot harness `?neon=trial[&cup=0|1|2]` keeps the keep-centre steering
  so a whole race can be captured hands-free; it is QA-only and boots the
  Festival Cup race 0 (Dawn Blossom), 1 (Lantern Night) or 2 (Sea Breeze).
- Broken-asset check: a copy of `dist/` with `kart-racers-*.glb` replaced by
  14 bytes of junk, served on `127.0.0.1:4391`.

## Frame time (whole-track neon, Lantern Night, full race)

Measured from the first `.race-hud` frame to the result sheet, per-frame
`requestAnimationFrame` deltas, `390 x 844` DPR 2 emulated.

| Run | n | p50 ms | p95 ms | p99 ms | mean ms | raceSec |
| --- | --- | --- | --- | --- | --- | --- |
| Phase 1 baseline (no neon, 500 x 844) | 5196 | 16.7 | 16.8 | 16.8 | 16.71 | 86.8 |
| Phase 1 trial (stretch only, 500 x 844) | 5205 | 16.7 | 16.7 | 16.8 | 16.67 | 86.7 |
| Phase 5 clean final lap (neon on, no captures during race) | 5265 | 16.7 | 16.8 | 16.8 | 16.78 | 88.3 |
| Phase 5 earlier post-fix lap | 5273 | 16.7 | 16.7 | 16.8 | 16.72 | 88.2 |
| Phase 5 lap while 9 screenshots were taken mid-race | 5207 | 16.7 | 16.8 | 33.3 | 18.17 | 94.6 |
| Broken `kart-racers.glb` fallback (first 12 s only) | 752 | 16.7 | 16.7 | 16.8 | - | - |

Notes:

- The clean final lap ended `1ST / 6`, `1:18.9`, `+30 Xu`. Per-window p95:
  0–15 s 16.7, 15–40 s 16.7, 40–65 s 16.8, 65–90 s 16.8 ms.
- The clean lap still contains one 183 ms frame in 0–15 s (the first-skid /
  shader compile hitch at race start); p99 stays at 16.8 ms and p95 is
  unaffected. The p99/max of the screenshot run (33.3 ms p99, 966 ms worst
  frame) is the capture tool stalling the compositor, not a steady-state cost
  of the neon layers — the same lap without captures is 16.8 ms p95.
- p95 is 16.8 ms before neon (Phase 1 baseline) and 16.8 ms with the whole
  track lit: both sit at the 60 fps vsync ceiling on this desktop. The 33 ms
  governor threshold was not reached in the clean run, so no automatic
  quality step-down fired.
- No physical-phone measurement was taken, so no mobile-device claim is made.

## Checklist against the brief

| Item | Status | Evidence |
| --- | --- | --- |
| Whole-track neon road: graphite hex deck, edge spill, dark base + energy film + neon top bar rails | Verified in screenshots | `lantern-e9-pack.png`, `lantern-e33-helix.png`, `lantern-e50-roll-approach.png`, `lantern-e62-roll.png`, `lantern-e72-underwater.png`, `lantern-e86-finish.png` |
| Cyan edges, turn chevrons, sharp-corner orange thicker bar | Verified in screenshots | `lantern-e33-helix.png`, `low-quality-e20.png` |
| Start/finish gates, zone signs (white-slab bug fixed: emissive is texture-driven now) | Verified in screenshots | `dawn-start.png`, `sea-breeze-start.png`, `lantern-e86-finish.png` |
| Helix pillar, loop rings, dive portal, abyss coral/fish/ruins | Verified in screenshots | `lantern-e33-helix.png`, `lantern-e50-roll-approach.png`, `lantern-e62-roll.png`, `lantern-e72-underwater.png`, `trial-e72` from the final lap run |
| Three variants share materials, differ by gain + sky/fog/ambient | Verified in screenshots | Dawn: `dawn-start.png`, `dawn-e40.png`, `cup-r1-dawn-e22.png`; Lantern: above; Sea Breeze: `sea-breeze-start.png`, `sea-breeze-e18.png`, `sea-breeze-e34.png`, `cup-r3-sea-breeze-e60.png` |
| Sea Breeze stays daytime after 15 s (was reverting to orange sunset) | Fixed and verified | `sea-breeze-e34.png` (0:30, LAP 1/2, pale blue sky), `cup-r3-sea-breeze-e60.png` (LAP 2/2) |
| Festival Cup 3 races, standings, champion | Verified in browser, 3/3 races | `cup-r1-result.png` (1/3, 10 pts), `cup-r2-lantern-e22.png`, `cup-final-result.png` (`Festival Cup Champion (Brisk)`, 3/3, 30 pts, 2:37.8, personal best 1:18.7, 30 Xu prize) |
| Finish, result sheet, prize and coins | Verified | `cup-final-result.png`, clean lap text `1ST / 6 1:18.9 +30 Xu` |
| Race entry sheet from the city map pin (Quick / Cup / Time trial, pace, garage, START RACE) | Verified | `race-entry-sheet.png` |
| Quick Race (1 lap, 6 racers, neon on, HUD `6TH / 6`, item + boost slots) | Verified start and running | `quick-race-e8.png` |
| Time Trial starts solo with timer + item counter (`×3`), neon track drawn | Verified start and running | `time-trial-e16.png` |
| Pause sheet, "Leave the race" mid-race | Verified | `exit-race-before-leave.png`, `exit-pause-sheet.png` |
| Exit returns to plaza with sunset dome, HUD gone. | Verified in screenshots | `plaza-after-exit.png` |
| Boost HUD, item slot, trails visible during race | Verified visually (HUD + trails); boost pulse sequence not isolated in a still | `lantern-e62-roll.png`, `lantern-e86-finish.png` |
| Reduced motion | Verified renders and completes; flash suppression measured only visually | `reduced-motion-e20.png` |
| Low quality (`?quality=3`) keeps neon core readable | Verified in screenshot | `low-quality-e20.png` |
| Broken `kart-racers.glb` falls back to procedural racers | Verified in browser | `broken-model-fallback-e12.png` (race runs, `1ST / 6`, fallback chairs visible) |
| Viewports 320 / 390 / 430 / desktop | Verified in screenshots | `vp-320-e20.png`, `vp-430-e20.png`, `vp-desktop-1280-start.png`, `vp-desktop-1280-e20.png` |

## What was not verified

- **Real phone frame time.** All numbers come from desktop Chrome with mobile
  emulation. No physical iOS/Android device was profiled.
- **Ghost racer on screen.** Time Trial starts and runs solo from the entry
  sheet (`time-trial-e16.png`), but no prior best time existed in this fresh
  browser profile, so no translucent ghost was rendered in a live capture.
  Ghost spawning, thermos pickups and the two-lap cup path are covered by
  `src/raceIntegration.test.ts` (NullEngine, passing).
- **Quick Race / Time Trial full lap to the result sheet.** Both were started
  from the UI and observed running (first 12–16 s, no input, so the chair sat
  at the rail); a human-driven lap to the finish was only done through the
  `?neon=trial&cup=N` autopilot in Festival Cup.
- **Governor automatic step-down under load.** Only the forced low setting
  (`?quality=3`) was checked; no run sustained >33 ms long enough to watch the
  governor step down.
- **Video capture** of trails, boost pulse, drift tiers, perfect ring, release
  wave and collision arc. Stills show trails and HUD states; the animated
  timing of those effects was not recorded.
- **Accessibility audit** (contrast, screen-reader labels) beyond the existing
  i18n tests.

## Automated checks (run after the last edit)

| Command | Result |
| --- | --- |
| `npx vitest run` | exit 0 — 138 test files, 1630 tests passed (87.23 s) |
| `npm run build` (`tsc --noEmit && vite build`) | exit 0 — `✓ built in 468ms`; one non-fatal `[INEFFECTIVE_DYNAMIC_IMPORT] src/fishingSave.ts` warning, same as before this work |
| `git diff --check` | exit 0, no output |
| `node scripts/verify-forma-models.mjs` | exit 0, all Forma models listed |

No debug hooks (`__neonSkyLog`, `__neonSignDebug`) remain in `src/` or `dist/assets/*.js`.
