import { rewardStages } from './adventure'
import { missionSide, useTool } from './voyage.hot'
import { expect, it, vi } from 'vitest'
import { awardCharm, createEffects, charms, gear, pairs } from './fishingCharms'
import { landCharmFish, bombCost, charmTool, finishBeat, charmSpeed } from './fishingCharms.hot'
import { createFishingStore } from './fishingSave'
import { pondRun } from './fishing'
import { castFishing, fishingAimTarget, fishingRadius, hookRadius, stepFishing } from './fishing.hot'
import { recall } from './pond.hot'

const pond = Array(100).fill(1)
const fresh = { motor: false, album: 0 }
const play = (stage: number, ...ids: number[]) => pondRun(42, fresh, stage, gear(pond, ids))

it('awards once, preserves empty slots, and never downgrades gold', () => {
  let badges = Array(100).fill(0)
  let slots: (number | null)[] = []
  for (const stage of new Set(rewardStages)) {
    const id = rewardStages.indexOf(stage) + 1
    const first = awardCharm(badges, slots, stage, 1)
    expect(first.drop).toBe(true)
    expect(first.adventureLoadout).toEqual([1,3,6].filter(n => n <= id))
    const gold = awardCharm(first.pond, first.adventureLoadout, stage, 3)
    expect(gold).toMatchObject({ drop: false, gold: true })
    const replay = awardCharm(gold.pond, gold.adventureLoadout, stage, 2)
    expect(replay).toMatchObject({ drop: false, gold: false })
    expect(replay.pond[stage-1]).toBe(3)
    slots = replay.adventureLoadout
    badges = replay.pond
  }
  expect(awardCharm(pond, [null,3,6], 40, 1)).toMatchObject({ adventureLoadout: [null,3,6], drop: false, gold: false })
})

it('recovers v1 and drops duplicate, invalid and locked IDs without filling intentional gaps', async () => {
  expect(gear(pond).ids).toEqual([1,2,4])
  const store = createFishingStore()
  let raw = JSON.stringify({ version: 1, fishing: { pond: pond.slice(0,24), adventureLoadout: [4,4,7,2] } })
  const adapter = { load: async () => raw, save: async (text: string) => { raw = text } }
  await store.init(adapter)
  expect(store.read().adventureLoadout).toEqual([4,null,null])
  store.update({ adventureLoadout: [null,2,6] })
  await store.init(adapter)
  expect(store.read().adventureLoadout).toEqual([null,2,6])
})

it('recognizes the same synergy regardless of slot order', () => {
  for (const [a,b,name] of pairs) {
    for (const ids of [[a,b,null],[null,b,a],[b,null,a]]) expect(gear(pond,ids).pair?.[2]).toBe(name)
  }
})

it('Dragon Grip widens boss hooks and rehooks without widening hazards', () => {
  const run = play(20,1,3)
  const [boss, tire] = run.fish
  expect(hookRadius(run,boss,0)).toBeCloseTo(fishingRadius(boss,0)*1.08)
  expect(hookRadius(run,tire,0)).toBe(fishingRadius(tire,0))
  run.voyage!.rehookUntil = 999
  expect(hookRadius(run,boss,0)).toBeCloseTo(fishingRadius(boss,0)*1.08)
})

it('applies Crown at most twice, and Moon only until casting', () => {
  const run = play(25,4,6,7)
  const time = run.limit
  run.perfect = true
  for (let i = 1; i <= 9; i++) {
    run.perfects = i
    landCharmFish(run)
    expect(run.limit-time).toBe(i >= 6 ? 5000 : i >= 3 ? 3000 : 0)
  }
  expect(run.effects?.slow).toBe(true)
  castFishing(run)
  expect(run.effects?.slow).toBe(false)
})

it('limits Overdrive to two fish, never multiplies Frenzy', () => {
  const run = play(39,1,2,9)
  const e = run.effects!
  for (let i = 0; i < 3; i++) landCharmFish(run)
  expect(e.charges).toBe(2)
  expect(charmSpeed(e,run.fish[0],true,false)).toBe(1.5)
  expect(charmSpeed(e,run.fish[0],true,true)).toBe(1)
  landCharmFish(run)
  landCharmFish(run)
  expect(e.charges).toBe(0)
})

it('prioritizes Lucky Knot, protects one more miss and never forgives the error', () => {
  const run = play(34,1,5,8)
  run.voyage!.charges = 1
  run.combo = 2
  for (const expected of [2,2,0]) {
    castFishing(run)
    recall(run)
    stepFishing(run,50)
    expect(run.combo).toBe(expected)
    expect(run.lostGrip).toBe(true)
  }
  expect(run.voyage!.errors).toBe(3)
})

it('Unbreakable saves the first tire and consumes both effects', () => {
  const run = play(55,1,5,8)
  run.combo = 4
  run.started = true
  run.phase = 'reel'
  run.caught = run.fish.find(f => f.kind === 'tire')!
  run.distance = 1
  stepFishing(run,100)
  expect(run.combo).toBe(4)
  expect(run.effects).toMatchObject({ shell: false, thread: false })
  expect(run.lostGrip).toBe(true)
})

it('resolves every three-slot combination independently of order, including disabled pairs', () => {
  let total = 0
  expect(charms).toHaveLength(25)
  expect(pairs).toHaveLength(12)
  for (let a = 1; a <= 23; a++) for (let b = a+1; b <= 24; b++) for (let c = b+1; c <= 25; c++) {
    const ids = [a,b,c]
    const matches = pairs.filter(([x,y]) => ids.includes(x) && ids.includes(y))
    expect(matches.length).toBeLessThanOrEqual(1)
    const kit = gear(pond, ids)
    expect(kit.pair).toBe(matches[0])
    expect(createEffects(gear(pond, [c,a,b]))).toEqual(createEffects(kit))
    if (kit.pair) expect(createEffects(gear(pond, ids, true, kit.pair[2])).synergy).toBeUndefined()
    total++
  }
  expect(total).toBe(2300)
})

it('freezes only the deadline, crosses 5s exactly, and caps all charm time at 5s', () => {
  const run = play(74,4,6,10)
  run.started = true
  run.elapsed = run.limit - 5010
  const time = run.limit
  const motion = run.motion
  stepFishing(run, 1510)
  expect(run.limit - run.elapsed).toBe(5000)
  expect(run.motion - motion).toBe(1510)
  run.perfect = true
  run.perfects = 3
  landCharmFish(run)
  stepFishing(run, 4000)
  run.perfects = 6
  landCharmFish(run)
  expect(run.limit - time).toBe(5000)
  expect(run.effects!.freezeLeft).toBe(0)
})

it('keeps the original Moon pair window on rollback and requires two different fish', () => {
  for (const tuning of [false,true]) {
    const run = pondRun(42, fresh, 74, gear(pond,[2,9,18],tuning))
    useTool(run,run.fish.find(f => f.tool)!)
    expect(run.voyage!.until - run.motion).toBe(tuning ? 9000 : 9500)
    run.voyage!.firstCatch = run.fish[0]
    expect(missionSide(run,run.fish[0],run.motion,320)).toBe(0)
    expect(missionSide(run,run.fish[1],run.voyage!.until,320)).toBe(0)
  }
})

it('separates next cast and next reel and never refreshes Safe Passage', () => {
  const run = play(98,19,20,17)
  const e = run.effects!
  const fish = run.fish[0]
  charmTool(e)
  expect(hookRadius(run,fish,0,90)).toBeCloseTo(23*1.2)
  castFishing(run)
  expect(hookRadius(run,fish,0,320)).toBeCloseTo(23*1.12)
  recall(run)
  stepFishing(run,20)
  expect(hookRadius(run,fish,0,320)).toBe(23)
  expect(charmSpeed(e,fish,true,true)).toBe(1)
  landCharmFish(run)
  expect(charmSpeed(e,fish,true,false)).toBeCloseTo(1.3)
  landCharmFish(run)
  charmTool(e)
  expect(e.safe).toBe(false)
})

it('applies Shield before Salvage Bell and never reduces a second unshielded bomb', () => {
  for (const shield of [true,false]) {
    const run = play(2,20)
    const bomb = run.fish.find(f => f.kind === 'bomb')!
    bomb.offset = bomb.speed = 0
    run.fish = [bomb]
    run.shield = shield
    castFishing(run)
    stepFishing(run,2000)
    expect(run.limit).toBe(shield ? 35000 : 33000)
    expect(bombCost(run)).toBe(shield ? 2000 : 4000)
    expect(bombCost(run)).toBe(4000)
  }
})

it('does not farm clean milestones through an escape or a lost beat', () => {
  const run = play(100,16,24,25)
  const time = run.limit
  for (const n of [1,2,1,2,3,4,3,4]) {
    run.cleanBeats = n
    finishBeat(run,true)
    if (n === 2 && run.effects!.inkReady) expect(run.limit-time).toBe(3000)
  }
  expect(run.limit-time).toBe(4000)
  expect(run.effects?.inkReady).toBe(false)
})

it('triggers Twin Flame at the pre-catch combo and consumes Mirror on a miss', () => {
  const run = play(55,11,12)
  const e = run.effects!
  e.chain = run.perfect = true
  landCharmFish(run)
  expect(e.nextMirror).toBe(true)
  castFishing(run)
  expect(e.castMirror).toBe(true)
  recall(run)
  stepFishing(run,20)
  castFishing(run)
  expect(e.castMirror).toBe(false)
  expect(charmSpeed(e,run.fish[0],true,false)).toBeCloseTo(1.43)
})

it.each([[7,10],[21,22]])('pays only one late Perfect bonus with %i + %i', (a,b) => {
  const run = play(91,a,b)
  run.effects!.late = run.effects!.turned = run.perfect = true
  for (let i=0; i<5; i++) landCharmFish(run)
  expect(run.effects?.bonus).toBe(1000)
})

it('preserves the latest loadout through a failed write and manual retry', async () => {
  const store = createFishingStore()
  let saved = ''
  const warning = vi.spyOn(console,'warn').mockImplementation(() => {})
  try {
    await store.init({load: async () => '',save: async value => {
      if (!saved) { saved = 'pending'; throw Error('offline') }
      saved = value
    }})
    store.update({pond,adventureLoadout:[3,14,23]})
    store.update({adventureLoadout:[13,16,25]})
    await Promise.resolve()
    expect(store.pending()).toBe(true)
    await store.flush()
    expect(store.pending()).toBe(false)
    expect(JSON.parse(saved).fishing.adventureLoadout).toEqual([13,16,25])
  } finally { warning.mockRestore() }
})

it('matches the predicted Perfect after turns and near banks on both layouts', () => {
  for (const scale of [1.94,2.67]) {
    const run = play(91,17,21,12)
    run.waterScale = scale
    run.effects!.nextMirror = true
    for (let i=0; i<1500; i++) {
      const target = fishingAimTarget(run,0,true)
      if (target >= 0) {
        castFishing(run)
        while (run.phase === 'cast') stepFishing(run,10)
        expect(run.caught).toBe(run.fish[target])
        expect(run.perfect).toBe(true)
        break
      }
      stepFishing(run,10)
    }
    expect(run.phase).toBe('reel')
  }
})
