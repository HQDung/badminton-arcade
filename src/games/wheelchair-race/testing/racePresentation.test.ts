import { expect, it, vi } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { makeGeometry } from '../../../geometry'
import { makeCity } from '../../../city'
import type { Piece } from '../../../peopleShapes'
import { ARENA, pointAt, rollAt, trackLength } from '../track/grandPrix'
import { trackSigns } from '../track/raceNeonTrack'
import { clearRaceFx, emitPickup, raceFxMatrices, raceFxOrigin, stepRaceFx } from '../rendering/fx/raceFx.hot'
import { pushPose, samplePush } from '../rendering/racers/raceView.hot'

it('pushes and recovers with fixed arm lengths, resting when stopped or reduced', () => {
  samplePush(0, 0, false, false)
  const rest = { ...pushPose }
  samplePush(2, 10, true, true)
  expect(pushPose).toEqual(rest)
  for (const distance of [0, 0.3, 0.5]) {
    samplePush(distance, 10, true, false)
    const { lean, shoulder, elbow } = pushPose
    const y = 0.58 + 0.32 * Math.cos(lean) - 0.23 * (Math.cos(shoulder) + Math.cos(shoulder + elbow))
    const z = 0.03 + 0.32 * Math.sin(lean) - 0.23 * (Math.sin(shoulder) + Math.sin(shoulder + elbow))
    expect(Math.hypot(y - 0.33, z + 0.02)).toBeCloseTo(0.29, 3)
  }
})

it('anchors two trails to the inverted deck and emits only one burst per impact', () => {
  clearRaceFx()
  raceFxOrigin.roll = Math.PI
  expect(stepRaceFx(0, 0, true, false, false, 10)).toBe(2)
  expect(raceFxMatrices[13]).toBeCloseTo(-0.36)
  expect(raceFxMatrices[12]).toBeCloseTo(-raceFxMatrices[28])
  raceFxOrigin.roll = 0
  clearRaceFx()
  expect(stepRaceFx(0, 0, true, false, false, 10, true)).toBe(0)
  expect(stepRaceFx(0, 0, false, false, true, 0)).toBe(7)
  for (let i = 0; i < 12; i++) stepRaceFx(0.05, 0, false, false, true, 0)
  expect(stepRaceFx(0, 0, false, false, true, 0)).toBe(0)
  emitPickup(1, 2, 3)
  expect(stepRaceFx(0, 0, false, false, false, 0)).toBe(6)
  clearRaceFx()
})

it('builds a single timed gate, shared Xu geometry and three articulated chairs', async () => {
  // NullEngine needs only the drawing methods used to populate dynamic textures.
  vi.stubGlobal('OffscreenCanvas', class {
    getContext() {
      return {
        fillRect() {}, clearRect() {}, beginPath() {}, arc() {}, stroke() {}, fill() {}, fillText() {},
        moveTo() {}, lineTo() {}, bezierCurveTo() {}, ellipse() {}, closePath() {},
        measureText: () => ({ width: 100 }), createRadialGradient: () => ({ addColorStop() {} }), strokeRect() {},
        createLinearGradient: () => ({ addColorStop() {} }),
      }
    }
  })
  const engine = new NullEngine()
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  try {
    const geometry = makeGeometry(scene)
    const material = geometry.paint('test', '#ffffff')
    const pieces: Piece[] = [], placed: { hexes: string[]; x: number; y: number; z: number }[] = []
    const city = makeCity(scene, geometry, (color, x, y, z, w, h, d, into) => {
      const mesh = geometry.box(color, x, y, z, w, h, d, material)
      into?.push(mesh)
      return mesh
    }, undefined, undefined, (parts, x, y, z) => { pieces.push(...parts); placed.push({ hexes: parts.map(({ hex }) => hex), x, y, z }) })
    expect(city.coinMeshes).toHaveLength(50)
    expect(new Set(city.coinMeshes.map(m => m.geometry)).size).toBe(1)
    expect(city.coinMeshes[0].getTotalVertices()).toBeGreaterThan(24)
    expect(scene.getMeshByName('race fx pool')?.position.y).toBe(0)
    const lane = scene.getMeshByName('#526070')!
    const normals = lane.getVerticesData('normal')!
    const vertices = lane.getVerticesData('position')!
    const highest = Math.max(...vertices.filter((_, i) => i % 3 === 1))
    expect(normals.some((n, i) => i % 3 === 1 && n > 0.9 && vertices[i] === highest)).toBe(true)
    // The canopy is one piece that follows the curve: its colour is found at every step of its arc.
    const roofAt = new Set<number>()
    for (const { shape: { positions } } of pieces.filter(({ hex }) => hex === '#e8f0f3')) for (let i = 0; i < positions.length; i += 3) {
      if (positions[i + 1] < 5) continue
      const across = (positions[i] - ARENA.x) / ARENA.foundationRx, along = (positions[i + 2] - ARENA.z) / ARENA.foundationRz
      // The columns are white too, but are not made in place on the arc.
      if (Math.abs(Math.hypot(across, along) - 1) > 0.2) continue
      const angle = Math.atan2(along, across) * 180 / Math.PI
      roofAt.add(Math.round(((angle + 360) % 360 - 120) / 7.5))
    }
    for (let i = 0; i <= 16; i++) expect(roofAt.has(i), `canopy at bay ${i}`).toBe(true)
    const ruins = placed.filter((thing) => thing.hexes.includes('#8fa3a8') && thing.y < -2)
    expect(ruins.length).toBeGreaterThan(10)
    for (let s = 550; s < 722; s += 0.5) {
      const p = pointAt(s)
      expect(ruins.every(({ x, z }) => Math.hypot(x - p.x, z - p.z) > 4)).toBe(true)
    }
    const gate = placed.filter(({ hexes }) => hexes.includes('#26343a'))
    const seam = pointAt(0)
    expect(gate.some(({ x, z }) => Math.hypot(x - seam.x, z - seam.z) < 0.01)).toBe(true)
    for (const racer of city.racers) {
      expect(racer.getChildTransformNodes().filter(n => n.name === 'elbow')).toHaveLength(2)
      expect(racer.getChildMeshes().filter(n => n.name === 'push rim')).toHaveLength(2)
    }
    vi.useFakeTimers()
    const run = city.startRace()
    city.setBoost(true)
    vi.advanceTimersByTime(3000)
    city.stepRaceFrame()
    const start = performance.now()
    const hud = city.raceHud()
    let submerged = false
    for (let frame = 0; frame < 3000 && hud.progress[0] < 1; frame++) {
      const pose = city.racerPose()
      const p = pointAt(pose.dist)
      const offset = (pose.x - p.x) * Math.cos(p.yaw) - (pose.z - p.z) * Math.sin(p.yaw)
      const roll = rollAt(pose.dist)
      const lat = offset * Math.cos(roll) + (pose.y - p.y) * Math.sin(roll)
      const target = hud.guide === '→' ? -0.7 : hud.guide === '←' ? 0.7 : hud.guide ? 1.16 : 0
      city.setSteer((lat - target) * 4)
      vi.advanceTimersByTime(50)
      city.stepRaceFrame()
      submerged ||= hud.underwater
    }
    expect(submerged).toBe(true)
    expect(hud.progress[0]).toBe(1)
    const elapsed = performance.now() - start
    expect(city.startRace()).toBe(run)
    vi.advanceTimersByTime(600)
    expect((await run).seconds).toBe(Math.round(elapsed / 100) / 10)
  } finally {
    vi.useRealTimers()
    engine.dispose()
    vi.unstubAllGlobals()
  }
}, 15000)

it('swaps road markings, coins, boost pads, rock warnings and lanterns in Neon Circuit while keeping ?neon=off legacy', async () => {
  vi.stubGlobal('OffscreenCanvas', class {
    getContext() {
      return {
        fillRect() {}, clearRect() {}, beginPath() {}, arc() {}, stroke() {}, fill() {}, fillText() {},
        moveTo() {}, lineTo() {}, bezierCurveTo() {}, ellipse() {}, closePath() {},
        measureText: () => ({ width: 100 }), createRadialGradient: () => ({ addColorStop() {} }), strokeRect() {},
        createLinearGradient: () => ({ addColorStop() {} }),
      }
    }
  })
  const engine = new NullEngine()
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  try {
    const geometry = makeGeometry(scene)
    const material = geometry.paint('test', '#ffffff')
    const city = makeCity(scene, geometry, (color, x, y, z, w, h, d, into) => {
      const mesh = geometry.box(color, x, y, z, w, h, d, material)
      into?.push(mesh)
      return mesh
    }, undefined, undefined, undefined, true)
    expect(city.coinMeshes).toHaveLength(50)
    expect(new Set(city.coinMeshes.map((m) => m.geometry)).size).toBe(1)
    expect(city.coinMeshes[0].getTotalVertices()).toBeGreaterThan(24)
    expect(city.coinMeshes[0].material?.name).toBe('gp coin neon')
    expect(scene.meshes.filter((m) => m.name === '#ff7435')).toHaveLength(0)
    const legacyStrips = scene.meshes.filter((m) => m.name.startsWith('tailwind strip '))
    expect(legacyStrips.length).toBeGreaterThan(0)
    expect(legacyStrips.every((m) => !m.isEnabled())).toBe(true)
    const lanterns = scene.meshes.filter((m) => m.name === 'gift lantern')
    expect(lanterns.length).toBeGreaterThan(0)
    expect(lanterns.every((m) => m.material?.name === 'gp gift lantern neon')).toBe(true)

    city.setCityNeon(true)
    expect(scene.getMeshByName('neon track boost pads')?.getTotalVertices()).toBeGreaterThan(0)
    expect(scene.getMeshByName('neon track rock warnings')?.getTotalVertices()).toBeGreaterThan(0)
    expect(scene.getMeshByName('neon track chevrons')?.getTotalVertices()).toBeGreaterThan(0)
    expect(scene.getMeshByName('neon track sharp chevrons')?.getTotalVertices()).toBeGreaterThan(0)
    const signs = trackSigns(trackLength())
    expect(signs.length).toBeGreaterThan(0)
    for (const sign of signs) {
      const signMesh = scene.getMeshByName(`neon track sign ${sign.id}`)
      expect(signMesh?.rotation.y).toBeCloseTo(pointAt(sign.s).yaw + Math.PI, 5)
    }
    const countdownMesh = scene.getMeshByName('neon track countdown')
    expect(countdownMesh?.rotation.y).toBeCloseTo(pointAt(0).yaw + Math.PI, 5)
  } finally {
    engine.dispose()
    vi.unstubAllGlobals()
  }
})
