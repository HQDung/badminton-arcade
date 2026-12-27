import { expect, it, vi } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { makeGeometry } from '../../../geometry'
import { makeCity } from '../../../city'
import type { Piece } from '../../../peopleShapes'
import { ARENA, pointAt, raceCamBack, raceCamHeight, raceFov, rollAt, trackLength } from '../track/grandPrix'
import { trackSigns } from '../track/raceNeonTrack'
import { clearRaceFx, emitPickup, raceFxMatrices, raceFxOrigin, stepRaceFx } from '../rendering/fx/raceFx.hot'
import { aimRaceView, computePodiumCameraDistance, pushPose, raceView, racerRigPose, samplePush, sampleRacerRig } from '../rendering/racers/raceView.hot'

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
    // Countdown board bottom edge must clear the start gantry beam (5.02), pink trim (5.095), and chequered board (4.84).
    const gantryTrimTopY = pointAt(0).y + 5.06 + 0.035
    const countdownBottomY = (countdownMesh?.position.y ?? 0) - 1.25 / 2
    expect(countdownBottomY).toBeGreaterThan(gantryTrimTopY)

    // Podium medallions are lazy-initialized so initial walkway mesh/material counts stay exact.
    expect(scene.meshes.filter((m) => m.name.startsWith('podium medal'))).toHaveLength(0)
    expect(scene.materials.filter((m) => m.name.startsWith('podium medal'))).toHaveLength(0)

    // P1.1 Grid Terminal: hands poised on rims, skippable 3s flyover preserves full 3s countdown, lights sync to push-off.
    sampleRacerRig(0, 0, false, false, 0, false, 0, 0, 0, 0, 0, true, false)
    const readyShoulder = racerRigPose.leftShoulder
    sampleRacerRig(0, 0, false, false, 0, false, 0, 0, 0, 0, 0, true, true)
    expect(racerRigPose.leftShoulder).toBeGreaterThan(readyShoulder)
    sampleRacerRig(0, 0, false, true, 0, false, 0, 0, 0, 0, 0, true, true)
    expect(racerRigPose.leftShoulder).toBeCloseTo(readyShoulder, 5)

    vi.useFakeTimers()
    city.startRace({ flyover: true })
    expect(city.raceHud().flyover).toBe(true)
    expect(city.raceHud().countdown).toBe(0)
    expect(scene.getMeshByName('grid flag pennant L')).toBeTruthy()
    vi.advanceTimersByTime(1000)
    city.skipFlyover()
    expect(city.raceHud().flyover).toBe(false)
    expect(city.raceHud().countdown).toBe(3)
    expect(city.raceHud().pushOffOpen).toBe(false)
    // Advance 1500ms into countdown (1500ms remaining -> inside 1350..1600ms push-off window).
    vi.advanceTimersByTime(1500)
    city.stepRaceFrame()
    expect(city.raceHud().pushOffOpen).toBe(true)
    const lightLamp = scene.getMeshByName('gp start lamp')
    expect(lightLamp?.material?.name).toBe('gp start push')
    // Advance past window (1200ms remaining -> back to amber wait).
    vi.advanceTimersByTime(300)
    city.stepRaceFrame()
    expect(city.raceHud().pushOffOpen).toBe(false)
    expect(lightLamp?.material?.name).toBe('gp start amber')
    // Advance to GO (0ms remaining -> green go).
    vi.advanceTimersByTime(1300)
    city.stepRaceFrame()
    expect(city.raceHud().countdown).toBe(0)
    expect(lightLamp?.material?.name).toBe('gp start green')
    city.quitRace()

    // P1.3 Retry skips flyover yet preserves the full 3s countdown, reusing podium medals with no duplication.
    city.startRace({ flyover: false })
    expect(city.raceHud().flyover).toBe(false)
    expect(city.raceHud().countdown).toBe(3)
    expect(scene.meshes.filter((m) => m.name.startsWith('podium medal'))).toHaveLength(6)
    expect(scene.materials.filter((m) => m.name.startsWith('podium medal'))).toHaveLength(4)
    city.quitRace()

    // Podium camera framing keeps 3 chairs + raised hands inside 8% horizontal margin & >=16px vertical clearance.
    const fov = 0.8
    const portrait = { ...computePodiumCameraDistance(375 / 844, fov, 844) }
    const landscape = { ...computePodiumCameraDistance(829 / 390, fov, 390) }
    expect(portrait.distance).toBeGreaterThan(landscape.distance)
    const halfW = 2.08
    const halfH = 1.68
    expect(halfW / (portrait.distance * Math.tan(fov * 0.5) * (375 / 844))).toBeLessThanOrEqual(0.84 + 1e-4)
    expect(halfW / (landscape.distance * Math.tan(fov * 0.5) * (829 / 390))).toBeLessThanOrEqual(0.84 + 1e-4)
    expect(halfH / (landscape.distance * Math.tan(fov * 0.5))).toBeLessThanOrEqual(1 - (32 / 390) + 1e-4)

    // P1.1 QA fixes: grounded market stalls/links at s105 & s135 + dragon kite inside both portrait & landscape chase views.
    for (const s of [105, 135]) {
      expect(scene.getMeshByName(`cloud market floor ${s}`)).toBeTruthy()
      expect(scene.getMeshByName(`cloud market link ${s}`)).toBeTruthy()
      expect(scene.getMeshByName(`cloud canopy post ${s} -1`)).toBeTruthy()
      expect(scene.getMeshByName(`cloud canopy post ${s} 1`)).toBeTruthy()
      expect(scene.getMeshByName(`cloud market pier ${s} -1`)).toBeTruthy()
      expect(scene.getMeshByName(`cloud market pier ${s} 1`)).toBeTruthy()
    }
    const camAt = (playerS: number) => {
      const p = pointAt(playerS)
      aimRaceView(playerS, p.yaw, false)
      const viewYaw = raceView.yaw
      const fx = Math.sin(viewYaw), fz = Math.cos(viewYaw)
      const pos = { x: p.x - fx * raceCamBack, y: p.y + raceCamHeight, z: p.z - fz * raceCamBack }
      const look = { x: p.x + fx * 10, y: p.y + 1.1 + raceView.lift, z: p.z + fz * 10 }
      return { pos, look, fov: raceFov(0.8) }
    }
    const projectNdc = (cam: ReturnType<typeof camAt>, aspect: number, pt: { x: number; y: number; z: number }) => {
      const fx = cam.look.x - cam.pos.x, fy = cam.look.y - cam.pos.y, fz = cam.look.z - cam.pos.z
      const fL = Math.hypot(fx, fy, fz)
      const f = { x: fx / fL, y: fy / fL, z: fz / fL }
      // Right-handed camera basis matching scene.useRightHandedSystem = true: right = forward × up, up = right × forward.
      const rx = -f.z, rz = f.x
      const rL = Math.hypot(rx, rz)
      const r = { x: rx / rL, y: 0, z: rz / rL }
      const u = { x: r.y * f.z - r.z * f.y, y: r.z * f.x - r.x * f.z, z: r.x * f.y - r.y * f.x }
      const dx = pt.x - cam.pos.x, dy = pt.y - cam.pos.y, dz = pt.z - cam.pos.z
      const z = dx * f.x + dy * f.y + dz * f.z
      const x = dx * r.x + dy * r.y + dz * r.z
      const y = dx * u.x + dy * u.y + dz * u.z
      const tanHalf = Math.tan(cam.fov / 2)
      return { z, x: x / (z * tanHalf * aspect), y: y / (z * tanHalf) }
    }
    const camDragon = camAt(292)
    for (let i = 0; i < 10; i++) {
      const seg = scene.getMeshByName(`helix dragon seg ${i}`)
      expect(seg).toBeTruthy()
      const pt = { x: seg!.position.x, y: seg!.position.y, z: seg!.position.z }
      const port = projectNdc(camDragon, 375 / 844, pt)
      const land = projectNdc(camDragon, 829 / 390, pt)
      expect(port.z).toBeGreaterThan(1)
      expect(Math.abs(port.x)).toBeLessThanOrEqual(0.85)
      expect(port.y).toBeGreaterThan(0.25)
      expect(port.y).toBeLessThanOrEqual(0.85)
      expect(land.x).toBeGreaterThan(-0.45) // clear of landscape left minimap
      expect(land.x).toBeLessThanOrEqual(0.85)
      expect(land.y).toBeGreaterThan(0.25)
      expect(land.y).toBeLessThanOrEqual(0.85)
    }
    // Podium blocks face the -Z camera (looking +Z in right-handed space), yielding 2-1-3 left-to-right.
    const podium = scene.getMeshByName('arena podium')
    expect(podium).toBeTruthy()
    expect(podium!.rotationQuaternion).toBeNull()
    expect(podium!.rotation.y).toBeCloseTo(Math.PI, 4)
    const podiumCam = (frame: { distance: number; camY: number; targetY: number }) => ({
      pos: { x: ARENA.x, y: ARENA.floorTop + frame.camY, z: ARENA.z - frame.distance },
      look: { x: ARENA.x, y: ARENA.floorTop + frame.targetY, z: ARENA.z },
      fov,
    })
    const spots213 = [
      { x: ARENA.x, y: ARENA.floorTop + 1.48, z: ARENA.z }, // 1st: center
      { x: ARENA.x + 1.48, y: ARENA.floorTop + 1.02, z: ARENA.z }, // 2nd: +X (screen left)
      { x: ARENA.x - 1.48, y: ARENA.floorTop + 0.72, z: ARENA.z }, // 3rd: -X (screen right)
    ]
    for (const [aspect, frame] of [[375 / 844, portrait], [829 / 390, landscape]] as const) {
      const cam = podiumCam(frame)
      // Right-handed screen-right axis: forward × up = (0,0,1) × (0,1,0) = (-1,0,0).
      const tanHalf = Math.tan(cam.fov / 2)
      const [p1, p2, p3] = spots213.map((pt) => {
        const dx = pt.x - cam.pos.x
        const dz = pt.z - cam.pos.z
        return { x: -dx / (dz * tanHalf * aspect) }
      })
      expect(p2.x).toBeLessThan(p1.x)
      expect(p1.x).toBeLessThan(p3.x)
    }
    // Victory flag 3 (s=752.5, cyan) sits in the podium camera sightline and is cleared during podium.
    const flag3Pole = scene.getMeshByName('victory flag pole 3')
    expect(flag3Pole).toBeTruthy()
    expect(Math.abs(flag3Pole!.position.x - ARENA.x)).toBeLessThan(3.2)
    expect(flag3Pole!.position.z).toBeLessThan(ARENA.z + 0.5)
    expect(flag3Pole!.position.z).toBeGreaterThan(ARENA.z - 15)
    expect(flag3Pole!.isEnabled()).toBe(true)
    // Medallion discs match 1st Gold (center), 2nd Silver (+X left), 3rd Bronze (-X right).
    const m1 = scene.getMeshByName('podium medal 1')
    const m2 = scene.getMeshByName('podium medal 2')
    const m3 = scene.getMeshByName('podium medal 3')
    expect(m1 && m2 && m3).toBeTruthy()
    expect(m2!.position.x).toBeGreaterThan(m1!.position.x)
    expect(m1!.position.x).toBeGreaterThan(m3!.position.x)
    // Landscape podium camera leaves comfortable top headroom for "Arena Podium" title & raised hands.
    expect(landscape.distance).toBeGreaterThanOrEqual(6.2)
    expect(landscape.targetY).toBeGreaterThanOrEqual(1.9)
  } finally {
    engine.dispose()
    vi.unstubAllGlobals()
  }
})
