import { describe, expect, it } from 'vitest'
import { hallLength, makeMuseum, statueGap, strikePose, type Museum } from './museum'
import { nearestStatue, stepMuseum } from './museum.hot'
import type { Pose } from './touch'

const seeds = Array.from({ length: 50 }, (_, i) => i + 1)
const underTheTorch = (state: Museum) => { state.watch = { phase: 'look', left: 1000, sinceLook: 150, seed: 1 } }
const needed = (state: Museum) => state.statues[nearestStatue(state)].pose
const other = (pose: Pose): Pose => (pose === 'up' ? 'down' : 'up')

describe('the museum round', () => {
  it('sets ten statues in all four poses, no two alike side by side', () => {
    for (const seed of seeds) {
      const { statues } = makeMuseum(seed)
      expect(statues.map(({ x }) => x)).toEqual(Array.from({ length: 10 }, (_, i) => (i + 0.5) * statueGap))
      expect(new Set(statues.map(({ pose }) => pose)).size).toBe(4)
      statues.slice(1).forEach(({ pose }, i) => expect(pose).not.toBe(statues[i].pose))
    }
  })

  it('is won by a visitor who walks unseen and copies the nearest statue', () => {
    for (const seed of seeds) {
      const state = makeMuseum(seed)
      let warned = 0
      for (let i = 0; i < 5000 && state.status === 'playing'; i++) {
        warned = state.watch.phase === 'away' ? 0 : warned + 16
        if (warned >= 450 && !state.walking) strikePose(state, needed(state))
        // Still walking for a moment into the warning, as people do.
        stepMuseum(state, 16, state.watch.phase === 'away' || warned < 300)
      }
      expect([seed, state.status, state.disguise.layers]).toEqual([seed, 'won', 3])
      expect(state.x).toBe(hallLength)
    }
  })

  it('catches a visitor who never stops', () => {
    for (const seed of seeds) {
      const state = makeMuseum(seed)
      for (let i = 0; i < 5000 && state.status === 'playing'; i++) stepMuseum(state, 16, true)
      expect([seed, state.status]).toEqual([seed, 'caught'])
    }
  })

  it('ends late for one who only stands and poses', () => {
    const state = makeMuseum(1)
    strikePose(state, needed(state))
    for (let i = 0; i < 5000 && state.status === 'playing'; i++) stepMuseum(state, 16, false)
    expect(state).toMatchObject({ status: 'late', x: 0, disguise: { layers: 3 } })
  })

  it('drops a layer under the torch for walking, for the wrong pose and for no pose', () => {
    for (const act of ['walk', 'wrong', 'none', 'right'] as const) {
      const state = makeMuseum(3)
      if (act === 'wrong') strikePose(state, other(needed(state)))
      if (act === 'right') strikePose(state, needed(state))
      underTheTorch(state)
      stepMuseum(state, 1, act === 'walk')
      expect([act, state.disguise.layers, state.dropped]).toEqual([act, act === 'right' ? 3 : 2, act !== 'right'])
    }
  })

  it('forgets the pose on the next step, stops to strike one, and takes none after the end', () => {
    const state = makeMuseum(1)
    strikePose(state, 'up')
    expect(state.pose).toBe('up')
    stepMuseum(state, 16, true)
    expect(state.pose).toBe(null)
    strikePose(state, 'up')
    expect(state).toMatchObject({ pose: 'up', walking: false })
    state.status = 'won'
    strikePose(state, 'down')
    expect(state.pose).toBe('up')
  })
})
