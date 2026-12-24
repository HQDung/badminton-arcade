import { describe, expect, it } from 'vitest'
import { groundY, safariLand, safariSwamp } from './safariLand'
import { creekShapes, creekStones, roadShapes, swampShape, type MappedShape } from './safariRoad'

// How far each corner of the water that can be seen stands over the ground.
const depths = ({ positions, colors, indices }: MappedShape) => [...new Set(indices)].filter((i) => colors[i * 4 + 3] > 0.3)
  .map((i) => ({ y: positions[i * 3 + 1], depth: positions[i * 3 + 1] - groundY(positions[i * 3], positions[i * 3 + 2]) }))

describe('the running water', () => {
  const creeks = creekShapes()
  // Off the mouths, where the sea bed falls away.
  it('fills every creek between its banks, and never hangs in the air', () => {
    expect(creeks).toHaveLength(safariLand().brooks.length)
    for (const shape of creeks) {
      const wet = depths(shape).filter(({ y }) => y > -1.7)
      expect(wet.length).toBeGreaterThan(300)
      expect(Math.max(...wet.map(({ depth }) => depth))).toBeLessThan(1.5)
      expect(wet.filter(({ depth }) => depth < -0.02).length).toBe(0)
    }
  })
  it('is clear at its shore, deeper in colour in the middle and carries the ripples', () => {
    for (const { positions, colors, uvs, indices } of creeks) {
      expect(uvs.length / 2).toBe(positions.length / 3)
      for (const i of new Set(indices)) if (positions[i * 3 + 1] < groundY(positions[i * 3], positions[i * 3 + 2]) - 0.07) expect(colors[i * 4 + 3]).toBe(0)
      expect(Math.max(...uvs) - Math.min(...uvs)).toBeGreaterThan(8)
    }
  })
  it('stands level in the swamp', () => {
    const { positions } = swampShape()
    for (let i = 1; i < positions.length; i += 3) expect(positions[i]).toBe(safariSwamp.y)
  })
})

it('lays the road and its stones on the ground, in stretches small enough to leave out', () => {
  const stretches = roadShapes()
  expect(stretches.length).toBeGreaterThan(30)
  for (const { positions, normals, colors, indices } of [...stretches, creekStones()]) {
    expect(positions.length).toBe(normals.length)
    expect(positions.length / 3).toBe(colors.length / 4)
    expect(indices.length / 3).toBeLessThan(9000)
    for (let i = 0; i < positions.length; i += 3) {
      const over = positions[i + 1] - groundY(positions[i], positions[i + 2])
      expect(over).toBeGreaterThan(-0.12)
      expect(over).toBeLessThan(1.3)
    }
  }
})
