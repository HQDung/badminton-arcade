import type { Point, Side } from './game'
import { makeRallyMatch, releaseAt, returnLaunchAt, type Opponent, type RallyState } from './rally'

export type SoloScore = { player: number; opponent: number }
export type SoloPoint = { scorer: 'player' | 'opponent'; at: number; position: Point }
export type SoloRivalMove = { fromX: number; targetX: number; startsAt: number; speed: number; reach: number }
export type SoloPendingLanding = { from: Point; position: Point; startsAt: number; at: number }
export type SoloMatchSnapshot = {
  phase: 'rally' | 'landing' | 'point' | 'finished'
  score: SoloScore
  winner?: 'player' | 'opponent'
  result?: SoloPoint
  /** Rally timestamps are relative to this origin; match timestamps are absolute. */
  rallyOrigin: number
  rally: RallyState
  rivalMove?: SoloRivalMove
  landing?: SoloPendingLanding
}

const targetScore = 5
const recoveryDelay = 300
const recoverySpeed = 0.0013
const rivalSpeed = 0.0042
const rivalReach = 0.85
const landingDuration = 240

function moveToward(from: number, target: number, distance: number) {
  return from + Math.sign(target - from) * Math.min(Math.abs(target - from), Math.max(0, distance))
}

function updateTendency(counts: number[], direction: number) {
  counts[direction] = Math.min(6, counts[direction] + 1)
  counts[1 - direction] = Math.max(0, counts[1 - direction] - 1)
}

/** Rival position during a return; timestamps are in the match clock. */
export function soloRivalX(move: SoloRivalMove, at: number) {
  return moveToward(move.fromX, move.targetX, (at - move.startsAt) * move.speed)
}

/** A separate point-scored match; the underlying rally's arcade score is not the match score. */
export function makeSoloMatch(seed: number, opponent: Opponent = 'kiki', startsAt = 0) {
  let randomState = seed >>> 0
  const random = () => {
    randomState = (Math.imul(1664525, randomState) + 1013904223) >>> 0
    return randomState / 4294967296
  }
  // Keep anticipation randomness separate from the return-reaction sequence.
  let guessState = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) >>> 0
  const guess = () => {
    guessState = (Math.imul(1664525, guessState) + 1013904223) >>> 0
    return guessState / 4294967296
  }
  let rallyOrigin = startsAt
  let rally = makeRallyMatch(opponent, { instant: true })
  let phase: SoloMatchSnapshot['phase'] = 'rally'
  let score: SoloScore = { player: 0, opponent: 0 }
  let winner: SoloMatchSnapshot['winner']
  let result: SoloPoint | undefined
  let landing: SoloPendingLanding | undefined
  let move: SoloRivalMove | undefined
  let lastAt = startsAt
  let rivalX = 0
  let recoveryStartsAt = startsAt
  let recoveryTarget = 0
  let pressured = false
  const recentSides: number[] = []
  const tendencies = Array.from({ length: 4 }, () => [0, 0])
  const longerTendencies = Array.from({ length: 8 }, () => [0, 0])
  let cached: SoloMatchSnapshot | undefined
  let cachedScore: SoloScore | undefined

  function snapshot(): SoloMatchSnapshot {
    if (cached && cachedScore === score && cached.phase === phase && cached.winner === winner &&
      cached.result === result && cached.rallyOrigin === rallyOrigin && cached.rally === rally.state &&
      cached.rivalMove === move && cached.landing === landing) return cached
    cachedScore = score
    cached = { phase, score: { ...score }, winner, result, rallyOrigin, rally: rally.state, rivalMove: move, landing }
    return cached
  }

  function settle(point: SoloPoint) {
    if (phase === 'point' || phase === 'finished') return
    result = point
    score = { ...score, [point.scorer]: score[point.scorer] + 1 }
    if (score[point.scorer] >= targetScore) {
      winner = point.scorer
      phase = 'finished'
    } else phase = 'point'
    landing = undefined
  }

  function advance(at: number, playerX = 0): SoloMatchSnapshot {
    if (at < lastAt || !Number.isFinite(at)) return snapshot()
    lastAt = at
    if (phase === 'landing') {
      if (landing && at >= landing.at) settle({ scorer: 'player', at: landing.at, position: landing.position })
      return snapshot()
    }
    if (phase !== 'rally') return snapshot()
    const state = rally.state
    const localAt = at - rallyOrigin
    if (state.phase === 'return' && move) {
      const end = rallyOrigin + state.until
      if (at < end) return snapshot()
      rivalX = soloRivalX(move, end)
      const reached = Math.abs(rivalX - move.targetX) <= move.reach
      move = undefined
      if (!reached) {
        const position = { x: state.to.x, y: 0.075, z: state.to.z }
        landing = { from: { ...state.to }, position, startsAt: end, at: end + landingDuration }
        phase = 'landing'
        if (at >= landing.at) settle({ scorer: 'player', at: landing.at, position })
        return snapshot()
      }
      recoveryStartsAt = end + (pressured ? (opponent === 'bruno' ? 0 : 80) : recoveryDelay)
      rally.advance(state.until, playerX)
    }
    const current = rally.state
    // Stop at the first drop instead of letting the arcade engine serve another life.
    const limit = current.phase === 'incoming' && localAt > releaseAt(current.feed)
      ? releaseAt(current.feed) + 0.001 : localAt
    const next = current.phase === 'drop' ? current : rally.advance(limit, playerX)
    if (next.phase === 'drop' && localAt >= next.until) {
      settle({ scorer: 'opponent', at: rallyOrigin + next.until, position: { ...next.to } })
    }
    return snapshot()
  }

  function swing(at: number, side: Side, playerX: number, playerDepth = 0): SoloMatchSnapshot {
    if (at < lastAt || !Number.isFinite(at)) return snapshot()
    advance(at, playerX)
    if (phase !== 'rally') return snapshot()
    const before = rally.state
    const next = rally.swing(at - rallyOrigin, side, playerX, playerDepth)
    if (before.phase !== 'return' && next.phase === 'return') {
      rivalX = moveToward(rivalX, recoveryTarget, (at - recoveryStartsAt) * (pressured ? (opponent === 'bruno' ? 0.0023 : 0.002) : recoverySpeed))
      const direction = side === 'left' ? 0 : 1
      if (recentSides.length >= 2) {
        const pair = recentSides[recentSides.length - 2] * 2 + recentSides[recentSides.length - 1]
        updateTendency(tendencies[pair], direction)
        if (recentSides.length === 3) updateTendency(longerTendencies[recentSides[0] * 4 + pair], direction)
      }
      recentSides.push(direction)
      if (recentSides.length > 3) recentSides.shift()
      const length = recentSides.length
      const pair = length >= 2 ? recentSides[length - 2] * 2 + recentSides[length - 1] : -1
      const longer = length === 3 ? longerTendencies[recentSides[0] * 4 + pair] : undefined
      const counts = longer && Math.max(longer[0], longer[1]) >= 2 ? longer : pair >= 0 ? tendencies[pair] : undefined
      const preference = counts ? counts[1] - counts[0] : 0
      // Recovery from pressure is independent of whether the rival bets on a side.
      pressured = !!counts && Math.max(counts[0], counts[1]) >= 2
      recoveryTarget = pressured && preference !== 0 && guess() < (opponent === 'bruno' ? 0.8 : 0.65)
        ? Math.sign(preference) * 0.4 : 0
      move = {
        fromX: rivalX,
        targetX: next.to.x,
        startsAt: rallyOrigin + returnLaunchAt(next) + 150 + Math.round(random() * 100),
        speed: rivalSpeed,
        reach: rivalReach,
      }
    }
    return snapshot()
  }

  function nextRally(at: number): SoloMatchSnapshot {
    if (phase !== 'point' || at < lastAt || !Number.isFinite(at)) return snapshot()
    lastAt = rallyOrigin = at
    rally = makeRallyMatch(opponent, { instant: true })
    phase = 'rally'
    result = undefined
    landing = undefined
    move = undefined
    rivalX = 0
    recoveryStartsAt = at
    recoveryTarget = 0
    pressured = false
    recentSides.length = 0
    return snapshot()
  }

  function rematch(at: number): SoloMatchSnapshot {
    if (phase !== 'finished' || at < lastAt || !Number.isFinite(at)) return snapshot()
    score = { player: 0, opponent: 0 }
    recentSides.length = 0
    for (const counts of tendencies) counts.fill(0)
    for (const counts of longerTendencies) counts.fill(0)
    winner = undefined
    phase = 'point'
    return nextRally(at)
  }

  return {
    get state() { return snapshot() },
    get lastSwing() { return rally.lastSwing },
    clearNotice() { rally.clearNotice() },
    rivalPosition(at: number) {
      if (move) return soloRivalX(move, at)
      if (phase !== 'rally') return rivalX
      return moveToward(rivalX, recoveryTarget, (at - recoveryStartsAt) * (pressured ? (opponent === 'bruno' ? 0.0023 : 0.002) : recoverySpeed))
    },
    advance, swing, nextRally, rematch,
  }
}
