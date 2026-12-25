// The four club players' heads and the rivals' bodies: node scripts/soft/people.mjs
// Same sockets, sizes and colours as the Forma parts in src/assets/court/people. A part faces
// +z, except Zinnia's head, which faces -z like the player's own rig.
import { pack } from './pack.mjs'
import { blend, caps, cut, ell, grow, meshes, mirror, patch, rbox, slab, tube, turnedBy } from './shapes.mjs'

const box = (r) => [[-r, -r, -r], [r, r, r]]
const part = (material, f, r = 0.32, cell = 0.0125, slack = 0.0016, at = [0, 0, 0]) => ({ material, f, lo: box(r)[0].map((v, i) => v + at[i]), hi: box(r)[1].map((v, i) => v + at[i]), cell, slack })
const eyes = (x, y, z, r = 0.021, front = 1) => [
  part('ink', mirror(ell([x, y, z * front], [r, r * 1.5, r * 0.62])), r * 2.4, r / 3, r * 0.05, [0, y, z * front]),
  part('gleam', mirror(ell([x + r * 0.28, y + r * 0.6, (z + r * 0.5) * front], [r * 0.26, r * 0.34, r * 0.2])), r * 1.2, r / 6, r * 0.04, [0, y + r * 0.6, (z + r * 0.4) * front]),
].map((p) => ({ ...p, lo: [-x - r * 1.5, p.lo[1], p.lo[2]], hi: [x + r * 1.5, p.hi[1], p.hi[2]] }))
const any = (...f) => (x, y, z) => Math.min(...f.map((g) => g(x, y, z)))

const c = (...color) => ({ pbrMetallicRoughness: { baseColorFactor: [...color, 1], metallicFactor: 0, roughnessFactor: 0.93 } })
const shared = { ink: c(0.018, 0.02, 0.034), gleam: c(1, 0.98, 0.93) }

function kiki() {
  const skull = blend(0.08, ell([0, 0, -0.005], [0.183, 0.17, 0.178]), mirror(ell([0.07, -0.062, 0.085], [0.088, 0.078, 0.086])))
  const ear = turnedBy(blend(0.03, ell([0.085, 0.3, -0.03], [0.048, 0.155, 0.026]), caps([0.08, 0.14, -0.02], [0.084, 0.24, -0.026], 0.036)), [-0.06, 0, -0.16], [0.08, 0.15, -0.02])
  // One ear stands, the other folds over halfway, as on Kiki's Forma head.
  const fold = (r) => tube(0.02, [0.085, 0.13, -0.02, 0.036 * r], [0.12, 0.27, -0.026, 0.045 * r], [0.185, 0.335, -0.01, 0.045 * r], [0.262, 0.27, 0.02, 0.03 * r]), flat = (x, y, z) => fold(1)(x, y, -0.02 + (z + 0.02) * 1.55) * 0.8
  const ears = (x, y, z) => Math.min(ear(-x, y, z), flat(x, y, z))
  return [part('coat', skull), part('ear', ears, 0.5, 0.0125), part('light', patch(ears, (x, y, z) => Math.max(Math.min(turnedBy(ell([0.085, 0.3, 0.0], [0.028, 0.125, 0.05]), [-0.06, 0, -0.16], [0.08, 0.15, -0.02])(-x, y, z), fold(0.58)(x, y, -0.02)), -0.02 - z)), 0.5, 0.018),
    part('light', patch(skull, any(ell([0, -0.075, 0.16], [0.1, 0.062, 0.09]), ell([0, 0.12, 0.13], [0.03, 0.08, 0.08]))), 0.3, 0.02),
    part('face', ell([0, -0.03, 0.181], [0.026, 0.018, 0.016]), 0.05, 0.007, 0.0008, [0, -0.03, 0.18]), part('face', any(caps([0, -0.045, 0.184], [0, -0.066, 0.18], 0.0045), mirror(caps([0, -0.066, 0.18], [0.024, -0.075, 0.174], 0.0045))), 0.04, 0.0045, 0.0005, [0, -0.06, 0.18]), ...eyes(0.1, 0.034, 0.147)]
}
function bruno() {
  const skull = blend(0.09, ell([0, 0, -0.005], [0.226, 0.187, 0.182]), mirror(ell([0.1, -0.07, 0.05], [0.115, 0.095, 0.105])))
  const snout = ell([0, -0.052, 0.155], [0.102, 0.074, 0.085]), ears = mirror(ell([0.165, 0.155, -0.015], [0.066, 0.066, 0.036]))
  return [part('coat', blend(0.02, skull, snout), 0.32), part('ear', ears, 0.27),
    part('light', grow(snout, 0.004), 0.16, 0.0115, 0.0014, [0, -0.05, 0.15]), part('light', mirror(ell([0.166, 0.156, 0.012], [0.039, 0.04, 0.018])), 0.24, 0.0095, 0.001, [0, 0.15, 0]),
    part('face', ell([0, -0.018, 0.232], [0.036, 0.024, 0.02]), 0.06, 0.008, 0.0008, [0, -0.02, 0.23]), part('face', any(caps([0, -0.036, 0.243], [0, -0.062, 0.241], 0.005), mirror(caps([0, -0.062, 0.241], [0.032, -0.075, 0.23], 0.005))), 0.05, 0.0048, 0.0005, [0, -0.055, 0.235]), ...eyes(0.127, 0.042, 0.145, 0.022)]
}
function zinnia() {
  const skull = blend(0.06, ell([0, 0.01, 0], [0.19, 0.162, 0.17]), tube(0.04, [0, -0.045, -0.11, 0.085], [0, -0.062, -0.235, 0.034]), mirror(tube(0.05, [0.1, -0.05, -0.04, 0.09], [0.21, -0.085, 0.01, 0.018])))
  const ears = mirror(turnedBy(blend(0.02, ell([0.13, 0.18, 0.01], [0.064, 0.06, 0.032]), caps([0.13, 0.19, 0.01], [0.13, 0.285, 0.012], 0.04, 0.007)), [0, 0, -0.2], [0.13, 0.13, 0]))
  return [part('coat', skull), part('light', patch(skull, any((x, y, z) => Math.max(y + 0.035 + z * 0.12 - Math.abs(x) * 0.12, z - 0.05), mirror(ell([0.095, 0.085, -0.15], [0.03, 0.017, 0.05])))), 0.3, 0.02),
    part('coat', ears, 0.34), part('dark', patch(ears, (_x, y) => 0.225 - y), 0.34, 0.02), part('light', mirror(turnedBy(ell([0.13, 0.19, -0.021], [0.034, 0.055, 0.014]), [0, 0, -0.2], [0.13, 0.13, 0])), 0.3, 0.0095, 0.001),
    part('dark', ell([0, -0.045, -0.262], [0.027, 0.02, 0.018]), 0.05, 0.007, 0.0008, [0, -0.045, -0.26]), ...eyes(0.108, 0.03, 0.142, 0.02, -1)]
}
function orson() {
  const skull = blend(0.06, ell([0, 0.005, 0], [0.18, 0.172, 0.172]), ell([0, -0.1, 0], [0.15, 0.1, 0.145]))
  return [part('coat', skull), part('light', patch(skull, any(mirror(ell([0.075, 0.01, 0.15], [0.085, 0.095, 0.1])), ell([0, -0.1, 0.13], [0.1, 0.075, 0.1]))), 0.3, 0.02),
    part('bill', blend(0.01, tube(0.02, [0, -0.035, 0.15, 0.045], [0, -0.058, 0.275, 0.012]), ell([0, -0.055, 0.17], [0.055, 0.02, 0.05])), 0.12, 0.0095, 0.001, [0, -0.045, 0.21]), part('coat', tube(0.01, [0, 0.16, 0.02, 0.02], [0, 0.215, -0.03, 0.006]), 0.09, 0.008, 0.001, [0, 0.18, 0]), ...eyes(0.105, 0.036, 0.143, 0.021)]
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
  const made = meshes(parts, budget)
  pack(`court/people/soft/${file}.glb`, [{ name: file, surfaces: parts.map(({ material }, i) => ({ material, ...made[i] })) }], { ...shared, ...tone }, 'scripts/soft/people.mjs')
}
const heads = { zinnia, kiki, bruno, orson }
for (const [name, make] of Object.entries(heads)) write(`block-${name}`, make(), tones[name], 2600)
for (const name of ['kiki', 'bruno']) {
  const bear = name === 'bruno', w = bear ? 0.26 : 0.18, k = kits[name]
  write(`${name}-head`, heads[name](), tones[name], 2600)
  const torso = blend(0.07, rbox([0, 0.04, 0], [w * 0.98, 0.2, 0.135], 0.12), rbox([0, -0.17, 0], [w * (bear ? 0.98 : 0.84), 0.12, bear ? 0.15 : 0.125], 0.1), ...(bear ? [ell([0, -0.1, 0.05], [0.2, 0.17, 0.15])] : []))
  const neck = tube(0.02, [0, 0.2, 0, 0.085], [0, 0.3, 0.005, 0.07])
  write(`${name}-torso`, [part('coat', torso, 0.34, 0.016), part('accent', patch(torso, bear ? (x, y, z) => Math.max(Math.abs(y - 0.03) - 0.035, -z) : (x, y) => Math.abs(y - x * 1.15 - 0.02) - 0.05), 0.34, 0.035),
    ...(bear ? [part('vest', patch(torso, (x, y, z) => Math.max(Math.abs(Math.abs(x) - 0.15) - 0.045, -z)), 0.34, 0.035)] : []), part('fur', neck, 0.36, 0.014), part('accent', cut(0.006, grow(neck, 0.013), slab(1, 0.225, 0.262)), 0.36, 0.0125)], k, 1700)
  const arm = [part('coat', cut(0.012, blend(0.03, tube(0.03, [0, 0.0, 0, 0.082], [0, -0.13, 0, 0.076], [0, -0.215, 0.004, 0.071])), (_x, y) => -0.215 - y), 0.32, 0.0135), part('accent', cut(0.004, grow(tube(0.03, [0, 0.0, 0, 0.082], [0, -0.13, 0, 0.076], [0, -0.215, 0.004, 0.071]), 0.004), slab(1, -0.212, -0.188)), 0.3, 0.0115), part('fur', tube(0.02, [0, -0.16, 0.006, 0.057], [0, -0.29, 0.012, 0.055], [0, -0.36, 0.013, 0.05]), 0.42, 0.0125)]
  write(`${name}-arm`, arm, k, 900)
  if (bear) write('bruno-arm-r', [...arm, part('accent', cut(0.008, grow(tube(0.02, [0, -0.16, 0.006, 0.057], [0, -0.29, 0.012, 0.055], [0, -0.36, 0.013, 0.05]), 0.014), slab(1, -0.32, -0.24)), 0.4, 0.0125)], k, 1200)
  const shoe = blend(0.04, ell([0, 0.066, 0.075], [0.08, 0.062, 0.115]), ell([0, 0.07, -0.02], [0.072, 0.07, 0.082]), caps([0, 0.09, -0.01], [0, 0.125, -0.012], 0.06)), flat = cut(0.01, shoe, (_x, y) => 0.012 - y)
  write(`${name}-leg`, [part('fur', tube(0.03, [0, 0.6, 0, 0.074], [0, 0.4, 0.008, 0.066], [0, 0.22, -0.004, 0.056], [0, 0.1, 0, 0.05]), 0.7, 0.015), part('shoe', flat, 0.2, 0.0125), part('sole', patch(flat, (_x, y) => y - 0.038), 0.2, 0.02)], k, 1100)
}
