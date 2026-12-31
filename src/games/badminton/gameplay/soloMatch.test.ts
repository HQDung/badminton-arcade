import { describe, expect, it } from 'vitest'
import { dropDuration } from './game'
import { makeSoloMatch, soloRivalX } from './soloMatch'
import { receiveX, releaseAt, returnLaunchAt } from './rally'
import { makeCourtClock } from '../app/courtClock'

function concede(match: ReturnType<typeof makeSoloMatch>) {
  const state = match.state
  const at = state.rallyOrigin + releaseAt(state.rally.feed) + dropDuration + 1
  return match.advance(at)
}

function winPoint(match: ReturnType<typeof makeSoloMatch>) {
  for (let n = 0; n < 50; n++) {
    const state = match.state
    if (state.phase !== 'rally') return state
    if (state.rally.phase !== 'incoming') throw new Error(`Unexpected ${state.rally.phase}`)
    const at = state.rallyOrigin + state.rally.feed.contact
    const hit = match.swing(at, n % 2 ? 'right' : 'left', receiveX(state.rally.receive))
    if (hit.rally.phase !== 'return') throw new Error('Expected a return')
    const resolved = match.advance(hit.rallyOrigin + hit.rally.until + 240)
    if (resolved.phase !== 'rally') return resolved
  }
  throw new Error('No winner within 50 strokes')
}

function next(match: ReturnType<typeof makeSoloMatch>) {
  const state = match.state
  if (!state.result) throw new Error('Expected point')
  return match.nextRally(state.result.at + 1000)
}

describe('solo point match', () => {
  it('awards exactly one point per missed rally and ends 5–4 without deuce; rematch resets everything', () => {
    const m = makeSoloMatch(31)
    for (let i = 0; i < 4; i++) {
      const playerPoint = winPoint(m)
      expect(playerPoint.result?.scorer).toBe('player')
      const before = playerPoint.score
      expect(m.advance(playerPoint.result!.at + 1).score).toEqual(before)
      next(m)
      const rivalPoint = concede(m)
      expect(rivalPoint.result?.scorer).toBe('opponent')
      expect(rivalPoint.score).toEqual({ player: i + 1, opponent: i + 1 })
      next(m)
    }
    const final = winPoint(m)
    expect(final.phase).toBe('finished')
    expect(final.winner).toBe('player')
    expect(final.score).toEqual({ player: 5, opponent: 4 })
    expect(m.nextRally(final.result!.at + 1).phase).toBe('finished')
    expect(m.swing(final.result!.at + 2, 'left', 0).score).toEqual(final.score)
    const replay = m.rematch(final.result!.at + 3)
    expect(replay.phase).toBe('rally')
    expect(replay.score).toEqual({ player: 0, opponent: 0 })
    expect(replay.rally.stroke).toBe(1)
    expect(replay.result).toBeUndefined()
  })

  it('awards opponent a single point on a missed ball and ends 0–5', () => {
    const m = makeSoloMatch(3)
    for (let i = 1; i <= 5; i++) {
      const point = concede(m)
      expect(point.score).toEqual({ player: 0, opponent: i })
      expect(point.result!.position.y).toBeCloseTo(0.075)
      expect(m.advance(point.result!.at + 5).score).toEqual(point.score)
      if (i < 5) {
        const newRally = next(m)
        expect(newRally.rally.stroke).toBe(1)
      } else expect(point.winner).toBe('opponent')
    }
  })

  it('also ends immediately when the opponent wins at 4–4', () => {
    const m = makeSoloMatch(17)
    for (let i = 0; i < 4; i++) {
      winPoint(m)
      next(m)
      concede(m)
      next(m)
    }
    const final = concede(m)
    expect(final.score).toEqual({ player: 4, opponent: 5 })
    expect(final.phase).toBe('finished')
    expect(final.winner).toBe('opponent')
  })

  it('uses existing timing and does not award a point for an early tap', () => {
    const m = makeSoloMatch(7)
    const initial = m.state
    const early = m.swing(initial.rally.feed.contact - 400, 'left', 0)
    expect(early.rally.phase).toBe('incoming')
    expect(early.score).toEqual({ player: 0, opponent: 0 })
    const hit = m.swing(initial.rally.feed.contact, 'left', 0)
    expect(hit.rally.phase).toBe('return')
    expect(hit.score).toEqual({ player: 0, opponent: 0 })
  })

  it('waits for the missed return to land before scoring, even across a large time step', () => {
    const m = makeSoloMatch(11)
    for (let n = 0; n < 30; n++) {
      const state = m.state
      const hit = m.swing(state.rallyOrigin + state.rally.feed.contact, n % 2 ? 'right' : 'left', receiveX(state.rally.receive))
      if (hit.rally.phase !== 'return') throw new Error('Expected return')
      const arrival = m.advance(hit.rallyOrigin + hit.rally.until)
      if (arrival.phase !== 'landing') continue
      expect(arrival.score).toEqual({ player: 0, opponent: 0 })
      expect(arrival.landing!.at).toBe(arrival.landing!.startsAt + 240)
      expect(m.advance(arrival.landing!.at - 1).phase).toBe('landing')
      const point = m.advance(arrival.landing!.at + 10000)
      expect(point.result).toEqual({ scorer: 'player', at: arrival.landing!.at, position: arrival.landing!.position })
      expect(point.score).toEqual({ player: 1, opponent: 0 })
      return
    }
    throw new Error('Expected a missed return')
  })

  it('uses a finite rival reaction, reach, travel speed and recovery', () => {
    const m = makeSoloMatch(99)
    const opening = m.state
    const hit = m.swing(opening.rally.feed.contact, 'left', 0)
    expect(hit.rivalMove).toBeDefined()
    const move = hit.rivalMove!
    expect(soloRivalX(move, move.startsAt - 1)).toBe(move.fromX)
    expect(Math.abs(soloRivalX(move, move.startsAt + 100) - move.fromX)).toBeCloseTo(move.speed * 100)
    if (hit.rally.phase !== 'return') throw new Error('Expected return')
    const saved = m.advance(hit.rally.until)
    expect(saved.phase).toBe('rally')
    expect(saved.rally.phase).toBe('incoming')
    const savedX = m.rivalPosition(hit.rally.until)
    expect(m.rivalPosition(hit.rally.until + 299)).toBe(savedX)
    expect(m.rivalPosition(hit.rally.until + 600)).toBeGreaterThan(savedX)
    const second = m.swing(saved.rally.feed.contact, 'right', receiveX(saved.rally.receive))
    expect(second.rivalMove!.fromX).toBeGreaterThan(move.targetX)
    expect(second.rivalMove!.fromX).toBeLessThanOrEqual(0)
  })

  it('is reproducible for the same seed and timed inputs', () => {
    function play() {
      const m = makeSoloMatch(812)
      const snapshots = []
      for (let i = 0; i < 3; i++) {
        snapshots.push(winPoint(m))
        if (m.state.phase === 'point') snapshots.push(next(m))
      }
      return snapshots
    }
    expect(play()).toEqual(play())
  })

  it('keeps match timing stable across pause and rejects input from the pause', () => {
    const clock = makeCourtClock()
    const m = makeSoloMatch(4)
    const contact = m.state.rally.feed.contact
    clock.setHidden(true, contact - 100)
    expect(clock.accepts(contact)).toBe(false)
    m.advance(clock.at(contact + 5000))
    expect(m.state.rally.phase).toBe('incoming')
    clock.setHidden(false, contact + 5000)
    expect(clock.accepts(contact)).toBe(false)
    const resumedContact = clock.at(contact + 5100)
    expect(resumedContact).toBe(contact)
    expect(m.swing(resumedContact, 'left', 0).rally.phase).toBe('return')
  })

  it('makes repeated cross-court shots more effective than repeating one corner across 36 seeds', () => {
    function firstPoint(seed: number, alternating: boolean) {
      const m = makeSoloMatch(seed)
      for (let n = 0; n < 30; n++) {
        const state = m.state
        if (state.rally.phase !== 'incoming') throw new Error('Expected incoming')
        const hit = m.swing(state.rallyOrigin + state.rally.feed.contact, alternating && n % 2 ? 'right' : 'left', receiveX(state.rally.receive))
        if (hit.rally.phase !== 'return') throw new Error('Expected return')
        const resolved = m.advance(hit.rallyOrigin + hit.rally.until + 240)
        if (resolved.phase !== 'rally') return n + 1
      }
      return 31
    }
    const cross = Array.from({ length: 36 }, (_, seed) => firstPoint(seed, true))
    const same = Array.from({ length: 36 }, (_, seed) => firstPoint(seed, false))
    expect(cross.reduce((a, b) => a + b, 0)).toBeLessThan(same.reduce((a, b) => a + b, 0))
    expect(cross.every((count) => count < 31)).toBe(true)
  })
})

it('measures corner strategies with bounded player movement for both rivals and timings', () => {
  function simulate(seed: number, opponent: 'kiki' | 'bruno', offset: number, strategy: 'alternating' | 'same' | 'break') {
    const m = makeSoloMatch(seed, opponent)
    let x = 0
    let lastShot = -Infinity
    for (let n = 0; n < 30; n++) {
      const state = m.state
      if (state.rally.phase !== 'incoming') throw new Error('Expected incoming')
      const feedStart = state.rallyOrigin + state.rally.feed.start
      const contact = state.rallyOrigin + state.rally.feed.contact + offset
      const splitTime = Math.max(0, feedStart - lastShot - 165)
      x += Math.sign(-x) * Math.min(Math.abs(x), splitTime * 0.0066)
      const dest = receiveX(state.rally.receive)
      const moveTime = Math.max(0, contact - feedStart - 220)
      x += Math.sign(dest - x) * Math.min(Math.abs(dest - x), moveTime * 0.0066)
      const hit = m.swing(contact, (strategy === 'alternating' && n % 2) || (strategy === 'break' && n % 4 === 1) ? 'right' : 'left', x)
      if (hit.rally.phase !== 'return') {
        const miss = m.advance(state.rallyOrigin + releaseAt(state.rally.feed) + dropDuration + 1, x)
        return { scorer: miss.result?.scorer ?? 'unresolved', strokes: n + 1 }
      }
      lastShot = hit.rallyOrigin + returnLaunchAt(hit.rally)
      const outcome = m.advance(hit.rallyOrigin + hit.rally.until + 240, x)
      if (outcome.phase !== 'rally') return { scorer: outcome.result?.scorer ?? 'unresolved', strokes: n + 1 }
    }
    return { scorer: 'unfinished', strokes: 30 }
  }
  for (const opponent of ['kiki', 'bruno'] as const) for (const offset of [0, 65, 100]) {
    const outcomes = (strategy: 'alternating' | 'same' | 'break') =>
      Array.from({ length: 36 }, (_, seed) => simulate(seed, opponent, offset, strategy))
    const alternating = outcomes('alternating')
    const same = outcomes('same')
    const broken = outcomes('break')
    expect(alternating.some(x => x.scorer === 'player')).toBe(true)
    expect(broken.some(x => x.scorer === 'player')).toBe(true)
    expect(same.every(x => x.scorer !== 'opponent')).toBe(true)
    expect(alternating.every(x => x.scorer !== 'opponent')).toBe(true)
  }
})

it('moves continuously during anticipation and clears learned patterns on rematch', () => {
  const m = makeSoloMatch(14)
  for (const side of ['left', 'right', 'left'] as const) {
    const s = m.state
    if (s.rally.phase !== 'incoming') throw new Error('Expected incoming')
    const at = s.rallyOrigin + s.rally.feed.contact
    const before = m.rivalPosition(at)
    const hit = m.swing(at, side, receiveX(s.rally.receive))
    expect(hit.rivalMove!.fromX).toBeCloseTo(before)
    if (hit.rally.phase !== 'return') throw new Error('Expected return')
    const after = m.advance(hit.rallyOrigin + hit.rally.until + 240)
    if (after.phase !== 'rally') break
    const t = hit.rallyOrigin + hit.rally.until
    expect(Math.abs(m.rivalPosition(t + 1000) - m.rivalPosition(t))).toBeLessThanOrEqual(4.2)
  }
  while (m.state.phase !== 'finished') {
    if (m.state.phase === 'point') next(m)
    else concede(m)
  }
  const reset = m.rematch(m.state.result!.at + 1000)
  expect(reset.score).toEqual({ player: 0, opponent: 0 })
  const hit = m.swing(reset.rallyOrigin + reset.rally.feed.contact, 'left', 0)
  if (hit.rally.phase !== 'return') throw new Error('Expected return')
  m.advance(hit.rallyOrigin + hit.rally.until)
  const end = hit.rallyOrigin + hit.rally.until
  expect(Math.abs(m.rivalPosition(end + 1000))).toBeLessThan(Math.abs(m.rivalPosition(end)))
})

it('learns repeated directions across rallies and clears that learning on rematch', () => {
  const m = makeSoloMatch(14, 'bruno')
  function shot() {
    const state = m.state
    if (state.rally.phase !== 'incoming') throw new Error('Expected incoming')
    const at = state.rallyOrigin + state.rally.feed.contact
    const before = m.rivalPosition(at)
    const hit = m.swing(at, 'right', receiveX(state.rally.receive))
    expect(hit.rivalMove!.fromX).toBeCloseTo(before)
    if (hit.rally.phase !== 'return') throw new Error('Expected return')
    const end = hit.rallyOrigin + hit.rally.until
    expect(m.advance(end).phase).toBe('rally')
    const from = m.rivalPosition(end)
    const after = m.rivalPosition(end + 200)
    expect(Math.abs(after - from)).toBeLessThanOrEqual(0.0042 * 200 + 1e-9)
    return Math.abs(after - from)
  }
  expect(shot()).toBe(0)
  for (let i = 0; i < 4; i++) shot()
  expect(shot()).toBeGreaterThan(0)
  concede(m)
  next(m)
  expect(shot()).toBe(0)
  expect(shot()).toBeGreaterThan(0)
  while (m.state.phase !== 'finished') {
    if (m.state.phase === 'point') next(m)
    else concede(m)
  }
  m.rematch(m.state.result!.at + 1000)
  expect(shot()).toBe(0)
})

it('learns repeated patterns across points while reading position remains effective', () => {
  function measure(strategy: 'alternate' | 'read' | 'break', offset = 0) {
    let firstQuick = 0
    let fifthQuick = 0
    for (let seed = 0; seed < 36; seed++) {
      const m = makeSoloMatch(seed, 'bruno')
      for (let point = 0; point < 5; point++) {
        let x = 0
        let lastShot = -Infinity
        let count = 0
        while (m.state.phase === 'rally' && count < 80) {
          const s = m.state
          if (s.rally.phase !== 'incoming') throw new Error('Expected incoming')
          const start = s.rallyOrigin + s.rally.feed.start
          const at = s.rallyOrigin + s.rally.feed.contact + offset
          x += Math.sign(-x) * Math.min(Math.abs(x), Math.max(0, start - lastShot - 165) * 0.0066)
          const destination = receiveX(s.rally.receive)
          x += Math.sign(destination - x) * Math.min(Math.abs(destination - x), Math.max(0, at - start - 220) * 0.0066)
          const right = strategy === 'read' ? m.rivalPosition(at - 140) < 0 : strategy === 'break' ? count % 4 === 1 : count % 2 === 1
          const hit = m.swing(at, right ? 'right' : 'left', x)
          if (hit.rally.phase !== 'return') throw new Error('Expected return')
          lastShot = hit.rallyOrigin + returnLaunchAt(hit.rally)
          m.advance(hit.rallyOrigin + hit.rally.until + 240, x)
          count++
        }
        expect(m.state.result?.scorer).toBe('player')
        if (point === 0 && count <= 8) firstQuick++
        if (point === 4 && count <= 8) fifthQuick++
        if (point < 4) next(m)
      }
    }
    return { firstQuick, fifthQuick }
  }
  const repeated = measure('alternate')
  const adaptive = measure('read')
  const broken = measure('break')
  expect(broken.fifthQuick).toBeLessThan(broken.firstQuick)
  expect(broken.fifthQuick).toBeLessThan(adaptive.fifthQuick)
  expect(repeated.fifthQuick).toBeLessThan(repeated.firstQuick)
  expect(repeated.fifthQuick).toBeLessThan(adaptive.fifthQuick)
  const learnedGood = measure('break', 65)
  const readGood = measure('read', 65)
  expect(learnedGood.fifthQuick).toBeLessThan(learnedGood.firstQuick)
  expect(learnedGood.fifthQuick).toBeLessThan(readGood.fifthQuick)
})


it('does not learn transitions across rally boundaries', () => {
  const m = makeSoloMatch(9, 'bruno')
  function saved(side: 'left' | 'right') {
    const s = m.state
    if (s.rally.phase !== 'incoming') throw new Error('Expected incoming')
    const hit = m.swing(s.rallyOrigin + s.rally.feed.contact, side, receiveX(s.rally.receive))
    if (hit.rally.phase !== 'return') throw new Error('Expected return')
    const end = hit.rallyOrigin + hit.rally.until
    expect(m.advance(end).phase).toBe('rally')
    return Math.abs(m.rivalPosition(end + 200) - m.rivalPosition(end))
  }
  for (let point = 0; point < 4; point++) {
    saved('left')
    saved('right')
    concede(m)
    next(m)
  }
  saved('left')
  expect(saved('right')).toBe(0)
})

it('does not learn from early taps that miss the incoming shuttle', () => {
  const m = makeSoloMatch(15, 'bruno')
  const s = m.state
  for (let i = 0; i < 8; i++) m.swing(s.rallyOrigin + s.rally.feed.contact - 400 + i, i % 2 ? 'right' : 'left', 0)
  const hit = m.swing(s.rallyOrigin + s.rally.feed.contact, 'left', 0)
  if (hit.rally.phase !== 'return') throw new Error('Expected return')
  const end = hit.rallyOrigin + hit.rally.until
  expect(m.advance(end).phase).toBe('rally')
  expect(m.rivalPosition(end + 200)).toBe(m.rivalPosition(end))
})

it('awards an opponent point after an out-of-position miss and starts a clean rally', () => {
  const m = makeSoloMatch(23, 'bruno')
  const initial = m.state
  const miss = m.swing(initial.rallyOrigin + initial.rally.feed.contact, 'left', 100)
  expect(miss.rally.phase).toBe('incoming')
  expect(m.lastSwing?.miss).toBe('position')
  const point = m.advance(initial.rallyOrigin + releaseAt(initial.rally.feed) + dropDuration + 1, 100)
  expect(point.result?.scorer).toBe('opponent')
  next(m)
  const fresh = m.state
  const hit = m.swing(fresh.rallyOrigin + fresh.rally.feed.contact, 'right', receiveX(fresh.rally.receive))
  if (hit.rally.phase !== 'return') throw new Error('Expected return')
  const end = hit.rallyOrigin + hit.rally.until
  expect(m.advance(end).phase).toBe('rally')
  expect(m.rivalPosition(end + 200)).toBe(m.rivalPosition(end))
})
