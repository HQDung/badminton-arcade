import { beforeEach, describe, expect, it } from 'vitest'
import {
  pushTrailSample,
  resetTrailSamples,
  resetTrailStrip,
  TRAIL_SAMPLES,
  TRAIL_STRIP_VERTS,
  writeTrailStrip,
} from './raceTrails.hot'

function buffers() {
  return {
    positions: new Float32Array(TRAIL_STRIP_VERTS * 3),
    uvs: new Float32Array(TRAIL_STRIP_VERTS * 2),
  }
}

describe('wheel trail ring buffer', () => {
  beforeEach(() => resetTrailSamples())

  it('drops every sample of a state whose life is zero (still)', () => {
    const { positions, uvs } = buffers()
    pushTrailSample(0, 1, 0.1, 2, 1, 0, 1000)
    pushTrailSample(0, 1, 0.1, 2.5, 1, 0, 1016)
    expect(writeTrailStrip(0, 1032, 0, 0.07, positions, uvs, 0)).toBe(0)
    expect(writeTrailStrip(0, 1032, 100, 0.07, positions, uvs, 0)).toBe(2)
  })

  it('keeps both ribbon edges on the bank, including collapsed tail vertices', () => {
    const { positions, uvs } = buffers()
    pushTrailSample(0, 0, 1, 0, 0.8, 0, 1000, 0.6)
    pushTrailSample(0, 0, 2, 1, 0.8, 0, 1016, -0.6)
    expect(writeTrailStrip(0, 1016, 100, 0.1, positions, uvs, 0)).toBe(2)
    expect(positions[1]).toBeCloseTo(1.94)
    expect(positions[4]).toBeCloseTo(2.06)
    expect(positions[7]).toBeCloseTo(1.06)
    expect(positions[10]).toBeCloseTo(0.94)
    expect(positions[13]).toBeCloseTo(1.06)
    expect(positions[16]).toBeCloseTo(0.94)
  })

  it('writes newest first with v = 0 at the bright head, fading to the tail', () => {
    const { positions, uvs } = buffers()
    pushTrailSample(1, 0, 0, 0, 1, 0, 1000)
    pushTrailSample(1, 0, 0, -1, 1, 0, 1050)
    pushTrailSample(1, 0, 0, -2, 1, 0, 1100)
    const active = writeTrailStrip(1, 1100, 200, 0.1, positions, uvs, 0)
    expect(active).toBe(3)
    // Head is the newest sample (z = -2), then older points behind it.
    expect(positions[2]).toBe(-2)
    expect(positions[8]).toBe(-1)
    expect(positions[14]).toBe(0)
    // v runs 0 -> 0.5 across the three points (u0,v0,u1,v1 per vertex pair).
    expect(uvs[1]).toBe(0)
    expect(uvs[3]).toBe(0)
    expect(uvs[5]).toBeCloseTo(0.25)
    expect(uvs[7]).toBeCloseTo(0.25)
    expect(uvs[9]).toBeCloseTo(0.5)
    expect(uvs[11]).toBeCloseTo(0.5)
    expect(positions[0]).toBeCloseTo(0.1)
    expect(positions[3]).toBeCloseTo(-0.1)
  })

  it('ends the strip at samples older than the state life and collapses the rest', () => {
    const { positions, uvs } = buffers()
    pushTrailSample(2, 0, 0, 0, 1, 0, 1000)
    pushTrailSample(2, 0, 0, -1, 1, 0, 1300)
    const active = writeTrailStrip(2, 1300, 100, 0.08, positions, uvs, 0)
    expect(active).toBe(1)
    // Every remaining vertex sits on the last live point so no stray triangle spans the gap.
    for (let k = 1; k < TRAIL_SAMPLES; k++) {
      expect(positions[k * 6 + 2]).toBe(-1)
    }
  })

  it('keeps strips independent and wraps around the ring', () => {
    const a = buffers()
    const b = buffers()
    pushTrailSample(3, 0, 0, 0, 1, 0, 0)
    pushTrailSample(4, 5, 0, 5, 1, 0, 0)
    for (let i = 1; i < TRAIL_SAMPLES + 6; i++) pushTrailSample(3, 0, 0, -i * 0.1, 1, 0, i * 10)
    expect(writeTrailStrip(3, TRAIL_SAMPLES * 10 + 50, 10_000, 0.07, a.positions, a.uvs, 0)).toBe(TRAIL_SAMPLES)
    expect(writeTrailStrip(4, 10, 1000, 0.07, b.positions, b.uvs, 0)).toBe(1)
    expect(b.positions[2]).toBe(5)
    resetTrailStrip(4)
    expect(writeTrailStrip(4, 10, 1000, 0.07, b.positions, b.uvs, 0)).toBe(0)
  })

  it('forgets history on reset (restart / teleport)', () => {
    const { positions, uvs } = buffers()
    pushTrailSample(5, 0, 0, 0, 1, 0, 1000)
    resetTrailSamples()
    expect(writeTrailStrip(5, 1001, 500, 0.07, positions, uvs, 0)).toBe(0)
  })
})
