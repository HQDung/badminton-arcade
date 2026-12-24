import { describe, expect, it } from 'vitest'
import { makeClassroom, type Classroom } from './classroom'
import { stepClassroom } from './classroom.hot'

function play(seed: number, holds: (state: Classroom) => boolean) {
  const state = makeClassroom(seed)
  for (let i = 0; i < 5000 && state.status === 'playing'; i++) stepClassroom(state, 16, holds(state))
  return state
}
const seeds = Array.from({ length: 50 }, (_, i) => i + 1)

describe('the classroom round', () => {
  it('is won by a pupil who sleeps only while the teacher is away', () => {
    for (const seed of seeds) {
      const state = play(seed, ({ watch }) => watch.phase === 'away')
      expect([seed, state.status, state.disguise.layers]).toEqual([seed, 'won', 3])
    }
  })

  it('catches a pupil who never wakes', () => {
    for (const seed of seeds) expect([seed, play(seed, () => true).status]).toEqual([seed, 'caught'])
  })

  it('ends late for a pupil who never sleeps', () => {
    expect(play(1, () => false)).toMatchObject({ status: 'late', bubble: 0, timeLeft: 0, disguise: { layers: 3 } })
  })

  it('fills faster the longer one sleep lasts', () => {
    const unbroken = makeClassroom(1)
    const broken = makeClassroom(1)
    unbroken.watch.left = broken.watch.left = 1e9
    for (let t = 0; t < 4000; t += 10) {
      stepClassroom(unbroken, 10, true)
      stepClassroom(broken, 10, t !== 2000)
    }
    expect(unbroken.bubble).toBeGreaterThan(broken.bubble * 1.1)
  })

  it('halves the bubble when a layer drops, and says so for one step', () => {
    const state = makeClassroom(1)
    state.bubble = 0.6
    state.watch = { phase: 'look', left: 1000, sinceLook: 150, seed: 1 }
    stepClassroom(state, 1, true)
    expect(state).toMatchObject({ dropped: true, streak: 0, disguise: { layers: 2 } })
    expect(state.bubble).toBeCloseTo(0.3, 2)
    stepClassroom(state, 1, true)
    expect(state.dropped).toBe(false)
  })

  it('stands still once the round is over', () => {
    const state = play(1, ({ watch }) => watch.phase === 'away')
    const end = structuredClone(state)
    for (let i = 0; i < 300; i++) stepClassroom(state, 16, true)
    expect(state).toEqual(end)
  })
})
