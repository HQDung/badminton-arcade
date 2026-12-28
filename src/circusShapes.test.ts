import { expect, it } from 'vitest'
import { lathe } from './circusShapes'

it('turns its skin outwards, however the outline is written', () => {
  const outline = [[0, 0], [1, 0], [1, 2], [0, 2]] as const
  for (const profile of [outline, [...outline].reverse()]) {
    const { positions, normals } = lathe('#ffffff', profile).shape
    for (let i = 0; i < positions.length; i += 3) expect((positions[i] * normals[i]) + (positions[i + 1] - 1) * normals[i + 1] + positions[i + 2] * normals[i + 2]).toBeGreaterThan(0)
  }
})
