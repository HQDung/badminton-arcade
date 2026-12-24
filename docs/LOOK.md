# The Look: how everything in the game is shaped, coloured and checked

This guide is binding for every feature, by any person or agent. `src/look.test.ts` enforces the parts a
machine can check. If a new prompt or review brings a new rule or formula, add it here in the same change.

**The style in one line:** real, smooth shapes in flat colour with one soft shadow tone, in the game's own
colours. It is inspired by bruno-simon.com, but never uses that site's pink and purple palette.

## 1. What the owner decided

| Rule | What it means |
| --- | --- |
| Smooth means the real shape | A box with rounded edges is still a box. A duck has a breast, a neck and a bill; a bottle is turned; cloth hangs. |
| Every item counts | Bottles, bolts, petals and birds far away get the same care as characters. |
| Natural proportions | No square heads, thin necks, pinched limbs or swollen joints. |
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
| People in the city | `personPieces`, `headPieces`, `armPieces`, `legPieces`, `torsoPieces`; seated crowd: `fanPieces` | `src/peopleShapes.ts` |
| Everyday items | an existing item first, else a new function made of `spun`, `bar`, `pebble`, `plate` | `src/itemShapes.ts` |
| Trees, boats, birds, roofs, bikes | the same, plus `sheetData` for sails, leaves, wings and tiles | `src/sceneryShapes.ts` |
| The primitives | `turnedData`, `loftData`, `eggData`, `ringData`, `rodData`, `drumData`, `placed` | `src/roundShapes.ts` |
| Building parts, kerbs, slabs | `geometry.box`, which eases its edges; `geometry.prop` picks a rod or a drum when it fits | `src/geometry.ts` |
| Animals, characters, creatures | sculpted as one body from distance fields | `scripts/soft/animals.mjs`, `people.mjs`, `dock.mjs` |
| Built things as model files | rackets, ship, stage, stalls | `scripts/soft/kit.mjs` |
| Fish and fishing gear | from their Forma sources | `scripts/soft/fishing.mjs` |
| Simple Forma models | eased from their Forma sources | `scripts/soft/from-forma.mjs` |

Choose by the shape of the real thing:

- **Turned** (bottle, pot, lamp, tower, wheel hub): one profile with `spun` / `turnedData`. Never stacked cylinders.
- **Drawn out** (arm, trunk, handle, rope, frame): a tube through points with changing radius, `bar` / `loftData`. Join tubes inside each other.
- **Full** (fruit, head, stone, leaf mass): `pebble` / `eggData`; overlap several for a crown.
- **Thin** (sail, wing, awning, petal, roof tile): `sheetData` with a real curve and a little thickness.
- **Alive** (animal, person): one continuous skin. Do not leave seams between head, neck and body.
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

- Keep a fallback in code for a model that fails to load, also in real shapes.

## 6. Keeping it fast

- One item is one mesh; the same item many times is thin instances; still scenery is merged into its batch.
- Moving parts are marked inside the mesh (the `uv2.y` flutter value of wings and flowers) instead of being separate meshes.
- Sides follow size: `sidesFor(radius)` gives 6 to 24. Do not raise them for things seen from far away.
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

## 8. Mistakes already made here

| Mistake | Do this instead |
| --- | --- |
| Rebuilt an approved design from rough shapes | Port its own surfaces and light |
| Smoothed a block model so much that limbs pinched | Sculpt it, or use a weaker setting and look closely |
| Racket strings vanished in a sculpted model | Draw thin wires as tubes |
| Replaced a prop that was already good | Compare first and keep the better one |
| A flat disc lay exactly on a wall and flickered | Lift it at least `0.03` off the surface |
| Fell back on a box because the item was small | Small things are seen close up too |
| Reported "all done" from a few captures | Count the items and look at each one |
