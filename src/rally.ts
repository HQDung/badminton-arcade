import { dropDuration, isPerfect, judge, makeFeeds, perfectWindow, timingWindowFor } from './game'
import type { Feed, Point, Shot, Side } from './game'

export const winningScore = 4
export const rallyLiftAt = 3
export const brunoStrokeLimit = 4
export type ReceiveZone = -1 | 0 | 1
export type ReceiveNotice = 'short' | 'wide'
type MissAttempt = { at: number; side: Side; playerX: number; reason: 'position' | 'early' | 'late' }
export type MissReason = MissAttempt['reason'] | 'untouched'
export const receiveSpacing = 1.72
export const receiveX = (zone: ReceiveZone) => zone * receiveSpacing
export const isAtReceiver = (zone: ReceiveZone, x: number) => Math.abs(x - receiveX(zone)) <= 0.88
export const clampReceiver = (x: number) => Math.max(-receiveSpacing, Math.min(receiveSpacing, x))
export const cornerX = (side: Side) => side === 'left' ? -2.25 : 2.25
export const opponentZ = -5.45
export const oppositeSide = (side: Side): Side => side === 'left' ? 'right' : 'left'
export const opponentNames = { kiki: 'Kiki', bruno: 'Bruno' } as const
export type Opponent = keyof typeof opponentNames

export type LineEnd = 'near' | 'far'
export type RallyResult = {
  scorer: 'player' | 'opponent'
  at: number
  position: Point
  lineCall?: { end: LineEnd; inside: boolean }
  applause: boolean
  finishingShot?: RallyReturn
}

const baseline = 6.68
const singlesSideline = 2.58

export function lineCallAt(point: Point): RallyResult['lineCall'] {
  if (Math.abs(Math.abs(point.z) - baseline) > 0.46) return
  return { end: point.z > 0 ? 'near' : 'far',
    inside: Math.abs(point.z) <= baseline && Math.abs(point.x) <= singlesSideline }
}

type Score = { player: number; opponent: number }
type MatchState = {
  opponent: Opponent; score: Score; rally: number; stroke: number; cover: Side; opponentFrom: Point
  feed: Feed; feedNumber: number; receive: ReceiveZone; readyAt: number; launch: Point
}
type ReturnDepth = 'short' | 'deep' | 'covered' | 'winner'
export type RallyState = MatchState & (
  { phase: 'incoming'; notice?: ReceiveNotice; attempt?: MissAttempt; positionLesson?: 'move' | 'confirm' } |
  { phase: 'return'; shot: Shot; openCorner: boolean; depth: ReturnDepth; until: number; from: Point; to: Point } |
  { phase: 'drop'; shot: Shot; attempt?: MissAttempt; until: number; from: Point; to: Point } |
  { phase: 'winner'; until: number; struckAt: number; from: Point; to: Point } |
  { phase: 'point' | 'finished'; until: number; result: RallyResult }
)

export type IncomingRally = RallyState & { phase: 'incoming' }
export type RallyReturn = RallyState & { phase: 'return' }
export type RallyDrop = RallyState & { phase: 'drop' }
export type RallyReply = RallyReturn | RallyDrop
export type MissReplay = { incoming: IncomingRally; drop: RallyDrop }
export type HighlightReplay = { incoming: IncomingRally; winner: RallyReturn }
export type ShotReplay = MissReplay | HighlightReplay
export type MatchReview = { miss?: MissReplay; highlight?: HighlightReplay; corners: readonly Side[]; score: Score; opponent: Opponent }

const patterns = makeFeeds(73129)
const ground = 0.075
export const rallyContact = (zone: ReceiveZone): Point => ({ x: receiveX(zone) + 0.62, y: 1.95, z: 4.55 })
const reach = (side: Side): Point => ({ x: cornerX(side), y: 1.33, z: opponentZ })
const winnerDuration = 920
const firstServePreparation = 2250
const firstServeWalk = 1000
export const openingServe = (state: MatchState) => state.opponent === 'kiki' && state.feedNumber === 1
export const guidedReceive = (state: MatchState) => state.opponent === 'kiki' && state.feedNumber === 1
export const openCornerLesson = (state: MatchState) => state.opponent === 'kiki' && state.feedNumber === 2

function shotPath(from: Point, to: Point, t: number, arc: number): Point {
  const progress = Math.min(1, Math.max(0, t))
  return {
    x: from.x + (to.x - from.x) * progress,
    y: from.y + (to.y - from.y) * progress + arc * progress * (1 - progress),
    z: from.z + (to.z - from.z) * progress,
  }
}

export function serveWalkProgress(state: MatchState, at: number) {
  return Math.max(0, Math.min(1, (at - state.readyAt) / (openingServe(state) ? firstServeWalk : 650)))
}

function incomingPoint(state: MatchState, at: number) {
  const { feed, receive, launch: origin } = state
  const contact = rallyContact(receive)
  const progress = (at - feed.start) / (feed.contact - feed.start)
  if (progress < 0 && openingServe(state)) {
    const held = { x: origin.x - 0.46, y: origin.y - 0.10, z: origin.z - 0.02 }
    return shotPath(held, origin, (at - feed.start + 440) / 440, 0.25)
  }
  if (progress <= 1) return shotPath(origin, contact, progress, feed.arc)
  const travel = Math.min(0.24, progress - 1)
  return { x: contact.x + (contact.x - origin.x) * travel, y: contact.y - 2 * travel,
    z: contact.z + (contact.z - origin.z) * travel }
}

export function rallyShuttle(state: RallyState, at: number): Point {
  switch (state.phase) {
    case 'incoming': return incomingPoint(state, at)
    case 'return': {
      const age = (at - state.shot.at) / (state.until - state.shot.at)
      const arc = state.depth === 'deep' ? 5.2 : state.depth === 'short' ? 2.1 : state.openCorner ? 0 : 3.1
      const point = shotPath(state.from, state.to, age, arc)
      if (state.openCorner) {
        const progress = Math.min(1, Math.max(0, age))
        point.y = state.from.y + (state.to.y - state.from.y) * progress ** 3
      }
      return point
    }
    case 'drop': {
      const release = state.until - dropDuration
      if (at <= release) return incomingPoint(state, at)
      const age = Math.min(1, (at - release) / dropDuration)
      return { x: state.from.x + (state.to.x - state.from.x) * age,
        y: state.from.y + (state.to.y - state.from.y) * age ** 2,
        z: state.from.z + (state.to.z - state.from.z) * age }
    }
    case 'winner': return shotPath(state.from, state.to, (at - state.struckAt) / winnerDuration, state.opponent === 'kiki' ? 1.55 : 5.1)
    default: return state.result.position
  }
}

export function rallyCue(state: RallyState, at: number): 'closed' | 'open' | 'precise' {
  if (state.phase !== 'incoming' || state.positionLesson) return 'closed'
  const offset = Math.abs(at - state.feed.contact)
  if (offset <= perfectWindow) return 'precise'
  return offset <= timingWindowFor(state.feed) ? 'open' : 'closed'
}

function returnShot(current: IncomingRally, shot: Shot, side: Side): RallyReturn {
  const { feed, cover } = current
  const openCorner = side !== cover && (openCornerLesson(current) || isPerfect(feed, shot))
  const precision = shot.points - (side === feed.target ? 20 : 0)
  const depth = openCorner ? 'winner' : current.opponent === 'bruno' ? 'covered' : precision < 76 ? 'short' : 'deep'
  const targets = { winner: [ground, -6.38, 545], covered: [1.33, opponentZ, 1020],
    short: [1.98, -2.58, 870], deep: [1.43, -6.36, 1080] }
  const [y, z, duration] = targets[depth]
  return { ...current, phase: 'return', shot, openCorner, depth, until: shot.at + duration,
    from: incomingPoint(current, shot.at), to: { x: cornerX(side), y, z } }
}

export const releaseAt = (feed: Feed) => feed.contact + timingWindowFor(feed)
export const missReason = (drop: RallyDrop): MissReason => drop.attempt?.reason ?? 'untouched'

export function missedRally(current: IncomingRally): RallyDrop {
  const release = releaseAt(current.feed)
  return { ...current, phase: 'drop', shot: { timing: 'miss', points: 0, at: release }, until: release + dropDuration,
    from: incomingPoint(current, release), to: { x: rallyContact(current.receive).x, y: ground, z: 6.45 } }
}

function closestAttempt(previous: MissAttempt | undefined, next: MissAttempt, contact: number) {
  return !previous || Math.abs(next.at - contact) <= Math.abs(previous.at - contact) ? next : previous
}

export function tapRally(current: IncomingRally | RallyReply, at: number, side: Side, playerX: number): IncomingRally | RallyReply {
  if (current.phase === 'return' || at < current.readyAt || at >= releaseAt(current.feed) + dropDuration) return current
  if (current.phase === 'incoming' && current.positionLesson) return current
  const { feed, receive } = current
  const outsideLane = !isAtReceiver(receive, playerX)
  const tap = { at, side, playerX }
  if (current.phase === 'incoming' && at <= releaseAt(feed)) {
    const tooFar = at < feed.start || incomingPoint(current, at).z < rallyContact(receive).z - 1.85
    if (tooFar || outsideLane) {
      const attempt = closestAttempt(current.attempt, { ...tap, reason: tooFar ? 'early' : 'position' }, feed.contact)
      return { ...current, notice: tooFar ? 'short' : 'wide', attempt }
    }
    const shot = judge(feed, at, side)
    if (shot.timing === 'hit') return returnShot(current, shot, side)
    return { ...missedRally(current), shot, attempt: { ...tap, reason: 'early' } }
  }
  const drop = current.phase === 'drop' ? current : missedRally(current)
  if (drop.shot.timing !== 'miss' || at < releaseAt(feed)) return drop
  const lateTap: MissAttempt = { ...tap, reason: outsideLane ? 'position' : 'late' }
  const attempt = closestAttempt(drop.attempt, lateTap, feed.contact)
  return { ...drop, attempt,
    shot: attempt === lateTap && !outsideLane ? { timing: 'late', points: 0, at, side } : drop.shot }
}

export function nextOpponent(state?: RallyState): Opponent | undefined {
  if (state?.phase === 'finished' && state.opponent === 'kiki' && state.score.player === winningScore) return 'bruno'
}

export function makeRallyMatch(opponent: Opponent = 'kiki', { teachMovement = false } = {}) {
  let lastAttack: Side | undefined
  let feedNumber = 0
  const positionLesson = () => teachMovement && opponent === 'kiki' && feedNumber === 2 ? 'move' as const : undefined

  function nextFeed(rally: number, stroke: number, start: number, originX: number) {
    feedNumber++
    const pattern = patterns[rally - 1]
    const patternZone = ([-1, 0, 1, 0, 1, -1] as const)[(rally * 2 + stroke - 3) % 6]
    const receive: ReceiveZone = feedNumber === 1 ? (opponent === 'kiki' ? 0 : -1)
      : feedNumber === 2 ? 1 : feedNumber === 3 && opponent === 'kiki' ? 0 : patternZone
    const duration = feedNumber === 1 ? (opponent === 'kiki' ? 2800 : 3850) : feedNumber === 2 ? 3450 : stroke === 1 ? 2520 : 1740
    const contact = start + duration
    const feed: Feed = { ...pattern, start, contact, end: contact, originX, arc: pattern.arc + 1.2,
      lessonWindow: feedNumber === 1 ? 255 : feedNumber === 2 ? 225 : undefined }
    return { feed, feedNumber, receive }
  }
  function serve(score: Score, rally: number, at: number, opponentFrom: Point): IncomingRally {
    const pattern = patterns[rally - 1]
    const cover = opponent === 'bruno' ? lastAttack ?? pattern.target
      : feedNumber === 1 ? oppositeSide(patterns[0].target) : pattern.target
    const start = at + (rally === 1 ? (opponent === 'kiki' ? firstServePreparation : 1200) : 1120)
    const launch = reach(cover)
    if (opponent === 'kiki') launch.x = feedNumber === 0 ? rallyContact(0).x : launch.x * 0.78
    return { phase: 'incoming', opponent, score, rally, stroke: 1, cover, opponentFrom, readyAt: at, launch,
      ...nextFeed(rally, 1, start, launch.x), positionLesson: positionLesson() }
  }

  let incoming = serve({ player: 0, opponent: 0 }, 1, 0, { ...reach('left'), x: 0 })
  let state: RallyState = incoming
  let miss: MissReplay | undefined
  let highlight: HighlightReplay | undefined
  const corners = new Set<Side>()

  function award(current: RallyState, scorer: keyof Score, at: number, point: Point): RallyState {
    const score = { ...current.score, [scorer]: current.score[scorer] + 1 }
    const lineCall = lineCallAt(point)
    const closeCorner = scorer === 'player' && lineCall?.inside && singlesSideline - Math.abs(point.x) <= 0.42
    const result: RallyResult = { scorer, at, position: point, lineCall,
      applause: current.stroke >= 3 || Boolean(closeCorner),
      finishingShot: scorer === 'player' && current.phase === 'return' && current.stroke > rallyLiftAt
        ? current : undefined }
    return { ...current, score, opponentFrom: current.phase === 'winner' ? current.from : current.launch,
      phase: score[scorer] === winningScore ? 'finished' : 'point',
      until: at + 1900, result }
  }

  function advance(at: number, playerX = 0) {
    while (state.phase !== 'finished') {
      if (state.phase === 'incoming') {
        if (state.positionLesson) {
          if (!isAtReceiver(state.receive, playerX)) {
            if (state.positionLesson === 'confirm') state = incoming = { ...state, positionLesson: 'move' }
            break
          }
          if (state.positionLesson === 'move') {
            const start = at + 420
            const contact = start + state.feed.contact - state.feed.start
            state = incoming = { ...state, positionLesson: 'confirm', feed: { ...state.feed, start, contact, end: contact } }
            break
          }
          if (at < state.feed.start) break
          state = incoming = { ...state, positionLesson: undefined }
        }
        if (at <= releaseAt(state.feed)) break
        state = missedRally(state)
        continue
      }
      if (at < state.until) break
      const end = state.until
      switch (state.phase) {
        case 'drop':
          if (!miss || (!miss.drop.attempt && state.attempt)) {
            miss = { incoming, drop: state }
          }
          state = award(state, 'opponent', end, state.to)
          break
        case 'winner':
          state = award(state, 'opponent', end, state.to)
          break
        case 'point':
          state = incoming = serve(state.score, state.rally + 1, end, state.opponentFrom)
          break
        case 'return': {
          if (state.openCorner) {
            const best = highlight?.winner
            if (!best || state.stroke > best.stroke ||
              (state.stroke === best.stroke && Math.abs(state.shot.at - state.feed.contact) < Math.abs(best.shot.at - best.feed.contact))) {
              highlight = { incoming, winner: state }
            }
            corners.add(state.shot.side!)
            state = award(state, 'player', end, state.to)
          } else if (state.depth === 'short' || (opponent === 'bruno' && state.stroke === brunoStrokeLimit)) {
            const openSide = state.receive === -1 || (state.receive === 0 && state.shot.side === 'left') ? 'right' : 'left'
            state = { ...state, phase: 'winner', cover: state.shot.side!, from: state.to,
              to: { x: opponent === 'kiki' ? cornerX(openSide) : -2.12, y: ground, z: 5.75 },
              struckAt: end, until: end + winnerDuration }
          } else {
            const { opponent, score, rally, stroke, shot, to } = state
            state = incoming = { phase: 'incoming', opponent, score, rally, stroke: stroke + 1,
              cover: shot.side!, opponentFrom: to, launch: to, readyAt: end,
              ...nextFeed(rally, stroke + 1, end, to.x), positionLesson: positionLesson() }
          }
          break
        }
      }
    }
    return state
  }

  return {
    get state() { return state },
    get review(): MatchReview { return { miss, highlight, corners: [...corners], score: { ...state.score }, opponent } },
    advance,
    clearNotice() {
      if (state.phase === 'incoming' && state.notice) state = { ...state, notice: undefined }
    },
    swing(at: number, side: Side, playerX: number) {
      if (state.phase !== 'drop' && (state.phase !== 'incoming' || state.positionLesson)) advance(at, playerX)
      if (state.phase === 'incoming' || state.phase === 'drop') {
        state = tapRally(state, at, side, playerX)
        if (state.phase === 'return') lastAttack = side
      }
      return advance(at, playerX)
    },
  }
}
