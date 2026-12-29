// @vitest-environment happy-dom
import { readFileSync } from 'node:fs'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import type { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Viewport } from '@babylonjs/core/Maths/math.viewport'
import { readAppearance } from '../../../characterAppearance'
import type { Chairs } from '../gameplay/chairs'
import { hangingX, overTower } from '../gameplay/chairs'
import { hatX, type Hats } from '../gameplay/hats'
import { calling, ways, type Seesaw } from '../gameplay/seesaw'
import { onWay, type Silks } from '../gameplay/silks'
import type { Spinning } from '../gameplay/spinning'
import { ready as inTheLight, type Trapeze } from '../gameplay/trapeze'
import { programme, type Gala } from '../gameplay/gala'
import { actIds, nights, type ActId, type CircusSave } from '../save/circusSave'
import { mountCircus, type CircusOptions, type CircusView, type Seen } from './circus'
import type { Sound } from './sound'
import { makeStage } from './stage'

const root = process.cwd() + '/'
beforeEach(() => {
  // The models are read from the disk, as the game reads them from its server.
  vi.stubGlobal('fetch', async (url: string) => new Response(readFileSync(root + String(url).split('?')[0].replace(/^.*\/(?=src\/)|^\//, ''))))
})
afterEach(() => { vi.unstubAllGlobals() })

const noEngine = (width = 390, height = 844) => new NullEngine({ renderWidth: width, renderHeight: height, textureSize: 64, deterministicLockstep: false, lockstepMaxSteps: 1 })
const quiet = (): Sound => new Proxy({} as Sound, { get: (all: Record<string, unknown>, key: string) => all[key] ??= vi.fn() }) as Sound

async function open(save: CircusSave = { levels: {} }, more: Partial<CircusOptions> = {}) {
  const seen: Seen[] = [], passed: [ActId, number][] = [], sound = quiet()
  const view = mountCircus(document.createElement('canvas'), { look: readAppearance(null), calm: false, muted: false, save, makeEngine: () => noEngine(), sound, onSeen: (s) => seen.push(s), onPassed: (id, stars) => passed.push([id, stars]), ...more })
  await view.ready
  run(view, 3)
  return { view, seen, passed, sound, last: () => seen[seen.length - 1] }
}
const run = (view: CircusView, seconds: number) => { for (let i = 0; i < seconds * 60; i++) view.step(1 / 60) }
async function enter(view: CircusView, id: ActId, last: () => Seen) {
  view.choose(id)
  await vi.waitFor(() => expect(view.show, id).not.toBeNull())
  run(view, 5)
  expect(last()).toMatchObject({ place: 'ring', act: id })
}
/** Drops every chair right over the tower until the act is passed. */
function pass(view: CircusView) {
  for (let i = 0; i < 60 * 120 && view.show!.phase !== 'won'; i++) {
    const act = view.show!.act as Chairs
    if (act.ready && !act.dropping && Math.abs(hangingX(act) - act.topX) < 0.1) view.input({ kind: 'down', x: 0 })
    view.step(1 / 60)
  }
  expect(view.show!.phase).toBe('won')
}

it('leaves nothing behind when the ring is built and put away ten times', () => {
  const engine = noEngine()
  for (let i = 0; i < 10; i++) {
    const { scene } = makeStage(engine as never, false)
    expect(scene.meshes.length).toBeGreaterThan(10)
    scene.dispose()
    expect([scene.meshes.length, scene.materials.length, scene.geometries.length, scene.textures.length, engine.scenes.length]).toEqual([0, 0, 0, 0, 0])
  }
  engine.dispose()
}, 60_000)

it('shows a spot for each costume, apart from each other and large enough for a thumb', async () => {
  const { view, last } = await open()
  expect(last().place).toBe('wings')
  const spots = view.spots()
  expect(spots.map(({ id }) => id)).toEqual(['juggling', 'plates', 'chairs'])
  for (const [i, { x, width, height }] of spots.entries()) {
    expect(Number.isFinite(x + width + height)).toBe(true)
    if (i) expect(x).toBeGreaterThanOrEqual(spots[i - 1].x + spots[i - 1].width - 1e-6)
  }
  view.dispose()
}, 60_000)

it('tells of a passed level once, and asks for no tap until the act is done', async () => {
  const { view, passed, last } = await open(twoLeft)
  await enter(view, 'chairs', last)
  expect(['tap', 'wait']).toContain(last().lesson)
  view.again()
  expect(last().place).toBe('ring')
  pass(view)
  expect(last().over).toBe(false)
  run(view, 3)
  expect(passed).toEqual([['chairs', 1]])
  expect(last()).toMatchObject({ over: false, lesson: null })
  view.home()
  run(view, 4)
  expect(last()).toMatchObject({ place: 'wings', act: null, over: false })
  expect(passed).toHaveLength(1)
  view.dispose()
}, 60_000)

it('taps with the hand only while the chair hangs over the tower, and shows it again to whoever has fallen', async () => {
  const { view, last } = await open(twoLeft)
  await enter(view, 'chairs', last)
  const act = view.show!.act as Chairs, hands = new Set<string>()
  for (let i = 0; i < 60 * 4; i++) {
    view.step(1 / 60)
    hands.add(`${last().lesson} ${overTower(act)}`)
  }
  expect([...hands].sort()).toEqual(['tap true', 'wait false'])
  while (view.show!.bulbs < 3) { if (overTower(act)) view.input({ kind: 'down', x: 0 }); view.step(1 / 60) }
  run(view, 0.5)
  expect(last().lesson).toBeNull()
  // Dropped at the far end of its swing: down it goes.
  while (view.show!.phase === 'play') { if (act.ready && Math.abs(hangingX(act) - act.topX) > 0.7) view.input({ kind: 'down', x: 0 }); view.step(1 / 60) }
  expect(last().lesson).toBeNull()
  run(view, 3)
  expect(last().lesson).toBe('wait')
  view.dispose()
}, 60_000)

it('goes on by itself from one level to the next, whatever is tapped', async () => {
  const { view, passed, last } = await open(twoLeft)
  await enter(view, 'chairs', last)
  view.home(); run(view, 4)
  view.dispose()
  const fresh = await open({ levels: { juggling: 1, plates: 1 } })
  fresh.view.choose('chairs')
  await vi.waitFor(() => expect(fresh.view.show).not.toBeNull())
  // The card of the level stands first, and the act waits behind it.
  const cards = new Set<string>()
  for (let i = 0; i < 60 * 6; i++) { fresh.view.step(1 / 60); cards.add(`${fresh.last().place} ${fresh.last().card}`) }
  expect([...cards]).toEqual(expect.arrayContaining(['ring true', 'ring false']))
  pass(fresh.view)
  fresh.view.input({ kind: 'down', x: 0 }); run(fresh.view, 2)
  expect(fresh.last()).toMatchObject({ place: 'ring', level: 1, over: false })
  // Level 2 comes after the cheering and the wait for a tap that does not come.
  run(fresh.view, 14)
  expect(fresh.last()).toMatchObject({ place: 'ring', level: 2, over: false, card: false })
  expect(passed).toEqual([])
  expect(fresh.passed).toEqual([['chairs', 1]])
  fresh.view.dispose()
}, 60_000)

it('goes through the three levels of an act, and waits for a tap only after the last', async () => {
  const { view, passed, last } = await open({ levels: { juggling: 1, plates: 1 } })
  await enter(view, 'chairs', last)
  for (const level of [1, 2, 3]) {
    expect([last().level, view.show!.level, last().over]).toEqual([level, level, false])
    pass(view)
    run(view, level === 3 ? 6 : 14)
  }
  expect(passed).toEqual([['chairs', 1], ['chairs', 2], ['chairs', 3]])
  expect(last()).toMatchObject({ place: 'ring', over: true, level: 3 })
  view.again(); run(view, 6)
  expect(last()).toMatchObject({ place: 'ring', over: false, level: 1 })
  pass(view); run(view, 14); pass(view); run(view, 14); pass(view); run(view, 6)
  view.input({ kind: 'down', x: 0 }); run(view, 4)
  expect(last()).toMatchObject({ place: 'wings', level: null })
  view.dispose()
}, 90_000)

it('puts on the level that is not passed yet', async () => {
  const { view, last } = await open({ levels: { juggling: 1, plates: 1, chairs: 2 } })
  await enter(view, 'chairs', last)
  expect(last().level).toBe(3)
  view.dispose()
}, 60_000)

it('keeps the hall dark round the act, and never as bright as the performer', async () => {
  const { stage: s } = { stage: makeStage(noEngine() as never, false) }
  s.through('ring', () => {}, () => {})
  const sun = () => { s.scene.onBeforeRenderingGroupObservable.notifyObservers({ renderingGroupId: 0 } as never); return (s.scene.getLightByName('house sun') as DirectionalLight).diffuse.r / 1.074 }
  const settle = (mood: 'watch' | 'clap' | 'hush' | 'burst') => { s.setMood(mood); for (let i = 0; i < 240; i++) s.update(1 / 60); return sun() }
  const [watch, clap, hush, burst] = [settle('watch'), settle('clap'), settle('hush'), settle('burst')]
  expect(watch).toBeLessThan(0.08); expect(clap).toBeLessThan(0.1)
  expect(hush).toBeLessThan(watch)
  // The burst still lifts the whole house, though not into daylight.
  expect(burst).toBeGreaterThan(watch * 2); expect(burst).toBeLessThan(0.35)
  s.scene.dispose()
}, 60_000)

it('shows no star before one is earned, however long an act takes, and sweeps the paper up behind the velvet', () => {
  const stage = makeStage(noEngine() as never, false), seen = (name: string) => stage.scene.meshes.filter((mesh) => mesh.name === name && mesh.isEnabled(false)).length
  stage.through('ring', () => {}, () => {})
  for (let i = 0; i < 130 * 20; i++) stage.update(1 / 20)
  expect(seen('star over the arch')).toBe(0)
  stage.setMood('burst')
  for (let i = 0; i < 20; i++) stage.update(1 / 20)
  expect(seen('paper')).toBe(1)
  stage.setMood('watch'); stage.through('ring', () => {}, () => {})
  while (stage.passing) stage.update(1 / 20)
  expect(seen('paper')).toBe(0)
  stage.scene.dispose()
}, 60_000)

it('stands still in a break and counts three beats before it goes on', async () => {
  const { view, last } = await open()
  await enter(view, 'juggling', last)
  const clock = () => (view.show!.act as { clock?: number }).clock
  const before = clock()
  view.pause()
  run(view, 5)
  expect(clock()).toBe(before)
  view.resume()
  expect(last().count).toBe(3)
  run(view, 1.2)
  expect(clock()).toBe(before)
  run(view, 0.6)
  expect(last().count).toBe(0)
  expect(clock()).toBeGreaterThan(before!)
  view.dispose()
}, 60_000)

it('lets go of everything when it closes, even while an act is still being made', async () => {
  let engine: NullEngine | null = null
  const { view, sound } = await open({ levels: {} }, { makeEngine: () => (engine = noEngine()) })
  view.choose('plates')
  view.dispose()
  view.dispose()
  await new Promise((done) => setTimeout(done, 300))
  expect(engine!.scenes).toHaveLength(0)
  expect(sound.dispose).toHaveBeenCalledTimes(1)
}, 60_000)

const firstNight: CircusSave = { levels: { juggling: 3, plates: 3, chairs: 3 } }, twoLeft: CircusSave = { levels: { juggling: 3, plates: 3 } }

it('shows nothing ahead: black shapes on the rack until the act before is passed, and no second rack until the first is done', async () => {
  const { view, last } = await open({ levels: { juggling: 3 } })
  const cloth = (id: string) => (view.scene.meshes.find((mesh) => mesh.name === 'hung ' + id)!.material as StandardMaterial).diffuseColor
  const rackOf = (id: string) => view.scene.meshes.find((mesh) => mesh.name === 'hung ' + id)!.isEnabled()
  expect(last()).toMatchObject({ night: 0, open: 1 })
  for (const id of ['juggling', 'plates']) expect(cloth(id).r).toBe(1)
  expect(cloth('chairs').r + cloth('chairs').g + cloth('chairs').b).toBeLessThan(0.3)
  expect([rackOf('chairs'), rackOf('rope')]).toEqual([true, false])
  view.turn(1); view.turn(-1)
  expect(last().night).toBe(0)
  for (const id of ['chairs', 'rope'] as const) { view.choose(id); run(view, 3); expect(last().place).toBe('wings') }
  await enter(view, 'plates', last)
  view.dispose()
}, 60_000)

it('stands before the second rack for a save that has passed the first night, and puts on each of its acts', async () => {
  const { view, last } = await open({ levels: { ...firstNight.levels, rope: 3, spinning: 3 } })
  expect(last()).toMatchObject({ night: 1, open: 2 })
  const [left, middle, right] = view.spots()
  expect(left.x).toBeLessThan(middle.x)
  expect(right.x + right.width).toBeLessThan(2)
  expect(left.x).toBeGreaterThan(-1)
  for (const id of ['rope', 'spinning', 'hats'] as const) {
    await enter(view, id, last)
    view.home()
    run(view, 4)
    expect(last()).toMatchObject({ place: 'wings', night: 1 })
  }
  view.dispose()
}, 60_000)

it('goes over to the second rack by itself when the first night has just been passed', async () => {
  let view!: CircusView
  const opened = await open({ levels: { juggling: 3, plates: 3 } }, { onPassed: (id, stars) => view.setSave({ levels: { juggling: 3, plates: 3, [id]: stars } }) })
  view = opened.view
  await enter(view, 'chairs', opened.last)
  expect(opened.last().night).toBe(0)
  pass(view)
  run(view, 6)
  view.home()
  run(view, 6)
  expect(opened.last()).toMatchObject({ place: 'wings', night: 1, open: 2 })
  view.dispose()
}, 60_000)

it('puts the hand on the very plate that calls', async () => {
  const { view, last, seen } = await open({ levels: { ...firstNight.levels, rope: 3 } })
  await enter(view, 'spinning', last)
  const act = view.show!.act as Spinning
  for (let i = 0; i < 600 && !act.plates.some(({ asks }) => asks); i++) view.step(1 / 60)
  view.step(1 / 60)
  expect(last().lesson).toBe('here')
  view.input({ kind: 'down', x: last().spot!.x * 2 - 1 })
  view.step(1 / 60); view.step(1 / 60)
  expect(view.show!.bulbs).toBe(1)
  expect(last()).toMatchObject({ lesson: null, spot: null })
  // The page is told when the hand moves, not in every frame.
  expect(seen.length).toBeLessThan(12)
  view.dispose()
}, 60_000)

it('lifts the very hat that is touched, upright and lying', async () => {
  for (const [width, height] of [[390, 844], [844, 390]]) {
    const { view, last } = await open({ levels: { ...firstNight.levels, rope: 3, spinning: 3 } }, { makeEngine: () => noEngine(width, height) })
    await enter(view, 'hats', last)
    const act = view.show!.act as Hats
    for (let i = 0; i < 600 && act.stage !== 'choose'; i++) view.step(1 / 60)
    const stage = view.scene, hats = stage.meshes.filter((mesh) => mesh.name === 'top hat' && mesh.isEnabled())
    expect(hats).toHaveLength(3)
    // The outermost, where a wrong measure shows most.
    const hat = act.at.indexOf(2), mesh = hats.find((m) => Math.abs(m.position.x - hatX(act, hat) * 2.05) < 0.01)!, camera = stage.activeCamera!
    camera.computeWorldMatrix()
    const at = Vector3.Project(mesh.getAbsolutePosition(), Matrix.Identity(), camera.getViewMatrix(true).multiply(camera.getProjectionMatrix(true)), new Viewport(0, 0, 1, 1))
    view.input({ kind: 'down', x: at.x * 2 - 1 })
    expect(act.chosen).toBe(hat)
    view.dispose()
  }
}, 60_000)

const thirdNight: CircusSave = { levels: { ...firstNight.levels, rope: 3, spinning: 3, hats: 3, trapeze: 3, silks: 3 } }

it('knows which place in the hall lies under a finger, wherever the finger is', () => {
  for (const [width, height] of [[390, 844], [844, 390]]) {
    const stage = makeStage(noEngine(width, height) as never, false)
    stage.through('ring', () => {}, () => {}); stage.setWidth(5.4)
    for (let i = 0; i < 200; i++) stage.update(1 / 60)
    for (const [x, y] of [[0, 0], [0.8, 0.5], [-0.6, -0.7], [0.3, 0.9]]) {
      const [mx, my] = stage.placeAt(x, y), [sx, sy] = stage.screenAt(mx, my, 0)
      expect(sx * 2 - 1).toBeCloseTo(x, 2); expect(1 - sy * 2).toBeCloseTo(y, 2)
    }
    stage.scene.dispose()
  }
}, 60_000)

it('hangs a third rack after the second night, and puts on each of its acts', async () => {
  const { view, last } = await open(thirdNight)
  expect(last()).toMatchObject({ night: 2, open: 3 })
  for (const id of ['trapeze', 'silks', 'seesaw'] as const) {
    await enter(view, id, last)
    view.home(); run(view, 4)
    expect(last()).toMatchObject({ place: 'wings', night: 2 })
  }
  view.dispose()
}, 60_000)

it('hangs a fourth rack, puts on each of its acts, and shows each one its move', async () => {
  const { view, last } = await open({ levels: { ...thirdNight.levels, seesaw: 3, chest: 3, globe: 3 } })
  expect(last()).toMatchObject({ night: 3, open: 4 })
  const lessons = { chest: ['follow'], globe: ['follow'], hoops: ['here', 'null'] }
  for (const id of ['chest', 'globe', 'hoops'] as const) {
    await enter(view, id, last)
    const hands = new Set<string>()
    for (let i = 0; i < 160; i++) { view.step(1 / 60); hands.add(String(last().lesson)) }
    expect([...hands].sort()).toEqual(expect.arrayContaining(lessons[id]))
    view.home(); run(view, 4)
    expect(last()).toMatchObject({ place: 'wings', night: 3 })
  }
  view.dispose()
}, 60_000)

it('hangs a fifth rack, brings the animals in, and shows each act its move', async () => {
  const { view, last } = await open({ levels: { ...thirdNight.levels, seesaw: 3, chest: 3, globe: 3, hoops: 3, monkey: 3, elephant: 3 } })
  expect(last()).toMatchObject({ night: 4, open: 5 })
  const lessons = { monkey: ['tap', 'wait'], elephant: ['follow'], lady: ['hold', 'release'] }
  for (const id of ['monkey', 'elephant', 'lady'] as const) {
    await enter(view, id, last)
    const hands = new Set<string>()
    for (let i = 0; i < 400; i++) { if (id === 'lady' && i === 100) view.input({ kind: 'down', x: 0 }); view.step(1 / 60); hands.add(String(last().lesson)) }
    expect([...hands]).toEqual(expect.arrayContaining(lessons[id]))
    view.home(); run(view, 4)
    expect(last()).toMatchObject({ place: 'wings', night: 4 })
  }
  view.dispose()
}, 60_000)

it('hangs a sixth rack, puts on each of its acts, and shows each one its move', async () => {
  const { view, last } = await open({ levels: { ...thirdNight.levels, seesaw: 3, chest: 3, globe: 3, hoops: 3, monkey: 3, elephant: 3, lady: 3, wheel: 3, cannon: 3 } })
  expect(last()).toMatchObject({ night: 5, open: 6 })
  const lessons = { wheel: ['tap', 'wait'], cannon: ['tap', 'wait'], penguins: ['follow'] }
  for (const id of ['wheel', 'cannon', 'penguins'] as const) {
    await enter(view, id, last)
    const hands = new Set<string>()
    for (let i = 0; i < 400; i++) { view.step(1 / 60); hands.add(String(last().lesson)) }
    expect([...hands]).toEqual(expect.arrayContaining(lessons[id]))
    view.home(); run(view, 4)
    expect(last()).toMatchObject({ place: 'wings', night: 5 })
  }
  view.dispose()
}, 60_000)

it('hangs a seventh rack, puts on each of its acts, and shows each one its move', async () => {
  const { view, last } = await open({ levels: { ...thirdNight.levels, seesaw: 3, chest: 3, globe: 3, hoops: 3, monkey: 3, elephant: 3, lady: 3, wheel: 3, cannon: 3, penguins: 3, seals: 3, lion: 3 } })
  expect(last()).toMatchObject({ night: 6, open: 7 })
  const lessons = { seals: ['here'], lion: ['hold'], strong: ['tap', 'wait'] }
  for (const id of ['seals', 'lion', 'strong'] as const) {
    await enter(view, id, last)
    const hands = new Set<string>()
    for (let i = 0; i < 400; i++) { view.step(1 / 60); hands.add(String(last().lesson)) }
    expect([...hands]).toEqual(expect.arrayContaining(lessons[id]))
    view.home(); run(view, 4)
    expect(last()).toMatchObject({ place: 'wings', night: 6 })
  }
  view.dispose()
}, 60_000)

it('plays the grand show: ten acts one after the other, one bulb each, and again from the start', async () => {
  const { view, last } = await open({ levels: Object.fromEntries(actIds.filter((id) => id !== 'gala').map((id) => [id, 3])) })
  expect(last()).toMatchObject({ night: nights.length - 1, open: nights.length })
  expect(view.spots()).toHaveLength(1)
  view.choose('gala')
  for (let i = 0; i < 2000 && last().place !== 'ring'; i++) { view.step(1 / 30); await new Promise((done) => setTimeout(done)) }
  const on: string[] = [], pass = async (upTo: number) => {
    for (let i = 0; i < 6000 && view.show!.phase !== 'won' && on.length < upTo; i++) {
      const gala = view.show!.act as Gala
      if (last().act !== on.at(-1)) on.push(last().act!)
      if (gala.stage === 'play') gala.inner.step = (_, tell) => tell('won')
      view.step(1 / 30)
      if (gala.stage !== 'play') await new Promise((done) => setTimeout(done))
    }
  }
  await pass(99)
  expect(on).toEqual([...programme])
  expect(view.show!.bulbs).toBe(10)
  run(view, 5)
  expect(last().over).toBe(true)
  // Once more, from the first act on.
  view.again()
  for (let i = 0; i < 2000 && last().place !== 'ring'; i++) { view.step(1 / 30); await new Promise((done) => setTimeout(done)) }
  expect(last()).toMatchObject({ place: 'ring', act: programme[0], over: false })
  // Leaving while the clothes are changed waits for the velvet, and then leads out.
  on.length = 0
  await pass(1)
  for (let i = 0; i < 2000 && (view.show!.act as Gala).stage !== 'change'; i++) { const gala = view.show!.act as Gala; if (gala.stage === 'play') gala.inner.step = (_, tell) => tell('won'); view.step(1 / 30); await new Promise((done) => setTimeout(done)) }
  view.home()
  for (let i = 0; i < 2000 && last().place !== 'wings'; i++) { view.step(1 / 30); await new Promise((done) => setTimeout(done)) }
  expect(last().place).toBe('wings')
  view.dispose()
}, 120_000)

it('hangs an eighth rack, puts on each of its acts, and shows each one its move', async () => {
  const { view, last } = await open({ levels: { ...thirdNight.levels, seesaw: 3, chest: 3, globe: 3, hoops: 3, monkey: 3, elephant: 3, lady: 3, wheel: 3, cannon: 3, penguins: 3, seals: 3, lion: 3, strong: 3, doves: 3, mirror: 3 } })
  expect(last()).toMatchObject({ night: 7, open: 8 })
  const lessons = { doves: ['follow'], mirror: ['here'], ostrich: ['here'] }
  for (const id of ['doves', 'mirror', 'ostrich'] as const) {
    await enter(view, id, last)
    const hands = new Set<string>()
    for (let i = 0; i < 400; i++) { view.step(1 / 60); hands.add(String(last().lesson)) }
    expect([...hands]).toEqual(expect.arrayContaining(lessons[id]))
    view.home(); run(view, 4)
    expect(last()).toMatchObject({ place: 'wings', night: 7 })
  }
  view.dispose()
}, 60_000)

it('hangs a ninth rack, puts on each of its acts, and shows each one its move', async () => {
  const { view, last } = await open({ levels: { ...thirdNight.levels, seesaw: 3, chest: 3, globe: 3, hoops: 3, monkey: 3, elephant: 3, lady: 3, wheel: 3, cannon: 3, penguins: 3, seals: 3, lion: 3, strong: 3, doves: 3, mirror: 3, ostrich: 3, bubble: 3, rabbits: 3 } })
  expect(last()).toMatchObject({ night: 8, open: 9 })
  const lessons = { bubble: ['hold', 'release'], rabbits: ['here'], giraffe: ['here'] }
  for (const id of ['bubble', 'rabbits', 'giraffe'] as const) {
    await enter(view, id, last)
    const hands = new Set<string>()
    // The hand says to hold; holding, it says when to let go.
    for (let i = 0; i < 500; i++) { view.step(1 / 60); hands.add(String(last().lesson)); if (id === 'bubble' && i === 100) view.input({ kind: 'down', x: 0 }) }
    expect([...hands]).toEqual(expect.arrayContaining(lessons[id]))
    view.home(); run(view, 4)
    expect(last()).toMatchObject({ place: 'wings', night: 8 })
  }
  view.dispose()
}, 60_000)

it('hangs a tenth rack, puts on each of its acts, and shows each one its move', async () => {
  const { view, last } = await open({ levels: { ...thirdNight.levels, seesaw: 3, chest: 3, globe: 3, hoops: 3, monkey: 3, elephant: 3, lady: 3, wheel: 3, cannon: 3, penguins: 3, seals: 3, lion: 3, strong: 3, doves: 3, mirror: 3, ostrich: 3, bubble: 3, rabbits: 3, giraffe: 3, pairs: 3, drums: 3 } })
  expect(last()).toMatchObject({ night: 9, open: 10 })
  for (const id of ['pairs', 'drums', 'beams'] as const) {
    await enter(view, id, last)
    const hands = new Set<string>()
    for (let i = 0; i < 500; i++) { view.step(1 / 60); hands.add(String(last().lesson)) }
    expect([...hands]).toContain('here')
    view.home(); run(view, 4)
    expect(last()).toMatchObject({ place: 'wings', night: 9 })
  }
  view.dispose()
}, 60_000)

it('puts the rider back on the bike after the dressing room, as small as the ball needs', async () => {
  const { view, last } = await open({ levels: { ...thirdNight.levels, seesaw: 3, chest: 3 } })
  await enter(view, 'globe', last)
  view.step(1 / 60)
  const rider = view.scene.transformNodes.filter((node) => node.name === 'acrobat' && node.parent?.name === 'bike')
  expect(rider).toHaveLength(1)
  expect(rider[0].scaling.x).toBeLessThan(1)
  expect(rider[0].position.length()).toBeLessThan(1)
  view.dispose()
}, 60_000)

it('presses the hand down to swing, and lifts it only while letting go is a flight', async () => {
  const { view, last } = await open(thirdNight)
  await enter(view, 'trapeze', last)
  const act = view.show!.act as Trapeze, hands = new Set<string>()
  expect(last().lesson).toBe('hold')
  view.input({ kind: 'down', x: 0 })
  for (let i = 0; i < 60 * 5; i++) { view.step(1 / 60); hands.add(`${last().lesson} ${inTheLight(act)}`) }
  expect([...hands].sort()).toEqual(['hold false', 'release true'])
  while (!inTheLight(act)) view.step(1 / 60)
  view.input({ kind: 'up', x: 0 }); run(view, 1)
  expect(view.show!.bulbs).toBe(1)
  view.dispose()
}, 60_000)

it('draws the artist along the light with a finger on the very light, upright and lying', async () => {
  for (const [width, height] of [[390, 844], [844, 390]]) {
    const { view, last, seen } = await open(thirdNight, { makeEngine: () => noEngine(width, height) })
    await enter(view, 'silks', last)
    expect(last().lesson).toBe('follow')
    // The hand runs along the light, though the page is not told in every frame.
    const from = seen.length
    run(view, 1)
    expect(new Set(seen.slice(from).map((s) => s.spot!.x)).size).toBeGreaterThan(3)
    expect(seen.length - from).toBeLessThan(16)
    const act = view.show!.act as Silks, stage = view.scene, camera = stage.activeCamera!, at: [number, number] = [0, 0]
    const under = (far: number) => {
      onWay(act, far, at); camera.computeWorldMatrix()
      const p = Vector3.Project(new Vector3(at[0] * 2.4, 3.9 + at[1] * 2.4, 0), Matrix.Identity(), camera.getViewMatrix(true).multiply(camera.getProjectionMatrix(true)), new Viewport(0, 0, 1, 1))
      return { x: p.x * 2 - 1, y: 1 - p.y * 2 }
    }
    view.input({ kind: 'down', ...under(0) })
    for (let i = 1; i < 90 && !view.show!.bulbs; i++) { view.input({ kind: 'move', ...under(act.gone + 0.05) }); view.step(1 / 60); if (i === 9) expect(last().lesson).toBeNull() }
    expect(view.show!.bulbs).toBe(1)
    view.dispose()
  }
}, 60_000)

it('shows the way to swipe with the hand, and a swipe that way is the trick', async () => {
  const { view, last } = await open(thirdNight)
  await enter(view, 'seesaw', last)
  const act = view.show!.act as Seesaw, names = ['swipe-right', 'swipe-up', 'swipe-left', 'swipe-down']
  for (let n = 0; n < 2; n++) {
    for (let i = 0; i < 600 && calling(act) < 0; i++) view.step(1 / 60)
    view.step(1 / 60)
    const way = calling(act)
    expect(last().lesson).toBe(names[way])
    view.input({ kind: 'down', x: 0, y: 0 }); view.input({ kind: 'move', x: ways[way][0] * 0.4, y: ways[way][1] * 0.4 }); view.input({ kind: 'up', x: 0, y: 0 })
    view.step(1 / 60); view.step(1 / 60)
    expect(act.done).toBe(1)
    expect(last().lesson).toBeNull()
  }
  view.dispose()
}, 60_000)

it('offers the next act once level 1 is passed, keeps it through levels 2 and 3, and goes there when tapped', async () => {
  const { view, last } = await open({ levels: { juggling: 3, plates: 3 } })
  await enter(view, 'chairs', last)
  expect(last().next).toBe(false)
  pass(view)
  view.setSave({ levels: { juggling: 3, plates: 3, chairs: 1 } })
  run(view, 1)
  expect(last().next).toBe(true)
  // Without a tap the levels go on, and the button stays through them.
  run(view, 6)
  expect(view.show!.level).toBe(2)
  expect(last().next).toBe(true)
  pass(view)
  run(view, 6)
  expect(view.show!.level).toBe(3)
  expect(last().next).toBe(true)
  pass(view)
  run(view, 6)
  expect(last()).toMatchObject({ over: true, next: true })
  view.next()
  await vi.waitFor(() => { run(view, 1); expect(last().act).toBe('rope') })
  run(view, 5)
  expect(last()).toMatchObject({ place: 'ring', act: 'rope', next: false })
  view.dispose()
}, 60_000)

it('keeps the next button through the velvet between levels and honours a tap there', async () => {
  const { view, last } = await open({ levels: { juggling: 3, plates: 3 } })
  await enter(view, 'chairs', last)
  pass(view)
  view.setSave({ levels: { juggling: 3, plates: 3, chairs: 1 } })
  run(view, 1)
  let between = false
  for (let i = 0; i < 600 && view.show!.level === 1; i++) {
    view.step(1 / 60)
    if (last().place === 'between') { between = true; expect(last().next).toBe(true); break }
  }
  expect(between).toBe(true)
  view.next()
  await vi.waitFor(() => { run(view, 1); expect(last().act).toBe('rope') })
  run(view, 5)
  expect(last()).toMatchObject({ place: 'ring', act: 'rope', next: false })
  view.dispose()
}, 60_000)

it('shows the next button on a fresh load and on re-entering an act whose level 1 is passed, never on one that is not', async () => {
  const saved = { levels: { juggling: 3, plates: 3, chairs: 1 } } as CircusSave
  const { view, last } = await open(saved)
  await enter(view, 'chairs', last)
  expect(last().next).toBe(true)
  // Out to the costumes and back in again.
  view.home()
  await vi.waitFor(() => { run(view, 1); expect(last().place).toBe('wings') })
  expect(last().next).toBe(false)
  await enter(view, 'chairs', last)
  expect(last().next).toBe(true)
  view.dispose()
  const fresh = await open({ levels: { juggling: 3, plates: 3 } })
  await enter(fresh.view, 'chairs', fresh.last)
  expect(fresh.last().next).toBe(false)
  fresh.view.dispose()
}, 60_000)

it('keeps the next button when the whole act is played again from the end screen', async () => {
  const { view, last } = await open({ levels: { juggling: 3, plates: 3, chairs: 3 } })
  await enter(view, 'chairs', last)
  expect(last().next).toBe(true)
  for (let level = 1; level <= 3; level++) {
    pass(view)
    run(view, 6)
    expect(last().next).toBe(true)
  }
  expect(last().over).toBe(true)
  view.again()
  await vi.waitFor(() => { run(view, 1); expect(last().place).toBe('ring'); expect(view.show!.level).toBe(1) })
  expect(last().next).toBe(true)
  view.dispose()
}, 120_000)

it('offers no next act in the grand show', async () => {
  const everything = { levels: Object.fromEntries(actIds.map((id) => [id, 3])) } as CircusSave
  const { view, last } = await open(everything)
  view.choose('gala')
  await vi.waitFor(() => expect(view.show).not.toBeNull())
  run(view, 5)
  expect(last().place).toBe('ring')
  expect(last().next).toBe(false)
  view.dispose()
}, 60_000)
