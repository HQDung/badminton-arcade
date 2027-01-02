# The Look: how everything in the game is shaped, coloured and checked

This guide is binding for every feature, by any person or agent. `src/look.test.ts` and `src/lookRules.test.ts`
enforce the parts a machine can check, in `npm test` and on every pull request. If a new prompt or review brings
a new rule or formula, add it here in the same change, with a check when a machine can tell.

**The style in one line:** real, smooth shapes in flat colour with one soft shadow tone, in the game's own
colours. It is inspired by bruno-simon.com, but never uses that site's pink and purple palette.

## 0. Start here: what are you adding?

| You add | It must be | Read | `npm test` stops you when |
| --- | --- | --- | --- |
| A person, or a character inside a game | One joined square body with smooth round edges, every old detail kept | 3, "People" | its model has sharp creases, or is on no list |
| An animal, a fish | Its real smooth shape, one skin | 3, 4 | the same |
| Scenery, a building, an item, a vehicle | Its real smooth shape; a box only for what is a box in life | 3 | a file gets more boxes; a model has sharp creases or comes from outside `soft/` |
| A material or a light | `geometry.paint`, the one light, the item's own colours | 2 | a new lit shader appears |
| A button, a HUD part, a popup, a screen | No frames, pictures before words, both languages | 8 | a new border, `<dialog>`, typed icon or untranslated word appears |
| A picture of something in the game | Photographed from the model or drawn with curves | 3, 7 | it is drawn as pixels |

A new model file goes on one of the three lists in `src/lookRules.test.ts` (`characters`, `animals`, `things`). The list
says which rules it follows. The numbers in both test files count what is left of the old style: lower them when you
replace something, never raise them to get a change through. A green test is not a finished look: section 7 still applies.

## 1. What the owner decided

| Rule | What it means |
| --- | --- |
| Smooth means the real shape | A box with rounded edges is still a box. A duck has a breast, a neck and a bill; a bottle is turned; cloth hangs. |
| Every item counts | Bottles, bolts, petals and birds far away get the same care as characters. |
| Natural proportions | No thin necks, pinched limbs or swollen joints. |
| People are joined blocks | Every person is square and in one piece (section 3, "People"). Scenery, animals and things keep their smooth shapes. |
| Original colours | Take each colour from the item's existing palette. Do not re-theme. |
| Nothing else changes | Keep the HUD, menus, controls, camera, layout, sizes and collision. A remodelled item stands where the old one stood. |
| Match the approved sample | When a picture was approved, port its shapes, proportions and light exactly, and compare side by side. |
| Little text | Show with pictures, light and movement instead of words. |
| "Apply to all" means all | List every item first, tick them off, and say plainly which ones are left. |

## 2. Light and colour

One light for the whole game lives in `src/flatTone.ts`. `flatWorld()` runs before a scene makes its first
material, and then every `StandardMaterial` and `PBRMaterial` takes the light by itself.

```glsl
key  = normalize(vec3(-0.5, 0.62, 0.55))       // fixed light from the walker's side; figures use a key that follows the eye
away = smoothstep(0.55, -0.45, dot(normal, key))
lit  = ink * vec3(1.12, 0.97, 0.92)             // ink is the colour in linear space
dim  = ink * vec3(0.40, 0.36, 0.56) + vec3(0.004, 0.003, 0.012)
tone = mix(lit, dim, max(away, castShadow)) * dayOrNight
tone = max(tone, glow)                          // lamps and screens shine through shade
out  = pow(tone, 1 / 2.2)
```

- Make materials with `geometry.paint(name, hex, glow?)`. No gloss, rim light, outline, gradient texture or dirt.
- Do not write a new lit `ShaderMaterial`. A surface that truly needs its own shader (water, sky, fire) uses the formula above.
- Do not paint shadows or highlights into colours; the light does that. For a second tone use `shade(hex, by)`.
- Glow only on things that give light: lamps, windows, screens, neon.
- No pixel art on 3D surfaces: no `NEAREST` textures, no `floor(position * n)` steps in shaders. Water, sky and haze are continuous.
- Normals must be smooth on round surfaces. A sharp edge gets a small rounded edge, not a hard crease.

## 3. Which tool for which thing

| Thing | How to make it | Where |
| --- | --- | --- |
| Any person's head, hair, shirt or shoe | `solid`, `block`, `band`, `across`, `tuft`, `tile`; bars and turned forms with a square section from `src/squareShapes.ts` | `src/blockShapes.ts` |
| People in the city | `personPieces`, `headPieces`, `armPieces`, `legPieces`, `torsoPieces`; seated crowd: `fanPieces` | `src/peopleShapes.ts` |
| Everyday items | an existing item first, else a new function made of `spun`, `bar`, `pebble`, `plate` | `src/itemShapes.ts` |
| Trees, boats, birds, roofs, bikes | the same, plus `sheetData` for sails, leaves, wings and tiles | `src/sceneryShapes.ts` |
| The player's clothes and hair | body parts, and details laid on the body's own surface | `src/playerShapes.ts` |
| Streets, shops, parks | fences, benches, planters, cottages, bicycles | `src/cityShapes.ts` |
| Plaza, wharf, village | carts, railings, lanterns, piles, village houses | `src/clubShapes.ts` |
| The old gate, the house over there | weathered stones, roots, lamps; walls with real openings, chandeliers, hedges, long tables | `src/gateShapes.ts`, `src/otherShapes.ts` |
| Safari | 23 plants and rocks, gate, booth, lookout, rails, wheels | `src/safariShapes.ts` |
| Vehicles | body, cabin, glass and lamps from distance fields; wheel arches cut out of the body | `scripts/soft/things.mjs` |
| The primitives | `turnedData`, `loftData`, `eggData`, `ringData`, `rodData`, `drumData`, `placed` | `src/roundShapes.ts` |
| Building parts, kerbs, slabs | `geometry.box`, which eases its edges; `geometry.prop` picks a rod or a drum when it fits | `src/geometry.ts` |
| Animals, creatures | sculpted as one body from distance fields | `scripts/soft/animals.mjs`, `dock.mjs` |
| People as model files | the player, the rivals and the umpire from square fields (`scripts/square-solid.mjs`); the singer, the ninja rider, the pier's cooks and anglers from the same pieces as the city's people | `scripts/build-tun.mjs`, `scripts/soft/people.mjs`, `stars.mjs`, `pier.mjs` |
| Built things as model files | rackets, ship, stage, stalls | `scripts/soft/kit.mjs` |
| Fish and fishing gear | the Forma source says which parts, where and what colour; `sea.mjs` (creatures) and `gear.mjs` (tools) give each part its real shape | `scripts/soft/fishing.mjs` |
| Race items and chairs; what a spirit carries (boat, baskets, desk, lanterns) | tubes, turned forms and bent sheets, one real shape per part | `scripts/soft/race.mjs`, `spirits.mjs` |
| Characters inside the games | the six racers (`raceRacerArt.ts`) and their hats (`race.mjs`), the fishing game's angler and corgi (`shore-art.mjs`), the cemetery's spirits and little ghosts (`spirits.mjs`), the duck visitors (`ducks.mjs`): square and joined, as below | `src/games/wheelchair-race/rendering/racers/`, `scripts/soft/` |

### People: square, but one body

The owner chose this build ("khối liền") for every person in the game: players, rivals, umpire, residents, anglers,
cook, singer, rider and crowds, and for every character inside a game: the wheelchair racers, the fishing game's angler and corgi,
the cemetery's spirits and ghosts, the duck visitors. Wild animals, fish, scenery and things a character holds keep their smooth shapes.

- **Pictures follow the models.** When a character changes, take its menu pictures again (`scripts/model-pictures`).
- **Flat planes, smooth round edges.** A head is a block about 0.46 wide and 0.5 tall with its hair; its edges are round by about 0.065, a body's by 0.05, a limb's by 0.035. Clearly square, but never a sharp crease, a flat bevel, a facet or a step, and never rounded into a ball.
- **No pixel shapes on a face.** Eyes, lights, cheeks and teeth are plates with round corners (`tile`, `dab`, `plate`), a smile is one curve, a lock of hair ends in a round tip. A normal is shared across every turn below 53 degrees (`crisp`).
- **One mass, not stacked cubes.** A shirt runs from hem to neck in one skin, a limb bends through its joint, hair is one mass with a few broad locks laid on it. No gaps, steps or loose cubes.
- **The face:** upright eyes 0.056 by 0.086 with two lights, a small nose, square cheeks, a smile in one curve. From afar only the eyes stay.
- **Worn things are square too:** hats, glasses, collars, cuffs and hems follow the block under them. Take the place of the eyes from `eyeSpot`.
- **Every edge runs on.** No saw teeth, no notch, no step, no scrap that sticks out: where two parts meet they share one width and one corner, or one lies clearly inside the other. Cut people's model files as even blocks (`scripts/soft/even.mjs`), not from a thinned field: thinning leaves wavy edges. Marks hug the face under them.
- **Hair has one colour.** No lighter or darker streak in the fringe. The crown and the hair below it share one width, and the brows stay free of the fringe.
- **A chest is one stiff block, each arm with its sleeve its own block that turns whole inside it.** Only the elbow bends. No skin is shared between the chest and an arm bone: it dents the shirt and breaks the shoulder when the arm goes up. The free arm passes beside the chest, never through it (`clearChest`).
- **A skirt follows the thighs** at its sides (`skirtPull`), so a long step does not come through it, and its hem hangs level when standing.
- **The dressed-up player stands on the club player's own body** (`src/fittedAppearance.ts`): the same big head, short limbs, joints and bones. "Tall & big" (`src/tunBuild.ts`) is that same body on longer, broader bones, never a second figure. A new garment is one more piece on these bones; look at it standing, walking and in a stroke, from the front and the back, in both builds.
- **No other figure flashes by.** While the player's model loads, nobody stands there (`awaitModel` in `src/athlete.ts`, used by `loadTun`); the procedural fox steps in only when the model fails or takes over six seconds.
- **The fishing angler's hats are cut for the square head** (`wearPirateHat` in `pirateHat.ts`). A new hat replaces the whole old one, brim and back included.
- **Style pictures are photographs of the real pieces** (`scripts/model-pictures/styles.html`), never drawn pixel icons. Retake the sheet when a piece changes.
- **Legs move whole.** Each leg is its own block that turns at the hip, with its round top hidden inside the hips. Never blend trouser skin between hips and leg: a long step pulls it into a wedge. Check every figure in its widest stroke and step, not only standing.
- **Bodies keep their size, pivots, joints and node names,** so walking, sitting and collision do not change.
- **The character studio changes only what was chosen.** The club player is made of `original` pieces (shirt, trousers, shoes, hair, headband, eyes, brows, mouth), each a mesh of its own in `tun.glb`. A choice replaces its own piece and nothing else; a new colour repaints the club player's piece and keeps its shape (`src/fittedAppearance.ts`). A new piece of the model needs its own mesh in `scripts/build-tun.mjs`.
- **Square, with every old detail kept.** When a figure takes this build, list the details of its original first: the Forma model in `src/assets` (not the `soft/` copy), or the code before PR 99 (hair locks, stripes, numbers, laces, buttons, fringes, chains, glasses, a bent ear). Carry over each one with its colour. A new shape is no reason to drop a detail or to redraw a character.
- A stand-in shown until a model file arrives is square as well.

Choose everything else by the shape of the real thing:

- **Turned** (bottle, pot, lamp, tower, wheel hub): one profile with `spun` / `turnedData`. Never stacked cylinders.
- **Sculpt, do not melt.** Rounding the boxes of a block model gives lumps, not a fish. Read what each part is (belly, tail, claw) and make that thing: one body with a forked tail, a claw with two fingers, a hook with a barb.
- **Something lying on a body** (spot, stripe, mouth, eye) takes its depth from the body's surface at that point and is lifted 0.012 to 0.016; less than that, or a lift that falls off towards the rim, and its edge turns into saw teeth.
- **Drawn out** (arm, trunk, handle, rope, frame): a tube through points with changing radius, `bar` / `loftData`. Join tubes inside each other.
- **Full** (fruit, head, stone, leaf mass): `pebble` / `eggData`; overlap several for a crown.
- **Thin** (sail, wing, awning, petal, roof tile): `sheetData` with a real curve and a little thickness.
- **Alive** (animal): one continuous skin. Do not leave seams between head, neck and body.
- **Worn or printed** (stripe, badge, pocket, zip, window of a car): laid on the body's own surface, never a flat plate beside it.
  In code take the body's rings and lift the detail `0.004` off them; in `scripts/soft` cut it from the body's field with `patch`.
- **Built** (counter, step, wall): a box with eased edges is right, and its posts, rails and handles are round.

Example, a new item in its real shape:

```ts
export const vase = (hex: string): Piece[] => [
  spun(hex, [[0, 0], [0.09, 0], [0.16, 0.12], [0.13, 0.26], [0.06, 0.34], [0.08, 0.4], [0, 0.4]]),
]
// in a scene
geometry.item('vase', vase('#5c9a92'), x, y, z, material)
```

Profiles are `[radius, height]` from bottom to top. Triangles wind clockwise as seen from outside, as Babylon expects.

## 4. Proportions and faces

- People stand on `y = 0`, the head centre at `1.49`, the shoulders at `x 0.19, y 1.165`. The neck is visible and wider than a wrist.
- Limbs taper gently and bend at the joint; hands and shoes have their own shape.
- Eyes are small dark ovals with one gleam, set into the face and even on both sides. No big stickers and no flat black boxes.
- Hair is a mass with a hairline, never a cap of lumps.
- An animal is recognised by its outline alone. Check the side view as a silhouette.

## 5. Model files

- The editable source stays in Forma (`src/assets/**/forma/`). The game loads the smooth model from the `soft/` folder beside it.
- Approved hand-finished props in `src/assets/club/flat/` stay as they are.
- Keep node names, pivots, sizes and sockets, so animation and collision keep working.
- Never edit a file in `soft/` by hand. Change the script, run it, and commit both:

```bash
node scripts/soft/kit.mjs zinnia-racket
node scripts/soft/animals.mjs
```

- Keep a fallback in code for a model that fails to load, also in real shapes. A block stand-in is never shown while a model is
  on its way: draw nothing until the model is there, and the stand-in only when loading failed or took too long.
- A file winds its faces the other way round from meshes made in code. A loader that copies triangles into a new mesh swaps two
  corners of each (`[a, c, b]`); one that keeps the loaded mesh changes nothing. Check with the game's own loader, not a plain viewer.

## 6. Keeping it fast

- One item is one mesh; the same item many times is thin instances; still scenery is merged into its batch.
- Moving parts are marked inside the mesh (the `uv2.y` flutter value of wings and flowers) instead of being separate meshes.
- Sides follow size: `sidesFor(radius)` gives 6 to 24. Do not raise them for things seen from far away.
- Scenery is built inside `forTheWorld(() => ...)` (`src/roundShapes.ts`): it limits the sides of every shape by its radius
  (4 below 2 cm, 6 below 4.5 cm, 8 below 9 cm, 10 below 20 cm, 14 below 45 cm). Characters and things held in the hand are built outside it.
- A big merged scene goes through `cutIntoCells(mesh)` (`src/meshCells.ts`): the camera then skips the cells behind it, and pieces
  under 12 cm past 18 m, under 35 cm past 38 m and under 1 m past 95 m. Lay the pieces one after another, as `geometry.item` and the batches do.
  Loaded and merged scenery above 3,000 triangles is cut by itself when it goes through `adoptThings` (`cutScenery`), if it stands still,
  is opaque and is one mesh.
- Cut scenery and the figures given to `thinAfar` get far looks by themselves (`makeFarLooks`, worked out in a worker after loading): fewer
  triangles over the same corners, drawn only from where they are less than a pixel off (`farErrors`, `farFrom` in `src/meshCells.hot.ts`).
  Do not hand-make a rougher copy of a thing for this.
- Shadows of what stands still are drawn once and kept (`src/stillShadows.ts`). Give people, animals and anything else that bends or walks to
  `addMover` in `src/walkway.ts`; a still thing that is touched in every frame makes all shadows be drawn anew.
- Crowds, sea life and other far groups are switched off when the walker is too far to make them out.
- A wood of hundreds of plants has two forms: the whole plant within 32 m, and `forTheWorld(make, true)` beyond it, a stand-in with
  the same outline and colours and about a third of the triangles (`src/safariStage.ts`).
- A mesh made without a parent is not hidden with its group. Switch it off where it is made, and look at the list of drawn meshes
  from a place far away: nothing of a far area may be in it.
- A thing repeated by the hundred (seat, flower, tuft, tile) stays under about 250 triangles.
- Starting points, not measured limits: a hand-sized item up to 1,500 triangles, a character up to 20,000, a landmark up to 35,000.
- A claim about speed needs a frame time from a real device, before and after.

## 7. Check before you say it is done

1. Open the running game, not only a model viewer.
2. Capture every changed item close up, so that it fills about half of the picture, from the front and from the side.
3. Put the old version or the approved sample beside it.
4. Look for: flat facets, straight steps, seams, gaps, floating parts, parts inside out, two surfaces flickering, wrong colours, odd proportions.
5. Check day and night, and the phone view `390 x 844`.
6. For moving things, look at several moments of the movement.
7. Run `npm test`, `npm run build` and `git diff --check`.
8. Report what was not checked and what is still in the old style.

Pictures made from models (album, shop, map) are part of the model: change the model, take its picture again.
The safari's are taken by `scripts/model-pictures/index.html`. The fishing game's by `scripts/model-pictures/fish.html`.

Drawings on a flat canvas follow the same look: curves only (`oval`, `pill`, `glint` in `fishingShoreArt.hot.ts`, or an SVG made by a script
such as `scripts/soft/shore-art.mjs`), two tones with the lit side towards the sun, no dark outline, no steps, no `crispEdges`, no `image-rendering: pixelated`.
Define each part once and pose it, so that a face or a hand looks the same in every picture.
A new tail, trunk, wheel or other loose part is checked where the game puts it, not only in its own file.

## 8. Screens: HUD, buttons and popups

The owner chose "no frames" for the HUD and for every popup. The code is `src/hud.css`; its first lines draw the layout.

- **No frames.** No card, border, bevel or box shadow behind a picture or a number. White drawings with a soft navy shadow lie straight on the scene. Only a thing to press may have a see-through navy disc.
- **Every button names its colour of text.** An iPhone writes in blue on a button that names none ("Go and help" was blue on coral).
- **One popup.** Every popup is `Sheet` (`src/Sheet.tsx`): the whole screen turns soft and plum, and the content lies on it. Never a new `<dialog>` or a floating panel.
- **One main action.** One coral button at most, the rest are words. Gold is for Xu and streaks. Take colours from the `--w-` and `--m-` variables of `hud.css`.
- **Even spacing:** steps of 8, 16, 24 and 32, side margin 24, a row 64 tall, anything to press at least 44 by 44. A new arrangement needs its spacing thought through, not only its colours.
- **The buttons in the corner lie on an arc** (owner, 2027-01-02): the smaller ones lie round the big one on one arc, 12 px clear of it, the top one right over its middle and the one beside it level with its middle, and what one of them opens lies as a fan on a second arc right behind the first, close to it, with nothing in between; more than four of them make a further arc (`far`), never a wider one. A button gets its place by `data-arc` (`top`, `over` right above it, `slant`, `side`, `fan`, `far` in `src/hud.css`) and by nothing else: no column, row or grid, no `right` or `bottom` of its own. One angle belongs to one button for good: it never moves, and no other takes its place when it comes or goes, for one would press the wrong one. What has run out goes pale where it is. The big button is for what one does here (a heart, a blow), never for a car. **Left is for moving, right is for doing** (owner, 2027-01-02): the running button (x1, x2) stands right over the middle of the stick and stopping or driving on right over that (on a phone held sideways both beside the stick, for over it lie the map and its words), so that the top of the arc is free for what one does: the bag on the safari, Goku's Transform, Harry's reload. `src/cornerArc.test.ts` holds it.
- **Little text.** A picture, a movement or a light says it first. Words for screen readers stay in `aria-label`. Every word is in `src/i18n.ts` and `src/i18n.vi.ts`.
- **Icons are curves** from `src/icons.tsx` and `src/actionIcons.tsx`, never emoji or font characters.
- **The menu has four tabs** (Map, Play, Book, Me) and its Play tab follows the map: see "The Menu" in `AGENTS.md`.
- **Adding never takes away.** Keep every control, the joystick, the map, the wallet and mouse look as they are. If a mode seems to need a cleaner screen, ask the owner first. Small round buttons carry no key letters.
- **No blur over the running game.** `backdrop-filter` only on an open popup: on the HUD it would blur the canvas in every frame.
- **Show a mock-up first** when a screen changes its arrangement, then build exactly what was approved.
- **Names:** nothing new is named "Bình Minh". Use a plain name.
- Not yet in this style: the fishing game's own screens and parts of `src/style.css`. Their counts are in `src/lookRules.test.ts`.

## 9. Mistakes already made here

| Mistake | Do this instead |
| --- | --- |
| Rebuilt an approved design from rough shapes | Port its own surfaces and light |
| Smoothed a block model so much that limbs pinched | Sculpt it, or use a weaker setting and look closely |
| Racket strings vanished in a sculpted model | Draw thin wires as tubes |
| Replaced a prop that was already good | Compare first and keep the better one |
| A flat disc lay exactly on a wall and flickered | Lift it at least `0.03` off the surface |
| Fell back on a box because the item was small | Small things are seen close up too |
| A detail hung in the air or cut through a sleeve | Lay it on the body's own surface (section 3) |
| The whole world was drawn in every frame, 2.4 million triangles | `forTheWorld`, `cutIntoCells`, and count again after adding scenery |
| A far look lost the stripes of a lifebuoy and the bars of a window: thin things sank into what is behind them | A piece may be off by no more than a share of its thinnest side (`thinShare` in `src/farShape.ts`). Compare far looks with the full ones pixel by pixel, then zoom in on the differences |
| Shadows cost as many triangles in every frame as the picture | Keep the still ones (`src/stillShadows.ts`) |
| The safari's plants were drawn while the player stood in town, 5 million triangles | Switch far things off where they are made, and count from every area |
| Seats and a ray's wings stood on edge | `loftData` rings are `[x, y, z, wide, deep]`: `wide` is along x for a tube that starts up or forward, along z for one that starts sideways (then `deep` is along y) |
| A single NaN in a fin threw a whole surface out of place | `Math.max(0, ...)` under every fractional power; model scripts refuse numbers that are not finite |
| All race items were inside out: far walls showed through near ones | Swap the winding when copying from a file, and test that faces agree with their normals (`src/games/wheelchair-race/rendering/racers/raceModels.test.ts`) |
| Trees near the walker vanished | Copies (`thinInstanceSetBuffer`) live in the geometry: two meshes with different copies must not share one |
| Ghosts in the book were still drawn from rectangles | Look for 2D drawings made from the old blocks too |
| The peacock's tail stood 12 m beside the bird | Test that every loose part lies at its own origin |
| Models were smooth, their pictures in the menus still blocks | Retake the pictures in the same change |
| Merging parts failed because only some had colours or `uv2` | Merge like with like: `geometry.item` with tinted blocks, `geometry.surface` or `shaped` with plain boxes |
| Reported "all done" from a few captures | Count the items and look at each one |

### Icons, maps and canvas pictures

- Draw icons as curves on a small grid (`src/assets/activities.svg`): 3 to 5 flat colours, round line ends, no `crispEdges`, no `image-rendering: pixelated`, `imageSmoothingEnabled` left on.
- HUD icons are drawn in `src/icons.tsx`, never typed as an emoji or a font character (`★`, `♥`, `›`): those change with each phone's font.
- City map items come from `scripts/map-items`: matt materials, true shapes, everything inside the round base. Retake all of them together so the light matches.
- A map that is a picture (the level map) is a real scene rendered from the game's own shapes (`scripts/level-map`), never flat drawings: the owner turned the flat one down. Friends stand in the scene itself, without a disc behind them.
- Small art inside a component (islets, palms) is one `<g>` drawn once and moved with `transform`.

### HUD and popups: no frames

The owner chose this on 2026-12-24 and 2026-12-25, after turning down a version that only recoloured the old boxes. The rules live in `src/hud.css`.

- **Nothing has a box.** No panels, tiles, borders, rims or shadows around things. White marks lie straight on the scene; only the round map and the round buttons have an edge.
- **A popup fills the screen.** The scene behind is blurred and tinted plum. This blur is for popups only, never for the HUD in play.
- **One coral button per screen** (`--m-go`), 64 px high. Every other action is plain words.
- **What is picked is full strength; the rest is faint.** For a row of words, the picked one is a white pill.
- **Space** goes in steps of 8, 16, 24 and 32, with 24 at the sides. A row is 64 high, and every target is at least 44.
- **Pictures first:** `placeItem`, `ActionIcon` and `MenuIcon`, with one or two words below. Tabs lie at the bottom, near the thumb, and the main button goes in the `footer` of `Sheet` so it never scrolls away.
- **A new colour on the old layout is not a redesign.** Change the arrangement and the spacing too, and show a picture of it first.

### Buildings, walls and paving

- `cutData(outline, thick)` in `src/roundShapes.ts` cuts a sheet to any outline with a worn rim; `roundedRect`, `tablet` and `flagstone` are its outlines, `slabData` lays it on the ground. Use them for boards, headstones, doors, windows, steps and paving.
- A path is made of worn stones laid along its line, never of squares set side by side. A lawn is one surface whose colours run into each other, never tiles.
- A column has a turned foot and head; a wall has a cap; a window has a frame, a sill and shutters or bars; a door has raised panels and a ring.
- Straight walls, planks and stacks of paper may stay straight: that is their true shape. Their edges are still rounded.
- `src/buildingShapes.ts` has the parts: `sash` and `pane` (window), `shutters`, `doorLeaf`, `balcony`, `column`, `cornice`, `downpipe`, `counter`, `tableTop`, `plankBench`, `bookcase`, `noticeBoard`, `till`. Look there before drawing a new one.
- No wall that can be seen stays blank: every side of a house gets windows, a band and a rain pipe, not only the front.
- What runs in a curve (stands, kerbs, a pond's rim) is one `bar` along the curve, never a row of straight pieces.
- One paving in one place. A street, a forecourt and a floor meet edge to edge; never lay a second coloured plate, grid or outline over a
  street that is already there. The way to the race gate is the city's own street and nothing else.
- The race area carries no boards, banners or screens (owner, 2026-12-26). The gate is known by its shape and light; the chequered
  finish gantry stays, because it marks the line.
- The race stands wear the colours of the track and its gate (owner, 2026-12-26): navy risers and rim, white seats, columns,
  canopy and lamps, dark steel masts. New things in the race area take from these and the gate's cyan, not the city's sandstone.
  The round floor is outlined in glowing cyan, as lines laid on it and never as a second plate.
- The Neon Circuit road is opaque and keeps its hex and circuit pattern through bends and slopes. Cyan arrows mark boost
  strips, and the opening in the road is reserved for the flight gap. Rocks and deployed gliders must read against the dark
  track, including when their meshes arrive after the race camera switches layers.
- The gold race HUD ring counts effective xu (up to 10). Each effective xu adds 1% to top speed automatically. A temporary
  boost has its own cue. Show the xu ring only when the race supplies the effective count.
- A floor's top is level with the feet (y about 0.02). A thicker floor swallows shoes, mats and table legs.
- `src/stadiumShapes.ts` has the arena's parts: `runData` (a moulding, step or sill from its profile), `archBay`, `standStep`, `aisleStep`, `stonePier`, `pilaster`, `balconyFront`, `courtWall`, `lampBank`. An opening in a wall ends in a round arch with a ring and a keystone, never in stepped blocks.
- Two walls that meet share one round pier at their corner. A rail that turns gets a post at each turn.
- A sign's backing lies behind its picture: check the offset, or the board hides the words.
- Hair must cover the skull all round: look from the front and above for skin that shows through.
- Night belongs to the check too: clouds, far hills and lamp beams must darken or fade with the sky. A fade kept in vertex colours needs `mesh.hasVertexAlpha = true`.
- Light is no wall: keep beams and glows out of `adoptThings`, or they are drawn solid.
- A road that bends is cut finer in the bend (`trackCuts`), and every skin laid on it uses the same cuts.
- To check a place quickly, draw it alone on a page of its own and look from six near angles; it takes seconds and shows what the game's camera hides.

### The lamps of the lesson

- What the lesson of the zombie game is about is lit in the world, never by a circle cut on the screen: the night closes in, one lamp from above falls on the one thing the step is about (`rendering/lessonLight.ts`, chosen by the owner on 2026-12-28).
- People are drawn after the dark and look as they always do: no outline and no rim. The night is equally dark in every step, and buttons that are not meant fade with it (`ui/Lesson.tsx`).

### The circus

The owner approved the playable sample on 2026-12-26 (`docs/superpowers/specs/2026-12-26-circus-sample/`). New acts keep to it.

- **Dark hall, lit performer** (owner, 2026-12-26: a bright background is hard to look at). The cloth, the crowd and the sand lie in a cool plum dark; the follow lamp, the coloured beams and the bulbs draw in it, and whoever acts is the brightest thing to see. The levels are `levelOf` and `night` in `stage.hot.ts`; only the burst lifts the house, and never to daylight.
- **One rule to the very end.** The tenth bulb is won by the same move as the other nine. A last trick that wants a new move without showing it reads as a game that does not end. When the last bulb is lit the act is over by itself.
- **The thing that needs you is the brightest thing.** On the sticks a lamp falls on the plate that calls, a gold ring closes round it and turns coral when it is late, and the hand taps on that very plate. Never dim what asks for help. One tap, one bulb.
- **Show the right moment, on the thing itself.** Light falls from the hanging chair to where it would land and flares gold while a tap is right; the hand comes down only then. The hand comes back for whoever has just fallen.
- **Every tap gets an answer.** After an act a tap brings out the stars, and the next one goes on.
- **Held breath, then the burst.** While something can still go wrong the hall is dim, the crowd sits still and one lamp follows the performer. When it works, every lamp, voice and arm goes up at once. Never let the crowd cheer all the time.
- **Animals are partners.** From the fifth night on they play along (owner, 2026-12-26). They keep their real shapes from the safari (`rendering/acts/animal.ts`), wear a hat, a ruff or a rug, and only do what is fun for them: no whip, no cage, no fire near them that they do not put out themselves. A ring they jump through is made of light.
- **No numbers during an act.** Ten bulbs on the arch show how far one is; a hand shows what to do, beside the performer and never over them.
- One set of colours in and out of the tent (`src/circusShapes.ts`): coral, cream, velvet, gold, sand and plum. Shaded gold hems and seams, never outlines.
- **No dark screen on the way in:** until the hall is built the velvet hangs there (drawn by the page itself, with three bulbs that wink), and it parts only when there is something behind it.
- Costumes are sewn onto the player's own body (`src/games/circus/rendering/performer.ts`): the same face and skin, with the hair lying flat under a hat.
- A doorway never shows an empty inside: hang cloth in it with the dark behind (`tentDark`).
- **A place one plays in is walked into.** The tent has an open door: going in between the curtains starts the game (`insideCircus` in `src/circusLayout.ts`, `onCircus` in `src/App.tsx`), and leaving puts the walker back on the carpet outside. The round button stays for whoever would rather press it.
- The tent, its porch and its carpet are separate things for the see-through effect (`tentThings`), and the game begins before the tent in front of the walker could fade. Anything wider than 13 m brings its own outline this way, because `groupBlocks` does not join parts into something that wide.
- **A big top is big**: about 26 m across and 14 m to the flags, twice as high as any house. It stands on two poles with the cloth sinking a little between them; make it longer, not only higher, when it has to grow.
- Every act has its own light: a colour for the house (`tint`) and for the lamps (`hues`). Blue for the rope, a rainbow for the plates, violet for the hats. Cool teal for the trapeze, rose for the silks, amber for the seesaw.
- **Light draws the way.** A flight is an arc of light with its arrowhead at the other bar, and it flares gold while letting go is right. On the silks a gold path ends in a star, turns pink behind the artist and goes out with an ember at its end. On the seesaw one big arrow stays beside whoever flies. Light that changes its shape is a `stage.light` made with `living`.
- **The hand does the very move**: it presses and stays (`hold`), lifts (`release`), runs along the path (`follow`) or strokes the way of the arrow (`swipe-*`). It lies low in the middle, or on the thing itself.
- An act led in all four ways gives its measure as `half` and `middle`, so that a finger counts the same metres up and across on every screen (`placeAt` in `stage.ts`). An act that stands on the sand and flies high is seen `lower`.
- A tilt must be seen from the front, so the rope runs from the back of the ring to the front, a little aslant. Whoever falls is always caught: by a hand on the rope, a net or a foot.
- What the hands do must not hide the face. Whoever works behind a table or a row of sticks stands on a step or beside them.
- A turned body goes through `lathe` in `src/circusShapes.ts`. `spun` with its outline written from the bottom turns its skin inwards, and what lies under it shows through.
- **Nothing stands before a face.** A door, a bar or a rim never crosses the face of whoever performs: the cabinet has one wide door for that reason.
- **Costumes are earned in the circus and worn in the city** (`src/cityCostume.ts`): the same clothes as in the ring, chosen in the character studio, over one's own face and hair. Choosing any other piece of clothing takes the costume off. The studio shows only costumes that were earned.
- **The grand show reuses, it adds no rule** (`src/games/circus/gameplay/gala.ts`): ten held breaths from all the nights, never the same move twice running, one bulb each. The next act is made while the tent cheers, and the velvet hides the change.
- **Each level is a way of its own** (owner, 2026-12-28): what moves, where it comes from or what the finger does changes from one level to the next, from the first second on. Faster or narrower alone is not a level, nor is another finale. All ninety are in [CIRCUS-LEVELS.md](CIRCUS-LEVELS.md); a new act gets its row there first.
- **Levels run on into each other.** Each level opens with the 1 2 3 backdrop and nothing is tapped between them; a tap is asked for only when the whole act is done.
- **Show where to go.** An act never hides the right place and asks the player to search for it: the target is a thing one can see, like the padlock of the chest, and what is moved into it too.
- **Acts to remember say whose turn it is.** An eye while the act shows and a hand on the player's turn, the length of the pattern counted out in numbers, and on the first level the pointing hand does it once while it is shown.
- **How far it is to the end is seen.** What has to be done is counted where the player looks, like the ten stars in the middle of the ball of steel: an act whose goal cannot be seen reads as one that never ends.
- **The whole of the performer and of the animal is seen.** The player does not stand in front of what is to be hit or tapped: move them to a side, make them smaller or lift the things above them.
- **A load never hides the face.** What is lifted comes up behind the performer and goes over the head at the very end; what is thrown up in front passes beside or above the face. What is held out, like the hat of the doves, stays at the chest.
- **Gold never lies.** What turns to gold means "now": a tap in that very moment works, and so does one that comes a tenth of a second later. The rule that lights it is tested both ways (`throwNow`, `fireNow`, `jumpNow`).
- What is dangerous glows red before it comes, right where it will be; what one should touch or follow glows gold. No act mixes the two up.
- Whoever sits on something keeps their seat: a view sets the place of its artist in every frame, since the dressing room borrows them in between.
- The dressing room has one rack for each night, in one row. **Nothing is shown ahead** (owner, 2026-12-26): acts open one after the other (`isOpen` in `circusSave.ts`), a costume that is not open yet is a black shape without a name, and a rack that is not open yet is not there at all.
