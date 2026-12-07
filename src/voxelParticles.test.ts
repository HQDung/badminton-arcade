import { describe, expect, it } from 'vitest'
import { capacity, stepParticles, type HotParticle } from './voxelParticles.hot'

function particle(overrides: Partial<HotParticle> = {}): HotParticle {
  return {
    active: true,
    age: 0,
    life: 1,
    x: 1,
    y: 2,
    z: 3,
    vx: 0.5,
    vy: 1,
    vz: -0.25,
    gravity: 9.8,
    size: 0.2,
    r: 0.1,
    g: 0.5,
    b: 0.9,
    ...overrides,
  }
}

function buffers() {
  return { matrices: new Float32Array(capacity * 16), colors: new Float32Array(capacity * 4) }
}

describe('stepParticles', () => {
  it('parks inactive particles below ground with zero scale and zero color', () => {
    const { matrices, colors } = buffers()
    const alive = stepParticles([particle({ active: false })], matrices, colors, 16)
    expect(alive).toBe(0)
    expect(matrices[12]).toBe(0)
    expect(matrices[13]).toBe(-10)
    expect(matrices[14]).toBe(0)
    expect(matrices[0]).toBe(0)
    expect(matrices[5]).toBe(0)
    expect(matrices[10]).toBe(0)
    expect(Array.from(colors.slice(0, 4))).toEqual([0, 0, 0, 0])
  })

  it('advances active particles with velocity, gravity, shrink and color', () => {
    const { matrices, colors } = buffers()
    const p = particle()
    const alive = stepParticles([p], matrices, colors, 16)
    expect(alive).toBe(1)
    const dt = 0.016
    expect(p.age).toBeCloseTo(dt)
    expect(p.vy).toBeCloseTo(1 - 9.8 * dt)
    expect(p.x).toBeCloseTo(1 + 0.5 * dt)
    expect(p.y).toBeCloseTo(Math.max(0.03, 2 + (1 - 9.8 * dt) * dt))
    expect(p.z).toBeCloseTo(3 - 0.25 * dt)
    const scale = 0.2 * (0.35 + 0.65 * (1 - p.age / p.life))
    expect(matrices[0]).toBeCloseTo(scale)
    expect(matrices[5]).toBeCloseTo(scale)
    expect(matrices[10]).toBeCloseTo(scale)
    expect(matrices[12]).toBeCloseTo(p.x)
    expect(matrices[13]).toBeCloseTo(p.y)
    expect(matrices[14]).toBeCloseTo(p.z)
    expect(colors[0]).toBeCloseTo(0.1)
    expect(colors[1]).toBeCloseTo(0.5)
    expect(colors[2]).toBeCloseTo(0.9)
    expect(colors[3]).toBe(1)
  })

  it('clamps y to the floor at 0.03', () => {
    const { matrices, colors } = buffers()
    const p = particle({ y: 0.031, vy: -50 })
    stepParticles([p], matrices, colors, 16)
    expect(p.y).toBe(0.03)
    expect(matrices[13]).toBeCloseTo(0.03)
  })

  it('expires particles when age reaches life and parks them', () => {
    const { matrices, colors } = buffers()
    const p = particle({ age: 0.99, life: 1 })
    const alive = stepParticles([p], matrices, colors, 16)
    expect(alive).toBe(0)
    expect(p.active).toBe(false)
    expect(matrices[13]).toBe(-10)
    expect(Array.from(colors.slice(0, 4))).toEqual([0, 0, 0, 0])
  })

  it('clamps deltaMs to [0, 50] ms', () => {
    const { matrices, colors } = buffers()
    const fast = particle()
    stepParticles([fast], matrices, colors, 500)
    expect(fast.age).toBeCloseTo(0.05)
    const frozen = particle()
    stepParticles([frozen], matrices, colors, -10)
    expect(frozen.age).toBe(0)
  })
})
