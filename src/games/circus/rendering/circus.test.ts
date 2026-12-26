// @vitest-environment happy-dom
import { readFileSync } from 'node:fs'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Viewport } from '@babylonjs/core/Maths/math.viewport'
import { readAppearance } from '../../../characterAppearance'
import type { Chairs } from '../gameplay/chairs'
import { hangingX } from '../gameplay/chairs'
import { hatX, type Hats } from '../gameplay/hats'
import type { ActId, CircusSave } from '../save/circusSave'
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

async function open(save: CircusSave = { stars: {} }, more: Partial<CircusOptions> = {}) {
  const seen: Seen[] = [], passed: [ActId, number][] = [], sound = quiet()
  const view = mountCircus(document.createElement('canvas'), { look: readAppearance(null), calm: false, muted: false, save, makeEngine: () => noEngine(), sound, onSeen: (s) => seen.push(s), onPassed: (id, stars) => passed.push([id, stars]), ...more })
  await view.ready
  run(view, 3)
  return { view, seen, passed, sound, last: () => seen[seen.length - 1] }
}
const run = (view: CircusView, seconds: number) => { for (let i = 0; i < seconds * 60; i++) view.step(1 / 60) }
async function enter(view: CircusView, id: ActId, last: () => Seen) {
  view.choose(id)
  await vi.waitFor(() => expect(view.show).not.toBeNull())
  run(view, 5)
  expect(last()).toMatchObject({ place: 'ring', act: id })
}
/** Drops every chair right over the tower until the act is passed. */
function pass(view: CircusView) {
  for (let i = 0; i < 60 * 120 && view.show!.phase !== 'won'; i++) {
    const act = view.show!.act as Chairs, breath = view.show!.part === 'breath'
    if (breath ? act.clock % 2.6 > 2 && act.clock % 2.6 < 2.3 && act.clock > 2.6 : act.ready && !act.dropping && Math.abs(hangingX(act) - act.topX) < 0.1) view.input({ kind: 'down', x: 0 })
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

it('tells of a passed act once, and only goes on when the stars are out', async () => {
  const { view, passed, last } = await open()
  await enter(view, 'chairs', last)
  expect(last().lesson).toBe('tap')
  view.again()
  expect(last().place).toBe('ring')
  pass(view)
  expect(last().over).toBe(false)
  run(view, 6)
  expect(passed).toEqual([['chairs', 3]])
  expect(last()).toMatchObject({ over: true, lesson: null })
  view.home()
  run(view, 4)
  expect(last()).toMatchObject({ place: 'wings', act: null, over: false })
  expect(passed).toHaveLength(1)
  view.dispose()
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
  const { view, sound } = await open({ stars: {} }, { makeEngine: () => (engine = noEngine()) })
  view.choose('plates')
  view.dispose()
  view.dispose()
  await new Promise((done) => setTimeout(done, 300))
  expect(engine!.scenes).toHaveLength(0)
  expect(sound.dispose).toHaveBeenCalledTimes(1)
}, 60_000)

const firstNight: CircusSave = { stars: { juggling: 1, plates: 2, chairs: 3 } }

it('keeps the second rack dark until every act of the first night is passed', async () => {
  const { view, last } = await open({ stars: { juggling: 3, plates: 3 } })
  expect(last()).toMatchObject({ night: 0, open: 1 })
  view.turn(-1)
  expect(last().night).toBe(0)
  view.turn(1)
  expect(last().night).toBe(1)
  expect(view.spots().map(({ id }) => id)).toEqual(['rope', 'spinning', 'hats'])
  view.choose('rope')
  run(view, 3)
  expect(last().place).toBe('wings')
  view.turn(1)
  expect(last().night).toBe(1)
  view.dispose()
}, 60_000)

it('stands before the second rack for a save that has passed the first night, and puts on each of its acts', async () => {
  const { view, last } = await open(firstNight)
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
  const opened = await open({ stars: { juggling: 1, plates: 1 } }, { onPassed: (id, stars) => view.setSave({ stars: { juggling: 1, plates: 1, [id]: stars } }) })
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

it('lifts the very hat that is touched, upright and lying', async () => {
  for (const [width, height] of [[390, 844], [844, 390]]) {
    const { view, last } = await open(firstNight, { makeEngine: () => noEngine(width, height) })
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
