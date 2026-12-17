# Wheelchair Race · Kart-style gameplay, experience and animation plan

Proposal dated 16/12/2026 on `main` at `e9f062b`. No game code changed yet. This plan covers what a lap *plays* like: driving, rivals, items, modes, feedback, audio and animation. It takes ideas from *Mario Kart* and adapts them to Bình Minh: elders racing wheelchairs through the city, friendly rather than violent. Visual readability work stays in [wheelchair-race-visual-polish.md](wheelchair-race-visual-polish.md) and is not repeated here; where the two touch, this plan says so.

## 1. What the race is today (read from the code)

| Area | Today | Source |
|---|---|---|
| Format | One lap of 749 m, 3 racers (player + 2 bots), about 80 s | `laps = 1`, `racers` in `src/city.ts` |
| Speed | Player target 9 m/s × slope; boost × 1.35 while held, **no limit or cost** | `stepDrive` |
| Bots | Fixed pace 8.3 and 8.7 m/s with sine wander, sine lane, dodge rocks. They ignore the player. | `npcSpeeds`, `stepDrive` |
| Steering | Auto-throttle, lateral offset only; corners push the chair outward | `driftLat` in `src/grandPrix.ts` |
| Mistakes | Touching the edge or a rock **stops the chair dead** until the player steers back | `nextEdgeStuck`, `rockBlocks` |
| Coins | 50 Xu on the line, picked when `|lat| < 0.8`. They pay out but do nothing in the race. | `stepDrive` |
| Contact | Racers pass through each other | none |
| Audio | Only the underwater muffle. No engine, boost, coin, countdown or finish sounds. | `src/audio.ts` |
| Modes | One race, one track, one difficulty. Best lap/total in `badminton-arcade.gp-best`. | `App.tsx` |
| Feel already present | Push-arm animation, rolling wheels, barrel roll, dive, boost trail, confetti, FOV kick, pause clock | `raceView.hot.ts`, `raceFx.hot.ts` |

**Main gaps against a kart racer:**

1. **No decisions.** Boost is free and unlimited, so the best play is to hold it all race. Nothing rewards a good line or punishes a lazy one except the two stop-dead cases.
2. **Mistakes feel bad.** A full stop on every edge or rock touch is the harshest penalty in the genre. Mario Kart slows, wobbles or spins you, and you keep rolling.
3. **Rivals are scenery.** Bots never react, block, draft, bump or catch up, so position changes carry no drama.
4. **No moment-to-moment reward loop.** Coins, corners and crests give no speed, sound or flourish.
5. **One race, no reason to replay** beyond a best time.

**Bug to fix first (already noted in the visual plan, §4):** `App.tsx` earns 1 Xu per pickup through `setRaceCoinListener(earnXu)`, then pays `racePrizeFor(result)`, which is `racePrize + coins` again. Coins are paid twice. `stepDrive` also calls `resetCoins()` when the finish lap rolls over, before `finishRace` reads `coinsCollected`. Any change to coins below depends on this being fixed with a wallet ledger test.

## 2. Design pillars

- **One thumb, easy to start, deep to master.** The stick stays the only control on touch (steer + push up). Every new skill (drift, trick, rocket start) must work on the stick and the keyboard, and be optional for finishing.
- **Keep rolling.** Mistakes cost speed and time, never a dead stop. A beginner should finish every race.
- **Rivals have names and moods.** The elders of Bình Minh race with personality, and every overtake shows.
- **Friendly chaos.** Items tease and nudge (tea, kites, shuttlecocks, a bell). Nothing reads as an attack.
- **Bình Minh first.** Use the city's own things: the tea stall, kites, the badminton club, the sea, the lighthouse.

## 3. Mario Kart ideas mapped to the wheelchair race

| Mario Kart | Bình Minh version | Why it helps |
|---|---|---|
| Rocket start | **Push-off start:** push the stick up on "2" (window 0.25 s) for a 1 s surge; too early wobbles for 0.5 s | A skill moment in the countdown |
| Drift + mini-turbo | **Carve:** hold a steer through a corner past a threshold; sparks grow blue → orange → pink; release for a 0.5 / 1.0 / 1.5 s push boost | Turns corners into decisions; replaces free boost |
| Dash panels | **Tailwind strips** (painted chevrons) on long straights and the beach ramp | Line choice, safe speed source |
| Trick on ramp | **Wheelie trick** at roller crests and the dive: flick the stick up in the air window for a small boost and a cheer | Uses the existing crests and splash |
| Coins raise top speed | **Xu raise top speed** +1% each, cap 10; a bump or rock drops 2 | Coins matter during the race, not only after |
| Slipstream | **Draft** behind a rival for 1.2 s: wind lines, then +10% for 1 s | Overtakes become something you set up |
| Item boxes | **Gift lanterns** in rows of 3–4 across the road, refill after 3 s | Comeback and drama |
| Position-weighted items | Back of the pack gets stronger items | Keeps 3rd place close |
| Bumping | Side contact pushes both chairs apart; lighter rivals move more | Racers feel solid |
| Smart steering | **Steady hands** assist: soft pull from edges and rocks, no carve sparks | Accessibility, ties in with reduced motion |
| Lakitu | Not needed: the chair never leaves the ribbon | — |
| Cups and classes | **Festival cups** of 3 races on track variants; three paces | Replay value without new tracks |
| Time Trial ghost | Local ghost of your best run | Personal-best chase, no backend |
| Podium | Elders on the arena podium, cheering crowd | A real ending |

**Items (Forma models required by AGENTS.md §4; each needs `.forma`, spec, GLB, mapping, test and fallback):**

| Item | Effect | Weighted toward |
|---|---|---|
| Iced tea thermos | 1 boost (×3 thermos for last place) | All places |
| Shuttlecock | Thrown forward along the line; the first chair hit wobbles 0.8 s, loses 30% speed | 1st–2nd |
| Mango peel | Dropped behind; a chair that rolls over it wobbles 0.6 s | 1st |
| Kite tow | 3 s auto-steered tow at +35%, ignores rocks | 3rd only, not in the final 15% of the lap |
| Bicycle bell | Rings: rivals within 4 m ahead shuffle aside; also clears one incoming shuttlecock | 1st–2nd |
| Lucky Xu pouch | +3 Xu toward top speed | All places |

Item rules live in pure code: deterministic seeded roll (`rallySeed` style) per pickup and place, so tests can assert the table.

## 4. Gameplay changes in detail

### 4.1 Speed model (pure, `src/grandPrix.ts` or a new `src/raceRules.ts`)

- `topSpeed = 9 × slope × (1 + 0.01 × xuCount) × paceClass`.
- **Boost becomes a resource.** Hold-to-boost is removed. Boost comes from: push-off start, carve release, tailwind strips, wheelie tricks, draft, thermos. Push-up on the stick now means *wheelie/trick* in the air and *push-off* at the start; elsewhere it does nothing. Keyboard: Space/W same.
- All boosts are timed windows on the shared `RaceClock` (`boostUntil` already exists and is shifted on pause) and stack by extending, not multiplying.
- **Edge:** replace stop-dead with a rumble zone (last 0.45 m): speed target × 0.7, chair shake, kerb sound, and a soft wall that slides the chair along it. Keep `nextEdgeStuck` behind the "Classic" setting only if the owner wants it; default off.
- **Rocks:** hitting one is a 0.6 s wobble (chair spins 30° and back), speed drops to 35%, and the chair is pushed to the open side. No more wedged state. The rock stays a real cost: about 1.2 s lost.

### 4.2 Carve (drift)

- Starts when steer stays above 0.7 for 0.35 s at speed > 6 m/s. While carving, the chair holds a tighter inside line (`driftLat` kick reduced), leans into the turn, and charges.
- Charge levels at 0.6 / 1.2 / 2.0 s → blue / orange / pink sparks from the inside wheel. Releasing the steer fires the push boost for that level. Hitting the edge or a rock cancels the charge.
- On the stick: steering hard and holding it is the whole input, so it stays one-thumb.

### 4.3 Rivals

- Grid of **6** (player + 5 elders), each a named character with colour, jersey number and a trait: steady line, late braker, item lover, drafter, rookie. Draw-call budget: measure at 6 racers on Q0–Q2 before committing; fall back to 4 if p95 grows over 5% (visual plan §5 budget).
- Bot driving: follow a racing line with per-bot lane preference, carve on marked corners, take items and use them by simple rules (thermos on straights, shuttlecock when someone is 3–12 m ahead, peel when someone is close behind).
- **Rubber band, gently:** bots more than 25 m ahead ease to 96% pace; bots more than 25 m behind get 104%. Never visible as teleporting.
- **Contact:** lateral push when two chairs overlap in `s` (1.1 m) and `lat` (0.7 m): both pushed apart by 0.25 m/frame scaled by speed difference; no stop.
- **Reactions:** a speech bubble or emote on being passed, hit or winning (reuses the city's bubble system).

### 4.4 Track additions (no route change)

- Gift lantern rows at 4 points: after the start climb, the shop street, before the spiral, the seabed hairpin.
- Tailwind strips on the long east straight, the top of the spiral exit and the beach ramp.
- Trick windows at the four west-skyline crests and the splashdown.
- An optional inside shortcut on the seabed hairpin, only with a boost (a gap between two coral clumps). Validate with `validateTrackPath` and `grandPrixLand.test.ts`.
- Keep all 11 rocks; the visual plan's warning markers (§3 B) apply.

### 4.5 Modes and progression

| Mode | Content |
|---|---|
| Quick race | Today's race with the new rules, 6 racers |
| Festival cup | 3 races: *Dawn* (normal), *Lantern night* (night lighting, more lanterns), *Mirror* (track mirrored or reversed if geometry allows; otherwise *Sea breeze*: 2 laps). Points 10/8/6/4/3/2; trophy cup and stamp in Sổ Bình Minh |
| Time trial | No bots, 3 thermos, local ghost of the best run stored as sampled `(s, lat)` every 0.1 s in `badminton-arcade.gp-ghost` |
| Pace classes | *Stroll* (0.85), *Brisk* (1.0), *Express* (1.15), unlocked by winning the cup on the class below |
| Daily challenge | Seeded goal (e.g. "finish with 10 Xu", "3 pink carves") with a small Xu prize |
| Online 1v1 race | Later (P3). Reuse the room server in `server/`; only after the solo rules are stable |

Rewards: Xu buy chair parts (wheel rims, cushions, flags, bells) shown on the player's chair. Appearance from Character Studio drives the player racer's colours where it can.

## 5. Experience, presentation and animation

### 5.1 Race flow

1. **Entry card:** mode, class, cup progress, best time, ghost toggle.
2. **Intro flyover** (3 s, skippable, skipped in reduced motion): camera sweeps the arena grid, racer names pop over heads.
3. **Countdown** synced to start lights, beeps on 3-2-1, push-off window shown as a ring on the stick.
4. **Race:** HUD below.
5. **Final stretch:** music speeds up when the leader passes 85% of the lap; "Final stretch!" banner.
6. **Finish:** player crosses the line (visual plan §3 G single line), slow-motion 0.6 s, confetti, place stamp.
7. **Podium** (3 s): top 3 on the arena podium, crowd cheer, then the result card with place, time, best, Xu and prize, each shown once.

### 5.2 HUD (extends `src/RaceHud.tsx`; respects the visual plan's top-row layout)

- Big place number bottom-right in the player's colour, with a pop when it changes.
- Item slot top-left (roulette spin 0.8 s when a lantern is hit). Tap the slot or press E/Shift to use; on touch it sits by the stick thumb.
- Xu counter with a 10-pip top-speed bar.
- Carve spark meter as a coloured ring around the chair's shadow, not a HUD bar.
- Lap progress strip keeps all racer dots, colour-coded.
- Incoming-item warning: an arrow at the bottom edge when a shuttlecock is behind you.
- All copy in `src/i18n.ts` (EN + VI). All controls 44 px minimum.

### 5.3 Animation (rigged parts in `makeRacer`; pose math in `raceView.hot.ts`, allocation-free)

| Moment | Animation |
|---|---|
| Push-off | Deep double push, front casters lift 5° |
| Normal drive | Existing push cycle; stroke rate follows speed |
| Carve | Torso leans 15° in, inside hand drags on the rim, outside arm pushes; sparks from inside wheel |
| Boost | Short wheelie, scarf/hair ribbon trails, speed lines at screen edges (off in reduced motion) |
| Trick | Wheelie spin or arms-up pose in the air, landing squash 0.1 s |
| Wobble (rock, peel, shuttlecock) | 30° yaw shake, hat tilts, dizzy stars 0.6 s |
| Rumble edge | Chair vibrates at 12 Hz, small dust puffs |
| Draft | Wind streak lines around the chair |
| Pass / passed | Wave, thumbs-up or shaking fist (kind) |
| Finish | Both arms up, hat throw for 1st; clap for 2nd–3rd |
| Podium | Bow, wave, confetti |

Arm lengths stay fixed (AGENTS.md §3 C, `stroke.test.ts`); only rotate joints.

### 5.4 Audio (new race section in `src/audio.ts`, synthesized like the existing `layer` voices)

- Wheel roll loop pitched by speed; kerb rumble; rock thud; carve squeal rising with charge; boost whoosh per level; coin ding (pitch rises with combo); lantern roulette ticks; item sounds (bell, shuttle swish, peel squish); countdown beeps and GO horn; crowd swell at overtakes and finish; final-stretch tempo change; splash and the existing underwater muffle.
- Respects the mute setting and audio unlock.

### 5.5 Camera

- Kick back 0.4 m and widen FOV within `raceFovMax` on boost (already capped).
- Lean the camera 3–5° into carves; none in reduced motion.
- Rear glance: hold a key / two-finger touch to look back 1 s.
- Keep the visual plan's §3 C camera work as the base.

## 6. Phases, estimates, acceptance

Estimates are person-days for one developer, code plus tuning. Do the visual plan's P0 (readability) before or alongside phase K1, since carving and items need a road the player can read.

### K0 · Wallet fix and baseline · 0.5–1 day
- Fix the double coin payout and the early `resetCoins()`. Add a wallet ledger test (finish, quit, cross line 0, replay).
- Record baseline: lap time distribution of 5 test runs, p95 frame time at 390 × 844 Q0–Q2.
- **Done when** wallet total after a race equals pickups + place prize exactly once.

### K1 · Driving feel · 3–4 days
- Speed model, resource boost, push-off start, carve with three levels, soft edge and rock wobble, Xu top speed, tailwind strips, wheelie tricks.
- Animations: push-off, carve lean, wobble, wheelie, landing. Sparks in `raceFx.hot.ts`.
- Race audio core: roll, kerb, thud, carve, boost, coin, countdown.
- Pure rules with unit tests (carve charge timing, boost stacking, wobble duration, coin cap, push-off window).
- **Done when** a new player finishes every attempt without a dead stop; a skilled run (carves + start + tricks) is at least 8% faster than holding straight; boost cannot be held all race; `npm test`, `npm run build`, `git diff --check` pass.

### K2 · Rivals · 2–3 days
- 6-racer grid (or 4 after perf check), named elders, racing line, bot carving, gentle rubber band, chair contact, reactions, draft.
- **Done when** finishing places vary across 10 runs of a fixed skill script, the player is overtaken and overtakes at least twice in a typical run, and p95 stays within 5% of K0.

### K3 · Items · 3–4 days
- Gift lanterns, 6 items as Forma models with fallbacks, seeded position-weighted roll, item slot HUD, bot item use, incoming warning, item sounds.
- **Done when** every item has a test for its effect and its table weight, lanterns respawn, and a 3rd-place player gets a catch-up item in at least 60% of rolls.

### K4 · Presentation · 2–3 days
- Intro flyover, final stretch music and banner, slow-mo finish, podium, result card cleanup (with visual plan §3 G), place-change pop, rear glance, camera carve lean.
- **Done when** the whole flow plays in EN and VI at 390 × 844, 360 × 640, 844 × 390 and desktop; reduced motion skips flyover, slow-mo and camera lean.

### K5 · Modes and progression · 3–4 days
- Festival cup (3 variants), pace classes, time trial with local ghost, daily challenge, chair parts shop, cup stamps.
- **Done when** cup points and unlocks persist in `localStorage`, ghost replays within 0.2 m of the recorded line, and a corrupted save falls back cleanly (parse tests like `parseBestTime`).

### K6 · Online 1v1 race (optional) · 4–6 days
- Room server message for race state, inputs at 12–20 Hz, server-authoritative finish order. Plan in its own doc first, like [shared-club-multiplayer.md](shared-club-multiplayer.md).

**Total:** K0–K5 about **14–19 days**; with K6 about 18–25 days. Review play-feel after K1 before spending on K2–K5: if carving is not fun on touch, retune before adding items.

## 7. Engineering rules for every phase

- Pure rules (speed, carve, items, rubber band, cup points, ghost format) have no Babylon or DOM imports and have Vitest tests.
- Per-frame code goes in `*.hot.ts` with module-scope scratch; `hot.test.ts` must pass.
- Every new item, lantern, strip, podium and chair part uses Forma with `.forma`, spec, GLB, mapping, coverage test and a procedural fallback; run `python3 scripts/export-forma-models.py src/assets` and `node scripts/verify-forma-models.mjs`.
- Static track additions join the existing merged batches (`fillersMerged`, `raceTrim`); dynamic items use thin instances or a small pool.
- Copy lives in `src/i18n.ts`, both locales.
- Measure p95 frame time before and after each phase on the same device and quality level; the visual plan's 5% budget applies.

## 8. Open questions for the owner

1. Remove the stop-dead edge rule entirely, or keep it as a "Classic" option?
2. Is a grid of 6 racers wanted, or keep 3 for the "race with the elders" feel?
3. Are thrown items (shuttlecock, mango peel) acceptable in tone, or keep only self-boost items?
4. Should Festival cup variants reuse the one track (night, mirror, 2 laps), or is a second track wanted later?
5. Is online racing in scope this quarter?

## 9. Limits of this review

Written from reading `src/grandPrix.ts`, `src/city.ts`, `src/RaceHud.tsx`, `src/App.tsx`, `src/audio.ts`, `src/raceView.hot.ts` and the two earlier race plans. The race was not played or profiled for this plan; lap time (~80 s) is estimated from 749 m at about 9 m/s. Speed figures above are starting values for tuning, not tested results.
