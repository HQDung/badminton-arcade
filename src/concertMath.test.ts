import { describe, expect, it } from 'vitest'
import {
  concertBeat, concertVisible, fillAudiencePose, fillBeamPose, fillLedColor, fillLedPose, fillSingerPose,
  type AudiencePose, type BeamPose, type LedColor, type LedPose, type SingerPose,
} from './concertMath'

const singer: SingerPose = {
  pelvisY: 0, torsoX: 0, torsoY: 0, torsoZ: 0, headX: 0, headY: 0, headZ: 0,
  armLX: 0, armLZ: 0, forearmLX: 0, armRX: 0, armRZ: 0, forearmRX: 0,
  legLX: 0, legRX: 0, ribbonX: 0, ribbonY: 0, ribbonZ: 0, micX: 0,
}
const led: LedPose = { center: 0, left: 0, right: 0, lower: 0, header: 0, trim: 0 }
const color: LedColor = { r: 0, g: 0, b: 0 }
const beam: BeamPose = { yaw: 0, pitch: 0, alpha: 0, heat: 0 }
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

  it('only marks the concert block visible near the market street', () => {
    expect(concertVisible(-97, 42)).toBe(true)
    expect(concertVisible(-97, 25)).toBe(false)
    expect(concertVisible(0, 32)).toBe(false)
  })
})
