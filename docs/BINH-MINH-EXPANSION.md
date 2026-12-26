# Bình Minh City II — Coin HUD, Per-Game Screens, City Expansion (PR 5)

> Branch: `feat/binh-minh-city` only (worktree `~/badminton-city`), PR #5.
> Builds on P0–P3 shipped at `2239584`. Wallet = existing Xu system
> (`src/cityGame.ts`, key `badminton-arcade.xu`, start 20). No court physics changes.

## 0. Verified starting point

- No "Square Fish" code exists in either repo tree — the reference is the
  user's external game: a persistent **total-coins counter** visible in every scene.
- Today Xu is only visible *inside shop sheets* (`city-xu` span in `cityUi.tsx`).
  There is no persistent wallet HUD anywhere.
- City land today: `x -82..-36.4` × `z 6..46` ≈ 45.6 × 40 m (~1,800 m²),
  regions/routing in `walkmap.ts` (`cityLand`, `regions.open`, `cityRoute`).
- Wallet state already lives in `App.tsx` (`wallet`, `handleSpend`, earn paths
  for quest/fishing) — the HUD is a rendering problem, not a data problem.

## 1. Coin HUD (the Square Fish pattern)

One persistent wallet pill, same position in every scene:

- **Placement:** top-right in the walking lobby, above the passport button;
  also inside every game session (race, fishing, kite) and — if cheap in
  `App.tsx` — on the badminton court HUD. Never hidden, never modal.
- **Content:** 🪙 icon + animated number. On change: floater `+5 Xu` (green,
  rises & fades) or `-1 Xu` (red, falls), number pulses/scales once.
  Delta computed from previous vs next `wallet.xu` (pure helper in
  `cityGame.ts`, e.g. `walletDelta(prev, next)`, unit-tested).
- **Tap target:** tapping the pill opens a tiny wallet sheet: balance,
  "earn by" hints (race, fishing, quest), lifetime earned if tracked cheaply.
  It is display-first; no shop inside it.
- All earn/spend paths (buy, eat, sip, wish, fishing, quest reward, race
  prize) must flow through the existing App handlers so the floater is truthful.

## 2. Per-game dedicated screens (the Badminton pattern)

Joining a game must feel like entering its own place, not a button in the
shared street. Pattern, applied to race / fishing / kite (and badminton
already behaves this way on the court):

1. **Entry card** (replaces the instant start): game icon + name, one-line
   goal, one-line controls, reward line ("Thắng: +30 Xu"), big **Chơi**
   button (52 px) + quiet "Để sau". Tapping the action pill opens the card
   for game stops; shops/food keep their sheets.
2. **Session chrome:** while a game runs, quest chip + passport hide;
   wallet pill stays (top-right); a game accent color + title chip appears
   top-left (e.g. race = teal "Đường đua xe lăn · Vòng 1/2", fishing =
   blue "Bờ sông"); the one big contextual control (Đạp / Câu / Thả diều
   timing) is thumb-sized at bottom-center.
3. **Result beat:** end-of-game card reuses the shop-sheet styling: place,
   time/catch, `+N Xu` floater ties into the wallet pill, **Chơi lại** /
   **Về phố** buttons. Returning restores street chrome exactly as it was.

Badminton note: the court already has a dedicated full-screen environment;
only add the wallet pill there if it mounts in `App.tsx` without touching
`court.ts` — otherwise report it as deferred, do not force it.

## 3. City UI upgrade (it is rudimentary today)

- **Top-left stack:** quest chip (existing) + passport button (existing),
  regrouped into one visual cluster; top-right: wallet pill (§1).
- **Bottom action bar** replaces the floating pill: full-width-ish rounded
  bar, zone color dot, bold verb ("Câu cá", "Nói chuyện", "Mua bánh mì…"),
  small place name under it. Same tap behaviour as today's pill.
- **Place banner:** gains the zone color dot so banner ↔ map ↔ signposts match.
- **Map sheet "Bản đồ Bình Minh"** (now necessary at 5× size): places grouped
  by zone (Ăn uống / Mua sắm / Vui chơi / Thiên nhiên), each row = zone dot +
  name + tagline. Tap row: auto-walk via the existing `route()` system to the
  stop's coordinates if reachable from the lobby's current travel plumbing;
  if that wiring is not reachable from `CityUi`, the row instead pulses the
  zone signpost/highlight — report which shipped. Never a dead row.
- Stops gain a `zone` field in `walkmap.ts` (`food | shop | play | nature |
  home | sport`); banner dot, action-bar dot, and map group share it.
  Existing stops keep working unchanged.

## 4. Expansion: ~5× the land, zoned districts

Target: extend west and north to roughly `x -170..-36` × `z -10..78`
(~134 × 88 m ≈ 6× today's 1,800 m²; exact rects are Game's to fit routing).
The old district (street/square/garden/nursing) stays byte-identical;
expansion is additive rects in `walkmap.ts` (`regions.open`, `citySolids`,
`cityRoute` land bounds) + new building calls in `city.ts`, reusing
`block()`/`person()`/`gymSign()` merged patterns. Perf rule: solid houses =
single blocks, stalls = few blocks each, trees capped; report added mesh
count per phase, keep it in the low hundreds total.

| Zone | Where | What's there / doable |
|---|---|---|
| Phố chợ (market street) | West end of main street | 4–5 stalls (fruit, flowers, hats, kẹo): buy sheets reuse grocery pattern; chị bán chè route extends through |
| Hồ công viên (park lake) | Lot 6, by the square (changed places with the circus tent on 2026-12-26) | Pond (visual water, not walkable), benches, picnic spots, second fishing point, ducks from existing club models if cheap |
| Phố ẩm thực (food street) | North avenue | Bánh mì cart, chè stall, nước mía stand — order/eat sheets reuse phở/café pattern, string lights, stools |
| Khu thể thao (sports corner) | North-west | Painted outdoor badminton half-court with DOM timing-ring smash practice, ping-pong table tap game, keeper NPC dialogue |
| Bến tàu nhỏ (small pier) | Far-west edge | Wooden pier (reuse bridge builder), boat prop, third fishing point, sunset bench |
| Vườn rau & hoa (allotments) | North-east, behind nursing home | Garden plots: pick rau/hoa (new stop, feeds a future quest step), watering-can tap animation (DOM toast) |
| Phố dân cư (residential lane) | West lane | 3 house fronts (solid), doorstep NPCs with chat lines, mailbox where the quest chip could "deliver" later |
| Quảng trường sự kiện (event square) | Lake side | Small stage platform; music-note rhythm taps → nearby NPCs get dance bubbles; notice board #2 |

Roads: main street extends west, one north avenue, back lane closes the loop
so no dead ends except pier/allotments. Junction signposts ("Chợ →", "Hồ →",
"Thể thao →") reuse `gymSign`. Gate beam stays the only beam.

## 5. Phases for Game (complete-or-report each)

- **P0 Coin HUD:** persistent wallet pill in lobby + race/fishing sessions,
  delta floaters/pulse via tested `walletDelta`, wallet sheet. Mount in
  court HUD only if zero-`court.ts`-touch.
- **P1 Per-game screens:** entry cards + session chrome + result card for
  race and fishing (kite keeps its toast, entry card optional); action-bar
  replaces pill; `zone` field on stops; banner dot.
- **P2 Expansion shell:** new land/road rects in `walkmap.ts`, pavement/road/
  signpost visuals, regions + routing verified (club↔far-west↔north loop),
  map sheet with all current + new zone rows (rows for later zones may point
  at their signposted area only once the zone exists — no dead rows).
- **P3 Zones wave 1:** market stalls (buy), food street (eat/drink),
  park lake + pier fishing points.
- **P4 Zones wave 2:** sports corner games, allotments, residential NPCs,
  event stage rhythm.

Hard rules: `feat/binh-minh-city` only; no `court.ts` physics/timing change;
existing district behaviour and tests stay green (139 + new); Vietnamese UI;
no per-frame allocations in loops; commit+push per completed phase as before.
Screenshots: Game has no browser — I will screenshot spawn/HUD/entry card and
report honestly; Game must still keep every phase test+build green.
