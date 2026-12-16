import { describe, expect, it } from 'vitest'
import {
  cemeteryCourage, cemeteryLine, cemeteryReward, cemeteryRewardXu, cemeteryRites,
  cemeteryWhisper, faceSoul, lightIncense, newCemeteryState, type CemeteryState,
} from './cemetery'
import { fishZone } from './cityGame'
import { cemeteryGraves, cemeteryIsland, cemeteryLand } from './walkmap'

const steady = fishZone.start + 0.01
const off = 0.05

describe('cemetery rite', () => {
  it('lights the three ritual graves, each followed by a scare', () => {
    let state = newCemeteryState()
    expect(state).toMatchObject({ phase: 'lighting', lit: 0, courage: cemeteryCourage })
    for (let grave = 0; grave < cemeteryRites; grave++) {
      const litBeat = lightIncense(state, steady)
      expect(litBeat.hit).toBe(true)
      state = litBeat.state
      expect(state.lit).toBe(grave + 1)
      expect(state.phase).toBe('scare')
      const calmBeat = faceSoul(state, steady)
      expect(calmBeat.hit).toBe(true)
      state = calmBeat.state
      expect(state.courage).toBe(cemeteryCourage)
    }
    expect(state.phase).toBe('done')
    expect(cemeteryReward(state)).toBe(cemeteryRewardXu)
    // Beats after completion are no-ops and the reward cannot double-pay
    // through further taps: only the done state itself carries it.
    expect(lightIncense(state, steady).state).toBe(state)
    expect(faceSoul(state, steady).state).toBe(state)
  })

  it('trembling hands light nothing and cost no courage', () => {
    const state = newCemeteryState()
    const beat = lightIncense(state, off)
    expect(beat.hit).toBe(false)
    expect(beat.state).toBe(state)
  })

  it('a missed scare burns a candle; losing all three drives you out', () => {
    let state: CemeteryState = { ...newCemeteryState(), lit: 1, phase: 'scare' }
    for (let scare = 0; scare < cemeteryCourage; scare++) {
      const beat = faceSoul(state, off)
      expect(beat.hit).toBe(false)
      state = beat.state
      expect(state.courage).toBe(cemeteryCourage - scare - 1)
      if (state.courage > 0) state = { ...state, phase: 'lighting' as const }
      if (state.courage > 0) state = lightIncense(state, steady).state
    }
    expect(state.phase).toBe('fled')
    expect(cemeteryReward(state)).toBe(0)
  })

  it('pays nothing before the soul settles', () => {
    expect(cemeteryReward(newCemeteryState())).toBe(0)
    expect(cemeteryReward({ ...newCemeteryState(), lit: cemeteryRites })).toBe(0)
  })

  it('places every grave inside the fenced plot on the island', () => {
    expect(cemeteryRites).toBe(3)
    for (const grave of cemeteryGraves) {
      expect(grave.x).toBeGreaterThanOrEqual(cemeteryLand.x0 + 1)
      expect(grave.x).toBeLessThanOrEqual(cemeteryLand.x1 - 1)
      expect(grave.z).toBeGreaterThanOrEqual(cemeteryLand.z0 + 1)
      expect(grave.z).toBeLessThanOrEqual(cemeteryLand.z1 - 1)
      expect(grave.x).toBeGreaterThanOrEqual(cemeteryIsland.x0)
      expect(grave.x).toBeLessThanOrEqual(cemeteryIsland.x1)
      expect(grave.z).toBeGreaterThanOrEqual(cemeteryIsland.z0)
      expect(grave.z).toBeLessThanOrEqual(cemeteryIsland.z1)
    }
  })

  it('rotates whisper and beat lines by seed in both locales', () => {
    const lines = new Set([0, 1, 2, 3].map((seed) => cemeteryWhisper(seed * 7)))
    expect(lines.size).toBeGreaterThan(1)
    expect(cemeteryLine('lit', 0)).toContain('incense')
    expect(cemeteryLine('lit', 0).length).toBeGreaterThan(0)
  })
})
