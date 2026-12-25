// Baked low-draw-call voxel character meshes for Wheelchair Race racers
// (player from Character Studio Appearance + 5 named Binh Minh elders).
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder'
import type { Scene } from '@babylonjs/core/scene'
import type { Appearance } from '../../../../characterAppearance'
import type { RacerModelKey } from './raceModels'

export type HeadgearKey = Extract<
  RacerModelKey,
  'elderCap' | 'elderNonLa' | 'elderBun' | 'elderBeret' | 'elderBandana'
> | 'none'

export type RacerLook = {
  jersey: string
  trim: string
  ink: string
  number: '1' | '2' | '3' | '4' | '5' | '6'
  skin: string
  hairColor: string
  hairStyle: 'short' | 'spiky' | 'bob' | 'long' | 'bun' | 'bald'
  eyeColor: string
  pantsColor: string
  shoeColor: string
  glasses: 'none' | 'round' | 'sunglasses'
  moustache: boolean
  beard: boolean
  earrings: boolean
  headgear: HeadgearKey
  scarf: boolean
}

export const ELDER_LOOKS: Record<string, RacerLook> = {
  'cu-tu': {
    jersey: '#ff745b',
    trim: '#fff3d6',
    ink: '#b5482c',
    number: '2',
    skin: '#e0a97e',
    hairColor: '#d7dbe2',
    hairStyle: 'short',
    eyeColor: '#2c2228',
    pantsColor: '#364454',
    shoeColor: '#5c4636',
    glasses: 'round',
    moustache: true,
    beard: false,
    earrings: false,
    headgear: 'elderBeret',
    scarf: false,
  },
  'ba-nam': {
    jersey: '#499ff5',
    trim: '#fff3d6',
    ink: '#2f66a8',
    number: '3',
    skin: '#f2c39d',
    hairColor: '#e2e5ec',
    hairStyle: 'bun',
    eyeColor: '#2e2530',
    pantsColor: '#2d3b4e',
    shoeColor: '#d9d4c7',
    glasses: 'none',
    moustache: false,
    beard: false,
    earrings: true,
    headgear: 'elderBun',
    scarf: false,
  },
  'ong-sau': {
    jersey: '#f5b841',
    trim: '#fff6de',
    ink: '#8f5f00',
    number: '4',
    skin: '#d99e70',
    hairColor: '#cfd4dc',
    hairStyle: 'bob',
    eyeColor: '#2e2220',
    pantsColor: '#3c3430',
    shoeColor: '#6f4e37',
    glasses: 'none',
    moustache: false,
    beard: false,
    earrings: false,
    headgear: 'elderNonLa',
    scarf: true,
  },
  'co-bay': {
    jersey: '#c06ef3',
    trim: '#fff2ff',
    ink: '#6b2e99',
    number: '5',
    skin: '#e7b188',
    hairColor: '#989ca6',
    hairStyle: 'short',
    eyeColor: '#2b2433',
    pantsColor: '#2b3242',
    shoeColor: '#f0ece2',
    glasses: 'sunglasses',
    moustache: false,
    beard: false,
    earrings: false,
    headgear: 'elderCap',
    scarf: true,
  },
  'chu-tam': {
    jersey: '#43c59e',
    trim: '#eafff5',
    ink: '#1d6e55',
    number: '6',
    skin: '#cf9264',
    hairColor: '#d8dce3',
    hairStyle: 'spiky',
    eyeColor: '#24292e',
    pantsColor: '#2c3d3f',
    shoeColor: '#ece7da',
    glasses: 'none',
    moustache: false,
    beard: false,
    earrings: false,
    headgear: 'elderBandana',
    scarf: false,
  },
}

export function lookFromAppearance(
  appearance?: Partial<Appearance>,
  fallbackJersey = '#cbe86b',
  fallbackInk = '#4c7a12',
): RacerLook {
  if (!appearance || appearance.original) {
    return {
      jersey: fallbackJersey,
      trim: '#fff6dd',
      ink: fallbackInk,
      number: '1',
      skin: '#f2c49b',
      hairColor: '#3c2c2e',
      hairStyle: 'short',
      eyeColor: '#28222a',
      pantsColor: '#2a3748',
      shoeColor: '#f6f3ea',
      glasses: 'none',
      moustache: false,
      beard: false,
      earrings: false,
      headgear: 'elderCap',
      scarf: false,
    }
  }
  const jersey = appearance.dress && appearance.dress !== 'none'
    ? (appearance.dressColor ?? fallbackJersey)
    : (appearance.topColor ?? fallbackJersey)
  const hairRaw = appearance.hair ?? 'short'
  const hairStyle: RacerLook['hairStyle'] =
    hairRaw === 'bald' ? 'bald'
      : hairRaw === 'spiky' ? 'spiky'
        : hairRaw === 'bun' ? 'bun'
          : hairRaw === 'bob' ? 'bob'
            : hairRaw.startsWith('long') || hairRaw === 'braids' || hairRaw === 'pigtails' || hairRaw === 'ponytail' ? 'long'
              : 'short'
  const eyewear = appearance.eyewear ?? 'none'
  const glasses: RacerLook['glasses'] =
    eyewear === 'sunglasses' ? 'sunglasses' : eyewear === 'glasses' ? 'round' : 'none'
  const hw = appearance.headwear ?? 'none'
  const headgear: HeadgearKey =
    hw === 'cap' ? 'elderCap'
      : hw === 'sports-headband' ? 'elderBandana'
        : 'none'
  return {
    jersey,
    trim: appearance.trimColor ?? '#fff6dd',
    ink: fallbackInk,
    number: '1',
    skin: appearance.skin ?? '#f2c49b',
    hairColor: appearance.hairColor ?? '#3c2c2e',
    hairStyle,
    eyeColor: appearance.eyeColor ?? '#28222a',
    pantsColor: appearance.bottomColor ?? '#2a3748',
    shoeColor: appearance.shoeColor ?? '#f6f3ea',
    glasses,
    moustache: appearance.moustache === true,
    beard: appearance.beard === true,
    earrings: appearance.hairAccessory === 'earrings',
    headgear,
    scarf: false,
  }
}

type BoxSpec = [x: number, y: number, z: number, w: number, h: number, d: number, hex: string]

const DIGITS: Record<string, readonly string[]> = {
  '1': ['010', '110', '010', '010', '111'],
  '2': ['111', '001', '111', '100', '111'],
  '3': ['111', '001', '111', '001', '111'],
  '4': ['101', '101', '111', '001', '001'],
  '5': ['111', '100', '111', '001', '111'],
  '6': ['111', '100', '111', '101', '111'],
  G: ['111', '100', '101', '101', '111'],
}

function shadeHex(hex: string, factor: number): string {
  return Color3.FromHexString(hex).scale(factor).toHexString()
}

function buildBakedMesh(scene: Scene, name: string, boxes: readonly BoxSpec[], material: StandardMaterial): Mesh {
  const positions: number[] = []
  const normals: number[] = []
  const colors: number[] = []
  const indices: number[] = []

  for (let b = 0; b < boxes.length; b++) {
    const [x, y, z, w, h, d, hex] = boxes[b]
    const tmp = CreateBox(`${name}_p${b}`, { width: w, height: h, depth: d }, scene)
    tmp.position.set(x, y, z)
    tmp.computeWorldMatrix(true)
    tmp.bakeCurrentTransformIntoVertices()
    const pos = tmp.getVerticesData('position')
    const norm = tmp.getVerticesData('normal')
    const idx = tmp.getIndices()
    const c = Color3.FromHexString(hex)
    if (pos && norm && idx) {
      const base = positions.length / 3
      for (let i = 0; i < pos.length; i += 3) {
        positions.push(pos[i], pos[i + 1], pos[i + 2])
        normals.push(norm[i], norm[i + 1], norm[i + 2])
        colors.push(c.r, c.g, c.b, 1)
      }
      for (let i = 0; i < idx.length; i++) indices.push(base + idx[i])
    }
    tmp.dispose()
  }

  const out = new Mesh(name, scene)
  const vd = new VertexData()
  vd.positions = positions
  vd.normals = normals
  vd.colors = colors
  vd.indices = indices
  vd.applyToMesh(out)
  out.material = material
  out.isPickable = false
  return out
}

export function buildRacerCharacterMeshes(
  scene: Scene,
  id: string,
  look: RacerLook,
  sharedMat: StandardMaterial,
): { torsoMesh: Mesh; headMesh: Mesh; legsMesh: Mesh } {
  const jerseyShade = shadeHex(look.jersey, 0.82)
  const skinShade = shadeHex(look.skin, 0.84)
  const hairShade = shadeHex(look.hairColor, 0.85)
  const blush = '#e48d88'

  // 1) Athletic torso + collar + racing stripe + crisp upper-mid back number badge
  const torsoBoxes: BoxSpec[] = [
    [0, 0.21, 0.03, 0.38, 0.39, 0.23, look.jersey],
    [0, 0.05, 0.03, 0.36, 0.08, 0.22, jerseyShade],
    // Collar + neck
    [0, 0.41, 0.03, 0.20, 0.05, 0.19, look.trim],
    [0, 0.44, 0.04, 0.11, 0.06, 0.11, skinShade],
    // Side shoulder accents
    [-0.195, 0.32, 0.03, 0.04, 0.12, 0.18, look.trim],
    [0.195, 0.32, 0.03, 0.04, 0.12, 0.18, look.trim],
    // Compact rounded back number badge (sits cleanly above the low sport backrest)
    [0, 0.24, -0.095, 0.26, 0.23, 0.025, '#fbfaf4'],
    [0, 0.24, -0.088, 0.28, 0.25, 0.015, look.trim],
  ]
  const glyph = DIGITS[look.number]
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 3; col++) {
      // Seen from behind (chase camera), +X is screen-left, so mirror columns to keep digits upright.
      if (glyph[row][col] === '1') {
        torsoBoxes.push([
          (1 - col) * 0.044,
          0.24 + (2 - row) * 0.041,
          -0.112,
          0.04,
          0.038,
          0.014,
          look.ink,
        ])
      }
    }
  }
  const torsoMesh = buildBakedMesh(scene, `racer_${id}_torso`, torsoBoxes, sharedMat)

  // 2) Expressive head + face + styled hair (faces +Z forward)
  const headBoxes: BoxSpec[] = [
    // Main head block + subtle jaw shade
    [0, 0.59, 0.05, 0.30, 0.29, 0.27, look.skin],
    [0, 0.46, 0.055, 0.27, 0.04, 0.24, skinShade],
    // Ears
    [-0.16, 0.58, 0.045, 0.04, 0.08, 0.06, look.skin],
    [0.16, 0.58, 0.045, 0.04, 0.08, 0.06, look.skin],
    // Nose + smile
    [0, 0.56, 0.195, 0.04, 0.04, 0.03, skinShade],
    [0, 0.505, 0.19, 0.08, 0.02, 0.015, '#9d534d'],
    // Eyes, glints, brows, rosy cheeks
    [-0.075, 0.605, 0.188, 0.052, 0.056, 0.016, '#fff8ef'],
    [0.075, 0.605, 0.188, 0.052, 0.056, 0.016, '#fff8ef'],
    [-0.072, 0.605, 0.195, 0.032, 0.044, 0.012, look.eyeColor],
    [0.072, 0.605, 0.195, 0.032, 0.044, 0.012, look.eyeColor],
    [-0.08, 0.618, 0.20, 0.012, 0.014, 0.008, '#ffffff'],
    [0.064, 0.618, 0.20, 0.012, 0.014, 0.008, '#ffffff'],
    [-0.075, 0.655, 0.19, 0.065, 0.018, 0.015, look.hairColor],
    [0.075, 0.655, 0.19, 0.065, 0.018, 0.015, look.hairColor],
    [-0.095, 0.545, 0.188, 0.048, 0.02, 0.01, blush],
    [0.095, 0.545, 0.188, 0.048, 0.02, 0.01, blush],
  ]

  // Hair styles (visible from both rear chase view and front flyover)
  if (look.hairStyle !== 'bald') {
    headBoxes.push([0, 0.74, 0.045, 0.315, 0.065, 0.285, look.hairColor])
    const backLen =
      look.hairStyle === 'long' ? 0.34
        : look.hairStyle === 'bob' ? 0.24
          : 0.17
    headBoxes.push([0, 0.72 - backLen / 2, -0.075, 0.315, backLen, 0.075, look.hairColor])
    for (const side of [-1, 1]) {
      const sideLen = look.hairStyle === 'long' ? 0.26 : look.hairStyle === 'bob' ? 0.20 : 0.11
      headBoxes.push([side * 0.15, 0.71 - sideLen / 2, 0.03, 0.045, sideLen, 0.20, hairShade])
    }
    if (look.hairStyle === 'spiky') {
      headBoxes.push(
        [-0.07, 0.79, 0.04, 0.06, 0.07, 0.06, look.hairColor],
        [0.06, 0.80, 0.06, 0.06, 0.08, 0.06, look.hairColor],
        [0, 0.78, -0.04, 0.07, 0.07, 0.06, hairShade],
      )
    }
  }

  if (look.glasses === 'round') {
    headBoxes.push(
      [-0.075, 0.605, 0.202, 0.075, 0.065, 0.012, '#3a424c'],
      [0.075, 0.605, 0.202, 0.075, 0.065, 0.012, '#3a424c'],
      [0, 0.61, 0.204, 0.04, 0.014, 0.01, '#3a424c'],
    )
  } else if (look.glasses === 'sunglasses') {
    headBoxes.push(
      [-0.078, 0.608, 0.202, 0.085, 0.055, 0.016, '#151b24'],
      [0.078, 0.608, 0.202, 0.085, 0.055, 0.016, '#151b24'],
      [0, 0.618, 0.204, 0.05, 0.018, 0.014, '#151b24'],
    )
  }

  if (look.moustache) {
    headBoxes.push([0, 0.525, 0.198, 0.13, 0.028, 0.02, look.hairColor])
  }
  if (look.beard) {
    headBoxes.push([0, 0.47, 0.185, 0.18, 0.06, 0.03, look.hairColor])
  }
  if (look.earrings) {
    headBoxes.push(
      [-0.17, 0.535, 0.05, 0.032, 0.032, 0.032, '#fff4d2'],
      [0.17, 0.535, 0.05, 0.032, 0.032, 0.032, '#fff4d2'],
    )
  }

  const headMesh = buildBakedMesh(scene, `racer_${id}_head`, headBoxes, sharedMat)

  // 3) Seated legs + sneakers resting cleanly on the racing footrest
  const legBoxes: BoxSpec[] = []
  for (const side of [-1, 1]) {
    // Thighs on seat cushion
    legBoxes.push([side * 0.105, 0.56, 0.16, 0.135, 0.11, 0.28, look.pantsColor])
    // Calves angled down toward footrest
    legBoxes.push([side * 0.105, 0.37, 0.30, 0.115, 0.28, 0.12, shadeHex(look.pantsColor, 0.9)])
    // Sneakers + crisp white sole
    legBoxes.push([side * 0.105, 0.24, 0.36, 0.12, 0.09, 0.20, look.shoeColor])
    legBoxes.push([side * 0.105, 0.195, 0.36, 0.125, 0.025, 0.21, '#f7f5ee'])
  }
  const legsMesh = buildBakedMesh(scene, `racer_${id}_legs`, legBoxes, sharedMat)

  return { torsoMesh, headMesh, legsMesh }
}

// Luminous racer number for the Neon Circuit chair: the same 5 x 3 glyph as the
// back badge, one layer further back so it covers the painted digits and can
// use a per-racer emissive accent material. Parent it to the torso slot; the
// scene rebuilds it whenever a race starts (player accent) or the Forma model
// finishes loading.
export function buildRacerNumberMesh(
  scene: Scene,
  id: string,
  number: RacerLook['number'],
  material: StandardMaterial,
): Mesh {
  return buildGlyphMesh(scene, `racer_${id}_number`, DIGITS[number], material)
}

// Time Trial ghost identifier: a luminous "G" badge on the ghost's back, so
// the translucent replay reads apart from every racer number at a glance.
export function buildGhostIdentifierMesh(scene: Scene, id: string, material: StandardMaterial): Mesh {
  return buildGlyphMesh(scene, `racer_${id}_ghost_id`, DIGITS.G, material)
}

function buildGlyphMesh(scene: Scene, name: string, glyph: readonly string[], material: StandardMaterial): Mesh {
  const boxes: BoxSpec[] = []
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 3; col++) {
      if (glyph[row][col] === '1') {
        boxes.push([(1 - col) * 0.044, 0.24 + (2 - row) * 0.041, -0.121, 0.042, 0.04, 0.016, '#ffffff'])
      }
    }
  }
  return buildBakedMesh(scene, name, boxes, material)
}
