import { expect, it } from 'vitest'
import { createGuard, goodSpot, holdField, pick, putDown, ring, useField, type Field, type Guard } from './guard'
import { stepGuard } from './guard.hot'
import { levels } from './levels'

const melon = [{ id: 'duaHau', hearts: 2, lent: false }] as const
function begin(level: number, seed: number): { g: Guard; field: Field } {
  const g = createGuard(levels[level - 1], melon, seed), at = goodSpot(g) ?? { x: g.me.x, z: g.me.z - 6 }
  pick(g, 'duaHau')
  putDown(g, at.x, at.z, 0)
  ring(g)
  return { g, field: holdField() }
}
const steps = 1200
function alone(level: number, seed: number) {
  const { g } = begin(level, seed)
  for (let i = 0; i < steps; i++) stepGuard(g, 0.05)
  return JSON.stringify(g)
}

it.each([[[1, 7], [5, 7]], [[3, 7], [3, 8]], [[9, 7], [6, 7]]])('two fights stepped in turns end as each does alone: %j', (one, other) => {
  const expected = [alone(one[0], one[1]), alone(other[0], other[1])], fights = [begin(one[0], one[1]), begin(other[0], other[1])]
  for (let i = 0; i < steps; i++) for (const fight of fights) {
    useField(fight.field)
    stepGuard(fight.g, 0.05)
    fight.field = holdField()
  }
  expect(fights.map(({ g }) => JSON.stringify(g) )).toEqual(expected)
})
