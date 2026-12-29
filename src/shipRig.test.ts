import { readFileSync } from 'node:fs'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { describe, expect, it } from 'vitest'
import {
  aftBoom, aftBuntingPoint, aftGaff, aftMast, aftMastRadius, aftSailPoint,
  foreMast, foreMastRadius, foreSailPoint,
  shipMastHex, shipMastLinear, shipSailHex, shipSailLinear, shipSailShadeHex, shipSailShadeLinear,
} from './courtShipRig'
import { netPostProfile, netPostSteel, netPostSteelHex } from './netPostRig'
import { makeGeometry } from './geometry'
import { makeMooredShip } from './mooredShip'
import { makeCourtArchitecture, makeCourtSurface } from './games/badminton/rendering/court/courtArchitecture'

type Vec3 = [number, number, number]

function glb(file: string) {
  const bytes = readFileSync(new URL(file, import.meta.url))
  const jsonLength = bytes.readUInt32LE(12)
  const doc = JSON.parse(bytes.toString('utf8', 20, 20 + jsonLength))
  const bin = bytes.subarray(28 + jsonLength)
  const material = (name: string) => {
    const found = doc.materials.find((entry: { name: string }) => entry.name === name)
    if (!found) throw new Error(`Missing material ${name}`)
    return found
  }
  const positions = (primitive: { attributes: { POSITION: number } }) => {
    const accessor = doc.accessors[primitive.attributes.POSITION]
    const view = doc.bufferViews[accessor.bufferView]
    const offset = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0)
    const stride = view.byteStride ?? 12
    const out: Vec3[] = []
    for (let i = 0; i < accessor.count; i++) {
      out.push([
        bin.readFloatLE(offset + i * stride),
        bin.readFloatLE(offset + i * stride + 4),
        bin.readFloatLE(offset + i * stride + 8),
      ])
    }
    return out
  }
  const byMaterial = new Map<string, Vec3[]>()
  for (const mesh of doc.meshes) for (const primitive of mesh.primitives) {
    const name = doc.materials[primitive.material].name
    byMaterial.set(name, [...(byMaterial.get(name) ?? []), ...positions(primitive)])
  }
  return { doc, material, byMaterial }
}

function hexRgb(hex: string) {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
}

function hasColor(color: readonly number[], rgb: readonly number[], tolerance = 1.5 / 255) {
  return rgb.every((value, i) => Math.abs(color[i] - value) <= tolerance)
}

type MastRing = { y: number; r: number }

// The exported mast rings, grouped by height. The aft mast is a smoothed loft, so
// these radii differ from the linear analytic profile in courtShipRig.ts.
function radialRings(points: Vec3[], x: number, z: number, limit: number) {
  const levels = new Map<number, number[]>()
  for (const [px, py, pz] of points) {
    const r = Math.hypot(px - x, pz - z)
    if (r > limit) continue
    const key = Math.round(py * 4096) / 4096
    const radii = levels.get(key) ?? []
    radii.push(r)
    levels.set(key, radii)
  }
  return [...levels].filter(([, radii]) => radii.length >= 12 && Math.max(...radii) > 0.01)
    .map(([y, radii]): MastRing => ({ y, r: Math.max(...radii) }))
    .sort((a, b) => a.y - b.y)
}

function surfaceRadius(rings: MastRing[], y: number) {
  if (y <= rings[0].y) return rings[0].r
  for (let i = 1; i < rings.length; i++) {
    const previous = rings[i - 1], next = rings[i]
    if (y <= next.y) return previous.r + (next.r - previous.r) * (y - previous.y) / (next.y - previous.y)
  }
  return rings[rings.length - 1].r
}

// scripts/soft/kit.mjs lays every sail out as a cloth grid: the front face, then
// the back face, each (across + 1) rows by (along + 1) columns, then four rim
// corners per edge segment. Cutting the luff column straight out of that layout
// measures both cloth faces at every height without a spatial filter that could
// drop a luff vertex pushed off the mast.
function clothVertexCount(across: number, along: number) {
  return 2 * (across + 1) * (along + 1) + 4 * (2 * across + 2 * along)
}

function clothLuff(points: Vec3[], across: number, along: number): Vec3[] {
  const width = across + 1
  const back = width * (along + 1)
  const luff: Vec3[] = []
  for (let row = 0; row <= along; row++) luff.push(points[row * width], points[back + row * width])
  return luff
}

function luffGaps(luff: Vec3[], x: number, z: number, rings: MastRing[]) {
  return luff.map(([px, py, pz]) => Math.hypot(px - x, pz - z) - surfaceRadius(rings, py))
}

describe('court ship rig', () => {
  it('keeps the aft sail, gaff and boom against the smoothed loft mast surface in the GLB', () => {
    for (let v = 0; v <= 1; v += 0.25) {
      const p = aftSailPoint(0, v)
      expect(p[0]).toBeCloseTo(aftMast.x, 6)
      const gap = Math.hypot(p[0] - aftMast.x, p[2] - aftMast.z) - aftMastRadius(p[1])
      expect(gap).toBeGreaterThanOrEqual(0)
      expect(gap).toBeLessThanOrEqual(0.021)
    }
    for (const p of [aftGaff[0], aftBoom[0]]) {
      const gap = Math.hypot(p[0] - aftMast.x, p[2] - aftMast.z) - aftMastRadius(p[1])
      expect(gap).toBeGreaterThanOrEqual(0)
      expect(gap).toBeLessThanOrEqual(0.021)
      expect(aftMastRadius(p[1])).toBeGreaterThan(0.1)
    }
    const collar = aftBuntingPoint(0)
    expect(collar[0]).toBeCloseTo(aftMast.x, 6)
    expect(Math.hypot(collar[0] - aftMast.x, collar[2] - aftMast.z) - aftMastRadius(collar[1])).toBeLessThanOrEqual(0.021)

    const { byMaterial } = glb('./assets/club/soft/wooden-court-ship.glb')
    const sail = byMaterial.get('sail')!
    expect(sail).toHaveLength(clothVertexCount(18, 16) + clothVertexCount(12, 14))
    const mast = byMaterial.get('mast')!
    const rings = radialRings(mast, aftMast.x, aftMast.z, 0.45)
    expect(rings.length).toBeGreaterThan(10)
    // The exported mast is the smoothed loft, tucked inside the linear analytic radius mid-span.
    expect(surfaceRadius(rings, 4.2)).toBeLessThan(aftMastRadius(4.2) - 0.003)
    const luff = clothLuff(sail, 18, 16)
    expect(luff).toHaveLength(34)
    expect(Math.min(...luff.map(([, y]) => y))).toBeLessThan(3.7)
    expect(Math.max(...luff.map(([, y]) => y))).toBeGreaterThan(8.7)
    const gaps = luffGaps(luff, aftMast.x, aftMast.z, rings)
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(-0.002)
    expect(Math.min(...gaps)).toBeLessThan(0.01)
    expect(Math.max(...gaps)).toBeLessThan(0.045)
    for (const point of [aftGaff[0], aftBoom[0]]) {
      const near = mast.filter(([x, y, z]) => Math.hypot(x - point[0], y - point[1], z - point[2]) < 0.15)
      const pipeGaps = near.map(([x, y, z]) => Math.hypot(x - aftMast.x, z - aftMast.z) - surfaceRadius(rings, y))
      expect(near.length).toBeGreaterThan(0)
      expect(Math.min(...pipeGaps)).toBeLessThan(0)
      expect(Math.min(...pipeGaps)).toBeGreaterThan(-0.06)
    }
  })

  it('keeps the forward sail luff against the forward mast surface in the GLB', () => {
    for (let v = 0; v <= 1; v += 0.25) {
      const p = foreSailPoint(0, v)
      expect(p[0]).toBeCloseTo(foreMast.x, 6)
      const gap = Math.hypot(p[0] - foreMast.x, p[2] - foreMast.z) - foreMastRadius(p[1])
      expect(gap).toBeGreaterThanOrEqual(0)
      expect(gap).toBeLessThanOrEqual(0.021)
    }

    const { byMaterial } = glb('./assets/club/soft/wooden-court-ship.glb')
    const sail = byMaterial.get('sail')!
    expect(sail).toHaveLength(clothVertexCount(18, 16) + clothVertexCount(12, 14))
    const mast = byMaterial.get('mast')!
    const rings = radialRings(mast, foreMast.x, foreMast.z, 0.45)
    expect(rings.length).toBeGreaterThan(4)
    const luff = clothLuff(sail.slice(clothVertexCount(18, 16)), 12, 14)
    expect(luff).toHaveLength(30)
    expect(Math.min(...luff.map(([, y]) => y))).toBeLessThan(1.95)
    expect(Math.max(...luff.map(([, y]) => y))).toBeGreaterThan(4.8)
    const gaps = luffGaps(luff, foreMast.x, foreMast.z, rings)
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(-0.002)
    expect(Math.min(...gaps)).toBeLessThan(0.01)
    expect(Math.max(...gaps)).toBeLessThan(0.036)
  })

  it('ships the forward mast and tan sails in the soft GLB, matching the fallback colours and Forma source', () => {
    const { doc, material, byMaterial } = glb('./assets/club/soft/wooden-court-ship.glb')
    expect(doc.asset.generator).toBe('scripts/soft/kit.mjs')
    const sail = material('sail').pbrMetallicRoughness
    expect(sail.baseColorFactor.slice(0, 3)).toEqual([...shipSailLinear])
    expect(sail.roughnessFactor).toBeCloseTo(0.9, 6)
    expect(material('sail_shade').pbrMetallicRoughness.baseColorFactor.slice(0, 3)).toEqual([...shipSailShadeLinear])
    expect(material('mast').pbrMetallicRoughness.baseColorFactor.slice(0, 3)).toEqual([...shipMastLinear])

    const mast = byMaterial.get('mast')!
    const forwardMast = mast.filter(([x, y, z]) => Math.abs(x) <= 0.4 && z >= 10.2 && z <= 11.2)
    expect(forwardMast.length).toBeGreaterThan(20)
    expect(Math.max(...forwardMast.map(([, y]) => y))).toBeGreaterThan(6.2)
    expect(Math.min(...forwardMast.map(([, y]) => y))).toBeLessThan(0)
    expect(mast.filter(([x, y, z]) => Math.abs(x) <= 0.4 && z >= -10.5 && z <= -9.3 && y > 2)).toHaveLength(0)

    const sailPositions = byMaterial.get('sail')!
    expect(sailPositions.some(([, y, z]) => z > 10.8 && y > 1.8 && y < 5)).toBe(true)
    expect(sailPositions.some(([, y, z]) => z < -10 && y > 3.6 && y < 8.8)).toBe(true)

    const shipForma = readFileSync(new URL('./assets/club/forma/wooden-court-ship.forma', import.meta.url), 'utf8')
    expect(shipForma).toMatch(/mat\("sail",\s*color=\(0\.78,\s*0\.54,\s*0\.34\),\s*metallic=0,\s*roughness=0\.9\)/)
    expect(shipForma).toMatch(/mat\("mast",\s*color=\(0\.25,\s*0\.105,\s*0\.045\),\s*metallic=0,\s*roughness=0\.86\)/)
    expect(shipForma).toMatch(/at=\(4\.400,9\.900,/)
    expect(shipForma).toMatch(/at=\(0\.000,-10\.700,/)
  })

  it('keeps the procedural fallback sails tan and restores its forward mast', () => {
    const engine = new NullEngine()
    const scene = new Scene(engine)
    try {
      makeMooredShip(scene, makeGeometry(scene), () => {})
      const points: { at: Vec3; color: Vec3 }[] = []
      for (const mesh of scene.meshes) {
        const positions = mesh.getVerticesData('position')
        const colors = mesh.getVerticesData('color')
        if (!positions || !colors) continue
        for (let i = 0; i < positions.length / 3; i++) {
          points.push({
            at: [positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]],
            color: [colors[i * 4], colors[i * 4 + 1], colors[i * 4 + 2]],
          })
        }
      }
      const sailRgb = hexRgb(shipSailHex)
      const shadeRgb = hexRgb(shipSailShadeHex)
      const mastRgb = hexRgb(shipMastHex)
      const oldWhite = [hexRgb('#fff8e8'), hexRgb('#f6ecd6')]
      const sails = points.filter(({ color }) => hasColor(color, sailRgb))
      const seams = points.filter(({ color }) => hasColor(color, shadeRgb))
      expect(sails.length).toBeGreaterThan(100)
      expect(seams.length).toBeGreaterThan(20)
      expect(sails.some(({ at }) => at[2] > 10.8 && at[1] > 1.8 && at[1] < 5)).toBe(true)
      expect(sails.some(({ at }) => at[2] < -10 && at[1] > 3.6 && at[1] < 8.8)).toBe(true)
      expect(seams.some(({ at }) => at[2] < -10 && at[1] > 3.6 && at[1] < 8.8)).toBe(true)
      expect(points.filter(({ color }) => oldWhite.some((rgb) => hasColor(color, rgb)))).toHaveLength(0)

      const mast = points.filter(({ at, color }) => hasColor(color, mastRgb) && Math.abs(at[0]) <= 0.5 && at[2] > 10.2 && at[2] < 11.4)
      expect(mast.length).toBeGreaterThan(20)
      expect(Math.max(...mast.map(({ at }) => at[1]))).toBeGreaterThan(6.2)
      expect(Math.min(...mast.map(({ at }) => at[1]))).toBeLessThan(0)
    } finally {
      scene.dispose()
      engine.dispose()
    }
  })

  it('keeps the net post fallback, soft GLB and Forma source on the same steel profile and colour', () => {
    const { doc, material, byMaterial } = glb('./assets/court/soft/gear-post.glb')
    expect(doc.asset.generator).toBe('scripts/soft/kit.mjs')
    const steel = material('square powder coat').pbrMetallicRoughness
    steel.baseColorFactor.slice(0, 3).forEach((value: number, i: number) => expect(value).toBeCloseTo(netPostSteel[i], 5))
    expect(steel.roughnessFactor).toBeCloseTo(0.87, 6)
    const positions = byMaterial.get('square powder coat')!
    const xs = positions.map(([x]) => x), ys = positions.map(([, y]) => y), zs = positions.map(([, , z]) => z)
    const radius = Math.max(...netPostProfile.map(([r]) => r))
    expect(Math.max(...xs)).toBeCloseTo(radius, 2)
    expect(Math.max(...zs)).toBeCloseTo(radius, 2)
    expect(Math.min(...ys)).toBeCloseTo(0, 3)
    expect(Math.max(...ys)).toBeCloseTo(1.55, 2)

    const engine = new NullEngine()
    const scene = new Scene(engine)
    scene.useRightHandedSystem = true
    try {
      const geometry = makeGeometry(scene)
      const architecture = makeCourtArchitecture(geometry)
      const posts = makeCourtSurface(scene, geometry, architecture)
      const post = posts[0][0]
      const material = post.material as StandardMaterial
      const rgb = hexRgb(netPostSteelHex)
      expect(material.diffuseColor.r).toBeCloseTo(rgb[0], 3)
      expect(material.diffuseColor.g).toBeCloseTo(rgb[1], 3)
      expect(material.diffuseColor.b).toBeCloseTo(rgb[2], 3)
      const vertices = post.getVerticesData('position')!
      expect(Math.max(...Array.from(vertices).filter((_, i) => i % 3 === 1))).toBeCloseTo(1.55, 2)
      expect(Math.max(...Array.from(vertices).filter((_, i) => i % 3 === 0))).toBeCloseTo(radius, 2)
    } finally {
      scene.dispose()
      engine.dispose()
    }

    const gearForma = readFileSync(new URL('./assets/court/architecture/forma/gear-post.forma', import.meta.url), 'utf8')
    expect(gearForma).toContain('(0.172,0)')
    expect(gearForma).toContain('(0.178,0.018)')
    expect(gearForma).toMatch(/color=\(0\.68,\s*0\.76,\s*0\.71\),\s*metallic=0,\s*roughness=0\.87\)/)
  })
})
