import { describe, expect, it } from 'vitest'
import { expectCleanRobot, reportSummary } from '../../../robot'
import { makeRallyMatch, rallyCue, receiveX, type IncomingRally } from '../gameplay/rally'
import { reachBudget, runGuideRobot, runMatchRobot, stateIsFinite, type StrokeKind } from './robotMatch'

// The rally robot plays seeded singles rallies through the real rules and
// reports anything a player could not have played. Run it on its own with
// `npx vitest run src/robotMatch.test.ts --reporter=verbose` to see the sweep
// summary it prints.

describe('rally robot — seeded rallies', () => {
  it('plays hundreds of rallies without a stuck, unreachable or unfair feed', () => {
    const { report, traces } = runMatchRobot()
    console.log(reportSummary(report))

    // Coverage first: a clean report from a narrow sweep proves nothing.
    const replies = new Set<string>()
    const lanes = new Set<number>()
    const depths = new Set<number>()
    const cues = new Set<string>()
    for (const trace of traces) {
      trace.replies.forEach((reply) => replies.add(reply))
      trace.lanes.forEach((lane) => lanes.add(lane))
      trace.depths.forEach((depth) => depths.add(depth))
      trace.cues.forEach((cue) => cues.add(cue))
    }
    expect(report.trials).toBeGreaterThan(400)
    expect([...replies].sort()).toEqual(['cross', 'drive', 'lift', 'short'])
    expect([...lanes].sort()).toEqual([-1, 0, 1])
    expect(depths.size).toBe(3)
    expect([...cues].sort()).toEqual(['closed', 'open', 'precise'])

    // Every fallible player must lose all three lives and end the run in
    // bounded simulated time; the clean players stay in the endless rally by
    // design and are stopped by the loop guard instead.
    const finished = traces.filter((trace) => trace.finished)
    const capped = traces.filter((trace) => trace.capped)
    expect(finished.length).toBeGreaterThan(70)
    expect(finished.length + capped.length).toBe(traces.length)
    const reach = Math.min(...traces.map((trace) => trace.minReachMargin))
    const gate = Math.min(...traces.map((trace) => trace.minGateMargin))
    console.log('tightest reach margin (m)', reach.toFixed(2), 'tightest gate margin (ms)', gate.toFixed(0))
    expect(reach).toBeGreaterThan(0)
    expect(gate).toBeGreaterThan(0)
    const slowest = Math.max(...traces.map((trace) => trace.elapsed))
    expect(slowest).toBeLessThan(20 * 60 * 1000)

    expectCleanRobot(report)
  })
})

describe('rally robot — timing ring and guide callbacks', () => {
  it('opens and closes the ring for every stroke type the game offers', () => {
    const { report, traces } = runGuideRobot()
    console.log(reportSummary(report))

    const kinds = new Set<StrokeKind>()
    const cues = new Set<string>()
    for (const trace of traces) {
      trace.kinds.forEach((kind) => kinds.add(kind))
      trace.cues.forEach((cue) => cues.add(cue))
    }
    // Every rival reply, the serve, every player shot outcome and every miss
    // path the drop can report must have been exercised.
    console.log('kinds', [...kinds].sort().join(','))
    for (const kind of ['serve', 'lift', 'cross', 'short', 'drive', 'breather',
      'perfect', 'good', 'clutch', 'openCorner', 'fireSmash', 'deep', 'stretched',
      'miss-early', 'miss-late', 'miss-position', 'miss-untouched'] as const) {
      expect(kinds, `stroke type ${kind} never happened`).toContain(kind)
    }
    expect([...cues].sort()).toEqual(['closed', 'open', 'precise'])
    expect(report.trials).toBeGreaterThanOrEqual(6)

    expectCleanRobot(report)
  })
})

// A robot that reports nothing is only worth trusting if its checks can fail.
describe('rally robot — negative control', () => {
  const broken = (patch: (state: IncomingRally) => IncomingRally) => {
    const match = makeRallyMatch('kiki', { instant: true })
    const state = match.state
    if (state.phase !== 'incoming') throw new Error('Expected the opening feed')
    return patch(state)
  }

  it('flags a feed whose contact comes too soon to run to', () => {
    // Keep the real geometry, squeeze the flight: same state the rules produce,
    // only the rival hitting it back impossibly fast.
    const squeezed = broken((state) => ({
      ...state, receive: (state.receive === 0 ? 1 : -state.receive) as -1 | 1,
      feed: { ...state.feed, contact: state.feed.start + 150 },
    }))
    const budget = reachBudget(squeezed, receiveX(squeezed.receive === 1 ? -1 : 1))
    expect(budget.needed).toBeGreaterThan(budget.available)
    expect(budget.slack).toBeLessThan(0)
  })

  it('flags a ring that is still lit outside the window and a frozen feed', () => {
    const state = broken((s) => s)
    expect(rallyCue(state, state.feed.start, receiveX(state.receive))).toBe('closed')
    expect(rallyCue(state, state.feed.contact + 400, receiveX(state.receive))).toBe('closed')
    expect(stateIsFinite(state)).toBe(true)
    expect(stateIsFinite({ ...state, feed: { ...state.feed, contact: Number.NaN } })).toBe(false)
    expect(stateIsFinite({ ...state, readyAt: Number.NaN })).toBe(false)
  })
})
