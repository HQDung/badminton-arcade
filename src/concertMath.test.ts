import { concertStageAnchor } from './concertLayout'
import { describe, expect, it } from 'vitest'
import { concertBeamFixtures, concertDeckTopY, concertSinger, concertSolids, concertStageBounds } from './concertLayout'
import {
  concertBeamFloorRadius, concertBeat, concertFireworkAlpha, concertFireworkEmitters, concertFireworkSparks, concertVisible,
  fillAudiencePose, fillBeamPose, fillFireworkSpark, fillLedColor, fillLedPose, fillSingerPose,
  type AudiencePose, type BeamPose, type ConcertMode, type FireworkSparkPose, type LedColor, type LedPose, type SingerPose,
} from './concertMath'

const singer: SingerPose = {
  pelvisY: 0, torsoX: 0, torsoY: 0, torsoZ: 0, headX: 0, headY: 0, headZ: 0,
  armLX: 0, armLZ: 0, forearmLX: 0, armRX: 0, armRZ: 0, forearmRX: 0,
  legLX: 0, legRX: 0, micX: 0,
}
const led: LedPose = { center: 0, left: 0, right: 0, lower: 0, header: 0, trim: 0 }
const color: LedColor = { r: 0, g: 0, b: 0 }
const beam: BeamPose = { yaw: 0, pitch: 0, length: 1, alpha: 0, heat: 0 }
const audience: AudiencePose = { bob: 0, sway: 0, stick: 0, glow: 0 }

describe('concert choreography', () => {
  it('keeps the beat inside one beat and freezes under reduced motion', () => {
    expect(concertBeat(0)).toBe(0)
    expect(concertBeat(1000 * 60 / 112)).toBeCloseTo(0, 6)
    fillSingerPose(singer, 1234, 'show', true)
    expect(singer.torsoY).toBe(0)
    expect(singer.armLZ).toBe(0)
    expect(singer.legLX).toBe(0)
  })

  it('moves the singer, LEDs, beams and crowd more in show mode than idle', () => {
    const showSinger = { ...singer }
    const idleSinger = { ...singer }
    fillSingerPose(showSinger, 2500, 'show')
    fillSingerPose(idleSinger, 2500, 'idle')
    expect(Math.abs(showSinger.armLZ) + Math.abs(showSinger.torsoZ))
      .toBeGreaterThan(Math.abs(idleSinger.armLZ) + Math.abs(idleSinger.torsoZ))

    const showLeds = { ...led }
    const idleLeds = { ...led }
    fillLedPose(showLeds, 2500, 'show')
    fillLedPose(idleLeds, 2500, 'idle')
    expect(showLeds.center).toBeGreaterThanOrEqual(0)
    expect(showLeds.center).toBeLessThanOrEqual(1)
    expect(showLeds.center).toBeGreaterThan(idleLeds.center)

    const showBeam = { ...beam }
    const idleBeam = { ...beam }
    fillBeamPose(showBeam, 2500, 0, 'show')
    fillBeamPose(idleBeam, 2500, 0, 'idle')
    expect(showBeam.alpha).toBeGreaterThan(idleBeam.alpha)
    expect(Number.isFinite(showBeam.yaw)).toBe(true)

    const showCrowd = { ...audience }
    const idleCrowd = { ...audience }
    fillAudiencePose(showCrowd, 2500, 1.2, 'show')
    fillAudiencePose(idleCrowd, 2500, 1.2, 'idle')
    expect(Math.abs(showCrowd.bob)).toBeGreaterThan(Math.abs(idleCrowd.bob))
    expect(showCrowd.glow).toBeGreaterThan(0)
  })

  it('keeps LED palette values in range for every channel', () => {
    for (let channel = 0; channel < 6; channel++) {
      fillLedColor(color, channel, 900, 'show')
      expect(color.r).toBeGreaterThanOrEqual(0)
      expect(color.r).toBeLessThanOrEqual(1)
      expect(color.g).toBeGreaterThanOrEqual(0)
      expect(color.g).toBeLessThanOrEqual(1)
      expect(color.b).toBeGreaterThanOrEqual(0)
      expect(color.b).toBeLessThanOrEqual(1)
    }
  })

  it('only marks the concert block visible near the stage on the platform', () => {
    expect(concertVisible(concertStageAnchor.x, concertStageAnchor.z)).toBe(true)
    expect(concertVisible(concertStageAnchor.x - 8, concertStageAnchor.z)).toBe(true)
    expect(concertVisible(-97, 25)).toBe(false)
    expect(concertVisible(0, 32)).toBe(false)
  })
})

describe('stage light beams', () => {
  const pose: BeamPose = { yaw: 0, pitch: 0, length: 1, alpha: 0, heat: 0 }
  function floorPoint(index: number, now: number, mode: ConcertMode = 'show', reducedMotion = false) {
    fillBeamPose(pose, now, index, mode, reducedMotion)
    const fixture = concertBeamFixtures[index]!
    return {
      x: fixture.x + pose.length * -Math.sin(pose.pitch) * Math.sin(pose.yaw),
      y: fixture.y - pose.length * Math.cos(pose.pitch),
      z: fixture.z + pose.length * -Math.sin(pose.pitch) * Math.cos(pose.yaw),
    }
  }

  it('stops every beam base exactly on the deck in show, idle and reduced motion', () => {
    for (const mode of ['show', 'idle'] as const) {
      for (const reducedMotion of [false, true]) {
        for (let index = 0; index < concertBeamFixtures.length; index++) {
          const fixture = concertBeamFixtures[index]!
          for (const now of [0, 900, 2500, 4000, 6100]) {
            const point = floorPoint(index, now, mode, reducedMotion)
            expect(Number.isFinite(point.x + point.y + point.z)).toBe(true)
            expect(point.y).toBeCloseTo(concertDeckTopY, 5)
            expect(pose.length).toBeGreaterThan(fixture.y - concertDeckTopY)
          }
        }
      }
    }
  })

  it('mirrors the left and right beams and reaches every deck corner and catwalk tip', () => {
    for (let now = 0; now <= 5000; now += 250) {
      for (const [left, right] of [[0, 1], [2, 3]] as const) {
        const a = floorPoint(left, now)
        const b = floorPoint(right, now)
        expect(a.x).toBeCloseTo(-b.x, 6)
        expect(a.z).toBeCloseTo(b.z, 6)
      }
    }
    const corners = [
      { name: 'main deck back left', x: -5.3, z: -4.8 },
      { name: 'main deck back right', x: 5.3, z: -4.8 },
      { name: 'main deck front left', x: -5.3, z: -0.3 },
      { name: 'main deck front right', x: 5.3, z: -0.3 },
      { name: 'catwalk tip left', x: -1.35, z: 4.8 },
      { name: 'catwalk tip right', x: 1.35, z: 4.8 },
    ]
    for (const corner of corners) {
      let closest = Infinity
      for (let now = 0; now <= 7000; now += 50) {
        for (let index = 0; index < concertBeamFixtures.length; index++) {
          const point = floorPoint(index, now)
          closest = Math.min(closest, Math.hypot(point.x - corner.x, point.z - corner.z) - concertBeamFloorRadius)
        }
      }
      expect(closest, corner.name).toBeLessThanOrEqual(0.5)
    }
  })
})

describe('stage fireworks', () => {
  const pose: FireworkSparkPose = { x: 0, y: 0, z: 0, scale: 0 }

  it('puts spark fountains at the corners of the stage deck and catwalk tip', () => {
    const deck = concertSolids[0]!
    const catwalk = concertSolids[1]!
    expect(concertFireworkEmitters.length).toBe(6)
    for (const emitter of concertFireworkEmitters) {
      expect(emitter.y).toBeCloseTo(concertSinger.y + 0.06, 4)
      expect(emitter.x).toBeGreaterThanOrEqual(concertStageBounds.x0)
      expect(emitter.x).toBeLessThanOrEqual(concertStageBounds.x1)
      expect(emitter.z).toBeGreaterThanOrEqual(concertStageBounds.z0)
      expect(emitter.z).toBeLessThanOrEqual(concertStageBounds.z1)
    }
    const xs = concertFireworkEmitters.map(emitter => emitter.x)
    expect(Math.min(...xs)).toBeLessThan(deck.x0 + 1)
    expect(Math.max(...xs)).toBeGreaterThan(deck.x1 - 1)
    expect(concertFireworkEmitters.some(emitter => emitter.z < deck.z0 + 1)).toBe(true)
    expect(concertFireworkEmitters.some(emitter => emitter.z > deck.z1 - 1)).toBe(true)
    expect(concertFireworkEmitters.some(emitter => Math.abs(emitter.z - catwalk.z0) < 1)).toBe(true)
  })

  it('shoots sparks up in a narrow column, tallest near the stage and fading out', () => {
    let highest = -Infinity
    let lowest = Infinity
    let lit = 0
    for (let index = 0; index < concertFireworkSparks; index++) {
      fillFireworkSpark(pose, 2000, index)
      expect(Number.isFinite(pose.x + pose.y + pose.z + pose.scale)).toBe(true)
      expect(pose.y).toBeGreaterThanOrEqual(concertSinger.y)
      expect(pose.y).toBeLessThan(concertSinger.y + 26)
      expect(Math.abs(pose.x - concertStageBounds.x0)).toBeLessThan(concertStageBounds.x1 - concertStageBounds.x0 + 8)
      if (pose.scale > 0) lit++
      highest = Math.max(highest, pose.y)
      lowest = Math.min(lowest, pose.y)
    }
    expect(lit).toBeGreaterThan(0)
    expect(highest).toBeGreaterThan(concertSinger.y + 4)
    expect(lowest).toBeLessThan(concertSinger.y + 3)
  })

  it('lights the fountains through the show and hides them for idle or reduced motion', () => {
    expect(concertFireworkAlpha(900)).toBeGreaterThan(0)
    expect(concertFireworkAlpha(900, 'idle')).toBe(0)
    expect(concertFireworkAlpha(900, 'show', true)).toBe(0)
    fillFireworkSpark(pose, 900, 0, 'idle')
    expect(pose.scale).toBe(0)
    fillFireworkSpark(pose, 900, 0, 'show', true)
    expect(pose.scale).toBe(0)
  })
})
