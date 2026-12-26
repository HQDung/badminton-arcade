import { describe, expect, it } from 'vitest'
import { pointAt, SEA_Y, trackLength } from './grandPrix'
import {
  BOOST_CRUISE_SPEED,
  BASE_CRUISE_SPEED,
  COLLISION_WAVE_LIFE_MS,
  collisionWaveFade,
  collisionWaveRadius,
  driftTierColor,
  FLASH_REDUCED_SCALE,
  flashScale,
  isPerfectDrift,
  neonModeFromQuery,
  railPulseSpeed,
  trialCupIndexFromQuery,
  SHARP_CORNER_BEND,
  speedLineStrength,
  trackCorners,
  trackLandmarks,
  trackSigns,
  trackZones,
  TRAIL_LENGTH_RANGE,
  TRAIL_REFERENCE_SPEED,
  TRAIL_SPECS,
  trailHalfWidth,
  trailLengthAt,
  trailLifeMs,
  trailSpecFor,
  trailStateFor,
  zoneAt,
  type TrailState,
} from './raceNeonTrack'
import { DRIFT_TIERS, NEON_ATMOSPHERES } from '../rendering/neon/raceNeon'

describe('Neon Circuit whole-track landmarks', () => {
  const lap = trackLength()
  const lm = trackLandmarks(lap)

  it('finds the helix, loop and underwater stretches from the track itself', () => {
    expect(lap).toBeGreaterThan(700)
    expect(lm.helixStart).toBeGreaterThan(200)
    expect(lm.helixEnd).toBeGreaterThan(lm.helixStart + 40)
    expect(lm.helixMinY).toBeGreaterThan(20)
    expect(lm.helixMaxY).toBeGreaterThan(lm.helixMinY + 8)
    expect(pointAt(lm.helixStart + 4).y).toBeGreaterThan(20)
    expect(lm.diveS).toBeGreaterThan(lm.helixEnd)
    expect(pointAt(lm.diveS + 2).y).toBeLessThan(SEA_Y)
    expect(lm.abyssStart).toBeGreaterThanOrEqual(lm.diveS)
    expect(lm.abyssEnd).toBeGreaterThan(lm.abyssStart + 100)
    expect(pointAt(lm.abyssStart + 4).y).toBeLessThan(SEA_Y)
    expect(pointAt(lm.abyssEnd - 4).y).toBeLessThan(SEA_Y)
    expect(pointAt(lm.abyssEnd + 8).y).toBeGreaterThan(SEA_Y)
    expect(lm.loopStart).toBeGreaterThan(lm.helixEnd)
    expect(lm.loopEnd).toBeGreaterThan(lm.loopStart + 60)
    expect(lm.loopEnd).toBeLessThan(lm.diveS)
  })

  it('covers the whole lap once, in order, with the seven brief zones', () => {
    const zones = trackZones(lap)
    expect(zones.map((z) => z.id)).toEqual(['grid', 'highway', 'helix', 'tunnel', 'dive', 'abyss', 'victory'])
    expect(zones[0].start).toBe(0)
    expect(zones[zones.length - 1].end).toBe(lap)
    for (let i = 1; i < zones.length; i++) {
      expect(zones[i].start).toBe(zones[i - 1].end)
      expect(zones[i].end).toBeGreaterThanOrEqual(zones[i].start)
    }
    expect(zoneAt(5, lap)).toBe('grid')
    expect(zoneAt(lm.helixStart + 10, lap)).toBe('helix')
    expect(zoneAt(lm.diveS - 4, lap)).toBe('dive')
    expect(zoneAt(lm.abyssStart + 2, lap)).toBe('abyss')
    expect(zoneAt(lm.abyssStart + 30, lap)).toBe('abyss')
    expect(zoneAt(lap - 2, lap)).toBe('victory')
  })

  it('places hologram signs at the named zones', () => {
    const signs = trackSigns(lap)
    expect(signs.map((s) => s.id)).toEqual(['highway', 'helix', 'tunnel', 'dive', 'abyss'])
    for (const sign of signs) expect(zoneAt(sign.s, lap)).toBe(sign.id)
  })
})

describe('Neon Circuit corners', () => {
  const lap = trackLength()
  const corners = trackCorners(lap)

  it('marks every corner direction and flags the sharp ones', () => {
    expect(corners.length).toBeGreaterThanOrEqual(10)
    expect(corners.some((c) => c.sharp)).toBe(true)
    for (const corner of corners) {
      expect(Math.abs(corner.dir)).toBe(1)
      expect(corner.s).toBeGreaterThanOrEqual(0)
      expect(corner.s).toBeLessThan(lap)
      expect(corner.sharp).toBe(corner.bend >= SHARP_CORNER_BEND)
    }
    // Directions match the yaw change around each corner centre.
    for (const corner of corners) {
      const a = pointAt(corner.s - 2)
      const b = pointAt(corner.s + 2)
      const dir = Math.sign(b.yaw - a.yaw)
      if (dir !== 0 && Math.abs(b.yaw - a.yaw) < Math.PI) {
        expect(corner.dir).toBe(dir)
      }
    }
  })
})

describe('Neon Circuit trail table', () => {
  const states: TrailState[] = ['cruise', 'fast', 'drift', 'boost', 'underwater']

  it('keeps every state inside the brief length range at its reference speed', () => {
    for (const state of states) {
      const [min, max] = TRAIL_LENGTH_RANGE[state]
      const length = trailLengthAt(state, TRAIL_REFERENCE_SPEED[state])
      expect(length).toBeGreaterThanOrEqual(min)
      expect(length).toBeLessThanOrEqual(max)
    }
    expect(TRAIL_SPECS.still.lifeMs).toBe(0)
    expect(trailLengthAt('still', BASE_CRUISE_SPEED)).toBe(0)
  })

  it('picks a state from speed, boost, drift and water', () => {
    expect(trailStateFor({ speed: 0, boosting: false, drifting: false, underwater: false })).toBe('still')
    expect(trailStateFor({ speed: BASE_CRUISE_SPEED, boosting: false, drifting: false, underwater: false })).toBe('cruise')
    expect(trailStateFor({ speed: 11, boosting: false, drifting: false, underwater: false })).toBe('fast')
    expect(trailStateFor({ speed: 8, boosting: false, drifting: true, underwater: false })).toBe('drift')
    expect(trailStateFor({ speed: BOOST_CRUISE_SPEED, boosting: true, drifting: false, underwater: false })).toBe('boost')
    expect(trailStateFor({ speed: 9, boosting: false, drifting: false, underwater: true })).toBe('underwater')
    // Boost outranks the underwater and drift looks.
    expect(trailStateFor({ speed: 11, boosting: true, drifting: true, underwater: true })).toBe('boost')
  })

  it('keeps rival ribbons thinner and shorter but proportional', () => {
    for (const state of states) {
      expect(trailLifeMs(state, false)).toBeLessThan(trailLifeMs(state, true))
      expect(trailHalfWidth(state, false)).toBeLessThan(trailHalfWidth(state, true))
      expect(trailLifeMs(state, false)).toBeGreaterThan(trailLifeMs(state, true) * 0.5)
    }
    const spec = trailSpecFor({ speed: 9, boosting: false, drifting: false, underwater: false })
    expect(spec.lifeMs).toBe(TRAIL_SPECS.cruise.lifeMs)
    expect(spec.halfWidth).toBe(TRAIL_SPECS.cruise.halfWidth)
  })
})

describe('Neon Circuit drift tiers and motion rules', () => {
  it('maps drift levels to cyan, orange and pink violet', () => {
    expect(driftTierColor(1)).toBe(DRIFT_TIERS[0])
    expect(driftTierColor(2)).toBe(DRIFT_TIERS[1])
    expect(driftTierColor(3)).toBe(DRIFT_TIERS[2])
    expect(isPerfectDrift(true, 3)).toBe(true)
    expect(isPerfectDrift(false, 3)).toBe(false)
    expect(isPerfectDrift(true, 2)).toBe(false)
  })

  it('raises the pulse on the last lap and calms it for reduced motion', () => {
    expect(railPulseSpeed(true, false)).toBeGreaterThan(railPulseSpeed(false, false))
    expect(railPulseSpeed(false, true)).toBeLessThan(railPulseSpeed(false, false))
    expect(railPulseSpeed(true, true)).toBeLessThan(railPulseSpeed(false, false))
    expect(railPulseSpeed(true, true)).toBeGreaterThan(railPulseSpeed(false, true))
  })

  it('removes speed lines for reduced motion and weakens flashes', () => {
    expect(speedLineStrength(true, 12, false)).toBeGreaterThan(0)
    expect(speedLineStrength(false, 12, false)).toBe(0)
    expect(speedLineStrength(true, 12, true)).toBe(0)
    expect(flashScale(false)).toBe(1)
    expect(flashScale(true)).toBe(FLASH_REDUCED_SCALE)
  })

  it('expands and fades a collision wave over its life', () => {
    expect(collisionWaveRadius(-1)).toBe(0)
    expect(collisionWaveRadius(COLLISION_WAVE_LIFE_MS + 1)).toBe(0)
    expect(collisionWaveRadius(200)).toBeGreaterThan(collisionWaveRadius(100))
    expect(collisionWaveFade(0)).toBe(1)
    expect(collisionWaveFade(COLLISION_WAVE_LIFE_MS)).toBe(0)
  })
})

describe('Neon Circuit query modes and variants', () => {
  it('defaults on, turns off for ?neon=off and keeps trial', () => {
    expect(neonModeFromQuery(null)).toBe('on')
    expect(neonModeFromQuery('')).toBe('on')
    expect(neonModeFromQuery('on')).toBe('on')
    expect(neonModeFromQuery('off')).toBe('off')
    expect(neonModeFromQuery('0')).toBe('off')
    expect(neonModeFromQuery('trial')).toBe('trial')
  })

  it('lets the trial autopilot pick one of the three cup variants', () => {
    expect(trialCupIndexFromQuery(null)).toBe(1)
    expect(trialCupIndexFromQuery('')).toBe(1)
    expect(trialCupIndexFromQuery('0')).toBe(0)
    expect(trialCupIndexFromQuery('1')).toBe(1)
    expect(trialCupIndexFromQuery('2')).toBe(2)
    expect(trialCupIndexFromQuery('3')).toBe(1)
    expect(trialCupIndexFromQuery('-1')).toBe(1)
    expect(trialCupIndexFromQuery('dawn')).toBe(1)
    expect(trialCupIndexFromQuery('1.5')).toBe(1)
  })

  it('shares one atmosphere table across the three variants', () => {
    expect(Object.keys(NEON_ATMOSPHERES).sort()).toEqual(['dawn', 'lanternNight', 'seaBreeze'])
    expect(NEON_ATMOSPHERES.lanternNight.glow).toBeGreaterThan(NEON_ATMOSPHERES.dawn.glow)
    expect(NEON_ATMOSPHERES.seaBreeze.neonGain).toBeGreaterThan(NEON_ATMOSPHERES.lanternNight.neonGain)
  })
})
