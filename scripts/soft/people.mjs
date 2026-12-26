// The four club players' heads and the rivals' bodies: node scripts/soft/people.mjs
// Same sockets, sizes and colours as the Forma parts in src/assets/court/people. A part faces
// +z, except Zinnia's head, which faces -z like the player's own rig. Blocks are even ones (even.mjs):
// no meshed field, so no wavy edge; marks on a face hug it and follow its round edges.
import { cuts, tuft } from '../../src/blockShapes.ts'
import { about, body, box, mark, surface } from './even.mjs'
import { pack } from './pack.mjs'

const both = (make) => [-1, 1].flatMap(make)
/** Upright square eyes with two lights, flat on a face. */
const eyes = (face, x, y, r = 0.025, lift = 0.003) => both((s) => [
  mark('ink', face, s * x, y, r * 2.2, r * 3.4, { lift }),
  mark('gleam', face, s * x + r * 0.34, y + r * 0.8, r * 0.7, r * 0.95, { lift: lift + 0.003 }), mark('gleam', face, s * x - r * 0.4, y - r * 0.85, r * 0.42, r * 0.5, { lift: lift + 0.003 }),
])
/** A line down from the nose and a mouth across. */
const smile = (material, face, y, drop, wide, thick) => [mark(material, face, 0, y - drop / 2, thick, drop, { r: 0.002 }), mark(material, face, 0, y - drop, wide, thick, { r: thick * 0.4, lift: 0.0035 })]
/** A bent strip, such as an ear: [x, y, z, width, depth]. */
const strip = (material, points) => surface(material, tuft('', cuts.block, points).shape)

const c = (...color) => ({ pbrMetallicRoughness: { baseColorFactor: [...color, 1], metallicFactor: 0, roughnessFactor: 0.93 } })
const shared = { ink: c(0.018, 0.02, 0.034), gleam: c(1, 0.98, 0.93) }

function kiki() {
  const skull = box([0, 0, -0.005], [0.39, 0.35, 0.36], { low: 1.03, high: 0.93, r: 0.085, steps: 6 }), snout = box([0, -0.088, 0.16], [0.21, 0.125, 0.09], { high: 0.9, r: 0.03 })
  // One ear stands, the other folds over halfway, as on Kiki's Forma head.
  const stand = [[-0.085, 0.12, -0.02, 0.084], [-0.108, 0.3, -0.026, 0.1], [-0.126, 0.482, -0.03, 0.07]], fold = [[0.085, 0.12, -0.02, 0.084], [0.112, 0.29, -0.022, 0.096], [0.2, 0.33, -0.01, 0.096], [0.286, 0.212, 0.012, 0.066]]
  const lining = (ear) => ear.map(([x, y, z, w], i) => { const end = i === ear.length - 1, before = ear[i - 1]; return end ? [x + (before[0] - x) * 0.14, y + (before[1] - y) * 0.14, z + 0.0225, w * 0.54, 0.022] : [x, y, z + 0.0235, w * 0.54, 0.022] })
  return [body('coat', skull), ...[stand, fold].flatMap((ear) => [strip('ear', ear.map((p) => [...p, 0.062])), strip('light', lining(ear))]),
    body('light', snout), mark('light', skull, 0, 0.1, 0.062, 0.15, { low: 0.6, r: 0.012 }), body('face', box([0, -0.05, 0.207], [0.056, 0.034, 0.022], { low: 0.7, r: 0.009 })),
    ...smile('face', snout, 0.025, 0.04, 0.066, 0.009), ...eyes(skull, 0.108, 0.034, 0.023)]
}
function bruno() {
  const skull = box([0, 0.002, -0.005], [0.45, 0.37, 0.35], { low: 1.03, high: 0.94, r: 0.092, steps: 6 }), snout = box([0, -0.07, 0.18], [0.27, 0.145, 0.14], { high: 0.86, r: 0.036 })
  // The foot of an ear is narrow, so it stays inside the round corner of the head.
  const ears = [-1, 1].map((s) => box([s * 0.153, 0.198, -0.02], [0.134, 0.126, 0.075], { low: 0.62, high: 1, r: 0.034 }))
  return [body('coat', skull), ...ears.flatMap((ear) => [body('ear', ear), mark('light', ear, 0, 0.004, 0.078, 0.08, { r: 0.022 })]), body('light', snout),
    body('face', box([0, -0.018, 0.25], [0.076, 0.044, 0.034], { low: 0.74, r: 0.012 })), ...smile('face', snout, 0.036, 0.046, 0.084, 0.01), ...eyes(skull, 0.133, 0.042, 0.022)]
}
function zinnia() {
  const skull = box([0, 0.005, -0.005], [0.4, 0.34, 0.34], { low: 1.02, high: 0.94, r: 0.082, steps: 6 }), snout = box([0, -0.066, 0.2], [0.27, 0.135, 0.14], { high: 0.9, r: 0.03 })
  const ears = [-1, 1].map((s) => box([s * 0.13, 0.222, -0.01], [0.1, 0.19, 0.075], { high: 0.7, r: 0.026, roll: s * -0.2 }))
  return [body('coat', skull), ...ears.flatMap((ear) => [body('dark', ear), mark('coat', ear, 0, -0.018, 0.052, 0.12, { high: 0.66, r: 0.012 })]), body('light', snout),
    body('dark', box([0, -0.022, 0.272], [0.092, 0.056, 0.036], { low: 0.8, r: 0.014 })), ...smile('dark', snout, 0.02, 0.044, 0.076, 0.009), ...eyes(skull, 0.118, 0.045, 0.023)].map(about)
}
function orson() {
  const skull = box([0, -0.01, 0], [0.37, 0.36, 0.34], { low: 0.96, high: 0.9, r: 0.09, steps: 6 })
  return [body('coat', skull), mark('light', skull, 0, -0.012, 0.3, 0.262, { r: 0.05, lift: 0.004 }), body('bill', box([0, -0.075, 0.225], [0.165, 0.07, 0.14], { fore: 0.8, high: 0.86, r: 0.022 })),
    strip('coat', [[0, 0.15, 0.03, 0.05, 0.05], [0, 0.195, 0.004, 0.044, 0.044], [0, 0.226, -0.036, 0.024, 0.024]]), ...eyes(skull, 0.09, 0.046, 0.024, 0.008)]
}

const tones = {
  zinnia: { coat: c(0.57, 0.165, 0.056), light: c(0.82, 0.695, 0.478), dark: c(0.066, 0.045, 0.039) },
  kiki: { coat: c(0.72, 0.49, 0.37), ear: c(0.72, 0.49, 0.37), light: c(0.95, 0.87, 0.68), face: c(0.24, 0.1, 0.14) },
  bruno: { coat: c(0.27, 0.09, 0.045), ear: c(0.191, 0.077, 0.041), light: c(0.69, 0.4, 0.14), face: c(0.044, 0.026, 0.021) },
  orson: { coat: c(0.031, 0.056, 0.084), light: c(0.79, 0.803, 0.69), bill: c(0.628, 0.327, 0.091) },
}
const kits = {
  kiki: { coat: c(0.24, 0.035, 0.14), accent: c(0.831, 0.597, 0.931), fur: c(0.72, 0.49, 0.37), shoe: c(0.75, 0.5, 0.89), sole: c(0.93, 0.88, 0.82) },
  bruno: { coat: c(0.027, 0.082, 0.37), accent: c(0.69, 0.28, 0.05), vest: c(0.06, 0.14, 0.46), fur: c(0.27, 0.09, 0.045), shoe: c(0.69, 0.28, 0.05), sole: c(0.93, 0.88, 0.82) },
}
function write(file, surfaces, tone) {
  pack(`court/people/soft/${file}.glb`, [{ name: file, surfaces }], { ...shared, ...tone }, 'scripts/soft/people.mjs')
}
const heads = { zinnia, kiki, bruno, orson }
for (const [name, make] of Object.entries(heads)) write(`block-${name}`, make(), tones[name])
for (const name of ['kiki', 'bruno']) {
  const bear = name === 'bruno', w = bear ? 0.26 : 0.18, k = kits[name]
  write(`${name}-head`, heads[name](), tones[name])
  // Shirt, neck and hem are one block that narrows to the shoulders.
  const torso = box([0, -0.035, 0], [w * 2.02, 0.5, bear ? 0.32 : 0.27], { high: 0.88, low: bear ? 1 : 0.98, r: bear ? 0.074 : 0.064, steps: 6 })
  // Bruno's open vest: two panels and a clasp between them. Kiki's shirt: one slanted bar on the chest.
  const front = bear ? [...both((s) => mark('vest', torso, s * 0.104, 0.035, 0.19, 0.3, { r: 0.024, lift: 0.007 })), body('accent', box([0, 0.03, 0.156], [0.036, 0.066, 0.03], { r: 0.008 }))]
    : [mark('accent', torso, 0, 0.08, 0.3, 0.078, { turn: 0.5, r: 0.012, lift: 0.006 })]
  write(`${name}-torso`, [body('coat', torso), ...front, body('fur', box([0, 0.24, 0], [bear ? 0.2 : 0.17, 0.17, 0.15], { r: 0.03 })), body('accent', box([0, 0.212, 0], [bear ? 0.27 : 0.235, 0.034, 0.2], { high: 0.94, r: 0.01, round: 0.045 }))], k)
  // Straight sleeve, straight forearm; the turned-up hem has the same round corners.
  const arm = [body('coat', box([0, -0.0635, 0], [0.157, 0.303, 0.157], { r: 0.036, high: 0.98 })), body('accent', box([0, -0.2025, 0], [0.168, 0.03, 0.168], { r: 0.007, round: 0.04 })), body('fur', box([0, -0.253, 0.009], [0.116, 0.306, 0.116], { r: 0.03 }))]
  write(`${name}-arm`, arm, k)
  if (bear) write('bruno-arm-r', [...arm, body('accent', box([0, -0.28, 0.01], [0.138, 0.08, 0.138], { r: 0.012, round: 0.036 }))], k)
  write(`${name}-leg`, [body('fur', box([0, 0.375, 0], [0.14, 0.63, 0.14], { low: 0.86, r: 0.034 })), body('shoe', box([0, 0.075, 0.045], [0.17, 0.115, 0.285], { high: 0.9, r: 0.036 })), body('shoe', box([0, 0.118, -0.024], [0.142, 0.085, 0.138], { r: 0.014, round: 0.036 })),
    body('sole', box([0, 0.026, 0.045], [0.184, 0.038, 0.3], { r: 0.009, round: 0.044 })), ...both((s) => body('accent', box([s * 0.079, 0.085, 0.02], [0.014, 0.028, 0.1], { r: 0.004 })))], k)
}
