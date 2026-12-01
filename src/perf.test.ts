import { describe, expect, it } from 'vitest'
import { makeGovernor } from './perf'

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
