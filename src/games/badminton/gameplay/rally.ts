import { approachDistance, flightDistance } from '../rendering/court/courtMotion.hot'
import { copyFor, defaultLocale, type Copy } from '../../../i18n'
import { scoreMultiplier } from './feel'
import { dropDuration, hitWindow, isPerfect, judge, makeFeeds, perfectWindow, perfectWindowFor, timingWindowFor } from './game'
import type { Feed, Point, Shot, Side } from './game'
import { pressureStreakStart, streakTimingWindows } from './timingWindows'

export const rallyLiftAt = 3
const rallySeed = 73129
export const rallySpeedDecay = 0.93
export const rallySpeedFloor = 0.53
export const fireSmashChargeMax = 3
export const fireSmashHoldMs = 120
export const fireSmashExtraFlightMs = 250
export const clutchZoneRatio = 0.82
export const livesMax = 3
export const lifeLossPauseMs = 900
export const brunoUnlockStreak = 10
export const brunoUnlockScore = 30

export function isClutchTiming(feed: Feed, at: number) {
  const window = timingWindowFor(feed)
  const offset = Math.abs(at - feed.contact)
  return offset >= window * clutchZoneRatio && offset <= window
}

export function rallySpeedScale(stroke: number) {
  return Math.max(rallySpeedFloor, rallySpeedDecay ** Math.max(0, stroke - 1))
}

export type ReceiveZone = -1 | 0 | 1
export type ReceiveNotice = 'short' | 'wide'
export type MissAttempt = { at: number; side: Side; playerX: number; playerDepth: number; reason: 'position' | 'early' | 'late' }
export type Swing = { shot: Shot; miss?: MissAttempt['reason'] }
export const swingRecoveryMs = 285
export const receiverDepths = [-1.58, 0, 1.34] as const

function makeSwingGate() {
  let current: Swing | undefined
  return {
    get current() { return current },
    ready(at: number) { return !current || at >= current.shot.at + swingRecoveryMs },
    record(swing: Swing) { current = swing },
  }
}

export type MissReason = MissAttempt['reason'] | 'untouched'
// Exact mirror-symmetric 3 lanes inside singles sidelines (±2.58 m):
// Zinnia stands at -2.02 / 0.00 / +2.02 m; shuttle contact is at -2.25 / 0.00 / +2.25 m.
export const receiveSpacing = 2.02
export const contactSpacing = 2.25
export const receiveX = (zone: ReceiveZone) => zone * receiveSpacing
export const isAtReceiver = (zone: ReceiveZone, x: number) => Math.abs(x - receiveX(zone)) <= 0.92
export const clampReceiver = (x: number) => Math.max(-receiveSpacing, Math.min(receiveSpacing, x))
export const cornerX = (side: Side) => side === 'left' ? -2.25 : 2.25
export const opponentZ = -5.45
export const oppositeSide = (side: Side): Side => side === 'left' ? 'right' : 'left'
export const opponentNames = { kiki: 'Kiki', bruno: 'Bruno' } as const
export type Opponent = keyof typeof opponentNames

export function rivalUnlocked(opponent: Opponent, bestStreak: number, bestScore: number) {
  if (opponent === 'kiki') return true
  return bestStreak >= brunoUnlockStreak || bestScore >= brunoUnlockScore
}

export type LineEnd = 'near' | 'far'
export type RallyResult = {
  scorer: 'player' | 'opponent'
  at: number
  position: Point
  lineCall?: { end: LineEnd; inside: boolean }
  applause: boolean
  finishingShot?: RallyReturn
}

export const baseline = 6.68
export const singlesSideline = 2.58

export function lineCallAt(point: Point): RallyResult['lineCall'] {
  if (Math.abs(Math.abs(point.z) - baseline) > 0.46) return
  return { end: point.z > 0 ? 'near' : 'far',
    inside: Math.abs(point.z) <= baseline && Math.abs(point.x) <= singlesSideline }
}

type Score = { player: number; opponent: number }
type ReplyPattern = 'lift' | 'cross' | 'short' | 'drive'
type MatchState = {
  opponent: Opponent
  score: Score
  points: number
  lastPointsDelta?: number
  perfectCount: number
  perfectCharge: number
  rally: number
  stroke: number
  streak: number
  bestStreak: number
  lives: number
  returns: number
  openCornerCount: number
  fireSmashCount: number
  clutchCount: number
  lastBreakReason?: MissReason
  cover: Side
  opponentFrom: Point
  feed: Feed
  feedNumber: number
  receive: ReceiveZone
  readyAt: number
  launch: Point
  reply?: ReplyPattern
}
type ReturnDepth = 'short' | 'deep' | 'winner'
export type RallyState = MatchState & (
  { phase: 'incoming'; notice?: ReceiveNotice; attempt?: MissAttempt; cornerLesson?: true; positionLesson?: 'move' | 'confirm' } |
  { phase: 'return'; shot: Shot; receiverX: number; receiverDepth: number; openCorner: boolean; fireSmash: boolean; clutchSave: boolean; depth: ReturnDepth; until: number; from: Point; to: Point } |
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
export type MatchReview = {
  miss?: MissReplay
  highlight?: HighlightReplay
  score: Score
  points: number
  returns: number
  perfectCount: number
  lives: number
  openCornerCount: number
  fireSmashCount: number
  clutchCount: number
  opponent: Opponent
  bestStreak: number
  lastBreakReason?: MissReason
}

export type RunGoal = {
  id: 'corners' | 'chain' | 'fire'
  label: string
  target: number
  progress: number
  done: boolean
}

export function chainGoal(bestStreak: number, text: Copy = copyFor[defaultLocale]): RunGoal {
  const target = 5
  return { id: 'chain', label: text.rally.chainGoal(target), target, progress: Math.min(target, bestStreak), done: bestStreak >= target }
}

export function runGoals(review: Pick<MatchReview, 'openCornerCount' | 'fireSmashCount' | 'bestStreak'>, text: Copy = copyFor[defaultLocale], own?: { progress: number; target: number; done: boolean }): RunGoal[] {
  const corners = Math.min(3, review.openCornerCount)
  const fire = Math.min(1, review.fireSmashCount)
  return [
    { id: 'corners', label: text.rally.cornersGoal, target: 3, progress: corners, done: corners >= 3 },
    own ? { id: 'chain', label: text.rally.chainGoal(own.target), ...own, progress: Math.min(own.progress, own.target) } : chainGoal(review.bestStreak, text),
    { id: 'fire', label: text.rally.fireGoal, target: 1, progress: fire, done: fire >= 1 },
  ]
}

const patterns = makeFeeds(rallySeed)
const ground = 0.075

export function receiveDepth(state: MatchState) {
  if (state.reply === 'short') return receiverDepths[0]
  if (state.reply === 'lift') return receiverDepths[2]
  if (state.feedNumber <= 3 || state.reply === 'cross' || state.reply === 'drive') return 0
  const depthPattern = [receiverDepths[0], receiverDepths[2], 0]
  return depthPattern[(state.feedNumber - 4) % depthPattern.length]
}

export const rallyContact = (zone: ReceiveZone, depth = 0): Point => ({
  x: zone * contactSpacing, y: depth < 0 ? 1.77 : 1.95, z: 4.55 + depth,
})
export const incomingContact = (state: MatchState) => rallyContact(state.receive, receiveDepth(state))

export function predictionFloorPoint(state: MatchState) {
  const origin = state.launch
  const contact = incomingContact(state)
  const depth = receiveDepth(state)
  const dx = contact.x - origin.x
  const dz = contact.z - origin.z
  const extraZ = depth < 0 ? 0.48 : depth > 0 ? 0.42 : 0.50
  const endZLimit = dz > 0.001 ? 1 + Math.min(extraZ, 6.42 - contact.z) / dz : 1.04
  const endXLimit = Math.abs(dx) > 0.001 ? ((dx > 0 ? 2.42 : -2.42) - origin.x) / dx : 999
  const xiEnd = Math.max(1.035, Math.min(endZLimit, endXLimit))
  return {
    xiEnd,
    x: origin.x + dx * xiEnd,
    y: 0.026,
    z: origin.z + dz * xiEnd,
  }
}

export function autoDepthTarget(state: RallyState, at: number, practice = false) {
  if (state.phase === 'incoming') {
    if (state.positionLesson) return 0
    return practice || at >= state.feed.start ? receiveDepth(state) : 0
  }
  if (state.phase === 'drop') return receiveDepth(state)
  return 0
}

export function splitStepTarget() {
  return 0
}

export function receiverPosition(state: MatchState, playerX: number, _playerDepth = 0) {
  return isAtReceiver(state.receive, playerX)
}

const reach = (side: Side): Point => ({ x: cornerX(side), y: 1.33, z: opponentZ })
const firstServePreparation = 1520
const instantServePreparation = 520
const firstServeWalk = 860
export const openingServe = (state: MatchState) => state.feedNumber === 1
export const isGiantShuttle = (state: RallyState): state is RallyReturn =>
  state.phase === 'return' && state.fireSmash
export const hasFireSmashCue = (state: RallyState) =>
  state.perfectCharge === fireSmashChargeMax - 1 &&
  (state.phase === 'return' || (state.phase === 'incoming' && !state.attempt))
export const guidedReceive = (state: MatchState) => state.feedNumber === 1
export function openCornerLesson(state: RallyState, at: number, inPosition: boolean) {
  return state.phase === 'incoming' && state.cornerLesson === true && inPosition &&
    at >= state.feed.start && state.feed.contact - at >= 720
}

function shotPath(from: Point, to: Point, t: number, arc: number): Point {
  const progress = Math.min(1, Math.max(0, t))
  return {
    x: from.x + (to.x - from.x) * progress,
    y: from.y + (to.y - from.y) * progress + arc * progress * (1 - progress),
    z: from.z + (to.z - from.z) * progress,
  }
}

export function opponentRecovery(state: MatchState, progress = 1): Point {
  const { launch } = state
  if (state.reply !== 'lift') return launch
  return { ...launch, x: launch.x * (1 - progress * 0.36),
    z: launch.z + (Math.max(launch.z, opponentZ) - launch.z) * progress }
}

export function serveWalkProgress(state: MatchState, at: number) {
  const prep = Math.max(1, state.feed.start - state.readyAt)
  const walk = openingServe(state) ? Math.min(firstServeWalk, prep) : 650
  return Math.max(0, Math.min(1, (at - state.readyAt) / walk))
}

function landingDepth(depth: number) {
  return depth < 0 ? 4.16 : depth > 0 ? 6.59 : 6.45
}

function incomingPoint(state: MatchState, at: number) {
  const { feed, launch: origin } = state
  const contact = incomingContact(state)
  const progress = (at - feed.start) / (feed.contact - feed.start)
  if (progress < 0 && openingServe(state)) {
    const held = { x: origin.x - 0.36, y: origin.y - 0.10, z: origin.z - 0.02 }
    return shotPath(held, origin, (at - feed.start + 440) / 440, 0.25)
  }
  if (progress <= 1) {
    const lock = 1 - timingWindowFor(feed) / (feed.contact - feed.start)
    const drag = state.reply === 'lift' ? 0.62 : state.reply === 'short' ? 0.48 : state.reply === 'drive' ? 0.12 : 0.32
    return shotPath(origin, contact, approachDistance(progress, lock, drag), feed.arc)
  }
  const travel = Math.min(0.24, progress - 1)
  const descent = (at - feed.contact) / (timingWindowFor(feed) + dropDuration)
  const landing = landingDepth(receiveDepth(state))
  return { x: contact.x + (contact.x - origin.x) * travel, y: contact.y - 2 * travel,
    z: contact.z + (landing - contact.z) * Math.min(1, descent) }
}

export const returnArc = (state: RallyReturn) =>
  state.clutchSave ? 5.8 : state.openCorner ? 2.6 : state.depth === 'deep' ? 4.8 : 2.1
export const returnLaunchAt = (state: RallyReturn) =>
  state.shot.at + (state.fireSmash ? fireSmashHoldMs : 0)
export const returnProgress = (state: RallyReturn, at: number) => {
  const launch = returnLaunchAt(state)
  const t = Math.max(0, Math.min(1, (at - launch) / (state.until - launch)))
  // Keep the charged shot synchronized with its scripted hold and midpoint.
  return state.fireSmash ? t : flightDistance(t, state.clutchSave ? 0.46 : state.openCorner ? 0.16 : state.depth === 'deep' ? 0.36 : 0.26)
}

export function rallyShuttle(state: RallyState, at: number): Point {
  switch (state.phase) {
    case 'incoming': return incomingPoint(state, at)
    case 'return': return shotPath(state.from, state.to, returnProgress(state, at), returnArc(state))
    case 'drop': {
      const release = state.until - dropDuration
      if (at <= release) return incomingPoint(state, at)
      const age = Math.min(1, (at - release) / dropDuration)
      const lateral = age * age * (3 - 2 * age)
      return { x: state.from.x + (state.to.x - state.from.x) * lateral,
        y: state.from.y + (state.to.y - state.from.y) * age ** 2,
        z: state.from.z + (state.to.z - state.from.z) * age }
    }
    case 'winner': return shotPath(state.from, state.to, (at - state.struckAt) / 920, 1.55)
    default: return state.result.position
  }
}

export function rallyCue(state: RallyState, at: number, playerX?: number, playerDepth = 0): 'closed' | 'open' | 'precise' {
  if (state.phase !== 'incoming' || state.positionLesson) return 'closed'
  const offset = Math.abs(at - state.feed.contact)
  if (offset > timingWindowFor(state.feed)) return 'closed'
  if (playerX !== undefined) {
    if (!inRacketReach(state, at, playerX, playerDepth)) return 'closed'
    if (!inCoreReach(state, at, playerX, playerDepth)) return 'open'
  }
  return offset <= perfectWindowFor(state.feed) ? 'precise' : 'open'
}

function returnShot(current: IncomingRally, shot: Shot, side: Side, receiverX: number, receiverDepth: number, stretched = false): RallyReturn {
  const { feed, cover } = current
  const effectiveShot = stretched ? { ...shot, points: Math.max(40, shot.points - 28) } : shot
  const precision = effectiveShot.points - (side === feed.target ? 20 : 0)
  const perfect = !stretched && isPerfect(feed, effectiveShot)
  const clutchSave = !perfect && isClutchTiming(feed, shot.at)
  const openCorner = !clutchSave && perfect && side !== cover
  const nextCharge = perfect ? current.perfectCharge + 1 : 0
  const fireSmash = !clutchSave && nextCharge >= fireSmashChargeMax
  const perfectCharge = fireSmash ? 0 : nextCharge
  const baseDelta: 1 | 2 = openCorner ? 2 : 1
  const multiplier = scoreMultiplier(current.streak)
  const pointsDelta = (fireSmash ? (baseDelta === 2 ? 4 : 2) : baseDelta) * multiplier
  const depth: ReturnDepth = clutchSave ? 'deep' : stretched ? 'short' : (openCorner || fireSmash) ? 'deep' : precision < 69 ? 'short' : 'deep'
  const targets = {
    short: [1.98, -2.58, 860] as const,
    deep: [1.43, -6.36, clutchSave ? 1180 : fireSmash ? 740 : openCorner ? 840 : 1040] as const,
  }
  const [y, z, baseDuration] = targets[depth]
  const duration = Math.round(baseDuration * rallySpeedScale(current.stroke))
  const points = current.points + pointsDelta
  const streak = current.streak + 1
  const bestStreak = Math.max(current.bestStreak, streak)
  const perfectCount = current.perfectCount + (perfect ? 1 : 0)
  return {
    ...current,
    phase: 'return',
    points,
    lastPointsDelta: pointsDelta,
    perfectCount,
    perfectCharge,
    score: { player: points, opponent: 0 },
    streak,
    bestStreak,
    returns: current.returns + 1,
    openCornerCount: current.openCornerCount + (openCorner ? 1 : 0),
    fireSmashCount: current.fireSmashCount + (fireSmash ? 1 : 0),
    clutchCount: current.clutchCount + (clutchSave ? 1 : 0),
    shot: effectiveShot,
    receiverX,
    receiverDepth,
    openCorner,
    fireSmash,
    clutchSave,
    depth,
    until: shot.at + duration + (fireSmash ? fireSmashHoldMs + fireSmashExtraFlightMs : 0),
    from: incomingPoint(current, shot.at),
    to: { x: cornerX(side), y, z },
  }
}

export const releaseAt = (feed: Feed) => feed.contact + timingWindowFor(feed)
export const missReason = (drop: RallyDrop): MissReason => drop.attempt?.reason ?? 'untouched'

export function missedRally(current: IncomingRally): RallyDrop {
  const release = releaseAt(current.feed)
  const contact = incomingContact(current)
  const depth = receiveDepth(current)
  const shot: Shot = current.attempt ? missedShot(current.attempt) : { timing: 'miss', points: 0, at: release }
  return { ...current, lives: Math.max(0, current.lives - 1), phase: 'drop', shot, until: release + dropDuration,
    from: incomingPoint(current, release), to: { x: contact.x, y: ground, z: landingDepth(depth) } }
}

function closestAttempt(previous: MissAttempt | undefined, next: MissAttempt, contact: number) {
  return !previous || Math.abs(next.at - contact) <= Math.abs(previous.at - contact) ? next : previous
}

function missedShot(tap: MissAttempt): Shot {
  return { timing: tap.reason === 'position' ? 'miss' : tap.reason, points: 0, at: tap.at, side: tap.side }
}

function inCoreReach(state: MatchState, at: number, playerX: number, _playerDepth = 0) {
  const shuttle = incomingPoint(state, at)
  return Math.abs(shuttle.x - playerX) <= 0.95 &&
    shuttle.y >= 1.18 && shuttle.y <= 2.95
}

export function inRacketReach(state: MatchState, at: number, playerX: number, playerDepth = 0) {
  if (inCoreReach(state, at, playerX, playerDepth)) return true
  if (Math.abs(playerX - receiveX(state.receive)) > 1.25) return false
  const shuttle = incomingPoint(state, at)
  return Math.abs(shuttle.x - playerX) <= 1.25 &&
    shuttle.y >= 1.05 && shuttle.y <= 3.15
}

function resolveSwing(state: RallyState, at: number, side: Side, playerX: number, playerDepth: number):
  { state: IncomingRally | RallyReply | (RallyState & { phase: 'winner' }); swing: Swing } | undefined {
  if (at < state.readyAt) return
  const { feed } = state
  if (state.phase === 'return' || state.phase === 'winner') {
    const miss = state.phase === 'return' ? 'early' : 'position'
    return { state, swing: { shot: { timing: 'miss', points: 0, at, side }, miss } }
  }
  if (state.phase !== 'incoming' && state.phase !== 'drop') return
  if (at >= releaseAt(feed) + dropDuration && !(state.phase === 'incoming' && state.positionLesson)) return
  const shot = judge(feed, at, side)
  const positionLesson = state.phase === 'incoming' && state.positionLesson
  const coreHit = shot.timing === 'hit' && !positionLesson && inCoreReach(state, at, playerX, playerDepth)
  const stretchedHit = shot.timing === 'hit' && !positionLesson && !coreHit && inRacketReach(state, at, playerX, playerDepth)
  const reason: MissAttempt['reason'] | undefined = positionLesson ? (isAtReceiver(state.receive, playerX) ? 'early' : 'position')
    : shot.timing === 'early' ? 'early'
    : shot.timing !== 'hit' ? 'late'
    : coreHit || stretchedHit ? undefined : 'position'
  if (!reason) {
    const incoming: IncomingRally = state.phase === 'incoming' ? state : { ...state, phase: 'incoming' }
    const reply = returnShot(incoming, shot, side, playerX, playerDepth, stretchedHit)
    return { state: reply, swing: { shot: reply.shot } }
  }

  const tap = { at, side, playerX, playerDepth, reason } satisfies MissAttempt
  const swing = { shot: missedShot(tap), miss: reason }
  if (state.phase === 'incoming' && (at <= releaseAt(feed) || positionLesson)) {
    return { state: { ...state, notice: reason === 'position' ? 'wide' : 'short',
      attempt: positionLesson ? state.attempt : closestAttempt(state.attempt, tap, feed.contact) }, swing }
  }

  const drop = state.phase === 'drop' ? state : missedRally(state)
  const attempt = closestAttempt(drop.attempt, tap, feed.contact)
  return { state: { ...drop, attempt, shot: missedShot(attempt) }, swing }
}

// Deterministic seeded escalation across all 3 lanes & 3 depths (lift / short / cross / drive at 10+).
const laneCycle: readonly ReceiveZone[] = [0, 1, -1, 0, -1, 1, 0, 1, -1]
const replyCycle: readonly ReplyPattern[] = ['short', 'lift', 'cross', 'lift', 'short', 'cross']
const highPressureCycle: readonly ReplyPattern[] = ['drive', 'cross', 'drive', 'short', 'drive', 'lift']

type RivalPlan = {
  earlyReply: readonly ReplyPattern[]
  midReply: readonly ReplyPattern[]
  highReply: readonly ReplyPattern[]
  pressureReply: (feedNumber: number) => ReplyPattern
  highPressureCycle: readonly ReplyPattern[]
  pace: Record<ReplyPattern, number>
  pressureScale: number
  liftArc: number
}

// Kiki keeps rallies alive with short/lift/cross mixes; Bruno lifts more often and drives flatter and faster.
const rivalPlans: Record<Opponent, RivalPlan> = {
  kiki: {
    earlyReply: ['short', 'lift', 'cross'],
    midReply: replyCycle,
    highReply: ['cross', 'short', 'lift'],
    pressureReply: (feedNumber) => feedNumber % 2 === 0 ? 'short' : 'cross',
    highPressureCycle,
    pace: { short: 1, lift: 1, cross: 1, drive: 1 },
    pressureScale: 0.88,
    liftArc: 6.4,
  },
  bruno: {
    earlyReply: ['lift', 'drive', 'cross'],
    midReply: ['lift', 'drive', 'short', 'lift', 'cross', 'lift'],
    highReply: ['lift', 'drive', 'cross'],
    pressureReply: (feedNumber) => feedNumber % 2 === 0 ? 'lift' : 'drive',
    highPressureCycle: ['drive', 'lift', 'drive', 'cross', 'drive', 'lift'],
    pace: { short: 0.94, lift: 1, cross: 0.92, drive: 0.82 },
    pressureScale: 0.86,
    liftArc: 6.7,
  },
}

// The rival places the shuttle toward the side the player is drifting away from.
function rivalReceive(next: { feedNumber: number; receive: ReceiveZone; reply?: ReplyPattern }, playerX: number): ReceiveZone {
  if (next.feedNumber < 4) return next.receive
  const away: ReceiveZone = playerX > 0.6 ? -1 : playerX < -0.6 ? 1 : 0
  if (away === 0) return next.receive
  return next.reply === 'cross' || next.reply === 'drive' || next.feedNumber % 2 === 0 ? away : next.receive
}

const quickPlayReplies: readonly ReplyPattern[] = ['drive', 'lift', 'cross', 'short']
const quickPlayFlightMs: Record<ReplyPattern, number> = { drive: 900, lift: 1240, cross: 1030, short: 1130 }

export function quickPlayGoal(bestStreak: number) {
  return Math.max(4, bestStreak + 1)
}

export function makeRallyMatch(opponent: Opponent = 'kiki', { teachMovement = false, instant = false, quickPlaySeed }:
  { teachMovement?: boolean; instant?: boolean; quickPlaySeed?: number } = {}) {
  const plan = rivalPlans[opponent]
  const swings = makeSwingGate()
  let feedNumber = 0
  let coveredReturns = 0
  const quickSeed = opponent === 'kiki' && quickPlaySeed !== undefined ? quickPlaySeed >>> 0 : undefined

  let quickReplySeed = quickSeed ?? 0

  function nextFeed(stroke: number, start: number, originX: number, points: number, streak: number, pressure = false, breather = false, openCorner = false, playerX = 0, goodOpen = false, afterMiss = false) {
    feedNumber++
    const pattern = patterns[(feedNumber - 1) % patterns.length]
    const quickTier = quickSeed === undefined || feedNumber < 4 ? 0 : Math.min(4, 1 + Math.floor((feedNumber - 4) / 3))
    const plannedReceive: ReceiveZone = feedNumber === 1 ? 0
      : feedNumber === 2 ? 1
      : feedNumber === 3 ? -1
      : laneCycle[(feedNumber * 2 + 1 + Math.floor((quickSeed ?? 0) / 4)) % laneCycle.length]

    let reply: ReplyPattern | undefined
    if (quickTier > 0) {
      quickReplySeed = (Math.imul(1664525, quickReplySeed) + 1013904223) >>> 0
    }
    if (breather) {
      // Fire Smash forces the rival into a slow high recovery lob for a 1-shot breather.
      reply = 'lift'
    } else if (quickSeed !== undefined && quickTier > 0) {
      reply = coveredReturns >= 2 ? 'drive' : openCorner ? 'lift'
        : quickPlayReplies[quickReplySeed >>> 30]
    } else if (feedNumber >= 4) {
      if (streak >= pressureStreakStart) {
        reply = pressure
          ? plan.pressureReply(feedNumber)
          : plan.highPressureCycle[(feedNumber - 4) % plan.highPressureCycle.length]
      } else if (pressure) {
        reply = plan.pressureReply(feedNumber)
      } else if (points >= 12) {
        reply = plan.highReply[(feedNumber - 4) % plan.highReply.length]
      } else if (points >= 5) {
        reply = plan.midReply[(feedNumber - 4) % plan.midReply.length]
      } else {
        reply = plan.earlyReply[(feedNumber - 4) % plan.earlyReply.length]
      }
    }

    const baseDuration = feedNumber === 1 ? 2080
      : feedNumber === 2 ? 2220
      : feedNumber === 3 ? 1980
      : breather ? 2480
      : reply === 'drive' ? 1640
      : reply === 'lift' ? 2280
      : reply === 'short' ? 1860
      : 1780
    const pressureFactor = breather ? 1.15 : pressure ? plan.pressureScale : points >= 12 ? 0.94 : 1
    const pace = reply ? plan.pace[reply] : 1
    const normalDuration = Math.max(820, baseDuration * rallySpeedScale(stroke) * pressureFactor * pace)
    const lateStreak = Math.max(0, streak - pressureStreakStart)
    // Keep the recovery lob slow and preserve the opening pace, then taper each reply toward its own limit.
    const latePressure = breather ? 0 : lateStreak / (lateStreak + 18)
    const narrowed = feedNumber >= 4 && streak >= pressureStreakStart ? streakTimingWindows(streak) : undefined
    const lessonWindow = feedNumber === 1 ? 255
      : feedNumber === 2 ? 225
      : feedNumber === 3 ? 205
      : quickTier > 0 ? Math.max(109, 170 - Math.max(0, quickTier - 1) * 15) : narrowed?.goodWindow
    const receive = quickTier > 0 && plannedReceive === 0 && reply !== 'drive'
      ? plannedReceive
      : rivalReceive({ feedNumber, receive: plannedReceive, reply }, playerX)
    // Allow 250 ms to react before crossing to the actual destination at court movement speed.
    const travelFloor = quickTier > 0
      ? Math.ceil((afterMiss ? Math.max(Math.abs(receiveX(receive) - receiveSpacing), Math.abs(receiveX(receive) + receiveSpacing)) : Math.abs(receiveX(receive) - playerX)) / 0.0066 + 250 + (lessonWindow ?? hitWindow))
      : 0
    const duration = quickTier > 0 && reply
      ? breather ? Math.max(1850, Math.round(normalDuration), travelFloor)
        : Math.max(travelFloor, openCorner ? 1800 : quickPlayFlightMs[reply] + (quickTier === 1 ? 250 : 0) - (quickTier - 1) * 85 + (goodOpen ? 200 : 0))
      : Math.round(normalDuration - (normalDuration - Math.max(710, normalDuration * 0.82)) * latePressure)
    const contact = start + duration
    const feedPerfectWindow = quickTier > 0 ? perfectWindow - quickTier * 4 : narrowed?.perfectWindow
    const arc = breather ? 6.6
      : reply === 'drive' ? 1.35
      : reply === 'lift' ? plan.liftArc
      : reply === 'short' ? 2.6
      : reply === 'cross' ? 3.2
      : pattern.arc + 1.2
    const feed: Feed = { ...pattern, start, contact, end: contact, originX, arc, lessonWindow, perfectWindow: feedPerfectWindow }
    return {
      feed, feedNumber, receive, reply,
      positionLesson: teachMovement && feedNumber === 2 ? 'move' as const : undefined,
      cornerLesson: teachMovement && opponent === 'kiki' && feedNumber === 3 ? true as const : undefined,
    }
  }

  function opening(): IncomingRally {
    const pattern = patterns[0]
    const cover = pattern.target
    const start = instant ? instantServePreparation : firstServePreparation
    const launch = { ...reach(cover), x: rallyContact(0).x }
    return {
      phase: 'incoming',
      opponent,
      score: { player: 0, opponent: 0 },
      points: 0,
      perfectCount: 0,
      perfectCharge: 0,
      rally: 1,
      stroke: 1,
      streak: 0,
      bestStreak: 0,
      lives: livesMax,
      returns: 0,
      openCornerCount: 0,
      fireSmashCount: 0,
      clutchCount: 0,
      cover,
      opponentFrom: { ...reach('left'), x: 0 },
      readyAt: 0,
      launch,
      ...nextFeed(1, start, launch.x, 0, 0),
    }
  }

  let incoming = opening()
  let state: RallyState = incoming
  let miss: MissReplay | undefined
  let highlight: HighlightReplay | undefined

  function finishRun(current: RallyState, at: number, point: Point, reason: MissReason): RallyState {
    const lineCall = lineCallAt(point)
    const result: RallyResult = {
      scorer: 'opponent',
      at,
      position: point,
      lineCall,
      applause: current.points >= 5,
    }
    return {
      ...current,
      lives: 0,
      lastBreakReason: reason,
      opponentFrom: opponentRecovery(current),
      phase: 'finished',
      until: at + 1900,
      result,
    }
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
            state = incoming = { ...state, positionLesson: 'confirm', notice: undefined, feed: { ...state.feed, start, contact, end: contact } }
            break
          }
          if (at < state.feed.start) break
          state = incoming = { ...state, positionLesson: undefined, notice: undefined }
        }
        if (at <= releaseAt(state.feed)) break
        state = missedRally(state)
        continue
      }
      if (at < state.until) break
      const end = state.until
      switch (state.phase) {
        case 'drop': {
          const reason = missReason(state)
          coveredReturns = 0
          miss = { incoming, drop: state }
          if (state.lives > 0) {
            // The miss already spent a life; serve again from the rival's own side, not the drop landing.
            const nextStroke = state.stroke + 1
            const serveX = rallyContact(0).x
            const next = nextFeed(nextStroke, end + lifeLossPauseMs, serveX, state.points, 0, false, false, false, playerX, false, true)
            const cover = next.feed.target
            const serve = { ...reach(cover), x: serveX }
            state = incoming = {
              ...next,
              phase: 'incoming',
              opponent,
              score: state.score,
              points: state.points,
              lastPointsDelta: state.lastPointsDelta,
              perfectCount: state.perfectCount,
              perfectCharge: 0,
              rally: state.rally,
              stroke: nextStroke,
              streak: 0,
              bestStreak: state.bestStreak,
              lives: state.lives,
              returns: state.returns,
              openCornerCount: state.openCornerCount,
              fireSmashCount: state.fireSmashCount,
              clutchCount: state.clutchCount,
              lastBreakReason: reason,
              cover,
              opponentFrom: serve,
              launch: serve,
              readyAt: end,
            }
            break
          }
          state = finishRun(state, end, state.to, reason)
          break
        }
        case 'return': {
          // Record the best open-corner highlight without stopping the rally.
          if (state.openCorner) {
            const best = highlight?.winner
            if (!best || state.stroke > best.stroke ||
              (state.stroke === best.stroke && Math.abs(state.shot.at - state.feed.contact) < Math.abs(best.shot.at - best.feed.contact))) {
              highlight = { incoming, winner: state }
            }
          }
          const { score, points, lastPointsDelta, perfectCount, perfectCharge, rally, stroke, streak, bestStreak, lastBreakReason, shot, to, fireSmash,
            lives, returns, openCornerCount, fireSmashCount, clutchCount } = state
          const nextStroke = stroke + 1
          const pressure = !fireSmash && state.depth === 'short' && state.feedNumber >= 3
          if (quickSeed !== undefined) coveredReturns = shot.side === state.cover ? coveredReturns + 1 : 0
          const next = nextFeed(nextStroke, end, to.x, points, streak, pressure, fireSmash, state.openCorner, playerX, !state.openCorner && shot.side !== state.cover)
          state = incoming = {
            ...next,
            phase: 'incoming',
            opponent,
            score,
            points,
            lastPointsDelta,
            perfectCount,
            perfectCharge,
            rally,
            stroke: nextStroke,
            streak,
            bestStreak,
            lives,
            returns,
            openCornerCount,
            fireSmashCount,
            clutchCount,
            lastBreakReason,
            cover: shot.side!,
            opponentFrom: to,
            launch: to,
            readyAt: end,
          }
          break
        }
        default:
          return state
      }
    }
    return state
  }

  return {
    get state() { return state },
    get lastSwing() { return swings.current },
    get review(): MatchReview {
      return {
        miss,
        highlight,
        score: { ...state.score },
        points: state.points,
        returns: state.returns,
        perfectCount: state.perfectCount,
        lives: state.lives,
        openCornerCount: state.openCornerCount,
        fireSmashCount: state.fireSmashCount,
        clutchCount: state.clutchCount,
        opponent,
        bestStreak: state.bestStreak,
        lastBreakReason: state.lastBreakReason,
      }
    },
    advance,
    clearNotice() {
      if (state.phase === 'incoming' && state.notice) state = { ...state, notice: undefined }
    },
    swing(at: number, side: Side, playerX: number, playerDepth = 0) {
      if (!swings.ready(at)) return state
      if (state.phase !== 'drop' && (state.phase !== 'incoming' || state.positionLesson)) advance(at, playerX)
      const result = resolveSwing(state, at, side, playerX, playerDepth)
      if (result) {
        state = result.state
        swings.record(result.swing)
      }
      return advance(at, playerX)
    },
  }
}
