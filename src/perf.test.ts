import { describe, expect, it } from 'vitest'
import { makeGovernor, shaderFx, sharpSteps } from './perf'

describe('shaderFx', () => {
  it('enables everything at level 0', () => {
    expect(shaderFx(0)).toEqual({ bloom: true, reflections: true, shadows: true, waving: true })
  })

  it('drops bloom, god rays and reflections at level 1', () => {
    expect(shaderFx(1)).toEqual({ bloom: false, reflections: false, shadows: true, waving: true })
  })

  it('drops shadows and waving at level 2', () => {
    expect(shaderFx(2)).toEqual({ bloom: false, reflections: false, shadows: false, waving: false })
  })

  it('keeps everything off at level 3', () => {
    expect(shaderFx(3)).toEqual({ bloom: false, reflections: false, shadows: false, waving: false })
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

describe('sharpness', () => {
  it('follows the screen up to two pixels per CSS pixel', () => {
    expect(sharpSteps(1)).toEqual([1])
    expect(sharpSteps(Number.NaN)).toEqual([1])
    expect(sharpSteps(1.25)).toEqual([1, 1.25])
    expect(sharpSteps(2)).toEqual([1, 1.4, 2])
    expect(sharpSteps(3)).toEqual([1, 1.4, 2])
  })

  it('is given up before any effect, and a little earlier', () => {
    const heard: string[] = []
    const governor = makeGovernor((level) => heard.push(`level ${level}`), 2, (left) => heard.push(`sharp ${left}`))
    for (let i = 0; i < 2000; i++) governor.frame(26)
    expect(heard).toEqual(['sharp 1', 'sharp 0'])
    for (let i = 0; i < 2000; i++) governor.frame(60)
    expect(heard).toEqual(['sharp 1', 'sharp 0', 'level 1', 'level 2', 'level 3'])
  })

  it('stays when the device keeps up', () => {
    const heard: number[] = []
    const governor = makeGovernor((level) => heard.push(level), 2, (left) => heard.push(left))
    for (let i = 0; i < 2000; i++) governor.frame(16.7)
    expect(heard).toEqual([])
  })

  it('does not downgrade on a steady 30 FPS browser cap', () => {
    const heard: string[] = []
    const governor = makeGovernor(
      (level) => heard.push(`level ${level}`),
      2,
      (left) => heard.push(`sharp ${left}`),
      (reason, value) => heard.push(`${reason}:${value}`),
    )
    for (let i = 0; i < 2000; i++) governor.frame(1000 / 30)
    expect(heard).toEqual([])
    for (let i = 0; i < 2000; i++) governor.frame(32.8 + (i % 3) * 0.5)
    expect(heard).toEqual([])
    expect(governor.level).toBe(0)
  })

  it('still downgrades on irregular ~33.5 ms frames or genuinely slow frames', () => {
    const heard: string[] = []
    const governor = makeGovernor(
      (level) => heard.push(`level ${level}`),
      1,
      (left) => heard.push(`sharp ${left}`),
      (reason, value) => heard.push(`${reason}:${value}`),
    )
    for (let i = 0; i < 600; i++) governor.frame(i % 2 === 0 ? 25 : 42)
    expect(heard).toContain('sharp 0')
    expect(heard).toContain('sharp:0')
    expect(heard).toContain('level 1')
    expect(heard).toContain('quality:1')
  })
})
