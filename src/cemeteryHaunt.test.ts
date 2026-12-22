import { describe, expect, it } from 'vitest'
import { makeHaunt, mossCells, mossCols, mossRows, scareKinds, spotThings, type HauntEvent, type ScareKind, type ThingId } from './cemeteryHaunt'

const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647
const inside = { x: -140, z: -30 }

function visit(random: () => number = seeded(7)) {
  const events: HauntEvent[] = []
  const haunt = makeHaunt((event) => events.push(event), random)
  let now = 1000
  const run = (ms: number, at = inside) => { for (let t = 0; t < ms; t += 50) haunt.tick(now += 50, at.x, at.z) }
  const scares = () => events.flatMap((event) => event.type === 'scare' ? [event.kind] : [])
  run(100)
  return { haunt, events, run, scares, clock: () => now }
}

describe('cemetery scare director', () => {
  it('stays silent outside the cemetery and refuses touches there', () => {
    const { haunt, events, run } = visit()
    run(100, { x: 0, z: 0 })
    events.length = 0
    expect(haunt.touch('lamp')).toBe(false)
    run(60000, { x: 0, z: 0 })
    expect(events).toEqual([])
  })

  it('answers every touchable thing, and never leaves the visitor stuck', () => {
    for (const thing of Object.values(spotThings).flat() as ThingId[]) {
      const { haunt, events, run } = visit()
      if (thing === 'gate-mist') haunt.state.keeperGone = true
      if (thing === 'peeker') haunt.state.incense = true
      if (thing === 'doll') haunt.state.doll = 1
      if (thing === 'glass') haunt.state.cloth = 1
      if (thing === 'stone-photo') haunt.state.mossLeft = 0
      if (thing === 'reflection') haunt.state.behind = true
      if (thing === 'drift') haunt.state.child = false
      events.length = 0
      expect(haunt.touch(thing), thing).toBe(true)
      expect(haunt.touch(thing), `${thing} while busy`).toBe(false)
      let waited = 0
      while (haunt.busy && waited < 20000) { run(50); waited += 50 }
      expect(haunt.busy, thing).toBe(false)
      expect(events.some((event) => event.type === 'sound'), thing).toBe(true)
      const dark = events.filter((event) => event.type === 'dark').at(-1)
      if (dark) expect(dark, thing).toMatchObject({ on: false })
    }
  })

  it('never plays the same kind twice in a row, and uses all five', () => {
    const { haunt, run, scares } = visit()
    for (let i = 0; i < 160; i++) { haunt.touch('bowl-r'); haunt.touch('photo'); run(2500) }
    const kinds = scares()
    expect(new Set<ScareKind>(kinds)).toEqual(new Set(scareKinds))
    for (let i = 1; i < kinds.length; i++) expect(kinds[i]).not.toBe(kinds[i - 1])
  })

  it('always scares by the fourth silent touch', () => {
    const never = visit(() => 0.99)
    for (let i = 0; i < 3; i++) { never.haunt.touch('lantern-l'); never.run(1500) }
    expect(never.scares()).toHaveLength(0)
    never.haunt.touch('lantern-l')
    never.run(4000)
    expect(never.scares()).toHaveLength(1)
  })

  it('wanders by a visitor who touches nothing, without a fright', () => {
    const { haunt, run, scares } = visit(() => 0.9)
    run(13000)
    expect(haunt.state.blip).toBe(false)
    run(1600)
    expect(haunt.state.blip).toBe(true)
    run(60000)
    expect(scares()).toHaveLength(0)
  })

  it('greets at the gate with a call and no fright', () => {
    const { haunt, events, run, scares } = visit()
    run(100, { x: -140, z: -12 })
    events.length = 0
    run(800, { x: -140, z: -20 })
    expect(events.some((event) => event.type === 'sound' && event.name === 'call')).toBe(true)
    run(3000, { x: -140, z: -20 })
    expect(haunt.busy).toBe(false)
    expect(scares()).toHaveLength(0)
  })

  it('lets the first two touches pass and rests after a fright, even on scripted ones', () => {
    const { haunt, run, scares, clock } = visit(() => 0)
    const poke = () => { haunt.state.incense = true; haunt.state.photo = 'front'; haunt.touch('peeker'); while (haunt.busy) run(50) }
    poke(); poke()
    expect(scares()).toHaveLength(0)
    poke()
    expect(scares()).toHaveLength(1)
    const at = clock()
    while (clock() - at < 7000) poke()
    expect(scares()).toHaveLength(1)
    run(4000); poke()
    expect(scares()).toHaveLength(2)
  })

  it('leaves the visitor alone once they walk out, even after a fright', () => {
    const { haunt, run, scares } = visit(() => 0)
    for (let i = 0; i < 3; i++) { haunt.state.incense = true; haunt.touch('peeker'); while (haunt.busy) run(50) }
    expect(scares()).toHaveLength(1)
    run(30000, { x: 0, z: 0 })
    expect(scares()).toHaveLength(1)
  })

  it('brings the doll closer with every rustle, unseen', () => {
    const { haunt, run } = visit()
    for (const step of [0, 1, 2]) { haunt.touch('bush-l'); run(700); expect(haunt.state.doll).toBe(step) }
  })

  it('lets the cloth slip back once released', () => {
    const { haunt, run } = visit(() => 0.99)
    haunt.liftCloth(0.7)
    run(2000)
    expect(haunt.state.cloth).toBeCloseTo(0.7)
    haunt.dropCloth()
    run(3000)
    expect(haunt.state.cloth).toBe(0)
  })

  it('shows someone behind the visitor once most of the moss is gone', () => {
    const { haunt, run } = visit()
    for (let row = 0; row < mossRows; row += 2) for (let column = 0; column < mossCols; column += 2) haunt.wipeMoss(column, row)
    expect(haunt.state.mossLeft).toBeLessThanOrEqual(mossCells * 0.3)
    run(1900)
    expect(haunt.state.behind).toBe(true)
  })

  it('waits while paused instead of piling frights up', () => {
    const { haunt, events, clock } = visit()
    haunt.touch('photo')
    haunt.tick(clock() + 50, inside.x, inside.z)
    events.length = 0
    haunt.tick(clock() + 60000, inside.x, inside.z, true)
    haunt.tick(clock() + 60050, inside.x, inside.z)
    expect(events).toEqual([])
  })

  it('marks every fright as soft in the gentle mode and plays no sting', () => {
    const { haunt, events, run } = visit()
    haunt.setSoft(true)
    haunt.touch('lamp'); run(1000)
    haunt.touch('photo'); run(1000)
    haunt.touch('photo'); run(6000)
    expect(events.some((event) => event.type === 'scare' && event.soft)).toBe(true)
    expect(events.some((event) => event.type === 'sound' && event.name === 'sting')).toBe(false)
  })
})
