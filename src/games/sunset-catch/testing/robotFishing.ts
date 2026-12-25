// Robot angler: it plays the fishing loop the way a person does.
//
// One trip is makeFishingRun -> press to cast -> the hook drops through the
// school -> the fish bites -> reel -> land, lose or miss -> recover -> press to
// cast again, until the 45 s trip clock runs out. The robot only drives the
// functions the game itself calls (castFishing, stepFishingFrame, tugRod,
// fishingFightCue, updateCatchPopups), so anything it reports is a fact about
// the game, not an artefact of the robot.
//
// What it reports:
// - a cast that never comes back to the player (stuck in cast/reel/fight/rescue),
// - a bite that never arrives after the hook sets,
// - a fight that lands without the reel meter reading full, or a meter outside
//   0..100,
// - a competent angler who cannot land a giant on some rod,
// - an input pattern that leaves a fight permanently unwinnable,
// - a catch popup that never shows, or never closes,
// - a recovery state (aim after a lost fish, an empty cast, a rescue, or the
//   end-of-trip retry) that refuses the next cast,
// - a fresh trip where early casts never catch anything.

import { makeFishingRun } from '../gameplay/fishing'
import { addCatchPopup, catchPopupActive, choosePopupPosition, createCatchPopupPool } from '../rendering/fx/catchPopup'
import { updateCatchPopups } from '../rendering/fx/catchPopup.hot'
import { addFinding, createReport, type RobotReport } from '../../../robot'
import {
  castFishing, fishingFightCue, fishingHeight, fishingLandingPercent, fishingMeterPercent, fishingWidth,
  rodX, stepFishingFrame, tugRod, waterline,
  type CatchKind, type FishingRun, type FestivalProgress, type Rod, type Spot,
} from '../gameplay/fishing.hot'

export const robotName = 'fishing'

/** Frame slice the robot feeds the game loop, in milliseconds (a 60 Hz frame). */
export const robotFrameMs = 16
/** Simulated milliseconds one cast may take before the robot calls it stalled. */
export const robotCastBudgetMs = 25_000
/** Simulated milliseconds the robot waits for the bite cue after the hook sets. */
export const robotBiteBudgetMs = 3_000
/** Popup lifetime the game promises in catchPopup.ts. */
export const robotPopupMs = 900

export type FishingSetup = { spot: Spot; rod: Rod; festival: FestivalProgress }

export type FishingSweep = {
  setups?: readonly FishingSetup[]
  seeds?: readonly number[]
  /** Casts the robot tries per trip before it starts a fresh one. */
  castsPerTrip?: number
  /** Frames each fight input pattern is held before the robot tries to recover. */
  patternFrames?: number
}

const fishKinds: readonly CatchKind[] = ['minnow', 'puffer', 'gold', 'grouper', 'balloon', 'tuna', 'shark', 'whale']
const junkKinds: readonly CatchKind[] = ['boot', 'can', 'tire', 'bomb', 'shield']
const giantKinds: readonly CatchKind[] = ['grouper', 'balloon', 'tuna', 'shark', 'whale']

export type CastOutcome = 'landed' | 'junk' | 'lost' | 'miss' | 'blocked'

export type FishingSweepStats = {
  trips: number
  casts: number
  landed: number
  junk: number
  lost: number
  misses: number
  blocked: number
  fights: number
  popups: number
  /** Casts needed for the first fish of a fresh trip, per spot/rod/album. */
  firstCatch: Record<string, number>
  bySetup: Record<string, number>
}

function emptyStats(): FishingSweepStats {
  return { trips: 0, casts: 0, landed: 0, junk: 0, lost: 0, misses: 0, blocked: 0, fights: 0, popups: 0,
    firstCatch: {}, bySetup: {} }
}

// A function boundary stops control-flow narrowing: the step can move the phase
// anywhere, even though the loop guard above already ruled some states out.
function phaseOf(run: FishingRun): FishingRun['phase'] {
  return run.phase
}

export function fishCount(run: FishingRun): number {
  let n = 0
  for (const kind of fishKinds) n += run.count[kind]
  return n
}

export function junkCount(run: FishingRun): number {
  let n = 0
  for (const kind of junkKinds) n += run.count[kind]
  return n
}

/** Every spot the Pond menu offers, with the rods the festival can unlock. */
export const fishingSetups: readonly FishingSetup[] = [
  { spot: 'sea', rod: 'bamboo', festival: { motor: false, album: 0 } },
  { spot: 'sea', rod: 'motor', festival: { motor: true, album: 31 } },
  { spot: 'sea', rod: 'precision', festival: { motor: true, album: 31 } },
  { spot: 'pond', rod: 'bamboo', festival: { motor: false, album: 0 } },
  { spot: 'pond', rod: 'motor', festival: { motor: true, album: 31 } },
  { spot: 'pond', rod: 'precision', festival: { motor: true, album: 31 } },
  { spot: 'river', rod: 'bamboo', festival: { motor: true, album: 9 } },
  { spot: 'river', rod: 'motor', festival: { motor: true, album: 31 } },
  { spot: 'river', rod: 'precision', festival: { motor: true, album: 31 } },
  { spot: 'night', rod: 'bamboo', festival: { motor: false, album: 0 } },
  { spot: 'night', rod: 'motor', festival: { motor: true, album: 31 } },
  { spot: 'night', rod: 'precision', festival: { motor: true, album: 31 } },
]

const defaultSeeds = [11, 4021, 90210, 7, 808, 1234] as const

export function setupKey(setup: FishingSetup) {
  return `${setup.spot}/${setup.rod}/album${setup.festival.album}`
}

/**
 * One trip of the loop. Returns when the trip clock runs out, the robot has
 * banked `castsPerTrip` casts, or the run stalls (which is itself reported).
 */
function playTrip(setup: FishingSetup, seed: number, castsPerTrip: number, report: RobotReport, stats: FishingSweepStats): void {
  const run = makeFishingRun(seed, setup.festival, setup.spot, setup.rod)
  const popups = createCatchPopupPool()
  const popupTop = waterline + 12
  const popupBottom = fishingHeight - 12
  const key = setupKey(setup)
  stats.trips++
  stats.bySetup[key] = (stats.bySetup[key] ?? 0) + 1

  // Deterministic human slop: 2..4 frames (32..64 ms) to react to a cue. That is
  // well inside the 200 ms release grace, so this stays a competent angler.
  let randomState = (Math.imul(seed >>> 0, 2246822519) ^ 0x9e3779b9) >>> 0
  const random = () => {
    randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0
    return randomState / 2 ** 32
  }

  let fingerDown = false
  let reactionLeft = 0
  let previousFeedbackAt = -Infinity
  let popupScore = 0

  let castOpen = false
  let castMs = 0
  let castFish = 0
  let castJunk = 0
  let castFeedback = ''
  let biteMs = 0
  let sawFight = false
  let castsHere = 0
  let firstCatchAt = -1

  function note(kind: string, detail: string, meta?: Record<string, string | number>) {
    addFinding(report, { robot: robotName, kind, detail, meta })
  }

  function press() {
    // Mirrors SunsetCatch.press(): rescue tugs, aim casts, otherwise only hold.
    if (run.phase === 'rescue') {
      tugRod(run)
      run.held = true
      return
    }
    if (run.phase === 'aim') {
      castFish = fishCount(run)
      castJunk = junkCount(run)
      if (castFishing(run)) {
        castOpen = true
        castMs = 0
        biteMs = 0
        sawFight = false
        castsHere++
        stats.casts++
      } else if (run.elapsed < run.limit) {
        note('cast-rejected',
          `${key} seed ${seed}: aim with ${Math.round(run.limit - run.elapsed)} ms left refused castFishing()`,
          { elapsed: Math.round(run.elapsed), limit: run.limit })
      }
    }
    run.held = run.phase === 'cast' || run.phase === 'fight'
  }

  function release() {
    if (run.held && run.phase === 'fight') run.releasedAt = run.motion
    run.held = false
  }

  function wantFingerDown(): boolean {
    switch (run.phase) {
      case 'aim': return !fingerDown // lift, then press to cast
      case 'cast':
      case 'reel':
      case 'rescue': return true
      case 'fight': return fishingFightCue(run) !== 'release'
      default: return false
    }
  }

  function classify(): CastOutcome {
    if (fishCount(run) > castFish) return 'landed'
    if (junkCount(run) > castJunk) return 'junk'
    if (castFeedback === 'splash' || castFeedback === 'escaped' || castFeedback === 'octopus') return 'lost'
    if (castFeedback === 'bomb' || castFeedback === 'armor' || castFeedback === 'sting' ||
        castFeedback === 'decoy' || castFeedback === 'lid') return 'blocked'
    return 'miss'
  }

  const maxFrames = Math.ceil((castsPerTrip + 2) * robotCastBudgetMs / robotFrameMs)
  for (let frame = 0; frame < maxFrames; frame++) {
    if (run.phase === 'done' || castsHere >= castsPerTrip) break

    // The renderer keeps the popup pool ticking every frame.
    updateCatchPopups(popups, run.motion, false)
    for (const slot of popups) {
      if (slot.active && run.motion - slot.started >= robotPopupMs) {
        note('popup-stuck',
          `${key} seed ${seed}: catch popup from ${slot.started} ms still active ${Math.round(run.motion - slot.started)} ms later`,
          { age: Math.round(run.motion - slot.started) })
      }
    }

    // A new catch feeds a popup exactly like SunsetCatch does.
    if (run.feedbackAt !== previousFeedbackAt) {
      previousFeedbackAt = run.feedbackAt
      const kind = run.lastCatch
      if (kind && run.lastSize > 0 && run.score > popupScore && (run.feedback === kind || run.feedback === 'pearl')) {
        const position = choosePopupPosition(popups, run.motion, fishingWidth, popupTop, popupBottom, [])
        addCatchPopup(popups, {
          kind, cm: run.lastSize, points: run.score - popupScore, previousRecordCm: 0,
          rarity: kind === 'gold' ? 'rare' : 'common', locale: 'en',
          labels: { record: 'NEW RECORD', cm: 'cm', kg: 'kg' },
          now: run.motion, x: position.x, y: position.y,
        })
        stats.popups++
        const started = run.motion
        if (!Number.isFinite(position.x) || !Number.isFinite(position.y)) {
          note('popup-out-of-bounds', `${key} seed ${seed}: catch popup placed at (${position.x}, ${position.y})`)
        } else if (position.x < 0 || position.x > fishingWidth || position.y < popupTop || position.y > popupBottom) {
          note('popup-out-of-bounds',
            `${key} seed ${seed}: catch popup placed at (${position.x}, ${position.y}) outside the water band ${popupTop}..${popupBottom}`)
        }
        if (!popups.some(slot => slot.active && slot.started === started)) {
          note('popup-not-shown', `${key} seed ${seed}: catch at ${started} ms left every popup slot idle`)
        }
        if (!catchPopupActive(run.feedbackAt, run.feedbackAt, started, started)) {
          note('popup-closed-immediately', `${key} seed ${seed}: catch popup at ${started} ms was never visible`)
        }
        if (catchPopupActive(run.feedbackAt, run.feedbackAt, started + robotPopupMs, started)) {
          note('popup-never-closes', `${key} seed ${seed}: catch popup from ${started} ms outlived its ${robotPopupMs} ms window`)
        }
      }
      popupScore = run.score
    }

    // React to the cue with a couple of frames of human delay.
    const desired = wantFingerDown()
    if (desired !== fingerDown) {
      if (reactionLeft <= 0) reactionLeft = 2 + Math.floor(random() * 3)
      reactionLeft--
      if (reactionLeft <= 0) {
        reactionLeft = 0
        if (desired) press()
        else release()
        fingerDown = desired
      }
    } else reactionLeft = 0

    stepFishingFrame(run, robotFrameMs)
    // Read once through a call: the loop guard narrows run.phase, the step does not.
    const after = phaseOf(run)

    if (!castOpen) {
      if (run.phase === 'aim' && run.elapsed >= run.limit) {
        // The trip clock ran out while idle: the game should have ended the trip.
        note('trip-lingers-after-clock',
          `${key} seed ${seed}: still aiming at ${Math.round(run.elapsed)} / ${Math.round(run.limit)} ms`)
      }
      continue
    }

    castMs += robotFrameMs
    if (run.feedbackAt !== -Infinity) castFeedback = String(run.feedback ?? '')

    if (after === 'fight') {
      if (!sawFight) {
        sawFight = true
        stats.fights++
      }
      const meter = fishingMeterPercent(run)
      if (!Number.isFinite(meter) || meter < 0 || meter > 100) {
        note('meter-out-of-range',
          `${key} seed ${seed}: reel meter read ${meter} during the fight`,
          { meter, beats: run.beats, cleanBeats: run.cleanBeats })
      }
      if (fishingFightCue(run) === 'bite') {
        biteMs += robotFrameMs
        if (biteMs > robotBiteBudgetMs) {
          note('bite-never-arrives',
            `${key} seed ${seed}: hooked fish never bit (${Math.round(biteMs)} ms of hold without a cue)`,
            { beatIn: Math.round(run.beatAt - run.motion) })
          castOpen = false
          castsHere = castsPerTrip
        }
      } else biteMs = 0
    } else if (after === 'land') {
      // A landed fish owes the player a full meter: landing needs both the line
      // and the rhythm bars maxed, so anything below 100 means the meter lies.
      const percent = fishingLandingPercent(run)
      if (percent !== 100) {
        note('meter-short-of-full',
          `${key} seed ${seed}: fish landed with the reel meter at ${percent}%`,
          { percent, cleanBeats: run.cleanBeats, pulled: Math.round(run.pulled) })
      }
    }

    if (after === 'aim' || after === 'done') {
      const outcome = classify()
      if (outcome === 'landed') {
        stats.landed++
        if (firstCatchAt < 0) firstCatchAt = castsHere
      } else if (outcome === 'junk') stats.junk++
      else if (outcome === 'lost') stats.lost++
      else if (outcome === 'blocked') stats.blocked++
      else stats.misses++
      if (outcome === 'lost' && !sawFight) {
        // Losing a fish with no fight at all means a beat was never offered.
        note('lost-without-bite', `${key} seed ${seed}: fish was lost without a single bite cue`)
      }
      castOpen = false
    } else if (castMs > robotCastBudgetMs) {
      note('cast-never-resolves',
        `${key} seed ${seed}: cast stuck in '${after}' for ${Math.round(castMs)} ms (distance ${Math.round(run.distance)}, held ${run.held})`,
        { phase: after, caught: run.caught?.kind ?? 'none', elapsed: Math.round(run.elapsed) })
      castOpen = false
      castsHere = castsPerTrip
    }
  }

  // A new trip must hand a new player a fish quickly. Only judge trips that
  // actually got to spend the whole window.
  const window = Math.min(3, castsPerTrip)
  const judged = castsHere >= window
  if (judged && (firstCatchAt < 0 || firstCatchAt > window)) {
    note('first-catch-never-lands',
      `${key} seed ${seed}: no fish landed in the first ${window} casts of a fresh trip (${castsHere} casts, ${Math.round(run.elapsed)} ms used)`,
      { castsTried: castsHere, firstCatchAt })
  }
  if (judged) {
    const bestFirst = firstCatchAt < 0 ? Infinity : firstCatchAt
    stats.firstCatch[key] = Math.min(stats.firstCatch[key] ?? Infinity, bestFirst)
  }

  // The trip is over: the retry button must hand the player a fresh, castable run.
  const retry = makeFishingRun(run.seed, setup.festival, setup.spot, setup.rod)
  if (!castFishing(retry)) {
    addFinding(report, { robot: robotName, kind: 'retry-blocked',
      detail: `${key} seed ${seed}: a fresh trip from the retry path refused its first cast`,
      meta: { phase: retry.phase, elapsed: Math.round(retry.elapsed) } })
  }
}

/**
 * The reel meter has to be fillable from a plain fight, and no input pattern may
 * leave the fight unwinnable. `competent` holds through the pull and lets go on
 * the release cue; the others are the ways a player can be wrong.
 */
export type FightPattern = 'competent' | 'inverted' | 'hold' | 'mash' | 'idle'

export const fightPatterns: readonly FightPattern[] = ['competent', 'inverted', 'hold', 'mash', 'idle']

export type FightProbe = {
  setup: FishingSetup
  seed: number
  kind: CatchKind
  pattern: FightPattern
  /** The forced giant was actually hooked and the fight started. */
  hooked: boolean
  /** The fish came ashore for the player. */
  landed: boolean
  /** The fish was lost (splash/escape) after the pattern. */
  lost: boolean
  /** A competent angler finished the fight after the pattern ran. */
  recovered: boolean
  frames: number
  /** Highest meter reading seen while the pattern was applied. */
  meter: number
}

function patternHolds(pattern: FightPattern, run: FishingRun, frame: number): boolean {
  switch (pattern) {
    case 'competent': return fishingFightCue(run) !== 'release'
    case 'inverted': return fishingFightCue(run) === 'release'
    case 'hold': return true
    case 'mash': return frame % 2 === 0
    case 'idle': return false
  }
}

/** Drives one forced fight with one input pattern, then tries to recover. */
export function probeFight(setup: FishingSetup, seed: number, kind: CatchKind, pattern: FightPattern, patternFrames = 600): FightProbe {
  const run = makeFishingRun(seed, setup.festival, setup.spot, setup.rod)
  run.count.minnow = 1 // giants are only available after the first fish
  run.fish = [{ kind, cm: 60, readyAt: 0, x: rodX, y: 205, span: 0, offset: 0, speed: 0, direction: 1 }]
  run.angle = 0
  const probe: FightProbe = { setup, seed, kind, pattern, hooked: false, landed: false, lost: false,
    recovered: false, frames: 0, meter: 0 }
  const landedBy = () => fishCount(run) > 1 || run.phase === 'land' || run.phase === 'celebrate'
  const resolved = () => landedBy() || run.phase === 'aim' || run.phase === 'done'

  castFishing(run)
  for (let frame = 0; frame < 400; frame++) {
    run.held = true
    stepFishingFrame(run, robotFrameMs)
    if (run.phase === 'fight') {
      probe.hooked = true
      break
    }
    if (run.phase === 'aim' || run.phase === 'done') break
  }
  if (!probe.hooked) return probe

  for (let frame = 0; frame < patternFrames && !resolved(); frame++) {
    run.held = patternHolds(pattern, run, frame)
    stepFishingFrame(run, robotFrameMs)
    const meter = fishingMeterPercent(run)
    if (Number.isFinite(meter)) probe.meter = Math.max(probe.meter, meter)
    probe.frames++
  }

  // A competent angler must be able to finish whatever the pattern left behind.
  let recovered = resolved()
  for (let frame = 0; frame < 1200 && !recovered; frame++) {
    run.held = fishingFightCue(run) !== 'release'
    stepFishingFrame(run, robotFrameMs)
    recovered = resolved()
  }
  probe.landed = landedBy()
  probe.lost = !probe.landed && recovered
  probe.recovered = recovered
  return probe
}

function sweepFights(setup: FishingSetup, seed: number, pattern: FightPattern, patternFrames: number,
  report: RobotReport, stats: FishingSweepStats): void {
  for (const kind of giantKinds) {
    const probe = probeFight(setup, seed, kind, pattern, patternFrames)
    const key = setupKey(setup)
    if (!probe.hooked) {
      addFinding(report, { robot: robotName, kind: 'giant-never-hooks',
        detail: `${key} seed ${seed}: a ${kind} sitting under the rod never took the hook`,
        meta: { pattern } })
      continue
    }
    if (pattern === 'competent' && !probe.landed) {
      addFinding(report, { robot: robotName, kind: 'competent-cannot-land',
        detail: `${key} seed ${seed}: holding the pull and releasing on the cue never landed the ${kind}`,
        meta: { frames: probe.frames, meter: probe.meter, recovered: Number(probe.recovered) } })
    }
    if (!probe.recovered) {
      addFinding(report, { robot: robotName, kind: 'fight-unrecoverable',
        detail: `${key} seed ${seed}: after '${pattern}' input the ${kind} neither landed nor got away; no input finishes it`,
        meta: { frames: probe.frames, meter: probe.meter } })
    }
    if (!Number.isFinite(probe.meter) || probe.meter < 0 || probe.meter > 100) {
      addFinding(report, { robot: robotName, kind: 'meter-out-of-range',
        detail: `${key} seed ${seed}: reel meter read ${probe.meter} during the ${pattern} fight for a ${kind}`,
        meta: { meter: probe.meter, pattern } })
    }
    stats.fights++
  }
}

export type FishingRobotResult = { report: RobotReport; stats: FishingSweepStats }

/**
 * The whole sweep: trips across every spot and rod, then the fight input
 * patterns on every giant. One call, one report.
 */
export function sweepFishing(options: FishingSweep = {}): FishingRobotResult {
  const started = Date.now()
  const setups = options.setups ?? fishingSetups
  const seeds = options.seeds ?? defaultSeeds
  const castsPerTrip = options.castsPerTrip ?? 8
  const patternFrames = options.patternFrames ?? 600
  const report = createReport(robotName)
  const stats = emptyStats()
  for (const setup of setups) {
    for (const seed of seeds) playTrip(setup, seed, castsPerTrip, report, stats)
  }
  // Fights are rare inside a trip, so hammer them directly on every rod.
  const fightSetups = setups.filter(setup => setup.rod !== 'bamboo' || setup.spot === 'sea')
  for (const setup of fightSetups) {
    for (const seed of seeds.slice(0, 3)) {
      for (const pattern of fightPatterns) sweepFights(setup, seed, pattern, patternFrames, report, stats)
    }
  }
  report.trials = stats.casts
  report.elapsedMs = Date.now() - started
  return { report, stats }
}

/** Runs the sweep and returns the report the test asserts on. */
export function runFishingRobot(options: FishingSweep = {}): RobotReport {
  return sweepFishing(options).report
}
