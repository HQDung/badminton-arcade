import { describe, expect, it, vi } from 'vitest'
import { drawFestivalPhoto } from '../rendering/art/fishingArt.hot'
import { readRecords, fishingShoreScale, fishingSpriteScale, festivalProgress, makeFishingRun, readFestival, takeFestivalReturn } from './fishing'
import { fishAvailable, wipeInk, fishingStars, frenzySeconds, splashMs, stealMs, retreatMs, biteMs, celebrationMs, landingMs, tugRod, castFishing, fishingAimTarget, fishingFightCue, fishingLandingPercent, fishingTime, hookEntry, rodX, stepFishing, type Fish } from './fishing.hot'

const target = (kind: Fish['kind'], y: number): Fish =>
  ({ kind, y, readyAt: 0, x: rodX, span: 0, offset: 0, speed: 0, direction: 1 })

describe('Sunset Catch', () => {
  it('shares portrait height with the pier and preserves short layouts', () => {
    expect(fishingShoreScale(390)).toBe(0.75)
    expect(fishingShoreScale(520)).toBe(1)
    expect(fishingShoreScale(780)).toBe(1.5)
    expect(fishingShoreScale(1240)).toBe(1.95)
  })

  it('locks portrait waterline to 38% of actual viewport height including canvas offset while preserving landscape', () => {
    const waterlineY = (cw: number, ch: number, top: number, vw: number, vh: number) => {
      const pixelUnit = 640 / cw
      const viewHeight = ch * pixelUnit
      const shoreLift = 68 * pixelUnit
      const skyScale = fishingShoreScale(viewHeight - shoreLift, shoreLift, vh > vw, top * pixelUnit, vh * pixelUnit)
      return top + (shoreLift + 136 * skyScale) / pixelUnit
    }
    // Offset portrait canvases (390×844 with 350×696 at top 64; 360×640 with 350×520 at top 64)
    expect(waterlineY(350, 696, 64, 390, 844)).toBeCloseTo(844 * 0.38, 1)
    expect(waterlineY(350, 520, 64, 360, 640)).toBeCloseTo(640 * 0.38, 1)
    // Allows reducing skyScale below base when target < base
    expect(waterlineY(360, 520, 100, 360, 640)).toBeCloseTo(640 * 0.38, 1)
    // Landscape stays unchanged
    expect(waterlineY(844, 390, 0, 844, 390)).toBeCloseTo(152.2, 1)
  })

  it('keeps phone sprites readable and scales larger catches with the available playfield', () => {
    expect(fishingSpriteScale(366, 533)).toBe(1)
    expect(fishingSpriteScale(440, 540)).toBe(1)
    expect(fishingSpriteScale(580, 900)).toBeCloseTo(580 / 440)
    expect(fishingSpriteScale(880, 715)).toBe(2)
    expect(fishingSpriteScale(880, 520)).toBeCloseTo(640 / 440)
  })

  it.each(['grouper', 'balloon', 'tuna', 'whale', 'shark'] as const)('uses the voxel %s row in the photo album', kind => {
    const drawImage = vi.fn()
    const ctx = { drawImage, fillRect: vi.fn(), setTransform: vi.fn(), save: vi.fn(), restore: vi.fn(),
      translate: vi.fn(), scale: vi.fn() } as unknown as CanvasRenderingContext2D
    const fish = { width: 256 } as HTMLCanvasElement
    const shore = { width: 1280 } as HTMLCanvasElement
    const sea = { width: 1280 } as HTMLCanvasElement
    const run = makeFishingRun(9, { album: 7, motor: true })
    drawFestivalPhoto(ctx, sea, run, kind, { fish, shore, sea, voxel: true, light: sea })
    const row = { grouper: 4, balloon: 5, tuna: 6, whale: 7, shark: 8 }[kind]
    const sprites = drawImage.mock.calls.filter(([image]) => image === fish)
    expect(sprites).toHaveLength(1)
    expect(sprites[0].slice(1, 5)).toEqual([0, row * 96, 128, 96])
    const layers = drawImage.mock.calls.filter(([image]) => image === shore).map(call => call[2] / 272)
    expect(layers).toEqual(kind === 'whale' ? [0, 1, 2, 3, 7, 8] : [0, 1, 2, 3, 4, 5, 6])
  })

  it('waits for the first cast and replays the same school from a seed', () => {
    const run = makeFishingRun(12)
    const replay = makeFishingRun(12)
    stepFishing(run, 45_000)
    stepFishing(replay, 45_000)
    expect(run).toEqual(replay)
    expect(run.fish).not.toEqual(makeFishingRun(13).fish)
    expect(run.elapsed).toBe(0)
    expect(castFishing(run)).toBe(true)
    expect(castFishing(run)).toBe(false)
    stepFishing(run, 300)
    expect(run.elapsed).toBe(300)
  })

  it('sweeps through moving targets, ignores targets behind the hook and selects the first obstacle', () => {
    expect(hookEntry(-20, 0, 40, 0, 5)).toBe(0.375)
    expect(hookEntry(20, 0, 6, 0, 5)).toBe(Infinity)
    const run = makeFishingRun(7)
    run.fish = [target('gold', 275), target('boot', 205)]
    castFishing(run)
    stepFishing(run, 290)
    expect(run.caught?.kind).toBe('boot')
    expect(run.phase).toBe('reel')
    expect(castFishing(run)).toBe(false)
    stepFishing(run, 1700)
    expect(run.count).toMatchObject({ minnow: 0, puffer: 0, gold: 0, boot: 1 })
    expect(run.score).toBe(0)
  })

  it('pauses for three tugs, restores the rod and rejects extra input', () => {
    const run = makeFishingRun(11)
    run.fish = [target('boot', 205)]
    expect(tugRod(run)).toBe(false)
    castFishing(run)
    stepFishing(run, 2000)
    expect(run).toMatchObject({ phase: 'rescue', feedback: 'octopus', tugs: 0 })
    const elapsed = run.elapsed
    stepFishing(run, stealMs - (run.motion - run.feedbackAt) - 10)
    expect(tugRod(run)).toBe(false)
    stepFishing(run, 10)
    expect(castFishing(run)).toBe(false)
    for (let i = 0; i < 3; i++) {
      expect(tugRod(run)).toBe(true)
      stepFishing(run, 100)
    }
    expect(tugRod(run)).toBe(false)
    stepFishing(run, retreatMs - 110)
    expect(run.phase).toBe('rescue')
    stepFishing(run, 10)
    expect(run).toMatchObject({ phase: 'aim', elapsed, score: 0, inkLeft: 3000 })
    expect(castFishing(run)).toBe(true)
  })

  it('unlocks disco alongside the regular giant and saves the bonus photo bit', () => {
    expect(makeFishingRun(2).fish.some(f => f.kind === 'shark')).toBe(false)
    const run = makeFishingRun(2, { album: 1, motor: false })
    expect(run.fish.filter(f => f.kind === 'shark' || f.kind === 'balloon')).toHaveLength(2)
    run.fish = [target('shark', 349)]
    run.count.minnow = 1
    castFishing(run)
    stepFishing(run, 700)
    expect(run.phase).toBe('fight')
    stepFishing(run, run.beatAt - run.motion)
    for (let i = 0; i < 2; i++) {
      run.held = true
      stepFishing(run, 800)
      expect(fishingFightCue(run)).toBe('pull')
      stepFishing(run, 800)
      expect(fishingFightCue(run)).toBe('release')
      run.held = false
      stepFishing(run, 800)
    }
    stepFishing(run, landingMs)
    expect(run).toMatchObject({ score: 400, feedback: 'shark', phase: 'celebrate' })
    expect(readFestival(JSON.stringify(festivalProgress(run, run.festival))).album).toBe(17)
  })

  it('scores a hooked catch once at the end of the pull even after the timer expires', () => {
    const run = makeFishingRun(4)
    run.fish = [target('gold', 430)]
    run.elapsed = fishingTime - 800
    castFishing(run)
    stepFishing(run, 800)
    expect(run.phase).toBe('reel')
    expect(run.caught?.kind).toBe('gold')
    expect(run.score).toBe(0)
    expect(castFishing(run)).toBe(false)
    stepFishing(run, 2000)
    stepFishing(run, 2000)
    expect(run.phase).toBe('done')
    expect(run.score).toBe(250)
    expect(run.count.gold).toBe(1)
  })

  it('cannot catch a fish reached only after the timer and clears points for a new run', () => {
    const run = makeFishingRun(4)
    run.fish = [target('gold', 430)]
    run.elapsed = fishingTime - 200
    run.score = 50
    castFishing(run)
    stepFishing(run, 2000)
    expect(run.phase).toBe('done')
    expect(run.score).toBe(50)
    expect(run.count.gold).toBe(0)
    expect(makeFishingRun(4)).toMatchObject({ elapsed: 0, score: 0, started: false, phase: 'aim' })
  })

  it('keeps the first cast approachable and adds a late gold fish after 30 seconds', () => {
    const run = makeFishingRun(5)
    castFishing(run)
    stepFishing(run, 520)
    expect(run.count.minnow).toBe(1)
    stepFishing(run, 30_000)
    expect(run.lateSchool).toBe(true)
    expect(run.fish.filter(fish => fish.kind === 'gold')).toHaveLength(3)
  })
  it('predicts the first moving catch under the same delayed cast, including blockers', () => {
    const obstructed = makeFishingRun(7)
    obstructed.fish = [target('gold', 275), target('boot', 205)]
    expect(fishingAimTarget(obstructed, 0)).toBe(1)
    for (let seed = 0; seed < 18; seed++) {
      const run = makeFishingRun(seed)
      run.waterScale = seed % 2 ? 2.3 : 0.8
      run.started = true
      for (let sample = 0; sample < 20; sample++) {
        stepFishing(run, 198)
        const predicted = fishingAimTarget(run, 150)
        const actual = structuredClone(run)
        stepFishing(actual, 150)
        castFishing(actual)
        while (actual.phase === 'cast') stepFishing(actual, 10)
        expect(actual.caught ? actual.fish.indexOf(actual.caught) : -1).toBe(predicted)
      }
    }
  })

  it('offers a giant without a striped catch after 8 seconds and retrieves empty line quickly', () => {
    const run = makeFishingRun(4)
    run.started = true
    run.elapsed = 7990
    run.fish = [target('grouper', 440)]
    expect(fishingAimTarget(run, 0)).toBe(-1)
    stepFishing(run, 10)
    expect(fishingAimTarget(run, 0)).toBe(0)
    run.fish = []
    castFishing(run)
    stepFishing(run, 40)
    expect(run).toMatchObject({ phase: 'aim', feedback: 'miss', score: 0 })
  })

  it('keeps the closest miss across the whole cast and resets it on the next cast', () => {
    const run = makeFishingRun(7)
    run.fish = [
      { ...target('minnow', 190), offset: -Math.PI / 2, span: 32 },
      { ...target('puffer', 300), offset: Math.PI / 2, span: 48 },
    ]
    castFishing(run)
    stepFishing(run, 1000)
    expect(run).toMatchObject({ phase: 'aim', feedback: 'miss', missSide: 1, missGap: 32 })
    castFishing(run)
    expect(run).toMatchObject({ missSide: 0, missGap: Infinity })
  })

  it('awards stars at each goal, including scores above the final goal', () => {
    expect([499, 500, 799, 800, 1199, 1200, 1600].map(fishingStars)).toEqual([0, 1, 1, 2, 2, 3, 3])
  })

  it('chains different regular fish, rewards the combo once and breaks on a miss', () => {
    const run = makeFishingRun(4)
    for (const kind of ['minnow', 'puffer', 'gold', 'minnow'] as const) {
      run.fish = [target(kind, 190)]
      run.angle = 0
      castFishing(run)
      stepFishing(run, 1000)
    }
    expect(run).toMatchObject({ combo: 4, score: 50 + 180 + 500 + 100 + 100 })
    run.fish = []
    castFishing(run)
    stepFishing(run, 2000)
    expect(run).toMatchObject({ combo: 0, bestCombo: 4, feedback: 'miss' })
  })

  it('restocks regular fish and doubles reel speed for five seconds on catch five', () => {
    const run = makeFishingRun(1)
    const resting = target('gold', 400)
    resting.readyAt = 18000
    for (let i = 0; i < 5; i++) {
      run.fish = [target('minnow', 190), resting]
      run.angle = 0
      castFishing(run)
      stepFishing(run, 500)
    }
    expect(frenzySeconds(run)).toBe(5)
    expect(resting.readyAt).toBe(0)
    run.fish = [target('minnow', 190)]
    run.angle = 0
    castFishing(run)
    stepFishing(run, 250)
    expect(run.combo).toBe(6)
    stepFishing(run, run.frenzyUntil - run.elapsed)
    expect(frenzySeconds(run)).toBe(0)
    run.fish = [target('minnow', 190)]
    run.angle = 0
    castFishing(run)
    stepFishing(run, 250)
    expect(run.phase).toBe('reel')
  })

  it('marks the third ingredient once and keeps the served reaction available on the next cast', () => {
    const run = makeFishingRun(0)
    for (let i = 0; i < 4; i++) {
      run.fish = [target('minnow', 190)]
      run.angle = 0
      castFishing(run)
      stepFishing(run, 500)
      if (i === 2) expect(run.orderAt).toBe(run.feedbackAt)
      if (i === 3) expect(run.orderAt).toBeLessThan(run.feedbackAt)
    }
    expect(run.score).toBe(425)
  })

  it('collects a sunset pearl and the mission bonus on a gold combo', () => {
    const run = makeFishingRun(2)
    for (let i = 0; i < 2; i++) {
      run.fish = [target('gold', 220)]
      run.angle = 0
      castFishing(run)
      stepFishing(run, 850)
    }
    expect(run).toMatchObject({ score: 725, combo: 2, bestCombo: 2, feedback: 'pearl' })
  })

})

describe('festival giants', () => {
  function hookGiant(festival = { motor: false, album: 0 }, keepBite = false, guided = false) {
    const run = makeFishingRun(17, festival)
    if (!guided) run.guided = false
    run.count.minnow = 1
    run.score = 50
    run.fish = [target(run.fish[8].kind, 420)]
    castFishing(run)
    run.held = true
    stepFishing(run, 750)
    expect(run.phase).toBe('fight')
    expect(run.held).toBe(true)
    expect(fishingFightCue(run)).toBe('bite')
    expect(run.pulled).toBe(0)
    if (!keepBite) {
      run.held = false
      stepFishing(run, run.beatAt - run.motion)
    }
    return run
  }

  it('waits for two deliberate releases on the first giant, even with a motor', () => {
    for (const motor of [false, true]) {
      const run = hookGiant({ motor, album: 0 }, false, true)
      const elapsed = run.elapsed
      for (let beat = 0; beat < 2; beat++) {
        stepFishing(run, 15000)
        expect(fishingFightCue(run)).toBe('pull')
        run.held = true
        stepFishing(run, 900)
        expect(fishingFightCue(run)).toBe('pull')
        run.held = false
        stepFishing(run, 5000)
        expect(run.beatPull).toBe(900)
        run.held = true
        stepFishing(run, 15000)
        expect(fishingFightCue(run)).toBe('release')
        expect(run).toMatchObject({ elapsed, slips: 0, cleanBeats: beat })
        run.held = false
        stepFishing(run, 10)
      }
      expect(run).toMatchObject({ phase: 'land', guided: false, cleanBeats: 2 })
      stepFishing(run, landingMs)
      expect(run.score).toBe(300)
      expect(makeFishingRun(2, festivalProgress(run, run.festival)).guided).toBe(false)
    }
  })

  it('switches directly from hold to release, scores two clean pulls once and unlocks the belt', () => {
    const run = hookGiant()
    expect(fishingFightCue(run)).toBe('pull')
    stepFishing(run, 630 - (run.motion - run.beatAt))
    expect(fishingFightCue(run)).toBe('pull')
    stepFishing(run, 790)
    expect(fishingFightCue(run)).toBe('pull')
    stepFishing(run, 10)
    expect(fishingFightCue(run)).toBe('release')
    for (let i = 0; i < 450 && run.phase === 'fight'; i++) {
      run.held = fishingFightCue(run) === 'pull'
      stepFishing(run, 10)
    }
    expect(run.phase).toBe('land')
    const first = run.hookY
    stepFishing(run, 100)
    const earlyTravel = first - run.hookY
    expect(earlyTravel).toBeGreaterThan(0)
    stepFishing(run, 170)
    const middle = run.hookY
    stepFishing(run, 100)
    expect(middle - run.hookY).toBeGreaterThan(earlyTravel)
    stepFishing(run, landingMs - 370)
    expect(run.score).toBe(300)
    expect(run.count.grouper).toBe(1)
    const progress = festivalProgress(run, run.festival)
    expect(readFestival(JSON.stringify(progress))).toEqual({ motor: false, album: 1 })
    expect(makeFishingRun(5, progress)).toMatchObject({ anchor: true })
  })

  it('soaks one slip with the belt then restores the cast after the full overboard animation', () => {
    const run = hookGiant({ motor: true, album: 1 })
    run.held = true
    for (let i = 0; i < 650 && run.phase === 'fight'; i++) stepFishing(run, 10)
    expect(run).toMatchObject({ phase: 'splash', anchor: false, slips: 2, score: 50 })
    const timeLeft = run.elapsed
    stepFishing(run, splashMs - 10)
    expect(run.runaway).toBeTruthy()
    expect(castFishing(run)).toBe(false)
    stepFishing(run, 10)
    expect(run.elapsed).toBe(timeLeft)
    expect(castFishing(run)).toBe(true)
  })

  it('releases an idle giant after three beats even with time left', () => {
    const run = hookGiant()
    const fish = run.caught!
    stepFishing(run, run.beatAt + 5840 - run.motion)
    expect(run).toMatchObject({ phase: 'fight', beats: 2, cleanBeats: 0, pulled: 0 })
    stepFishing(run, 10)
    expect(run).toMatchObject({ phase: 'aim', feedback: 'escaped', score: 50,
      held: false, distance: 0, hookX: rodX, caught: null, cleanBeats: 0 })
    expect(fish.readyAt).toBeGreaterThan(run.motion)
    expect(castFishing(run)).toBe(true)
  })

  it('takes up slip slack twice as fast with the motor before adding tension', () => {
    const bamboo = hookGiant()
    const motor = hookGiant({ motor: true, album: 0 })
    for (const run of [bamboo, motor]) {
      const cycle = run === bamboo ? 1950 : 1780
      run.held = true
      stepFishing(run, run.beatAt + cycle - run.motion)
      expect(run).toMatchObject({ slips: 1, slack: 32, cleanBeats: 0 })
      const pulled = run.pulled
      stepFishing(run, 130)
      if (run === bamboo) {
        expect(run.slack).toBeCloseTo(15.1)
        expect(run.pulled).toBe(pulled)
      } else {
        expect(run.slack).toBe(0)
        expect(run.pulled).toBeGreaterThan(pulled)
      }
    }
  })

  it('gives each giant its own release time and ends idle fights within three beats', () => {
    const releaseTimes = [1430, 1580, 1300, 1520]
    for (let index = 0; index < releaseTimes.length; index++) {
      const run = hookGiant({ motor: false, album: (1 << index) - 1 })
      stepFishing(run, run.beatAt + releaseTimes[index] - run.motion - 10)
      expect(fishingFightCue(run)).toBe('pull')
      stepFishing(run, 10)
      expect(fishingFightCue(run)).toBe('release')
      stepFishing(run, 6500)
      expect(run).toMatchObject({ phase: 'aim', score: 50, beats: 3, cleanBeats: 0 })
    }
  })

  it('returns the latest dock reaction once and starts a retry with no pending result', () => {
    const run = makeFishingRun(1)
    run.guided = false
    run.score = 250
    run.count.minnow = 1
    run.fish = [target('gold', 190)]
    castFishing(run)
    stepFishing(run, 800)
    expect(run).toMatchObject({ score: 500, dockReaction: 'cheer' })

    function startGrouper() {
      run.fish = [target('grouper', 240)]
      run.angle = 0
      castFishing(run)
      stepFishing(run, 400)
      expect(run.phase).toBe('fight')
    }

    startGrouper()
    run.held = true
    stepFishing(run, 5500 + splashMs)
    run.fish = [target('minnow', 190)]
    run.angle = 0.8
    castFishing(run)
    stepFishing(run, 800)
    expect(run).toMatchObject({ feedback: 'miss', dockReaction: 'splash' })
    expect(makeFishingRun(2, run.festival).dockReaction).toBeNull()
    expect(takeFestivalReturn(run)).toBe('splash')
    expect(takeFestivalReturn(run)).toBeNull()

    startGrouper()
    run.held = true
    stepFishing(run, 5500 + splashMs)
    expect(run.dockReaction).toBe('splash')
    startGrouper()
    while (run.phase === 'fight') {
      run.held = fishingFightCue(run) !== 'release'
      stepFishing(run, 10)
    }
    stepFishing(run, landingMs)
    expect(takeFestivalReturn(run)).toBe('cheer')
  })

  it('shows full landing progress only with enough line and two clean pulls', () => {
    const run = hookGiant()
    run.pulled = 1500
    expect(fishingLandingPercent(run)).toBe(50)
    run.cleanBeats = 1
    expect(fishingLandingPercent(run)).toBe(75)
    run.cleanBeats = 2
    expect(fishingLandingPercent(run)).toBe(100)
    run.pulled = 575
    expect(fishingLandingPercent(run)).toBe(75)
  })

  it('requires total pull after three 300 ms clean beats with either reel', () => {
    for (const motor of [false, true]) {
      const run = hookGiant({ motor, album: 0 })
      for (let i = 0; i < 3; i++) {
        run.held = true
        stepFishing(run, 300)
        run.held = false
        stepFishing(run, run.beatAt + (motor ? 1780 : 1950) - run.motion)
        if (i === 1) expect(run).toMatchObject({ phase: 'fight', cleanBeats: 2, pulled: 600 })
      }
      expect(run).toMatchObject({ phase: 'aim', feedback: 'escaped', pulled: 900 })
    }
  })

  it('renders the whale lifting the crane and retains the reaction after an immediate cast', () => {
    const run = hookGiant({ motor: true, album: 7 })
    while (run.phase === 'fight') {
      run.held = fishingFightCue(run) !== 'release'
      stepFishing(run, 10)
    }
    stepFishing(run, landingMs)
    expect(run.feedback).toBe('whale')
    expect(castFishing(run)).toBe(false)
    const elapsed = run.elapsed
    stepFishing(run, celebrationMs)
    expect(run.elapsed).toBe(elapsed)
    expect(castFishing(run)).toBe(true)
    expect(run.feedback).toBe('whale')
    const fillRect = vi.fn()
    const ctx = { setTransform: vi.fn(), drawImage: vi.fn(), save: vi.fn(), restore: vi.fn(), translate: vi.fn(), scale: vi.fn(), fillRect } as unknown as CanvasRenderingContext2D
    drawFestivalPhoto(ctx, {} as HTMLCanvasElement, run, 'whale')
    expect(fillRect).toHaveBeenCalledWith(450, 120, 96, 53)
    expect(fillRect.mock.calls.filter(([x, y]) => x === -108 && y === 15)).toHaveLength(1)
    expect(fillRect).toHaveBeenCalledWith(-90, 0, 12, 9)
    expect(ctx.translate).toHaveBeenCalledWith(expect.any(Number), expect.any(Number))
    expect(vi.mocked(ctx.translate).mock.calls[0][0]).toBeGreaterThan(500)
  })

  it('keeps a cast hold through the bite, pauses the clock and lands after the horn', () => {
    const run = hookGiant(undefined, true)
    expect(run.beatAt - run.fightAt).toBe(biteMs)
    run.elapsed = fishingTime
    stepFishing(run, run.beatAt - run.motion + 300)
    expect(run).toMatchObject({ phase: 'fight', pulled: 300, elapsed: fishingTime })
    while (run.phase === 'fight') {
      run.held = fishingFightCue(run) !== 'release'
      stepFishing(run, 10)
    }
    expect(run).toMatchObject({ phase: 'land', score: 50 })
    stepFishing(run, landingMs)
    expect(run).toMatchObject({ phase: 'celebrate', feedback: 'grouper', score: 300 })
    stepFishing(run, celebrationMs)
    expect(run).toMatchObject({ phase: 'done', feedback: 'grouper', score: 300 })
  })

  it('resolves an expired fight within three beats and only offers the whale after three species', () => {
    const run = hookGiant({ motor: true, album: 7 })
    expect(run.caught?.kind).toBe('whale')
    run.elapsed = fishingTime
    stepFishing(run, 6000)
    expect(run).toMatchObject({ phase: 'done', feedback: 'escaped', score: 50 })
    expect(castFishing(run)).toBe(false)
    expect(makeFishingRun(17, { motor: true, album: 3 }).fish[8].kind).toBe('tuna')
    run.score = 500
    expect(festivalProgress(run, { motor: false, album: 7 })).toEqual({ motor: true, album: 7 })
  })
})

describe('fishing trips', () => {
  it('rotates two distinct events, removes visitors and keeps the active clock monotonic', () => {
    for (let seed = 0; seed < 7; seed++) {
      const run = makeFishingRun(seed)
      run.started = true
      expect(run.events[0]).not.toBe(run.events[1])
      stepFishing(run, 10000)
      expect(run.event).toBe(run.events[0])
      const guests = run.fish.filter(f => f.visitor && !f.readyAt)
      expect(guests).toHaveLength(run.event === 'current' ? 0 : run.event === 'gold' || run.event === 'rush' ? 4 : 1)
      stepFishing(run, 7000)
      expect(run.event).toBeNull()
      expect(guests.every(f => f.readyAt === Infinity)).toBe(true)
      stepFishing(run, 15000)
      expect(run.event).toBe(run.events[1])
      stepFishing(run, 13000)
      expect(run.phase).toBe('done')
    }
  })

  it.each([2, 4, 6])('handles a special catch without counting a striped fish, seed %i', seed => {
    const run = makeFishingRun(seed)
    run.started = true
    stepFishing(run, 10000)
    const fish = run.fish.find(f => f.visitor && !f.readyAt)!
    run.fish = [fish]
    fish.span = 0
    run.angle = 0
    castFishing(run)
    stepFishing(run, 1450)
    expect(run.feedback).toBe(run.events[0])
    expect(run.count.minnow).toBe(0)
    expect(run.score).toBe(seed === 2 ? 200 : 0)
    expect(run.limit).toBe(seed === 4 ? 50000 : 45000)
    if (seed === 6) {
      expect(run.phase).toBe('rescue')
      for (let i = 0; i < 3; i++) expect(tugRod(run)).toBe(true)
      stepFishing(run, retreatMs)
    }
    expect(run.phase).toBe('aim')
    expect(run.event).toBeNull()
    expect(fish.readyAt).toBe(Infinity)
  })

  it('slows the reel for an inflated puffer and honors rod unlocks', () => {
    for (const elapsed of [0, 2000]) {
      const run = makeFishingRun(0)
      run.fish = [target('puffer', 200)]
      run.elapsed = elapsed
      castFishing(run)
      stepFishing(run, 600)
      expect(run.phase).toBe(elapsed ? 'aim' : 'reel')
    }
    expect(makeFishingRun(0, undefined, 'sea', 'motor').rod).toBe('bamboo')
    expect(makeFishingRun(0, undefined, 'sea', 'precision').rod).toBe('bamboo')
    const progress = { motor: true, album: 1 }
    const slow = makeFishingRun(1, progress, 'pond', 'precision')
    const fast = makeFishingRun(1, progress, 'sea', 'motor')
    stepFishing(slow, 500)
    stepFishing(fast, 500)
    expect(slow.angle).toBeLessThan(fast.angle)
    expect(slow.fish[0].speed).toBeLessThan(fast.fish[0].speed)
    expect(makeFishingRun(0, progress, 'night').fish.length).toBe(fast.fish.length + 1)
    expect(makeFishingRun(0, progress, 'river').fish[0].speed).toBeGreaterThan(fast.fish[0].speed)
  })

  it('reads only valid records and recovers from corrupt storage', () => {
    expect(readRecords('{"minnow":13,"gold":300,"whale":999,"boot":1,"other":15}')).toEqual({ minnow: 13, whale: 999 })
    expect(readRecords('bad')).toEqual({})
  })
})

describe('Sunset Catch hazards', () => {
  it.each([[0, 1, 0], [250, 2, 1], [500, 3, 1], [800, 4, 2], [1200, 5, 3]])(
    'scales debris and bombs at %i points', (score, trash, bombs) => {
      const run = makeFishingRun(11)
      run.score = score
      const visible = run.fish.filter((fish, i) => fishAvailable(run, fish, i))
      expect(visible.filter(f => ['boot', 'can', 'tire'].includes(f.kind))).toHaveLength(trash)
      expect(visible.filter(f => f.kind === 'bomb')).toHaveLength(bombs)
    })

  it('detonates on contact, scatters fish and keeps the next cast safe', () => {
    const run = makeFishingRun(2)
    run.fish = [target('bomb', 205), target('can', 240), target('minnow', 300)]
    run.combo = 4
    expect(fishingAimTarget(run)).toBe(0)
    castFishing(run)
    stepFishing(run, 210)
    expect(run).toMatchObject({ phase: 'aim', combo: 0, limit: fishingTime - 3000, blastAt: 210 })
    expect(run.fish[2].scatterAt).toBe(210)
    expect(fishingAimTarget(run)).toBe(2)
    stepFishing(run, 3000)
    expect(fishAvailable(run, run.fish[1], 1)).toBe(true)
  })

  it('spends a shield once without breaking a combo', () => {
    const run = makeFishingRun(2)
    run.fish = [target('shield', 205), target('bomb', 250)]
    run.combo = 3
    castFishing(run)
    stepFishing(run, 220)
    expect(run.shield).toBe(true)
    castFishing(run)
    stepFishing(run, 350)
    expect(run).toMatchObject({ phase: 'aim', shield: false, combo: 3, limit: fishingTime, blastAt: -Infinity })
  })

  it('warns before squid ink, allows wiping and respects a shield on the next attack', () => {
    const run = makeFishingRun(1)
    run.started = true
    run.score = 500
    stepFishing(run, 1600)
    expect(run).toMatchObject({ squidIn: 800, inkLeft: 0 })
    stepFishing(run, 800)
    expect(run.inkLeft).toBe(3000)
    wipeInk(run, 100)
    expect(run.inkLeft).toBe(1500)
    wipeInk(run, 150)
    expect(run.inkLeft).toBe(0)
    run.shield = true
    stepFishing(run, 13000)
    expect(run).toMatchObject({ shield: false, inkLeft: 0 })
  })

  it('clears ink after three seconds even if a giant pauses the round clock', () => {
    const run = makeFishingRun(1)
    run.started = true
    run.score = 500
    run.count.minnow = 1
    run.fish = [target('grouper', 210)]
    run.squidIn = 10
    stepFishing(run, 10)
    expect(run.inkLeft).toBe(3000)
    castFishing(run)
    stepFishing(run, 3000)
    expect(run).toMatchObject({ phase: 'fight', inkLeft: 0 })
  })

  it.each(['can', 'bomb'] as const)('ends the round cleanly on a last-second %s', kind => {
    const run = makeFishingRun(3)
    run.fish = [target(kind, 205)]
    run.elapsed = fishingTime - 850
    castFishing(run)
    stepFishing(run, 1000)
    expect(run.phase).toBe('done')
    expect(run.limit).toBe(run.elapsed)
    expect(run.feedback).toBe(kind)
  })
})
