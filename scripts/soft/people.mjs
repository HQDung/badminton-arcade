// The four club players' heads and the rivals' bodies: node scripts/soft/people.mjs
// Same sockets, sizes and colours as the Forma parts in src/assets/court/people. A part faces
// +z, except Zinnia's head, which faces -z like the player's own rig.
import { pack } from './pack.mjs'
import { meshesWith, mirror, patch, slab, turnedBy } from './shapes.mjs'
import { blend, block, caps, cut, grow, planes, solid } from '../square-solid.mjs'

const box = (r) => [[-r, -r, -r], [r, r, r]]
const part = (material, f, r = 0.32, cell = 0.0125, slack = 0.0016, at = [0, 0, 0]) => ({ material, f, lo: box(r)[0].map((v, i) => v + at[i]), hi: box(r)[1].map((v, i) => v + at[i]), cell, slack })
/** Upright square eyes with a light in the corner, flat on a face whose front is at z. */
const eyes = (x, y, z, r = 0.025, front = 1) => [
  part('ink', mirror(block([x, y, z * front], [r * 2.2, r * 3.4, 0.016], { worn: 0.16 })), r * 2.6, r / 3, r * 0.05, [0, y, z * front]),
  part('gleam', mirror(block([x + r * 0.34, y + r * 0.8, (z + 0.0085) * front], [r * 0.7, r * 0.95, 0.006], { worn: 0.1 })), r * 1.2, r / 6, r * 0.04, [0, y + r * 0.8, (z + 0.0085) * front]),
  part('gleam', mirror(block([x - r * 0.4, y - r * 0.85, (z + 0.0085) * front], [r * 0.42, r * 0.5, 0.006], { worn: 0.1 })), r * 1.2, r / 7, r * 0.04, [0, y - r * 0.85, (z + 0.0085) * front]),
].map((p) => ({ ...p, lo: [-x - r * 1.6, p.lo[1], p.lo[2]], hi: [x + r * 1.6, p.hi[1], p.hi[2]] }))
const any = (...f) => (x, y, z) => Math.min(...f.map((g) => g(x, y, z)))

const c = (...color) => ({ pbrMetallicRoughness: { baseColorFactor: [...color, 1], metallicFactor: 0, roughnessFactor: 0.93 } })
const shared = { ink: c(0.018, 0.02, 0.034), gleam: c(1, 0.98, 0.93) }

function kiki() {
  const skull = block([0, 0, -0.005], [0.39, 0.35, 0.36], { low: 1.03, high: 0.93, worn: 0.24 }), snout = block([0, -0.088, 0.17], [0.21, 0.125, 0.07], { high: 0.9, worn: 0.24 })
  // One ear stands, the other folds over halfway, as on Kiki's Forma head.
  const stand = (r) => blend(0.006, caps([-0.085, 0.13, -0.02], [-0.108, 0.3, -0.026], 0.042 * r, 0.05 * r), caps([-0.108, 0.3, -0.026], [-0.124, 0.45, -0.03], 0.05 * r, 0.034 * r))
  const fold = (r) => blend(0.006, caps([0.085, 0.13, -0.02], [0.112, 0.29, -0.022], 0.042 * r, 0.048 * r), caps([0.112, 0.29, -0.022], [0.2, 0.33, -0.01], 0.048 * r), caps([0.2, 0.33, -0.01], [0.27, 0.235, 0.01], 0.048 * r, 0.032 * r))
  const flat = (f, z0 = 0) => (x, y, z) => f(x, y, (z - z0) * 1.5) * 0.8
  return [part('coat', skull), part('ear', flat(any(stand(1), fold(1))), 0.52, 0.0125), part('light', cut(0.001, flat(any(stand(0.56), fold(0.56)), 0.0165), (_x, y) => 0.19 - y), 0.52, 0.0095, 0.001),
    part('light', snout, 0.2, 0.0115, 0.0014, [0, -0.085, 0.17]), part('light', block([0, 0.1, 0.166], [0.062, 0.15, 0.03], { low: 0.6, high: 0.86, worn: 0.3 }), 0.12, 0.0085, 0.001, [0, 0.1, 0.17]),
    part('face', block([0, -0.05, 0.207], [0.056, 0.034, 0.022], { low: 0.7, worn: 0.3 }), 0.06, 0.0065, 0.0008, [0, -0.05, 0.2]), part('face', any(block([0, -0.082, 0.2055], [0.009, 0.034, 0.006]), mirror(block([0.017, -0.103, 0.2055], [0.034, 0.009, 0.006]))), 0.06, 0.004, 0.0005, [0, -0.09, 0.2]), ...eyes(0.108, 0.034, 0.173, 0.023)]
}
function bruno() {
  const skull = block([0, 0.002, -0.005], [0.45, 0.37, 0.35], { low: 1.03, high: 0.94, worn: 0.26 })
  const snout = block([0, -0.07, 0.18], [0.27, 0.145, 0.14], { high: 0.86, worn: 0.24 }), ears = mirror(block([0.168, 0.185, -0.02], [0.13, 0.115, 0.075], { high: 0.86, worn: 0.36 }))
  return [part('coat', skull, 0.32), part('ear', ears, 0.28), part('light', snout, 0.16, 0.0115, 0.0014, [0, -0.06, 0.18]), part('light', mirror(block([0.168, 0.185, 0.019], [0.074, 0.064, 0.012], { worn: 0.3 })), 0.24, 0.0075, 0.001, [0, 0.15, 0]),
    part('face', block([0, -0.018, 0.25], [0.076, 0.044, 0.034], { low: 0.74, worn: 0.3 }), 0.07, 0.007, 0.0008, [0, -0.02, 0.24]), part('face', any(block([0, -0.056, 0.251], [0.01, 0.04, 0.006]), mirror(block([0.021, -0.08, 0.251], [0.042, 0.01, 0.006]))), 0.06, 0.004, 0.0005, [0, -0.065, 0.25]), ...eyes(0.133, 0.042, 0.171, 0.022)]
}
function zinnia() {
  const skull = block([0, 0.005, 0.005], [0.4, 0.34, 0.34], { low: 1.02, high: 0.94, worn: 0.24 }), snout = block([0, -0.066, -0.2], [0.27, 0.135, 0.14], { high: 0.9, worn: 0.22 })
  const ears = mirror(turnedBy(block([0.13, 0.225, 0.01], [0.105, 0.19, 0.075], { high: 0.7, worn: 0.24 }), [0, 0, -0.2], [0.13, 0.13, 0]))
  return [part('coat', skull), part('dark', ears, 0.36, 0.0115), part('coat', mirror(turnedBy(block([0.13, 0.205, -0.03], [0.05, 0.11, 0.012], { high: 0.6, worn: 0.3 }), [0, 0, -0.2], [0.13, 0.13, 0])), 0.32, 0.0085, 0.001),
    part('light', snout, 0.2, 0.0115, 0.0014, [0, -0.066, -0.2]), part('dark', block([0, -0.022, -0.272], [0.092, 0.056, 0.036], { low: 0.8, worn: 0.3 }), 0.08, 0.007, 0.0008, [0, -0.02, -0.27]),
    part('dark', any(block([0, -0.068, -0.2705], [0.009, 0.036, 0.006]), mirror(block([0.019, -0.09, -0.2705], [0.038, 0.009, 0.006]))), 0.06, 0.004, 0.0005, [0, -0.075, -0.27]), ...eyes(0.118, 0.05, 0.166, 0.023, -1)]
}
function orson() {
  const skull = block([0, -0.01, 0], [0.37, 0.36, 0.34], { low: 0.96, high: 0.9, worn: 0.28 })
  return [part('coat', skull), part('light', block([0, -0.022, 0.165], [0.28, 0.25, 0.024], { worn: 0.4 }), 0.2, 0.0095, 0.001, [0, -0.02, 0.165]),
    part('bill', block([0, -0.075, 0.225], [0.165, 0.07, 0.14], { fore: 0.8, high: 0.86, worn: 0.24 }), 0.12, 0.0085, 0.001, [0, -0.07, 0.22]), part('coat', caps([0, 0.17, 0.02], [0, 0.215, -0.03], 0.024, 0.012), 0.09, 0.007, 0.001, [0, 0.18, 0]), ...eyes(0.09, 0.036, 0.179, 0.024)]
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
function write(file, parts, tone, budget) {
  const made = meshesWith(solid, planes, parts, budget)
  pack(`court/people/soft/${file}.glb`, [{ name: file, surfaces: parts.map(({ material }, i) => ({ material, ...made[i] })) }], { ...shared, ...tone }, 'scripts/soft/people.mjs')
}
const heads = { zinnia, kiki, bruno, orson }
for (const [name, make] of Object.entries(heads)) write(`block-${name}`, make(), tones[name], 2600)
for (const name of ['kiki', 'bruno']) {
  const bear = name === 'bruno', w = bear ? 0.26 : 0.18, k = kits[name]
  write(`${name}-head`, heads[name](), tones[name], 2600)
  // Shirt, neck and hem are one block that narrows to the shoulders.
  const torso = block([0, -0.035, 0], [w * 2.02, 0.5, bear ? 0.32 : 0.27], { high: 0.88, low: bear ? 1 : 0.98, worn: 0.24 })
  const neck = block([0, 0.24, 0], [bear ? 0.2 : 0.17, 0.17, 0.15], { worn: 0.2 })
  // Bruno's open vest: two raised panels and a clasp between them. Kiki's shirt: one slanted bar on the chest.
  const front = bear ? [part('vest', mirror(block([0.104, 0.0, 0.152], [0.188, 0.3, 0.034], { worn: 0.24 })), 0.24, 0.0095, 0.001, [0, 0, 0.15]), part('accent', block([0, 0.03, 0.166], [0.036, 0.066, 0.024], { worn: 0.3 }), 0.06, 0.006, 0.0008, [0, 0.03, 0.166])]
    : [part('accent', turnedBy(block([0, 0.045, 0.132], [0.3, 0.078, 0.026], { worn: 0.24 }), [0, 0, 0.5], [0, 0.045, 0.132]), 0.2, 0.0085, 0.001, [0, 0.045, 0.13])]
  write(`${name}-torso`, [part('coat', torso, 0.36, 0.016), ...front, part('fur', neck, 0.36, 0.014), part('accent', block([0, 0.212, 0], [bear ? 0.27 : 0.235, 0.034, 0.2], { high: 0.92, worn: 0.3 }), 0.36, 0.0095)], k, 1700)
  const sleeve = blend(0.006, caps([0, 0.01, 0], [0, -0.13, 0], 0.078, 0.079), caps([0, -0.13, 0], [0, -0.26, 0.003], 0.079)), cloth = cut(0.004, sleeve, (_x, y) => -0.215 - y)
  const fore = blend(0.006, caps([0, -0.16, 0.006], [0, -0.28, 0.011], 0.056, 0.059), caps([0, -0.28, 0.011], [0, -0.35, 0.013], 0.059, 0.056))
  const arm = [part('coat', cloth, 0.32, 0.0135), part('accent', cut(0.003, grow(sleeve, 0.005), slab(1, -0.217, -0.188)), 0.3, 0.0115), part('fur', fore, 0.4, 0.0125)]
  write(`${name}-arm`, arm, k, 900)
  if (bear) write('bruno-arm-r', [...arm, part('accent', cut(0.003, grow(fore, 0.012), slab(1, -0.32, -0.24)), 0.4, 0.0125)], k, 1200)
  const shoe = blend(0.01, block([0, 0.075, 0.045], [0.17, 0.115, 0.285], { high: 0.9, worn: 0.3 }), block([0, 0.12, -0.02], [0.14, 0.07, 0.14], { worn: 0.24 }))
  write(`${name}-leg`, [part('fur', caps([0, 0.62, 0], [0, 0.12, 0], 0.07, 0.06), 0.7, 0.015), part('shoe', shoe, 0.22, 0.0125), part('sole', block([0, 0.026, 0.045], [0.184, 0.038, 0.3], { worn: 0.3 }), 0.22, 0.0125), part('accent', mirror(block([0.0845, 0.085, 0.02], [0.014, 0.028, 0.1], { worn: 0.2 })), 0.16, 0.0055, 0.0008, [0, 0.085, 0.02])], k, 1100)
}
