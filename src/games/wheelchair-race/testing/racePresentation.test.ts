import { expect, it, vi } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { makeGeometry } from '../../../geometry'
import { makeCity } from '../../../city'
import type { Piece } from '../../../peopleShapes'
import { ARENA, pointAt, rollAt, streetHalfWidth, trackLength, turnDelta } from '../track/grandPrix'
import { trackSigns } from '../track/raceNeonTrack'
import { skySerpentPath } from '../track/tracks'
import { computeKiteSegment, kiteFlightLift } from '../gameplay/raceKite'
import { clearRaceFx, emitPickup, raceFxMatrices, raceFxOrigin, stepRaceFx } from '../rendering/fx/raceFx.hot'
import { buildRacerCharacterMeshes, ELDER_LOOKS, lookFromAppearance } from '../rendering/racers/raceRacerArt'
import { computePodiumCameraDistance, pushPose, racerRigPose, samplePush, sampleRacerRig } from '../rendering/racers/raceView.hot'

it('builds a race jersey mesh for each of the six racers', () => {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  try {
    const material = makeGeometry(scene).paint('race jersey test', '#ffffff')
    const looks = [lookFromAppearance(), ...Object.values(ELDER_LOOKS)]
    expect(looks.map(look => look.number).sort()).toEqual(['1', '2', '3', '4', '5', '6'])
    for (const look of looks) {
      const { torsoMesh } = buildRacerCharacterMeshes(scene, look.number, look, material, true)
      expect(torsoMesh.getTotalVertices(), `jersey ${look.number}`).toBeGreaterThan(0)
    }
  } finally {
    scene.dispose()
    engine.dispose()
  }
})

it('pushes and recovers with fixed arm lengths, resting when stopped or reduced', () => {
  samplePush(0, 0, false, false)
  const rest = { ...pushPose }
  samplePush(2, 10, true, true)
  expect(pushPose).toEqual(rest)
  const wrist = () => {
    const { lean, shoulder, elbow } = pushPose
    return {
      y: 0.49 + 0.32 * Math.cos(lean) - 0.23 * (Math.cos(shoulder) + Math.cos(shoulder + elbow)),
      z: -0.03 + 0.32 * Math.sin(lean) - 0.23 * (Math.sin(shoulder) + Math.sin(shoulder + elbow)),
    }
  }
  for (const distance of [0, 0.3, 0.5]) {
    samplePush(distance, 10, true, false)
    const { y, z } = wrist()
    expect(Math.hypot((y - 0.347) / 0.240, (z + 0.02) / 0.245)).toBeCloseTo(1, 3)
  }
  samplePush(1.5, 10, true, false)
  expect(wrist().y).toBeGreaterThan(0.68)
})

it('anchors two trails to the inverted deck and emits only one burst per impact', () => {
  clearRaceFx()
  raceFxOrigin.roll = Math.PI
  // 2 inverted wheel trails + 2 exhaust fire/smoke puffs while boosting above water.
  expect(stepRaceFx(0, 0, true, false, false, 10)).toBe(4)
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
    city.setThrottle(1)
    expect(scene.meshes.filter((mesh) => mesh.name.startsWith('helix dragon seg '))).toHaveLength(10)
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
      const headingErr = turnDelta(p.yaw, pose.yaw)
      city.setSteer(Math.max(-1, Math.min(1, (lat - target) * 0.6 + headingErr * 2.2)))
      vi.advanceTimersByTime(50)
      city.stepRaceFrame()
      submerged ||= hud.underwater
    }
    expect(submerged).toBe(true)
    expect(hud.progress[0]).toBe(1)
    const elapsed = performance.now() - start
    expect(city.startRace()).toBe(run)
    vi.advanceTimersByTime(600)
    expect(Math.abs((await run).seconds - elapsed / 1000)).toBeLessThanOrEqual(0.1)
  } finally {
    vi.useRealTimers()
    engine.dispose()
    vi.unstubAllGlobals()
  }
}, 15000)

it('swaps road markings, coins, boost pads and lanterns in Neon Circuit, keeping only bright-turquoise boost chevrons while ?neon=off legacy stays', async () => {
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
    expect(scene.getMeshByName('neon track lips')?.getTotalVertices()).toBeGreaterThan(0)
    expect(scene.getMeshByName('neon track rock warnings')).toBeNull()
    expect(scene.getMeshByName('neon track chevrons')).toBeNull()
    expect(scene.getMeshByName('neon track sharp chevrons')).toBeNull()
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

    // The Neon helix keeps its road cues and foreground clear of legacy dragon pieces.
    for (const s of [105, 135]) {
      expect(scene.getMeshByName(`cloud market floor ${s}`)).toBeTruthy()
      expect(scene.getMeshByName(`cloud market link ${s}`)).toBeTruthy()
      expect(scene.getMeshByName(`cloud canopy post ${s} -1`)).toBeTruthy()
      expect(scene.getMeshByName(`cloud canopy post ${s} 1`)).toBeTruthy()
      expect(scene.getMeshByName(`cloud market pier ${s} -1`)).toBeTruthy()
      expect(scene.getMeshByName(`cloud market pier ${s} 1`)).toBeTruthy()
    }
    expect(scene.meshes.filter((mesh) => mesh.name.startsWith('helix dragon seg '))).toHaveLength(0)
    const gatePositions = scene.getMeshByName('neon track gate')?.getVerticesData('position') ?? []
    expect(gatePositions.length).toBeGreaterThan(0)
    const seam = pointAt(0)
    const gateOffsets = []
    for (let i = 0; i < gatePositions.length; i += 3) {
      gateOffsets.push((gatePositions[i] - seam.x) * Math.cos(seam.yaw) - (gatePositions[i + 2] - seam.z) * Math.sin(seam.yaw))
    }
    expect(gateOffsets.every((lat) => Math.abs(lat) > streetHalfWidth)).toBe(true)
    expect(gateOffsets.some((lat) => lat < -streetHalfWidth)).toBe(true)
    expect(gateOffsets.some((lat) => lat > streetHalfWidth)).toBe(true)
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

it('renders online Sky Serpent coins, the player count and a lap reset from snapshots', () => {
  vi.stubGlobal('OffscreenCanvas', class {
    getContext() { return { fillRect() {}, clearRect() {}, beginPath() {}, arc() {}, stroke() {}, fill() {}, fillText() {}, moveTo() {}, lineTo() {}, bezierCurveTo() {}, ellipse() {}, closePath() {}, measureText: () => ({ width: 100 }), createRadialGradient: () => ({ addColorStop() {} }), strokeRect() {}, createLinearGradient: () => ({ addColorStop() {} }) } }
  })
  vi.useFakeTimers()
  const engine = new NullEngine()
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  try {
    const geometry = makeGeometry(scene)
    const material = geometry.paint('online test', '#fff')
    const city = makeCity(scene, geometry, (color, x, y, z, w, h, d, into) => {
      const mesh = geometry.box(color, x, y, z, w, h, d, material)
      into?.push(mesh)
      return mesh
    })
    const car = (id: string) => ({ id, total: 0, lat: 0, speed: 0, lap: 0, finishTick: null, bot: false, xuCount: 0, coinMask: 0, coinsCollected: 0, carve: false, carveLevel: 0 as 0 | 1 | 2 | 3, carveSign: 0, driftReleaseTick: 0, driftReleaseLevel: 0 as 0 | 1 | 2 | 3 })
    const round = { active: true, seat: 'a', useItem() {}, trick() {}, steer() {}, snapshot: { type: 'race_state' as const, phase: 'countdown' as const, round: 1, countdownMs: 3000, tick: 0, trackId: 'skySerpent' as const, seats: [], cars: [car('a'), car('b')], order: ['a', 'b'] } }
    city.startRace({ online: round, neon: false })
    round.snapshot.cars[0].carve = true
    round.snapshot.cars[0].carveLevel = 2
    round.snapshot.cars[0].carveSign = -1
    city.stepRaceFrame()
    expect(scene.getMeshByName('carve spark ring')?.isEnabled()).toBe(true)
    expect(city.racerPose().carveLean).toBeLessThan(0)
    round.snapshot.cars[0].carve = false
    round.snapshot.cars[0].carveLevel = 0
    city.stepRaceFrame()
    expect(scene.getMeshByName('carve spark ring')?.isEnabled()).toBe(false)
    expect(city.racerPose().y).toBeGreaterThan(20)
    expect(city.coinMeshes[0].position.y).toBeGreaterThan(20)
    expect(city.raceHud().countdown).toBe(3)
    expect(city.coinMeshes[40].isEnabled()).toBe(true)
    round.snapshot.cars[0].coinMask = 2 ** 40
    round.snapshot.cars[0].xuCount = 1
    round.snapshot.cars[0].coinsCollected = 1
    city.stepRaceFrame()
    expect(city.coinMeshes[40].isEnabled()).toBe(false)
    expect(city.raceHud().xuCount).toBe(1)
    round.snapshot.cars[0].coinMask = 0
    round.snapshot.cars[0].lap = 1
    city.stepRaceFrame()
    expect(city.coinMeshes[40].isEnabled()).toBe(true)
    const kite = computeKiteSegment(skySerpentPath)
    const middle = (kite.gapStartS + kite.gapEndS) / 2
    round.snapshot.cars[0].lap = 0
    round.snapshot.cars[0].total = middle
    city.stepRaceFrame()
    expect(city.racerPose().flightLift).toBeCloseTo(kiteFlightLift(middle, kite), 4)
    expect(city.racerPose().y).toBeGreaterThan(pointAt(middle, skySerpentPath).y)
    round.snapshot.cars[0].total = kite.gapEndS + 1
    for (let i = 0; i < 30; i++) { vi.advanceTimersByTime(50); city.stepRaceFrame() }
    expect(city.racerPose().flightLift).toBe(0)
    expect(city.racerPose().y).toBeCloseTo(pointAt(city.racerPose().dist, skySerpentPath).y + 0.09, 0)
    city.quitRace()
  } finally {
    scene.dispose()
    engine.dispose()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  }
}, 15000)

it('leans the child torso into both turns and drift after Babylon composes the rig', async () => {
  const { TransformNode } = await import('@babylonjs/core/Meshes/transformNode')
  const { Vector3 } = await import('@babylonjs/core/Maths/math.vector')
  const { createRacerAnimState, stepRacerAnim, racerTorsoLean, resetRacerAnimState } = await import('../gameplay/raceTuning')
  const engine = new NullEngine(), scene = new Scene(engine)
  try {
    const root = new TransformNode('chassis', scene), torso = new TransformNode('torso', scene)
    torso.parent = root
    torso.position.y = 0.49
    for (const sign of [-1, 1]) for (const drift of [false, true]) {
      const anim = createRacerAnimState()
      for (let i = 0; i < 90; i++) stepRacerAnim(anim, { speed: 8, yawRate: sign, driftActive: drift, driftSign: sign, hopActive: false, airborne: false, boosting: false, racing: true, dt: 1 / 60, reducedMotion: false })
      root.rotation.z = -anim.chassisRoll
      torso.rotation.z = racerTorsoLean(0, anim.riderTurnLean)
      root.computeWorldMatrix(true); torso.computeWorldMatrix(true)
      const chassisUp = Vector3.TransformNormal(Vector3.Up(), root.getWorldMatrix())
      const torsoUp = Vector3.TransformNormal(Vector3.Up(), torso.getWorldMatrix())
      expect(chassisUp.x * sign).toBeGreaterThan(0)
      expect(torsoUp.x * sign).toBeGreaterThan(0)
      if (!drift) expect(torsoUp.x * sign).toBeGreaterThan(chassisUp.x * sign)
      resetRacerAnimState(anim)
      expect(anim.chassisRoll).toBe(0)
      expect(anim.riderTurnLean).toBe(0)
      stepRacerAnim(anim, { speed: 8, yawRate: sign, driftActive: drift, driftSign: sign, hopActive: false, airborne: false, boosting: false, racing: true, dt: 1 / 60, reducedMotion: true })
      expect(anim.chassisRoll).toBe(0)
      expect(anim.riderTurnLean).toBe(0)
    }
  } finally { scene.dispose(); engine.dispose() }
})

it('derives bot steering from world yaw on a real curve and across the angle seam', async () => {
  const { racerWorldYawRate, createRacerAnimState, stepRacerAnim } = await import('../gameplay/raceTuning')
  let curve = 0
  for (let s = 0; s < trackLength(); s += 0.5) {
    curve = racerWorldYawRate(pointAt(s).yaw, pointAt(s + 0.5).yaw, 0.05)
    if (Math.abs(curve) > 0.2) break
  }
  expect(Math.abs(curve)).toBeGreaterThan(0.2)
  expect(racerWorldYawRate(Math.PI - 0.01, -Math.PI + 0.01, 0.1)).toBeCloseTo(0.2)
  const anim = createRacerAnimState()
  for (let i = 0; i < 60; i++) stepRacerAnim(anim, { speed: 8, yawRate: curve, driftActive: false, driftSign: 0, hopActive: false, airborne: false, boosting: false, racing: true, dt: 1 / 60, reducedMotion: false })
  expect(Math.abs(anim.chassisRoll)).toBeGreaterThan(0.01)
  expect(Math.abs(anim.frontSteer)).toBeGreaterThan(0.01)
})
