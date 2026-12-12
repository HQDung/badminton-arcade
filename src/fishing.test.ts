import { describe, expect, it, vi } from 'vitest'
import { drawFestivalPhoto } from './fishingArt.hot'
import { festivalProgress, makeFishingRun, readFestival } from './fishing'
import { castFishing, fishingFightCue, fishingTime, hookEntry, rodX, stepFishing, type Fish } from './fishing.hot'

const target = (kind: Fish['kind'], y: number): Fish =>
  ({ kind, y, readyAt: 0, x: rodX, span: 0, offset: 0, speed: 0, direction: 1 })

describe('Sunset Catch', () => {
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

  it('keeps the first cast approachable and adds a second gold fish after 30 seconds', () => {
    const run = makeFishingRun(5)
    castFishing(run)
    stepFishing(run, 520)
    expect(run.count.minnow).toBe(1)
    stepFishing(run, 30_000)
    expect(run.lateSchool).toBe(true)
    expect(run.fish.filter(fish => fish.kind === 'gold')).toHaveLength(2)
  })
})

describe('festival giants', () => {
  function hookGiant(festival = { motor: false, album: 0 }) {
    const run = makeFishingRun(17, festival)
    run.count.minnow = 1
    run.score = 50
    run.fish = [target(run.fish[8].kind, 420)]
    castFishing(run)
    run.held = true
    stepFishing(run, 750)
    expect(run.phase).toBe('fight')
    expect(run.held).toBe(false)
    return run
  }

  it('warns 800 ms before thrashing, scores two clean pulls once and unlocks the belt', () => {
    const run = hookGiant()
    expect(fishingFightCue(run)).toBe('pull')
    stepFishing(run, 630 - (run.motion - run.fightAt))
    expect(fishingFightCue(run)).toBe('warning')
    stepFishing(run, 790)
    expect(fishingFightCue(run)).toBe('warning')
    stepFishing(run, 10)
    expect(fishingFightCue(run)).toBe('release')
    for (let i = 0; i < 450 && run.phase === 'fight'; i++) {
      run.held = fishingFightCue(run) === 'pull'
      stepFishing(run, 10)
    }
    expect(run.score).toBe(300)
    expect(run.count.grouper).toBe(1)
    const progress = festivalProgress(run, run.festival)
    expect(readFestival(JSON.stringify(progress))).toEqual({ motor: false, album: 1 })
    expect(makeFishingRun(5, progress)).toMatchObject({ anchor: true })
  })

  it('soaks one slip with the belt then restores the cast in 850 ms after two slips', () => {
    const run = hookGiant({ motor: true, album: 1 })
    run.held = true
    for (let i = 0; i < 540 && run.phase === 'fight'; i++) stepFishing(run, 10)
    expect(run).toMatchObject({ phase: 'splash', anchor: false, slips: 2, score: 50 })
    const timeLeft = run.elapsed
    stepFishing(run, 840)
    expect(castFishing(run)).toBe(false)
    stepFishing(run, 10)
    expect(run.elapsed).toBe(timeLeft)
    expect(castFishing(run)).toBe(true)
  })

  it('releases an idle giant after three beats even with time left', () => {
    const run = hookGiant()
    const fish = run.caught!
    stepFishing(run, run.fightAt + 5840 - run.motion)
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
      stepFishing(run, run.fightAt + cycle - run.motion)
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

  it('renders the whale lifting the crane even after a new cast clears feedback', () => {
    const run = hookGiant({ motor: true, album: 7 })
    while (run.phase === 'fight') {
      run.held = fishingFightCue(run) !== 'release'
      stepFishing(run, 10)
    }
    expect(run.feedback).toBe('whale')
    expect(castFishing(run)).toBe(true)
    expect(run.feedback).toBeNull()
    const fillRect = vi.fn()
    const ctx = { setTransform: vi.fn(), drawImage: vi.fn(), save: vi.fn(), restore: vi.fn(), translate: vi.fn(), scale: vi.fn(), fillRect } as unknown as CanvasRenderingContext2D
    drawFestivalPhoto(ctx, {} as HTMLCanvasElement, run, 'whale')
    expect(fillRect).toHaveBeenCalledWith(450, 120, 96, 53)
    expect(fillRect.mock.calls.filter(([x, y]) => x === -108 && y === 15)).toHaveLength(1)
    expect(fillRect).toHaveBeenCalledWith(-90, 0, 12, 9)
    expect(ctx.translate).toHaveBeenCalledWith(expect.any(Number), expect.any(Number))
    expect(vi.mocked(ctx.translate).mock.calls[0][0]).toBeGreaterThan(500)
  })

  it('resolves an expired fight within three beats and only offers the whale after three species', () => {
    const run = hookGiant({ motor: true, album: 7 })
    expect(run.caught?.kind).toBe('whale')
    run.elapsed = fishingTime
    stepFishing(run, 5400)
    expect(run).toMatchObject({ phase: 'done', feedback: 'escaped', score: 50 })
    expect(castFishing(run)).toBe(false)
    expect(makeFishingRun(17, { motor: true, album: 3 }).fish[8].kind).toBe('tuna')
    run.score = 500
    expect(festivalProgress(run, { motor: false, album: 7 })).toEqual({ motor: true, album: 7 })
  })
})
