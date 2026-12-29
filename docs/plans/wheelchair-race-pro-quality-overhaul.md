# Wheelchair Race — Pro-Quality Overhaul (working plan v3)

**Status:** proposal, reviewed by Arcade Orchestrator, waiting for the owner's go-ahead. Nothing here is implemented yet.
**Replaces:** Plan 1 (visual draft) and Plan 2 (look + animation + flow). The first drafts are kept outside the repo as a backup.
**Module:** `src/games/wheelchair-race/` (abbreviated `WR/` below). Shared files: `src/lobby.ts`, `src/hud.css`, `src/style.css`, `src/GtaRadar.tsx`, `src/App.tsx`, `src/audio.ts`, `src/i18n.ts`, `src/i18n.vi.ts`, `src/lookRules.test.ts`, `src/perf.ts`.

### What changed from Plan 2

1. Corrected every path to `src/games/wheelchair-race/...`.
2. Removed the "in-flight multiplayer edits" assumption: `main` is clean at `2330137` and only this plan is untracked.
3. Put measurable **Done when** checks back on every slice.
4. Added references for real wheelchair racing and for natural backgrounds (night sea, trees, skyline), not only kart games.
5. Added a slice for **background nature** (sea, trees, distant land) because one fake tree or one plastic sea breaks the frame.
6. Split the work into two phases. **Phase A** is quality (look, camera, racers, HUD, motion). **Phase B** holds new flow features (restart, teaching prompts, ghost delta). Phase B starts only after the Phase A critique passes.
7. Assigned an owner and an order to each slice so no two bots edit the same file at the same time.
8. The critique uses a fresh reviewer (Arcade QA, or a new subagent that did not see the work) instead of the Codex-only `inspect_website`.

---

## 1. Goal and quality bar

A person who builds racing games for a living should look at a 390×844 frame and a 10-second clip and find nothing that reads as placeholder: no daylight block inside a night frame, no white-clipped glow, no plastic sea, no billboard tree, no crate-shaped racer, no boxed HUD, no pop or flicker between frames.

**Non-goals:** track layout, speed model, AI, items, coin economy, rewards, online rules, new dependencies, new lit shaders, new pixel textures.

## 2. References (study first, save notes)

Save stills or links with one line on what to take from each in `docs/neon-circuit/phase-8/references.md`. Use public footage and stills only; nothing copied into the game.

| Area | References | What to take |
|---|---|---|
| Real racing chair and athlete | Paralympic T53/T54 wheelchair racing (Tokyo 2020, Paris 2024 finals); racing chairs from Top End, Carbonbike, Honda | Kneeling, tucked posture; long front fork with one small front wheel; rear wheels cambered in a V; small push rims; gloves striking the rim in a short punch then recovering high; helmet; chest almost on the knees at speed |
| Kart racer framing and HUD | Mario Kart 8 Deluxe, Sonic Racing: CrossWorlds, Disney Speedstorm | Camera height and look-ahead, racer size on screen, HUD hierarchy, overtake feedback |
| Neon or night track | Redout 2, the project's own `docs/neon-circuit/phase-0/*` concepts | Rail glow that stays coloured, value contrast, distance fog |
| Night sea and coast | Photos of a harbour or bay at night (e.g. Da Nang, Nha Trang, Hong Kong) | Broken reflections of lights in vertical streaks, dark water with a lighter horizon, no flat colour plane |
| Trees at night or dusk | Palm and tropical trees backlit by city light | Dark silhouettes, rim light on edges, clumped leaves, no uniform green, gentle sway |
| Dawn and morning coast | Pre-dawn and early-morning coastal photos | Rose or teal horizon, haze stacking with distance, soft shadows |

## 3. Baseline (what the current captures show)

- **Two worlds in one frame.** `lanternNight` paints a night sky and fog over a daylight-pastel city (`phase-7/race-e6-start.png`); `dawn` and `seaBreeze` reuse the black/cyan asset under bright skies (`phase-5/cup-r1-dawn-e22.png`).
- **Framing.** At 390×844 the race FOV cap (0.975 rad vertical, ≈28° horizontal) shows about 3.3 m of the 6.8 m deck at the racer. Edges, chevrons, rocks and the next bend are cropped; 40–55 % of the frame is empty sky.
- **Track.** Rail glow clips to white in motion; the deck is a flat black print; far rails alias.
- **Racers.** Wheel and energy emissives overpower the rider; silhouettes look alike at a distance; the chair does not read as a racing chair.
- **HUD.** Bordered dark boxes, a boxed "TRACK" radar, green Xu (LOOK.md says gold), one typed `▲` in `WR/ui/RaceHud.tsx`, bordered stat cells on the result sheet. `src/style.css` has 30 `gta-race` rules.
- **Flow.** Flyover cuts straight to chase; finish cuts straight to podium; push-off, carve and draft have no in-the-moment cue.

Slice A1 re-measures all of this; numbers above come from earlier captures and are not re-verified.

## 4. Direction

- **Night is the master.** A city that has gone to night: cool silhouettes, warm lit windows, hazy horizon, black-blue deck, cyan only on rails, gold for boost, chevrons and Xu.
- **Dawn and Sea Breeze are times of day, not recolours.** Same geometry; trim becomes luminous paint (low emissive, no bloom); the deck turns slate.
- **Light guides the eye; the rider is the hero.** The brightest values appear only where the player must read them.
- **Screens follow `docs/LOOK.md` §8:** no frames, drawn icons, gold Xu, one coral action.
- **Motion is physical:** anticipation, follow-through and secondary motion; nothing pops; instant cuts under reduced motion.

## 5. Rules for every slice

- Hot path stays zero-allocation in `*.hot.ts`; Babylon imports stay tree-shaken; no new lit shader, dependency or pixel texture.
- Look-test allowances in `src/lookRules.test.ts` only go down (current: `style.css` 156 borders, `hud.css` 7, `RaceHud.tsx` 1 typed icon).
- New words go into `i18n.ts` and `i18n.vi.ts`; both must fit at 360 px.
- Decals keep ≥ 0.004 m separation.
- Each slice ends with `npm test`, `npm run build`, `git diff --check` and a capture set. Run `node scripts/verify-forma-models.mjs` if any `.forma` or `.json` model changed.
- **Two-round rule:** if an element still looks wrong after two tuning rounds, throw it out and rebuild it. Likely candidates: race mood, sea, trees, HUD block, rail bloom.
- Nothing is committed, pushed or deployed without the owner's say-so.

## 6. Phase A — quality

### A1. Harness and baseline · Arcade Game Engineer
Capture before-frames at 390×844 (DPR 2), 360×640, 844×390 and 1280×800 across `?neon=trial&cup=0|1|2`, `?neon=concept`, quality high and low, and reduced motion. Moments: grid, highway chevrons, helix, loop, dive splash, abyss, rail straight, finish, flyover, podium, results. Save to `docs/neon-circuit/phase-8/baseline/`. Record rAF p50/p95/max at fixed spots in `phase-8/RESULTS.md` (same shape as phase-7), and the moment the governor in `src/perf.ts` first steps down. Write `references.md` (section 2). Then a **rough end-to-end pass** of A2–A6 (one quick change per slice) to prove the pipeline before deep work.
*Done when:* the baseline matrix is complete, timings are recorded, references are saved, and the rough pass builds and runs.

### A2. One world under the race mood · Arcade Game Engineer
In `WR/rendering/neon/raceNeon.ts`, extend `NEON_ATMOSPHERES` with per-variant world values (city dim, sea and land tint, haze, horizon glow, neon gain, bloom). Improve `paintNeonSkyDome`: horizon glow, cloud lanes, stars and a low moon at night; rose horizon for dawn; soft cumulus for morning. In `src/lobby.ts` (`applyNeonAtmosphere` / `setAtmosphere`), add a race-only mood that turns the city into dusk silhouettes with warm windows at night and haze by day, fully restored when the race ends. Free roam stays unchanged. Add the distant skyline ring that the `skyline` flag promises. In `dawn` and `seaBreeze`, drop bloom and lift road albedo. `neonConceptScene.ts` must still compile on the same constants.
*Done when:* no daylight-pastel block appears inside a night frame; the same spot in the three variants reads as night, dawn and morning to someone who is not told which; lobby frames after leaving match the baseline.

### A3. Background nature: sea, trees, distant land · Arcade Design (brief) → Arcade 3D Artist (assets) → Arcade Game Engineer (integration)
Follow the `arcade-design-handoff` skill. Night sea: dark water, a lighter horizon band, vertical broken reflections under bright lights and moon, slow ripple motion (vertex or UV scroll on existing materials, no new lit shader). Trees: clumped silhouettes with a rim light at night, varied size, rotation and tint, gentle sway out of phase; no identical clones side by side. Distant land: two or three haze layers. Dawn and morning versions use the same assets with A2 values.
*Done when:* at 3× zoom on a DPR-2 capture, no tree reads as a flat card or exact clone and the sea shows reflections and motion; two consecutive frames show no shimmer on water edges; rAF p95 at the coast spot stays within 2 ms of the baseline.

### A4. Camera and framing · Arcade Game Engineer (after A2, same file `lobby.ts`)
Add a pure framing helper in `WR/track/grandPrix.ts` (beside `raceFov` / `chaseCamY`) that derives back-distance, height, look-ahead and vertical FOV from aspect; use it in the race branch of `lobby.ts` `frame()`. Keep the vertical FOV cap, roll, boost kick, rear view, podium and reduced motion. Update `grandPrix.test.ts`, which currently pins `raceFov` to `raceFovCap` in portrait.
*Done when:* tests assert at 390×844, 360×640 and 1280×800 that visible deck width at the racer ≥ `2 × streetHalfWidth` + 0.5 m and look-ahead on screen ≥ 1.2 s at top speed; the horizon sits in the top third; the chair is not smaller on screen than in the baseline; autopilot captures across a lap keep both edges, chevrons and the next bend in frame.

### A5. Track surface and bloom · Arcade Game Engineer
In `WR/rendering/neon/raceNeonTrackLayer.ts` and `raceNeon.ts`: only rails cross the bloom threshold; bloom fades with distance; deck depth (subtle hex, darker centre lane, vertical reflection streaks under rails, fog on far strips); distance-widened edge geometry against aliasing. The abyss gets its own cooler deck with depth fog and caustics on rails and seabed.
*Done when:* sampled rail halo pixels in motion keep a visible cyan hue (no blob of R=G=B ≥ 250 wider than the 2 px rail core); edges and chevrons read at 80 m+; consecutive frames on the rail straight show no shimmer.

### A6. Racers · Arcade Design (brief) → Arcade 3D Artist → Arcade Game Engineer
Rebuild the racer around the real chair in section 2: kneeling, tucked rider; cambered rear wheels; long fork with one front wheel; helmet and gloves. In `WR/app/cityRace.ts` (`makeRacer`, `applyRacerAccent`) and `WR/rendering/racers/raceRacerArt.ts`, wheel rings and the rear energy block become accent stripes; the rider is the brightest saturated shape; the number plate reads at 3 m; rivals differ by helmet, jersey and wheel accent; the contact shadow stays visible. In `WR/rendering/fx/raceFx.hot.ts` and `raceTrails.hot.ts`: two crisp wheel trails, boost streaks at screen edges, short drift sparks, single-flash collisions. Change Forma (`scripts/soft/race.mjs` → `soft/`) only if chair geometry must change.
*Done when:* a viewer who is not told can name it a racing wheelchair from a chase frame; six racers stay distinguishable in a moving frame at 390×844; no additive effect clips to white.

### A7. Frameless HUD and result screens · Arcade Developer (parallel with A2–A6; touches only the files listed)
Rewrite the race HUD as a frameless block in `src/hud.css` on its tokens (`--w-navy`, `--w-disc`, `--w-gold`, `--w-coral`) and retire the `.gta-race-*` box rules in `src/style.css`. Top-left: drawn track ribbon and pause disc. Top-right: position, lap, clock, gold Xu. Bottom-right: boost arc, item and rear view as navy discs ≥ 44 px. Pills unframed. The incoming warning comes from `icons.tsx` (remove the typed `▲`). Rework `GtaRaceRadar` in `src/GtaRadar.tsx` into a clean ribbon with player and rival dots and a next-corner arrow, without the word "TRACK". Convert the result sheet body (`src/App.tsx`) and `WR/ui/RaceEntrySheet.tsx` stat cells to unframed rows; dedupe prize and picked-up coins; one main action.
*Done when:* no border box remains on the race HUD or results; every control is ≥ 44 px at 390×844 and 360×640 (checked with the `kiem-thu-hud-responsive` skill); EN and VI fit; the `style.css` border allowance and the `RaceHud.tsx` typed-icon allowance are lowered in `lookRules.test.ts` and pass.

### A8. Animation · Arcade Game Engineer (after A4, same files)
- **Camera:** blend flyover → chase over ~0.7 s at countdown start, and chase → podium over ~0.5 s after the finish. Easing helper in `grandPrix.ts` (unit-tested), timestamps exposed by `cityRace.ts`, applied in the `lobby.ts` race camera; instant under reduced motion.
- **Rider and chair** (`WR/rendering/racers/raceView.hot.ts` and `cityRace.ts` `poseDrive`, zero-alloc): push stroke that matches the reference (short punch, high recovery), head counter-look into corners, torso settle on landing, a short stretch on boost, a wheel blur disc above ~11 m/s, kerb rattle on rumble, rim glow on boost. Existing poses (ready coil, push-off lunge, trick arms, wobble, finish, podium) stay.
- **Rivals and world:** rival ready, coast and celebrate states animate; flags, lanterns and lane flow stay continuous across a lap.
- **HUD motion** (CSS, keyed on existing state, off under `[data-reduced="true"]`): countdown pop, position punch with up or down arrow, boost-arc fill, Xu tick, callout fade, results numbers settle.
*Done when:* a 60 fps clip of flyover → start and finish → podium shows no hard cut; frame-by-frame review of the push cycle shows no pop; reduced motion gives instant cuts and no HUD animation.

### A9. Light race-flow cues (presentation only) · Arcade Game Engineer
Cues that make the existing mechanics readable; no timing or rule changes.
- **Start:** a drawn sweep ring on the "2" closing through the 0.25 s push-off window and a soft tick when it opens (new `RaceSound` cue in `src/audio.ts`). `PUSH_OFF_WINDOW` unchanged.
- **Carve:** a three-pip charge arc near the joystick from existing `carveLevel` / `carveSign`, a tier chime, and a "Release!" pulse at level 3.
- **Draft:** slipstream ribbons from the rival ahead while in the window, a 1.2 s fill cue and one burst on success.
- **Items:** pick-up fly-in to the item slot and a ready glow.
- **Finish:** hide the live HUD during slow-mo and podium, show a short "place · time" stinger, and let rivals coast to a stop.
*Done when:* the fresh reviewer in A10 names what each cue means without explanation.

### A10. Critique, second pass and final render · Arcade QA, then the owners of each slice
1. **Motion checks:** re-capture the matrix; record 10 consecutive frames at boost, helix, dive, coast and finish and review them for flicker and pop. For static checks, two frames with the race paused differ in < 0.5 % of pixels (luma delta > 8). Re-measure rAF at the A1 spots: p95 no worse than baseline + 2 ms, and the governor steps down no earlier than baseline.
2. **Fresh critique:** a reviewer who has not seen the work (Arcade QA, or a new subagent) gets the preview URL, the phase-0 concepts, `references.md` and this plan. Output: severity-ranked defects with its own screenshots at 3× zoom, including background nature and HUD.
3. **Second full pass:** fix every major and medium defect, apply the two-round rule, then re-run step 1.
4. **Final render:** sharp DPR-2 stills of every moment plus one 60 fps clip of a full lap at 390×844, saved under `docs/neon-circuit/phase-8/final/`. Review the final set yourself before reporting.
*Done when:* no major or medium defect remains open and the final set is saved and reviewed.

## 7. Phase B — new flow features (after A10 passes, owner go-ahead)

- **Pause sheet:** a Restart race button (same mode, pace and cup via the existing `skipIntro: true` path) beside Resume and Leave, plus the four controls as drawn icons with i18n labels.
- **First-time teaching:** extend `resolveRaceControlHint` and the `badminton-arcade.raceHint` budget into one-shot prompts (start, steer, carve at the first sharp corner, trick at the first trick zone, the glide speed gate before the kite ramp); one prompt on screen at a time.
- **Tap to skip** from finish to results.
- **Time trial live delta:** a pure helper comparing progress with ghost samples (0.1 s grid) → a `+0.32 s / −0.18 s` pill, hidden without a ghost; tested in `WR/modes/raceModes.test.ts`.
- **Gap to leader** mark on the radar ribbon.

## 8. Ownership and order

No two bots edit the same file at the same time. `src/lobby.ts` belongs to the Game Engineer for all of Phase A; `src/App.tsx` belongs to the Developer during A7 and is free afterwards.

| Slice | Owner | Main files | Runs |
|---|---|---|---|
| A1 Baseline | Game Engineer | `docs/neon-circuit/phase-8/` | first |
| A2 Race mood | Game Engineer | `raceNeon.ts`, `lobby.ts` | after A1 |
| A3 Nature | Design → 3D Artist → Game Engineer | assets, then `lobby.ts` / scene | briefs start with A1; integration after A2 |
| A4 Camera | Game Engineer | `grandPrix.ts`, `lobby.ts` | after A2 |
| A5 Track | Game Engineer | `raceNeonTrackLayer.ts`, `raceNeon.ts` | after A4 |
| A6 Racers | Design → 3D Artist → Game Engineer | `cityRace.ts`, `raceRacerArt.ts`, fx | briefs start with A1; integration after A5 |
| A7 HUD | Developer | `hud.css`, `style.css`, `RaceHud.tsx`, `GtaRadar.tsx`, `App.tsx`, `RaceEntrySheet.tsx`, `lookRules.test.ts`, i18n | parallel with A2–A6 |
| A8 Animation | Game Engineer | `raceView.hot.ts`, `cityRace.ts`, `grandPrix.ts`, `lobby.ts` | after A6 and A7 |
| A9 Cues | Game Engineer | `cityRace.ts`, `RaceHud.tsx`, `audio.ts`, `App.tsx` | after A8 |
| A10 Critique | QA, then owners | read-only, then fixes | after A9 |
| QA per slice | QA | read-only | after each slice |

```mermaid
flowchart LR
  A1[A1 Baseline] --> A2[A2 Race mood] --> A4[A4 Camera] --> A5[A5 Track] --> A6[A6 Racers] --> A8[A8 Animation] --> A9[A9 Cues] --> A10[A10 Critique and final]
  A1 --> D[Design briefs: nature, racer] --> R[3D Artist assets]
  R --> A3[A3 Nature integration]
  A2 --> A3 --> A4
  R --> A6
  A1 --> A7[A7 HUD by Developer] --> A8
  A10 --> B[Phase B, owner go-ahead]
```

## 9. Verification

- `npm test`, `npm run build`, `git diff --check`; `node scripts/verify-forma-models.mjs` if models changed.
- New pure-helper tests: camera framing, camera blend easing (and the ghost delta in Phase B). Existing rules tests (`raceRules.test.ts`, `grandPrix.test.ts` behaviour other than the portrait FOV pin) unchanged.
- `verify-badminton-arcade` skill and the `kiem-thu-game-3d` skill: isolated static build and preview; 390×844 primary plus 360×640, 844×390 and 1280×800; fresh `localStorage`; real touch and keys; pause, resume and leave; `gl.getError() === 0`; zero console errors and failed requests; rAF sample; reduced motion and quality low; lobby restored after exit.
- Play a full Festival Cup (three races) by hand before calling Phase A done.

## 10. Assumptions

- `main` at `2330137` is clean; work happens in the main checkout, no worktree.
- Neon Circuit stays the only skin, with `lanternNight` as the master.
- Race-flow work in Phase A is presentation only: push-off timing, speeds, item odds, rubber-banding, AI, coins and rewards unchanged.
- New sound cues use the existing WebAudio `RaceSound` pipeline; HUD colours use existing `hud.css` tokens.
- Performance is judged against the baseline on the same machine; real-phone timing is not available unless the owner provides a device.

## 11. Final report must include

What changed per slice with before and after frames; final rAF numbers against the baseline; open minor defects; what could not be checked (e.g. iOS Safari, real-phone frame time); anything rebuilt under the two-round rule.
