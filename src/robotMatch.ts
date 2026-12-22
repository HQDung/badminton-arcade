// Robot player for the badminton rally slice.
//
// The robot plays seeded singles rallies against the built-in rival through the
// same pure functions the court calls every frame (`makeRallyMatch`, `advance`,
// `swing`, `rallyCue`, `inRacketReach`), carrying a body that can only move as
// fast as the real receiver (`src/court.ts:1089-1095`: 0.0066 m/ms across the
// court, 0.0072 m/ms in depth, movement frozen for 165 ms while a swing plays).
// It reports the rallies a real player could not have played: a feed whose
// contact moment is out of reach, a timing ring that never lights up, a swing
// the gate silently swallows, a score that does not add up, a run that never
// ends.

import { addFinding, createReport, type Finding, type RobotReport } from './robot'
import { timingWindowFor, type Side } from './game'
import {
  autoDepthTarget, isAtReceiver, makeRallyMatch, openCornerLesson, oppositeSide, receiveDepth,
  receiveX, receiverPosition, releaseAt, rallyCue, swingRecoveryMs, type Opponent, type RallyState,
} from './rally'

/** Court receiver speed, copied from `src/court.ts:1094`. */
export const receiverSpeedX = 0.0066
/** Depth speed, copied from `src/court.ts:1095`. */
export const receiverSpeedZ = 0.0072
/** Movement freezes while the swing animation plays (`src/court.ts:1089`). */
export const swingLockMs = 165
/** Racket reach around the lane, from `src/rally.ts:435`. */
export const racketReachX = 1.25

type Body = { x: number; z: number; lockUntil: number }

const laneX = (state: RallyState) => receiveX(state.receive)
const laneZ = (state: RallyState) => autoDepthTarget(state, state.feed.start)
/** Every phase except `incoming` carries the time its segment ends. */
const untilOf = (state: RallyState) => state.phase === 'incoming' ? undefined : state.until

/**
 * The run a feed demands against the run it allows: `needed` metres outside the
 * racket reach, `available` metres of travel over the flight, and the slack
 * between them. Negative slack means the contact point cannot be reached.
 */
export function reachBudget(state: RallyState, standing: number) {
  const target = receiveX(state.receive)
  const needed = Math.max(0, Math.abs(target - standing) - racketReachX)
  const available = (state.feed.contact - state.feed.start) * receiverSpeedX
  return { needed, available, slack: available - needed }
}

/** Walk the receiver toward a target, honouring its speed and the swing lock. */
function moveBody(body: Body, targetX: number, targetZ: number, from: number, to: number) {
  const active = Math.max(0, to - Math.max(from, body.lockUntil))
  if (active <= 0) return
  const dx = targetX - body.x
  const dz = targetZ - body.z
  body.x += Math.sign(dx) * Math.min(Math.abs(dx), active * receiverSpeedX)
  body.z += Math.sign(dz) * Math.min(Math.abs(dz), active * receiverSpeedZ)
}

/** A frozen rally usually shows up as a NaN time before it shows up as a stall. */
export function stateIsFinite(state: RallyState): boolean {
  const numbers: number[] = [
    state.points, state.streak, state.lives, state.feed.start, state.feed.contact, state.feed.end,
    state.feed.originX, state.feed.arc, state.receive, state.readyAt, state.launch.x, state.launch.y,
    state.launch.z, state.opponentFrom.x, state.opponentFrom.z,
  ]
  if (state.feed.lessonWindow !== undefined) numbers.push(state.feed.lessonWindow)
  if (state.feed.perfectWindow !== undefined) numbers.push(state.feed.perfectWindow)
  if (state.phase === 'return' || state.phase === 'drop' || state.phase === 'winner' || state.phase === 'point' || state.phase === 'finished') {
    numbers.push(state.until)
  }
  if (state.phase === 'return') numbers.push(state.shot.at, state.to.x, state.to.z)
  return numbers.every((value) => Number.isFinite(value))
}

export type StrokePlan = {
  /** Milliseconds from the feed contact where the swing lands. */
  offset: number
  /** Which corner to aim at: the rival's covered side or the open one. */
  aim: 'cover' | 'open'
}

export type RivalPlan = {
  opponent: Opponent
  teachMovement?: boolean
  instant?: boolean
  quickPlaySeed?: number
  /** A split-stepping player re-centres while the shuttle flies back to the rival. */
  splitStep?: boolean
  /** Deterministic swing plan per stroke number (1-based). */
  stroke: (stroke: number, state: RallyState) => StrokePlan | 'skip'
  /** Hard stop for the loop; a clean rally is endless by design. */
  strokeCap: number
  /** True when this player is meant to lose all three lives, so the run must end. */
  mustFinish?: boolean
}

export type RallyTrace = {
  strokes: number
  points: number
  lives: number
  elapsed: number
  finished: boolean
  /** Set when the loop guard stopped a rally that is endless by design. */
  capped: boolean
  replies: Set<string>
  lanes: Set<number>
  depths: Set<number>
  cues: Set<string>
  outcomes: Set<string>
  /** Smallest (run budget - run needed) over every feed; proves the check bites. */
  minReachMargin: number
  /** Smallest (contact - last swing - recovery) over every feed. */
  minGateMargin: number
}

const emptyTrace = (): RallyTrace => ({
  strokes: 0, points: 0, lives: 0, elapsed: 0, finished: false, capped: false,
  replies: new Set(), lanes: new Set(), depths: new Set(), cues: new Set(), outcomes: new Set(),
  minReachMargin: Infinity, minGateMargin: Infinity,
})

/**
 * Plays one rally through the real state machine, reporting anything a player
 * would call broken. Returns what the robot saw so the sweep can assert
 * coverage as well as cleanliness.
 */
export function playRally(report: RobotReport, plan: RivalPlan): RallyTrace {
  const trace = emptyTrace()
  const match = makeRallyMatch(plan.opponent, {
    teachMovement: plan.teachMovement ?? false,
    instant: plan.instant ?? false,
    quickPlaySeed: plan.quickPlaySeed,
  })
  const body: Body = { x: 0, z: 0, lockUntil: 0 }
  let lastSwingAt = -Infinity
  let now = 0
  const label = `${plan.opponent}${plan.teachMovement ? '/teach' : ''}${plan.instant ? '/instant' : ''}${plan.quickPlaySeed !== undefined ? `/seed${plan.quickPlaySeed}` : ''}${plan.splitStep === false ? '/camp' : ''}`

  const fail = (kind: string, detail: string, meta?: Finding['meta']) => {
    addFinding(report, {
      robot: 'match', kind, detail: `${label}: ${detail}`,
      meta: { stroke: trace.strokes, at: Math.round(now), ...meta },
    })
  }

  let guard = 0
  while (guard++ < plan.strokeCap + 8) {
    let state = match.state
    trace.outcomes.add(state.phase)
    if (state.phase === 'finished') { trace.finished = true; break }

    // The movement tutorial parks the rally until the player stands in the lane.
    let lessonGuard = 0
    while (state.phase === 'incoming' && state.positionLesson && lessonGuard++ < 6) {
      moveBody(body, laneX(state), laneZ(state), now, now + 900)
      now += 900
      state = match.advance(now, body.x)
      trace.outcomes.add(state.phase)
    }

    if (state.phase !== 'incoming') {
      // A drop that is still playing out, or the end of the run.
      now = Math.max(now, untilOf(state) ?? now)
      state = match.advance(now, body.x)
      trace.outcomes.add(state.phase)
      if (state.phase === 'finished') { trace.finished = true; break }
      if (state.phase === 'incoming') continue
      fail('rally-stuck-phase', `the rally sat in phase ${state.phase} at ${Math.round(now)} ms`)
      break
    }

    const { feed } = state
    trace.strokes += 1
    trace.lanes.add(state.receive)
    trace.depths.add(receiveDepth(state))
    if (state.reply) trace.replies.add(state.reply)
    trace.points = state.points
    trace.lives = state.lives

    if (!stateIsFinite(state)) {
      fail('non-finite-state', `state numbers are not finite before feed ${state.feedNumber}`)
      break
    }

    // 1. The swing gate: recovery must never eat the contact moment.
    if (state.readyAt > feed.contact) {
      fail('ready-after-contact', `readyAt ${Math.round(state.readyAt)} is after contact ${Math.round(feed.contact)}`)
    }
    trace.minGateMargin = Math.min(trace.minGateMargin, feed.contact - lastSwingAt - swingRecoveryMs)
    if (lastSwingAt + swingRecoveryMs > feed.contact) {
      fail('gate-swallows-contact',
        `contact at ${Math.round(feed.contact)} lands ${Math.round(feed.contact - lastSwingAt)} ms after the last swing, inside the ${swingRecoveryMs} ms recovery`)
    }

    // 2. The timing ring must open for this feed where the rival aimed it.
    const atLane = { x: laneX(state), z: laneZ(state) }
    const window = timingWindowFor(feed)
    const cueAt = (at: number) => rallyCue(state, at, atLane.x, atLane.z)
    for (let at = feed.start - 400; at <= releaseAt(feed) + 60; at += 10) trace.cues.add(cueAt(at))
    const cueAtContact = cueAt(feed.contact)
    if (cueAtContact === 'closed') {
      fail('cue-closed-at-contact',
        `the timing ring stays closed at the contact moment (reply ${state.reply ?? 'serve'}, lane ${state.receive}, depth ${receiveDepth(state)})`)
    } else if (cueAtContact !== 'precise') {
      fail('cue-not-precise-at-contact', `the timing ring reads "${cueAtContact}" at a centred contact`)
    }
    if (cueAt(feed.contact + window + 40) !== 'closed') {
      fail('cue-open-after-window', `the timing ring is still open ${window + 40} ms after contact (window ${Math.round(window)} ms)`)
    }
    if (cueAt(releaseAt(feed) + 20) !== 'closed') {
      fail('cue-open-while-dropping', 'the timing ring is still open while the shuttle drops untouched')
    }

    // 3. Can the receiver physically get there from where it actually stands?
    //    A split-stepping player keeps walking to the centre until the feed
    //    starts; a camper stands where the last shot left them.
    if (plan.splitStep !== false) moveBody(body, 0, 0, now, feed.start)
    const standing = body.x
    if (lastSwingAt + swingLockMs > feed.start) body.lockUntil = Math.min(body.lockUntil, lastSwingAt + swingLockMs)
    moveBody(body, atLane.x, atLane.z, feed.start, feed.contact)
    const gap = Math.abs(atLane.x - body.x)
    const budget = reachBudget(state, standing)
    trace.minReachMargin = Math.min(trace.minReachMargin, budget.slack)
    if (gap > racketReachX || budget.slack < 0) {
      fail('unreachable-lane',
        `lane ${state.receive} is ${gap.toFixed(2)} m away, needing ${budget.needed.toFixed(2)} m of run in a ${Math.round(feed.contact - feed.start)} ms feed that allows ${budget.available.toFixed(2)} m`,
        { needed: Math.round(budget.needed * 100) / 100, available: Math.round(budget.available * 100) / 100 })
    }

    // 4. Swing at the planned moment, then check the rules accepted it.
    const shot = plan.stroke(trace.strokes, state)
    const pointsBefore = state.points
    const livesBefore = state.lives
    let swung: RallyState = state
    if (shot !== 'skip') {
      const at = feed.contact + shot.offset
      const side: Side = shot.aim === 'open' ? oppositeSide(state.cover) : state.cover
      now = Math.max(now, at)
      swung = match.swing(at, side, body.x, body.z)
      lastSwingAt = at
      body.lockUntil = at + swingLockMs

      if (swung.phase === 'return') {
        trace.outcomes.add('return')
        if (swung.points !== pointsBefore + (swung.lastPointsDelta ?? NaN)) {
          fail('points-mismatch', `points went ${pointsBefore} -> ${swung.points} with a delta of ${swung.lastPointsDelta}`)
        }
        if (!((swung.lastPointsDelta ?? 0) > 0)) {
          fail('points-not-earned', `a clean return earned ${swung.lastPointsDelta} points`)
        }
        if (swung.score.player !== swung.points || swung.score.opponent !== 0) {
          fail('score-out-of-sync', `the score card ${swung.score.player}/${swung.score.opponent} does not match ${swung.points} points`)
        }
        if (swung.lives !== livesBefore) {
          fail('life-lost-on-return', `a clean return changed lives ${livesBefore} -> ${swung.lives}`)
        }
        if (!(swung.until > swung.shot.at)) {
          fail('return-never-lands', `the return until ${swung.until} is not after the shot at ${swung.shot.at}`)
        }
        // The player may use the whole flight to get back to the split-step spot.
        if (plan.splitStep !== false) moveBody(body, 0, 0, swung.shot.at + swingLockMs, swung.until)
        now = Math.max(now, swung.until)
        const next = match.advance(now, body.x)
        trace.outcomes.add(next.phase)
        if (next.phase === 'finished') { trace.finished = true; break }
        if (next.phase !== 'incoming') {
          fail('return-not-answered', `a clean return left the rally in phase ${next.phase}`)
          break
        }
        if (!(next.feed.contact > next.feed.start)) {
          fail('feed-never-lands', `feed ${next.feedNumber} contact ${next.feed.contact} is not after its start ${next.feed.start}`)
        }
        if (next.feed.start < next.readyAt) {
          fail('serve-starts-in-past', `feed ${next.feedNumber} starts at ${next.feed.start}, before the swing ended at ${next.readyAt}`)
        }
        if (next.points !== swung.points) {
          fail('points-reset-between-feeds', `points fell back from ${swung.points} to ${next.points}`)
        }
        continue
      }

      if (swung.phase === 'finished') { trace.finished = true; break }
      if (shot.offset === 0 && swung.phase === 'incoming') {
        // A centred, reachable swing is the shot the ring asked for. If the
        // rules throw it away the player has no way to play the feed.
        fail('correct-swing-rejected',
          `a centred swing in lane ${state.receive} was dropped as "${match.lastSwing?.miss ?? 'no swing'}"`)
      }
    }

    // 5. The feed (or the deliberate miss) plays out and costs exactly one life.
    now = Math.max(now, releaseAt(feed) + 1)
    let dropped = match.advance(now, body.x)
    trace.outcomes.add(dropped.phase)
    if (dropped.phase === 'finished') { trace.finished = true; break }
    if (dropped.phase !== 'drop') {
      fail('feed-did-not-drop', `a feed the player let go ended in phase ${dropped.phase}`)
      break
    }
    if (dropped.lives !== livesBefore - 1) {
      fail('life-not-spent', `a missed feed changed lives ${livesBefore} -> ${dropped.lives}`)
    }
    if (!(dropped.until > dropped.shot.at)) {
      fail('drop-never-lands', `the drop until ${dropped.until} is not after its release at ${dropped.shot.at}`)
    }
    now = Math.max(now, dropped.until)
    const next = match.advance(now, body.x)
    trace.outcomes.add(next.phase)
    if (next.phase === 'finished') { trace.finished = true; break }
    if (next.phase !== 'incoming') {
      fail('no-feed-after-drop', `a lost life did not serve a new feed (phase ${next.phase})`)
      break
    }
    if (!(next.feed.start > next.readyAt)) {
      fail('serve-starts-in-past', `feed ${next.feedNumber} starts at ${next.feed.start}, before the recovery ends at ${next.readyAt}`)
    }
    if (!(next.feed.contact > next.feed.start)) {
      fail('feed-never-lands', `feed ${next.feedNumber} contact ${next.feed.contact} is not after its start ${next.feed.start}`)
    }
    body.lockUntil = now
  }

  if (!trace.finished) {
    if (trace.strokes < plan.strokeCap) {
      fail('rally-stalled', `the rally stopped moving after ${trace.strokes} strokes at ${Math.round(now)} ms`)
    } else if (plan.mustFinish) {
      fail('run-never-ends', `still rallying after ${plan.strokeCap} strokes and ${Math.round(now)} ms without a run winner`)
    } else {
      // Endless solo play has no winner by design: a clean player never loses.
      trace.capped = true
    }
  } else {
    // The finished state must absorb every later command and hold one result.
    const finished = match.state
    if (finished.phase === 'finished') {
      const later = finished.until + 5000
      if (match.advance(later, body.x) !== finished) fail('finished-not-absorbing', 'advance moved a finished run')
      if (match.swing(later, 'left', body.x) !== finished) fail('finished-not-absorbing', 'a swing moved a finished run')
      if (finished.result.scorer !== 'opponent' && finished.result.scorer !== 'player') {
        fail('no-winner', `the run ended without a scorer (${finished.result.scorer})`)
      }
      if (finished.lives !== 0) fail('winner-without-lives', `the run ended with ${finished.lives} lives left`)
    }
  }

  trace.elapsed = now
  report.trials += 1
  return trace
}

/** Deterministic pseudo-random stream so the sweep is replayable. */
export function makeRandom(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
}

/** The full sweep: clean rallies, human sloppiness, lane campers, the tutorial. */
export function runMatchRobot(): { report: RobotReport; traces: RallyTrace[] } {
  const started = Date.now()
  const report = createReport('match')
  const traces: RallyTrace[] = []

  // A player who reads the shuttle, swings on time and re-centres between
  // shots: every feed must be playable and reachable, forever.
  for (const opponent of ['kiki', 'bruno'] as const) {
    for (const instant of [false, true]) {
      for (let seed = 0; seed < 70; seed++) {
        const random = makeRandom(seed * 7919 + (opponent === 'bruno' ? 13 : 0) + (instant ? 101 : 0))
        traces.push(playRally(report, {
          opponent, instant,
          quickPlaySeed: seed % 2 === 0 ? undefined : seed,
          stroke: (stroke) => ({ offset: Math.round((random() - 0.5) * 2) * 20, aim: stroke % 3 === 0 ? 'cover' : 'open' }),
          strokeCap: 60,
        }))
      }
    }
  }
  // Human sloppiness: seeded whiffs, late taps and early stabs must resolve
  // into three lost lives and one finished run in bounded time.
  for (const opponent of ['kiki', 'bruno'] as const) {
    for (let seed = 0; seed < 40; seed++) {
      const random = makeRandom(seed * 104729 + 7)
      traces.push(playRally(report, {
        opponent, instant: true, quickPlaySeed: seed,
        stroke: () => {
          const roll = random()
          if (roll < 0.18) return 'skip'
          if (roll < 0.34) return { offset: 240 + Math.round(random() * 120), aim: 'cover' }
          if (roll < 0.42) return { offset: -260 - Math.round(random() * 100), aim: 'cover' }
          return { offset: Math.round((random() - 0.5) * 2) * 25, aim: roll > 0.7 ? 'open' : 'cover' }
        },
        strokeCap: 120, mustFinish: true,
      }))
    }
  }
  // The movement tutorial is a scripted lane lesson; it must also reach an end.
  for (const opponent of ['kiki', 'bruno'] as const) {
    for (let seed = 0; seed < 8; seed++) {
      const random = makeRandom(seed * 31 + 5)
      traces.push(playRally(report, {
        opponent, teachMovement: true, instant: true, quickPlaySeed: seed,
        stroke: (stroke) => (random() < 0.2 ? 'skip' : { offset: 0, aim: stroke % 2 === 0 ? 'open' : 'cover' }),
        strokeCap: 90, mustFinish: true,
      }))
    }
  }
  // A lane camper never walks back to the centre: the rival steers away from
  // it, so this is the hardest honest test of "reachable from where I stand".
  for (const opponent of ['kiki', 'bruno'] as const) {
    for (let seed = 0; seed < 20; seed++) {
      const random = makeRandom(seed * 65537 + 3)
      traces.push(playRally(report, {
        opponent, instant: true, quickPlaySeed: seed, splitStep: false,
        stroke: (stroke) => (random() < 0.1 ? 'skip' : { offset: Math.round((random() - 0.5) * 2) * 15, aim: stroke % 2 === 0 ? 'open' : 'cover' }),
        strokeCap: 60,
      }))
    }
  }

  report.elapsedMs = Date.now() - started
  return { report, traces }
}

/** Stroke outcomes the rally can produce, per the `RallyReturn`/`RallyDrop` union. */
export type StrokeKind =
  | 'serve' | 'lift' | 'cross' | 'short' | 'drive' | 'breather'
  | 'perfect' | 'good' | 'clutch' | 'openCorner' | 'fireSmash' | 'deep' | 'stretched'
  | 'miss-early' | 'miss-late' | 'miss-position' | 'miss-untouched'

export type GuideTrace = {
  strokes: number
  kinds: Set<StrokeKind>
  cues: Set<string>
}

/**
 * The timing ring and the guide callbacks, exercised on every stroke type the
 * game offers. The court republishes exactly these values to React
 * (`src/court.ts:760-780`), so a value that never opens or never closes is a
 * player-visible dead control.
 */
export function runGuideRobot(): { report: RobotReport; traces: GuideTrace[] } {
  const started = Date.now()
  const report = createReport('match-guide')
  const traces: GuideTrace[] = []
  const plans: {
    opponent: Opponent
    quickPlaySeed?: number
    teachMovement?: boolean
    name: string
    strokeCap?: number
    /** Stand this far off the lane before swinging (an out-of-position miss). */
    standOff?: (stroke: number) => number
    shot: (stroke: number, window: number) => StrokePlan | 'skip'
  }[] = [
    // Three perfect open-corner hits in a row charge and fire the giant shuttle,
    // which forces the rival's breather lob: perfect, openCorner, fireSmash, breather.
    { opponent: 'kiki', name: 'fire', shot: () => ({ offset: 0, aim: 'open' }) },
    // Covered perfect hits stop at 'perfect' without an open corner.
    { opponent: 'kiki', quickPlaySeed: 5, name: 'perfect', shot: () => ({ offset: 0, aim: 'cover' }) },
    // The outer edge of the window is the Clutch Save.
    { opponent: 'bruno', name: 'clutch', shot: (_n, window) => ({ offset: Math.round(window * 0.9), aim: 'cover' }) },
    // A plain Good hit: inside the window, outside the perfect window.
    { opponent: 'bruno', quickPlaySeed: 7, name: 'good', shot: () => ({ offset: 70, aim: 'open' }) },
    // Every miss path the drop can report, one per stroke.
    {
      opponent: 'kiki', name: 'misses', strokeCap: 6,
      shot: (stroke, window) => stroke % 3 === 1 ? 'skip'
        : stroke % 3 === 2 ? { offset: -400, aim: 'cover' } as const
        : { offset: Math.round(window) + 90, aim: 'cover' } as const,
    },
    // The movement + corner tutorial shows and hides the corner marker.
    { opponent: 'kiki', teachMovement: true, name: 'tutorial', shot: () => ({ offset: 0, aim: 'open' }) },
    // Slow scoring keeps the rival on its early reply cycle, which is the only
    // place the cross-court answer appears.
    { opponent: 'kiki', name: 'replies', strokeCap: 26, shot: () => ({ offset: 80, aim: 'cover' }) },
    // An out-of-position swing is the fourth miss reason.
    { opponent: 'bruno', name: 'offlane', strokeCap: 4, standOff: () => 1.5, shot: () => ({ offset: 0, aim: 'cover' }) },
    // Standing just outside the core reach but inside the racket reach is the
    // stretched salvage return, a different stroke from a clean one.
    { opponent: 'kiki', name: 'stretched', strokeCap: 6, standOff: () => 0.98, shot: () => ({ offset: 0, aim: 'open' }) },
  ]

  for (const plan of plans) {
    const trace: GuideTrace = { strokes: 0, kinds: new Set(), cues: new Set() }
    traces.push(trace)
    const match = makeRallyMatch(plan.opponent, {
      instant: true, quickPlaySeed: plan.quickPlaySeed, teachMovement: plan.teachMovement,
    })
    const body: Body = { x: 0, z: 0, lockUntil: 0 }
    let now = 0
    const fail = (kind: string, detail: string, meta?: Finding['meta']) => {
      addFinding(report, { robot: 'match-guide', kind, detail: `${plan.name}: ${detail}`, meta: { stroke: trace.strokes, ...meta } })
    }

    for (let stroke = 1; stroke <= (plan.strokeCap ?? 14); stroke++) {
      let state = match.state
      // Walk the tutorial lane lesson before the feed is live.
      let lessonGuard = 0
      while (state.phase === 'incoming' && state.positionLesson && lessonGuard++ < 6) {
        moveBody(body, laneX(state), laneZ(state), now, now + 900)
        now += 900
        state = match.advance(now, body.x)
      }
      if (state.phase === 'finished') break
      if (state.phase !== 'incoming') { now = Math.max(now, state.until ?? now); state = match.advance(now, body.x); continue }

      const { feed } = state
      trace.strokes += 1
      const window = timingWindowFor(feed)
      const z = laneZ(state)
      const x = laneX(state)

      // The ring must open on the way in and close once the window has gone.
      let firstLit = Infinity
      let lastLit = -Infinity
      for (let at = feed.start - 200; at <= releaseAt(feed) + 200; at += 8) {
        const cue = rallyCue(state, at, x, z)
        trace.cues.add(cue)
        if (cue !== 'closed') {
          firstLit = Math.min(firstLit, at)
          lastLit = Math.max(lastLit, at)
        }
      }
      if (firstLit === Infinity) {
        fail('guide-ring-never-opens', `the timing ring never lights for a ${state.reply ?? 'serve'} feed in lane ${state.receive}`)
      } else {
        if (firstLit < feed.contact - window - 8) {
          fail('guide-ring-opens-early', `the ring lit ${Math.round(feed.contact - firstLit)} ms before contact, outside the ${Math.round(window)} ms window`)
        }
        if (lastLit > feed.contact + window + 8) {
          fail('guide-ring-closes-late', `the ring stayed lit ${Math.round(lastLit - feed.contact)} ms after contact, outside the ${Math.round(window)} ms window`)
        }
        if (rallyCue(state, lastLit + 16, x, z) !== 'closed') {
          fail('guide-ring-never-closes', 'the timing ring stayed open after the window ended')
        }
      }
      if (rallyCue(state, feed.start, x, z) !== 'closed' && feed.start < feed.contact - window) {
        fail('guide-ring-open-before-window', 'the ring was already lit at the serve release')
      }

      // The guide must recognise the lane and the reach at the contact moment.
      const guide = guideFor(state, feed.contact, x, z)
      if (!guide.inPosition) fail('guide-not-in-position', `the guide does not see the player in lane ${state.receive}`)
      if (guide.adjustX) fail('guide-adjusts-a-moved-player', 'the guide still asks a player standing in the lane to move')
      if (guide.cue === 'closed') fail('guide-ring-closed-in-position', 'the ring is closed for a player standing in the lane')
      if (guideFor(state, feed.contact, x + 1.5, z).adjustX !== true) {
        fail('guide-ignores-off-lane-player', 'the guide does not ask a player 1.5 m off the lane to move')
      }
      // The corner marker opens during the lesson feed and closes by contact.
      if (state.cornerLesson && state.feed.contact - state.feed.start >= 780) {
        const early = guideFor(state, state.feed.start + 10, x, z)
        if (!early.showCorner) fail('guide-corner-never-opens', 'the open-corner marker never appeared on the lesson feed')
        if (guideFor(state, feed.contact, x, z).showCorner) fail('guide-corner-stays-open', 'the open-corner marker was still showing at contact')
      }

      const shot = plan.shot(trace.strokes, window)
      const at = shot === 'skip' ? releaseAt(feed) + 1 : feed.contact + shot.offset
      now = Math.max(now, at)
      const standX = x + (plan.standOff?.(trace.strokes) ?? 0)
      moveBody(body, standX, z, now, now)
      body.x = standX
      let swung: RallyState = state
      if (shot !== 'skip') {
        swung = match.swing(at, shot.aim === 'open' ? oppositeSide(state.cover) : state.cover, standX, body.z)
      }
      if (state.reply === 'lift' && state.stroke > 3 && feed.arc > 6.5) trace.kinds.add('breather')
      else if (state.reply) trace.kinds.add(state.reply)
      else trace.kinds.add('serve')

      if (swung.phase === 'return') {
        if (Math.abs(standX - x) > 0.95 && Math.abs(standX - x) <= 1.25) trace.kinds.add('stretched')
        if (swung.fireSmash) trace.kinds.add('fireSmash')
        if (swung.clutchSave) trace.kinds.add('clutch')
        if (swung.openCorner) trace.kinds.add('openCorner')
        if (swung.perfectCharge > 0 && !swung.openCorner && !swung.clutchSave) trace.kinds.add('perfect')
        if (swung.depth === 'short' && !swung.clutchSave) trace.kinds.add('short')
        if (swung.depth === 'deep') trace.kinds.add('deep')
        if (swung.shot.timing === 'hit' && swung.lastPointsDelta !== undefined && !swung.fireSmash && !swung.clutchSave && !swung.openCorner && swung.perfectCharge === 0) trace.kinds.add('good')
        now = Math.max(now, swung.until)
        const next = match.advance(now, body.x)
        if (next.phase === 'incoming') continue
        if (next.phase === 'finished') break
        fail('guide-return-not-answered', `a clean return left the rally in phase ${next.phase}`)
        break
      }
      // The rules rejected the swing: record which miss path it took, then let it drop.
      const reason = match.lastSwing?.miss ?? 'untouched'
      trace.kinds.add(`miss-${reason}` as StrokeKind)
      now = Math.max(now, releaseAt(feed) + 1)
      const dropped = match.advance(now, body.x)
      if (dropped.phase === 'finished') break
      if (dropped.phase !== 'drop') { fail('guide-feed-did-not-drop', `a rejected swing ended in ${dropped.phase}`); break }
      now = Math.max(now, dropped.until)
      const next = match.advance(now, body.x)
      if (next.phase === 'finished') break
      if (next.phase !== 'incoming') { fail('guide-no-feed-after-drop', `a lost life ended in ${next.phase}`); break }
    }
    report.trials += 1
  }

  report.elapsedMs = Date.now() - started
  return { report, traces }
}

/** The guide + timing callbacks the court republishes to React (`src/court.ts:760-780`). */
export function guideFor(state: RallyState, at: number, playerX: number, playerZ: number) {
  const inPosition = receiverPosition(state, playerX, playerZ)
  return {
    cue: rallyCue(state, at, playerX, playerZ),
    inPosition,
    adjustX: !isAtReceiver(state.receive, playerX),
    showCorner: openCornerLesson(state, at, inPosition),
  }
}

export { laneX, laneZ }
