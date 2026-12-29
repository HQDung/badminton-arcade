import { describe, expect, it } from 'vitest'
import spec from './assets/goku/goku.json'
import {
  GOKU_BASE_IDLE, GOKU_CROUCH_END, GOKU_GOLD_IDLE, GOKU_IDLE_LOOP, GOKU_KAME_CHARGE_END, GOKU_KAME_DRAW_END,
  GOKU_KAME_FIRE_END, GOKU_KAME_HOLD_END, GOKU_KAME_TOTAL, GOKU_KAMEHAMEHA, GOKU_PEAK,
  GOKU_TOTAL, GOKU_TRANSFORM, POSE_COUNT, P_AURA, P_BEAM, P_BOOT_L, P_BOOT_R, P_GOLD, P_ORB,
  P_HAND_LY, P_HAND_RY, P_HAND_RZ, P_PELVIS_Y, P_PELVIS_Z, P_PHASE, P_SHIN_L, P_SHIN_R, P_THIGH_L, P_THIGH_R,
  gokuGoldAt, gokuPoseInto,
} from './gokuPose'
import {
  advanceGokuPlayback, createGokuPlayback, replayGoku, resetGoku, selectGokuForm,
  setGokuPlaying, setGokuReduced, transformGoku,
} from './gokuPlayback'

type JointSpec = { parent: string | null; pivot: [number, number, number] }
const joints = spec.joints as unknown as Record<string, JointSpec>
const a = new Float64Array(POSE_COUNT)
const b = new Float64Array(POSE_COUNT)

function rotate(y: number, z: number, x: number): [number, number] {
  const c = Math.cos(x), s = Math.sin(x)
  return [y * c - z * s, y * s + z * c]
}

function localOffset(from: string, to: string): [number, number, number] {
  return [
    joints[to].pivot[0] - joints[from].pivot[0],
    joints[to].pivot[1] - joints[from].pivot[1],
    joints[to].pivot[2] - joints[from].pivot[2],
  ]
}

function expectPoseClose(actual: ArrayLike<number>, expected: ArrayLike<number>) {
  expect(actual.length).toBe(expected.length)
  for (let i = 0; i < expected.length; i++) expect(actual[i], `pose[${i}]`).toBeCloseTo(expected[i], 6)
}

describe('deterministic Goku review poses', () => {
  const plantedCases: [number, number, boolean][] = [
    [GOKU_BASE_IDLE, 0.3, false],
    [GOKU_BASE_IDLE, 1.1, true],
    [GOKU_GOLD_IDLE, 0.9, false],
    [GOKU_TRANSFORM, 0.4, false],
    [GOKU_TRANSFORM, GOKU_CROUCH_END, false],
    [GOKU_TRANSFORM, 1.45, false],
    [GOKU_TRANSFORM, GOKU_PEAK, false],
    [GOKU_TRANSFORM, 1.9, false],
    [GOKU_TRANSFORM, GOKU_TOTAL, false],
    [GOKU_TRANSFORM, GOKU_TOTAL, true],
    [GOKU_TRANSFORM, 3.4, true],
  ]
  it.each(plantedCases)('keeps both boot pivots and soles planted at mode %d, t=%d, reduced=%s', (mode, time, reduced) => {
    gokuPoseInto(mode, time, reduced, a)
    for (const side of ['L', 'R'] as const) {
      const hip = joints[`Thigh${side}`].pivot
      const thighAngle = a[side === 'L' ? P_THIGH_L : P_THIGH_R]
      const shinAngle = a[side === 'L' ? P_SHIN_L : P_SHIN_R]
      const bootAngle = a[side === 'L' ? P_BOOT_L : P_BOOT_R]
      const thigh = localOffset(`Thigh${side}`, `Shin${side}`)
      const shin = localOffset(`Shin${side}`, `Boot${side}`)
      const leg1 = rotate(thigh[1], thigh[2], thighAngle)
      const worldShin = thighAngle + shinAngle
      const leg2 = rotate(shin[1], shin[2], worldShin)
      const bootPivot = joints[`Boot${side}`].pivot
      expect(hip[0] + thigh[0] + shin[0]).toBeCloseTo(bootPivot[0], 6)
      expect(hip[1] + a[P_PELVIS_Y] + leg1[0] + leg2[0]).toBeCloseTo(bootPivot[1], 5)
      expect(a[P_PELVIS_Z] + leg1[1] + leg2[1]).toBeCloseTo(bootPivot[2], 5)
      expect(worldShin + bootAngle).toBeCloseTo(0, 6)
    }
  })

  it('switches hair and eyes only at the 1.6 s peak and fades the aura by 2.2 s', () => {    gokuPoseInto(GOKU_TRANSFORM, 0, false, a)
    expect(a[P_PHASE]).toBe(1)
    expect(a[P_GOLD]).toBe(0)
    expect(a[P_AURA]).toBe(0)
    gokuPoseInto(GOKU_TRANSFORM, GOKU_CROUCH_END, false, a)
    expect(a[P_PHASE]).toBe(2)
    expect(a[P_GOLD]).toBe(0)
    expect(a[P_AURA]).toBeCloseTo(0, 6)
    gokuPoseInto(GOKU_TRANSFORM, 1.59, false, a)
    expect(a[P_GOLD]).toBe(0)
    expect(a[P_AURA]).toBeGreaterThan(0.9)
    gokuPoseInto(GOKU_TRANSFORM, GOKU_PEAK, false, a)
    expect(a[P_PHASE]).toBe(3)
    expect(a[P_GOLD]).toBe(1)
    expect(a[P_AURA]).toBeCloseTo(1, 6)
    expect(gokuGoldAt(GOKU_TRANSFORM, GOKU_PEAK)).toBe(1)
    expect(gokuGoldAt(GOKU_TRANSFORM, GOKU_PEAK - 0.001)).toBe(0)
    gokuPoseInto(GOKU_TRANSFORM, GOKU_TOTAL, false, a)
    expect(a[P_PHASE]).toBe(4)
    expect(a[P_GOLD]).toBe(1)
    expect(a[P_AURA]).toBeCloseTo(0, 6)
  })

  it('is deterministic and loops the golden idle after the transform', () => {
    gokuPoseInto(GOKU_TRANSFORM, 0.73, false, a)
    const first = Array.from(a)
    gokuPoseInto(GOKU_TRANSFORM, 0.73, false, b)
    expect(Array.from(b)).toEqual(first)
    gokuPoseInto(GOKU_TRANSFORM, GOKU_TOTAL, false, a)
    const start = Array.from(a)
    gokuPoseInto(GOKU_TRANSFORM, GOKU_TOTAL + GOKU_IDLE_LOOP, false, b)
    expectPoseClose(b, start)
    gokuPoseInto(GOKU_TRANSFORM, GOKU_TOTAL + 0.8, false, a)
    gokuPoseInto(GOKU_GOLD_IDLE, 0.8, false, b)
    expectPoseClose(a, b)
  })

  it('changes pose across crouch, rise, settle and gold idle but freezes idle with reduced motion', () => {
    const snapshots: number[][] = []
    for (const time of [0, 0.6, 1.2, 1.5, 1.7, 2.0, 2.3]) {
      gokuPoseInto(GOKU_TRANSFORM, time, false, a)
      snapshots.push(Array.from(a))
    }
    for (let i = 0; i < snapshots.length - 1; i++) expect(snapshots[i]).not.toEqual(snapshots[i + 1])
    gokuPoseInto(GOKU_BASE_IDLE, 0.5, false, a)
    gokuPoseInto(GOKU_BASE_IDLE, 1.7, false, b)
    expect(Array.from(a)).not.toEqual(Array.from(b))
    gokuPoseInto(GOKU_BASE_IDLE, 0.5, true, a)
    gokuPoseInto(GOKU_BASE_IDLE, 1.7, true, b)
    expect(Array.from(a)).toEqual(Array.from(b))
    gokuPoseInto(GOKU_GOLD_IDLE, 0.5, true, a)
    gokuPoseInto(GOKU_GOLD_IDLE, 1.7, true, b)
    expect(Array.from(a)).toEqual(Array.from(b))
  })
})

describe('Goku Kamehameha timeline', () => {
  it('enters each phase at its documented boundary', () => {
    gokuPoseInto(GOKU_KAMEHAMEHA, GOKU_KAME_DRAW_END - 0.001, false, a)
    expect(a[P_PHASE]).toBe(5)
    gokuPoseInto(GOKU_KAMEHAMEHA, GOKU_KAME_DRAW_END, false, a)
    expect(a[P_PHASE]).toBe(6)
    gokuPoseInto(GOKU_KAMEHAMEHA, GOKU_KAME_CHARGE_END, false, a)
    expect(a[P_PHASE]).toBe(7)
    gokuPoseInto(GOKU_KAMEHAMEHA, GOKU_KAME_FIRE_END, false, a)
    expect(a[P_PHASE]).toBe(8)
    gokuPoseInto(GOKU_KAMEHAMEHA, GOKU_KAME_HOLD_END, false, a)
    expect(a[P_PHASE]).toBe(9)
    gokuPoseInto(GOKU_KAMEHAMEHA, GOKU_KAME_TOTAL, false, a)
    expect(a[P_PHASE]).toBe(0)
  })

  it.each([0, 0.44, 0.45, 0.9, 1.24, 1.25, 1.4, 1.55, 1.8, 2.14, 2.15, 2.4, 2.6, 3.1])(
    'keeps both boot pivots and soles planted through the Kamehameha at t=%s', time => {
      gokuPoseInto(GOKU_KAMEHAMEHA, time, false, a)
      for (const side of ['L', 'R'] as const) {
        const hip = joints[`Thigh${side}`].pivot
        const thighAngle = a[side === 'L' ? P_THIGH_L : P_THIGH_R]
        const shinAngle = a[side === 'L' ? P_SHIN_L : P_SHIN_R]
        const bootAngle = a[side === 'L' ? P_BOOT_L : P_BOOT_R]
        const thigh = localOffset(`Thigh${side}`, `Shin${side}`)
        const shin = localOffset(`Shin${side}`, `Boot${side}`)
        const leg1 = rotate(thigh[1], thigh[2], thighAngle)
        const worldShin = thighAngle + shinAngle
        const leg2 = rotate(shin[1], shin[2], worldShin)
        const bootPivot = joints[`Boot${side}`].pivot
        expect(hip[0] + thigh[0] + shin[0]).toBeCloseTo(bootPivot[0], 6)
        expect(hip[1] + a[P_PELVIS_Y] + leg1[0] + leg2[0]).toBeCloseTo(bootPivot[1], 5)
        expect(a[P_PELVIS_Z] + leg1[1] + leg2[1]).toBeCloseTo(bootPivot[2], 5)
        expect(worldShin + bootAngle).toBeCloseTo(0, 6)
      }
    })

  it('keeps Base or Super Saiyan throughout and returns to the matching idle', () => {
    for (const gold of [0, 1] as const) {
      gokuPoseInto(GOKU_KAMEHAMEHA, 0.9, false, a, gold)
      expect(a[P_GOLD]).toBe(gold)
      gokuPoseInto(GOKU_KAMEHAMEHA, 1.7, false, a, gold)
      expect(a[P_GOLD]).toBe(gold)
      gokuPoseInto(GOKU_KAMEHAMEHA, GOKU_KAME_TOTAL, false, a, gold)
      gokuPoseInto(gold ? GOKU_GOLD_IDLE : GOKU_BASE_IDLE, 0, false, b)
      expectPoseClose(a, b)
      gokuPoseInto(GOKU_KAMEHAMEHA, GOKU_KAME_TOTAL + 0.4, false, a, gold)
      gokuPoseInto(gold ? GOKU_GOLD_IDLE : GOKU_BASE_IDLE, 0.4, false, b)
      expectPoseClose(a, b)
    }
  })

  it('shows the orb and beam only while charging, firing or holding', () => {
    gokuPoseInto(GOKU_KAMEHAMEHA, 0, false, a)
    expect(a[P_ORB]).toBe(0)
    expect(a[P_BEAM]).toBe(0)
    gokuPoseInto(GOKU_KAMEHAMEHA, GOKU_KAME_DRAW_END - 0.01, false, a)
    expect(a[P_ORB]).toBe(0)
    expect(a[P_BEAM]).toBe(0)
    gokuPoseInto(GOKU_KAMEHAMEHA, 0.9, false, a)
    expect(a[P_ORB]).toBeGreaterThan(0)
    expect(a[P_BEAM]).toBe(0)
    gokuPoseInto(GOKU_KAMEHAMEHA, 1.4, false, a)
    expect(a[P_BEAM]).toBeGreaterThan(0)
    gokuPoseInto(GOKU_KAMEHAMEHA, 1.8, false, a)
    expect(a[P_BEAM]).toBeCloseTo(1, 5)
    gokuPoseInto(GOKU_KAMEHAMEHA, GOKU_KAME_TOTAL, false, a)
    expect(a[P_ORB]).toBe(0)
    expect(a[P_BEAM]).toBe(0)
  })

  it('keeps the right hand above the left and both in front during charge and fire', () => {
    gokuPoseInto(GOKU_KAMEHAMEHA, 0.9, false, a)
    expect(a[P_HAND_RY] - a[P_HAND_LY]).toBeGreaterThan(0.08)
    gokuPoseInto(GOKU_KAMEHAMEHA, 1.8, false, a)
    expect(a[P_HAND_RY] - a[P_HAND_LY]).toBeGreaterThan(0.08)
    expect(a[P_HAND_RZ]).toBeGreaterThan(0.3)
  })

  it('removes tremble and pulsing with reduced motion while keeping the pose and steady beam', () => {
    gokuPoseInto(GOKU_KAMEHAMEHA, 1.7, true, a)
    gokuPoseInto(GOKU_KAMEHAMEHA, 2.0, true, b)
    expect(Array.from(a)).toEqual(Array.from(b))
    expect(a[P_BEAM]).toBe(1)
    gokuPoseInto(GOKU_KAMEHAMEHA, 1.7, false, a)
    gokuPoseInto(GOKU_KAMEHAMEHA, 2.0, false, b)
    expect(Array.from(a)).not.toEqual(Array.from(b))
    gokuPoseInto(GOKU_KAMEHAMEHA, 0.9, true, a)
    const charge = Array.from(a)
    gokuPoseInto(GOKU_KAMEHAMEHA, 1.8, true, b)
    expect(charge).not.toEqual(Array.from(b))
  })
})

describe('Goku playback controls', () => {
  it('supports play, pause, transform, replay and reset deterministically', () => {
    const playback = createGokuPlayback()
    expect(playback.mode).toBe(GOKU_BASE_IDLE)
    expect(playback.playing).toBe(true)
    advanceGokuPlayback(playback, 0.4)
    expect(playback.time).toBeCloseTo(0.4, 6)
    setGokuPlaying(playback, false)
    advanceGokuPlayback(playback, 2)
    expect(playback.time).toBeCloseTo(0.4, 6)
    setGokuReduced(playback, true)
    expect(playback.reduced).toBe(true)
    transformGoku(playback)
    expect(playback.mode).toBe(GOKU_TRANSFORM)
    expect(playback.time).toBe(0)
    expect(playback.playing).toBe(true)
    expect(gokuGoldAt(playback.mode, playback.time)).toBe(0)
    for (let i = 0; i < 159; i++) advanceGokuPlayback(playback, 0.01)
    expect(playback.mode).toBe(GOKU_TRANSFORM)
    expect(gokuGoldAt(playback.mode, playback.time)).toBe(0)
    advanceGokuPlayback(playback, 0.01)
    expect(gokuGoldAt(playback.mode, playback.time)).toBe(1)
    for (let i = 0; i < 70; i++) advanceGokuPlayback(playback, 0.01)
    expect(playback.mode).toBe(GOKU_GOLD_IDLE)
    expect(playback.time).toBeGreaterThan(0)
    expect(playback.time).toBeLessThan(GOKU_IDLE_LOOP)
    replayGoku(playback)
    expect(playback.mode).toBe(GOKU_TRANSFORM)
    expect(playback.time).toBe(0)
    expect(playback.playing).toBe(true)
    resetGoku(playback)
    expect(playback.mode).toBe(GOKU_BASE_IDLE)
    expect(playback.time).toBe(0)
    expect(playback.playing).toBe(true)
    selectGokuForm(playback, true)
    expect(playback.mode).toBe(GOKU_GOLD_IDLE)
    expect(gokuGoldAt(playback.mode, playback.time)).toBe(1)
    selectGokuForm(playback, false)
    expect(playback.mode).toBe(GOKU_BASE_IDLE)
    expect(gokuGoldAt(playback.mode, playback.time)).toBe(0)
  })
})
