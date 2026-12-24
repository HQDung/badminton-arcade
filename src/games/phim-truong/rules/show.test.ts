import { expect, it } from 'vitest'
import { afterPassage, afterRound, readCleared, rewardFor, startShow } from './show'

it('plays the wrong door, the classroom, the museum and the end, with fewer left each time', () => {
  const intro = startShow()
  const classroom = afterPassage(intro)!
  const museum = afterRound(classroom, 'won', 3)
  const end = afterRound(museum, 'won', 3)
  expect([intro, classroom, museum, end].map(({ scene }) => scene)).toEqual(['intro', 'classroom', 'museum', 'end'])
  expect(intro.left).toBe(24)
  expect(museum.left).toBeLessThan(classroom.left)
  expect(end.left).toBeLessThan(museum.left)
  expect(end.left).toBeGreaterThanOrEqual(1)
  expect(afterPassage(end)).toBe(null)
})

it('sends the caught and the late to the pit, then back to the same round in full disguise', () => {
  const classroom = afterPassage(startShow())!
  for (const round of [classroom, afterRound(classroom, 'won', 2)]) for (const status of ['caught', 'late'] as const) {
    const pit = afterRound(round, status, status === 'late' ? 1 : 0)
    expect(pit.scene).toBe('pit')
    expect(afterPassage(pit)).toMatchObject({ scene: round.scene, layers: 3, left: round.left })
  }
})

it('mends one layer after a win', () => {
  expect(afterRound(afterPassage(startShow())!, 'won', 1).layers).toBe(2)
})

it('pays 20 xu the first time and 5 after', () => {
  expect(rewardFor('classroom', [])).toBe(20)
  expect(rewardFor('museum', ['classroom'])).toBe(20)
  expect(rewardFor('classroom', ['classroom'])).toBe(5)
})

it('reads broken saves as nothing cleared', () => {
  for (const raw of [null, '', '{', '7', 'null', '{"a":1}', '["lab"]']) expect(readCleared(raw)).toEqual([])
  expect(readCleared('["classroom","lab","classroom"]')).toEqual(['classroom'])
})
