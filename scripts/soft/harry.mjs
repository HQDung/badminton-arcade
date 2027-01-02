// The Harry Potter pistol as one smooth thing: long silver upper profile, dark sights
// and trigger, curved trigger guard, angled grip. Coordinates are glTF's (y up, -z muzzle),
// the grip top sits at the origin so it anchors to the right hand. It also writes the
// strict model and spec used by verify-forma-models from the same numbers.
// Usage: node scripts/soft/harry.mjs
import { writeFileSync } from 'node:fs'
import { pack } from './pack.mjs'
import { rbox, tube, blend, meshes } from './shapes.mjs'

const paint = (color) => ({ pbrMetallicRoughness: { baseColorFactor: [...color, 1], metallicFactor: 0, roughnessFactor: 0.82 } })
const materials = {
  'pistol slide': paint([0.679, 0.716, 0.749]),
  'pistol frame': paint([0.026, 0.028, 0.032]),
  'pistol sights': paint([0.019, 0.021, 0.023]),
}
const part = (material, f, lo, hi, cell, slack = cell * 0.08) => ({ material, f, lo, hi, cell, slack })

// Long silver upper profile with a stepped muzzle and a small front rib.
const slide = blend(0.008,
  rbox([0, 0.052, -0.055], [0.018, 0.024, 0.125], 0.010),
  rbox([0, 0.066, -0.09], [0.008, 0.008, 0.07], 0.004),
  rbox([0, 0.052, -0.182], [0.016, 0.020, 0.025], 0.009),
  rbox([0, 0.052, -0.205], [0.010, 0.012, 0.012], 0.005),
)

// Lower receiver, angled grip and curved trigger guard as one frame.
const receiver = blend(0.012,
  rbox([0, 0.006, -0.03], [0.016, 0.017, 0.085], 0.008),
  rbox([0, 0.017, 0.046], [0.015, 0.014, 0.032], 0.008),
)
const grip = blend(0.03,
  rbox([0, -0.014, 0.008], [0.019, 0.030, 0.026], 0.016),
  rbox([0, -0.048, 0.022], [0.020, 0.034, 0.028], 0.016),
  rbox([0, -0.086, 0.038], [0.019, 0.036, 0.028], 0.016),
)
const guard = tube(0.008,
  [0, -0.010, -0.095, 0.008], [0, -0.035, -0.092, 0.007],
  [0, -0.052, -0.068, 0.007], [0, -0.058, -0.036, 0.007], [0, -0.042, -0.016, 0.008],
)
const frame = blend(0.012, receiver, grip, guard)

// Dark sights at the rear and front and a small hammer behind the slide.
const frontSight = rbox([0, 0.081, -0.16], [0.007, 0.006, 0.012], 0.003)
const rearSight = rbox([0, 0.082, 0.045], [0.013, 0.006, 0.011], 0.003)
const hammer = rbox([0, 0.070, 0.067], [0.010, 0.008, 0.009], 0.003)
const trigger = tube(0.004, [0, -0.024, -0.055, 0.005], [0, -0.046, -0.048, 0.005])
const sights = blend(0.004, frontSight, rearSight, hammer, trigger)

const parts = [
  part('pistol slide', slide, [-0.035, 0.015, -0.225], [0.035, 0.095, 0.085], 0.011, 0.0008),
  part('pistol frame', frame, [-0.035, -0.135, -0.14], [0.035, 0.045, 0.085], 0.010, 0.0007),
  part('pistol sights', sights, [-0.022, -0.06, -0.185], [0.022, 0.095, 0.085], 0.0075, 0.0005),
]

const made = meshes(parts, 2600)
const surfaces = parts.map(({ material }, i) => ({ material, positions: made[i].positions, normals: made[i].normals, indices: made[i].indices }))
const node = [{ name: 'pistol', surfaces }]
pack('harry/soft/pistol.glb', node, materials, 'scripts/soft/harry.mjs')
pack('harry/pistol.glb', node, materials, 'scripts/soft/harry.mjs')

const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]
let triangles = 0
for (const surface of surfaces) {
  triangles += surface.indices.length / 3
  for (let i = 0; i < surface.positions.length; i += 3) {
    for (let axis = 0; axis < 3; axis++) {
      const value = Math.round(surface.positions[i + axis] * 4096) / 4096
      if (value < min[axis]) min[axis] = value
      if (value > max[axis]) max[axis] = value
    }
  }
}
const spec = {
  units: 'm',
  formaToGlb: ['+X', '+Z', '-Y'],
  localOrigin: [0, 0, 0],
  bounds: { min, max },
  sceneOrigin: [0, 0, 0],
  triangles,
  materials: Object.entries(materials).map(([name, material]) => ({
    name, color: material.pbrMetallicRoughness.baseColorFactor.slice(0, 3), metallic: 0, roughness: 0.82,
  })),
  anchors: { grip: [0, 0, 0] },
  surfaceProbes: [],
}
writeFileSync(new URL('../../src/assets/harry/pistol.json', import.meta.url), `${JSON.stringify(spec, null, 2)}\n`)
