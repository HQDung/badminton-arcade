import { describe, expect, it } from 'vitest'
import { makeGovernor, shaderFx } from './perf'

describe('shaderFx', () => {
  it('enables everything at level 0', () => {
    expect(shaderFx(0)).toEqual({ bloom: true, godRays: true, reflections: true, shadows: true, waving: true })
  })

  it('drops bloom, god rays and reflections at level 1', () => {
    expect(shaderFx(1)).toEqual({ bloom: false, godRays: false, reflections: false, shadows: true, waving: true })
  })

  it('drops shadows and waving at level 2', () => {
    expect(shaderFx(2)).toEqual({ bloom: false, godRays: false, reflections: false, shadows: false, waving: false })
  })

  it('keeps everything off at level 3', () => {
    expect(shaderFx(3)).toEqual({ bloom: false, godRays: false, reflections: false, shadows: false, waving: false })
  })
})

describe('governor', () => {
  it('steps down once the EMA stays above 33 ms for 60 frames, then waits for a fresh window', () => {
    const levels: number[] = []
    const governor = makeGovernor((level) => levels.push(level))
    for (let i = 0; i < 100; i++) governor.frame(40)
    expect(levels).toEqual([])
    for (let i = 0; i < 25; i++) governor.frame(40)
    expect(levels).toEqual([1])
    for (let i = 0; i < 100; i++) governor.frame(40)
    expect(levels).toEqual([1])
    for (let i = 0; i < 20; i++) governor.frame(40)
    expect(levels).toEqual([1, 2])
  })

  it('stays put on a healthy device and ignores stalls', () => {
    const levels: number[] = []
    const governor = makeGovernor((level) => levels.push(level))
    for (let i = 0; i < 600; i++) governor.frame(i % 50 === 0 ? 900 : 16.7)
    expect(levels).toEqual([])
    expect(governor.level).toBe(0)
  })

  it('stops after the last level', () => {
    const levels: number[] = []
    const governor = makeGovernor((level) => levels.push(level))
    for (let i = 0; i < 2000; i++) governor.frame(60)
    expect(levels).toEqual([1, 2, 3])
  })
})
