import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { beforeAll, expect, it, vi } from 'vitest'

vi.mock('../../../doorModels', async (load) => {
  const real = await load<typeof import('../../../doorModels')>()
  const { doorGroups, doorShapes } = await import('../../../doorShapes')
  return { ...real, loadDoorModels: async () => Object.fromEntries(real.doorModelNames.map((name) => [name, Object.fromEntries(doorGroups[name].map((g) => [g, real.joined(doorShapes[name][g])]))])) }
})

import type { ParkPlantId } from '../../../friends'
import { makeGeometry } from '../../../geometry'
import { areas, brothFlood, house, otherGate, otherX, useMap } from '../../../otherSide'
import { makeSeeThrough } from '../../../seeThrough'
import { seeThrough } from '../../../seeThrough.hot'
import { drop, createGuard, join, mostPeople, pick, pour, putDown, ring, type Guard } from '../gameplay/guard'
import { stepGuard } from '../gameplay/guard.hot'
import { forMany } from '../gameplay/forMany'
import { castFilm, film, lock, lostFor, reach } from '../app/keyFilm.hot'
import { levels, prices } from '../gameplay/levels'
import { otherAir } from './otherAir'
import type { Lit } from './lessonLight.hot'
import { raiseOtherStage, type OtherStage } from './otherStage'

let scene: Scene, camera: FreeCamera, stage: OtherStage, effect: ReturnType<typeof makeSeeThrough>, before: number
beforeAll(async () => {
  scene = new Scene(new NullEngine())
  scene.useRightHandedSystem = true
  camera = new FreeCamera('eye', new Vector3(0, 4, 8), scene)
  scene.activeCamera = camera
  effect = makeSeeThrough(scene)
  before = scene.meshes.length
  stage = (await raiseOtherStage(scene, makeGeometry(scene), async () => 50))!
})
const own = () => scene.meshes.slice(before)

it('draws nothing of it in the city', () => {
  expect(own().length).toBeGreaterThan(5)
  stage.setEnabled(false)
  expect(own().filter((m) => m.isEnabled())).toEqual([])
  stage.setEnabled(true)
  expect(own().some((m) => m.isEnabled())).toBe(true)
  stage.setEnabled(false)
})

it('stays few in number, all of it over there', () => {
  stage.setEnabled(true)
  // What a fight needs waits switched off.
  expect(own().filter((m) => m.isEnabled()).length).toBeLessThan(41)
  stage.setEnabled(false)
  // Each of the six places has lights, pools and its own thing to guard, so that it can go dark.
  // The house is cut into the hall and what falls in the last level; its ruins, fires, arcs and the three places held
  // there wait switched off. The holes of the pho street and the ring round the one about to open are two layers more, and the
  // bamboo, its ring and the ground it covers, a lantern and its light are six: all switched off where there is none.
  // Whatever a map has for the fourth who comes along, a way, a place and what is guarded there, is seven, and waits switched off too.
  // The key of the gate is six more: its pieces, the whole of it, its light and glitter, the lock and its shackle; and the two leaves turn on their own.
  expect(own().length).toBeLessThan(162)
  // The layers of a fight lie at the middle; their instances are over there.
  for (const mesh of own().filter((m) => !m.name.startsWith('guard '))) {
    mesh.computeWorldMatrix(true)
    mesh.refreshBoundingInfo({})
    if (!mesh.name.endsWith(' sky')) expect(mesh.getBoundingInfo().boundingBox.minimumWorld.x, mesh.name).toBeGreaterThan(otherX - 160)
  }
})

it('gives up when the lobby is gone', async () => {
  expect(await raiseOtherStage(scene, makeGeometry(scene), async () => null)).toBeNull()
})

it('lets the walls in the way turn see-through, and keeps the ceiling over whoever is inside', () => {
  stage.setEnabled(true)
  const hidden = (eye: Vector3, x: number, z: number) => {
    for (let i = 0; i < 40; i++) effect.step(eye, { x, y: 0.05, z }, true, 0.05)
    return Array.from({ length: seeThrough.count }, (_, i) => ({ low: seeThrough.spans[i * 4], z0: seeThrough.sides[i * 4 + 1], z1: seeThrough.sides[i * 4 + 3], fade: seeThrough.fade[i] })).filter(({ fade }) => fade > 0.5)
  }
  // In the hall, looking to the street: nothing over one's head goes.
  expect(hidden(new Vector3(otherX, 3.4, -21), otherX, -27).some(({ low }) => low > 3)).toBe(false)
  // In the garden on the left, seen from inside the house: that wall gives way.
  const gone = hidden(new Vector3(otherX - 15.5, 3.6, -26), otherX - 21, -26)
  expect(gone.some(({ low, z0, z1 }) => low < 1 && z0 < -24 && z1 > -28)).toBe(true)
  stage.setEnabled(false)
})

it('keeps the roofs of the wings and the porch out of the hall', () => {
  const at = scene.getMeshByName('other house')!.getVerticesData('position')!, poking: string[] = []
  for (let i = 0; i < at.length; i += 3) {
    const [x, y, z] = [Math.abs(at[i]), at[i + 1], at[i + 2]]
    // Beside the columns, over the doors and under the ceiling the hall has bare walls.
    if (y > 5 && y < 7 && x < house.hall - 0.35 && z > house.outer.z0 + 0.35 && z < house.outer.z1 - 0.35 && x > 4.45) poking.push([at[i], y, z].map((v) => v.toFixed(2)).join(' '))
    if (y > 5.1 && y < 6.4 && x < 2.4 && x > 1.4 && z > house.outer.z0 + 0.35 && z < house.outer.z0 + 1.5) poking.push([at[i], y, z].map((v) => v.toFixed(2)).join(' '))
  }
  expect(poking.slice(0, 5)).toEqual([])
})

it('brings the sky, the fog and the light back as they were', () => {
  const sun = new DirectionalLight('sun', new Vector3(0, -1, 0), scene), ambient = new HemisphericLight('sky', new Vector3(0, 1, 0), scene), rim = new DirectionalLight('rim', new Vector3(0, -1, 0), scene)
  scene.fogColor = Color3.FromHexString('#e88565')
  scene.fogDensity = 0.0044
  camera.maxZ = 720
  const air = otherAir(scene, camera, { sun, ambient, rim })
  air.set(true)
  expect(scene.fogDensity).toBeCloseTo(0.021, 5)
  expect(camera.maxZ).toBe(160)
  // The evening falls in the city meanwhile, and that is what one comes back to.
  scene.fogColor.copyFrom(Color3.FromHexString('#12203d'))
  air.rebase()
  expect(scene.fogColor.toHexString()).toBe('#476F70')
  air.set(false)
  expect(scene.fogColor.toHexString()).toBe('#12203D')
  expect(scene.fogDensity).toBe(0.0044)
  expect(camera.maxZ).toBe(720)
  expect(scene.meshes.every((m) => m instanceof Mesh)).toBe(true)
})

// --- the fight -----------------------------------------------------------------
type Layered = Mesh & { thinInstanceCount: number }
const layer = (name: string) => scene.meshes.find((m) => m.name === name) as Layered
const drawn = (name: string) => layer(name).isEnabled(false) ? layer(name).thinInstanceCount : 0
/** Where the nth of a layer is drawn, on the ground. */
const at = (name: string, n: number) => { const m = layer(name)._thinInstanceDataStorage.matrixData!; return [m[n * 16 + 12], m[n * 16 + 14]] }
const everyone = (Object.keys(prices) as ParkPlantId[]).map((id) => ({ id, hearts: 3 as const, lent: false }))
const draw = (g: Guard | null, dt = 1 / 60) => { stage.show(g); stage.step(dt, 1, camera.position, otherX, -5) }
function crowded(level = 2) {
  const g = createGuard({ ...levels[level], light: 9999 }, everyone, 3)
  everyone.forEach(({ id }, i) => { pick(g, id); putDown(g, otherX - 5 + i * 2, -24, 0) })
  g.me.z = -25
  ring(g)
  return g
}

it('a fight never makes new meshes', () => {
  stage.setEnabled(true)
  const g = crowded(), meshes = scene.meshes.length, materials = scene.materials.length
  let most = 0
  for (let i = 0; i < 60 * 40 && g.phase === 'wave'; i++) { stepGuard(g, 1 / 60); draw(g); most = Math.max(most, drawn('guard zombie body') + drawn('guard zombie-toc body')) }
  expect(most).toBeGreaterThan(2)
  expect([scene.meshes.length, scene.materials.length]).toEqual([meshes, materials])
})

it('zombies stand where the rules say, and whoever is gone is not drawn', () => {
  const g = crowded()
  for (let i = 0; i < 600; i++) { stepGuard(g, 1 / 60); draw(g) }
  const on = g.foes.filter((f) => f.on && f.kind === 'thuong')
  expect(on.length).toBeGreaterThan(0)
  expect(drawn('guard zombie body')).toBe(on.length)
  on.forEach((foe, i) => { const [x, z] = at('guard zombie body', i); expect(Math.hypot(x - foe.x, z - foe.z)).toBeLessThan(0.01) })
  for (const foe of g.foes) foe.on = false
  draw(g)
  expect(drawn('guard zombie body')).toBe(0)
  draw(null)
  expect(drawn('guard sen plant')).toBe(0)
})

it('draws every friend however many stand there', () => {
  stage.setEnabled(true)
  const g = createGuard({ ...levels[0], light: 9999 }, everyone)
  for (let z = -20, n = 0; n < 40; z -= 1.3) for (let x = otherX - 26; n < 40 && x < otherX + 26; x += 1.3) if (pick(g, 'duaHau') && (putDown(g, x, z, 0) || (drop(g), false))) n++
  Object.assign(g.me, { x: otherX, z: -29 })
  pick(g, 'ot')
  draw(g)
  expect(drawn('guard duaHau plant')).toBe(40)
  expect(drawn('guard cover')).toBe(40)
  drop(g)
})

it('a carried friend is shown faint in front, with a ring that says whether it may stand there', () => {
  const g = createGuard(levels[0], everyone)
  Object.assign(g.me, { x: otherX, z: -25, yaw: 0 })
  pick(g, 'duaHau')
  draw(g)
  expect(layer('guard held duaHau plant').visibility).toBeLessThan(1)
  expect([drawn('guard held duaHau plant'), drawn('guard duaHau plant'), drawn('guard free'), drawn('guard taken')]).toEqual([1, 0, 2, 0])
  expect(at('guard held duaHau plant', 0)[1]).toBeLessThan(-26)
  // Facing the wall of the house, there is no room.
  Object.assign(g.me, { x: otherX + 8, z: -31.4, yaw: Math.PI })
  draw(g)
  expect([drawn('guard free'), drawn('guard taken')]).toEqual([0, 2])
})

it('shows where a friend does well by its double on a plot, and points at a zombie from clear above its head', () => {
  const g = createGuard(levels[0], everyone)
  Object.assign(g.me, { x: otherX, z: -22, yaw: 0 })
  pick(g, 'duaHau')
  g.hint = { x: otherX, z: -28 }
  draw(g)
  // In hand and on the plot, and no circle beside the plot's own.
  expect([drawn('guard plot'), drawn('guard held duaHau plant'), drawn('guard free'), drawn('guard mark')]).toEqual([1, 2, 0, 0])
  Object.assign(g.me, { z: -26.6 })
  draw(g)
  // The plot has a rim of its own: over it comes only the circle the friend looks after.
  expect([drawn('guard plot'), drawn('guard held duaHau plant'), drawn('guard free')]).toEqual([1, 1, 1])
  drop(g)
  draw(g)
  expect([drawn('guard plot'), drawn('guard mark')]).toEqual([0, 1])
  expect(at('guard mark', 0)[1]).toBeLessThan(-27)
  expect(layer('guard mark').thinInstanceGetWorldMatrices()[0].m[13]).toBeGreaterThan(3)
})

it('the street lights up with each level held', () => {
  const lit = () => scene.meshes.filter((m) => m.name.startsWith('held ') && m.isEnabled(false)).length
  stage.setHeld(0)
  const dark = lit()
  stage.setHeld(1)
  const one = lit()
  stage.setHeld(2)
  expect(dark).toBe(0)
  expect(one).toBeGreaterThan(dark)
  expect(lit()).toBeGreaterThan(one)
  stage.setHeld(0)
  expect(lit()).toBe(dark)
})

it('the gate over there goes dark once all is lost', () => {
  const g = crowded(), glow = () => stage.gate.meshes.filter((m) => m.material?.name === 'gate lamp lit').length
  draw(g)
  const all = glow()
  g.phase = 'lost'
  draw(g)
  expect(glow()).toBeLessThan(all)
})

it('a place that is taken goes dark, and its friends sleep until it is won back', () => {
  const g = createGuard({ ...levels[1], light: 9999 }, everyone, 3), lights = (area: number) => scene.meshes.filter((m) => m.name === `other lights ${area}` || m.name === `other pools ${area}`).map((m) => m.isEnabled(false))
  Object.assign(g.me, { x: otherX, z: -5 })
  pick(g, 'duaHau')
  putDown(g, areas[0].lamp.x + 2.4, areas[0].lamp.z, 0)
  draw(g)
  expect([lights(0), lights(1)]).toEqual([[true, true], [true, true]])
  const turn = () => Array.from(layer('guard duaHau plant')._thinInstanceDataStorage.matrixData!.slice(0, 11))
  const awake = turn()
  g.areas[0].hold = 0
  draw(g)
  expect([lights(0), lights(1)]).toEqual([[false, false], [true, true]])
  expect(turn()).not.toEqual(awake)
  g.areas[0].hold = 3
  draw(g)
  expect(lights(0)).toEqual([true, true])
  // Back in the calm of the house without a fight, all of them burn.
  g.areas[0].hold = 0
  draw(g)
  draw(null)
  expect(lights(0)).toEqual([true, true])
})

it('raises the pho street beside the house, and shows one of them at a time', async () => {
  stage.setEnabled(true)
  const on = (name: string) => own().some((m) => m.name === name && m.isEnabled())
  expect([stage.has(1), stage.has(2)]).toEqual([true, false])
  expect(await stage.raise(2, async () => 50)).toBe(true)
  expect([on('other house'), on('pho street')]).toEqual([true, false])
  const g = createGuard({ ...levels[3], light: 9999 }, everyone, 3)
  try {
    stage.lay(2)
    expect([on('other house'), on('pho street'), on('pho silk'), on('other lights 0')]).toEqual([false, true, true, false])
    // Where the alley for a fourth runs into the street, the paving is a piece of its own; the leaves of the gate are two.
    expect(own().filter((m) => m.isEnabled()).length).toBeLessThan(46)
    ring(g)
    Object.assign(g.foes[0], { on: true, kind: 'non', armor: 2, hp: 3, x: otherX, z: -20 })
    Object.assign(g.foes[1], { on: true, kind: 'xo', armor: 5, hp: 3, x: otherX + 2, z: -20 })
    pour(g)
    draw(g)
    expect([drawn('guard hat'), drawn('guard bucket'), drawn('guard broth')]).toEqual([1, 1, 1])
    expect(at('guard broth', 0)[1]).toBeCloseTo(brothFlood.z)
    g.areas[2].hold = 0
    g.areas[2].hurt = 9
    draw(g)
    expect([on('pho lights 1'), on('pho lights 2')]).toEqual([true, false])
  } finally {
    useMap(1)
    stage.lay(1)
  }
  expect([on('other house'), on('pho street'), on('pho lights 2')]).toEqual([true, false, false])
  expect(drawn('guard broth')).toBe(0)
})

it('a level shows its own ways and places and no others: on the ground, from above, and where they come from', () => {
  stage.setEnabled(true)
  const shut = () => [1, 2].map((way) => own().find((m) => m.name === `other block ${way}`)!.isEnabled(false))
  const guarded = () => [0, 1, 2].map((i) => own().find((m) => m.name === `other glow ${i}`)!.isEnabled(false))
  const laid = () => [0, 1, 2].map((way) => own().find((m) => m.name === `other path ${way}`)!.isEnabled(false)), tour = { on: 1, drawn: 1, place: -1 }
  const look = (level: number) => {
    const g = createGuard(levels[level], everyone, 3)
    stage.show(g, tour as never)
    stage.step(1 / 60, 1, camera.position, otherX, -5)
    const above = drawn('guard route')
    ring(g)
    draw(g)
    return [laid(), shut(), guarded(), above > 0, drawn('guard mark'), drawn('guard beacon')]
  }
  try {
    expect(look(0)).toEqual([[true, false, false], [true, true], [true, false, false], true, 1, 1])
    expect(look(1)).toEqual([[true, true, true], [false, false], [true, true, true], true, 3, 3])
    // The last one lies in ruins: three places round the gate are held, with arcs round it until they come.
    const ruin = () => ['other house', 'other wings', 'other garden', 'other ruins', 'other fires'].map((name) => own().find((m) => m.name === name)!.isEnabled(false))
    expect(ruin()).toEqual([true, true, true, false, false])
    expect(look(2)).toEqual([[false, false, false], [false, false], [false, false, false], false, 0, 3])
    expect([0, 1, 2].map((i) => own().find((m) => m.name === `ruin glow ${i}`)!.isEnabled(false))).toEqual([true, true, true])
    expect(ruin()).toEqual([true, false, false, true, true])
    expect(look(0)).toEqual([[true, false, false], [true, true], [true, false, false], true, 1, 1])
  } finally { createGuard(levels[0], []) }
})

it('rings and domes every place to hold, turns red the one under attack, and puts a red cover over the one lost', () => {
  stage.setEnabled(true)
  const g = createGuard(levels[1], everyone), marks = () => ['beacon', 'dome', 'motes', 'beacon hit', 'dome hit'].map((name) => drawn(`guard ${name}`))
  draw(g)
  expect(marks()).toEqual([3, 3, 3, 0, 0])
  g.areas[0].hurt = 0
  draw(g)
  expect(marks()).toEqual([2, 2, 3, 1, 1])
  g.areas[1].hold = 0
  draw(g)
  expect(marks()).toEqual([1, 1, 2, 1, 2])
  // Four people hold four, and every one of them is marked and has light on the ground there.
  const many = createGuard(forMany(levels[1], 4), everyone), melons = () => own().filter((m) => /glow \d/.test(m.name) && m.isEnabled()).length
  draw(g)
  const three = melons()
  draw(many)
  expect(marks()).toEqual([4, 4, 4, 0, 0])
  expect(melons()).toBeGreaterThan(three)
  draw(createGuard(levels[1], everyone))
  expect(marks()).toEqual([3, 3, 3, 0, 0])
  // The dome stands clear of what it covers.
  const at = scene.getMeshByName('guard dome')!.getVerticesData('position')!
  expect(Math.max(...Array.from(at).filter((_, i) => i % 3 === 1))).toBeGreaterThan(3.6)
  expect(scene.meshes.some((mesh) => mesh.name === 'guard beam' || mesh.name.includes('shield'))).toBe(false)
})

it('the lesson: one night, one lamp on one thing at a time, and all of it is undone', () => {
  const walker = new TransformNode('walker', scene), body = new Mesh('body', scene), at = { x: 398.6, z: -6.6 }
  body.parent = walker
  const named = (name: string) => scene.getMeshByName(name)!
  const teach = (lit: Lit) => { for (let t = 0; t < 1; t += 0.1) stage.teach(lit, at, walker, 0.1) }
  const lit = () => scene.meshes.filter((mesh) => mesh.name.startsWith('lesson pool') && mesh.isEnabled(false)).map(({ name }) => name)
  teach('ring')
  const night = named('lesson dark').visibility
  expect(night).toBeGreaterThan(0.5)
  expect(lit()).toEqual(['lesson pool green'])
  expect(+named('lesson pool green').position.z.toFixed(2)).toBe(-6.6)
  // Whoever it is about comes after the dark; the marks of other places stay in it.
  expect(body.renderingGroupId).toBeGreaterThan(named('lesson dark').renderingGroupId)
  expect(named('guard here').renderingGroupId).toBe(body.renderingGroupId)
  expect(named('guard beacon').renderingGroupId).toBe(0)
  const bright = named('lesson pool green').visibility
  teach('set')
  expect(lit()).toEqual(['lesson pool green'])
  expect(named('lesson pool green').visibility).toBeLessThan(bright)
  expect(named('lesson pool green').visibility).toBeGreaterThan(0.4)
  expect(body.renderingGroupId).toBeGreaterThan(0)
  for (const [step, who, steered] of [['night', [], false], ['friend', ['guard ot plant', 'guard zombie body'], false], ['foe', ['guard zombie body'], true], ['crowd', ['guard zombie body'], false]] as const) {
    teach(step)
    // As dark in every step, or the screen would flicker.
    expect(named('lesson dark').visibility, step).toBe(night)
    expect(lit(), step).toHaveLength(step === 'night' ? 0 : 1)
    expect(['guard ot plant', 'guard zombie body'].filter((name) => named(name).renderingGroupId > 0), step).toEqual(who)
    expect(body.renderingGroupId > 0, step).toBe(steered)
  }
  teach('none')
  expect(scene.meshes.filter(({ name, renderingGroupId }) => renderingGroupId && !name.startsWith('lesson')).map(({ name }) => name)).toEqual([])
  expect(scene.meshes.filter((mesh) => mesh.name.startsWith('lesson') && mesh.isEnabled(false))).toEqual([])
  expect(stage.teach('none', at, walker, 0.1)).toBe(false)
  walker.dispose()
})

it('rings each guardian in the colour of whose it is, and nobody alone', () => {
  const rings = () => scene.meshes.filter(({ name }) => name.startsWith('guard owner ')) as Mesh[]
  const melon = [{ id: 'duaHau' as const, hearts: 1 as const, lent: false }]
  useMap(1)
  const put = (g: Guard, who: number, x: number) => {
    g.me = g.people[who]
    expect(pick(g, 'duaHau') && putDown(g, g.me.x + x, g.me.z - 3, 0)).toBe(true)
  }
  stage.setEnabled(true)
  const alone = createGuard(levels[0], melon, 3)
  put(alone, 0, 0)
  draw(alone)
  expect(rings()).toEqual([])
  const g = createGuard(levels[0], melon, 3)
  join(g, melon)
  put(g, 0, -1.5)
  put(g, 1, 1.5)
  draw(g)
  expect(rings()).toHaveLength(mostPeople)
  expect(rings().map(({ thinInstanceCount }) => thinInstanceCount)).toEqual([1, 1, ...Array.from({ length: mostPeople - 2 }, () => 0)])
  // Over there only, like all of it.
  expect(rings().every(({ layerMask }) => layerMask === own()[0].layerMask)).toBe(true)
  stage.setEnabled(false)
})

it('turns a piece of the key over every place, and over the head of whoever took one', () => {
  stage.setEnabled(true)
  const g = createGuard(forMany(levels[1], 4), everyone)
  draw(g)
  expect(drawn('guard key piece')).toBe(4)
  g.areas[1].hold = 0
  const foe = g.foes[0], { x, z } = areas[1].lamp
  Object.assign(foe, { on: true, kind: 'thuong', hp: 3, x: x + 1, z, camp: 1, campX: x + 1, campZ: z })
  draw(g)
  expect(drawn('guard key piece')).toBe(4)
  expect(at('guard key piece', 1)[0]).toBeCloseTo(x + 1, 3)
  expect(['great key', 'lock', 'shackle'].map((name) => drawn(`guard ${name}`))).toEqual([0, 0, 0])
  draw(null)
  expect(drawn('guard key piece')).toBe(0)
})

it.each([1, 3, 4])('a loss of %i pieces: they close into one key, the first of them opens the lock, and they flood through', (pieces) => {
  stage.setEnabled(true)
  const g = createGuard(pieces === 1 ? levels[0] : pieces === 3 ? levels[1] : forMany(levels[1], 4), everyone)
  for (const area of g.areas) area.hold = 0
  Object.assign(g, { phase: 'lost', through: 0 })
  for (let i = 0; i < 6; i++) Object.assign(g.foes[i], { on: true, kind: 'thuong', hp: 3, x: otherX + i, z: -9, camp: -1 })
  const seen = (t: number) => {
    castFilm(g, t, 1)
    stage.show(g, { on: 2, t, drawn: 0, place: -1 })
    stage.step(1 / 60, 1, camera.position, otherX, -5)
    return ['key piece', 'great key', 'lock'].map((name) => drawn(`guard ${name}`))
  }
  const leaf = () => scene.meshes.filter(({ name }) => name === 'gate leaf 1').map(({ rotation }) => rotation.y)[0], open = (seen(0), leaf())
  expect(seen(film.gather + 0.5)).toEqual([pieces, 0, 1])
  const shut = leaf()
  expect(shut).not.toBeCloseTo(open, 1)
  expect(seen(film.merge + 0.2)).toEqual([0, 1, 1])
  // In the hand of the one who leads, its tip in the lock.
  seen(film.turn + 0.1)
  const [x, z] = at('guard great key', 0)
  expect([x, z + reach]).toEqual([expect.closeTo(otherGate.x, 1), expect.closeTo(otherGate.z + lock.z, 1)])
  expect(Math.hypot(x - g.foes[0].x, z - g.foes[0].z)).toBeLessThan(1.4)
  expect(g.foes.filter(({ on, z }) => on && z > otherGate.z)).toEqual([])
  seen(film.burst + film.burstLong)
  expect(leaf()).not.toBeCloseTo(shut, 1)
  seen(lostFor)
  expect(g.foes[0].z).toBeGreaterThan(otherGate.z)
  // Open again for the next round, and nothing of the film is left.
  draw(createGuard(levels[1], everyone))
  expect([leaf(), drawn('guard great key'), drawn('guard lock')]).toEqual([open, 0, 0])
})

it('takes away the maps nobody needs, all that belongs to them, and raises them again', async () => {
  stage.setEnabled(true)
  stage.lay(1)
  const others = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const
  stage.keepOnly([])
  const count = () => ({ meshes: scene.meshes.length, geometries: scene.geometries.length, paints: scene.materials.length, nodes: scene.transformNodes.length }), least = count()
  for (const map of others) {
    expect(await stage.raise(map, async () => 50)).toBe(true)
    expect(count().meshes, `map ${map}`).toBeGreaterThan(least.meshes)
    stage.lay(map)
    // Its walls fade for whoever stands behind one, which makes copies of them.
    for (let i = 0; i < 6; i++) effect.step(new Vector3(otherX, 4, otherGate.z - 2 - i * 5), { x: otherX, y: 0.05, z: otherGate.z - 12 - i * 5 }, true, 0.05)
    stage.lay(1)
    stage.keepOnly([])
    expect(stage.has(map)).toBe(false)
    expect(count(), `map ${map}`).toEqual(least)
  }
  // The one that is shown always stays, and whatever is asked for.
  expect(await stage.raise(2, async () => 50)).toBe(true)
  stage.lay(2)
  stage.keepOnly([1])
  expect([stage.has(1), stage.has(2)]).toEqual([true, true])
  stage.lay(1)
  stage.setEnabled(false)
}, 60000)

it('hangs a bar over whoever fights: as full as they are, red when little is left, and none in the calm while they are whole', () => {
  const g = createGuard(levels[0], [{ id: 'duaHau', hearts: 1, lent: false }], 2), eye = new Vector3(g.me.x, 6, g.me.z + 8)
  const bar = (name: string) => {
    const mesh = scene.meshes.find((m) => m.name === `guard ${name}`) as Mesh
    // What is drawn now: `thinInstanceGetWorldMatrices` remembers what it read first.
    const at = mesh._thinInstanceDataStorage.matrixData!
    return mesh.isEnabled() ? Math.hypot(at[0], at[1], at[2]) : 0
  }
  const draw = () => { stage.show(g); stage.step(1 / 60, 1, eye, g.me.x, g.me.z) }
  stage.setEnabled(true)
  draw()
  expect(bar('life plate')).toBe(0)
  g.phase = 'wave'
  draw()
  const whole = bar('life')
  expect(whole).toBeGreaterThan(0.5)
  g.me.power = g.me.hero.power / 2
  draw()
  expect(bar('life')).toBeCloseTo(whole / 2)
  g.me.power = 1
  draw()
  expect([bar('life'), bar('life low') > 0]).toEqual([0, true])
  g.me.down = 2
  draw()
  expect(bar('life plate')).toBe(0)
  stage.show(null)
  stage.setEnabled(false)
})
