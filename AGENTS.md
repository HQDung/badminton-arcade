# AGENTS.md — Shared Context for Badminton Arcade

This file gives any contributor's AI coding agent the exact shared context, architecture rules, and quality gates used on **Badminton Arcade**.

## 1. Project Identity & Direction

- **Project:** Badminton Arcade (`https://github.com/HQDung/badminton-arcade`, Cloudflare deployment: `https://badminton-arcade.badminton-arcade.workers.dev/`).
- **Language:**
  - Communicate concisely with the owner/contributors in **Vietnamese** (unless they prompt in another language).
  - **In-game UI copy** is **English** by default and **Vietnamese** when the player picks it in the Language setting. All copy lives in `src/i18n.ts`, and `document.documentElement.lang` follows the chosen locale (`index.html` starts at `lang="en"`).
  - Code identifiers, file names, and technical comments are in English.
- **Product Vision & Inspiration:**
  - Inspired by *Chợ MacLife*: a living 3D club space with interactive stations and shortcuts into activities.
  - **Mobile-first, one-handed 3D badminton arcade** ("mở link là vào"): opens in the outdoor plaza, with a walkable 3D club and a court menu for singles vs **Kiki** or online 1vs1.
  - The client supports solo play and online 1vs1. Solo preferences and progress use `localStorage` keys prefixed with `badminton-arcade.*`. Multiplayer uses a WebSocket room server (`server/`) and a Cloudflare Worker with a Durable Object (`worker/`, `wrangler.jsonc`). Do not expand scope beyond the assigned task.

## 2. Tech Stack

- **TypeScript `^6.0.3`** (`strict: true`, `ES2022`, `moduleResolution: Bundler`)
- **Babylon.js `^9.38.0`** (`@babylonjs/core`, `@babylonjs/loaders`) — WebGL renderer with tree-shaken submodule imports
- **React `^19.3.1` + React DOM `^19.3.1`** — HUD, touch/pointer controls, overlays, accessibility
- **Vite `^8.4.0`** — dev server and production bundler
- **Multiplayer:** Node.js `ws` server for local play; Cloudflare Worker and Durable Object for hosted rooms.
- **Vitest `^5.1.2`** — unit tests, AST hot-path checks, and Babylon `NullEngine` rig/stroke tests
- **3D Pipeline:** Forma (`forma-3d@0.4.2`) for `.forma` → `.glb` props/architecture; optional Python 3 + Pillow (`scripts/prepare-zinnia.py`) for licensed character packing

## 3. Architecture & Non-Negotiable Code Rules

### A. Strict Layer Separation (Pure Logic vs. 3D Renderer vs. React UI)
1. **Pure Gameplay & Math (`src/*.ts`, no Babylon/DOM imports):**
   - Modules like `game.ts`, `rally.ts`, `feel.ts`, `stroke.ts`, `courtGesture.ts`, `courtClock.ts`, `joystick.ts`, `walkmap.ts`, `outdoor.ts`, `grip.ts`, `perf.ts` hold deterministic, seeded (`rallySeed = 73129`), monotonic-clock rules and math.
   - Keep pure rules decoupled from `Scene`, `Mesh`, and `window`/`document` so Vitest tests run fast and deterministically.
2. **3D Babylon Layer (`court.ts`, `lobby.ts`, `gym.ts`, `venue.ts`, `courtyard.ts`, `walkway.ts`, `sunsetSky.ts`, `courtArchitecture.ts`, `athlete.ts`, `shuttle.ts`, `shuttleFire.ts`, etc.):**
   - Always use **tree-shaken ES imports** (`@babylonjs/core/Maths/math.vector`, etc.), never import from the `@babylonjs/core` root barrel.
   - Scene uses right-handed coordinates (`scene.useRightHandedSystem = true`).
   - `Engine` intentionally uses `adaptToDeviceRatio: false` and sets its own sharpness: up to 2 render pixels per CSS pixel (`sharpSteps` in `src/perf.ts`; DOM UI uses native DPR).
   - Automatic performance governor (`src/perf.ts`) first gives up sharpness, down to 1 render pixel per CSS pixel, when smoothed frame time stays above `22 ms` for `60` frames; then it steps quality down (levels `1..3`) above `33 ms`. It never steps back up in-session.
3. **React UI Layer (`App.tsx`, `ShotReview.tsx`):**
   - Keeps per-frame state inside Babylon (`court.ts`) and updates React via callbacks/events (`onRally`, `onTimingWindow`, `onGuide`, `onFinish`, etc.).

### B. Zero-Allocation Hot-Path Rule (`*.hot.ts`) — Enforced by CI/Tests
Read `docs/HOT-PATH.md` and `src/hot.test.ts` before touching the render loop:
- Code executed per-frame inside `engine.runRenderLoop` must live in `*.hot.ts` (currently `src/voxelParticles.hot.ts`, `src/atmosphere.hot.ts`).
- **Inside functions in `*.hot.ts`, ALL allocations are banned** and enforced by AST inspection in `src/hot.test.ts`:
  - Banned inside functions: `new`, `{ ... }` object literals, `[ ... ]` array literals, `() =>` arrow functions, function expressions/declarations, classes, template strings (`` `...${...}` ``), and spread (`...`).
- Pre-allocate scratch vectors, matrices, colors, and typed arrays at **module scope**, then mutate in-place (`set`, `setAll`, `copyFromFloats`, etc.).
- Event-driven allocations (spawning bursts, starting effects) belong in non-hot `.ts` files that pass primitives into `.hot.ts`.

### C. Character Rigs, Court Symmetry & Fallbacks
- Singles court geometry & lanes are mirror-symmetric (`receiveSpacing = 2.02`, `contactSpacing = 2.25`, `baseline = 6.68`, `singlesSideline = 2.58` in `src/rally.ts`).
- Rigid block character arms (Zinnia, Kiki, Bruno, procedural athletes): **never stretch `arm.scaling.y`**; rotate the shoulder cleanly and lean torso if needed (verified by `src/stroke.test.ts`).
- Every lazily loaded 3D asset (`.glb`, `.glb.gz`, Forma stall/architecture modules, Plumberry characters) **must keep a procedural Babylon fallback** so the game still works if an asset is missing or slow to load.

### See-Through Scenery & Camera (one rule for every object)
- **Whatever stands between the camera and the walker turns see-through as a whole**, together with everything attached to it: banner, sign, lamp, flags, awning. This is one shared effect (`src/seeThrough.ts`, `src/seeThrough.hot.ts`, `src/sceneObjects.ts`); never write a special case for a single gate or building.
- **New static scenery in the lobby scene must join it:** blocks merged in `walkway.ts`/`city.ts`, props in `clubProps.ts` and modules loaded by `loadStaticModules` join by themselves; anything else calls `adoptThings(scene, meshes)` before it is first drawn.
- **Gates, walls and canopies never move the camera.** The angle and distance stay as the player set them.
- **Rooms with a roof keep their roof.** In every building of `cityEnterables` (`inRoofedRoom`) the camera comes closer and stays under the ceiling, while the walls around still turn see-through. Add new rooms to `cityEnterables`; do not write a camera rule for one room.

### The Look (one style for every object, read `docs/LOOK.md` first)
Every feature that adds or changes anything visible in 3D must follow [docs/LOOK.md](docs/LOOK.md). In short:
- **People are joined blocks, everything else is smooth.** Every person is square with flat planes and smooth round edges, in one piece, made with `src/blockShapes.ts` and `src/squareShapes.ts` (`docs/LOOK.md`, section 3, "People").
- **Real, smooth shapes.** Shape each thing as what it is, however small. No voxels, stacked boxes, stepped roofs or box-shaped plants, animals, fruit or tools. A box with eased edges is only for things that are boxes in life.
- **One light.** Call `flatWorld()` before a scene makes materials, and make materials with `geometry.paint`. No new lit shader, gloss, rim light or pixel texture.
- **The game's own colours**, natural proportions, and the same HUD, controls, layout, sizes and collision as before.
- **Reuse first:** `src/itemShapes.ts`, `src/sceneryShapes.ts`, `src/peopleShapes.ts`, `src/cityShapes.ts`, `src/clubShapes.ts`, `src/safariShapes.ts`, `src/playerShapes.ts`, `src/roundShapes.ts`, and for people `src/blockShapes.ts`; model files come from `scripts/soft/` and load from a `soft/` folder.
- **Look at it close up** in the running game, day and night, beside the old version or the approved sample, before reporting it done. Say what is still in the old style.
- **Keep the world light:** build scenery inside `forTheWorld`, cut big merged meshes with `cutIntoCells`, and switch far groups off (`docs/LOOK.md`, section 6).
- **Characters are joined square blocks** with smooth round edges, one colour of hair and every detail of the original. Scenery, things and animals keep their real smooth shape.
- **Screens have no frames** (`docs/LOOK.md`, section 8): popups open through `Sheet`, icons are drawn, words come from `src/i18n.ts` and `src/i18n.vi.ts`, and no existing control is removed or moved.
- **Start with the table in section 0 of `docs/LOOK.md`:** it says for each kind of thing which rules apply and which test stops you.
- `src/look.test.ts` and `src/lookRules.test.ts` must pass. A new model goes on one of the lists in `lookRules.test.ts`. Lower the counts when you replace something old; never raise them to get a change through.
- **Write new rules down:** when the owner gives a new rule or a fix teaches one, add it to `docs/LOOK.md` or this file in the same change.

### Safari Pace (`pacing` in `src/safariKinds.ts`)
- **One hunt at a time:** one predator, or one pride of lions. It leaves after about two scratches, and the next hunt waits 26 to 38 seconds.
- **Calm at the gate:** no hunt for 25 seconds after coming in and nobody races the car for 15. At most two animals run beside a car at once; the others graze and only step out of its way.
- **One hunt for show in each quiet while:** about 7 seconds in, a single predator goes for the car with every sound and gesture. The car takes no scratch, no push, no spin, no snow and no slowing down (`mock`; `stepSafari` puts the car back as it was). Never on foot.
- **A quick run is never broken off:** while a trip to a picked place (`safari.run` on foot, `drive.goal` by car) is on, no animal hunts, rides, visits, performs, sprays or offers a car swap, and the car takes no scratch, push or slowdown (`quickRun` in `safariSim.hot.ts`). New animal behaviours must check it.
- **Changing cars is a way out:** it is offered only when the other car can take clearly more than what is left of the current one. The hunters stay with the old car and the new one takes no harm for 35 seconds.
- **Three cars, one feel** (`cars`): jeep, buggy and volt steer alike and cruise at 9, 9.5 and 10. The dearer two are clearly faster only while a key is held or the stick is pushed (`rush`: 9.9, 11.5, 13.5).
- **Everything is paid for on each visit** (`Pass` in `src/safariKinds.ts`): ticket, running shoes, cars and goods are all gone once the visitor is out through the boom again, after a full lap, or back in the city after a reload. Turning round on the bridge before the island costs nothing. Running shoes are a ride like the cars, the cheapest one, never one of the goods.
- **New predators and tricks go through these numbers.** Car armour (6 to 18) is tuned to them, so change them together.
- The two round buttons for changing cars carry no key letters; the Y and X keys still work.

### The Old Gate and the House (`docs/superpowers/specs/2026-12-26-zombie-house-design.md`)
- **Where things are:** the gate and its bridge in the city are `src/gateLayout.ts` and `src/farGate.ts`; the other world is laid out in `src/otherSide.ts` (every wall, door, piece of furniture, way and place comes from there) and built in `src/games/zombie-door/rendering/otherStage.ts`; the rules of the fight are in `src/games/zombie-door/gameplay/`. Hearts are in `src/friends.ts`, words of all 77 friends in `src/friendCopy.*.ts`, the plants of the park in `src/parkStage.ts`, the book in `src/FriendBook.tsx`.
- **The arch is quite clear.** From afar one sees the sea through it. The other world shows only inside the arch, and only to whoever steps up to it; round the arch it stays this world until one steps through, and then the old world melts away within a third of a second (`src/gatePortal.hot.ts`): it never lingers round the arch while one walks on. The picture of the other world is taken once in a frame and never by its material (`isRenderTarget` is off), and everything slow is done while the walker is still on the bridge (`ahead`). No haze, no picture, no figure in it. A trip picked on the map ends on the stones right before it (`gateArrival`), where the other world already shows faintly.
- **The other side is walked like the city:** same view, same steering, same HUD. The player sets friends up and they fight by themselves; the player may fight too, or leave the house. Nothing comes until the bell is rung.
- **Stepping through goes straight to the current level**, in the calm before it. The list of levels opens only by its button, its pin on the map or the table. Walking out gives up the round that is on and nothing else: the level and the friends wait (`resume` in `houseGuard.ts`).
- **Friends stand anywhere, so every skill works in a circle round its friend** (`reachOf` in `guard.ts`), never along a line that has to be aimed: a definite number of metres, nobody touched beyond it, the same number in the friend's words. Whatever is thrown goes by itself for the zombie nearest to its friend, and may go on to the next (banana); what cannot be aimed, like fire, fills the whole circle (chilli). The circle lies on the ground while one is being placed and when one stands beside a friend in the calm. Skills still differ from one another.
- **It has a map of its own, used like the city map** (`src/overMap.ts`, `src/overScenery.ts`, `src/OverAtlas.tsx`), opened by the radar or the menu, with the city map one tap away. It is drawn from `otherSide.ts`; a new area there needs its name in `i18n`, a middle in `overMap.ts` and an `over-…` item from `scripts/map-items`. The way it draws is the way one walks.
- **Levels lie on one long map** (`src/games/zombie-door/ui/LevelMap.tsx`), read from the bottom up: each chặng is a map with its own scenery, the first one wrapped by the house. A held level draws the golden way on to the next; a map that is not open, or not built, lies under clouds; friends of the chặng stand beside its levels. Every place on it is in `levelPath.ts`, and `scripts/level-map` draws the picture from the same numbers: change both together.
- **Every level of a map comes another way** (`ways` and `free` in `levels.ts`): the first level has the fewest ways, every one after it all of them (owner, 2026-12-30: a later level is never left at as few), and it grows harder by its crowd. What one sees is the level's own map: only the ways it uses are paved, drawn on the map and the radar, and only the places along them are marked and pay light (`wayOpen`, `placeOpen` in `guard.ts`). A way the level never comes by is shut for good, in the scene, for whoever walks and on both maps (`src/shutWays.ts`): the garden wall runs on and the doors of that wing are closed, an alley is fenced off, trees and rocks grow where it lay, and what would be guarded there is gone. A new map says what shuts each of its ways. The last has none: each zombie wanders to the gate by a route of its own (`gameplay/roam.ts`), another one each time, at most `farthest` metres. Nothing there may look like a way: no paving (`paths` in `stageKit.ts`), no arrows, no marks, no lines on the map or the radar, and words say so before it starts.
- **Nothing opens over a film or a fight:** news (a newly opened map of friends) waits for the calm after the tour, and over there it closes back into the zombie map, never into the city map (`houseQuiet` in `App.tsx`).
- **One round in a level, never waves** (`pace` and `lineUp` in `guard.ts`): zombies keep coming, loosely at first, then all at once, then nobody for a breath, and so on. `rushes` in `levels.ts` says how often (1 to 4, more in the later levels of a map), `gap` how close, `crowd` who. The strong ones come in the rushes, the chief last of all. After a rush friends wake, skills counted by the rush are whole again, nests rise and every place still held pays (`breathe`); wind, nests and the ways of the market turn there too.
- **Three levels in every map, never more** (owner, 2026-12-30; `levelsEach` in `src/friends.ts`): the last level of map n is level 3n. An idea that would be a fourth level gets a map of its own, with scenery, a tool and a break of its own. When level numbers change, saves are carried over (`renumber` in `save/doorSave.ts`), and the picture of the level map is drawn again.
- **The last level of a map breaks what the map was** (`docs/superpowers/specs/2026-12-29-zombie-ways-by-level-design.md`, "Three bold ideas"). Taking the ways away is not enough: whoever stands there must see at once that it is another place and where friends belong. Level 3 lies in ruins (`src/brokenGarden.ts`, `broken` in `levels.ts`): walls and wings are down, they come from every side, three places round the gate are held (`brokenAreas` in `otherSide.ts`), and two arcs round it show where friends stand well while one sets up. Every new map gets a break as bold, and never the same one as the map before.
- **Level 6, the street full of holes** (`gameplay/holes.ts`, `holes` in `levels.ts`): there are no ways, zombies climb out of holes in packs of five. The hole about to open wears a green ring that draws in, an arrow and a count in words, for long enough to move a friend there (`warn`). Each map breaks in its own way; the ones to come are listed in the design doc.
- **The burst dam, last level of the flooded park** (`src/flood.ts`, `dam` in `levels.ts`, `rendering/damStage.ts`; owner, 2026-12-30): the water comes nearer after each rush but the last and swallows the ground. A bright line shows where it will end, and for twelve seconds before (`floodWarn`) the ground lights up, words count down and an arrow hangs over everybody it will reach. Two mounds with a place to hold, and the ground before the gate, always stay dry: water never takes a place. Whoever stands in it goes home with all their light; on a lily pad one floats. Only in this level and in the storm of level 30 can a friend be lifted and put down elsewhere during the fight, unless a zombie is close (then the button swings). Find the level by its flag, never by its number.
- **One press to begin, then no button.** `Start` begins the round, and no count or button comes after it; a word says that zombies are coming and another when each rush begins. A held level leads straight on to the next, on its next map when it has one.
- **Rings never lie over one another in the lesson:** the plots stand 2.15 m to each side of the way (a reach of 3 m still covers it) and 7.5 m before the lamp (`goodSpot`), and over a plot only the circle of the friend in hand is drawn. `firstSteps.test.ts` measures it.
- **The top right row has one order:** light (or Xu), language, menu, with `?` right under the menu. The round stands in the middle of the screen as one bar that fills with gold as zombies fall, with a zombie's head as its knob; no dots on it, no number or picture beside it. No icons count anything else: a word says it when a place falls and how many are left. Whatever goes left of the language button starts at `--hud-after` (`src/hud.css`), never at a number of its own.
- **A friend stands before a level starts** (`needsFriend` in `guard.ts`): until one who fights is placed there is no Start. The friends button glows where it always stands, never a second button elsewhere. Whom to take and where to put them is the player's choice: nothing in a level points at a card or a spot. Only the lesson does, by a plot with a white rim, the same friend standing on it faintly and chevrons that point into it (`goodSpot`: before a place to hold, between it and the zombies, never behind it). Never when the light pays for nobody, so that nobody is stuck.
- **One hint at a time, beside the thing it is about** (`focusOf` in `GuardHud.tsx`): until level 1 has been held the next button glows with a few words by it. Everything else is explained on one page behind `?` (`GuardHelp.tsx`), with the pictures and colours of the game; a new sign or button gets its line there.
- **A lesson before the first level** (`gameplay/demo.hot.ts`): seven short steps with the real rules, on an empty map of its own (map 0, `practice` in `src/otherMaps.ts`: one straight way, one place to hold and the gate, no house). A newcomer walks through the gate straight onto it. One night lies over all of it, equally dark from the first step to the last, and one thing at a time is lit: a button (`sceneOf` in `ui/Lesson.tsx`) or, in the world, whom a lamp falls on (`rendering/lessonLight.ts`). Every other button fades and is shut; eight words or so stand beside the light and the way out is always lit. The place to hold is shown by the camera itself (`look` 4), for it may lie behind whoever reads. What has just been pointed at never goes out before it is done: the plot stays lit, a little softer, while the friend is held over it. It begins some six metres in from the gate, never right at it, once the camera is through the arch as well. The gate is shut until the lesson is over (`closed`): whoever runs back to hold it stays in the lesson and reads why, and Skip is the way out. E and Space press whatever is lit (`ui/houseKey.ts`), so a key does all a finger can. The steps end in a crowd nobody can hold, which is watched and not played: the walker's controls go, one shot (`look` 3 in `houseLook.hot.ts`) goes along with whoever is ahead, from before them round to behind them at the arch, words say there is nothing to do and then that the place is being torn down, and when it falls they all flood the gate; then the full film of the flood with nobody bitten for good (a red word says that it is real in the game), and a card of tips. Going on from it, played or skipped, tours the map. It opens by itself on every visit through the gate until level 1 is held (owner, 2026-12-30), can be skipped and played again from `?`, and keeps, earns and bites nothing. A new rule every player needs gets its step there. A sign never lies on whom it is about: an arrow at a zombie is red and hangs clear above its head, those that lead the way lie flat on the ground and end before it, and the signs of a place to put a friend are never used for a zombie.
- **Every level is toured** (`houseLook.hot.ts`; owner, 2026-12-30: each level is a map of its own), each time it is laid out: chosen, gone on to, or played again after a loss. Walking out and back into the level that waits does not show it again (`toured` in `houseGuard.ts`). It is one unbroken shot from above, with no zombie in it. It rises behind the walker until the whole map is seen while every way is painted from its far end to the gate, comes down past each place to hold (row by row from the farthest towards the gate, each row from left to right; owner, 2026-12-30), rounds to the gate and goes home, one short line for each. The camera never stops on the way and keeps its speed at every stop; a slow device flies it too (only the reduced-motion setting cuts it into stills). The view never turns round. Nothing may hide a place or the gate: what stands before a place turns see-through, the thing to guard stays solid and clear of arrows, and what stands behind the gate goes away (`behind` in `stageKit.ts`). Look at every stop of a new map. It can be skipped from the top row and seen again from `?`. The fight and the walker wait while the camera is away.
- **A bitten place reddens the edge of the screen** at once and arrows run to it; the edge is fuller when one falls. In a level the camera leaves the player only when it is lost: it follows the whole crowd into the arch, straight on into the film.
- **One map for each chặng.** `useMap` in `otherSide.ts` lays one out (`layouts`); walking, fighting, the radar, the big map (`overMap.ts`, `overScenery.ts`) and the scene (`rendering/houseStage.ts`, `rendering/phoStage.ts`, shared parts in `stageKit.ts`) all read the one that is laid out. Friends are remembered per map. A new map has scenery, ways, places to hold, air (`airs` in `otherAir.ts`) and names of its own, and is raised before the level before it is done.
- **The pho street** (levels 4 to 6): two alleys meeting before the gate and a side alley. A nón lá takes two falling melons, a bucket takes every blow until a chilli burns it off; beside the broth cart one gets well again and pours the pot out once a fight to slow whoever wades through.
- **The later maps** are numbers in `src/otherMaps.ts`, one scene in `rendering/landStage.ts`. The flooded park (7 to 9): runners, water that slows whoever wades, and friends on water only on a floated lily pad. The cemetery island (10 to 12): zombies show only their eyes and nobody aims at them outside the light of a lit stone lantern, a lamp that holds, the gate or oneself. The dry safari (13 to 15): big ones rise from nests the racket can break, nests creep and rise again after a rush, and level 15 ends with their chief.
- **The bamboo forest** (map 10, levels 28 to 30; `gameplay/culms.ts`): beside a tall bamboo with a yellow ring one fells it across a way. It strikes whoever is under it, dazes them and slows those who climb over; guardians under it doze until the rush is over, and it stands again after each rush. In level 30 the storm does the felling: the strip where a bamboo is about to fall is lit for five seconds, and it stays down.
- **The old jungle** (map 11, levels 31 to 33; `gameplay/jungle.ts`): every third zombie climbs down a great tree half way along, lit by a green ring five seconds before. In level 33 it is night: guardians fight only what is lit, and the player carries three lanterns to where light is wanted.
- **The last level of a map may have an air of its own** (`lastAirs` in `rendering/otherAir.ts`) and things that lie there only then (`last` in `landStage.ts`).
- **What is to be held stands in the middle of a way and is marked** (a ring, a column of light and a shield) and blocks nobody. No way stops at nothing: it runs on to the edge of the ground (`lead`), and no road is laid across to join them.
- **One screen for friends.** Once the book is open, the friends one can put down stand above the whole book; a missing friend says how to get it, and a park plant offers to run there.
- **The house is the base, and the bigger the better.** Rooms are wide and tall, doors 3 m. New rooms, hedges or furniture go into `otherSide.ts` and must leave a metre on both sides of the middle of every way (`src/otherSide.test.ts` walks them all).
- **A rule the player must act on is shown in the world, not only told:** the places to hold (ring and dome, red and with zombies inside once fallen; the gate has no ring), the Start button, the ways they come by, when a friend is ready. A new rule comes with its sign.
- **Where light comes from is shown** (`LightHelp` in `GuardHelp.tsx`): the number at the top is a button, and it glows with an arrow once nobody who fights can be paid for. It names every way there is; a new way to earn light gets its line there.
- **Light is plentiful and slows only as levels get harder** (`light` to set up with and `lotus` in `levels.ts`). One press of Start runs a level. There is no limit on friends: light and room are what say how many, so pools grow with them (`makeRoom`, `holdCrowd`). Over there one runs (`overRun`), and the map shows only what one finds the way by.
- **Light comes by itself:** a drop lies half a second, then flies to the player from anywhere. Nothing in a fight has to be walked over to be picked up.
- **Lost with the last place to hold, and with nothing else** (owner, 2026-12-29; `areas`, `placesLeft` and `toughOf` in `guard.ts`). How many there are is the level's own: one, two or three, each tougher the fewer there are (10, 7 or 5 bites). No zombie passes the gate while one stands: whoever has none left on its way goes for the nearest one that stands (`setOff`). Nobody counts zombies at the gate.
- **A fallen place is theirs for good** (`fall` in `guard.hot.ts`, `lostLand`): up to three zombies stay in a red ring and dome, its friends come home with all their light, and in that lane no friend can be put down and no blow or skill lands. Nothing wins it back. When the last one falls all of them flood through the arch together. Those who stay never keep a round from ending. Stars say how much of the places was left unbitten.
- **What belongs to one world only carries its layer** (`cityOnly`, `otherOnly` in `otherSide.ts`), so that neither shows up in the other's half of the arch.
- **Hearts:** one heart is enough to take a friend through; the second and third only make its one skill stronger. No two friends share a skill. Hearts and the plants' buttons stay hidden until level 1 has been won; the book of friends does not: its entry is always in the Menu's Book tab.
- **Friends stand anywhere**, in the house or the garden, never in rows or cells.
- **Every finished game in the city counts** (`tellPlayed()` in `src/plays.ts`): call it once when a new game ends, not when it is left. Guarding the house does not count.
- **Losing is watched, not played, and cannot be skipped:** zombies come into the city and bite a few people and animals, random areas, victims and number each time, always at least one person (`src/bitten.ts`), never the whole map. A thrown fruit cures one; that never helps to pass the level. Whoever is left stays bitten until that same level is won; another level lost or won changes nothing for them.
- **New people or animals of the city** go into `src/cityFolk.ts` so they can be bitten too. Whoever gives a quest or sells something is never bitten.

### Friends and the Park
- **What the player reads calls them `hộ vệ` / guardians** (owner, 2026-12-30): never `bạn`, which also means the player. Becoming friends stays `kết bạn` / befriend, with its hearts. Code names stay `friend`.
- **Friends open a chặng (stage) at a time** (`src/friends.ts`: `chapterOfFriend`): a stage opens when the last level of the one before is beaten. A locked park plant shows a padlock; the book of friends groups by stage; a newly opened stage is announced with shadows and then a map pin. A new friend always gets a stage.
- **Friends come map by map** (`mapFriends` in `src/friends.ts`, sixteen maps, four or five friends each, every friend on exactly one map; this replaces the five stages above). A new map takes its own list and `chapterEnds` counts three levels for every map.
- **Plants in the park are their true size** (`src/parkPlantShapes.ts`, as approved). The giant fruit with a face stays on the zombie side (`src/doorShapes.ts`).
- **The park is lush and twice the old size:** `cityKitePark` plus `parkSouth`. Trees and bushes come from `parkLayout` and keep off beds, the path, benches, people and the kite lawn.

### The Menu (approved mock-up `docs/superpowers/specs/2026-12-27-menu-redesign-prototype.html`)
- **Four tabs:** Map (the map and today's quest, nothing else; a tap on a place runs there at once, no card and no go button, `quick` in `CityAtlas`), Play, Book (friends, stamps, notice board) and Me. Group what is added under an existing row before adding a row.
- **Play follows the map.** Every place on the city map is named in `placeKind` (`src/cityPlaces.ts`) as `game` or `walk`; each `game` gets a tile on Play by itself, with its picture from the map and its name in `menu.games`. A new game on the map is never listed by hand, and a place left out of `placeKind` does not build.
- A game without a place of its own goes under "Small games"; one played with a friend under "With friends".

### D. City Lots: Where New Places Go
`src/cityPlan.ts` is the single plan of Bình Minh City (streets, lots, numbered free lots). Read it before adding or moving anything in the city, and before resolving a merge conflict that touches city positions.
- **Build inside one free lot** (`freeLots`). Never build on a street, across two lots, or on a lot that is already taken. If no free lot fits, or it is unclear which lot to use, ask the owner.
- **The circus tent stands on column B, row N2** (`circusLot`, lot 14: beside the race track, behind the lake; moved there on 2026-12-27 when the concert stage left for the club side). The lake is on lot 6 (`lakeLot`). Flappy Bird stands on lot 3 (`flightLot`, `src/flightLayout.ts`), behind the pho shop. Column C, row N2 holds the Jawbreaker Ring (`boxingLot`).
- **Circus acts:** the three levels of an act are three ways to play, never the same one faster ([docs/CIRCUS-LEVELS.md](docs/CIRCUS-LEVELS.md)).
- **Taking a lot:** remove it from `free`, add it to `cityLots` without a `free` number, and keep the numbers of the other free lots unchanged.
- **Move the whole feature together:** model, solids, people, lights, stops and tests. Derive positions from the lot instead of hard-coding world coordinates.
- **A street leads there:** the dark paving (`cityAvenues`, `cityLanes`) runs right up to every bridge and place one can pick on the map, with nothing standing on it.
- **Show it on both maps:** add the place and its lane to `src/cityPlaces.ts`, its colour to `src/cityPlaceArt.ts`, and a 3D item from `scripts/map-items` (city map), and its footprint to `src/cityGround.ts` (city map and corner radar).
- **Walk the way the map draws:** a trip picked on the map goes along the middle of the streets, turning where the map's line turns, never across a lot (`tripRoute` in `src/streetTrip.ts`, corners from `src/cityPlaces.ts`). A new place gets its lane there, and `src/streetTrip.test.ts` walks every pair of places. A place across water is reached the same way, along the streets and then its bridge: no drawn way ever goes at a slant.
- **Resolving conflicts:** the layout on `main` wins. A branch cut before the grid still has old coordinates; move its feature to a lot even where Git reports no conflict. Do not bring back the removed stage (`san-khau`), sports corner (`the-thao`), vegetable garden (`vuon-rau`), market (`cho`) or food street (`am-thuc`), nor their stops, solids or tests.
- **For PR 73:** the stage was centred on `(-97, 38.58)`, now free lots 6 and 7. `concertSolids` and `concertAudience` hold hard-coded coordinates, so they must move with `concertStageAnchor`. Drop that branch's changes to the market and food street.

## 4. 3D Assets & Licensing Boundaries

- **Every new creature, boss and item in any game must use Forma 3D as its primary in-game model.** Include editable `.forma`, model spec, exported `.glb`, runtime mapping and coverage tests in the same change. Sprites and procedural substitutes are allowed only for fallback, UI and effects. Follow the [Forma checklist](src/assets/fishing/README.md). The model the game loads is the smooth one made from that source by `scripts/soft/` and kept in `soft/` (see [docs/LOOK.md](docs/LOOK.md), section 5).

- **Never commit Plumberry Plains Vol. 2 source files or generated modules:**  
  `src/zinnia.generated.ts`, `src/kiki.generated.ts`, `src/bruno.generated.ts`, and `src/orson.generated.ts` are intentionally `.gitignore`d per `TERMS.md` (see `docs/ASSETS.md`).
  - `import.meta.glob` in `zinnia.ts`, `kiki.ts`, `bruno.ts`, `orson.ts` loads them if present locally and falls back cleanly when absent.
- **Forma `.forma` sources** live under `src/assets/**/forma/`. When editing Forma sources, regenerate and verify with:
  ```bash
  python3 scripts/export-forma-models.py src/assets
  node scripts/verify-forma-models.mjs
  ```
- Only add external assets with compatible licenses (CC0 or embed-permitted) and document source, license, verification date, and byte sizes in `docs/ASSETS.md`.

## 5. Verification & Working Conventions

### Online Wheelchair Race

- Keep names and Character Studio looks with the room seat. Use the server's grid order for shared racer colours and numbers, even when the local camera uses slot zero.
- The server resolves takeoff and rescue at the same track gap the scene renders. At the rail, an inward steering input overrides outward corner drift.

### Tuấn Tour

- Check world-space bounds before exact ray picks for crowd speech. Keep nearby geometry in the occlusion check, including meshes that are not player-pickable.
- Listen for playback gestures in capture and keep listening until playback starts. On touchscreens, allow release on the world controls to unlock concert audio.

### Mandatory Checks Before Pushing / Opening a PR
Run all of these and report exact observed outcomes:
```bash
npm test          # Vitest: pure rules, walkmap, hot.test.ts AST check, stroke.test.ts NullEngine
npm run build     # tsc --noEmit && vite build
git diff --check  # whitespace / conflict-marker check
```
If `.forma` assets or `.json` model specs changed, also run:
```bash
node scripts/verify-forma-models.mjs
```

### QA & Performance Rules
- **Browser testing in Codex:** Use only the built-in Codex browser (`iab`). Do not launch external browsers via Playwright MCP or other tools. Open a dedicated test tab and close all tabs you opened after testing, even if a check fails. Leave existing user tabs untouched.
- **Mobile-first visual target:** `390 × 844` portrait (DPR 2) is the primary viewport; desktop is secondary.
- **Performance claims:** An allocation site or static check alone is not proof of frame hitching; when making design changes for performance, measure real-device/browser p95 frame time before and after.
- **Truthfulness:** Distinguish clearly between proposals, approved decisions, and verified results. Never report tests, builds, or visual checks as passing unless you ran them after your final edit and observed the exact result.
- **Git & Checkout Hygiene:** Work directly in the repo checkout (avoid leaving stray worktrees, temp scripts, or untracked artifacts). Use conventional commit prefixes (`feat:`, `fix:`, `perf:`, `refactor:`, `test:`, `docs:`). Do not deploy or push unless explicitly authorized.
- **Zombie game, set-up:** a level chosen from the level map starts fresh, with nobody left standing. Whatever was placed can be taken away at any time for all its light. Starting light stays tight.
- **Zombie game, everyone fights:** every friend in the book can be placed, on the map it was met on and later ones. Each has its own skill (`skills.ts`, `skills.hot.ts`), and the book's words must say what it really does.
- **Zombie game, they move:** a creature leaves its spot to strike with a move of its own and walks back; its head, arms and legs move on their joints. Only the sheep and the hiding child (and rooted plants) hold zombies still.
- **Zombie game, home map:** a friend fighting on the map it was met on is back about three times as fast (`atHome`), the others rest half as long again (`slower`), is listed first and is marked in the placing list. The lotus is left out.
- **Zombie game, no one kind wins** (owner, 2026-12-30: spamming the melon won every level, so nobody had a reason to look for more; weaken them, never raise prices): the more of one friend stand, the longer each of them rests (`crowding`, `restNow` in `guard.ts`: 30 % more for each further one, 10 % for those who suit the map). One alone is never weaker. A new friend or number is measured alone and in a mix before it is done: one kind set up and left standing must not hold the later levels, and a mix with the map's own friends must do better.
- **Zombie game, placing list:** first those who suit the map (`atHome`), the ones not befriended yet as black shapes; then a note on what the others lack here, true to the rules; then every other friend one has. A black shape opens its page of the book.
- **Every friend has a way there** (`src/friendPlaces.ts`): plant, animal and ghost alike get the run button in the book. A new friend needs a spot one can walk to (`src/friendPlaces.test.ts`). Without a safari ticket the run ends at the ticket desk and the page says so; before level 1 is won there is no button.
- **Zombie game, desert (map 9):** a sandstorm blows for six seconds after every ten of fighting (`storming`): the haze thickens, a word says so, and friends reach half as far, all but those who suit the desert.
- **Zombie game, what is guarded:** each map has a thing of its own (`guardThings.ts`), marked by a ground ring and a high dome that turn red under attack. No shield badges.
- **The melon is a friend from the start** (`emptyFriends` in `src/friends.ts`; owner, 2026-12-30): it is never made, only given more hearts, and it is no map's friend but the house's.
- **The first friendship is led step by step** (`src/ParkGuide.tsx`): after level 1 the button on the win card runs to a plant and three short steps say what to press and how hearts grow, with the button glowing; so it does for whoever walks up to a plant with only the melon. It can be skipped.
- **One button beyond the park** (`befriend` in `src/friends.ts`): beside a safari plant's golden mark, an animal (a fierce one only after it has eaten) or a ghost, an icon-only button (a heart for the first one, after that water, a pat, a belly rub or incense, `src/careArt.tsx`); the walker then does it by themself (`src/befriendFx.ts`: hug, pet, belly rub, or a paper charm at a ghost) and a heart goes up. The first heart at once, each further one after another finished game. Never from inside a car.
