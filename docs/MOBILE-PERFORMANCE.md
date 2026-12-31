# Mobile Performance: Scoring and Optimization Plan

This document records the unified rendering performance review of **Badminton Arcade** (reconciling the Mac dev measurements and the Windows headless Chrome measurements at commit `4475176`, 2026-12-31), along with the phased optimization plan and acceptance criteria.

Read this together with [HOT-PATH.md](HOT-PATH.md) (zero-allocation rules inside `*.hot.ts` and how to measure p95) and [LOOK.md](LOOK.md) (shape, light, and visual-parity rules to preserve while optimizing).

---

## 0. Executive Summary

- **Primary load is 3D geometry & draw calls per frame.** Standing still in Club Plaza sends **432–437 draw calls** and **~802k–967k triangles** per frame; walking takes **~526 draw calls** and **~1.10M triangles**.
- **Materials are already shared.** The city holds **2,901 meshes** (2,860 with a material) sharing **600 distinct materials** (132–162 active per frame)—not 2,860 separate materials. Merging materials alone will not cut draw calls while meshes stay separate; reducing draw calls must come from fewer meshes, fewer drawn segments, and pruning net-negative LOD splits.
- **Active-mesh selection is a major CPU cost.** `_evaluateActiveMeshes()` takes **24–26%** of `scene.render()` CPU time because all 2,901 meshes live in one scene.
- **The quality governor misreads a steady 30 FPS browser.** `makeGovernor()` (`src/perf.ts`) drops a steady 33.3 ms/frame browser (e.g. iPhone Low Power Mode) to quality level 3 in ~15.8 seconds.
- **The governor protects FPS, not thermals.** A device holding 60 FPS at high GPU utilization can still heat up without being stepped down.
- **`afar` LOD copies trade draw calls for triangles.** All 202 far copies reduce triangles by ~25% (1.14M → 857k) while **increasing draw calls by ~38% (277 → 381)** because meshes split into near + far draws.
- **Shadows are cheap in steady-state play** (11 draw calls / 12.4k tris / 2% CPU) because still shadows are cached (`stillShadows.ts`). They are only heavy during initial loading before caching completes.
- **`step()` when idle is modest.** Most ambient systems are already throttled (animals/boats ≤ 20 Hz, dock/cemetery ~30 Hz, NPCs > 48 m skipped, park > 60 m skipped). Moving purely visual updates to drawn frames still saves ~10% standing CPU at 60 Hz (more on 120 Hz ProMotion).
- **Memory is a real iOS WebKit risk.** The full city used **~757 MB JS memory** in desktop Chrome, largely due to duplicate see-through copies (148 meshes) and `afar` copies (202 meshes).
- **Owner decision:** Drop mobile outdoor **standing idle rate from 15 FPS to 10 FPS after 3 seconds of inactivity**.
- **iOS browsers:** On iPhone, Safari and Chrome both use WebKit, so comparing them does not isolate browser engines.

---

## 1. Combined Baseline Measurements

> **Note:** Both source baselines come from desktop computers emulating a phone (`393×852`, DPR `2`, MSAA `samples = 4`). Real iPhone FPS, heat, battery, and memory must still be verified on hardware.

| Metric | Baseline (Desktop Emulation) |
| --- | --- |
| Draw calls / frame | **432–437** standing · **~526** walking · **~277** zombie gate open |
| Triangles / frame | **~802k–967k** standing · **~1.10M** walking · **~1.06M** zombie gate open |
| Render passes (standing) | Main (`381 / 857k`), Sea reflection (`29 / 76k`), Shadows (`11 / 12k`), Glow + blur (`16 / 22k`) |
| Render passes (zombie gate open) | Main (`129 / 510k`), Beyond gate (`102 / 460k`), Sea reflection (`29 / 76k`), Shadows (`11 / 12k`), Glow + blur (`6 / 5k`) |
| Meshes in scene | **2,901** (1,647–1,687 disabled; 268–370 active) |
| Distinct materials | **600** (479 `StandardMaterial`, 118 `PBRMaterial`, 2 `ShaderMaterial`, 1 `MultiMaterial`) |
| Textures / Lights | **68–71** textures · **6** lights (5 enabled) |
| Total scene triangles | **~9.89M** (sum of all mesh indices, including `afar` and `see-through` copies) |
| Far copies (`afar`) | **202** meshes |
| See-through copies | **148** meshes |
| CPU breakdown (`scene.render`) | **24–26%** `_evaluateActiveMeshes()` · **~11–14%** `step()` standing · **2%** shadows |
| JS memory (desktop Chrome) | **~757 MB** |
| Unexplained stall (Mac dev) | **813 ms** max frame gap (cause unconfirmed: shader compile / mesh build / upload / GC) |
| Uncapped states | Indoors, near gate, ship, safari, zombie world, films, badminton court |

### Current Heaviest Meshes (total indices, not per-frame drawn)

| Mesh | Triangles |
| --- | ---: |
| `walkway block_merged` | 1,234,514 |
| `walkway block_merged see-through` | 1,234,514 |
| `walkway block_merged afar` | 711,912 |
| `cemetery island` | 566,408 |
| `cemetery island see-through` | 566,408 |
| `cemetery island afar` | 256,547 |
| `cemetery deep yard` | 253,547 |
| `cemetery deep yard afar` | 109,917 |

---

## 2. Component Scoring

Scale: **10** = highest cost or risk. Items marked *unmeasured* require real-device data.

| Component | Score | Resource | Priority | Source |
| --- | ---: | --- | --- | --- |
| Governor misreads steady 30 FPS browser | 9.5 | Picture quality | **P0** | `src/perf.ts` |
| City & building geometry | 9.0 | GPU, memory | **P1** | `walkway.ts`, `city.ts`, `meshCells.ts` |
| Draw calls per frame (432–526) | 9.0 | CPU + GPU | **P1** | Mesh count, cells, `afar` splits |
| Choosing active meshes (`_evaluateActiveMeshes`) | 8.5 | CPU | **P1** | 2,901 meshes in one scene |
| Memory (incl. see-through & `afar` copies) | 8.0 | Memory | **P1** | `seeThrough.ts`, `meshCells.ts` |
| Zombie gate full-size RTT | 7.5 | GPU, memory | **P2** (while open) | `gatePortal.ts` |
| Render resolution & MSAA 4× (*unmeasured*) | 7.0 | GPU | **P2** | `court.ts`, `perf.ts` |
| Uncapped states on 90–120 Hz screens | 6.5 | CPU + GPU | **P1** | `renderPacing.hot.ts`, `court.ts` |
| `FlatTone` on lit materials (*unmeasured*) | 6.0 | GPU | **P2** | `flatTone.ts` |
| Sea reflection pass | 5.0 | CPU, GPU | **P2** | `walkway.ts` |
| `step()` on undrawn ticks | 4.5 | CPU | **P2** | `lobby.ts` |
| Glow layer | 4.0 | GPU | **P2** | `walkway.ts` |
| Radar, React HUD (*unmeasured*) | 3.0 | CPU | **P3** | `GtaRadar.tsx`, `App.tsx` |
| Particles, event effects (*unmeasured*) | 3.0 | CPU, GPU | **P3** | `voxelParticles.hot.ts` |
| Shadows (once cached) | 2.0 | CPU, GPU | **P3** | `walkway.ts`, `stillShadows.ts` |

---

## 3. Root Causes, Ranked

**P0 — act first:**
1. The governor cannot distinguish a steady 30 FPS browser cap (e.g. iPhone Low Power Mode) from a slow device (`src/perf.ts`).
2. Lack of real-iPhone CPU vs. GPU attribution data and accurate drawn-FPS diagnostics.

**P1 — strong evidence, measure before and after:**
3. Too many meshes are evaluated and drawn each frame (2,901 total, 268–370 active).
4. `afar` LOD copies save triangles but add draw calls by splitting meshes into near + far passes.
5. High memory footprint from duplicated full-resolution `see-through` meshes and retained CPU geometry buffers.
6. Several states (indoors, ship, safari, zombie world, films, badminton court) have no FPS cap on 90–120 Hz screens.

**P2 — depends on device measurements:**
7. Resolution, MSAA 4×, sea reflection update rate, and glow blur kernel size on mobile.
8. Full-resolution MSAA 4× RTT in the zombie gate (when open).
9. `FlatTone` shader replacing lit diffuse/PBR lighting (verify compiler dead-code elimination before changing materials).
10. Decorative visual updates inside `step()` running on undrawn ticks.

**P3 — leave alone unless new data justifies it:**
11. Shadows (already cached via `stillShadows.ts`).
12. HUD, radar, and particles.

---

## 4. Phased Optimization Plan

Principles: preserve the visual style in [LOOK.md](LOOK.md), keep close-up detail, do not change gameplay, and measure before/after per [HOT-PATH.md](HOT-PATH.md).

### Phase 0 — Fix the 30 FPS Governor Bug & Instrument Diagnostics (P0)
- **Fix `makeGovernor()` (`src/perf.ts`):** detect a steady 30 Hz cadence (`ema` in `31.5–35.5 ms` with low EMA deviation from `33.33 ms`) so Low Power Mode / 30 FPS caps never drop sharpness or quality level.
- **Unit tests (`src/perf.test.ts`):** verify steady 33.3 ms (and small jitter) does not downgrade, while high-jitter ~33.5 ms and genuinely slow 38–40 ms frames still step down.
- **Extend `src/frameDiagnostics.ts` (gated strictly behind `?raceDiag=1`):** add `frameGaps` (p50/p95/p99, long frames >100 ms), `timing` (`step`, `render`, `activeMeshes`), and `governor` state (`quality`, `sharp`, `downgrades`, `lastReason`).
- **Fix `src/FpsCounter.tsx`:** count and display actual **drawn frames** via `noteDrawnFrame()` (zero React re-renders) instead of only browser `requestAnimationFrame` rate.
- **Real-iPhone CPU vs. GPU diagnostic:** compare `1.4×` vs. `1.0×` from the exact same camera and quality level. Clearly faster at `1.0×` → GPU-bound (prioritize Phase 2); little change → CPU-bound (prioritize Phase 1).

### Phase 1 — Cut CPU Overhead, Draw Calls & Cap Uncapped States (P1)
- **10 FPS idle cap after 3 s (owner decision) + 60 FPS cap on uncapped states (`src/renderPacing.hot.ts`, `src/lobby.ts`, `src/court.ts`):**
  - Mobile outdoor standing idle: **15 FPS** for the first 3 s, then **10 FPS** after 3 s standing still.
  - Cap indoors, ship, safari, zombie world, films, and badminton match rendering at **60 FPS** (keep `badminton.step()` on every tick for responsive input/physics).
- **Move purely visual `step()` work to drawn frames (`src/lobby.ts`):**
  - Run decorative updates (visitors, flight, festival, cemetery, lobby expression, see-through, hall runway lights, city neon, off-deck ship rock) only when a frame is actually drawn, using real elapsed visual delta time. Keep movement, collision, camera, house logic, and networking on their existing tick.
  - Guarantee immediate draw on the first frame after any input (`wakeDraw`).
- **Exclude disabled far-zone & ghost meshes from `_evaluateActiveMeshes()` (`src/activeCandidates.ts`):**
  - Install a zero-allocation exclusion-based `scene.getActiveMeshCandidates` provider on the lobby scene.
  - Exclude disabled city zones (`cityBoxingMesh`, `casilo`, `park`, `concert` in `walkway.ts`) and disabled see-through `ghost` meshes (`seeThrough.ts`).
- **Prune net-negative `afar` LOD twins (`src/meshCells.ts`):**
  - Skip creating an `afar` twin mesh when `mesh.getTotalIndices() < 18_000` or when simplified far indices save less than 25% of triangles vs. the source mesh.

### Phase 2 — Reduce Mobile GPU Load (P2)
- **Zombie gate RTT (`src/lobby.ts`):** use `samples = 1` on mobile/touch devices (`!lite && !mobile`) instead of MSAA 4×.
- **Sea reflection throttling (`src/walkway.ts`):** set `oceanMirror.refreshRate = 2` (every 2nd drawn frame) when standing still outdoors, `1` while moving or rotating.
- **Mobile glow blur kernel (`src/walkway.ts`):** cap non-neon lobby `glowLayer.blurKernelSize` at `16` on coarse-pointer mobile devices (down from `24–32`).
- **Future isolated A/B tests on real iPhone:** compare `1.4× / 1.2× / 1.0×` sharpness, MSAA on vs. off, and `FlatTone` PBR shader cost.

### Phase 3 — Reduce Memory Footprint (P1/P2)
- **Deduplicate eager ghost creation in `warmGhosts` (`src/seeThrough.ts`):** pre-warm one ghost per unique shader signature (`lookOf(mesh)`) instead of one per distinct material; keep lazy `makeGhost()` on demand when a mesh enters the sightline.
- **Done, 2026-12-31: shapes kept in few bytes (`src/packedGeometry.ts`).** Plain `number[]` lists become `Float32Array`, 16-bit corners where they fit, and bytes for colours that stay exactly the same. Desktop Chrome at 390 x 844, JS memory (heap and arrays) / buffers on the graphics card, in MB: standing 648 / 216 to 356 / 181; in a zombie room 926 / 327 to 497 / 267. With the heap held to 640 MB the build before it crashed on the zombie map; this one does not. No real phone was measured.
- **Done, 2026-12-31: zombie maps are taken away** when no longer wanted, and drawing functions no longer keep the first list of triangles of every cut mesh. After all eleven maps (heap + arrays + buffers on the graphics card): 1086 to 700 MB; standing in the plaza about 40 MB less.
- **Done, 2026-12-31: shapes at rest leave the page (`src/parkedShapes.ts`).** Lists over 32 KB that never change move into Blobs, a little at a time and only while the page has time to spare. Whoever reads one gets it back from the graphics card, and all come back before the world is rebuilt after a lost WebGL context. Never use `clearCachedData()` for this: the world would come back empty. Desktop Chrome at 390 x 844, arrays in the page: standing 198 to 47 MB, zombie level 31 241 to 72 MB. The Blobs are packed (`CompressionStream`), for the browser holds them in a process of its own: unpacked they took there all that the page had given up (258 MB instead of 90), packed 143. Page and browser together: about 130 MB less. Walking to the safari with the CPU held to a quarter, frames over 100 ms: 19, 13, 16 before and 18, 14, 13 after. No real phone was measured.
- **Done, 2026-12-31: the cemetery is built in pieces while the page loads** (`cemeteryPieces`, `raise` in `cemeteryStage.ts`), the same shapes number for number. With the CPU held to a quarter, the longest stretch in which the page stands still while loading went from 18.4, 17.9, 18.5 s to 13.7, 13.2, 13.4 s, and the city opens no later.
- **Tried and left out, 2026-12-31: building the safari only on the way there.** It saves some 20 MB on the graphics card, but on the way there 33, 38 and 40 frames took over 100 ms instead of 18, 14 and 13 (CPU at a quarter). The cemetery is not built late either: it is seen from the street, and it would cost the same on the way.
- **Done, 2026-12-31: no long stop when the game lowers its own quality.** Switching shadows off called `markAllMaterialsAsDirty`, which goes through all meshes once for every material: 3.2, 2.9 and 3.5 s with the CPU at a quarter, just when a weak phone was struggling. The light already tells the meshes it falls on (`src/shadowSwitch.test.ts`), so the call is gone and so is the stop. What is left on that walk, 0.9 to 1.4 s, is shaders used for the first time.
- **Future real-iPhone audit:** measure memory across repeated city ↔ fishing / Character Studio transitions with no page reload.

### Phase 4 — Minigames, Standalone Engines & Budgets (P2/P3)
- Audit standalone `Engine` instances separately: `circus.ts`, `flappy-bird/rendering/scene.ts`, `boxingStage.ts`, `rowStage.ts`, `characterPreview.ts`, `casiloPreview.ts`, `lagoon.ts`, `gokuStudio.ts`, `kamehamehaStudio.ts`, and `neonConceptScene.ts`.
- Profile badminton, racing, fishing, safari, zombie, circus, boxing, Flappy Bird, and Character Studio individually.
- Set per-area draw-call and triangle budgets once the real-device baseline is locked.

---

## 5. Acceptance Criteria

Test on a real iPhone (same brightness, power mode, unplugged, cooled between runs, 3 repeats each, cold vs. warm separated): 5 min standing in Plaza, 5 min walking past the gate and shore, 5 min playing badminton, plus racing, zombie, and fishing.

| Metric | Current Baseline | Target |
| --- | ---: | ---: |
| Steady 30 FPS browser (Low Power Mode) | Drops to level 3 in ~16 s | **No downgrade** |
| Draw calls / frame (standing / walking) | 432–437 / ~526 | Lower (**< 250** target after Phase 0 calibration) |
| Triangles / frame (standing / walking) | ~802k–967k / ~1.10M | Lower (**< 400k** target after Phase 0 calibration) |
| Idle draw calls / second (mobile, >3 s) | 15 FPS × draw calls | **≥ 33% reduction** (10 FPS after 3 s) |
| p95 frame gap while walking (30 FPS cap) | Unmeasured on iPhone | **≤ 40 ms** |
| Long frames (>100 ms / min) | Unmeasured on iPhone | **Lower than baseline** |
| Badminton drawn FPS | Unmeasured on iPhone | **Steady 60** (where browser allows) |
| Memory (city ↔ minigame trips) | ~757 MB JS (desktop Chrome) | **Lower; zero iOS tab reloads** |
| Heat & battery | Unmeasured | **Recorded (model/OS/browser); no worse than baseline** |

Regression checks: day/night parity, see-through scenery, orientation change, menu open/close, tab hide/show, minigame return, zombie gate entry, `npm test`, `npm run build`, and `git diff --check`.

---

## 6. What Not To Do

- Do not lower close-up detail or relax `lookRules.test.ts` / `maxLevel` to gain FPS.
- Do not merge materials expecting fewer draw calls while meshes remain separate.
- Do not treat fast `scene.render()` JS return time as light GPU load.
- Do not measure with an rAF-only `FpsCounter`.
- Do not optimize based on `getTotalIndices()` (use actual per-frame drawn counts).
- Do not change multiple variables between measurements.
- Do not throttle frame rate in reaction-critical states (badminton, racing, zombie gate, films, map tours).
- Do not compare Safari and Chrome on iPhone to judge browser engines (both use WebKit).

---

## 7. Open Questions & Risks

- Whether a real iPhone is CPU-bound or GPU-bound remains to be confirmed on hardware.
- The 30 FPS governor fix should be verified on an iPhone with Low Power Mode enabled.
- The Mac dev 813 ms stall cause is still unconfirmed (shader compile, mesh build, buffer upload, or GC).
- Merging static meshes in one area must be tested carefully so cell culling and see-through scenery remain intact.
