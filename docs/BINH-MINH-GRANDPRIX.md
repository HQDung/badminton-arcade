# Bình Minh Grand Prix — City-Crossing Wheelchair Race Track (PR 5)

> Branch `feat/binh-minh-city` only. Replaces the garden-loop race
> (`raceTrack` 6.5×6 m rectangle, tap-to-boost) with a real driving track
> through the whole city, ground-level in places, sky-bridges elsewhere —
> the "Minecraft boat race" feel in the user's screenshots: long ribbons,
> elevated sections over water/land, hairpins, chase camera, WASD/arrows.

## 0. What exists (verified)

- `raceTrack` in `walkmap.ts`: tiny garden rectangle (hx 3.25, hz 3.0).
- `city.ts`: `makeRacer` ×3, `poseRacer` moves racers parametrically
  (`angle = start - elapsed/finish × laps × 2π`), `boostRace()` shaves the
  player's finish time, `startRace()` returns `RaceResult {seconds, place, total}`.
- `lobby.ts`: during a race the camera orbits the garden track (~line 419);
  `walkway.ts` re-exports `startRace`/`boostRace`.
- Player avatar does not drive; there is no steering, no speed, no lap timing.

## 1. The track: one loop, ~500 m, 2 laps, city-crossing

Closed loop, start/finish on the square straight in front of the existing
garden gate (keeps today's race stop/entry point). Waypoints are
`(x, z, y)` — y is road height; ramps are just interpolated segments:

| # | Point | Feature |
|---|---|---|
| 1 | (-58, 22, 0) | Start/finish straight, gantry (existing garden gate area) |
| 2 | (-70, 28, 0) | Sweeping left past nursing-home front |
| 3 | (-64, 40, 1.5) | Ramp up north-west |
| 4 | (-78, 52, 5) | **Sky bridge** over north park (roller-coaster high section) |
| 5 | (-110, 58, 6) | High straight above park-lake zone (expansion P2/P3 land) |
| 6 | (-140, 52, 4) | Descending S-curve into market street |
| 7 | (-158, 40, 2) | Hairpin at the far-west market end |
| 8 | (-150, 18, 0) | Downhill south avenue (fast) |
| 9 | (-118, 12, 0) | Food-street ground straight (crowds both sides) |
| 10 | (-98, 18, 3) | Ramp up past sports corner |
| 11 | (-84, 30, 6) | **Sky bridge back** over the city street/bridge approach |
| 12 | (-68, 34, 3) | Descent over the square |
| 13 | (-58, 28, 0) | Final corner onto the start straight |

Exact numbers are Game's to tune against the P2 expansion rects, but:
closed loop, ≥4 elevated sections (y 3–6) on pillars, ≥1 hairpin,
≥1 downhill fast section, start straight stays at the garden/square so the
existing race stop and entry card keep working. Track width 3 m.
Ground sections sit on/above pavement (walkable crossings stay open —
pedestrians walk *under* elevated parts; pillars/gantry posts join
`citySolids`, nothing else blocks walking).

## 2. Track data + pure helpers (new `src/grandPrix.ts`)

- `grandPrixPath`: ordered `{x,z,y}` points above; closed loop.
- `trackLength(path)`, `pointAt(path, s)` → `{x,y,z,yaw,segT}` with arc-length
  parameterisation + elevation interpolation; `checkpoints` at fixed
  fractions (4 sectors: start, sky bridge, hairpin, home straight).
- `racePrize(place)` pure: 1st 30 Xu, 2nd 18, 3rd 10.
- Unit tests: length 400–900 m, `pointAt` wraps/clamps, yaw flips correctly
  at the hairpin, elevation at waypoints matches y, checkpoints monotonic.
No Babylon imports in this file.

## 3. Track geometry (`city.ts`, reusing block/merge patterns)

- Ribbon: slab blocks every ~2 m along the path, width 3, following y;
  colour by zone (stone in old district, timber/asphalt accents west).
- Elevated (y>1): low edge rails both sides like the screenshots, pillars
  every ~6 m down to y=0 (or water), cross-braces optional if cheap.
- Start gantry (bigger version of today's), checkpoint arches ×3 with
  sector signs (`gymSign`), corner flags/bunting, chequered start line.
- **Coin pickups:** rows of small gold blocks along the racing line
  (~40–60 coins/lap), collected when the player passes (hide + floater via
  the coin HUD). First lap vs second lap resets.
- Old garden loop tarmac/hedges: remove the painted loop from the garden
  (keep hedges/flowers); garden becomes the GP paddock: bench, prize board.
- Mesh budget: report added mesh/draw count; keep slabs merged via the
  existing `extra`/batch pattern, coins as one merged mesh with per-coin
  hide by scaling the collector's own markers if needed (no per-frame allocs).

## 4. Driving session (replaces tap-to-boost)

- **Controls (the screenshot-3 layout):** ◀ ▶ pads bottom-left/right (≥56 px),
  boost button bottom-centre; keyboard A/D/WASD/arrows also work.
  Steering moves lateral offset across the 3 m width.
- **Motion:** player has arc-distance `s` + lateral offset. Auto-throttle
  ~8 m/s; slope adds/subtracts speed (downhill noticeably faster);
  boost drains a meter (refill slow + at checkpoints); hitting the edge
  rail (|offset| > width) clamps, slows, screen-edge rumble toast.
- **NPC racers:** the 2 existing residents run the same `pointAt(s)` with
  fixed lane offsets and mild rubber-banding (±5% pace toward the player),
  so positions stay contestable. Place = order by total `s` at finish.
- **Race format:** 2 laps. Sector times at checkpoints (toast on cross),
  lap banner (Vòng 1/2 → Vòng cuối), live position chip (Hạng 1/3…),
  progress bar top-centre with 3 racer dots.
- **Camera (screenshot-1/2 feel):** chase cam behind the player's racer
  along the path tangent, slight FOV kick on boost; replaces the orbit cam
  during GP only. Walking camera restored untouched on exit.
- **Session chrome** (from the pending P1 work): entry card first
  ("Bình Minh Grand Prix — 2 vòng xuyên thành phố · ◀ ▶ lái, giữ Đạp! để
  tăng tốc · Vô địch +30 Xu"), quest/passport hidden in-session, coin pill
  visible; result card: place, total time, best lap, coins collected,
  `+N Xu` prize (floater ties to pill), Chơi lại / Về phố.
- **Persistence:** best lap + best total in localStorage
  (`badminton-arcade.gp-best`), shown on the entry card ("Kỷ lục: …").
- `RaceResult` gains optional `bestLap`, `coins`; keep `seconds/place/total`
  compatible for existing callers/tests.

## 5. Phases (Game, complete-or-report each, after P1 fishing entry/session)

- **GP1 Data:** `grandPrix.ts` path + helpers + tests; `walkmap.ts` exports
  (keep old `raceTrack` export working or migrate all callers in the same
  commit). No visuals yet.
- **GP2 Geometry:** ribbon/rails/pillars/gantries/checkpoint arches/coins
  in `city.ts`; remove garden loop paint; paddock dressing; solids updated.
  Screenshot-able: spawn view shows start straight + sky bridge behind.
- **GP3 Driving:** controls, chase cam, slope/boost/edge physics, NPC pace,
  laps/sectors/position/progress bar, entry card + session chrome + result
  card integrated with the P1 session pattern; exit restores walk camera.
- **GP4 Polish:** crowd bubbles at gantry/food street, finish confetti
  (simple block burst or DOM), best-time persistence, coin reset per lap,
  kerb-rumble tuning pass.

Sequencing with the expansion: GP2 elevated sections can land on pillars
before P2 shell zoning; ground sections in the west/north need the P2 land
rects — coordinate so GP2 lands after or alongside P2 shell, never onto
void. If GP must wait for P2, say so and do P2 shell first; do not fake
ground track over the sea.

Hard rules: `feat/binh-minh-city` only; no badminton court physics/timing
changes; no per-frame allocations in the drive loop; Vietnamese UI;
140 existing tests stay green + new GP tests.
