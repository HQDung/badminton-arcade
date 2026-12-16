import { describe, expect, it } from 'vitest'
import {
  buyChairPart,
  checkDailyChallenge,
  createCupStandings,
  cupOverallPlace,
  dailyChallengeFor,
  defaultChairParts,
  defaultRacePrefs,
  defaultRaceProgress,
  FESTIVAL_CUP_RACES,
  isRaceExtraKey,
  parseChairParts,
  parseDailyState,
  parseGhostRun,
  parseRacePrefs,
  parseRaceProgress,
  recordCupRace,
  recordCupWin,
  sampleGhostAt,
  serializeChairParts,
  serializeGhostRun,
  serializeRacePrefs,
  serializeRaceProgress,
  toggleChairPart,
} from './raceModes'

describe('Wheelchair Race modes, cup, ghost, daily & shop (K5)', () => {
  it('computes Festival Cup variants, points, and overall standings', () => {
    expect(FESTIVAL_CUP_RACES.map((r) => r.variant)).toEqual(['dawn', 'lanternNight', 'seaBreeze'])
    expect(FESTIVAL_CUP_RACES[1].nightLighting).toBe(true)
    expect(FESTIVAL_CUP_RACES[2].laps).toBe(2)

    let standings = createCupStandings(6)
    standings = recordCupRace(standings, [0, 1, 2, 3, 4, 5])
    standings = recordCupRace(standings, [1, 0, 2, 3, 4, 5])
    standings = recordCupRace(standings, [0, 2, 1, 3, 4, 5])
    expect(standings.raceIndex).toBe(3)
    expect(standings.scores[0]).toBe(28)
    expect(cupOverallPlace(standings.scores, 0)).toBe(1)
  })

  it('unlocks express class on winning brisk cup and falls back cleanly on corrupted progress', () => {
    expect(parseRaceProgress(null)).toEqual(defaultRaceProgress())
    expect(parseRaceProgress('{bad json')).toEqual(defaultRaceProgress())
    expect(parseRaceProgress('{"unlocked":123}')).toEqual(defaultRaceProgress())

    const start = defaultRaceProgress()
    expect(start.unlocked).toEqual(['stroll', 'brisk'])
    const afterWin = recordCupWin(start, 'brisk')
    expect(afterWin.unlockedClass).toBe('express')
    expect(afterWin.progress.unlocked).toEqual(['stroll', 'brisk', 'express'])
    const roundTrip = parseRaceProgress(serializeRaceProgress(afterWin.progress))
    expect(roundTrip).toEqual(afterWin.progress)
  })

  it('parses preferences safely with classicEdge and steadyHands defaulting to false', () => {
    expect(parseRacePrefs(null)).toEqual(defaultRacePrefs())
    expect(parseRacePrefs('not json')).toEqual(defaultRacePrefs())
    const custom = { paceClass: 'express' as const, classicEdge: true, steadyHands: true, showGhost: false }
    expect(parseRacePrefs(serializeRacePrefs(custom))).toEqual(custom)
  })

  it('records, serializes, and interpolates local ghost runs within 0.2 m and handles corrupt saves', () => {
    expect(parseGhostRun(null)).toBeNull()
    expect(parseGhostRun('corrupt!')).toBeNull()
    expect(parseGhostRun('{"seconds":-1,"samples":[[0,0]]}')).toBeNull()
    expect(parseGhostRun('{"seconds":40,"samples":[["bad",0]]}')).toBeNull()

    const run = {
      seconds: 45.2,
      samples: [
        [0, 0],
        [0.9, 0.2],
        [1.8, 0.4],
        [2.7, 0.0],
      ] as [number, number][],
    }
    const parsed = parseGhostRun(serializeGhostRun(run))
    expect(parsed).toEqual(run)

    const mid = sampleGhostAt(parsed, 0.15)!
    expect(Math.abs(mid.s - 1.35)).toBeLessThan(0.2)
    expect(Math.abs(mid.lat - 0.3)).toBeLessThan(0.2)
  })

  it('evaluates daily challenge deterministically and checks completion conditions', () => {
    const c = dailyChallengeFor('2026-12-16')
    expect(c.day).toBe('2026-12-16')
    expect(c.rewardXu).toBeGreaterThan(0)
    expect(parseDailyState('corrupt', '2026-12-16')).toEqual({ day: '2026-12-16', completed: false })
    expect(parseDailyState('{"day":"2026-12-15","completed":true}', '2026-12-16').completed).toBe(false)

    expect(
      checkDailyChallenge(
        { day: '2026-12-16', id: 'finish10Xu', rewardXu: 25 },
        { place: 2, xuCount: 10, pinkCarves: 0, tricksLanded: 0, paceClass: 'brisk' },
      ),
    ).toBe(true)
    expect(
      checkDailyChallenge(
        { day: '2026-12-16', id: 'pinkCarves3', rewardXu: 25 },
        { place: 1, xuCount: 0, pinkCarves: 3, tricksLanded: 0, paceClass: 'brisk' },
      ),
    ).toBe(true)
  })

  it('buys, equips, and validates chair parts shop saves safely', () => {
    expect(parseChairParts(null)).toEqual(defaultChairParts())
    expect(parseChairParts('broken')).toEqual(defaultChairParts())
    expect(parseChairParts('{"owned":["fake","rimGold"],"equipped":["fake","rimGold"]}')).toEqual({
      owned: ['rimGold'],
      equipped: ['rimGold'],
    })

    let parts = defaultChairParts()
    parts = buyChairPart(parts, 'rimGold')
    expect(parts).toEqual({ owned: ['rimGold'], equipped: ['rimGold'] })
    parts = toggleChairPart(parts, 'rimGold')
    expect(parts).toEqual({ owned: ['rimGold'], equipped: [] })
    expect(parseChairParts(serializeChairParts(parts))).toEqual(parts)
  })

  it('recognizes extra race control keys for desktop forwarding', () => {
    for (const code of ['Space', 'KeyE', 'ShiftLeft', 'ShiftRight', 'KeyB', 'KeyR']) {
      expect(isRaceExtraKey(code)).toBe(true)
    }
    expect(isRaceExtraKey('KeyM')).toBe(false)
    expect(isRaceExtraKey('Escape')).toBe(false)
  })
})
