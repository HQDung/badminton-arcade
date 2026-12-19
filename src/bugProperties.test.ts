import { afterEach, describe, expect, it, vi } from 'vitest'
import { PvpRoomEngine, type PvpSocket } from '../server/roomCore.ts'
import { pondRun } from './fishing'
import { pondStages, regionSize } from './pond.hot'
import { boostHeld, chaseCamY, grandPrixPath, pointAt, raceCamBack, raceCamClearance, raceCamHeight, raceStickControls, rockFreeAfterSplash, rockObstacles, SEA_Y, trackLength, type TrackPoint } from './grandPrix'
import { bossWarning, castFishing, fishingFightCue, releasePercent, rodX, rodY, stepFishing, weakpointX } from './fishing.hot'
import { lookTakesClick, shouldRequestLook } from './inputMode'
import { makeCourtClock } from './courtClock'
import { opponentTelegraph, scoreMultiplier, streakLightTier1, streakLightTier2, streakSignTier, streakTierLabel } from './feel'
import {
  brunoUnlockScore, brunoUnlockStreak, incomingContact, livesMax, makeRallyMatch, missedRally,
  oppositeSide, rallyCue, rallyShuttle, receiveDepth, receiverDepths, receiveX, releaseAt, rivalUnlocked,
  runGoals, type IncomingRally, type MatchReview,
} from './rally'
import { copyFor, defaultLocale } from './i18n'
import { festivalGateCameraHeight, plazaGateCameraHeight } from './walkCamera.hot'
import {
  advanceWalkRoute, blockers, cityBridge, cityGate, cityLanding, cityStreet, cityStops, coastalBalcony, constrain,
  dockSurfaceY, festivalPier, festivalWalk, festivalZ, gangwayEndX, gangwayStartX, gangwaySlope, plaza, route, shipDeck,
  shipDeckY, shipGangway, solids, walkSurfaceY, type Point, type Rect,
} from './walkmap'
import {
  advanceQuest, currentQuestStep, newQuest, questChipText, questProgress, questSteps, resetQuestIfNewDay,
  type QuestStepId,
} from './cityGame'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { attachBlockMaterial } from './blockMaterial'

// Same LCG family as makeFeeds and invariants.test.ts, so every seeded run is reproducible.
const seeded = (seed: number) => {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
}

const targetKinds = new Set(['minnow', 'puffer', 'gold'])
const fresh = { album: 0, motor: false }

describe('fixed bug property — pond lanes (f0f9123)', () => {
  it('opens deeper target lanes by area while hazards and extras keep a clear lane between targets (seed 0x10f1, 40 trials)', () => {
    const next = seeded(0x10f1)
    for (let trial = 0; trial < 40; trial++) {
      const seed = 1 + Math.floor(next() * 100000)
      const maxDeep = [-Infinity, -Infinity, -Infinity, -Infinity]

      for (let stage = 1; stage <= 16; stage++) {
        const level = pondStages[stage - 1]!
        if (level.boss || level.coast) continue
        const area = Math.floor((stage - 1) / regionSize)
        const run = pondRun(seed, fresh, stage)
        const targets = run.fish.filter((f) => !f.visitor && targetKinds.has(f.kind))
        const ys = targets.map((f) => f.y).sort((a, b) => a - b)
        expect(targets.length).toBeGreaterThanOrEqual(3)
        const shallow = ys[0]!
        const middle = ys[1]!
        const deep = ys.at(-1)!
        expect(middle).toBeGreaterThan(shallow + 30)
        expect(deep).toBeGreaterThan(middle + 30)
        for (const y of ys) {
          expect(Number.isFinite(y)).toBe(true)
          expect(y).toBeGreaterThanOrEqual(170)
          expect(y).toBeLessThanOrEqual(460)
        }
        if (ys.length === 4) {
          const extra = ys[2]!
          expect(extra).toBeGreaterThan(middle + 30)
          expect(extra).toBeLessThan(deep - 30)
        }

        const hazard = run.fish.find((f) => f.kind === level.hazard)
        if (level.hazard) {
          expect(hazard).toBeDefined()
          if (stage === 2) {
            // Tutorial bomb sits between the two puffer lanes, with clearance on both sides.
            expect(hazard!.y).toBeGreaterThan(middle + 30)
            expect(hazard!.y).toBeLessThan(deep - 30)
          } else {
            expect(hazard!.y).toBeGreaterThan(shallow + 30)
            expect(hazard!.y).toBeLessThan(middle - 30)
          }
        }

        maxDeep[area] = Math.max(maxDeep[area]!, deep)
      }

      // As the pond opens up, the deepest target lane reaches deeper early and never goes backwards.
      expect(maxDeep[1]).toBeGreaterThan(maxDeep[0])
      expect(maxDeep[2]).toBeGreaterThan(maxDeep[1])
      expect(maxDeep[3]).toBeGreaterThanOrEqual(maxDeep[2])
    }
  })
})

describe('fixed bug property — touch race controls (e393efa)', () => {
  it('steers within [-1, 1], boosts only at full up (y >= 0.8), and keeps boost while either keyboard or pad is held (seed 0x7ace, 200 trials)', () => {
    const next = seeded(0x7ace)
    const specials = [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, 0.8, 0.7999999, -0.8, 1, -1, 0]
    for (let trial = 0; trial < 200; trial++) {
      const x = trial % 17 === 0 ? specials[Math.floor(next() * specials.length)]! : next() * 6 - 3
      const y = trial % 19 === 0 ? specials[Math.floor(next() * specials.length)]! : next() * 2.4 - 0.4
      const controls = raceStickControls(x, y)
      const expectedSteer = Number.isFinite(x) ? Math.max(-1, Math.min(1, x)) : 0
      expect(Number.isFinite(controls.steer)).toBe(true)
      expect(controls.steer).toBeGreaterThanOrEqual(-1)
      expect(controls.steer).toBeLessThanOrEqual(1)
      expect(controls.steer).toBe(expectedSteer)
      expect(controls.boost).toBe(Number.isFinite(y) && y >= 0.8)
      expect(raceStickControls(x, Number.NaN).steer).toBe(expectedSteer)
      expect(raceStickControls(x, 0.8 - 1e-9).boost).toBe(false)
      expect(raceStickControls(x, 0.8).boost).toBe(true)
      expect(raceStickControls(x, Number.NaN).boost).toBe(false)

      for (const keyDown of [false, true]) {
        for (const padDown of [false, true]) {
          expect(boostHeld(keyDown, padDown)).toBe(keyDown || padDown)
        }
      }
      expect(boostHeld(false, true), 'pad boost alone must survive the keyboard sync').toBe(true)
    }
  })
})

describe('fixed bug property — race chase camera crest clearance (479e268)', () => {
  it('stays within 0.10 m below the true chair-or-crest clearance on generated tracks (0.25 m on the shipped loop), never rises above it, and treats negative distance as zero (seed 0x479e, 120 trials)', () => {
    const next = seeded(0x479e)
    // Independent oracle for a raw polyline: y is linear between vertices, so the
    // true window peak is at a window end or at a vertex inside the window.
    const truePeak = (s: number, dist: number, points: readonly TrackPoint[]) => {
      const behind = Math.max(0, dist)
      const length = trackLength(points)
      const start = s - behind
      let peak = Math.max(pointAt(start, points).y, pointAt(s, points).y)
      let walked = 0
      for (let i = 0; i < points.length; i++) {
        for (const copy of [-1, 0, 1]) {
          const at = walked + copy * length
          if (at >= start - 1e-9 && at <= s + 1e-9) peak = Math.max(peak, points[i].y)
        }
        walked += Math.hypot(points[(i + 1) % points.length].x - points[i].x, points[(i + 1) % points.length].y - points[i].y, points[(i + 1) % points.length].z - points[i].z)
      }
      return peak
    }
    for (let trial = 0; trial < 120; trial++) {
      const corners = Math.floor(next() * 4) + 3
      const points: TrackPoint[] = []
      for (let i = 0; i < corners; i++) {
        const angle = (i / corners) * Math.PI * 2
        points.push({ x: Math.cos(angle) * (8 + next() * 30), z: Math.sin(angle) * (8 + next() * 30), y: -6 + next() * 22 })
      }
      const length = trackLength(points)
      const s = next() * length
      const dist = next() * 14 - 2
      const chairY = -8 + next() * 26
      const height = 1 + next() * 3
      const clearance = 0.4 + next() * 2
      const expected = Math.max(chairY + height, truePeak(s, dist, points) + clearance)
      const cam = chaseCamY(s, dist, chairY, points, height, clearance)
      expect(cam, 'the 1 m sampled peak may sit up to 0.10 m under the true crest on these generated tracks').toBeGreaterThanOrEqual(expected - 0.10)
      expect(cam, 'the camera must not lift above the true chair-or-crest target').toBeLessThanOrEqual(expected + 1e-9)
      expect(cam).toBeGreaterThanOrEqual(chairY + height - 1e-12)
      expect(chaseCamY(s, -Math.abs(dist), chairY, points, height, clearance)).toBeCloseTo(chaseCamY(s, 0, chairY, points, height, clearance), 12)
      if (chairY >= truePeak(s, dist, points) + clearance - height) expect(cam, 'a high chair keeps the plain chair offset').toBeCloseTo(chairY + height, 9)
    }

    // The shipped loop: every seeded lap position clears the deck the camera looks across.
    const length = trackLength(grandPrixPath)
    for (let trial = 0; trial < 40; trial++) {
      const s = next() * length
      const chairY = pointAt(s).y + 0.09
      let peak = -Infinity
      for (let back = 0; back <= raceCamBack; back += 0.01) peak = Math.max(peak, pointAt(s - back).y)
      const cam = chaseCamY(s, raceCamBack, chairY)
      expect(cam).toBeGreaterThanOrEqual(chairY + raceCamHeight - 1e-9)
      expect(cam, 'the 1 m sampling stays within 0.25 m of the dense deck peak on the shipped loop').toBeGreaterThanOrEqual(Math.max(chairY + raceCamHeight, peak + raceCamClearance) - 0.25)
    }

    const flat: TrackPoint[] = [{ x: 0, z: 0, y: 2 }, { x: 10, z: 0, y: 2 }, { x: 10, z: 10, y: 2 }, { x: 0, z: 10, y: 2 }]
    expect(chaseCamY(3, raceCamBack, 2.09, flat)).toBeCloseTo(2.09 + raceCamHeight, 9)
    // A 10 m spike on a 20 m loop: a 7 m camera window behind the chair covers the peak exactly.
    const crested: TrackPoint[] = [{ x: 0, z: 0, y: 0 }, { x: 0, z: 0, y: 10 }, { x: 0, z: 0, y: 0 }]
    const sCrest = 17
    const chair = pointAt(sCrest, crested).y + 0.09
    expect(chair + raceCamHeight, 'the crest sits above the plain chair offset').toBeLessThan(10 + raceCamClearance)
    expect(raceCamBack).toBeGreaterThanOrEqual(6)
    expect(chaseCamY(sCrest, 7, chair, crested)).toBeGreaterThanOrEqual(10 + raceCamClearance - 1e-9)
  })
})

describe('fixed bug property — post-splash rock clearance (236a5d4)', () => {
  it('keeps every lap-fraction rock outside the 20 m after a splashdown and removes exactly the ones inside it (seed 0x236a, 120 trials)', () => {
    const next = seeded(0x236a)
    let removed = 0
    for (let trial = 0; trial < 120; trial++) {
      const corners = 4 + Math.floor(next() * 4)
      const points: TrackPoint[] = []
      for (let i = 0; i < corners; i++) {
        const angle = (i / corners) * Math.PI * 2
        points.push({ x: Math.cos(angle) * (20 + next() * 40), z: Math.sin(angle) * (20 + next() * 40), y: SEA_Y - 8 + next() * 24 })
      }
      const length = trackLength(points)
      const inSplash = (s: number) => pointAt(s, points).y < SEA_Y && pointAt(s - rockFreeAfterSplash, points).y >= SEA_Y
      const candidates = Array.from({ length: 11 }, (_, i) => length * (0.07 + 0.08 * i))
      const expected = candidates.filter((s) => !inSplash(s))
      const rocks = rockObstacles(points)
      for (const rock of rocks) expect(inSplash(rock.s), `rock at s=${rock.s.toFixed(1)} sits in the splash zone`).toBe(false)
      expect(rocks.map((rock) => rock.s)).toEqual(expected)
      removed += candidates.length - expected.length
    }
    expect(removed, 'the generated tracks must exercise the splash-zone filter').toBeGreaterThan(0)
  })
})

describe('fixed bug property — resting mudskippers keep facing (4171f33)', () => {
  it('changes facing only after moving more than 1e-6 and never on a resting hop (seed 0x4171, 20 trials)', () => {
    const next = seeded(0x4171)
    let idleChanges = 0
    let movingChanges = 0
    for (let trial = 0; trial < 20; trial++) {
      const stage = 17 + Math.floor(next() * 3)
      const run = pondRun(1 + Math.floor(next() * 100000), fresh, stage)
      for (let i = 0; i < 900; i++) {
        const before = run.fish.map((fish) => ({ x: fish.x, direction: fish.direction, species: fish.species }))
        stepFishing(run, 10)
        run.fish.forEach((fish, index) => {
          if (fish.species !== 'Mudskipper' || before[index].direction === fish.direction) return
          if (Math.abs(fish.x - before[index].x) < 1e-6) idleChanges++
          else movingChanges++
        })
      }
    }
    expect(idleChanges, 'a resting hop must not flip the facing').toBe(0)
    expect(movingChanges, 'the seeded runs must include real turns').toBeGreaterThan(0)
  })
})

describe('fixed bug property — boss release warning and red bar (4943f97)', () => {
  it('warns 400 ms before release, holds the bar at 100 until release, then drains it to 0 by grace (seed 0x4943, 12 trials)', () => {
    const next = seeded(0x4943)
    let warned = 0
    let drained = 0
    for (let trial = 0; trial < 12; trial++) {
      const stage = 20 + 4 * Math.floor(next() * 21)
      const run = pondRun(1 + Math.floor(next() * 100000), fresh, stage)
      const boss = run.fish[0]
      boss.offset = boss.speed = 0
      run.fish = [boss]
      const tx = weakpointX(run, boss, 320, boss.direction)
      if (tx !== 320) run.angle = Math.atan2(tx - rodX, boss.y - rodY)
      castFishing(run)
      stepFishing(run, 1000)
      expect(run.phase).toBe('fight')
      stepFishing(run, run.beatAt - run.motion)

      let firstWarn = -1
      let firstRelease = -1
      for (let i = 0; i < 1000; i++) {
        stepFishing(run, 5)
        const t = run.motion - run.beatAt
        const warning = bossWarning(run)
        if (warning && firstWarn < 0) firstWarn = t
        if (firstRelease < 0) expect(releasePercent(run), `stage ${stage} before release`).toBe(100)
        if (firstRelease < 0 && fishingFightCue(run) === 'release') firstRelease = t
        if (firstRelease >= 0) {
          expect(warning, `stage ${stage} after release`).toBe(false)
          break
        }
      }
      expect(firstWarn, `stage ${stage} must warn`).toBeGreaterThanOrEqual(0)
      expect(firstRelease).toBeGreaterThan(firstWarn)
      expect(firstRelease - firstWarn, `stage ${stage} warning length`).toBeGreaterThanOrEqual(395)
      expect(firstRelease - firstWarn, `stage ${stage} warning length`).toBeLessThanOrEqual(405)
      warned++

      let last = releasePercent(run)
      for (let i = 0; i < 80 && last > 0; i++) {
        stepFishing(run, 10)
        const percent = releasePercent(run)
        expect(percent, `stage ${stage} red bar must not rise`).toBeLessThanOrEqual(last)
        expect(bossWarning(run), `stage ${stage} warning after release`).toBe(false)
        last = percent
      }
      expect(last, `stage ${stage} red bar must empty`).toBe(0)
      drained++
    }
    expect(warned).toBe(12)
    expect(drained).toBe(12)
  })
})

describe('fixed bug property — solo scoring and Bruno unlock (d8bc5c1)', () => {
  it('keeps tier, multiplier, labels, lives, unlocks and run goals consistent with the streak and review (seed 0xd8bc, 200 trials)', () => {
    const next = seeded(0xd8bc)
    expect(livesMax).toBe(3)
    const labels = copyFor[defaultLocale].rally.tier
    for (let trial = 0; trial < 200; trial++) {
      const streak = Math.floor(next() * 41)
      const tier = streakSignTier(streak)
      const expectedTier = streak >= streakLightTier2 ? 2 : streak >= streakLightTier1 ? 1 : 0
      expect(tier).toBe(expectedTier)
      expect(scoreMultiplier(streak)).toBe(tier + 1)
      expect(streakTierLabel(streak)).toBe(labels[tier])

      const bestStreak = Math.floor(next() * 16)
      const bestScore = Math.floor(next() * 41)
      expect(rivalUnlocked('kiki', bestStreak, bestScore)).toBe(true)
      expect(rivalUnlocked('bruno', bestStreak, bestScore)).toBe(bestStreak >= brunoUnlockStreak || bestScore >= brunoUnlockScore)

      const openCornerCount = Math.floor(next() * 6)
      const fireSmashCount = Math.floor(next() * 4)
      const review = {
        score: { player: 0, opponent: 0 }, points: 0, returns: 0, perfectCount: 0, lives: 0,
        openCornerCount, fireSmashCount, clutchCount: 0, opponent: 'kiki', bestStreak,
      } satisfies MatchReview
      const goals = runGoals(review)
      expect(goals.map((goal) => goal.id)).toEqual(['corners', 'chain', 'fire'])
      for (const goal of goals) {
        expect(goal.progress).toBeGreaterThanOrEqual(0)
        expect(goal.progress).toBeLessThanOrEqual(goal.target)
        expect(goal.done).toBe(goal.progress >= goal.target)
        expect(goal.label.length).toBeGreaterThan(0)
      }
      expect(goals[0].progress).toBe(Math.min(3, openCornerCount))
      expect(goals[1].progress).toBe(Math.min(5, bestStreak))
      expect(goals[2].progress).toBe(Math.min(1, fireSmashCount))
    }

    for (const streak of [0, 1, streakLightTier1 - 1, streakLightTier1, streakLightTier1 + 1, streakLightTier2 - 1, streakLightTier2, streakLightTier2 + 1]) {
      expect(scoreMultiplier(streak)).toBe(streakSignTier(streak) + 1)
    }
    expect(rivalUnlocked('bruno', brunoUnlockStreak - 1, brunoUnlockScore - 1)).toBe(false)
    expect(rivalUnlocked('bruno', brunoUnlockStreak, 0)).toBe(true)
    expect(rivalUnlocked('bruno', 0, brunoUnlockScore)).toBe(true)
  })
})

describe('fixed bug property — lobby pointer-lock click fallback (20a2e36)', () => {
  it('requests pointer lock only on unlocked supported desktop past retryAt, and swallows a click only when a request is pending or granted (seed 0x10c, 200 trials)', () => {
    const next = seeded(0x10c)
    const modes = ['desktop', 'touch'] as const
    for (let trial = 0; trial < 200; trial++) {
      const mode = modes[Math.floor(next() * 2)]!
      const menuOpen = next() < 0.5
      const locked = next() < 0.5
      const supported = next() < 0.5
      const retryAt = Math.floor(next() * 5) * 1000
      const now = Math.floor(next() * 5) * 1000
      const expectedRequest = mode === 'desktop' && !menuOpen && !locked && supported && now >= retryAt
      const requested = shouldRequestLook(mode, menuOpen, locked, supported, retryAt, now)
      expect(requested).toBe(expectedRequest)
      if (!expectedRequest) expect(requested).toBe(false)

      const granted = requested && next() < 0.35
      const failed = requested ? !granted && next() < 0.5 : next() < 0.5
      const takesClick = lookTakesClick(granted, requested, failed)
      expect(takesClick).toBe(granted || (requested && !failed))
      if (!requested) expect(takesClick, 'no lock request means the click walks').toBe(false)
      if (requested && failed && !granted) expect(takesClick, 'a refused request must fall back to click-to-walk').toBe(false)
      if (granted) expect(takesClick).toBe(true)

      for (const g of [false, true]) {
        for (const r of [false, true]) {
          for (const f of [false, true]) {
            expect(lookTakesClick(g, r, f)).toBe(g || (r && !f))
          }
        }
      }
    }
    expect(shouldRequestLook('desktop', false, false, true, 1200, 1199)).toBe(false)
    expect(shouldRequestLook('desktop', false, false, true, 1200, 1200)).toBe(true)
    expect(shouldRequestLook('desktop', false, false, false, 0, 1000)).toBe(false)
    expect(shouldRequestLook('touch', false, false, true, 0, 1000)).toBe(false)
  })
})

const fakePvpClient = () => {
  const messages: any[] = []
  let open = true
  return {
    messages,
    socket: {
      isOpen: () => open,
      send: (raw: string) => messages.push(JSON.parse(raw)),
      close: () => { open = false },
    } as PvpSocket,
    send(engine: PvpRoomEngine, message: object) {
      engine.handleRawMessage(this.socket, JSON.stringify(message))
    },
    last(type?: string) {
      return type ? [...messages].reverse().find((m) => m.type === type) : messages.at(-1)
    },
  }
}

describe('fixed bug property — multiplayer late-press grace and effective perfect window (70bb25c)', () => {
  afterEach(() => { vi.useRealTimers() })

  it('keeps a shot live through the 120 ms grace, grades a late press as late, and reports the compensation-inclusive perfect window on every shot (seed 0x70bb, 30 trials)', () => {
    vi.useFakeTimers()
    const next = seeded(0x70bb)
    let lateTrials = 0
    let silenceTrials = 0

    for (let trial = 0; trial < 30; trial++) {
      let now = 4000 + Math.floor(next() * 2000)
      const countdownMs = Math.floor(next() * 600)
      const firstShotFlightMs = 400 + Math.floor(next() * 800)
      const baseShotFlightMs = 400 + Math.floor(next() * 800)
      const minShotFlightMs = 200 + Math.floor(next() * 400)
      const networkCompensationMs = Math.floor(next() * 141)
      const lateOffset = 5 + Math.floor(next() * 115)
      const engine = new PvpRoomEngine({
        now: () => now, countdownMs, firstShotFlightMs, baseShotFlightMs, minShotFlightMs, networkCompensationMs,
      })
      const host = fakePvpClient()
      const guest = fakePvpClient()
      host.send(engine, { type: 'create_room' })
      const code = host.last('room_created').roomCode
      guest.send(engine, { type: 'join_room', roomCode: code })
      host.send(engine, { type: 'ready', ready: true })
      guest.send(engine, { type: 'ready', ready: true })
      const first = host.last('match_start').firstShot

      const perfectWindow = (shot: any) => {
        expect(Number.isFinite(shot.perfectWindowMs)).toBe(true)
        expect(shot.perfectWindowMs).toBeGreaterThan(0)
        expect(shot.perfectWindowMs).toBeLessThanOrEqual(shot.deadlineAt - shot.contactAt)
        return shot.perfectWindowMs as number
      }

      const pw1 = perfectWindow(first)
      now = first.contactAt + pw1
      host.send(engine, { type: 'swing', shotId: 1, side: 'left', clientAt: now })
      const shot1 = guest.last('shot_result')
      expect(shot1).toMatchObject({ shotId: 1, hitter: 'host', quality: 'perfect', streak: 1 })
      const second = shot1.nextShot

      const pw2 = perfectWindow(second)
      now = second.contactAt - pw2
      guest.send(engine, { type: 'swing', shotId: 2, side: 'right', clientAt: now })
      const shot2 = host.last('shot_result')
      expect(shot2).toMatchObject({ shotId: 2, hitter: 'guest', quality: 'perfect', streak: 2 })
      const third = shot2.nextShot

      const pw3 = perfectWindow(third)
      now = third.contactAt + pw3 + 1
      host.send(engine, { type: 'swing', shotId: 3, side: 'left', clientAt: now })
      const shot3 = guest.last('shot_result')
      expect(shot3).toMatchObject({ shotId: 3, hitter: 'host', quality: 'good', streak: 3 })
      const fourth = shot3.nextShot
      expect(fourth.targetPlayer).toBe('guest')
      perfectWindow(fourth)

      const lastHitAt = now
      if (trial % 2 === 0) {
        lateTrials += 1
        now = fourth.deadlineAt + lateOffset
        vi.advanceTimersByTime(now - lastHitAt)
        // The pre-fix miss timer fired at deadline + 5 ms, so the press below was dropped.
        expect(guest.messages.filter((m) => m.type === 'match_end')).toHaveLength(0)
        guest.send(engine, { type: 'swing', shotId: 4, side: 'left', clientAt: now })
        expect(host.last('shot_result')).toMatchObject({ shotId: 4, hitter: 'guest', quality: 'late', nextShot: null, streak: 3 })
        expect(host.last('match_end')).toMatchObject({ winner: 'host', reason: 'miss' })
      } else {
        silenceTrials += 1
        now = fourth.deadlineAt + 119
        vi.advanceTimersByTime(now - lastHitAt)
        expect(host.messages.filter((m) => m.type === 'match_end')).toHaveLength(0)
        now += 1
        vi.advanceTimersByTime(1)
        expect(host.last('shot_result')).toMatchObject({ shotId: 4, hitter: 'guest', quality: 'miss', nextShot: null })
        expect(host.last('match_end')).toMatchObject({ winner: 'host', reason: 'miss' })
      }
      engine.dispose()
    }

    expect(lateTrials).toBe(15)
    expect(silenceTrials).toBe(15)
  })
})

function makeBlockPlugin() {
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine)
    const material = new StandardMaterial('block test material', scene)
    const atlas = RawTexture.CreateRGBATexture(new Uint8Array([255, 255, 255, 255]), 1, 1, scene)
    return { engine, plugin: attachBlockMaterial(material, atlas) }
  } catch (error) {
    engine.dispose()
    throw error
  }
}

describe('fixed bug property — missed-feed shuttle descent (d418442)', () => {
  it('moves post-contact shuttle z monotonically toward the landing depth without overshooting (seed 0xd418, 60 trials)', () => {
    const next = seeded(0xd418)
    const base = makeRallyMatch('kiki', { instant: true }).state
    if (base.phase !== 'incoming') throw new Error('Expected opening feed')
    const replies = ['short', 'lift', 'cross', 'drive'] as const
    const zones = [-1, 0, 1] as const
    const seenDepths = new Set<number>()

    for (let trial = 0; trial < 60; trial++) {
      const reply = replies[trial % replies.length]!
      const start = 100 + Math.floor(next() * 500)
      const flight = 700 + Math.floor(next() * 1800)
      const lessonWindow = trial % 2 === 0 ? undefined : 100 + Math.floor(next() * 90)
      const feed = {
        ...base.feed,
        start,
        contact: start + flight,
        end: start + flight,
        arc: 1.5 + next() * 4,
        lessonWindow,
      }
      const state: IncomingRally = {
        ...base,
        reply,
        receive: zones[Math.floor(next() * zones.length)]!,
        feedNumber: 1 + Math.floor(next() * 10),
        launch: { x: (next() - 0.5) * 4, y: 1.33 + next(), z: -6.4 + next() * 4.5 },
        feed,
      }
      const depth = receiveDepth(state)
      seenDepths.add(depth)
      const contact = incomingContact(state)
      const release = releaseAt(state.feed)
      const drop = missedRally(state)
      const releasePoint = rallyShuttle(state, release)

      expect(rallyShuttle(state, state.feed.contact).z).toBeCloseTo(contact.z, 10)
      expect(drop.from.x).toBeCloseTo(releasePoint.x, 10)
      expect(drop.from.y).toBeCloseTo(releasePoint.y, 10)
      expect(drop.from.z).toBeCloseTo(releasePoint.z, 10)
      expect(drop.to.z, `${reply} depth ${depth} must land ahead of the racket`).toBeGreaterThan(contact.z)

      let previousZ = contact.z
      for (let step = 0; step <= 48; step++) {
        const at = state.feed.contact + (drop.until - state.feed.contact) * step / 48
        const point = rallyShuttle(drop, at)
        expect(point.z, `${reply} depth ${depth} z at step ${step}`).toBeGreaterThanOrEqual(previousZ - 1e-9)
        expect(point.z, `${reply} depth ${depth} overshot its landing depth`).toBeLessThanOrEqual(drop.to.z + 1e-9)
        previousZ = point.z
      }
      expect(previousZ).toBeCloseTo(drop.to.z, 8)
    }

    for (const depth of receiverDepths) expect(seenDepths.has(depth)).toBe(true)
  })
})

describe('fixed bug property — opponent telegraph contact continuity (d418442)', () => {
  it('meets the neutral racket-contact pose at sinceLaunch 0 without popping on either side (seed 0x7e1e, 80 trials)', () => {
    const next = seeded(0x7e1e)
    const replies = ['drive', 'lift'] as const
    const keys = ['crouch', 'lean', 'swingOffset', 'windupLift'] as const

    for (let trial = 0; trial < 80; trial++) {
      const reply = replies[trial % replies.length]!
      const zero = opponentTelegraph(reply, 0)
      expect(zero.kind).toBe(reply)
      for (const key of keys) expect(Math.abs(zero[key]), `${reply} ${key} at contact`).toBeLessThan(1e-9)

      const epsilon = 0.0001 + next() * 0.99
      const before = opponentTelegraph(reply, -epsilon)
      const after = opponentTelegraph(reply, epsilon)
      for (const key of keys) {
        expect(Math.abs(before[key]), `${reply} ${key} ${epsilon} ms before contact`).toBeLessThan(0.01)
        expect(Math.abs(after[key]), `${reply} ${key} ${epsilon} ms after contact`).toBeLessThan(0.01)
        expect(Math.abs(after[key] - before[key]), `${reply} ${key} jumped across contact`).toBeLessThan(0.01)
      }
      expect(Math.abs(opponentTelegraph(reply, -280).swingOffset)).toBeGreaterThan(0.1)
      expect(Math.abs(opponentTelegraph(reply, 45).swingOffset)).toBeGreaterThan(0.1)
    }
  })
})

describe('fixed bug property — hidden-tab court clock (33b229b)', () => {
  it('excludes hidden intervals and gates stale input so a hidden tab never skips a live feed (seed 0xc10c, 30 trials)', () => {
    const next = seeded(0xc10c)

    for (let trial = 0; trial < 30; trial++) {
      const clock = makeCourtClock()
      let now = 100 + Math.floor(next() * 5000)
      let hiddenAt: number | undefined
      let hiddenTotal = 0
      let resumedAt = 0

      for (let event = 0; event < 12; event++) {
        now += 1 + Math.floor(next() * 500)
        const hide = next() < 0.45
        clock.setHidden(hide, now)
        if (hide) {
          if (hiddenAt === undefined) hiddenAt = now
        } else if (hiddenAt !== undefined) {
          hiddenTotal += now - hiddenAt
          hiddenAt = undefined
          resumedAt = now
        }
        expect(clock.at(now), `hidden total after event ${event}`).toBeCloseTo((hiddenAt ?? now) - hiddenTotal, 9)
        expect(clock.at(now + 250), `future court time after event ${event}`).toBeCloseTo((hiddenAt ?? now + 250) - hiddenTotal, 9)
        expect(clock.accepts(now), `input gate after event ${event}`).toBe(hiddenAt === undefined)
        if (hiddenAt !== undefined) {
          expect(clock.at(now + 250), 'time must stay frozen while hidden').toBeCloseTo(clock.at(now), 9)
        } else {
          expect(clock.accepts(resumedAt - 1)).toBe(false)
          expect(clock.accepts(resumedAt)).toBe(true)
        }

        if (event % 4 === 3) {
          const duplicateAt = now + 1 + Math.floor(next() * 50)
          clock.setHidden(hide, duplicateAt)
          now = duplicateAt
          if (hide) hiddenAt ??= now
          else if (hiddenAt !== undefined) {
            hiddenTotal += now - hiddenAt
            hiddenAt = undefined
            resumedAt = now
          }
          expect(clock.at(now), 'duplicate visibility event').toBeCloseTo((hiddenAt ?? now) - hiddenTotal, 9)
          if (!hide) expect(clock.accepts(resumedAt - 1)).toBe(false)
        }
      }

      const match = makeRallyMatch('kiki', { instant: true, quickPlaySeed: Math.floor(next() * 0xffffffff) })
      const serve = match.state
      if (serve.phase !== 'incoming') throw new Error('Expected opening feed')
      const live = makeCourtClock()
      const origin = 100 + Math.floor(next() * 1000)
      const hideWindow = serve.feed.start + (serve.feed.contact - serve.feed.start) * (0.05 + next() * 0.9)
      const liveHiddenAt = origin + hideWindow
      const hiddenFor = 5000 + Math.floor(next() * 120_000)
      const wallResumed = liveHiddenAt + hiddenFor

      live.setHidden(true, liveHiddenAt)
      expect(live.at(wallResumed) - origin, 'hidden time must not advance the rally clock').toBeCloseTo(hideWindow, 6)
      expect(live.accepts(liveHiddenAt + 100)).toBe(false)
      expect(live.accepts(wallResumed)).toBe(false)
      live.setHidden(false, wallResumed)
      expect(live.at(wallResumed) - origin).toBeCloseTo(hideWindow, 6)
      expect(live.accepts(wallResumed - 1)).toBe(false)
      expect(live.accepts(wallResumed)).toBe(true)

      const contactWall = wallResumed + (serve.feed.contact - hideWindow)
      const contactCourt = live.at(contactWall) - origin
      expect(contactCourt).toBeCloseTo(serve.feed.contact, 6)
      const state = match.advance(contactCourt, receiveX(serve.receive))
      expect(state.score).toEqual({ player: 0, opponent: 0 })
      expect(rallyCue(state, contactCourt)).toBe('precise')
      const returned = match.swing(contactCourt, oppositeSide(serve.cover), receiveX(serve.receive))
      expect(returned.phase).toBe('return')
      if (returned.phase === 'return') expect(returned.score.player).toBeGreaterThan(0)
    }
  })
})

describe('fixed bug property — BlockMaterialPlugin shader assembly (70d925a, 0c80e6b, 61de63b)', () => {
  it('keeps the vertex uniform declarations for blockTime and blockWave (0c80e6b)', () => {
    const { engine, plugin } = makeBlockPlugin()
    try {
      const uniforms = plugin.getUniforms()
      expect(uniforms.ubo?.map((uniform: { name: string }) => uniform.name)).toEqual(['blockTime', 'blockWave'])
      expect(uniforms.vertex?.match(/uniform float blockTime;/g)).toHaveLength(1)
      expect(uniforms.vertex?.match(/uniform float blockWave;/g)).toHaveLength(1)
    } finally {
      engine.dispose()
    }
  })

  it('declares blockAtlas in the fragment custom code, not getUniforms().fragment (61de63b)', () => {
    const { engine, plugin } = makeBlockPlugin()
    try {
      expect((plugin.getUniforms() as { fragment?: string }).fragment).toBeUndefined()
      expect(plugin.getCustomCode('fragment').CUSTOM_FRAGMENT_DEFINITIONS).toContain('uniform sampler2D blockAtlas;')
      const samplers: string[] = []
      plugin.getSamplers(samplers)
      expect(samplers).toEqual(['blockAtlas'])
    } finally {
      engine.dispose()
    }
  })

  it('passes world position through vBlockWorldPos and never reads vPositionW in the block fragment projection (70d925a)', () => {
    const { engine, plugin } = makeBlockPlugin()
    try {
      const vertex = plugin.getCustomCode('vertex')
      const fragment = plugin.getCustomCode('fragment')
      expect(vertex.CUSTOM_VERTEX_DEFINITIONS).toContain('varying vec3 vBlockWorldPos;')
      expect(vertex.CUSTOM_VERTEX_UPDATE_WORLDPOS).toContain('vBlockWorldPos = worldPos.xyz;')
      expect(fragment.CUSTOM_FRAGMENT_DEFINITIONS).toContain('varying vec3 vBlockWorldPos;')
      for (const plane of ['vBlockWorldPos.xz', 'vBlockWorldPos.zy', 'vBlockWorldPos.xy']) {
        expect(fragment.CUSTOM_FRAGMENT_UPDATE_DIFFUSE).toContain(plane)
      }
      expect(fragment.CUSTOM_FRAGMENT_UPDATE_DIFFUSE).toContain('length(vEyePosition.xyz - vBlockWorldPos)')
      expect(fragment.CUSTOM_FRAGMENT_UPDATE_DIFFUSE).not.toContain('vPositionW')
    } finally {
      engine.dispose()
    }
  })
})

describe('fixed bug property — blocked tap-to-walk routes stall and clear (9669eab)', () => {
  it('clears a blocked route after 0.4 s without entering solids and still finishes reachable routes (seed 0x9669, 40 blocked + 40 reachable trials)', () => {
    const next = seeded(0x9669)
    const outsideSolids = (p: Point) => solids.open.every((r) =>
      p.x <= r.x0 - 0.299 || p.x >= r.x1 + 0.299 || p.z <= r.z0 - 0.299 || p.z >= r.z1 + 0.299)
    const forecourt = { x0: plaza.x0 + 0.65, x1: plaza.x1 - 0.65, z0: 21.6, z1: 37.5 }
    const uniqueRects = solids.open.filter((r, index) => solids.open.findIndex((o) =>
      o.x0 === r.x0 && o.x1 === r.x1 && o.z0 === r.z0 && o.z1 === r.z1) === index)
    // Isolated forecourt furniture only: overlapping furniture can leave constrain inside a neighbour.
    const blockerRects = uniqueRects.filter((r) => {
      const w = r.x1 - r.x0
      const d = r.z1 - r.z0
      const cx = (r.x0 + r.x1) / 2
      const cz = (r.z0 + r.z1) / 2
      return w >= 0.15 && d >= 0.15 && w <= 3.6 && d <= 3.6
        && cx >= forecourt.x0 && cx <= forecourt.x1 && cz >= forecourt.z0 + 0.5 && cz <= forecourt.z1 - 0.5
        && uniqueRects.every((o) => o === r || o.x0 >= r.x1 + 1.1 || o.x1 <= r.x0 - 1.1
          || o.z0 >= r.z1 + 1.1 || o.z1 <= r.z0 - 1.1)
    })
    expect(blockerRects.length).toBeGreaterThan(0)

    let blockedCleared = 0
    for (let attempt = 0; attempt < 400 && blockedCleared < 40; attempt++) {
      const rect = blockerRects[Math.floor(next() * blockerRects.length)]!
      const side = Math.floor(next() * 4)
      const along = 0.2 + next() * 0.6
      const away = 0.08 + next() * 0.35
      const cx = rect.x0 + (rect.x1 - rect.x0) * along
      const cz = rect.z0 + (rect.z1 - rect.z0) * along
      const raw = side === 0 ? { x: rect.x0 - 0.3 - away, z: cz }
        : side === 1 ? { x: rect.x1 + 0.3 + away, z: cz }
          : side === 2 ? { x: cx, z: rect.z0 - 0.3 - away }
            : { x: cx, z: rect.z1 + 0.3 + away }
      const at = constrain({ ...raw }, true)
      const target = { x: (rect.x0 + rect.x1) / 2, z: (rect.z0 + rect.z1) / 2 }
      if (!outsideSolids(at) || Math.hypot(at.x - target.x, at.z - target.z) > 1.2) continue
      const walk = { waypoints: [target], blockedFor: 0 }
      const dt = 1 / 30 + next() * (1 / 8)
      let elapsed = 0
      let clearedAt: number | undefined
      for (let frame = 0; frame < 120; frame++) {
        advanceWalkRoute(at, walk, dt, true)
        elapsed += dt
        expect(outsideSolids(at), `blocked trial ${blockedCleared} entered a solid at frame ${frame}`).toBe(true)
        if (walk.waypoints.length === 0) {
          clearedAt = elapsed
          break
        }
      }
      expect(clearedAt, `blocked trial ${blockedCleared} never cleared its route`).toBeDefined()
      expect(clearedAt!, `blocked trial ${blockedCleared} stalled past the 0.4 s window`).toBeLessThanOrEqual(1.2 / 2.85 + 0.4 + dt + 1e-6)
      const stopped = { x: at.x, z: at.z }
      for (let frame = 0; frame < 5; frame++) advanceWalkRoute(at, walk, 0.1, true)
      expect({ x: at.x, z: at.z }, `blocked trial ${blockedCleared} kept moving after clearing`).toEqual(stopped)
      blockedCleared++
    }
    expect(blockedCleared).toBe(40)

    let reachable = 0
    const insideForecourt = (p: Point) => p.x >= forecourt.x0 + 0.15 && p.x <= forecourt.x1 - 0.15
      && p.z >= forecourt.z0 + 0.15 && p.z <= forecourt.z1 - 0.15
    for (let attempt = 0; attempt < 400 && reachable < 40; attempt++) {
      const from = constrain({
        x: forecourt.x0 + 0.4 + next() * (forecourt.x1 - forecourt.x0 - 0.8),
        z: forecourt.z0 + 0.4 + next() * (forecourt.z1 - forecourt.z0 - 0.8),
      }, true)
      const to = constrain({
        x: Math.max(forecourt.x0 + 0.4, Math.min(forecourt.x1 - 0.4, from.x + (next() - 0.5) * 5)),
        z: Math.max(forecourt.z0 + 0.4, Math.min(forecourt.z1 - 0.4, from.z + (next() - 0.5) * 5)),
      }, true)
      if (!insideForecourt(from) || !insideForecourt(to)) continue
      if (Math.hypot(to.x - from.x, to.z - from.z) < 0.4) continue
      const trip = { waypoints: route({ ...from }, { ...to }, true), blockedFor: 0.2 }
      if (trip.waypoints.length === 0) continue
      const at = { ...from }
      let moved = false
      for (let frame = 0; frame < 360 && trip.waypoints.length > 0; frame++) {
        const before = { x: at.x, z: at.z }
        advanceWalkRoute(at, trip, 1 / 30, true)
        expect(outsideSolids(at), `reachable trial ${reachable} entered a solid`).toBe(true)
        if (!moved && Math.hypot(at.x - before.x, at.z - before.z) > 0.01) {
          expect(trip.blockedFor, 'real progress must reset the stall timer').toBe(0)
          moved = true
        }
      }
      expect(trip.waypoints, `reachable trial ${reachable} stalled before arriving`).toHaveLength(0)
      expect(Math.hypot(at.x - to.x, at.z - to.z)).toBeLessThan(0.06)
      reachable++
    }
    expect(reachable).toBe(40)
  })
})

describe('fixed bug property — follow camera lowers under plaza and festival arches (d418442)', () => {
  it('pulls the camera to 2.15 m only while the sightline crosses a plaza or festival arch, stays continuous and unchanged outside the envelope (seed 0x6a7e, 200 trials)', () => {
    const next = seeded(0x6a7e)
    const plazaGateZ = 26.6
    const floor = 2.15
    let plazaCrossings = 0
    let festivalCrossings = 0
    let clearCases = 0
    for (let trial = 0; trial < 200; trial++) {
      const height = 1.4 + next() * 4.8
      const low = Math.min(height, floor)

      // Sightline crossing the plaza arch inside its 1.9 m half-width drops to 2.15 m.
      {
        const z = 21 + next() * 3.5
        const t = 0.15 + next() * 0.7
        const dz = (plazaGateZ - z) / t
        const sideways = (next() * 2 - 1) * 1.9
        const x = -4 + next() * 8
        const dx = (sideways - x) / t
        expect(plazaGateCameraHeight(x, z, dx, dz, height)).toBeCloseTo(low, 9)
        plazaCrossings++
      }

      // Same for the festival arch at x = -18, centred on festivalZ.
      {
        const x = -24 + next() * 4
        const t = 0.15 + next() * 0.7
        const dx = (-18 - x) / t
        const sideways = (next() * 2 - 1) * 1.9
        const z = festivalZ + (next() * 2 - 1) * 1.2
        const dz = (festivalZ + sideways - z) / t
        expect(festivalGateCameraHeight(x, z, dx, dz, height)).toBeCloseTo(low, 9)
        festivalCrossings++
      }

      // Clear sightlines stay at the requested height.
      {
        if (next() < 0.5) {
          // Both ends on the south side, at least 2.4 m before the plaza gate plane.
          const z = 20 + next() * 2.5
          const dz = (next() * 2 - 1) * 1.5
          const x = -8 + next() * 16
          const dx = (next() * 2 - 1) * 3
          expect(plazaGateCameraHeight(x, z, dx, dz, height)).toBe(height)
        } else {
          // Crossing the plaza gate plane outside the 2.7 m half-width.
          const z = 22 + next() * 2
          const t = 0.2 + next() * 0.6
          const dz = (plazaGateZ - z) / t
          const sideways = (2.9 + next() * 3) * (next() < 0.5 ? -1 : 1)
          const x = -6 + next() * 12
          const dx = (sideways - x) / t
          expect(plazaGateCameraHeight(x, z, dx, dz, height)).toBe(height)
        }
        // Festival sightline stays west of the arch plane.
        const fx = -26 + next() * 2.5
        const fdx = (next() * 2 - 1) * 2
        const fz = festivalZ + (next() * 2 - 1) * 1.2
        const fdz = (next() * 2 - 1) * 1.2
        expect(festivalGateCameraHeight(fx, fz, fdx, fdz, height)).toBe(height)
        clearCases++
      }

      // Bounds on arbitrary sightlines; no lift when the requested height is already at or below the floor.
      {
        const x = -8 + next() * 16
        const z = 18 + next() * 20
        const dx = (next() * 2 - 1) * 12
        const dz = (next() * 2 - 1) * 12
        const result = plazaGateCameraHeight(x, z, dx, dz, height)
        expect(result).toBeLessThanOrEqual(height + 1e-12)
        expect(result).toBeGreaterThanOrEqual(low - 1e-12)
        expect(plazaGateCameraHeight(x, z, dx, dz, 1.8)).toBe(1.8)

        const fx = -28 + next() * 16
        const fz = 24 + next() * 12
        const fdx = (next() * 2 - 1) * 10
        const fdz = (next() * 2 - 1) * 6
        const fresult = festivalGateCameraHeight(fx, fz, fdx, fdz, height)
        expect(fresult).toBeLessThanOrEqual(height + 1e-12)
        expect(fresult).toBeGreaterThanOrEqual(low - 1e-12)
        expect(festivalGateCameraHeight(fx, fz, fdx, fdz, 2)).toBe(2)
      }

      // Continuity: a tiny change in the camera offset changes the height only slightly.
      {
        const x = -6 + next() * 12
        const z = 21 + next() * 10
        const dx = (next() * 2 - 1) * 8
        let dz = (next() * 2 - 1) * 8
        if (Math.abs(dz) < 0.3) dz = dz < 0 ? -0.3 : 0.3
        const eps = 1e-4
        const a = plazaGateCameraHeight(x, z, dx, dz, height)
        const b = plazaGateCameraHeight(x, z, dx + eps, dz + eps, height)
        expect(Math.abs(a - b)).toBeLessThan(0.02)

        let fdx = (next() * 2 - 1) * 8
        if (Math.abs(fdx) < 0.3) fdx = fdx < 0 ? -0.3 : 0.3
        const fdz = (next() * 2 - 1) * 5
        const fz = festivalZ + (next() * 2 - 1) * 1.2
        const fa = festivalGateCameraHeight(x, fz, fdx, fdz, height)
        const fb = festivalGateCameraHeight(x, fz, fdx + eps, fdz + eps, height)
        expect(Math.abs(fa - fb)).toBeLessThan(0.02)
      }
    }
    expect(plazaCrossings).toBe(200)
    expect(festivalCrossings).toBe(200)
    expect(clearCases).toBe(200)
  })
})

describe('fixed bug property — city bridge deck height (5d87c38)', () => {
  it('returns dock height across every point of the city bridge and keeps the other dock and ship surfaces unchanged (seed 0x5d87, 200 trials)', () => {
    const next = seeded(0x5d87)
    const inside = (r: Rect, x: number, z: number) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1
    const oracle = (x: number, z: number) => {
      if (inside(shipDeck, x, z)) return shipDeckY
      if (inside(shipGangway, x, z)) {
        return Math.min(shipDeckY, dockSurfaceY + Math.max(0, x - gangwayStartX) * gangwaySlope)
      }
      if (inside(coastalBalcony, x, z) || inside(cityBridge, x, z)
        || inside(festivalWalk, x, z) || inside(festivalPier, x, z)) return dockSurfaceY
      return 0
    }
    // Deterministic anchor well clear of the festival walk and pier.
    expect(walkSurfaceY(cityBridge.x0 + 1, cityBridge.z1 - 0.1)).toBe(dockSurfaceY)

    for (let trial = 0; trial < 200; trial++) {
      const bx = cityBridge.x0 + next() * (cityBridge.x1 - cityBridge.x0)
      const bz = cityBridge.z0 + next() * (cityBridge.z1 - cityBridge.z0)
      expect(walkSurfaceY(bx, bz), `bridge point ${bx.toFixed(2)},${bz.toFixed(2)}`).toBe(dockSurfaceY)

      // Just outside the bridge over open water stays at sea level 0.
      const edgeX = next() < 0.5
        ? cityBridge.x0 + 0.5 + next() * 4.5
        : -17 + next() * 0.6
      const outsideZ = next() < 0.5
        ? cityBridge.z0 - 0.05 - next() * 2
        : cityBridge.z1 + 0.05 + next() * 2
      expect(walkSurfaceY(edgeX, outsideZ), `outside bridge ${edgeX.toFixed(2)},${outsideZ.toFixed(2)}`).toBe(0)

      const kind = Math.floor(next() * 5)
      let x: number
      let z: number
      if (kind === 0) {
        x = coastalBalcony.x0 + next() * (coastalBalcony.x1 - coastalBalcony.x0)
        z = coastalBalcony.z0 + next() * (coastalBalcony.z1 - coastalBalcony.z0)
      } else if (kind === 1) {
        x = festivalWalk.x0 + next() * (festivalWalk.x1 - festivalWalk.x0)
        z = festivalWalk.z0 + next() * (festivalWalk.z1 - festivalWalk.z0)
      } else if (kind === 2) {
        x = festivalPier.x0 + next() * (festivalPier.x1 - festivalPier.x0)
        z = festivalPier.z0 + next() * (festivalPier.z1 - festivalPier.z0)
      } else if (kind === 3) {
        x = shipDeck.x0 + next() * (shipDeck.x1 - shipDeck.x0)
        z = shipDeck.z0 + next() * (shipDeck.z1 - shipDeck.z0)
      } else {
        x = gangwayStartX + next() * (gangwayEndX - gangwayStartX)
        z = shipGangway.z0 + next() * (shipGangway.z1 - shipGangway.z0)
      }
      expect(walkSurfaceY(x, z) - oracle(x, z), `surface class ${kind} at ${x.toFixed(2)},${z.toFixed(2)}`).toBeCloseTo(0, 12)

      const rx = -60 + next() * 110
      const rz = 5 + next() * 50
      const expected = oracle(rx, rz)
      expect(walkSurfaceY(rx, rz) - expected, `random point ${rx.toFixed(2)},${rz.toFixed(2)}`).toBeCloseTo(0, 12)
      if (expected === 0) expect(walkSurfaceY(rx, rz)).toBe(0)
    }
  })
})

describe('fixed bug property — city bridge aligned with festival walk and gate (85acb76)', () => {
  it('centres the bridge on the festival walk, keeps its full width walkable, and leaves the gate rail opening clear (seed 0x85ac, 120 trials)', () => {
    const next = seeded(0x85ac)
    expect(cityBridge.z0).toBeCloseTo(festivalWalk.z0, 9)
    expect(cityBridge.z1).toBeCloseTo(festivalWalk.z1, 9)
    expect((cityBridge.z0 + cityBridge.z1) / 2).toBeCloseTo(festivalZ, 9)
    expect((festivalPier.z0 + festivalPier.z1) / 2).toBeCloseTo(festivalZ, 9)
    expect(cityBridge.x0).toBeLessThanOrEqual(cityLanding.x1)
    expect(cityBridge.x0).toBeLessThanOrEqual(festivalPier.x0)
    expect(cityBridge.x1).toBeGreaterThanOrEqual(festivalWalk.x0)
    expect(Math.min(cityBridge.z1, cityGate.z1)).toBeGreaterThan(Math.max(cityBridge.z0, cityGate.z0))
    const railX0 = plaza.x0
    const railX1 = plaza.x0 + 0.36
    const railBlocksBridge = blockers.open.some((r) => r.x0 < railX1 && r.x1 > railX0
      && r.z0 < cityBridge.z1 && r.z1 > cityBridge.z0)
    expect(railBlocksBridge).toBe(false)

    for (let trial = 0; trial < 120; trial++) {
      // The open span before the festival gate props: every strip point and centre-line point stays exact.
      const x = cityBridge.x0 + 0.05 + next() * (-19.6 - (cityBridge.x0 + 0.05))
      const z = cityBridge.z0 + next() * (cityBridge.z1 - cityBridge.z0)
      expect(constrain({ x, z }, true), `bridge strip point ${x.toFixed(2)},${z.toFixed(2)}`).toEqual({ x, z })
      expect(walkSurfaceY(x, z)).toBe(dockSurfaceY)

      const lineX = cityLanding.x1 - 0.05 + next() * (-19.6 - (cityLanding.x1 - 0.05))
      const lineZ = festivalZ + (next() * 2 - 1) * 0.8
      expect(constrain({ x: lineX, z: lineZ }, true), `bridge centre line ${lineX.toFixed(2)},${lineZ.toFixed(2)}`).toEqual({ x: lineX, z: lineZ })
    }
  })
})

describe('fixed bug property — daily quest chain uses live stops and localized steps (1b95333)', () => {
  it('advances only the current step, keeps every step mapped to a unique live stop with copy in both locales, and resets on a new day (seed 0x1b95, 60 trials)', () => {
    const next = seeded(0x1b95)
    const ids = questSteps.map((step) => step.id)
    expect(new Set(ids).size).toBe(questSteps.length)
    expect(new Set(questSteps.map((step) => step.place)).size).toBe(questSteps.length)
    for (const step of questSteps) {
      expect(cityStops, `step ${step.id}`).toHaveProperty(step.place)
      for (const text of [copyFor[defaultLocale], copyFor.vi]) {
        expect(text.city.quests[step.id], `missing copy for ${step.id}`).toBeTypeOf('string')
        expect(text.city.quests[step.id]!.trim().length).toBeGreaterThan(0)
      }
    }

    for (let trial = 0; trial < 60; trial++) {
      const day = `2026-12-${String(1 + Math.floor(next() * 27)).padStart(2, '0')}`
      let quest = newQuest(day)
      expect(quest).toEqual({ step: 0, done: false, day })
      for (let index = 0; index < questSteps.length; index++) {
        const current = questSteps[index]!
        expect(quest.step).toBe(index)
        expect(quest.done).toBe(false)
        expect(currentQuestStep(quest)).toBe(current.id)
        expect(questProgress(quest)).toBe('✓'.repeat(index) + '○'.repeat(questSteps.length - index))
        for (const text of [copyFor[defaultLocale], copyFor.vi]) {
          const chip = questChipText(quest, text)
          expect(chip, `chip for ${current.id}`).toBe(text.city.quests[current.id])
          expect(chip.trim().length).toBeGreaterThan(0)
        }

        const wrong = ids[(index + 1 + Math.floor(next() * (ids.length - 1))) % ids.length]!
        const beforeWrong = quest
        quest = advanceQuest(quest, wrong)
        expect(quest, `wrong action ${wrong} at step ${current.id}`).toBe(beforeWrong)

        const advanced = advanceQuest(quest, current.id)
        expect(advanced.step).toBe(index + 1)
        expect(advanced.done).toBe(index + 1 >= questSteps.length)
        quest = advanced

        if (next() < 0.4) {
          const beforeRepeat = quest
          quest = advanceQuest(quest, current.id)
          expect(quest, `repeat action ${current.id} after advancing`).toBe(beforeRepeat)
        }
      }
      expect(quest.done).toBe(true)
      expect(currentQuestStep(quest)).toBeUndefined()
      expect(questProgress(quest)).toBe('✓'.repeat(questSteps.length))
      for (const text of [copyFor[defaultLocale], copyFor.vi]) {
        expect(questChipText(quest, text)).toBe(text.city.questDone)
      }
      const doneState = quest
      expect(advanceQuest(quest, ids[Math.floor(next() * ids.length)]!)).toBe(doneState)

      // Same-day reset is a no-op; a new day starts at step 0.
      const partial = { step: Math.floor(next() * questSteps.length), done: false, day }
      expect(resetQuestIfNewDay(partial, day)).toBe(partial)
      const otherDay = day === '2027-01-01' ? '2027-01-02' : '2027-01-01'
      const reset = resetQuestIfNewDay(partial, otherDay)
      expect(reset).toEqual({ step: 0, done: false, day: otherDay })
    }
  })
})
