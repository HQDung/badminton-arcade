/** @vitest-environment happy-dom */
import { expect, it } from 'vitest'
import { createRaceDiagnostics } from './raceDiagnostics'

it('reports actual draw intervals and simulation time cut, and can reset', () => {
  const diag = createRaceDiagnostics()
  diag.record('draw', 100, { durationMs: 4 })
  diag.record('draw', 150, { durationMs: 5 })
  diag.record('draw', 450, { durationMs: 6 })
  diag.record('step', 450, { rawElapsedMs: 300, simSpanMs: 250, cutMs: 50, processedMs: 250 })
  const result = diag.snapshot()
  expect(result.draws).toBe(3)
  expect(result.drawIntervalP95Ms).toBe(300)
  expect([result.rawElapsedMs, result.simSpanMs, result.cutMs]).toEqual([300, 250, 50])
  diag.reset()
  expect(diag.snapshot().samples).toEqual([])
})

it('keeps the largest gap even after the sample buffer fills and bounds JSON', () => {
  const diag = createRaceDiagnostics()
  diag.record('step', 100, { rawElapsedMs: 12307.3 })
  for (let i = 0; i < 13000; i++) diag.record('longtask', 200 + i * 51, { durationMs: 50.123456 })
  const result = diag.gaps()
  expect(result.gaps[0].durationMs).toBe(12307.3)
  expect(new TextEncoder().encode(JSON.stringify(result)).length).toBeLessThan(60 * 1024)
})

it('preserves focus, visibility, and pause context near gaps after sample buffer overflow', () => {
  const diag = createRaceDiagnostics()
  for (let i = 0; i < 12000; i++) diag.record('draw', i, { durationMs: 16 })
  diag.record('focus', 12001, { state: 'blur' })
  diag.record('timer-gap', 12005, { durationMs: 800 })
  const first = diag.gaps()
  expect(first.gaps[0]).toEqual({ kind: 'timer-gap', at: 12005, durationMs: 800 })
  expect(first.context).toContainEqual({ kind: 'focus', at: 12001, state: 'blur' })
  expect(diag.snapshot().dropped).toBe(2)

  // Add events before/after a later gap and overflow the context buffer multiple times.
  diag.record('pause', 50000, { paused: true })
  diag.record('visibility', 50100, { state: 'hidden' })
  diag.record('timer-gap', 50500, { durationMs: 1200 })
  diag.record('visibility', 50900, { state: 'visible' })
  diag.record('focus', 51100, { state: 'focus' })
  for (let i = 0; i < 600; i++) {
    diag.record('focus', 100000 + i * 2000, { state: i % 2 === 0 ? 'blur' : 'focus' })
  }
  const afterOverflow = diag.gaps()
  expect(afterOverflow.gaps.length).toBeLessThanOrEqual(40)
  expect(afterOverflow.context.length).toBeLessThanOrEqual(40)
  expect(afterOverflow.context).toContainEqual({ kind: 'pause', at: 50000, paused: true })
  expect(afterOverflow.context).toContainEqual({ kind: 'visibility', at: 50100, state: 'hidden' })
  expect(afterOverflow.context).toContainEqual({ kind: 'visibility', at: 50900, state: 'visible' })
  expect(afterOverflow.context).toContainEqual({ kind: 'focus', at: 51100, state: 'focus' })
  expect(new TextEncoder().encode(JSON.stringify(afterOverflow)).length).toBeLessThan(60 * 1024)

  diag.reset()
  expect(diag.snapshot().dropped).toBe(0)
  expect(diag.gaps()).toEqual({ gaps: [], context: [] })
})


it('keeps the newest samples and full-session totals after overflow', () => {
  const diag = createRaceDiagnostics()
  for (let i = 0; i < 13000; i++) {
    diag.record('draw', i * 20)
    diag.record('step', i * 20, { rawElapsedMs: 20, simSpanMs: 19, cutMs: 1 })
  }
  const result = diag.snapshot()
  expect(result.samples).toHaveLength(12000)
  expect(result.samples.at(-1)?.at).toBe(12999 * 20)
  expect([result.draws, result.steps, result.rawElapsedMs, result.simSpanMs, result.cutMs, result.drawIntervalP95Ms]).toEqual([13000, 13000, 260000, 247000, 13000, 20])
  diag.reset()
  expect(diag.snapshot()).toMatchObject({ draws: 0, steps: 0, drawIntervalP95Ms: null, rawElapsedMs: 0 })
})
