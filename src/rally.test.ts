import { describe, expect, it } from 'vitest'
import { hitWindow, isPerfect, judge, perfectWindow, perfectWindowFor, timingWindowFor } from './game'
import type { Side } from './game'
import { autoDepthTarget, clutchZoneRatio, contactSpacing, fireSmashChargeMax, goodWindowFloor, guidedReceive, hasFireSmashCue, inRacketReach, isClutchTiming, isGiantShuttle, lineCallAt, makeRallyMatch, missReason,
  perfectWindowFloor, predictionFloorPoint, pressureStreakStart, rallyContact, rallyCue, rallyShuttle, rallySpeedDecay, rallySpeedFloor, rallySpeedScale,
  receiveDepth, receiverDepths, receiverPosition, receiveSpacing, receiveX, releaseAt, returnLaunchAt, serveWalkProgress, splitStepTarget, streakTimingWindows, swingRecoveryMs } from './rally'

const other = (side: Side): Side => side === 'left' ? 'right' : 'left'

describe('Phần A — Đối xứng hoàn toàn 3 làn cầu', () => {
  it('centers lane 0 at x=0 and mirrors Left (-1) and Right (+1) within singles sidelines (±2.58 m)', () => {
    expect(rallyContact(0).x).toBe(0)
    expect(receiveX(0)).toBe(0)
    expect(rallyContact(-1).x).toBe(-contactSpacing)
    expect(rallyContact(1).x).toBe(contactSpacing)
    expect(Math.abs(rallyContact(-1).x)).toBeGreaterThanOrEqual(2.18)
    expect(Math.abs(rallyContact(-1).x)).toBeLessThanOrEqual(2.25)
    expect(receiveX(-1)).toBe(-receiveSpacing)
    expect(receiveX(1)).toBe(receiveSpacing)

    // Verify predictionFloorPoint bounds for Center (|floorX| <= 0.12) and Left/Right (2.25 <= |floorX| <= 2.42)
    const match = makeRallyMatch()
    const floorsByZone: Record<-1 | 0 | 1, number[]> = { [-1]: [], 0: [], 1: [] }
    for (let stroke = 1; stroke <= 12; stroke++) {
      const cur = match.state
      const floor = predictionFloorPoint(cur)
      floorsByZone[cur.receive].push(floor.x)
      if (cur.receive === 0) {
        expect(Math.abs(floor.x)).toBeLessThanOrEqual(0.12)
      } else {
        expect(Math.sign(floor.x)).toBe(cur.receive)
        expect(Math.abs(floor.x)).toBeGreaterThanOrEqual(2.25)
        expect(Math.abs(floor.x)).toBeLessThanOrEqual(2.42)
      }
      const reply = match.swing(cur.feed.contact, cur.cover, receiveX(cur.receive))
      if (reply.phase !== 'return') throw new Error(`Expected return on stroke ${stroke}`)
      match.advance(reply.until, receiveX(cur.receive))
    }
    expect(floorsByZone[-1].length).toBeGreaterThanOrEqual(2)
    expect(floorsByZone[0].length).toBeGreaterThanOrEqual(2)
    expect(floorsByZone[1].length).toBeGreaterThanOrEqual(2)
  })

  it('uses symmetric reach windows across all 3 lanes and never penalizes Z-depth mismatch', () => {
    const match = makeRallyMatch()
    const seenDepths = new Set<number>()
    for (let stroke = 1; stroke <= 8; stroke++) {
      const incoming = match.state
      const depth = receiveDepth(incoming)
      seenDepths.add(depth)
      if (incoming.feed.start > incoming.readyAt) {
        expect(autoDepthTarget(incoming, incoming.feed.start - 1)).toBe(0)
      }
      expect(autoDepthTarget(incoming, incoming.feed.start)).toBe(depth)
      expect(autoDepthTarget(incoming, incoming.readyAt, true)).toBe(depth)

      const laneX = receiveX(incoming.receive)
      expect(receiverPosition(incoming, laneX, -depth)).toBe(true)
      expect(inRacketReach(incoming, incoming.feed.contact, laneX, -depth)).toBe(true)
      const wrongLane = receiveX(incoming.receive === 0 ? 1 : 0)
      expect(inRacketReach(incoming, incoming.feed.contact, wrongLane, depth)).toBe(false)

      const reply = match.swing(incoming.feed.contact, incoming.cover, laneX, -depth)
      if (reply.phase !== 'return') throw new Error('Expected a valid return regardless of Z-depth')
      expect(autoDepthTarget(reply, reply.shot.at + 100)).toBe(0)
      match.advance(reply.until, laneX)
    }
    expect(seenDepths.has(receiverDepths[0])).toBe(true)
    expect(seenDepths.has(receiverDepths[1])).toBe(true)
    expect(seenDepths.has(receiverDepths[2])).toBe(true)
  })

  it('salvages slightly off-lane horizontal reach symmetrically on left and right while rejecting wrong lanes', () => {
    const match = makeRallyMatch()
    const first = match.state
    for (const sign of [-1, 1] as const) {
      const stretchedX = sign * 1.05
      expect(inRacketReach(first, first.feed.contact, stretchedX, 0)).toBe(true)
      expect(rallyCue(first, first.feed.contact, stretchedX, 0)).toBe('open')
    }
    expect(inRacketReach(first, first.feed.contact, receiveX(-1), 0)).toBe(false)
    expect(inRacketReach(first, first.feed.contact, receiveX(1), 0)).toBe(false)
    const salvaged = match.swing(first.feed.contact, other(first.cover), 1.05, 0)
    if (salvaged.phase !== 'return') throw new Error('Expected stretched salvage return')
    expect(salvaged.depth).toBe('short')
    expect(salvaged.openCorner).toBe(false)
    expect(salvaged.points).toBe(1)
  })
})

describe('Phần B — Phương án A: Săn Điểm Sinh Tử Vô Tận (1 đối thủ Kiki)', () => {
  it('awards +1 for regular/covered hits, +2 for Perfect open-corner hits, and never caps at 4 points', () => {
    const match = makeRallyMatch()
    // Hit 1: regular timing into open corner -> +1
    const s1 = match.state
    const r1 = match.swing(s1.feed.contact + perfectWindow + 12, other(s1.cover), receiveX(s1.receive))
    if (r1.phase !== 'return') throw new Error('Expected return 1')
    expect(isPerfect(s1.feed, r1.shot)).toBe(false)
    expect(r1.points).toBe(1)
    expect(r1.lastPointsDelta).toBe(1)
    expect(r1.streak).toBe(1)
    expect(r1.perfectCount).toBe(0)
    match.advance(r1.until, receiveX(s1.receive))

    // Hit 2: Perfect into covered corner -> +1 (perfectCount increments, not open corner)
    const s2 = match.state
    const r2 = match.swing(s2.feed.contact, s2.cover, receiveX(s2.receive))
    if (r2.phase !== 'return') throw new Error('Expected return 2')
    expect(r2.points).toBe(2)
    expect(r2.lastPointsDelta).toBe(1)
    expect(r2.perfectCount).toBe(1)
    match.advance(r2.until, receiveX(s2.receive))

    // Hits 3..7: Perfect into open corner -> +2 each (+4 on every 3rd consecutive Perfect Fire Smash!), climbing cleanly past 4 points without ending!
    for (let i = 0; i < 5; i++) {
      const cur = match.state
      const expectedBefore = cur.points
      const rep = match.swing(cur.feed.contact, other(cur.cover), receiveX(cur.receive))
      if (rep.phase !== 'return') throw new Error(`Expected endless return at i=${i}`)
      expect(rep.openCorner).toBe(true)
      const expectedDelta = rep.fireSmash ? 4 : 2
      expect(rep.lastPointsDelta).toBe(expectedDelta)
      expect(rep.points).toBe(expectedBefore + expectedDelta)
      const next = match.advance(rep.until, receiveX(cur.receive))
      expect(next.phase).toBe('incoming')
      expect(next.opponent).toBe('kiki')
    }
    expect(match.state.points).toBe(16)
    expect(match.state.streak).toBe(7)
    expect(match.state.perfectCount).toBe(6)
    expect(match.state.phase).toBe('incoming')
  })

  it('keeps Kiki retrieving even after weak/short returns and escalates difficulty with pressure instead of ending the point', () => {
    const match = makeRallyMatch()
    for (let stroke = 1; stroke <= 6; stroke++) {
      const cur = match.state
      const earlyOffset = Math.round(timingWindowFor(cur.feed) * 0.8)
      const shortReply = match.swing(cur.feed.contact - earlyOffset, cur.cover, receiveX(cur.receive))
      if (shortReply.phase !== 'return') throw new Error(`Expected short return on stroke ${stroke}`)
      expect(shortReply.depth).toBe('short')
      const next = match.advance(shortReply.until, receiveX(cur.receive))
      // Kiki ALWAYS retrieves in endless mode (never 'winner' or 'point')
      expect(next.phase).toBe('incoming')
      expect(next.stroke).toBe(stroke + 1)
    }
  })

  it('progressively accelerates flights via rallySpeedScale, clamps at safety floor, and mixes short/lift/cross from feed 4+', () => {
    expect(rallySpeedScale(1)).toBe(1)
    expect(rallySpeedScale(2)).toBeCloseTo(rallySpeedDecay, 5)
    expect(rallySpeedScale(10)).toBe(rallySpeedFloor)
    expect(rallySpeedScale(30)).toBe(rallySpeedFloor)

    const match = makeRallyMatch()
    const returnDurations: number[] = []
    const replies = new Set<string>()
    for (let stroke = 1; stroke <= 12; stroke++) {
      const cur = match.state
      if (cur.reply) replies.add(cur.reply)
      const rep = match.swing(cur.feed.contact + 65, cur.cover, receiveX(cur.receive))
      if (rep.phase !== 'return') throw new Error(`Expected return on stroke ${stroke}`)
      returnDurations.push(rep.until - rep.shot.at)
      match.advance(rep.until, receiveX(cur.receive))
    }
    expect(returnDurations[1]).toBeLessThan(returnDurations[0])
    expect(returnDurations[5]).toBeLessThan(returnDurations[1])
    expect(returnDurations[10]).toBe(Math.round(1040 * rallySpeedFloor))
    expect(returnDurations[11]).toBe(Math.round(1040 * rallySpeedFloor))
    expect(replies.has('short')).toBe(true)
    expect(replies.has('lift')).toBe(true)
    expect(replies.has('cross')).toBe(true)
  })

  it('ends the run immediately on the first miss (sudden death) with exact miss reason', () => {
    for (const reason of ['early', 'late', 'position', 'untouched'] as const) {
      const match = makeRallyMatch()
      const first = match.state
      const { feed } = first
      const win = timingWindowFor(feed)
      if (reason === 'early') {
        match.swing(feed.contact - win - 30, 'left', receiveX(first.receive))
      } else if (reason === 'late') {
        match.advance(feed.contact + win + 20)
        match.swing(feed.contact + win + 40, 'right', receiveX(first.receive))
      } else if (reason === 'position') {
        match.swing(feed.contact, 'left', receiveX(1))
      }
      const end = match.advance(feed.contact + win + 600)
      expect(end.phase).toBe('finished')
      expect(end.lastBreakReason).toBe(reason)
      expect(match.review.lastBreakReason).toBe(reason)
      expect(missReason(match.review.miss!.drop)).toBe(reason)
      expect(match.swing(300_000, 'right', 0)).toBe(end)
    }
  })

  it('keeps timing recovery after early whiff (285 ms) and supports instant replay without positionLesson', () => {
    const match = makeRallyMatch('kiki', { teachMovement: true, instant: false })
    const initial = match.state
    expect(initial.feed.start).toBe(1520)
    expect(guidedReceive(initial)).toBe(true)
    expect(serveWalkProgress(initial, 430)).toBe(0.5)

    // Early whiff followed by rescue after exactly 285 ms
    const early = initial.feed.contact - swingRecoveryMs
    const whiff = match.swing(early, 'left', 0)
    expect(whiff.phase).toBe('incoming')
    expect(match.lastSwing).toMatchObject({ miss: 'early' })
    expect(match.swing(initial.feed.contact - 1, 'right', 0)).toBe(whiff)
    const rescued = match.swing(initial.feed.contact, initial.cover, 0)
    expect(rescued.phase).toBe('return')
    if (rescued.phase !== 'return') throw new Error('Expected rescue return')
    const second = match.advance(rescued.until, 0)
    expect(second).toMatchObject({ phase: 'incoming', receive: 1, positionLesson: 'move' })

    // Instant replay ("Chơi lại ngay"): shorter serve prep & skips positionLesson on feed 2
    const replay = makeRallyMatch('kiki', { teachMovement: false, instant: true })
    expect(replay.state.feed.start).toBe(520)
    const r1 = replay.swing(replay.state.feed.contact, replay.state.cover, 0)
    if (r1.phase !== 'return') throw new Error('Expected instant replay return 1')
    const r2State = replay.advance(r1.until, 0)
    expect(r2State).toMatchObject({ phase: 'incoming', receive: 1, positionLesson: undefined })
    expect(lineCallAt({ x: 0, y: 0, z: 6.8 })).toEqual({ end: 'near', inside: false })
    expect(lineCallAt({ x: 0, y: 0, z: 5 })).toBeUndefined()
  })

  it('returns center split-step target (0) after every valid return from Left, Center, or Right', () => {
    expect(splitStepTarget()).toBe(0)
    const match = makeRallyMatch('kiki', { teachMovement: false, instant: true })
    // Feed 1 (Center) -> Feed 2 (Right) -> Feed 3 (Left)
    for (const expectedLane of [0, 1, -1] as const) {
      const incoming = match.state
      expect(incoming.receive).toBe(expectedLane)
      const hitX = receiveX(expectedLane)
      const returned = match.swing(incoming.feed.contact, incoming.cover, hitX)
      expect(returned.phase).toBe('return')
      if (returned.phase !== 'return') throw new Error('Expected return')
      // After every valid return, Auto Split-Step targets center (0.00 m)
      expect(splitStepTarget()).toBe(0)
      match.advance(returned.until, splitStepTarget())
    }
  })

  it('delivers ~20% faster opening pace on feeds 1–3 and transitions smoothly into feed 4+', () => {
    const match = makeRallyMatch('kiki', { teachMovement: false, instant: false })
    expect(match.state.feed.start).toBeGreaterThanOrEqual(1450)
    expect(match.state.feed.start).toBeLessThanOrEqual(1600)

    const durations: number[] = []
    for (let i = 1; i <= 4; i++) {
      const cur = match.state
      durations.push(cur.feed.contact - cur.feed.start)
      const ret = match.swing(cur.feed.contact + 65, cur.cover, receiveX(cur.receive))
      if (ret.phase !== 'return') throw new Error(`Expected return on feed ${i}`)
      match.advance(ret.until, 0)
    }
    // Feed 1: 2050–2100 ms; Feed 2: ~2050–2090 ms; Feed 3: ~1690–1730 ms; Feed 4 (short): faster than feed 3
    expect(durations[0]).toBeGreaterThanOrEqual(2050)
    expect(durations[0]).toBeLessThanOrEqual(2100)
    expect(durations[1]).toBeGreaterThanOrEqual(2040)
    expect(durations[1]).toBeLessThanOrEqual(2100)
    expect(durations[2]).toBeGreaterThanOrEqual(1690)
    expect(durations[2]).toBeLessThanOrEqual(1740)
    expect(durations[3]).toBeLessThan(durations[2])
  })
})

describe('Flappy Bird + Mario Tennis — Fire Smash & Áp lực chuỗi 10+', () => {
  it('triggers Fire Smash on 3 consecutive Perfect hits, multiplies score, forces slow high lob, and resets charge on non-Perfect', () => {
    const match = makeRallyMatch('kiki', { teachMovement: false, instant: true })
    expect(fireSmashChargeMax).toBe(3)
    expect(match.state.perfectCharge).toBe(0)

    // Hit 1: Perfect (same-side cover -> +1, charge 0 -> 1)
    let cur = match.state
    let ret = match.swing(cur.feed.contact, cur.cover, receiveX(cur.receive))
    if (ret.phase !== 'return') throw new Error('Expected return 1')
    expect(ret.fireSmash).toBe(false)
    expect(ret.perfectCharge).toBe(1)
    match.advance(ret.until, 0)

    // Hit 2: Good (non-Perfect, +80ms offset) -> resets charge back to 0!
    cur = match.state
    ret = match.swing(cur.feed.contact + 80, cur.cover, receiveX(cur.receive))
    if (ret.phase !== 'return') throw new Error('Expected return 2')
    expect(ret.fireSmash).toBe(false)
    expect(ret.perfectCharge).toBe(0)
    match.advance(ret.until, 0)

    // Hits 3, 4, 5: 3 consecutive Perfect hits -> 3rd triggers Fire Smash (+4 open corner)
    for (let step = 1; step <= 3; step++) {
      cur = match.state
      expect(isGiantShuttle(cur)).toBe(false)
      const openSide = other(cur.cover)
      ret = match.swing(cur.feed.contact, openSide, receiveX(cur.receive))
      if (ret.phase !== 'return') throw new Error(`Expected return on perfect ${step}`)
      expect(isGiantShuttle(ret)).toBe(step === 3)
      expect(hasFireSmashCue(ret)).toBe(step === 2)
      if (step < 3) {
        expect(ret.fireSmash).toBe(false)
        expect(ret.perfectCharge).toBe(step)
        expect(ret.lastPointsDelta).toBe(2)
      } else {
        expect(ret.fireSmash).toBe(true)
        expect(ret.perfectCharge).toBe(0)
        expect(ret.lastPointsDelta).toBe(4)
      }
      const next = match.advance(ret.until, 0)
      if (step === 3) {
        // Forced breather lob after Fire Smash
        expect(isGiantShuttle(next)).toBe(false)
        expect(isGiantShuttle(match.review.highlight!.winner)).toBe(true)
        expect(isGiantShuttle(makeRallyMatch().state)).toBe(false)
        expect(next.phase).toBe('incoming')
        expect(next.reply).toBe('lift')
        expect(next.feed.arc).toBeGreaterThanOrEqual(6.5)
        const breatherDuration = next.feed.contact - next.feed.start
        expect(breatherDuration).toBeGreaterThan(1500)
        expect(next.readyAt).toBe(ret.until)
      }
    }
  })

  it('clears the ready cue on a whiff, an untouched drop, a Good return or a new run', () => {
    const charged = () => {
      const match = makeRallyMatch()
      for (let i = 0; i < 2; i++) {
        const { feed, receive, cover } = match.state
        const hit = match.swing(feed.contact, other(cover), receiveX(receive))
        if (hit.phase !== 'return') throw new Error('Expected a Perfect return')
        match.advance(hit.until)
      }
      expect(hasFireSmashCue(match.state)).toBe(true)
      return match
    }
    const untouched = charged()
    expect(hasFireSmashCue(untouched.advance(releaseAt(untouched.state.feed) + 1))).toBe(false)
    const whiff = charged()
    const { feed, cover, receive } = whiff.state
    expect(hasFireSmashCue(whiff.swing(feed.contact - 300, cover, receiveX(receive)))).toBe(false)
    whiff.clearNotice()
    expect(hasFireSmashCue(whiff.state)).toBe(false)
    const good = charged()
    const goodAt = good.state.feed.contact + 85
    const reply = good.swing(goodAt, good.state.cover, receiveX(good.state.receive))
    if (reply.phase !== 'return') throw new Error('Expected a Good return')
    expect(reply).toMatchObject({ phase: 'return', perfectCharge: 0, fireSmash: false })
    expect(returnLaunchAt(reply)).toBe(goodAt)
    expect(hasFireSmashCue(reply)).toBe(false)
    expect(hasFireSmashCue(makeRallyMatch().state)).toBe(false)
  })

  it('narrows Good/Perfect timing windows progressively from streak >= 10 with safe floors', () => {
    expect(streakTimingWindows(0)).toEqual({ goodWindow: hitWindow, perfectWindow })
    expect(streakTimingWindows(pressureStreakStart - 1)).toEqual({ goodWindow: hitWindow, perfectWindow })

    const at10 = streakTimingWindows(10)
    const at14 = streakTimingWindows(14)
    const at30 = streakTimingWindows(30)
    expect(at10.goodWindow).toBeLessThan(hitWindow)
    expect(at10.perfectWindow).toBeLessThan(perfectWindow)
    expect(at14.goodWindow).toBeLessThan(at10.goodWindow)
    expect(at14.perfectWindow).toBeLessThan(at10.perfectWindow)
    expect(at30.goodWindow).toBe(goodWindowFloor)
    expect(at30.perfectWindow).toBe(perfectWindowFloor)

    // Verify match feeds actually narrow windows at streak >= 10 and judge/isPerfect honor them
    const match = makeRallyMatch('kiki', { teachMovement: false, instant: true })
    for (let i = 0; i < 15; i++) {
      const cur = match.state
      if (cur.streak >= 10) {
        const expected = streakTimingWindows(cur.streak)
        expect(timingWindowFor(cur.feed)).toBe(expected.goodWindow)
        expect(perfectWindowFor(cur.feed)).toBe(expected.perfectWindow)
        // An offset just outside narrowed perfectWindow is NOT perfect even though <= 45ms
        const borderline = judge(cur.feed, cur.feed.contact + expected.perfectWindow + 2, cur.cover)
        expect(borderline.timing).toBe('hit')
        expect(isPerfect(cur.feed, borderline)).toBe(false)
      }
      // Hit with non-perfect offset (+70ms) so Fire Smash breather doesn't alter sequence
      const ret = match.swing(cur.feed.contact + 70, cur.cover, receiveX(cur.receive))
      if (ret.phase !== 'return') throw new Error(`Expected return at stroke ${i + 1}`)
      match.advance(ret.until, 0)
    }
  })

  it('unlocks flat low Drive shuttle variant only from streak >= 10 while keeping safe flight floor >= 820 ms', () => {
    const match = makeRallyMatch('kiki', { teachMovement: false, instant: true })
    let drivesBefore10 = 0
    let drivesAt10Plus = 0

    for (let i = 0; i < 18; i++) {
      const cur = match.state
      const duration = cur.feed.contact - cur.feed.start
      expect(duration).toBeGreaterThanOrEqual(820)
      if (cur.reply === 'drive') {
        if (cur.streak < pressureStreakStart) drivesBefore10++
        else {
          drivesAt10Plus++
          expect(cur.feed.arc).toBeLessThanOrEqual(1.5)
          expect(receiveDepth(cur)).toBe(0)
        }
      }
      // Hit non-perfect (+70ms) to cleanly test streak 10+ drive unlocks without breather override
      const ret = match.swing(cur.feed.contact + 70, cur.cover, receiveX(cur.receive))
      if (ret.phase !== 'return') throw new Error(`Expected return at stroke ${i + 1}`)
      match.advance(ret.until, 0)
    }

    expect(drivesBefore10).toBe(0)
    expect(drivesAt10Plus).toBeGreaterThanOrEqual(3)
  })

  it('triggers Clutch Save at the outer edge of the timing window, returns a slow high lob, resets perfectCharge, and scales with streak 10+ windows', () => {
    const match = makeRallyMatch('kiki', { teachMovement: false, instant: true })
    // Hit 1: Perfect -> builds perfectCharge to 1
    let cur = match.state
    let ret = match.swing(cur.feed.contact, cur.cover, receiveX(cur.receive))
    if (ret.phase !== 'return') throw new Error('Expected return 1')
    expect(ret.clutchSave).toBe(false)
    expect(ret.perfectCharge).toBe(1)
    match.advance(ret.until, 0)

    // Hit 2: Outer edge of timing window (90% of window) -> Clutch Save!
    cur = match.state
    const win2 = timingWindowFor(cur.feed)
    const clutchAt = cur.feed.contact + Math.round(win2 * 0.90)
    expect(isClutchTiming(cur.feed, clutchAt)).toBe(true)
    expect(isClutchTiming(cur.feed, cur.feed.contact)).toBe(false)
    expect(isClutchTiming(cur.feed, cur.feed.contact + win2 + 5)).toBe(false)

    ret = match.swing(clutchAt, other(cur.cover), receiveX(cur.receive))
    if (ret.phase !== 'return') throw new Error('Expected clutch save return')
    expect(ret.clutchSave).toBe(true)
    expect(ret.streak).toBe(2)
    expect(ret.perfectCharge).toBe(0)
    expect(ret.lastPointsDelta).toBe(1)
    expect(ret.until - ret.shot.at).toBe(Math.round(1180 * rallySpeedScale(2)))
    // High lob arc check at mid-flight
    const mid = rallyShuttle(ret, (ret.shot.at + ret.until) / 2)
    expect(mid.y).toBeGreaterThan(2.9)

    // Advance to streak 10+ and verify Clutch Save honors narrowed timing windows
    match.advance(ret.until, 0)
    for (let i = 0; i < 9; i++) {
      cur = match.state
      const r = match.swing(cur.feed.contact + 50, cur.cover, receiveX(cur.receive))
      if (r.phase !== 'return') throw new Error(`Expected return at ${i}`)
      match.advance(r.until, 0)
    }
    cur = match.state
    expect(cur.streak).toBeGreaterThanOrEqual(10)
    const narrowedWin = timingWindowFor(cur.feed)
    expect(narrowedWin).toBeLessThan(hitWindow)
    const narrowedClutchAt = cur.feed.contact - Math.round(narrowedWin * (clutchZoneRatio + 0.1))
    expect(isClutchTiming(cur.feed, narrowedClutchAt)).toBe(true)
    const clutch10 = match.swing(narrowedClutchAt, cur.cover, receiveX(cur.receive))
    if (clutch10.phase !== 'return') throw new Error('Expected clutch save at streak 10+')
    expect(clutch10.clutchSave).toBe(true)
    expect(clutch10.streak).toBe(cur.streak + 1)
  })
})
