# Bình Minh City — Living City Concept (PR 5)

> For branch `feat/binh-minh-city` (PR #5) only. Not main, not `feat/ux-play-flow`.
> Goal: turn the existing street backdrop into a real, funny, explorable city:
> shops you can use, places with a reason to go, people with names and routines,
> small activities everywhere, and one gentle collection goal.
> UI/UX first: everything reachable in ≤2 taps, readable at phone size, no new controls.

## 1. What exists today (verified on `feat/binh-minh-city`)

- `src/city.ts` (~889 lines): paved district across the footbridge — street with
  crosswalk, back/east lanes, laundry lines, bridge with lamps, `KHU PHỐ BÌNH MINH` gate.
- 4 buildings: Tạp hoá, Quán phở Cô Mike, chung cư Sông Xanh (solid), Cà phê Sóng.
  Grocery/phở/cafe are hollow & enterable with simple interiors, shopkeeper/cook/barista
  standing still, 1 walker pacing inside each.
- Viện dưỡng lão Bình Minh (landmark, enterable lobby, ~8 static residents, 2 indoor walkers),
  square (gateway, fountain, notice board, pergola, flagpole), garden (hedges, flower
  clumps, wheelchair race loop `ĐƯỜNG ĐUA XE LĂN` + scoreboard, 2 waiting racers),
  north park behind the nursing home (mostly empty), bus shelter, scooter, trees.
- Interactions today: only 2 city stops in `lobby.ts`/`walkmap.ts` — `nursing` and
  the wheelchair `race` (tap "Đạp!" to boost, 2 laps vs 2 residents). Shops, square,
  garden, park are scenery. Nobody talks, nothing to buy/eat/collect.
- Reuse as-is: `block()` voxel builder + merged batches, `person()`/`walker()`,
  `gymSign()`, `paint()` materials, `cityStops`/`nearbyCityStop`, destination chip,
  action pill, walk regions/solids/portal routing in `walkmap.ts`.

## 2. The city in one sentence

**"Một ngày ở Bình Minh"** — you cross the bridge, eat, shop, chat, play, help
people, and collect a stamp from every place before sunset. The badminton club
is home; the city is where the day happens.

## 3. Places (keep the geometry, give each a job)

| Place | What you do there | Reward / funny beat |
|---|---|---|
| Tạp hoá (grocery) | Buy with **Xu Bình Minh**: nước cam, bánh mì, grip cầu lông, kẹo cho bà | Shopkeeper remembers you: rotating 1-line greetings, bulk-buy joke |
| Quán phở Cô Mike | Order: phở bò / gà / đặc biệt (pick a topping card → steam bowl appears → "Ăn" tap) while seated | Steam puff + "Ngon!" bubble; Cô Mike gossip line changes per order |
| Cà phê Sóng | Order nước / cà phê sữa; sip tap; window seat with laptop people + shop cat that follows you 5 steps | +1 temporary "Tỉnh táo" (3 min, shown as tiny pill) — cosmetic only |
| Quảng trường (square) | Notice board = **quest board** (see §5); fountain: toss a Xu, make a wish (random funny wish text) | Wish text pool, coin plip, splash blocks |
| Vườn + đường đua xe lăn | Existing race, now with Xu prize + rematch; flower beds you can pick 1 flower/day | Crowd cheer bubbles during race; flowers feed the nursing-home quest |
| Viện dưỡng lão | Visit residents: tap a person → dialogue card (2–3 short lines, rotating stories) | Deliver flower/phở → heart bubble, resident waves |
| Công viên phía bắc (north park) | Playground: swing (tap-tap rhythm), kite spot, chess table with ông Tư thinking bubble, bench picnic | Kite flies higher per good tap; ông Tư "chiếu tướng" gag |
| Bờ sông / cầu gỗ | Fishing spot: tap when the ring contracts (reuse court timing ring) | Catch = fish type + joke line; junk = a shoe, once |
| Bến xe buýt | "Đợi xe" tap → 3s funny wait (bus passes, doesn't stop, then stops) → fast-travel chip to club/city gate | Unlocks after first visit to the far end of the city |

Deliberately NOT building: traffic, interiors for chung cư, day/night cycle,
building interiors beyond the 3 shops + nursing lobby. The city is one compact
district (already mapped in `walkmap.ts`); density of things-to-do beats size.

## 4. People (named, moving, talkable)

Roster of ~12 using the existing `person()` builder (shirt/pants/skin/hair params).
Each NPC: name, 1-line personality, fixed waypoint loop (extend today's `walker`
from 1-axis pacing to a small waypoint list), chat lines (2 rotating), a home place.

- **Cô Mike** (phở) — gossips about whoever you ordered for.
- **Anh Tí** (tạp hoá) — sells you things, comments on your Xu balance.
- **Cà phê Sóng barista "Mây"** + 2 seated students (laptop, headphones), shop cat.
- **Ông Tư** (chess, north park) — waiting for an opponent; your tap = you "moved".
- **Bà Sáu + cụ Hùng** (nursing home) — storytellers; flower delivery targets.
- **Em Bin** (kid, playground) — chases a ball in a loop, asks you to kick it back (tap).
- **Chị bán chè** — pushes her cart along the street loop slowly (mobile waypoint NPC).
- **2 racers** already in garden + **1 dog** that trots between square and bridge.

Rules: labels show only when you are near (≤3 m, reuse destination-chip distance style),
chat bubble = ≤6 words above head, tapping the person (or the action pill when near)
opens the dialogue card. NPCs never block paths (their solids stay out of `citySolids`).

## 5. Gameplay: one gentle loop + stamps

> The daily quest and the stamp book were removed on 2027-01-01 (owner). The notice board keeps the wish. So were talking to people and the daily goals of badminton, fishing and the race.

**Currency — Xu Bình Minh** (persisted `localStorage`, key `badminton-arcade.xu`):
earn from race prize, quests, fishing, wish fountain refunds nothing (costs 1).
Spend in grocery/cafe/phở. Prices tiny (5–15 Xu); start balance 20. No loss states,
no timers that punish, nothing purchasable with real money.

**Quest chain "Một ngày ở Bình Minh"** (notice board, 5 steps, each = 1 place):
1. Mua bánh mì ở tạp hoá → 2. Mang bánh cho bà Sáu ở viện dưỡng lão →
3. Tưới/hái 1 hoa ở vườn → 4. Xem (hoặc đua) xe lăn 1 lượt → 5. Thả diều ở công viên.
Finish → stamp card complete + 50 Xu + confetti blocks at the square.
Quest UI: one chip under the destination chip ("🎯 Mang bánh cho bà Sáu · 12 m"),
auto-advances; board sheet lists steps with ✓. Repeatable daily flag resets the chain.

**Stamp passport ("Sổ Bình Minh")** — the collection goal: 8 stamps, 1 per place
(shop, eat, visit, race, garden flower, park kite, fish, wish). New sheet from the
top bar (book icon) or the notice board: grid of 8 slots, stamp pops in with scale
animation. This is the reason to visit everything, and it works forever (no fail state).

## 6. UI / UX spec (the part that must feel easy)

- **Map sheet "Phố Bình Minh"**: list of places (icon dot + name + distance m +
  chevron), tap row → destination chip auto-walks there (existing system).
  Locked/far places dimmed, never hidden. Open from: gate sign tap, notice board,
  or a map pin button in the lobby top bar.
- **City stops expand**: `cityStops` in `walkmap.ts` grows from {nursing, race} to all
  places, each `{ id, label, pill, tagline }`. The existing contextual **action pill**
  shows the place action ("Mua bánh mì", "Gọi phở", "Hái hoa", "Thả diều"…).
- **Place banner**: on entering a place bounds, small top-center banner with place
  name + ≤4-word tagline, fades after 2 s. One at a time, never blocks the view.
- **Dialogue card**: bottom sheet, speaker name + 1–2 lines + "Tiếp ▸" button (44 px).
  Dismissable, game keeps running behind it (walkers keep walking).
- **Shop sheet**: product cards (name, price in Xu, owned count), big tap targets,
  greyed-out when unaffordable with "Thiếu Xu" text — never a dead button.
- **Minigames reuse court language**: contracting timing ring (fishing, swing, kite)
  and tap-spam (race boost) already taught by the rally UI. Coach line ≤4 words.
- **Wayfinding**: existing signs/lamps stay; add 1 beam only at the city gate
  (reuse hall gate-beam pattern). No minimap — the list + chip is the map.
- All new sheets close with ✕ or swipe-down, pause nothing except a race in progress.

## 7. Implementation phases (for Game, on PR 5)

- **P0 — base**: separate worktree/branch state for `feat/binh-minh-city` (do not
  touch the dirty `feat/ux-play-flow` tree); add `docs/BINH-MINH-CITY.md` (this file);
  baseline test+build green; extend `cityStops` data model + pure helpers
  (`src/cityGame.ts`: Xu wallet, quest chain, stamps — all pure, unit-tested)
  without changing existing stop behaviour.
- **P1 — usable shops**: grocery shop sheet + Xu display, phở order/eat, cafe order;
  action pills + place banners for the 3 shops; shopkeeper dialogue lines in sheets.
- **P2 — people & quest**: waypoint walkers + near labels + chat bubbles + dialogue
  card; notice-board quest chain (§5) + stamp passport sheet; nursing-home visits.
- **P3 — play**: kite, swing, fishing, fountain wish, bus fast-travel; race Xu prize;
  polish. Screenshots required: street with banner, shop sheet, phở seated,
  dialogue with NPC, garden kite/fishing HUD, map sheet, passport sheet.
  390×844 portrait + one landscape. Tests: `cityGame` pure logic (wallet, quest
  advance, stamp idempotence, daily reset) + walkmap stop tests still green.

Hard rules: reuse `block()`/`person()`/sign/merge patterns and the existing
walk routing; no physics or court changes; no per-frame allocations in NPC loops;
new meshes merged/batched like the rest of `city.ts`; keep draw calls flat
(report before/after if unsure). Vietnamese UI text, matching the game.
