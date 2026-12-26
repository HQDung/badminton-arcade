// Loader & procedural fallbacks for Binh Minh Wheelchair Race Forma 3D models
// (kart items/props/obstacles + racing wheelchair, spoked wheels, and elder headgear).
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder'
import type { Scene } from '@babylonjs/core/scene'
import { cells as specCells } from '../../../../assets/race/kart-items.json'
import kartItemsUrl from '../../../../assets/race/soft/kart-items.glb?url'
import { cells as racerSpecCells } from '../../../../assets/race/kart-racers.json'
import kartRacersUrl from '../../../../assets/race/soft/kart-racers.glb?url'
import { loadGlb } from '../../../../loadGlb'

export const KART_MODEL_CELLS = [
  'thermos',
  'shuttlecock',
  'mangoPeel',
  'kiteTow',
  'bicycleBell',
  'xuPouch',
  'giftLantern',
  'tailwindStrip',
  'podium',
  'rimGold',
  'cushionLotus',
  'flagBinhMinh',
  'bellBrass',
  'obstacle',
] as const

export type KartModelKey = (typeof KART_MODEL_CELLS)[number]
export type KartModelTemplates = Record<KartModelKey, Mesh>

export const RACER_MODEL_CELLS = [
  'chairFrame',
  'chairWheel',
  'elderCap',
  'elderNonLa',
  'elderBun',
  'elderBeret',
  'elderBandana',
  'elderScarf',
] as const

export type RacerModelKey = (typeof RACER_MODEL_CELLS)[number]
// `team` follows the jersey colour, `neon` is the opaque emissive accent (wheel
// rim ring, axle core, energy trim, tail light) and `energy` the translucent
// additive accent (inner wheel energy disc, rear pod core).
export type RacerModelPart = { base: Mesh; team: Mesh | null; neon: Mesh | null; energy: Mesh | null }
export type RacerModelTemplates = Record<RacerModelKey, RacerModelPart>

function createVertexColorMat(scene: Scene, name: string, glow = 0.22): StandardMaterial {
  const mat = new StandardMaterial(name, scene)
  mat.diffuseColor = Color3.White()
  mat.emissiveColor = new Color3(glow, glow, glow)
  mat.specularColor = Color3.Black()
  return mat
}

type BakedPart = { mesh: Mesh; hex: string }

function bakePartsToMesh(scene: Scene, name: string, parts: readonly BakedPart[], mat: StandardMaterial): Mesh {
  const positions: number[] = []
  const normals: number[] = []
  const colors: number[] = []
  const indices: number[] = []
  for (const { mesh, hex } of parts) {
    mesh.computeWorldMatrix(true)
    const baked = mesh.clone(`${mesh.name}_baked`)
    baked.bakeCurrentTransformIntoVertices()
    const pos = baked.getVerticesData('position')
    const norm = baked.getVerticesData('normal')
    const idx = baked.getIndices()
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
    baked.dispose()
    mesh.dispose()
  }

  const out = new Mesh(name, scene)
  const vd = new VertexData()
  vd.positions = positions
  vd.normals = normals
  vd.colors = colors
  vd.indices = indices
  vd.applyToMesh(out)
  out.material = mat
  out.isPickable = false
  out.setEnabled(false)
  return out
}

function buildFallbackMesh(scene: Scene, key: KartModelKey): Mesh {
  const parts: BakedPart[] = []
  const addBox = (w: number, h: number, d: number, x: number, y: number, z: number, hex: string) => {
    const m = CreateBox(`fb_${key}_${parts.length}`, { width: w, height: h, depth: d }, scene)
    m.position.set(x, y, z)
    parts.push({ mesh: m, hex })
  }
  const addCyl = (diam: number, h: number, x: number, y: number, z: number, hex: string, tess = 8) => {
    const m = CreateCylinder(`fb_${key}_${parts.length}`, { diameter: diam, height: h, tessellation: tess }, scene)
    m.position.set(x, y, z)
    parts.push({ mesh: m, hex })
  }
  const addBall = (diam: number, x: number, y: number, z: number, hex: string) => {
    const m = CreateSphere(`fb_${key}_${parts.length}`, { diameter: diam, segments: 8 }, scene)
    m.position.set(x, y, z)
    parts.push({ mesh: m, hex })
  }

  switch (key) {
    case 'thermos':
      addCyl(0.54, 0.85, 0, 0, 0, '#10e888')
      addCyl(0.46, 0.18, 0, 0.5, 0, '#f79c18')
      break
    case 'shuttlecock':
      addBall(0.46, 0, -0.1, 0, '#ff3a28')
      addCyl(0.75, 0.65, 0, 0.35, 0, '#ffe3b3')
      break
    case 'mangoPeel':
      addBox(0.95, 0.16, 0.3, 0, 0.08, 0, '#f79c18')
      addBox(0.3, 0.16, 0.95, 0, 0.1, 0, '#f7630a')
      break
    case 'kiteTow':
      addBox(0.9, 0.08, 1.0, 0, 0.1, 0, '#ff3a28')
      addBox(0.12, 0.06, 0.55, 0, 0.1, -0.65, '#f79c18')
      break
    case 'bicycleBell':
      addCyl(0.68, 0.28, 0, 0.14, 0, '#f79c18')
      addBox(0.28, 0.08, 0.1, 0.34, 0.06, 0, '#ff3a28')
      break
    case 'xuPouch':
      addBall(0.7, 0, 0, 0, '#ffe3b3')
      addCyl(0.48, 0.14, 0, 0.22, 0, '#ff3a28')
      break
    case 'giftLantern':
      addBall(0.88, 0, 0, 0, '#ff3a28')
      addBox(0.44, 0.12, 0.44, 0, 0.46, 0, '#f79c18')
      addBox(0.44, 0.12, 0.44, 0, -0.46, 0, '#f79c18')
      break
    case 'tailwindStrip':
      addBox(1.3, 0.05, 1.4, 0, 0.025, 0, '#098cd9')
      addBox(0.9, 0.07, 0.22, 0, 0.05, 0.32, '#10e888')
      addBox(0.9, 0.07, 0.22, 0, 0.05, -0.15, '#c2ffff')
      break
    case 'podium':
      addBox(0.95, 0.9, 0.85, 0, 0.45, 0, '#f79c18')
      addBox(0.85, 0.62, 0.8, -0.9, 0.31, 0, '#ffe3b3')
      addBox(0.85, 0.44, 0.8, 0.9, 0.22, 0, '#ff3a28')
      break
    case 'rimGold':
      addCyl(0.66, 0.12, 0, 0, 0, '#f79c18')
      parts[0].mesh.rotation.z = Math.PI / 2
      break
    case 'cushionLotus':
      addBox(0.46, 0.14, 0.46, 0, 0.07, 0, '#ff2668')
      break
    case 'flagBinhMinh':
      addBox(0.05, 0.78, 0.05, 0, 0.39, 0, '#f79c18')
      addBox(0.44, 0.28, 0.04, 0.22, 0.6, 0, '#ff3a28')
      break
    case 'bellBrass':
      addCyl(0.3, 0.16, 0, 0.08, 0, '#f79c18')
      break
    case 'obstacle':
      addCyl(0.96, 0.36, -0.04, 0.18, 0, '#3a3034', 7)
      addCyl(0.72, 0.34, -0.08, 0.48, -0.02, '#8f523a', 6)
      addCyl(0.44, 0.22, -0.1, 0.72, -0.04, '#cf8856', 6)
      addBox(0.36, 0.07, 0.36, 0.34, 0.035, 0.16, '#231c30')
      addCyl(0.24, 0.72, 0.34, 0.43, 0.16, '#ff3a28', 8)
      addCyl(0.18, 0.14, 0.34, 0.51, 0.16, '#ffe3b3', 8)
      break
  }

  return bakePartsToMesh(scene, `race_fb_${key}`, parts, createVertexColorMat(scene, `race_fb_mat_${key}`, 0.26))
}

export function createProceduralRaceModels(scene: Scene): KartModelTemplates {
  const templates = {} as KartModelTemplates
  for (const key of KART_MODEL_CELLS) {
    templates[key] = buildFallbackMesh(scene, key)
  }
  return templates
}

function buildFallbackRacerPart(scene: Scene, key: RacerModelKey): RacerModelPart {
  const baseParts: BakedPart[] = []
  const teamParts: BakedPart[] = []
  const neonParts: BakedPart[] = []
  const energyParts: BakedPart[] = []
  const addBox = (target: BakedPart[], w: number, h: number, d: number, x: number, y: number, z: number, hex: string) => {
    const m = CreateBox(`rfb_${key}_${target.length}`, { width: w, height: h, depth: d }, scene)
    m.position.set(x, y, z)
    target.push({ mesh: m, hex })
  }
  const addCyl = (target: BakedPart[], diam: number, h: number, x: number, y: number, z: number, hex: string, tess = 12, top = diam) => {
    const m = CreateCylinder(`rfb_${key}_${target.length}`, { diameterBottom: diam, diameterTop: top, height: h, tessellation: tess }, scene)
    m.position.set(x, y, z)
    target.push({ mesh: m, hex })
  }
  const addTorus = (target: BakedPart[], diam: number, thick: number, x: number, y: number, z: number, hex: string, tess = 14) => {
    const m = CreateTorus(`rfb_${key}_${target.length}`, { diameter: diam, thickness: thick, tessellation: tess }, scene)
    m.position.set(x, y, z)
    target.push({ mesh: m, hex })
  }

  switch (key) {
    case 'chairFrame':
      addBox(baseParts, 0.42, 0.08, 0.40, 0, 0.50, 0.02, '#242b38')
      addBox(baseParts, 0.40, 0.26, 0.06, 0, 0.64, -0.21, '#242b38')
      addBox(baseParts, 0.42, 0.04, 0.16, 0, 0.19, 0.36, '#262e38')
      addCyl(baseParts, 0.045, 0.56, 0, 0.33, -0.02, '#9ba3b0', 10)
      baseParts[baseParts.length - 1].mesh.rotation.z = Math.PI / 2
      addBox(teamParts, 0.04, 0.04, 0.58, -0.23, 0.44, 0.08, '#ffffff')
      addBox(teamParts, 0.04, 0.04, 0.58, 0.23, 0.44, 0.08, '#ffffff')
      addBox(teamParts, 0.44, 0.05, 0.07, 0, 0.77, -0.21, '#ffffff')
      // Neon Circuit fallback trim: energy line axle->seat, guard edges, rear pod and tail light.
      for (const side of [-1, 1]) {
        addBox(neonParts, 0.036, 0.065, 0.19, side * 0.266, 0.335, 0.02, '#ffffff')
        addBox(neonParts, 0.036, 0.32, 0.024, side * 0.282, 0.68, -0.02, '#ffffff')
      }
      addBox(neonParts, 0.26, 0.032, 0.045, 0, 0.60, 0.356, '#ffffff')
      addBox(energyParts, 0.18, 0.035, 0.02, 0, 0.67, 0.35, '#ffffff')
      break
    case 'chairWheel':
      addTorus(baseParts, 0.62, 0.07, 0, 0, 0, '#22262e', 16)
      baseParts[baseParts.length - 1].mesh.rotation.z = Math.PI / 2
      addBox(baseParts, 0.02, 0.50, 0.02, 0, 0, 0, '#a4acb8')
      addBox(baseParts, 0.02, 0.02, 0.50, 0, 0, 0, '#a4acb8')
      addTorus(teamParts, 0.56, 0.032, 0.055, 0, 0, '#ffffff', 16)
      teamParts[teamParts.length - 1].mesh.rotation.z = Math.PI / 2
      // Neon Circuit fallback wheel: outer neon ring, inner energy ring, axle core.
      addTorus(neonParts, 0.72, 0.036, 0, 0, 0, '#ffffff', 16)
      neonParts[neonParts.length - 1].mesh.rotation.z = Math.PI / 2
      addTorus(neonParts, 0.47, 0.024, -0.056, 0, 0, '#ffffff', 16)
      neonParts[neonParts.length - 1].mesh.rotation.z = Math.PI / 2
      addCyl(neonParts, 0.072, 0.20, 0.04, 0, 0, '#ffffff', 12)
      neonParts[neonParts.length - 1].mesh.rotation.z = Math.PI / 2
      addCyl(energyParts, 0.44, 0.012, -0.056, 0, 0, '#ffffff', 16)
      energyParts[energyParts.length - 1].mesh.rotation.z = Math.PI / 2
      break
    case 'elderCap':
      addBox(baseParts, 0.38, 0.04, 0.35, 0, 0.02, 0, '#f4e6c4')
      addBox(teamParts, 0.35, 0.13, 0.32, 0, 0.09, 0, '#ffffff')
      addBox(teamParts, 0.24, 0.03, 0.14, 0, 0.02, 0.20, '#ffffff')
      break
    case 'elderNonLa':
      addCyl(baseParts, 0.7, 0.25, 0, 0.115, 0, '#c89a4e', 28, 0.02)
      break
    case 'elderBun':
      addBox(baseParts, 0.2, 0.16, 0.14, 0, 0.05, -0.2, '#c7cbd4')
      addBox(baseParts, 0.28, 0.024, 0.024, 0, 0.07, -0.18, '#f5a623')
      break
    case 'elderBeret':
      addBox(baseParts, 0.03, 0.04, 0.03, 0, 0.14, 0, '#232430')
      addBox(teamParts, 0.42, 0.12, 0.39, 0, 0.07, 0, '#ffffff')
      break
    case 'elderBandana':
      addBox(baseParts, 0.08, 0.08, 0.08, 0, 0.035, -0.19, '#f4e6c4')
      addTorus(teamParts, 0.35, 0.05, 0, 0.04, 0, '#ffffff', 12)
      break
    case 'elderScarf':
      addTorus(baseParts, 0.34, 0.06, 0, 0.03, 0, '#f4e6c4', 12)
      addBox(teamParts, 0.08, 0.03, 0.22, -0.06, -0.04, -0.22, '#ffffff')
      break
  }

  const baseMat = createVertexColorMat(scene, `racer_fb_mat_${key}`, 0.22)
  const base = bakePartsToMesh(scene, `racer_fb_${key}_base`, baseParts, baseMat)
  const team = teamParts.length > 0
    ? bakePartsToMesh(scene, `racer_fb_${key}_team`, teamParts, baseMat)
    : null
  const glowMat = createVertexColorMat(scene, `racer_fb_glow_mat_${key}`, 0.9)
  const neon = neonParts.length > 0
    ? bakePartsToMesh(scene, `racer_fb_${key}_neon`, neonParts, glowMat)
    : null
  const energy = energyParts.length > 0
    ? bakePartsToMesh(scene, `racer_fb_${key}_energy`, energyParts, glowMat)
    : null
  return { base, team, neon, energy }
}

export function createProceduralRacerModels(scene: Scene): RacerModelTemplates {
  const templates = {} as RacerModelTemplates
  for (const key of RACER_MODEL_CELLS) {
    templates[key] = buildFallbackRacerPart(scene, key)
  }
  return templates
}

export async function loadRaceModels(
  scene: Scene,
  signal: AbortSignal,
  url: string = kartItemsUrl,
): Promise<{ templates: KartModelTemplates; source: 'forma' | 'fallback' }> {
  try {
    const asset = await loadGlb(scene, url, signal)
    const buckets = new Map<number, { positions: number[]; normals: number[]; colors: number[]; indices: number[] }>()
    for (let i = 0; i < specCells.length; i++) {
      buckets.set(i, { positions: [], normals: [], colors: [], indices: [] })
    }

    for (const mesh of asset.meshes) {
      if (!mesh.getTotalVertices()) continue
      const pos = mesh.getVerticesData('position')
      const norm = mesh.getVerticesData('normal')
      const idx = mesh.getIndices()
      const mat = mesh.material as PBRMaterial | null
      if (!pos || !norm || !idx || !mat?.albedoColor) continue
      const colRgb = mat.albedoColor.toGammaSpace()

      for (let t = 0; t < idx.length; t += 3) {
        const i0 = idx[t]
        const i1 = idx[t + 1]
        const i2 = idx[t + 2]
        const cx = (pos[i0 * 3] + pos[i1 * 3] + pos[i2 * 3]) / 3
        const cy = (pos[i0 * 3 + 1] + pos[i1 * 3 + 1] + pos[i2 * 3 + 1]) / 3
        const gridCol = Math.round(cx / 4)
        const gridRow = Math.round(-cy / 4)
        const cellIndex = gridRow * 4 + gridCol
        const bucket = buckets.get(cellIndex)
        if (!bucket) continue

        const offX = gridCol * 4
        const offY = -gridRow * 4
        const base = bucket.positions.length / 3
        for (const vi of [i0, i1, i2]) {
          bucket.positions.push(pos[vi * 3] - offX, pos[vi * 3 + 1] - offY, pos[vi * 3 + 2])
          bucket.normals.push(norm[vi * 3], norm[vi * 3 + 1], norm[vi * 3 + 2])
          bucket.colors.push(colRgb.r, colRgb.g, colRgb.b, 1)
        }
        // A file winds its faces the other way round from meshes made here.
        bucket.indices.push(base, base + 2, base + 1)
      }
    }

    asset.dispose()

    const sharedMat = createVertexColorMat(scene, 'race_forma_mat', 0.28)
    const templates = {} as KartModelTemplates
    for (let i = 0; i < KART_MODEL_CELLS.length; i++) {
      const key = KART_MODEL_CELLS[i]
      const specIdx = specCells.indexOf(key)
      const bucket = specIdx >= 0 ? buckets.get(specIdx) : undefined
      if (!bucket || bucket.indices.length === 0) {
        templates[key] = buildFallbackMesh(scene, key)
        continue
      }
      const mesh = new Mesh(`race_forma_${key}`, scene)
      const vd = new VertexData()
      vd.positions = bucket.positions
      vd.normals = bucket.normals
      vd.colors = bucket.colors
      vd.indices = bucket.indices
      vd.applyToMesh(mesh)
      mesh.material = sharedMat
      mesh.isPickable = false
      mesh.setEnabled(false)
      templates[key] = mesh
    }
    return { templates, source: 'forma' }
  } catch {
    return { templates: createProceduralRaceModels(scene), source: 'fallback' }
  }
}

export async function loadRacerModels(
  scene: Scene,
  signal: AbortSignal,
  url: string = kartRacersUrl,
): Promise<{ templates: RacerModelTemplates; source: 'forma' | 'fallback' }> {
  try {
    const asset = await loadGlb(scene, url, signal)
    type Bucket = { positions: number[]; normals: number[]; colors: number[]; indices: number[] }
    const makeBucket = (): Bucket => ({ positions: [], normals: [], colors: [], indices: [] })
    const buckets = new Map<number, { base: Bucket; team: Bucket; neon: Bucket; energy: Bucket }>()
    for (let i = 0; i < racerSpecCells.length; i++) {
      buckets.set(i, { base: makeBucket(), team: makeBucket(), neon: makeBucket(), energy: makeBucket() })
    }

    for (const mesh of asset.meshes) {
      if (!mesh.getTotalVertices()) continue
      const pos = mesh.getVerticesData('position')
      const norm = mesh.getVerticesData('normal')
      const idx = mesh.getIndices()
      const mat = mesh.material as PBRMaterial | null
      if (!pos || !norm || !idx || !mat?.albedoColor) continue
      const slot = mat.name === 'team' ? 'team' : mat.name === 'neon' ? 'neon' : mat.name === 'energy' ? 'energy' : 'base'
      const isTeam = slot === 'team'
      const colRgb = mat.albedoColor.toGammaSpace()

      for (let t = 0; t < idx.length; t += 3) {
        const i0 = idx[t]
        const i1 = idx[t + 1]
        const i2 = idx[t + 2]
        const cx = (pos[i0 * 3] + pos[i1 * 3] + pos[i2 * 3]) / 3
        const cy = (pos[i0 * 3 + 1] + pos[i1 * 3 + 1] + pos[i2 * 3 + 1]) / 3
        const gridCol = Math.round(cx / 4)
        const gridRow = Math.round(-cy / 4)
        const cellIndex = gridRow * 4 + gridCol
        const pair = buckets.get(cellIndex)
        if (!pair) continue
        const bucket = slot === 'team' ? pair.team : slot === 'neon' ? pair.neon : slot === 'energy' ? pair.energy : pair.base

        const offX = gridCol * 4
        const offY = -gridRow * 4
        const base = bucket.positions.length / 3
        for (const vi of [i0, i1, i2]) {
          bucket.positions.push(pos[vi * 3] - offX, pos[vi * 3 + 1] - offY, pos[vi * 3 + 2])
          bucket.normals.push(norm[vi * 3], norm[vi * 3 + 1], norm[vi * 3 + 2])
          if (!isTeam) bucket.colors.push(colRgb.r, colRgb.g, colRgb.b, 1)
        }
        // A file winds its faces the other way round from meshes made here.
        bucket.indices.push(base, base + 2, base + 1)
      }
    }

    asset.dispose()

    const sharedMat = createVertexColorMat(scene, 'racer_forma_mat', 0.22)
    const templates = {} as RacerModelTemplates
    for (let i = 0; i < RACER_MODEL_CELLS.length; i++) {
      const key = RACER_MODEL_CELLS[i]
      const specIdx = racerSpecCells.indexOf(key)
      const pair = specIdx >= 0 ? buckets.get(specIdx) : undefined
      if (!pair || (pair.base.indices.length === 0 && pair.team.indices.length === 0)) {
        templates[key] = buildFallbackRacerPart(scene, key)
        continue
      }
      const toMesh = (name: string, b: Bucket, withColors: boolean): Mesh => {
        const m = new Mesh(name, scene)
        const vd = new VertexData()
        vd.positions = b.positions
        vd.normals = b.normals
        if (withColors) vd.colors = b.colors
        vd.indices = b.indices
        vd.applyToMesh(m)
        m.material = sharedMat
        m.isPickable = false
        m.setEnabled(false)
        return m
      }
      const baseMesh = toMesh(`racer_forma_${key}_base`, pair.base, true)
      const teamMesh = pair.team.indices.length > 0 ? toMesh(`racer_forma_${key}_team`, pair.team, false) : null
      const neonMesh = pair.neon.indices.length > 0 ? toMesh(`racer_forma_${key}_neon`, pair.neon, false) : null
      const energyMesh = pair.energy.indices.length > 0 ? toMesh(`racer_forma_${key}_energy`, pair.energy, false) : null
      templates[key] = { base: baseMesh, team: teamMesh, neon: neonMesh, energy: energyMesh }
    }
    return { templates, source: 'forma' }
  } catch {
    return { templates: createProceduralRacerModels(scene), source: 'fallback' }
  }
}
