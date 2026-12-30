import { describe, expect, it } from 'vitest'
import { bestTimeForConfig, loadRaceBestTimes, loadRaceGhosts, saveRaceBestTimes, saveRaceGhosts, settleRaceOutcome } from '../app/raceSession'
import { grandPrixBestKey } from '../track/grandPrix'
import {
  buyChairPart,
  checkDailyChallenge,
  compareSectorSplits,
  createCupStandings,
  cupOverallPlace,
  dailyChallengeFor,
  defaultChairParts,
  defaultRacePrefs,
  defaultRaceProgress,
  FESTIVAL_CUP_RACES,
  ghostForConfig,
  GP_BESTS_KEY,
  GP_GHOST_KEY,
  GP_GHOSTS_KEY,
  isRaceExtraKey,
  medalForTime,
  medalTargets,
  parseBestTimeMap,
  parseChairParts,
  parseDailyState,
  parseGhostMap,
  parseGhostRun,
  parseRacePrefs,
  parseRaceProgress,
  raceConfigKey,
  recordCupRace,
  recordCupWin,
  sampleGhostAt,
  serializeBestTimeMap,
  serializeChairParts,
  serializeGhostMap,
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

  it('computes calibrated gold/silver/bronze time trial medals for both tracks', () => {
    const cityTargets = medalTargets('brisk', 'city')
    expect(cityTargets.gold).toBeLessThan(cityTargets.silver)
    expect(cityTargets.silver).toBeLessThan(cityTargets.bronze)
    expect(medalForTime(cityTargets.gold - 1, 'brisk', 'city')).toBe('gold')
    expect(medalForTime((cityTargets.gold + cityTargets.silver) / 2, 'brisk', 'city')).toBe('silver')
    expect(medalForTime((cityTargets.silver + cityTargets.bronze) / 2, 'brisk', 'city')).toBe('bronze')
    expect(medalForTime(cityTargets.bronze + 20, 'brisk', 'city')).toBeNull()
    expect(medalTargets('brisk', 'skySerpent').gold).not.toBe(cityTargets.gold)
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

  it('compares sector splits strictly for compatible config keys and preserves legacy ghosts (P1.3)', () => {
    const keyA = raceConfigKey({ mode: 'timeTrial', variant: 'lanternNight', laps: 1, paceClass: 'brisk', classicEdge: false, steadyHands: false })
    const keyB = raceConfigKey({ mode: 'timeTrial', variant: 'lanternNight', laps: 1, paceClass: 'express', classicEdge: false, steadyHands: false })
    expect(keyA).not.toBe(keyB)

    // Legacy ghost save without configKey/sectorSplits parses cleanly and never fabricates deltas.
    const legacy = parseGhostRun('{"seconds":42.5,"samples":[[0,0],[1,0.1]]}')
    expect(legacy).toEqual({ seconds: 42.5, samples: [[0, 0], [1, 0.1]] })
    expect(compareSectorSplits([14.2, 28.5, 42.1], legacy, keyA)).toEqual([
      { sector: 1, seconds: 14.2, deltaSec: null },
      { sector: 2, seconds: 28.5, deltaSec: null },
      { sector: 3, seconds: 42.1, deltaSec: null },
    ])

    // Missing ghost never fabricates deltas.
    expect(compareSectorSplits([14.2, 28.5, 42.1], null, keyA)).toEqual([
      { sector: 1, seconds: 14.2, deltaSec: null },
      { sector: 2, seconds: 28.5, deltaSec: null },
      { sector: 3, seconds: 42.1, deltaSec: null },
    ])

    // Round-trip ghost with splits and configKey computes exact signed deltas only when matching.
    const roundTrip = parseGhostRun(serializeGhostRun({
      seconds: 42.5,
      samples: [[0, 0], [1, 0.1]],
      sectorSplits: [14.0, 28.8, 42.5],
      configKey: keyA,
    }))
    expect(roundTrip?.configKey).toBe(keyA)
    expect(roundTrip?.sectorSplits).toEqual([14.0, 28.8, 42.5])
    expect(compareSectorSplits([14.2, 28.5, 42.1], roundTrip, keyA)).toEqual([
      { sector: 1, seconds: 14.2, deltaSec: 0.2 },
      { sector: 2, seconds: 28.5, deltaSec: -0.3 },
      { sector: 3, seconds: 42.1, deltaSec: -0.4 },
    ])
    // Incompatible configKey returns null deltas instead of mixing records.
    expect(compareSectorSplits([14.2, 28.5, 42.1], roundTrip, keyB)?.every((s) => s.deltaSec === null)).toBe(true)
    // Mismatched split count returns null deltas.
    expect(compareSectorSplits([14.2, 42.1], roundTrip, keyA)?.every((s) => s.deltaSec === null)).toBe(true)
  })

  it('stores independent ghosts per configKey, preserves legacy saves, and handles storage failures safely', () => {
    const store = new Map<string, string>()
    const read = (k: string) => store.get(k) ?? null
    const write = (k: string, v: string) => { store.set(k, v) }
    const keyA = raceConfigKey({ mode: 'timeTrial', variant: 'lanternNight', laps: 1, paceClass: 'brisk', classicEdge: false, steadyHands: false })
    const keyB = raceConfigKey({ mode: 'timeTrial', variant: 'lanternNight', laps: 1, paceClass: 'express', classicEdge: false, steadyHands: false })

    // Legacy ghost without configKey stays untouched and is never assigned to A or B.
    store.set(GP_GHOST_KEY, '{"seconds":50.0,"samples":[[0,0],[1,0.2]]}')
    let ghosts = loadRaceGhosts(read)
    expect(ghostForConfig(ghosts, keyA)).toBeNull()
    expect(ghostForConfig(ghosts, keyB)).toBeNull()

    const settle = (configKey: string, seconds: number, sectorSplits: number[], samples: [number, number][]) =>
      settleRaceOutcome({
        result: { seconds, place: 1, coins: 0, ghostSamples: samples, sectorSplits },
        activeMode: 'timeTrial',
        activeCup: null,
        paceClass: configKey.includes('express') ? 'express' : 'brisk',
        progress: defaultRaceProgress(),
        ghost: ghostForConfig(ghosts, configKey),
        today: '2026-12-26',
        currentDailyState: { day: '2026-12-26', completed: true },
        currentBest: null,
        configKey,
      })

    // Save A first.
    const sA1 = settle(keyA, 45.0, [15.0, 30.0, 45.0], [[0, 0], [1, 0.1]])
    expect(sA1.nextGhost?.configKey).toBe(keyA)
    ghosts = { ...ghosts, [keyA]: sA1.nextGhost! }
    expect(saveRaceGhosts(write, ghosts)).toBe(true)

    // B has no ghost yet even though A exists, and saves independently without overwriting A.
    expect(ghostForConfig(ghosts, keyB)).toBeNull()
    const sB1 = settle(keyB, 38.0, [12.5, 25.0, 38.0], [[0, 0], [1, -0.2]])
    expect(sB1.nextGhost?.configKey).toBe(keyB)
    expect(sB1.record?.splitComparisons?.every((c) => c.deltaSec === null)).toBe(true)
    ghosts = { ...ghosts, [keyB]: sB1.nextGhost! }
    expect(saveRaceGhosts(write, ghosts)).toBe(true)

    // Reload: both A and B retain their own independent ghosts and times; legacy key remains untouched.
    const reloaded = loadRaceGhosts(read)
    expect(ghostForConfig(reloaded, keyA)?.seconds).toBe(45.0)
    expect(ghostForConfig(reloaded, keyB)?.seconds).toBe(38.0)
    expect(store.get(GP_GHOST_KEY)).toBe('{"seconds":50.0,"samples":[[0,0],[1,0.2]]}')

    // Beating B's record compares splits against B's previous best before saving the faster B run.
    ghosts = reloaded
    const sB2 = settle(keyB, 36.8, [12.0, 24.4, 36.8], [[0, 0], [1, -0.3]])
    expect(sB2.record?.splitComparisons).toEqual([
      { sector: 1, seconds: 12.0, deltaSec: -0.5 },
      { sector: 2, seconds: 24.4, deltaSec: -0.6 },
      { sector: 3, seconds: 36.8, deltaSec: -1.2 },
    ])
    expect(sB2.nextGhost?.seconds).toBe(36.8)
    expect(ghostForConfig(ghosts, keyA)?.seconds).toBe(45.0)

    // Storage write error fails safely without throwing.
    expect(saveRaceGhosts(() => { throw new Error('quota') }, ghosts)).toBe(false)
    // Malformed map JSON and mismatched key entries are ignored cleanly.
    expect(parseGhostMap('{broken')).toEqual({})
    const bad = parseGhostMap(JSON.stringify({
      [keyA]: { seconds: 40, samples: [[0, 0]], configKey: keyB },
      [keyB]: { seconds: 36.8, samples: [[0, 0]], configKey: keyB },
    }))
    expect(Object.keys(bad)).toEqual([keyB])
    expect(serializeGhostMap(bad)).toContain(keyB)
    expect(store.get(GP_GHOSTS_KEY)).toBeTruthy()
  })

  it('scopes Time Trial personal best and newBest strictly by configKey without leaking legacy grandPrixBestKey', () => {
    const keyA = raceConfigKey({ mode: 'timeTrial', variant: 'lanternNight', laps: 1, paceClass: 'brisk', classicEdge: false, steadyHands: false })
    const keyB = raceConfigKey({ mode: 'timeTrial', variant: 'lanternNight', laps: 1, paceClass: 'stroll', classicEdge: false, steadyHands: false })
    const store = new Map<string, string>()
    const legacyBestRaw = '{"lap":1.1,"total":1.1}'
    store.set(grandPrixBestKey, legacyBestRaw)
    const read = (k: string) => store.get(k) ?? null
    const write = (k: string, v: string) => { store.set(k, v) }

    const settleTT = (configKey: string, seconds: number, map: ReturnType<typeof loadRaceBestTimes>) =>
      settleRaceOutcome({
        result: { place: 1, seconds, bestLap: seconds },
        activeMode: 'timeTrial',
        activeCup: null,
        paceClass: configKey.includes('stroll') ? 'stroll' : 'brisk',
        progress: defaultRaceProgress(),
        ghost: null, // even when ghost is hidden/absent
        today: '2026-12-26',
        currentDailyState: { day: '2026-12-26', completed: true },
        currentBest: bestTimeForConfig(map, configKey),
        configKey,
      })

    let bests = loadRaceBestTimes(read)
    expect(bestTimeForConfig(bests, keyA)).toBeNull()
    expect(bestTimeForConfig(bests, keyB)).toBeNull()

    // Config A (brisk) finishes 1.2s -> new best for A only.
    const sA1 = settleTT(keyA, 1.2, bests)
    expect(sA1.newBest).toBe(true)
    expect(sA1.nextBest?.total).toBe(1.2)
    bests = { ...bests, [keyA]: sA1.nextBest! }
    expect(saveRaceBestTimes(write, bests)).toBe(true)

    // Config B (stroll) still has no best (must NOT show A's 1.2s or legacy 1.1s).
    expect(bestTimeForConfig(bests, keyB)).toBeNull()

    // Config B finishes 1.3s (slower than A's 1.2s) -> still a new best for B!
    const sB1 = settleTT(keyB, 1.3, bests)
    expect(sB1.newBest).toBe(true)
    expect(sB1.nextBest?.total).toBe(1.3)
    bests = { ...bests, [keyB]: sB1.nextBest! }
    expect(saveRaceBestTimes(write, bests)).toBe(true)

    // Reload: both A (1.2) and B (1.3) persist independently, and legacy grandPrixBestKey stays untouched.
    const reloaded = loadRaceBestTimes(read)
    expect(bestTimeForConfig(reloaded, keyA)?.total).toBe(1.2)
    expect(bestTimeForConfig(reloaded, keyB)?.total).toBe(1.3)
    expect(store.get(grandPrixBestKey)).toBe(legacyBestRaw)

    // Returning to A with 1.25s is NOT a new best for A (A's best remains 1.2s).
    const sA2 = settleTT(keyA, 1.25, reloaded)
    expect(sA2.newBest).toBe(false)
    expect(sA2.nextBest?.total).toBe(1.2)

    // Storage failure & malformed JSON fail safely.
    expect(saveRaceBestTimes(() => { throw new Error('quota') }, reloaded)).toBe(false)
    expect(parseBestTimeMap('{broken')).toEqual({})
    expect(serializeBestTimeMap(reloaded)).toContain(keyA)
    expect(store.get(GP_BESTS_KEY)).toBeTruthy()
  })
})


it('withholds all settlement for an unattended quick race only', () => {
  const params = { result: { seconds: 42, place: 1, coins: 5, playerParticipated: false }, activeMode: 'quick' as const, activeCup: null, paceClass: 'brisk' as const, progress: defaultRaceProgress(), ghost: null, today: '2026-12-26', currentDailyState: { day: '2026-12-26', completed: false }, currentBest: null }
  expect(settleRaceOutcome(params)).toMatchObject({ recorded: false, prize: 0, dailyReward: 0, nextDaily: null, nextBest: null, record: null })
  expect(settleRaceOutcome({ ...params, result: { ...params.result, playerParticipated: true } }).recorded).toBe(true)
  expect(settleRaceOutcome({ ...params, activeMode: 'timeTrial' }).recorded).toBe(true)
})
