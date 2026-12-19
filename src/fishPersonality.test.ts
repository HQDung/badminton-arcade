import { describe, expect, it } from 'vitest'
import { route } from './adventure'
import { festivalProgress, makeFishingRun, nextWeatherSeed, pondRun, prismConditionMet, prismWeatherBySpot, spotWeather } from './fishing'
import { castFishing, celebrationMs, fightCycle, landingMs, stepFishing, weathers, type Spot } from './fishing.hot'
import { bossCelebrationText, fishAudio, fishPersonality, grantsArcadeProgress } from './fishPersonality'
import { finishTrip, readJournal } from './fishingJournal'
import { pondStages, pondStars, regionSize } from './pond.hot'
import { paintHarbour } from './voxelCatch.hot'

const fresh = { album: 0, motor: false }

describe('fishPersonality', () => {
  it('assigns distinct weights and styles across the 12 route bosses and Arcade giants', () => {
    const routeBossStages = route.filter(id => pondStages[id - 1]?.boss)
    expect(routeBossStages).toEqual([4, 12, 20, 32, 40, 48, 56, 64, 68, 76, 92, 100])
    const styles = new Set<number>()
    for (const stage of routeBossStages) {
      const run = pondRun(10, fresh, stage)
      const boss = run.fish[0]
      const profile = fishPersonality(run, boss)
      styles.add(profile.style)
      expect(profile.weight).toBeGreaterThanOrEqual(0.58)
      expect(profile.audioPitch).toBeGreaterThan(0.4)
    }
    expect(styles.size).toBeGreaterThanOrEqual(7)

    const arcade = makeFishingRun(1, { album: 31, motor: true })
    const grouper = fishPersonality(arcade, { kind: 'grouper' })
    const whale = fishPersonality(arcade, { kind: 'whale' })
    const minnow = fishPersonality(arcade, { kind: 'minnow' })
    expect(whale.weight).toBeGreaterThan(grouper.weight)
    expect(grouper.weight).toBeGreaterThan(minnow.weight)
    expect(whale.audioPitch).toBeLessThan(minnow.audioPitch)
  })

  it('celebrates Giant Koi stage 4 (seed 10) before done without advancing clock or resurfacing underwater', () => {
    const run = pondRun(10, fresh, 4)
    const koi = run.fish[0]
    koi.offset = koi.speed = 0
    run.fish = [koi]
    castFishing(run)
    stepFishing(run, 1000)
    expect(run.phase).toBe('fight')
    stepFishing(run, run.beatAt - run.motion)
    for (let beat = 0; beat < 2; beat++) {
      const cycle = fightCycle(run)
      run.held = true
      stepFishing(run, 850)
      run.held = false
      stepFishing(run, cycle - 850)
    }
    expect(run.phase).toBe('land')
    stepFishing(run, landingMs)
    expect(run.phase).toBe('celebrate')
    expect(run.bossLanded).toBe(true)
    expect(run.feedback).toBe('grouper')
    expect(koi.readyAt).toBe(Infinity)

    const elapsedAtCelebrate = run.elapsed
    stepFishing(run, celebrationMs - 20)
    expect(run.phase).toBe('celebrate')
    expect(run.elapsed).toBe(elapsedAtCelebrate)

    stepFishing(run, 20)
    expect(run.phase).toBe('done')
    expect(pondStars(run)).toBeGreaterThan(0)
  })

  it('distinguishes Mud King and Golden Leviathan wins from escapes', () => {
    for (const stage of [20, 100]) {
      const run = pondRun(10, fresh, stage)
      const boss = run.fish[0]
      boss.offset = boss.speed = 0
      run.fish = [boss]
      castFishing(run)
      stepFishing(run, 1000)
      expect(run.phase).toBe('fight')
      stepFishing(run, run.beatAt - run.motion)
      // Force two late releases -> splash/escape
      run.held = true
      for (let i = 0; i < 600 && run.phase === 'fight'; i++) stepFishing(run, 20)
      expect(run.phase).toBe('splash')
      expect(run.bossLanded).toBe(false)
      expect(pondStars(run)).toBe(0)
    }
  })

  it('isolates stage 4 and 12 boss rewards from Arcade album/photos and formats real boss name', () => {
    for (const stageId of [4, 12]) {
      const run = pondRun(10, fresh, stageId)
      expect(grantsArcadeProgress(run)).toBe(false)
      expect(festivalProgress(run, fresh)).toEqual(fresh)
      expect(bossCelebrationText(pondStages[stageId - 1].name)).not.toContain('cm')
    }
    expect(bossCelebrationText('Giant Koi')).toBe('Giant Koi · Landed!')
    expect(bossCelebrationText('River Beast')).toBe('River Beast · Landed!')

    const arcade = makeFishingRun(1, fresh)
    expect(grantsArcadeProgress(arcade)).toBe(true)
    const grouperVoice = fishAudio(arcade, { kind: 'grouper' })
    expect(grouperVoice.weight).toBeGreaterThan(0.5)
    expect(grouperVoice.timbre).toBe('deep')
  })

  it('clamps cat celebration jump and sparkle sizes past 640 ms', () => {
    const run = pondRun(10, fresh, 4)
    run.phase = 'celebrate'
    run.bossLanded = true
    run.feedback = 'grouper'
    const rects: Array<[number, number, number, number]> = []
    const ctx = {
      fillStyle: '',
      save() {},
      restore() {},
      translate() {},
      scale() {},
      fillRect(x: number, y: number, w: number, h: number) { rects.push([x, y, w, h]) },
    } as unknown as CanvasRenderingContext2D
    paintHarbour(ctx, run, 1.5, 1, 0, 140, 970, false)
    for (const [, , w, h] of rects) {
      expect(w).toBeGreaterThanOrEqual(0)
      expect(h).toBeGreaterThanOrEqual(0)
    }
  })
})

describe('Arcade weather and conditional Prism', () => {
  it('determines weather from seed and spot, spawns Prism only when condition holds, and keeps Adventure unchanged', () => {
    const spots: Spot[] = ['pond', 'sea', 'river', 'night']
    for (const spot of spots) {
      let metSeed = -1
      let missSeed = -1
      for (let seed = 1; seed < 40 && (metSeed < 0 || missSeed < 0); seed++) {
        const w = spotWeather(seed, spot)
        if (w === prismWeatherBySpot[spot] && metSeed < 0) metSeed = seed
        if (w !== prismWeatherBySpot[spot] && missSeed < 0) missSeed = seed
      }
      expect(metSeed).toBeGreaterThan(0)
      expect(missSeed).toBeGreaterThan(0)

      const metRun = makeFishingRun(metSeed, fresh, spot)
      const metRepeat = makeFishingRun(metSeed, fresh, spot)
      expect(metRun.weather).toBe(metRepeat.weather)
      expect(prismConditionMet(metRun)).toBe(true)
      expect(metRun.fish.some(f => f.rare)).toBe(true)

      const missRun = makeFishingRun(missSeed, fresh, spot)
      expect(prismConditionMet(missRun)).toBe(false)
      expect(missRun.fish.some(f => f.rare)).toBe(false)

      // Weather stays fixed mid-round and across pause ticks
      const before = metRun.weather
      castFishing(metRun)
      stepFishing(metRun, 500)
      expect(metRun.weather).toBe(before)
    }
  })

  it('awards and logs Prism catch once per trip and preserves journal save/reload', () => {
    let seed = 1
    while (spotWeather(seed, 'pond') !== prismWeatherBySpot.pond) seed++
    const run = makeFishingRun(seed, fresh, 'pond')
    const rareFish = run.fish.find(f => f.rare)!
    expect(rareFish).toBeTruthy()
    rareFish.offset = rareFish.speed = 0
    run.fish = [rareFish]
    castFishing(run)
    for (let i = 0; i < 40 && !run.rareCaught; i++) stepFishing(run, 150)
    expect(run.rareCaught).toBe(true)
    expect(rareFish.rare).toBe(false)

    const initialBook = readJournal()
    const afterTrip = finishTrip(initialBook, run, 20000)
    expect(afterTrip.prisms).toBe(1)
    const reloaded = readJournal(JSON.parse(JSON.stringify(afterTrip)))
    expect(reloaded.prisms).toBe(1)
  })

  it('isolates Arcade Prism from Adventure pondRun across all 84 stages and seeds 0..99', () => {
    const rareIndices = (stage: number, seed: number) =>
      pondRun(seed, fresh, stage).fish
        .map((f, index) => (f.rare ? index : -1))
        .filter(index => index >= 0)

    expect(rareIndices(2, 10)).toEqual([])
    expect(rareIndices(59, 3)).toEqual([])
    expect(rareIndices(9, 5)).toEqual([2])

    for (let stage = 1; stage <= pondStages.length; stage++) {
      const level = pondStages[stage - 1]
      const area = Math.floor((stage - 1) / regionSize)
      for (let seed = 0; seed < 100; seed++) {
        const expected = !level.coast && !level.boss && area > 0 && seed % 5 === 0 ? [2] : []
        expect(rareIndices(stage, seed)).toEqual(expected)
      }
    }
  })

  it('always changes weather for New weather even when RNG repeats the current weather', () => {
    const spots: Spot[] = ['pond', 'sea', 'river', 'night']
    for (const spot of spots) {
      for (const avoid of weathers) {
        let sameSeed = 0
        while (spotWeather(sameSeed, spot) !== avoid) sameSeed++
        const nextSeed = nextWeatherSeed(spot, avoid, () => sameSeed)
        expect(spotWeather(nextSeed, spot)).not.toBe(avoid)
      }
    }
  })
})
