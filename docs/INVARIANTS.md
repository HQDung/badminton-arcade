# Implicit invariants — inventory, proofs and counterexamples

The code relies on many things it never states: call order, parameter domains, and relationships between two files. This document inventories them, gives hand proofs, records executable checks, and lists what is **false** with concrete witnesses.

Last confirmed against `main` at commit `236a5d4` (2026-12-15). The PvP findings C9, C10, C18, C19 and C20 are resolved; each section below records the fix and its proof.

## 0. How to read this

- Abbreviations: `c = feed.contact`, `δ = at − c`, `w = timingWindowFor(feed)`, `p = perfectWindowFor(feed)`; `s` is the striking side, `lane` the Zinnia receiving lane.
- **Hand proof** is an argument over the current code. **Checked** means a test in `src/invariants.test.ts` (search the quoted test name); tests already in the repository are named explicitly where used. **TLC** means the bounded TLA+ model in `formal/PvpRoom.tla`, checked by TLC (see §12).
- Finite grids and seeded samples are not universal proofs. They are evidence for the stated domain; statements outside the grid rely on the hand proof or are called out as preconditions.
- Test names marked *counterexample* pin current false behaviour. They are findings, not endorsements.
- Out of scope for this pass: scene builders needing `Scene`/`Engine` (`venue.ts`, `walkway.ts`, `lobby.ts`, `court.ts`, `gym.ts`, `officials.ts`, `courtyard.ts`, `giantShuttle.ts`, `stadiumBowl.ts`, `mountainRange.ts`, `city.ts` mesh placement), React UI event handlers (`App.tsx`, `SunsetCatch.tsx`, `FiveBoard.tsx`, `cityUi.tsx`), 2D canvas painters (`tide.hot.ts`, `voxelCatch.hot.ts`, `pondArt.hot.ts`, `fishingArt.hot.ts`, `lagoon.hot.ts`), audio scheduling (`audio.ts`), DOM-only `fishingFrames.ts`, and browser/device performance. Navigation geometry built by those scenes is covered through the data table in `walkmap.ts` (§4).

## 1. Timing and rally — `game.ts`, `rally.ts`

### `game.ts`

**G1. `p ≤ w` for every feed.** `w` is 170, 205, 225, 255, 260, `max(100, 170 − 7t) ≥ 100`, or `154 − 15(tier − 1)` (quick-play tiers 1..4, i.e. 109..154). `p` is 45, `max(28, 45 − 2t) ≥ 28`, or `45 − 4·tier` (29..41). Every generated feed keeps `0 < p ≤ w < 480`. Checked: *sorts every contact instant…*, *keeps every generated rally feed…*.

**G2. `w < missAt(c) − c = 480`.** Since `w ≤ 260` in base feeds and generated rally windows stay ≤ 255. Checked: *sorts every contact instant…*, *keeps every generated rally feed…*.

**G3. Four labels cover the timeline, one label per instant.** `δ < −w` → `early`; `|δ| ≤ w` → `hit`; `w < δ < 480` → `late`; `δ ≥ 480` → `miss`, with `at` recorded at `c + 480`. Proof: `judge` tests `at ≥ missAt(c)`, then `δ < −w`, then `δ > w`; G2 separates the first three branches. Checked over δ ∈ [−620, 620] for the base feeds.

**G4. Hit points.** `points = 100 − round(40|δ|/w) + 20·[s = target]`. Covered side ∈ [60, 100], target side ∈ [60, 120]. Proof: `|δ|/w ≤ 1` ⇒ rounding term ∈ [0, 40]. Checked.

**G5. Early/late symmetry.** `judge(feed, c + δ, s)` and `judge(feed, c − δ, s)` agree on label and points when both are hits (`|δ| ≤ w`); `isPerfect` is symmetric too. Proof: both use only `|δ|`. Checked.

**G6. Perfect band lies inside hit band.** `isPerfect(feed, judge(feed, at, s)) ⇔ |δ| ≤ p`. Proof: `isPerfect` checks `timing === 'hit'` with `&&` and tests `Math.abs(shot.at − feed.contact) ≤ p` (`src/game.ts:105`). `judge` preserves `at` on hits, so when `|δ| ≤ p`, G1 gives `|δ| ≤ w` and G3 labels the shot `hit`; conversely a perfect shot satisfies `|δ| ≤ p`. Checked over δ ∈ [−620, 620] for the base feeds.

**G7. Points decrease monotonically with distance.** For `0 ≤ a < b` inside the hit band on the same side, `points(a) ≥ points(b)`. Proof: `round` is non-decreasing. Checked.

**G8. `summarize` bounds.** `corners ≤ hits`, `perfect ≤ hits`, and exactly one note branch is selected. Implicit precondition: `shots.length ≤ feeds.length`; otherwise `feeds[index]` is `undefined` and `summarize` throws (C7). Checked for counted fields and notes.

**G9. `makeFeeds` geometry.** Consecutive feeds: `start_{n+1} = end_n`, `start_0 = 0`; feed 1 travels 2300 ms of 3600, later feeds 1500–1830 ms of 2900, so always `contact < end`; `originX ∈ [−2.5, 2.5)`, `arc ∈ [2.4, 3.65)`. Proof: one-way LCG and `flight = 1500 + round(r·330)`. Hand proof.

**G10. Generated rally feeds stay in domain.** Every feed produced by `makeRallyMatch` satisfies `0 < p ≤ w < 480`, `receive ∈ {−1, 0, 1}`, `receiveDepth ∈ {−1.58, 0, 1.34}`, finite `start/contact/originX/arc`, increasing `feedNumber`. Checked over 120 strokes for both opponents and normal/quick-play options.

### `rally.ts`

**R1. `advance` always terminates.** Each processed `drop` either serves the next rally with one fewer life or finishes when lives run out. Three lives max, so `advance` stops even if `at` passes all misses. Checked: *always terminates…*.

**R2. `finished` is absorbing.** `finished` has no outgoing edge: `advance` returns the same reference and `resolveSwing` returns `undefined` when not ready/finished. Checked: *always terminates…* (reference equality).

**R3. Return arithmetic.** Every valid return has `points' = points + lastPointsDelta`, where `lastPointsDelta = (fireSmash ? (openCorner ? 4 : 2) : (openCorner ? 2 : 1)) · scoreMultiplier(streakBefore)`, `streak' = streak + 1`, `bestStreak' = max(bestStreak, streak')`, `perfectCount' += [perfect]`, `returns' = returns + 1`, and `score = {player: points', opponent: 0}`. Checked: *adds exactly lastPointsDelta…*, *keeps clutchSave…*.

**R4. Flags.** `clutchSave ⇒ ¬perfect`; `openCorner ⇒ perfect ∧ s ≠ cover`; `fireSmash ⇒ perfect`; `clutchSave ⇒ ¬openCorner`; `fireSmash ⇒ ¬clutchSave`; `openCorner ∧ fireSmash` is allowed. Proof: flags are defined from `!perfect`/`perfect`; `nextCharge` is zero for non-perfect hits, so `fireSmash` requires `perfect`. Checked: *keeps clutchSave…*.

**R5. Perfect charge ∈ {0, 1, 2}.** `nextCharge = perfect ? charge + 1 : 0`; `nextCharge === 3` triggers Fire Smash and resets to 0. Checked indirectly.

**R6. Flight duration.** `duration = round(base · rallySpeedScale(stroke))` with `base ∈ {740, 840, 860, 1040, 1180}` and `scale ∈ [0.53, 1]`, so `duration ∈ [392, 1180]`; and `until − shot.at = duration + (fireSmash ? 120 + 250 : 0)`. Proof: `rallySpeedFloor = 0.53`; `round(740·0.53) = 392`. Checked: *adds exactly lastPointsDelta…* (bounds and Fire Smash offset).

**R7. Endless rally.** A valid return never ends the run: only the `drop` branch with zero lives calls `finishRun`. Checked: *never ends the endless rally…*, *keeps clutchSave…*.

**R8. Result ownership and opponent score.** `finishRun` is the only `RallyResult` creator and sets `scorer: 'opponent'`; `score` assignments keep `opponent: 0`. Hand proof.

**R9. Determinism.** `rally.ts` has no `Math.random`/`Date.now`; `patterns` are generated once from `rallySeed = 73129`. Same command sequence gives same state/review. Checked: *never ends the endless rally…* (JSON equality of two runs).

**R10. Narrowing windows.** `streakTimingWindows` in `src/timingWindows.ts` (the single source imported by both `src/rally.ts` and `server/roomCore.ts`) returns base `{170, 45}` below streak 10; with `t = streak − 9`, both windows decrease toward floors 100 and 28 by dividing the excess over `1 + t/9` and `1 + t/7.5`. `shooterPerfectWindowMs(perfect, compensation) = max(0, round(perfect + compensation))` is the PvP server's reported and graded perfect boundary. Checked: *narrows windows…* and *keeps the PvP server's timing windows identical to the solo curve (C20 resolved)*.

**R11. Speed floor.** `rallySpeedScale(stroke)` is non-increasing, 1 through stroke 1, and equals `0.53` from stroke 10 (`0.93^8 = 0.560 > 0.53`, `0.93^9 = 0.520 < 0.53`). Checked.

**R12. Clutch zone.** `0.82w ≤ |δ| ≤ w`; symmetric; false outside `w`. Checked.

**R13. Review.** `returns` counts every return in the run; `score = {player: points, opponent: 0}`; `bestStreak` matches; `highlight` stores only open-corner returns and only replaces the stored one for a larger `stroke` (tie: smaller `|shot.at − contact|`). Checked: *reports the streak…*.

**R14. Miss reasons.** `early`/`late`/`position` match `judge` and reach; no swing gives `untouched`; `lastBreakReason` becomes the reason of the latest miss and propagates to `review` and `result`. Checked: *stamps the exact miss reason…*.

**R15. 285 ms swing gate.** Two swings less than 285 ms apart leave the state and `lastSwing` unchanged; swings before `readyAt` are rejected. Checked: *always terminates…*.

**R16. Prediction floor.** `xiEnd ≥ 1.035`, so the predicted floor point lies beyond contact along z, `z ≤ 6.42`, `|x| ≤ 2.42`, `y = 0.026`. Checked: *keeps the prediction floor…*.

**R17. Lane, depth and reply schedule.** First three feeds use lanes `0, +1, −1`. From feed 4 the planned lane comes from `laneCycle[(2n + 1 + floor((quickSeed ?? 0)/4)) % 9]`, with `laneCycle = [0, 1, −1, 0, −1, 1, 0, 1, −1]` (period 9); quick-play feed 4+ keeps planned lane 0 unless the reply is `drive`. `rivalReceive` may switch to the lane away from `playerX` only for cross/drive or an even feed once `|playerX| > 0.6`. `receiveDepth`: `short → −1.58`, `lift → 1.34`, feeds 1–3/cross/drive → 0, else `depthPattern[(feedNumber − 4) % 3]` over `[−1.58, 1.34, 0]`. All values lie in the closed domains `{−1, 0, 1}` and `{−1.58, 0, 1.34}`. Hand proof by cycle; checked across 120 generated strokes in *keeps every generated rally feed…*.

**R18. Lesson windows and generated windows.** Feeds 1–3 always carry `lessonWindow` 255/225/205 and use them in `judge` instead of `hitWindow`. Quick-play tier `1..4` uses `lessonWindow = 154 − 15(tier − 1)` and `perfectWindow = 45 − 4·tier`; otherwise feeds 4+ use `narrowed.goodWindow`/`narrowed.perfectWindow` or defaults. Every generated feed still satisfies `0 < p ≤ w < 480`, hence G1–G3 hold for match feeds too. Proof: ranges above; checked in *keeps every generated rally feed…*.

**R19. Fire Smash timing.** A Fire Smash holds the shuttle at `from` for `fireSmashHoldMs = 120`, then flies `duration + 250` more: `returnLaunchAt(r) − shot.at = 120`, `returnProgress(r, launch) = 0`, `returnProgress(r, until) = 1`, `rallyShuttle(r, launch) = from`, and `returnArc ∈ {5.8, 2.6, 4.8, 2.1}`. Checked: *holds the Fire Smash shuttle…*.

**R20. Giant shuttle heading.** `aimGiantShuttle` returns a unit quaternion and turns cork axis `(0, −1, 0)` to the tangent of the `rallyShuttle` parabola (`dy/dp = (to.y − from.y) + arc·(1 − 2p)`). Checked: *holds the Fire Smash shuttle…*.

**R21. Line calls.** `lineCallAt` returns `undefined` unless `| |z| − 6.68 | ≤ 0.46`; otherwise `end = z > 0 ? 'near' : 'far'` and `inside ⇔ |z| ≤ 6.68 ∧ |x| ≤ 2.58` (with `baseline = 6.68`, `singlesSideline = 2.58`). Checked on a grid: *marks line calls…*.

**R22. Run goals and quick-play goal.** In `runGoals`, `progress = min(target, count)`, `done ⇔ count ≥ target`, targets 3 corners / 5 streak / 1 Fire Smash; `quickPlayGoal(best) = max(4, best + 1) ≥ 4` and `> best`. Checked: *keeps every generated rally feed…* (quick-play goal); hand proof for `runGoals`.

## 2. Clock, gestures, feel, atmosphere and helpers

### `courtClock.ts`

**K1. `at(t) ≤ t` and monotone non-decreasing in ascending `t`.** `at = min(t, hiddenAt) − hiddenTime`, both terms monotone. Checked: *subtracts hidden time only…*.

**K2. Hidden time counted once.** `hiddenTime` only grows on hidden→visible; repeated `hidden` calls keep the first `hiddenAt ??= now`. Checked.

**K3. Continuity across hide/show.** `at(R) = at(H)` when showing at `R`: `R − (H0 + R − H) = H − H0`. Checked.

**K4. `accepts(t) ⇔ visible ∧ t ≥ resumedAt`.** Old timestamps are rejected after a resume even though `at` is finite. Checked.

### `courtGesture.ts`

**S1. Exactly one gesture outcome; tap ⇔ total travel < 10 px** (default `maxTravel`). Proof: `peak = max(maxTravel, hypot)`, `tap` only when `peak < 10`, otherwise swipe/cancel. Checked: *returns exactly one outcome…*.

**S2. Swipe requires all three thresholds:** `|dx| ≥ 18`, `|dx| ≥ 0.85|dy|`, `hypot ≥ 24`; horizontal direction is `sign(dx)`. Checked.

**S3. `canDragCourtX ⇒ |dx| ≥ 10`.** Checked.

### `feel.ts` and `atmosphere.hot.ts`

**F1. Freeze band.** General `freezeRemaining(start, now, duration, reducedMotion)` gives 0 when reduced motion or `now < start`; otherwise `max(0, duration − (now − start)) ∈ [0, duration]`; near-miss uses 150 ms and is non-increasing with `now`. Checked: *bounds near-miss freeze…*.

**F2. Retry lock opens at 300 ms.** `canTapRetry(t, now) ⇔ now − t ≥ 300`. Checked.

**F3. Light tier ⇔ pressure.** `isPressureRimActive(s) ⇔ streakSignTier(s) = 2 ⇔ s ≥ 10` (`streakLightTier1 = 5`, `streakLightTier2 = 10`). Checked for streaks 0–40.

**F4. Record fireworks fire once:** only when not already celebrated, previous best > 0, and new streak strictly beats it. Checked.

**F5. Opponent telegraph.** Outside `[−560, 90]` ms it is neutral; inside, every component is bounded by 0.24 (drive) or 0.22 (lift). Checked.

**A1. Night target.** `nightTargetForStreak ∈ [0, 1]`, 0 for streak < 4, 1 from 18, monotone on finite streaks. Checked. Non-finite streak is treated as afternoon (C3).

**A2. Night step never overshoots.** `stepNightFactor(current, target, Δms, false)` returns between `current` and `target`, changes by at most `max(Δms/5200, 0.0005)`, keeps sign while not within 0.0005, and snaps when within 0.0005. Checked: *bounds the night target…*. Note the early snap makes the per-step bound 0.0005 even for tiny `Δms` (C8).

**A3. Reduced motion snaps to target; `Δms ≤ 0` holds current when not in reduced motion.** Checked.

**A4. Court breeze.** `stepCourtBreeze(s, Δms, paused)` returns `s` when paused, otherwise adds `clamp(Δms, 0, 100)·0.001`; non-decreasing for finite non-negative Δms; cap prevents multi-second tab jumps. Checked: *resolves pointer modes…*.

**A5. Cloud offset and gull pose.** `courtCloudOffset ∈ [−6, 6]`; `gullPose` writes finite coordinates, `y > 0`, `bank ∈ [0.06, 0.30]` for seeds 0–10 and seconds 0–40; `seaBreeze.test.ts` additionally checks gulls stay above the roof or over water and beaks follow the tangent. Checked: *resolves pointer modes…*.

### `outdoor.ts`

**O1. Lantern glow.** `lanternGlowLevel ∈ [0, 1]`, 0 through 0.15, 1 from 0.75, linear in between (`0.6·glow + 0.15 = night`). Checked: *ramps lanterns monotonically…*.

**O2. Sailboat.** `sailboatX ∈ [−h, h)` for every finite `now` (double modulo); periodic with period `2h/speed`. Checked.

**O3. Walkers.** Position is a convex combination of path endpoints (`portion ∈ [0, 1]`), continuous at walk speed, `moving` and `waiting` never both true, `bounceY ∈ [0, 0.095]`. Checked: *keeps visitors on their own path…*.

**O4. Juice sip.** `progress ∈ [0, 1]`; when inactive `cupLift = 0` and `progress ∈ {0, 1}`; `cupLift ∈ [0, 1.08]`. The 8% overshoot above 1 is intentional (C4). Checked: *overshoots the juice cup…*.

**O5. Lobby intro.** `eased ∈ [0, 1]`, `eased ≥ progress`, formula `1 − (1 − p)^3`; inactive gives `eased = progress = 1`. Checked.

**O6. Gate record format.** `formatGateRecord` floors, clamps negatives to 0, prints `BEST STREAK · NONE YET` for 0, and prints `×Infinity` for non-finite input (C5). Hand proof + check in *resolves pointer modes…*.

**O7. Butterfly offset.** `|dx| ≤ 0.55`, `dy ∈ [0.32, 0.64]`, `|dz| ≤ 0.48`, `|flap| ≤ 0.65`; yaw finite. Checked in *resolves pointer modes…* (first values); bounds follow from `sin`/`cos` amplitudes for all finite inputs.

### `walkCamera.hot.ts`, `lobbyCamera.hot.ts`, `inputMode.ts`, `courtMotion.hot.ts`, `seaBreeze.hot.ts`

**V1. Elevation range.** For `base ∈ [0, π/2]` and `look ∈ [−1, 1]`, `walkElevation ∈ [−π/2, π/2]`, equals `±π/2` at `look = ±1`, returns `base` at look 0, monotone in look. Outside `base ∈ [0, π/2]` monotonicity fails — an implicit precondition. Checked: *covers the full ±π/2 elevation range…*.

**V2. Ship rig clip.** `clipShipRig ∈ [0, 1]`, 1 when the segment misses all boxes, non-increasing when the segment is scaled longer from the same start. Checked: *clips the ship rig…*.

**V3. Gate cameras.** For finite inputs and `height ≥ 0`, `plazaGateCameraHeight` and `festivalGateCameraHeight` lie in `[min(height, 2.15), height]`; under the arch they lower to 2.15, far away they equal `height`. Proof: `weight ∈ [0, 1]`; checked over 400 seeded rays.

**V4. Trip turn rate.** For `dt > 0`, `|tripTurnRate| ≤ 2.4` when the incoming rate is in `[−2.4, 2.4]`, and the returned turn is clamped to avoid overshooting the target; `dt = 0` returns `rate`. `lobbyCamera.test.ts` checks convergence at 10/30/60/120 fps without overshoot. **Precondition:** `dt ≥ 0`; negative `dt` returns an unbounded value (checked in *resolves pointer modes…*).

**V5. Input mode.** `resolveInputMode(fine, hover) = desktop ⇔ fine ∧ hover`; `canLockLobby` requires desktop and no open menu; `shouldRequestLook ⇔ supported ∧ ¬locked ∧ now ≥ retryAt ∧ canLockLobby`; `lookTakesClick = granted ∨ (requested ∧ ¬failed)`; `lookDelta` maps any non-finite axis to 0 and preserves finite axes. Checked exhaustively over booleans.

**V6. Court motion helpers.** For `t ∈ [0, 1]`, `drag ∈ [0, 1]`, `flightDistance ∈ [0, 1]` is non-decreasing with endpoints 0 and 1; `approachDistance(t, lock, drag) ≥ t`, non-decreasing, and equals `t` outside `(0, lock)` for `drag ≤ 1`; `bounceHeight ∈ [0, 0.13]`; `netWave` is 0 outside `[0, 400]` and `|netWave| ≤ 0.06`; `|recoil| ≤ 0.21` on `[0, 190]` and 0 at 190; `readyDip ∈ [0.09, 0.96]`. Checked in *resolves pointer modes…*.

**V7. Sea breeze helpers.** `|buoyLift| ≤ 0.11`; for `seconds ≥ 0`, `leafProgress ∈ [0, 1)`; `stepSeaBreeze`/`stepFlocks` write finite matrices and update thin instances; `seaBreeze.test.ts` checks gull bounds and leaf cycle coverage. Checked in *resolves pointer modes…* (scalar bounds).

## 3. Lobby, city and court geometry — `walkmap.ts`

Static table built from `stadiumLayout.ts`: `wallZ = stadiumFront = 19.3`, `doorHalf = 1.3`, `gateZ = 7.04`; the front chamfer runs from `(±12.66, 12.25)` to `(±1.3, 19.3)`. Expanded city regions reach x −182..40, z −10..77.5.

**W1. `constrain` lands in a walkable rectangle.** The final `toRegion` clamps into the nearest allowed rect. Checked over 2000 seeded points in the original lobby box; expanded-map fuzz sees obstacles overlap at some teleport points (C6).

**W2. Canonical standing spots are fixed points:** `startInside` (closed), `startOutside`, `singlesGate`, `coastalLookout`, `shipEntry` (open). Checked.

**W3. Closed route.** `route(…, false) = [to]`. Checked.

**W4. Every prop stands on walkable floor:** centre of each rect in `solids.open` is inside some walkable region, including `shipNet` and `terrace`; edge wall frames and pier rails are explicitly excepted. Checked: *stands every prop on walkable floor…*.

**W5. Counter approach.** Each courtyard stop's approach point has `z > bounds.z1`, is free, and `nearbyStop` returns it. Checked.

**W6. Facade opens only at the doorway.** On `z = wallZ` with `|x| ≤ 4.9`, a point is walkable iff `|x| ≤ 1`: foyer ends at z 18.7, forecourt starts at z 19.905, passage spans x ±1, corners open only for `|x| ≥ 5` and have `z ≥ 20.6`. Checked: *opens the facade only at the doorway line…*.

**W7. Camera blockers.** `blockers.closed` contains the single facade slab; `blockers.open` drops it and uses stadium walls, columns and props; `doorPane` seals the doorway when `sealed`. `clipCamera ∈ [0, 1]`, 1 with no hit, non-increasing as the segment grows along the same direction; sealed door clip ≈ 0.766. Checked.

**W8. Camera ceiling.** Finite (3.25) under the hall roof or 2.55 under the shelter; `Infinity` outside and always `Infinity` when closed. Checked.

**W9. Player radius exceeds camera margin:** 0.3 > 0.25, so a player touching a post leaves ≥ 0.05 m for the camera, and the 0.002 back-off keeps the camera outside the obstacle. Hand proof + `walkmap.test.ts`. Note C6: `constrain` can still end inside an expanded obstacle for teleported points because projection and obstacle push-out can cycle.

**W10. Routes.** Every open route to counters, both wings, balcony, gangway/deck and city stops has at least one stop and does not cut solids. Checked by *stands every prop…* plus existing `walkmap.test.ts` city tests (*offers an action pill at every stop…*, shop interiors, back lane, gate).

**W11. Gangway and deck.** `walkSurfaceY` equals `dockSurfaceY = 0.062` on dock/balcony, rises with constant slope along the gangway, equals `shipDeckY = 1.36` on deck; every gangway/deck point is walkable; `onShipDeck(shipEntry)` and `shipEntry` fixed. Proof: gangway spans x 23.35 → 27.2, `shipGangway` reaches 27.9, overlapping `shipDeck.x0 = 27.7`, with `min(shipDeckY, …)` removing the height seam. Checked: *raises the gangway…*, *keeps every walkable rect…*.

**W12. Rect sanity (expanded map).** Every rect in `regions.open` and `solids.open` has finite coordinates with `x0 < x1`, `z0 < z1`. Checked.

**W13. Enterable buildings are hollow shells with one doorway.** For each `cityEnterables`: interior is strictly inside outer; the interior centre is walkable; the doorway centre is fixed by `constrain` and walkable; every wall rect is disjoint from the interior. Checked: *keeps every walkable rect…*; existing `walkmap.test.ts` walks into every shop and proves walls block away from doors.

**W14. Race terrain.** For 500 seeded map samples, `trackGroundHeight` is finite, `isWaterColumn(x,z) ⇔ trackGroundHeight(x,z) < SEA_Y`, and `distanceToLand ≥ 0` finite. At the arena centre ground is `ARENA.floorTop` and not water; city land samples are non-negative and distance 0. Checked. `grandPrixLand.test.ts`/`underwaterTrack.test.ts` additionally check the shipped loop clears buildings, trees, water and waterline crossing distance ≤ 3 m.

**W15. Walking surfaces stay in range and rise continuously.** Over a grid x ∈ [−10, 45], z ∈ [20, 45], `0 ≤ walkSurfaceY ≤ shipDeckY`; on the deck it equals `shipDeckY`; along `z = shipMooring.z = 31` from `gangwayStartX = 23.35` to `shipDeck.x0 = 27.7` it is non-decreasing from `dockSurfaceY` to `shipDeckY`. Checked.

**C6 reminder.** `constrain({x: 10.08, z: 22.5}, true)` still settles inside the waiting bench at `(10.08, 22.65)`; on the expanded map `constrain({x: −27.6, z: 17.17}, true)` settles at z 25.45 inside the expanded festival prop; 5000 seeded teleports across the expanded bounds produce at least one such pocket (audit run: 105/50,000). Walking steps are ≤ 0.285 m and do not reach these gaps; saved/teleported positions must be checked against `solids.open` after projection. Checked: two *counterexample:…* tests.

## 4. Grand Prix track and race rules — `grandPrix.ts`

**GP1. Closed periodic loop.** `trackLength()` finite positive; `pointAt(s)` matches `pointAt(s ± length)` to 1e-6; finite coordinates; yaw ∈ [−π, π]; `pointAt(0, custom)` is consistent with `trackLength(custom)`. Checked: *keeps the loop closed and periodic…*.

**GP2. Pitch bound.** `pitchAt(s) ∈ [−π/2, π/2]` (atan2 with non-negative run). Checked.

**GP3. Chase camera clearance.** `chaseCamY(s, dist, chairY, …) ≥ chairY + height`; by construction it is also `≥ max sampled deck y between camera and chair + clearance`, with `dist` clamped ≥ 0 and `steps ≥ 1`. Checked for samples and dist 0/3.5/7/12.

**GP4. Custom tracks and non-empty precondition.** Custom non-special paths are polyline-interpolated; `pointAt` and `trackLength` accept non-empty closed point lists. An empty path throws (C17). Checked: *keeps the loop closed…* and *counterexample: zero sectors…*.

**GP5. Slope factor.** `slopeFactor(deltaY, perMetre) ∈ [0.6, 1.5]`, non-increasing in `deltaY`, equals 1 at deltaY 0. Checked.

**GP6. Shortest turn.** `turnDelta(a, b) ∈ [−π, π]`, zero when equal, antisymmetric (away from the ±π branch edge). Checked.

**GP7. Lateral drift and edge lock.** At speed 0 a non-escaping chair keeps its lateral offset; `offStreet(lat, hw) ⇔ |lat| > hw`; `nextEdgeStuck(lat, steer, false) ⇔ |lat| ≥ hw − 1e-6`; when stuck it stays stuck while `|lat| > hw − 0.6`, `steer === 0`, or steering outward, and releases only when `|lat| ≤ hw − 0.6` with inward steer. Checked with boundary cases.

**GP8. Rocks.** `rockObstacles` are strictly increasing, inside `(0, length)`, `|lat| < streetHalfWidth`, and none sits in the 20 m just after a sea-level splashdown. `rockBlocks` is periodic in `wrappedS` with `lapLength`, uses strict windows `|ds| < 1.05` and `|lat − rock.lat| < 0.95`, and never blocks with an empty rock list. Checked.

**GP9. Arena terrain.** `arenaDistanceAt` is 0 inside the foundation ellipse and positive outside; `arenaSurfaceAt` returns `floorTop` inside the floor ellipse, `foundationTop` in the ring, `−Infinity` outside; hence `distance > 0 ⇒ surface = −Infinity`. Checked over a seeded line and centre; `arenaSurfaceAt` uses the exact ellipse and `arenaDistanceAt` the equivalent radial boundary formula. Hand proof for equivalence.

**GP10. Beach ramp.** `beachRampY` is clamped to `[SEABED_TOP, 0]`, equals `SEABED_TOP` east of `BEACH_RAMP.x1`, 0 west of `BEACH_RAMP.x0`, non-increasing as x grows toward the sea; `BEACH_RAMP_EMERGE_X ∈ (x0, x1)` and `beachRampY(BEACH_RAMP_EMERGE_X) = SEA_Y`. Checked.

**GP11. Stunt roll.** For `s ∈ [0, length)`, `rollAt(s) ∈ [−0.75, 2π]` and `rollAt(s + length) = rollAt(s)`; zero at the start; the bank phase stays within ±0.75; barrel phase grows 0 → 2π and jumps numerically back to 0 at `stunt.end` (equivalent rotation mod 2π, not continuous as a number). Checked: *rolls only on the stunt drop…*.

**GP12. Payouts and records.** Placement prize is 30/15/5/2 for 1/2/3/other; `raceReward = racePrize(place) + max(0, floor(coins))`; aborted or zero-second results pay 0 and are not recorded; a non-aborted positive time pays `> 0` and is recorded. Checked for places 1,2,3,4,9,0,−1 and coins 0,7,−3,12.9.

**GP13. Countdown, stick and surface alpha.** For finite positive `remainingMs` and positive `stepMs`, `countdownSeconds` is `ceil(remainingMs / stepMs) ≥ 1`; ≤ 0 or NaN gives 0. `raceStickControls` clamps steer to [−1, 1], maps non-finite x to 0, boosts iff y is finite and ≥ 0.8; `boostHeld = keyDown ∨ padDown`; `seaSurfaceAlpha = 0` iff the chair is underwater and the camera is at/above sea level. Checked; `stepMs = 0` gives Infinity (C17).

**GP14. Best times and sectors.** `parseBestTime` rejects missing/non-number/non-finite fields and clamps negatives to 0; `serializeBestTime` round-trips finite non-negative bests; non-finite lap serialises to `null` and parses back as `null`; `formatBestTime(null) = ''` and formats `M:SS.s`; `sectorCheckpoints(sectors)` returns sectors 0..n−1; for `sectors ≥ 1`, `sectorAt ∈ [0, sectors)` and is periodic in s. Checked.

**C17 (preconditions in `grandPrix.ts`).** `sectorAt(10, path, 0) = −1`; `countdownSeconds(100, 0) = Infinity`; mutating a custom path after the first `trackLength` leaves a stale cached length while `pointAt` reads the new vertices; `pointAt(0, [])` throws; `finishEta` with `step ≤ 0` loops forever (hand proof: `travelled`/`t` do not progress toward the exit). Callers must pass non-empty immutable paths, `sectors ≥ 1`, `stepMs > 0`, and `step > 0`. Checked except `finishEta` non-termination.

## 5. Binh Minh City pure rules — `cityGame.ts`

**CG1. Wallet construction.** For finite `xu`, `createWallet` returns an integer ≥ 0 equal to `max(0, floor(xu))`. Non-finite input yields NaN (C12). Checked.

**CG2. Earning and delta.** `earn(w, amount).xu = w.xu + floor(max(0, amount))`; negative amounts add 0; `walletDelta(prev, next) = next.xu − prev.xu`. Checked.

**CG3. Spending.** `spend` floors and clamps the price to ≥ 0; it never returns a negative balance; on failure it returns the same wallet reference; success subtracts exactly `cost` and satisfies `canAfford(w, cost)`. Checked.

**CG4. Buying.** For an integer non-negative `item.price`, `buyItem` succeeds iff `canAfford(wallet, price)`, charges exactly price, increments `owned[item.id]` by 1, and leaves both objects unchanged on failure. Checked over a grid.

**CG5. `canAfford` / `spend` agreement requires integer prices.** For integer cost they agree; for fractional price 4.9 with 4 Xu, `canAfford` is false while `spend` succeeds (C11). Checked: *counterexample: fractional price…*.

**CG6. Quest progression.** `questSteps` has 8 unique ids; `currentQuestStep` returns the state's step or `undefined` when done; `advanceQuest` advances only when `step` is the current step and not done; wrong steps and done states return the same reference; done becomes true exactly after the last step. Checked: *advances the quest in order…*.

**CG7. Reachable quest bounds.** From `newQuest`, `0 ≤ step ≤ 8`, `done ⇔ step = 8`, `questProgress` has length 8 with exactly `step` checkmarks; malformed `step > 8` shows all checkmarks while `done` stays false (C12). Checked: *advances…* and counterexample test.

**CG8. Day reset.** `resetQuestIfNewDay` returns the same state on the same day and `newQuest(day)` on a new day; `localDay` formats local `YYYY-MM-DD` with zero-padded month/day. Checked.

**CG9. Timing ring.** For finite `elapsed` and `durationMs > 0`, `fishRingProgress ∈ [0, 1]`, monotone in elapsed, 0 at 0, 1 at/beyond duration; negative elapsed clamps to 0; `durationMs = 0` with elapsed 0 gives NaN (C12). Checked.

**CG10. Timing-zone taps.** `smashTap` and `beatTap` hit iff `fishZone.start ≤ progress ≤ fishZone.end` (0.55..0.80, inclusive); hit line is drawn from `smashLines`/`crowdLines` for finite seeds; `beatTap` awards 1 only when `hits < stageMaxReward` (8) assuming a non-negative integer hit count. Checked.

**CG11. Beat summary.** For `0 ≤ hits ≤ stageBeats = 8`, `beatFinished(hits).total = hits` and text `${hits}/8 nhịp`; for hits > 8, `total` clamps to 8 but text prints the raw hits (C12). Checked.

**CG12. Harvest cooldown.** `harvestAllowed(lastAt, now, cooldown)` is true iff `now − lastAt ≥ cooldown`; boundary inclusive; clock going backwards is false; default cooldown 5000. Checked.

**CG13. NPC and wish lines.** For finite seeds/turns, `npcLine` returns one of the NPC's two lines and `randomWish` returns one of `wishLines`; non-finite seeds give `undefined` despite the `string` return type (C12). Checked.

## 6. Arcade games and Skyline server — `five.ts`, `skyline.ts`, `server/pairs.ts`

**BG1. Valid Five history.** `validHistory` accepts arrays length ≤ 225 of distinct integers in 0..224, alternating colors, with no earlier move already winning (final move may win); rejects duplicates, non-integers, out-of-range, non-array, and moves after a win. Checked: *rejects illegal Five histories…* and existing `socialArcade.test.ts`.

**BG2. Winning lines.** `winning(board, p)` returns `[]` for an empty cell; otherwise returns the contiguous same-color line through `p` (≥ 5 cells, overlines included) in one of 4 directions, never wrapping at edges. Prefix legality: for any valid non-empty history, the prefix without its last move is valid. Checked over seeded games + existing tests.

**BG3. Legal AI move.** For every valid non-terminal history, `choose(history, difficulty)` returns an integer in 0..224 that is empty on `boardFor(history)`; empty history returns centre 112; a full board returns −1; immediate wins and forced blocks are chosen at Easy/Normal/Hard (existing `socialArcade.test.ts`). Checked over seeded histories.

**BG4. `boardFor`.** `boardFor(history)` places color `1 + (i % 2)` at `history[i]`; it assumes valid distinct inputs (invalid duplicates overwrite). Hand proof; `validHistory` is the boundary guard.

**SK1. Skyline miss.** `land(t, x)` is pure (no input mutation); when `x === null` or `|x − lastFloor| > 50`, returns a tower with `lives = max(0, lives − 1)`, `combo = 0`, unchanged `score/centers/floors`, `last = 'Miss'`. Offset exactly 50 is still built (strict `>`). Checked.

**SK2. Skyline hit.** Otherwise `floors' = [...floors, x]`, lives unchanged, perfect iff offset ≤ 5, `centers += [perfect]`, `combo' = perfect ? combo + 1 : 0`, `score' = score + (perfect ? 20 + min(10, combo·2) : 10)`, and `last` starts with `Perfect`/`Built` and includes the points. Checked with boundary 5/5.001/50/50.001.

**SK3. Tower sequence invariants.** Over 400 random drops: lives remain in 0..3 and never increase; score never decreases; centers ≤ floors.length − 1; floors length = 1 + built count; combo ≥ 0; `newTower()` shape is exactly `{score:0, lives:3, centers:0, combo:0, floors:[0], last:'Ready'}`. Checked.

**SK4. Skyline geometry.** `wind(seed, round) ∈ [−12, 12]`; `position(seed, round, elapsed) ∈ [−103, 103]` and finite for seeded values; `roundMs = 4000`, `floorWidth = 100`. Checked.

**SK5. Verdict.** `verdict(a, b)` compares score, then centers; higher wins, exact tie in both is `Draw`; antisymmetric when swapping towers. Checked.

**PA1–PA4 (server `Pairs`).** `pairs.ts` uses the same tower/round rules: at most two seats per room; room kind must match; reconnect tokens only attach to disconnected seats; rooms are deleted when the last member leaves or 15 s after close; rounds increment 0→19 and phase becomes `result` after round 19; `drop` is accepted only in `playing`, not paused, matching `round`/`start`, once per player, with `elapsed ∈ [0, 4150]` and `at ≤ roundMs`, clamping client `at` to at most 150 ms lag; a missing player rewinds/pauses and reconnect resumes. Hand proof from `handle`/`startRound`/`close`; `socialArcade.test.ts` drives a full 20-round room with pause/resume and checks both clients share state. **Note:** this is separate from the PvP room engine formalised in §12.

**C13.** `land(newTower(), NaN)` takes the hit branch: offset is NaN, `offset > 50` is false, so it returns `Built +10` with `floors = [0, NaN]`. The precondition is finite `x` or `null`; server `drop` validates `m.at` finite and computes finite positions, so normal play never passes NaN. Checked in *counterexample: a NaN tower coordinate…*.

## 7. Multiplayer PvP and Club — `multiplayer/*`, `server/roomCore.ts`, `server/clubCore.ts`

### Protocol and scene (`protocol.ts`, `pvpScene.ts`, `clubProtocol.ts`)

**MP1. Room codes.** `ROOM_CODE_LENGTH = 4`; alphabet has 32 chars excluding I, O, 0, 1. `normalizeRoomCode4` uppercases, strips non A–Z/0–9, slices to 4; result length ≤ 4 and normalisation is idempotent. `isValidRoomCode4` requires length 4 and every char in the alphabet; valid codes are fixed points of normalisation, but a normalised string can still be invalid (e.g. `IIII`). Checked.

**MP2. Client parser.** `parseClientMessage` accepts raw JSON strings up to 4096 chars or plain objects; validates each message's field types/ranges; normalises and validates join codes; enforces reconnect token length 4..64 when present; strips unknown fields in returned values; rejects non-objects, arrays, bad types, bad side/quality, oversized raw strings. Checked: *normalizes room codes…* and `protocol.test.ts`.

**MP3. Server parser.** `parseServerMessage` validates all message discriminants and field types, rejecting unknown `ShotQuality`/`MatchEndReason`, non-finite numbers, negative integers, non-array players, malformed shots, oversized strings; valid messages round-trip. Checked.

**MP4. Cross-field validation is not enforced.** `parseServerMessage` accepts empty room code/token, `room_state` with 7 players/duplicate roles, and `match_start` with `deadlineAt < contactAt` or `perfectWindowMs > deadlineAt − contactAt`. `parseClubServerMessage` accepts duplicate `playerId`s. The client timing cue and shuttle then trust those fields; a malformed shot with `perfectWindowMs = 500` and `deadlineAt = 0` cues `precise` at `serverNow = 100`. Server output is trusted input; if a parser is ever exposed to untrusted input it must add cross-field checks. Checked: *counterexample: cross-field validation…* (C14).

**MP5. Side mirrors.** `viewSide(side, host) = side`, `viewSide(side, guest) = opposite`, viewSide involution for both roles; `viewCornerX(side, guest) = −viewCornerX(side, host)`, host left = −2.25, right = +2.25. Checked.

**MP6. Shuttle curve.** For finite shot times, `pvpShuttlePoint` is finite and `y ≥ 0.1`; at `contactAt` in host view the point is at `(viewCornerX(side,'host'), PVP_CONTACT_Y, targetZ)` with `targetZ = PVP_NEAR_Z` if target is host else `PVP_FAR_Z`; the guest view mirrors x and z; the curve is continuous at `t = 1`; progress clamps to 1.15 with linear descent. Checked: *keeps sides involutive…*.

**MP7. Timing cue and countdown.** For a well-formed shot (`launchedAt ≤ contactAt ≤ deadlineAt`, `0 ≤ perfectWindowMs ≤ deadlineAt − contactAt`): cue is `closed` for null shot, wrong target, or `serverNow < launchedAt`; otherwise `precise ⇔ |now − contact| ≤ perfectWindowMs`, `open` when not precise and `|now − contact| ≤ deadlineAt − contactAt`, else `closed`; never open/precise after deadline. `pvpCountdownLabel`: null before start; positive remaining gives capped `ceil(remaining/1000)` from 1..5; remaining in `(−700, 0]` gives `'START!'`; ≤ −700 gives null. Checked over a 10 ms grid and boundaries. Depends on MP4 well-formedness.

**MP8. Club codes and names.** Club codes are 4–6 chars from the same alphabet; `normalizeClubCode` trims and uppercases; `normalizePlayerName` trims and NFC-normalises; `isValidPlayerName` requires 2..16 code points, at least one non-whitespace/non-default-ignorable char, and rejects control, surrogate and bidi-control chars. Parser keeps invalid names/codes so the engine returns field-specific errors. Checked: *validates club names…* and `clubProtocol.test.ts`.

**MP9. Club pose validation.** Parsed `club_state` requires finite bounded `x/z/yaw` (|x|,|z|≤1000, |yaw|≤1e6), boolean `moving`, action `idle|sipJuice`, optional non-negative safe-integer `sipSeq`; spoofed `playerId/name` are dropped. Checked.

**MP10. Club server snapshots.** `parseClubServerMessage` validates `club_joined` code, selfId presence among players, ≤ 8 valid players, `club_error` code/message shapes, player poses and state updates; unknown error codes pass through so the client can fall back to the server sentence, while malformed fields are rejected (leniency on duplicates in C14). Checked.

### PvP room engine (`server/roomCore.ts`)

**MR1. Room creation/join.** `create_room` produces a valid unique 4-char code, stores host slot, sends `room_created` + `room_state`; a second socket joins as guest; third gets `room_full`; two present players move `waiting → ready`, and a fresh joiner in a `finished` room resets it through `waiting → ready` (C19); `currentShot` is null while not playing; `getRoomCount` tracks live rooms. Checked: *starts from alternating first serves…*, *resets a finished room to let a newcomer ready into a new match (C19…)* and `pvp.integration.test.ts`.

**MR2. Match start and alternation.** `ready` with both connected and ready calls `startMatch`: both receive identical `match_start`; `firstTurn` alternates host → guest each match via `nextStarter`; `shotId = 1` targets `firstTurn`; `seed` odd/even chooses side; `streak = 0`; ready/rematch flags clear. While only one is ready no match starts. Checked + TLC `Alternation`.

**MR3. Swing accounting.** For the current target/connected shooter and matching shotId after `launchedAt`: quality is `perfect` when `|now − contact| ≤ perfectWindowMs`, `good` when within `goodWindow + networkCompensation`, else `early`/`late`, where `shotWindows(streak)` returns the shared `streakTimingWindows(streak).goodWindow` and `perfectWindowMs = shooterPerfectWindowMs(perfectWindow, perfectCompensation)`; the same rounded `perfectWindowMs` is used to grade and reported on every shot; good/perfect increment `streak`, increment `shotId`, switch target, set `nextShot` with `launchedAt = serverNow`, `contactAt = launchedAt + round(base * max(0.53, 0.93^streak))` clamped to `minShotFlightMs`, `deadlineAt = contactAt + goodWindow(streak) + networkCompensation`, `perfectWindowMs` as above, `from = pvpShuttlePoint(previous, 'host', serverNow)`; `side` is stored in host canonical coordinates via `viewSide`. Wrong shooter/shotId is ignored. Checked; TLC `ShotLifecycle` (shot exists iff playing).

**MR4. Match end and rematch.** A `swing` outside the good window (late after grace, or early) broadcasts `shot_result` with `nextShot: null` then ends the match for the opposite role with reason `miss`; timer expiry does the same as a miss; `finished` clears `currentShot`, resets ready/rematch on live slots; both players sending `rematch` restarts and flips starter; a single rematch does nothing. Checked + TLC.

**MR5. Disconnect, reconnect, cleanup.** `handleClose` keeps the slot in the room, marks `connected=false`, broadcasts state and starts a reconnect timer; rejoining with the matching token within grace clears the timer and resumes the same live `currentShot` without `match_start`; reconnect also calls the shared `maybeStartMatch` check, so it starts a match when both connected players are ready (`waiting`/`ready`) or both flagged rematch (`finished`); timeout removes the slot, ends a live match for the other player with `disconnect`, resets a non-playing room to `waiting`, and deletes the room when empty; leaving does the same; `handleClose` is idempotent per socket (worker forwards both `error` and `close`) because membership is removed on the first call. Checked: *starts from alternating first serves…*, *starts the match when a reconnect makes both connected players ready (C9…)*, *restarts the match when a reconnect completes both rematch flags (C10…)*; idempotence hand proof + worker routing test.

**MR6. TLA+-checked safety invariants (one room, MaxShot = 3, abstract grace timer).** Over all 330 reachable states (1600 generated, depth 17) TLC reports no error for `TypeOK`, `ConnectedExists` (`connected ⇒ present`), `SlotFlagsPresent` (`ready ∨ rematch ∨ pending ⇒ present`; removing a slot clears its own and the survivor's flags, matching `room.players[role] = null`), `ShotLifecycle` (`playing ⇔ shotId > 0`; live shot implies both slots + valid target; empty iff no slots), `FlagDiscipline` (no ready/rematch in playing; no ready in finished), `Alternation` (target is starter for odd shotId and other for even), `ReadyStartsMatch` (both present, connected and ready in `waiting`/`ready` implies `playing`), and `RematchStartsMatch` (both present, connected and rematch in `finished` implies `playing`). See §12 and `formal/README.md`. **Not covered by TLC:** token secrecy/validation, network timing, socket-to-room membership/cleanup (C18; resolved by the engine membership guard, outside this one-room model), client reconnect UI, liveness/fairness (only safety state predicates are checked); joining an existing `finished` room (C19) is reachable in the model via `Join` keeping `Finished`, but is not a named TLC invariant.

**C9 / C10 (resolved PvP liveness bugs).** Both were holes in `join_room`'s reconnect branch, which broadcast `room_state` and returned without re-checking whether the room should start:
- **C9 (was):** guest ready → guest disconnects → host ready → guest reconnects with token: both slots were present, connected and `ready = true` in state `ready`, but no `match_start` was sent; the room stayed stuck. TLC `ReadyStartsMatch` produced the symmetric trace.
- **C10 (was):** match ends → one player rematches → that player disconnects → the other rematches → first reconnects with token: state `finished` with both `connected` and `rematch = true`, no new match; TLC `RematchStartsMatch` gave the trace.

**Fixed:** `server/roomCore.ts` now has one `maybeStartMatch(room)` start check called from `ready`, `rematch` and the reconnect branch of `join_room`. It starts when both slots are connected and both are ready in `waiting`/`ready`, or both rematch in `finished`. The TLA+ model's `Reconnect` runs the same `ReadyToStart`/`StartMatchNext` check, and `ReadyStartsMatch` and `RematchStartsMatch` are checked as safe invariants in `PvpRoom.cfg` (TLC passes: 1600 generated, 330 distinct, depth 17). Checked by seeded engine properties *starts the match when a reconnect makes both connected players ready (C9…)* and *restarts the match when a reconnect completes both rematch flags (C10…)* (30 trials each, varying the reconnecting role, ready toggles, match finish path and whether the reconnecting player had flagged first). Reverting `server/roomCore.ts` to `7ea4a79` makes both tests fail (`expected [] to have a length of 1 but got +0` at `src/invariants.test.ts:1745` and `expected [ { type: 'match_start', …(6) } ] to have a length of 2 but got 1` at `src/invariants.test.ts:1821`).

**MR7. Self-join is rejected without detaching the member.** A socket already in a room that sends `join_room` for that same room code gets `error { code: 'already_in_room', message: 'You are already in this room.' }`, keeps its original seat, and does not trigger `detachSocketIfPresent`; the room stays in the map and other clients can still fill an open seat. The message is localized in `pvpServerErrorText` for both locales. Checked: seeded property *replies already_in_room and keeps a member in the room when they join their own code (C18)* (30 trials varying host/guest, lone/pair room, and omitted/own/mismatched reconnect token) and `src/serverMessages.test.ts`.

**MR8. Finished room reset on a fresh join (C19).** After a mid-match leave or reconnect timeout, `endMatch` leaves the survivor's room `finished`. When a brand-new player joins that code into the open seat, `join_room` clears the shot timer, `currentShot`, `streak` and both slots' `ready`/`rematch` flags, moves `finished → waiting → ready`, and keeps `nextStarter` so the new match alternates first serve. Both players can then ready into a new match. Checked: seeded property *resets a finished room to let a newcomer ready into a new match (C19)* (30 trials varying leaver host/guest, explicit leave vs timeout, stale survivor rematch flag, and ready order) and the TLA+ `Join` action now matches this reset.

**C18 (resolved) / C19 (resolved) PvP room bugs.**
- **C18 (was: self-join ghost room; resolved):** a lone host sent `join_room` for its own code without a reconnect token. `join_room` picked `openRole = 'guest'`, then `detachSocketIfPresent(socket)` removed the host, which deleted the now-empty room from `this.rooms`. The handler kept using the stale local `room` object, sent `room_joined` for the orphaned room, and `getRoomCount() === 0`; the host's later `ready` silently no-oped because `this.rooms.get` missed, and other clients got `room_not_found`. The same hole existed for a lone guest after the host left. **Fixed:** `join_room` now checks `this.socketMembership.get(socket)?.roomCode === room.code` right after finding the room and replies `error` with code `already_in_room` ("You are already in this room."), leaving membership, room state and the guest seat untouched. Reverting the guard to `d078f57` makes the seeded test fail with `expected undefined to match object { code: 'already_in_room', …(1) }` at `src/invariants.test.ts:1882`.
- **C19 (was: finished room accepts fresh joiners; resolved):** after a mid-match leave or reconnect timeout, `removePlayerFromRoom` called `endMatch` and left the survivor's room in `finished`; a brand-new player joining that code filled the open slot, but `join_room` only transitioned `waiting → ready`, so the room stayed `finished` and the newcomer's `ready` failed with `invalid_state`. The TLA+ `Join` action also kept `Finished`. **Fixed:** `join_room` now resets a `finished` room with both slots present back through `waiting → ready`, clearing stale ready/rematch flags, `currentShot`, shot timer and streak, and keeping `nextStarter`. The TLA+ `Join` action now resets `Finished` to `Ready` with `Nop` flags. Reverting `server/roomCore.ts` to `7d337d3` makes the seeded test fail with `expected { type: 'room_state', …(6) } to match object { state: 'ready', …(2) }` at `src/invariants.test.ts:1954`.

**C20 (resolved: PvP timing curve).** The PvP server used a linear local `streakWindows` (`170 − 7t`, `45 − 2t`) while the solo client narrowed hyperbolically; from streak 11 the 12th PvP shot had `deadlineAt − contactAt = 156` and `perfectWindowMs = 41` where `streakTimingWindows(11)` gives `{ goodWindow: 157.2727…, perfectWindow: 41.4210… }`, and the five window constants were duplicated in `server/roomCore.ts`. **Fixed:** `src/timingWindows.ts` (imports only `./game.ts`, so it stays Worker-safe) is the single source of `pressureStreakStart`, `goodWindowFloor`, `perfectWindowFloor`, `streakTimingWindows` and `shooterPerfectWindowMs(perfect, compensation) = max(0, round(perfect + compensation))`. `src/rally.ts` imports the curve names; `server/roomCore.ts` deletes its five constants and `streakWindows`, imports the curve, and routes all three call sites through `shotWindows(streak)`, whose rounded `perfectWindowMs` is both the grading threshold and the wire field on `NextShot`. Checked by the deterministic engine parity test *keeps the PvP server's timing windows identical to the solo curve (C20 resolved)*: server `deadlineAt − contactAt` equals `streakTimingWindows(11).goodWindow` exactly, reported `perfectWindowMs` equals `shooterPerfectWindowMs(...)`, and a swing at the rounded window grades `perfect` while one ms beyond grades `good` (tested at streak 20, where round 70 and floor 69 diverge). Reverting `server/roomCore.ts` to the linear `streakWindows` fails the parity test at streak 11 (`156` vs `157.2727…`); changing `Math.round` to `Math.floor` in `shooterPerfectWindowMs` fails the reported-equals-graded assertion at streak 20 (`69` vs `70`).

### Club room engine (`server/clubCore.ts`)

**MC1–MC4 (checked in `server/clubCore.test.ts` and `clubProtocol.test.ts`).** Membership is capped at 8; display names are validated and unique case-insensitively after NFC/trim; each member gets a distinct walkable arrival spot ≥ 1.5 m apart, reusing vacated spots; rooms survive creator leaves and are deleted after the last leave; reconnect with the right name + token reuses identity/pose, cancels the 15 s expiry, closes the previous socket without removing the member; expiry releases the name/position; each socket is limited to 25 messages per second (one rate-limit error at count 26, window resets after 1 s); poses are bounded and identity fields cannot be overwritten. Also `handleClose` is idempotent (membership removed first), and `remove` broadcasts before deleting an empty room from the map. Hand proof + tests listed; `multiplayer/club.integration.test.ts` covers WebSocket flow.

## 8. Sunset Catch, charms, journal and saves

### Fishing helpers (`fishing.hot.ts`, `fishing.ts`, `pond.hot.ts`)

**SC1. Stars.** `fishingStars` returns 0 below 500, 1 at 500–799, 2 at 800–1199, 3 at ≥ 1200 (thresholds 500/800/1200), monotone, NaN → 0. Checked: *keeps scores, orders…*.

**SC2. Orders, multiplier, frenzy.** `orderTarget`: giant 1, gold 2, otherwise 3; `orderProgress` counts the matching counters (`giant` sums all five giant counts, `combo` uses `bestCombo`); `fishingMultiplier`: 1 below combo 2, 1.5 at 2, 2 at ≥ 3; `frenzySeconds = max(0, ceil((frenzyUntil − elapsed)/1000))`, non-negative. Checked.

**SC3. Hook entry.** `hookEntry(x,y,dx,dy,r)`: 0 when starting inside the circle; `Infinity` when moving away (`x·dx+y·dy ≥ 0`) or missing; otherwise a root in `[0,1]` whose point lies on the circle boundary. Checked over 500 seeded cases.

**SC4. Puffer pulse.** `puffedAt` is true for puffer fish during 1150 ms of each 4000 ms cycle (`(elapsed + offset·550 + 4000) mod 4000 < 1150`), periodic with 4000 ms, false for non-puffer. Checked period/window samples; proof from modulo.

**SC5. Fish radii.** `fishingRadius` positive; minnow radius decays linearly by 8 px over 20 s then stays; puffer puffing enlarges radius ×1.55; explicit `fish.radius` wins; `hookRadius` without effects/voyage mark/magnet equals `fishingRadius`. Checked.

**SC6. Landing meter.** `fishingLandingPercent = floor(50·(min(1, pulled/goal) + min(1, cleanBeats/pullCount)))` is an integer in [0, 100]. Checked.

**SC7. Pull counts.** `pullCount(run)` defaults to 2 and stage pulls are ≥ 2; `fishingPullGoal` positive. Checked/hand proof.

**SC8. Stage definitions.** Every `pondRun(seed, festival, stage)` for stage 1..100 has a level, positive whole-second limit, at least one fish, valid metrics; out-of-range 101 throws. Checked. (Base free fishing uses stage 0 and skips this path.)

**SC9. Star times and precision.** `starTime` is a positive integer, `starTime(3) ≥ starTime(2)`; `precisionStars` is a non-negative integer; `pondCount ≥ 0`; `pondStars ∈ {0,1,2,3}`. Checked for all 100 stages.

**SC10. `pondStars` decision.** 0 when `!run.stage` or `pondCount < target`; otherwise 1 when `limit − elapsed < starTime(2)·1000`; else 2 + 1 when either `(left ≥ starTime(3)·1000 ∧ clean)` or `(precisionStars > 0 ∧ perfects ≥ precisionStars)`, where `clean = !lostGrip && !slips && !voyage?.errors`. Checked on stage 1 scenarios.

**SC11. Journal loader.** `readJournal` keeps only positive safe-integer counts for known species, arrays of length 12 and 3 for marks/daily, and safe non-negative day/medals/prisms; invalid entries become 0 without throwing. Checked: *keeps journal routes…*.

**SC12. Objectives.** Route objectives cover 12 distinct indices (4 spots × 3), value is clamped to `[0, target]`, `done ⇔ raw value ≥ target`; daily objectives are 3 and return 0/not-done for another day. Checked.

**SC13. `finishTrip`.** Pure (does not mutate input); adds species counts; increments prisms once if `rareCaught`; updates route marks as max per index for non-voyage runs only; resets daily array on a new day; after adding values increments medals only if tasks were not all done before and all are done after (at most one medal per day/call). Checked: *keeps journal routes…* and `fishingJournal.test.ts`.

**SC14. `fishLanded`.** Counts regular fish (sum of count excluding whale) excluding hazards/bonuses/visitors; voyage runs return `run.voyage.landings`. Checked in `fishingJournal.test.ts` and our trip test (9 regular fish).

**SC15. Adventure route.** `adventureRoute` has 84 unique ids in 1..100; `stageNumber(id)` is its 1-based index for route ids (0 for unknown), `areaOf(id) ∈ 0..11` (floor(index/7)) for route ids; `areas` has 12 entries; unknown id gives 0 / −1 (precondition id ∈ route). Checked.

**SC16. Rewards.** `rewardStages` has 25 entries, matching 25 charms; across unique reward stages `rewards(stage)` returns each charm id 1..25 exactly once; stage 100 grants both 24 and 25 (fixed duplicate reward source). `slotStages = [3,10,21]`; rings/rods tables have 7 rods and 12 pairs. Checked: *keeps the adventure route…*.

**SC17. Gear invariants.** `charmRanks` has 25 entries clamped to 0..3 through valid saves/awards (not clamped if caller passes out-of-range ranks); slot count = 0/1/2/3 by owned count 0, 1–2, 3–5, ≥6; `gear.ids` length = slots, no duplicate non-null ids, every equipped id is owned; `gilded` length = slots; `owned` count = unique owned; `rodCell ∈ {8,9,10,27,28,29,30}` and never equals `charmCell` of an equipped owned charm (all charm cells do not include 9,10,27–30; cell 8 is only used by rod when count = 0 so no owned id 9); `charmCell` injective for 1..25; `awardCharm` progression never downgrades stars; `autoEquip` returns same slot length, owned unique subset, without mutating input. Checked over the full progression; existing `fishingCharms.test.ts` exhaustive 2300 3-slot combinations and effect tests.

**SC18. Unlocking and playability.** `nextAdventure(emptyPond) = 1`; `canPlay(pond, id)` true only for route ids that are first or where the id or its previous route stage has stars; `nextAdventure` returns the first route stage with < 3 stars in order 0,1,2, and the last stage when all are 3; completing all route stages yields 3 stars and 25 maxed charm ranks. Checked: *keeps the adventure route…*.

**SC19. Stepping invariants.** While stepping `pondRun` across stages 1,2,6,17,34,100 with varied deltas 0–100 ms and casts: phase is in the 9-value union; `0 ≤ elapsed ≤ limit`; motion, score, distance, hook coordinates finite; score/distance/combo/cleanBeats/pulled non-negative; counts non-negative integers; while not done, `0 ≤ carry < 10` (the while loop drains 10 ms steps). Checked.

**SC20. Delta domain.** `stepFishing` first accumulates `max(0, delta)`; non-negative finite delta preserves SC19; **NaN delta** sets `carry = NaN`, after which every call fails the `carry >= 10` loop condition and the run freezes forever (C16). Checked in counterexample test. (Huge/Infinity delta would loop proportionally to `delta/10`; callers must pass a bounded finite frame delta.)

**SC21. Save loader.** `decode` (via `createFishingStore().init`) validates version 1/2, sanitises photos to whitelisted `data:image/jpeg;base64,` giant keys, pond to 100 entries in {0,1,2,3}, ranks 0..3, setup enum, best safe positive, records/festival through readers, journal through `readJournal`, and masks curios to 3 bits. Valid save round-trips; store writes are serialised and coalesce updates made during an in-flight save (`fishingSave.test.ts`). Corrupt negative masks, init-order and NaN step are C15/C16. Checked.

**C15 (damaged-save bitmasks).** `decode` uses `Number.isInteger(data.curios) ? data.curios & 7 : 0` and `readFestival` uses `Number.isInteger(saved?.album) ? saved.album & 31 : 0`. Since `-1 & 7 = 7` and `-1 & 31 = 31`, a damaged save with `curios: -1` or `album: -1` unlocks all three curios and all five album giants instead of sanitising to 0. Checked in *keeps the save loader bounded…*.

**C16 (store lifecycle and NaN step).** `update` before `init` sets `dirty` and calls `flush`, which returns because storage is not set; `init` then overwrites `state` from storage, so the pre-init update is silently lost and `pending()` stays false. Calling `init` on a store that already loaded once and failing (`load` throws / bad JSON) leaves the previous `storage` attached, so later updates still write to the old adapter. `stepFishing(run, NaN)` freezes the run (SC20). Checked in the same counterexample test.

## 9. Frame budget — `perf.ts`, `.hot.ts`

**P1. Governor.** `level` only increases up to 3; `onLevel` fires once per step; only after 60 consecutive EMA-slow frames; frames `≤ 0` or `> 500` ms are skipped; EMA stays between seen samples. Proof: counters/reset logic; checked *steps one level down…*.

**P2. Hot-path allocation ban.** `hot.test.ts` AST-scans every `**/*.hot.ts` (28 files at this commit: atmosphere, character, clubAvatars, courtMotion, festivalDock, fishing, fishingArt, fishingCharms, fishingShow, flight, giantShuttle, lagoon, lobbyCamera, mooredShip, outdoor, pond, pondArt, seaBreeze, shaderFx, social, tide, tunPose, voxelCatch, voxelParticles, voyage, voyageArt, voyageBoss, walkCamera) and fails on `new`, object/array literals, closures, nested functions/classes, template strings, spread inside function bodies. Scratch objects must be module scope. `docs/HOT-PATH.md` records the rule and the caveat that allocation absence is not a frame-time measurement.

**P3. Voxel particles.** Living particles have `y ≥ 0.03`; dead ones are parked at alpha 0 and y = −10; alive count equals enabled, unexpired particles; `dt` is clamped to 50 ms. Checked: *keeps voxel particles above the floor…*.

## 10. Controls, rewards, display

**J1. Joystick.** Knob offset length ≤ 48 px; magnitude ∈ [0, 1]; `active ⇔ magnitude > 0`; vector length = magnitude; no direction change by clamping. Checked for 500 seeded inputs.

**J2. World move.** `|(dx, dz)| = speed = min(1, |input|)`; forward `(0,1)` maps to camera forward; `heading = atan2(−dx, −dz)` matches movement; zero input returns speed 0 and camera heading. Checked.

**Q1. Grip.** `readGrip` returns only `original`/`lilac`, never throws; saved value beats legacy; legacy only grants `lilac` for `status === 'equipped'`; damaged/missing falls back to `original`. Checked: *keeps the grip…*.

**Q2. Trail palette.** `trailPaletteForGrip` returns `undefined` for missing/invalid hex; otherwise every rim/core channel ∈ [0, 1]. Checked.

**T1. Targets.** `broken`/`bonus` only from a hit on an offered chosen side; `wrong` from an unchosen side; `graze` from a non-regular target hit without perfect timing. Checked.

**T2. Target medals.** 4–6 Bronze, 7–8 Silver, ≥ 9 Gold; `needed` = next threshold − target count. Checked.

**D1. Display curves.** `smoothStep ∈ [0, 1]`, symmetric `f(t)+f(1−t)=1`, endpoints 0/1; `cameraBlend ∈ [0, 1]`; `presentationAge ≤ 260` (within 1e-9 float tolerance) with real time, equals elapsed with reduced motion. Checked.

**D2. Stroke phases.** `load/recover/swing/jump/jumpAtStrike ∈ [0, 1]`; `jump ≤ jumpAtStrike`; `miss` sign gives `swing = load = jump = 0`. Checked.

## 11. Counterexamples

| # | Witness | Verdict |
|---|---|---|
| **C1** | After hiding at 100 and showing at 500: `at(300) = −100`, `accepts(300) = false`. | `at(t)` is not a pure function of `t`: hidden time is subtracted even for timestamps before the hidden span. Clock is a monotone display clock; call only with non-decreasing timestamps. |
| **C2** | `resolveCourtGesture(18, 16)` is a swipe, `courtSwipeDirection(18)` is `undefined`. | Swipe uses total travel ≥ 24 px, not horizontal-only; the two helpers answer different questions. Not changed. |
| **C3** | `nightTargetForStreak(Infinity) = 0`. | Non-finite streak is treated as afternoon by `Number.isFinite` guard; unreachable via finite gameplay counts, would flip night back to day if true infinite streaks existed. |
| **C4** | At 30 % of the sip, `cupLift = 1.065` (peak 1.08). | Intentional 8 % cup overshoot; do not use `cupLift` as a clamped blend factor. |
| **C5** | `formatGateRecord(Infinity) = 'BEST STREAK ×Infinity'`. | Corrupt saved streak prints "Infinity"; guard/clamp at save boundary if untrusted. |
| **C6** | `constrain({x:10.08,z:22.5}, true)` → `(10.08, 22.65)` inside waiting bench; expanded map: `constrain({x:−27.6,z:17.17}, true)` → z 25.45 inside expanded festival prop; seeded fuzz finds 105/50,000 pockets. | Teleport/load can land inside an obstacle when projected into a narrow gap or against a region edge (push-out and clamp alternate). Normal walking steps are ≤ 0.285 m and never enter these gaps. Validate saved positions against `solids.open` after projection. |
| **C7** | `summarize(feeds, shots)` throws when `shots.length > feeds.length` (`feeds[index]` undefined). | Implicit equal-length pairing; callers must pair feeds and shots. |
| **C8** | `stepNightFactor` snaps when `|diff| ≤ 0.0005`, so a step can be 0.0005 even when `Δms/5200` is smaller. | Do not claim a strict per-step `≤ Δms/5200` bound for tiny Δms. |
| **C9** | PvP room: guest ready → guest close → host ready → guest reconnect token → `room_state` was `ready` with both connected & ready, no `match_start`. | **Resolved** (was a real liveness bug in `server/roomCore.ts` reconnect branch). The reconnect branch now calls `maybeStartMatch`; TLC `ReadyStartsMatch` holds; real engine property test *starts the match when a reconnect makes both connected players ready (C9…)*. |
| **C10** | PvP room: match finished → guest rematches → guest close → host rematches → guest reconnect token → `room_state` was `finished` with both connected & rematch true, no new match. | **Resolved** (was a real liveness bug; same reconnect gap). The reconnect branch now calls `maybeStartMatch`; TLC `RematchStartsMatch` holds; real engine property test *restarts the match when a reconnect completes both rematch flags (C10…)*. |
| **C11** | `canAfford({xu:4}, 4.9) = false` but `spend({xu:4}, 4.9) = {wallet:{xu:0}, ok:true}`. | `canAfford` compares unfloored price; `spend` floors price first. Shop prices are integers so UI path hides it; make `canAfford` floor/clamp the same way or reject fractional prices. |
| **C12** | `smashTap(0.6, NaN)` → `{hit:true, line:undefined}`; `beatTap(0.6, 0, NaN).line` undefined; `npcLine(npc, NaN)`/`randomWish(NaN)` undefined; `beatFinished(10)` → `{total:8, text:'10/8 nhịp'}`; `questProgress({step:99,done:false})` all ✓; `fishRingProgress(0,0)` NaN; `createWallet(NaN).xu` NaN. | Seeded counters are assumed finite integers; hit counts assumed 0..8; step assumed within 0..8; duration > 0; wallet input finite. Unreachable from normal loops but breaks the declared `string`/`number` contracts at untrusted boundaries. |
| **C13** | `land(newTower(), NaN)` → `{score:10, floors:[0, NaN], last:'Built +10'}`. | `NaN > 50` is false, so invalid coordinate takes the hit branch. Server `drop` validates finite `m.at`; validate at any new boundary. |
| **C14** | `parseServerMessage` accepts `roomCode:''`, `reconnectToken:''`, `room_state` with 7 players, `match_start` with `contactAt:50, launchedAt:100, deadlineAt:0, perfectWindowMs:500`; `pvpTimingCue(shot,'host',100)` returns `precise` past deadline; `parseClubServerMessage` accepts duplicate `playerId`s. | Parsers enforce per-field types but not cross-field invariants. Fine while only the trusted server feeds them; malformed input would break timing/cue assumptions. Add cross-field validation if exposed. |
| **C15** | Save `{curios:-1, festival:{album:-1,motor:false}}` decodes to `curios:7`, `album:31`; `readFestival('{"album":-1}')` → `{motor:false, album:31}`. | JavaScript bitmask on negative integers sets all bits, unlocking all curios/album giants from a damaged save. Require non-negative safe integer before masking. |
| **C16** | `store.update({best:5})` before `await store.init(adapter)` → after init `read().best = 0`, nothing saved; failed second `init` leaves old storage active and later updates written to it; `stepFishing(run, NaN)` sets `carry = NaN` and freezes the run permanently. | Init-before-update is an undocumented lifecycle precondition (and failed re-init does not disable writes); fishing step delta must be finite and bounded. |
| **C17** | `sectorAt(10, path, 0) = −1`; `countdownSeconds(100, 0) = Infinity`; mutating a custom track after first `trackLength` leaves stale cached length while `pointAt` reads new vertices; `pointAt(0, [])` throws; `finishEta` with `step ≤ 0` never terminates. | Implicit domains/caching preconditions in `grandPrix.ts`: non-empty immutable track arrays, `sectors ≥ 1`, `stepMs > 0`, `step > 0`. |
| **C18** | PvP room: lone host sends `join_room` for its own code → received `room_joined` as guest, `getRoomCount() === 0`; later `ready` was silently ignored and other clients got `room_not_found`. | **Resolved** (was a real bug in `server/roomCore.ts` `join_room`). The handler now rejects a member joining its own room with `already_in_room` before any detach; seeded engine property test *replies already_in_room and keeps a member in the room when they join their own code (C18)* and both-locale message test in `src/serverMessages.test.ts`. |
| **C19** | PvP room: mid-match leave or timeout left `state = 'finished'`; a fresh joiner filled the slot, received `room_state` with `state = 'finished'`, and `ready` failed with `invalid_state`. | **Resolved** (was a real bug in `server/roomCore.ts` `removePlayerFromRoom` / `join_room`). A fresh joiner now resets the finished room to waiting/ready with flags cleared; TLA+ `Join` resets `Finished` to `Ready`; seeded engine property test *resets a finished room to let a newcomer ready into a new match (C19…)*. |
| **C20** | PvP engine after 11 clean returns (`networkCompensationMs: 0`) gave the 12th shot `deadlineAt − contactAt = 156` and `perfectWindowMs = 41`, while `streakTimingWindows(11)` gives `{ goodWindow: 157.2727…, perfectWindow: 41.4210… }` (tier 1 at streak 10 agrees: 163/43). | **Resolved** (was a duplicated linear curve in `server/roomCore.ts`). Both sides now import `src/timingWindows.ts`; `shotWindows` rounds `perfectWindowMs` once and uses it for grading and reporting; deterministic engine parity test *keeps the PvP server's timing windows identical to the solo curve (C20 resolved)*. |

## 12. Formal verification — TLA+ PvP room model

- **Tool:** TLA+ tools v1.8.0 (`tla2tools.jar`, SHA-256 `b6cd3c35…68da6f7`), TLC model checker, Java 21.
- **Files:** `formal/PvpRoom.tla`, `formal/PvpRoom.cfg`, `formal/check.sh`, `formal/README.md`.
- **Command:** `bash formal/check.sh` (downloads the pinned jar into ignored `formal/.tla/` if absent).
- **Bounds and assumptions:** one room, two roles, `MaxShot = 3` (shotId/streak bounded by 3), reconnect grace timer abstracted as a nondeterministic `Timeout` enabled only while disconnected, reconnect token assumed valid, network/token secrecy and multi-room map not modeled.
- **Passed (all reachable states, 330 distinct / 1600 generated, depth 16):** `TypeOK`, `ConnectedExists`, `SlotFlagsPresent`, `ShotLifecycle`, `FlagDiscipline`, `Alternation`, `ReadyStartsMatch`, `RematchStartsMatch`. `Remove` clears `ready`/`rematch` for both roles, matching `room.players[role] = null`; the previous model left the removed slot's flags `TRUE` after `present'[r] = FALSE`, and `SlotFlagsPresent` fails on that model (43 states generated before the violation). `Reconnect` now runs the same `ReadyToStart`/`StartMatchNext` check as `SetReady` and `Rematch`, so the two former counterexamples are unreachable. `Join` now resets a `Finished` room with a survivor to `Ready` and clears both slots' ready/rematch flags (C19); the old `Join` kept `Finished`. C19 has no distinct named TLC invariant because a `Finished` room with both slots present is also a legitimate post-match state; it is checked by the seeded engine property in `src/invariants.test.ts`.
- **Previously failed, now proved (C9/C10):** `ReadyStartsMatch` (trace `NewRoom → Join(guest) → SetReady(host,TRUE) → Disconnect(host) → SetReady(guest,TRUE) → Reconnect(host)` was the C9 counterexample) and `RematchStartsMatch` (C10) are safe invariants in `PvpRoom.cfg`; both real engine properties are in `src/invariants.test.ts`.
- **Why TLA+:** event ordering in the room engine is where a plain unit test reached only one interleaving; TLC checks every interleaving in the bounded state space. Pure arithmetic modules use hand proofs plus exhaustive/seeded checks because they have no interleaving.
- **Sync commit:** `7d337d3` (base before the C19 fix). If `server/roomCore.ts` changes, update the action table in `formal/README.md` and re-run `bash formal/check.sh` before moving the commit forward.

## 13. Quick reference

| File | Invariants | Tests |
|---|---|---|
| `game.ts` | G1–G10 | *sorts every contact instant…*, *never scores more…*, *counts corners…*, *keeps every generated rally feed…* |
| `rally.ts` | R1–R22 | *adds exactly lastPointsDelta…*, *keeps clutchSave…*, *never ends the endless rally…*, *always terminates…*, *reports the streak…*, *stamps the exact miss reason…*, *narrows windows…*, *keeps the prediction floor…*, *holds the Fire Smash shuttle…*, *keeps every generated rally feed…*, *marks line calls…* |
| `timingWindows.ts` (shared by `rally.ts` and `server/roomCore.ts`) | R10, C20 resolved | *narrows windows…*, *keeps the PvP server's timing windows identical to the solo curve…* |
| `courtClock.ts` | K1–K4 | *subtracts hidden time only…*, *counterexample: at(t) is not a pure function…* |
| `courtGesture.ts` | S1–S3 | *returns exactly one outcome…*, *counterexample: a diagonal swipe…* |
| `feel.ts` | F1–F5 | *bounds near-miss freeze…* |
| `atmosphere.hot.ts` | A1–A5 | *bounds the night target…*, *resolves pointer modes…* |
| `outdoor.ts` | O1–O7 | *ramps lanterns monotonically…*, *keeps visitors on their own path…*, *overshoots the juice cup…*, *resolves pointer modes…* |
| `walkmap.ts` | W1–W15 | *always projects…*, *stands every prop…*, *opens the facade…*, *caps the camera…*, *raises the gangway…*, *keeps every walkable rect…*, *counterexample:… C6* |
| `walkCamera.hot.ts`, `lobbyCamera.hot.ts`, `inputMode.ts`, `courtMotion.hot.ts`, `seaBreeze.hot.ts` | V1–V7 | *covers the full ±π/2…*, *clips the ship rig…*, *resolves pointer modes…*, `lobbyCamera.test.ts`, `seaBreeze.test.ts` |
| `grandPrix.ts` | GP1–GP14 | *keeps the loop closed…*, *bounds slope…*, *rolls only on the stunt drop…*, *counterexample: zero sectors…* |
| `cityGame.ts` | CG1–CG13 | *keeps the wallet…*, *advances the quest…*, *clamps the timing ring…*, *counterexample: fractional price…* |
| `five.ts`, `skyline.ts`, `server/pairs.ts` | BG1–BG4, SK1–SK5, PA1–PA4 | *rejects illegal Five histories…*, *keeps Skyline towers…*, *counterexample: a NaN tower…*, `socialArcade.test.ts` |
| `multiplayer/protocol.ts`, `pvpScene.ts`, `clubProtocol.ts` | MP1–MP10 | *normalizes room codes…*, *keeps sides involutive…*, *validates club names…*, *counterexample: cross-field validation…*, `protocol.test.ts`, `clubProtocol.test.ts` |
| `server/roomCore.ts` | MR1–MR8, C9–C10 resolved, C18–C20 resolved | *starts from alternating first serves…*, *starts the match when a reconnect makes both connected players ready…*, *restarts the match when a reconnect completes both rematch flags…*, *replies already_in_room and keeps a member in the room when they join their own code…*, *resets a finished room to let a newcomer ready into a new match…*, *keeps the PvP server's timing windows identical to the solo curve…*, `serverMessages.test.ts`, `pvp.integration.test.ts`, **TLC** |
| `server/clubCore.ts` | MC1–MC4 | `server/clubCore.test.ts`, `club.integration.test.ts` |
| `fishing.hot.ts`, `fishing.ts`, `pond.hot.ts` | SC1–SC10, SC19–SC21 | *keeps scores, orders…*, *keeps pond targets…*, *keeps every fishing run…*, `fishing.test.ts`, `voyageBoss.test.ts` |
| `fishingJournal.ts`, `adventure.ts`, `fishingCharms.ts`, `fishingSave.ts` | SC11–SC21, C15–C16 | *keeps journal routes…*, *keeps the adventure route…*, *keeps the save loader bounded…*, `fishingJournal.test.ts`, `adventure.test.ts`, `fishingCharms.test.ts`, `fishingSave.test.ts` |
| `perf.ts`, `.hot.ts`, `voxelParticles.hot.ts` | P1–P3 | *steps one level down…*, `hot.test.ts`, *keeps voxel particles above the floor…* |
| `joystick.ts`, `grip.ts`, `targets.ts`, `highlight.ts`, `stroke.ts` | J1–J2, Q1–Q2, T1–T2, D1–D2 | *keeps the joystick knob…*, *keeps the grip…*, *awards targets…*, *mirrors smoothStep…* |

## 14. What remains outside this pass

- React UI state and event handlers (`App.tsx`, `SunsetCatch.tsx`, `FiveBoard.tsx`, `cityUi.tsx`, `ArcadeHub.tsx`) and DOM-only helpers (`fishingFrames.ts`).
- Scene-building geometry not reducible to tables: `court.ts`, `walkway.ts`, `lobby.ts`, `venue.ts`, `city.ts` mesh placement, Babylon materials/shaders; covered only where they consume the pure rules above and by existing `grandPrixLand.test.ts`/`underwaterTrack.test.ts`/`staticModuleModels.test.ts` checks.
- Audio scheduling (`audio.ts`), network transport/backoff timing and browser/device performance.
- Physical feel constants (court sizing, camera distances, arena visual heights) beyond the bounds listed here.
