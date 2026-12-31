import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Material } from '@babylonjs/core/Materials/material'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Scene } from '@babylonjs/core/scene'
import { afterEach, expect, it, vi } from 'vitest'
import { type Lagoon, blockSchool, configureLagoon, loadSchool, loadVoyage, selectVoyage } from './lagoon'
import { actorCell, drawActor, renderLagoon, voyageColumn } from './lagoon.hot'
import { route } from '../../modes/pond/adventure'
import { drawVoyageActor } from '../art/voyageArt.hot'
import { gearFxRow } from '../gearAtlas'
import { drawFishing } from '../art/fishingArt.hot'
import { pondRun } from '../../gameplay/fishing'
import { pondStages } from '../../modes/pond/pond.hot'
import spec from '../../../../assets/fishing/lagoon.json'

const progress = { album: 0, motor: false }
afterEach(() => vi.unstubAllGlobals())

it('projects all 16 Forma cells through one right-handed Babylon mesh and preserves joints', async () => {
  const engine = new NullEngine({ renderWidth: 512, renderHeight: 640, textureSize: 640, deterministicLockstep: false, lockstepMaxSteps: 1 })
  try {
    const scene = new Scene(engine)
    const material = configureLagoon(scene)
    const data = await readFile('src/assets/fishing/lagoon.glb')
    vi.stubGlobal('fetch', async () => new Response(data))
    const mesh = await loadSchool(scene, material, new AbortController().signal)
    expect(mesh).toBeTruthy()
    expect(mesh!.getTotalIndices()).toBe(3 * spec.triangles)
    expect(mesh!.sideOrientation).toBe(Material.CounterClockWiseSideOrientation)
    expect(mesh!.subMeshes).toHaveLength(1)
    const pos = mesh!.getVerticesData('position')!
    const colors = mesh!.getVerticesData('color')!
    const cells = Array.from({ length: 16 }, () => new Set<number>())
    for (let i = 0; i < pos.length / 3; i++) {
      const slot = Math.round(pos[i * 3] / 4) - Math.round(pos[i * 3 + 1] / 4) * 4
      cells[slot].add(colors[i * 4 + 3])
    }
    expect(cells.every(parts => parts.has(0))).toBe(true)
    expect(cells.slice(0, 7).every(fish => fish.has(1) && fish.has(2))).toBe(true)
    expect(cells[9].has(3)).toBe(true)
    expect(cells[15].has(6)).toBe(true)
    scene.render()
    const viewport = scene.activeCamera!.viewport.toGlobal(512, 640)
    for (let slot = 0; slot < 20; slot++) {
      const col = slot % 4
      const row = Math.floor(slot / 4)
      const point = Vector3.Project(new Vector3(col * 4, -row * 4, 0), Matrix.Identity(), scene.getTransformMatrix(), viewport)
      expect(point.x).toBeCloseTo(64 + col * 128)
      expect(point.y).toBeCloseTo(64 + row * 128)
    }
  } finally { engine.dispose() }
})

it('retains the procedural school and the Canvas path when the download fails', async () => {
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine)
    const material = configureLagoon(scene)
    const fallback = blockSchool(scene, material)
    vi.stubGlobal('fetch', async () => new Response('', { status: 404 }))
    await expect(loadSchool(scene, material, new AbortController().signal)).rejects.toThrow('404')
    await expect(loadVoyage(scene, material, new AbortController().signal)).rejects.toThrow('404')
    expect(fallback.getTotalVertices()).toBeGreaterThan(0)
    expect(fallback.isDisposed()).toBe(false)
    const run = pondRun(2, progress, 2)
    expect(renderLagoon(null, run, 0)).toBeNull()
    expect(drawActor({} as CanvasRenderingContext2D, null, run, run.fish[0], 1, 0)).toBe(false)
  } finally { engine.dispose() }
})

it('routes Adventure fish, hazards and four bosses separately from power-ups', () => {
  const slots = new Set<number>()
  const bosses: number[] = []
  for (let stage = 1; stage <= pondStages.length; stage++) {
    const run = pondRun(11, progress, stage)
    if (run.voyage) continue
    for (const fish of run.fish) if (!fish.power) slots.add(actorCell(run, fish))
    if (pondStages[stage - 1].boss) bosses.push(actorCell(run, run.fish[0]))
  }
  expect(slots).toEqual(new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 13, 14]))
  expect(bosses).toEqual([3, 4, 5, 6])
})

it.each([4, 8, 12, 16])('keeps the stage %i boss model during the splash', stage => {
  const run = pondRun(11, progress, stage)
  run.phase = 'splash'
  run.feedback = 'splash'
  run.feedbackAt = run.motion
  run.runaway = run.fish[0]
  run.runaway.readyAt = Infinity
  const slot = actorCell(run, run.runaway)
  const canvas = { width: 640 } as HTMLCanvasElement
  const lagoon = { canvas, loaded: true, ready: true, updated: run.motion / 1000, night: run.spot === 'night', struggle: false } as Lagoon
  const drawImage = vi.fn()
  const noop = () => {}
  const ctx = new Proxy({ drawImage }, { get: (target, key) => Reflect.get(target, key) ?? noop }) as unknown as CanvasRenderingContext2D
  const art = { light: canvas, shore: canvas, sea: canvas, fish: canvas }
  drawFishing(ctx, canvas, run, false, 1, 1, null, 1, art, 0, 1, null, null, null, lagoon)
  expect(drawImage).toHaveBeenCalledWith(canvas, slot % 4 * 128, Math.floor(slot / 4) * 128, 128, 128, -63, -63, 126, 126)
})

it('reuses rendered frames, refreshes on a region change and falls back on context loss', async () => {
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine)
    const material = configureLagoon(scene)
    const mesh = blockSchool(scene, material)
    const pass = {
      atlas: undefined, voyage: null, select() {}, canvas: {} as HTMLCanvasElement, scene, mesh, material, loaded: false, ready: false,
      lost: false, updated: -Infinity, poseKey: -1, night: false, struggle: false, dispose: () => engine.dispose(),
    }
    const run = pondRun(10, progress, 1)
    await material.forceCompilationAsync(mesh)
    expect(renderLagoon(pass, run, 0)).toBe(pass)
    expect(renderLagoon(pass, run, 0.01)).toBe(pass)
    expect(pass.updated).toBe(0)
    run.spot = 'night'
    expect(renderLagoon(pass, run, 0.02)).toBe(pass)
    expect(pass.updated).toBe(0.02)
    pass.lost = true
    expect(renderLagoon(pass, run, 0.05)).toBeNull()
  } finally { engine.dispose() }
})

it('requires a distinct Forma cell for every voyage creature, boss and item', async () => {
  const { cells, triangles } = await import('../../../../assets/fishing/voyage.json')
  const { coasts, tools } = await import('../../modes/voyage/voyage')
  const expected = [...coasts.flatMap(coast => [coast.species, coast.boss]), ...Object.keys(tools)]
  expect(cells.slice().sort()).toEqual(expected.sort())
  expect(new Set(cells).size).toBe(cells.length)
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine)
    const material = configureLagoon(scene)
    const data = await readFile('src/assets/fishing/voyage.glb')
    const source = await readFile('src/assets/fishing/forma/voyage.forma')
    const header = JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12)))
    expect(header.asset.extras).toMatchObject({ formaSha256: createHash('sha256').update(source).digest('hex') })
    vi.stubGlobal('fetch', async () => new Response(data))
    const models = (await loadVoyage(scene, material, new AbortController().signal))!
    expect([...models.values()].reduce((n, mesh) => n + mesh.getTotalIndices(), 0)).toBe(triangles * 3)
    const seen = new Set<string>()
    for (let stage = 17; stage <= pondStages.length; stage++) {
      const run = pondRun(11, progress, stage)
      selectVoyage(models, run)
      const occupied = new Map<number, string>()
      for (const fish of run.fish) {
        const name = fish.tool ?? fish.species
        if (!name) {
          expect(actorCell(run, fish)).toBeGreaterThanOrEqual(0)
          continue
        }
        const model = models.get(name)!
        const col = voyageColumn(fish)
        expect(model.isEnabled()).toBe(true)
        expect(model.getWorldMatrix().getTranslation().asArray()).toEqual([4 * col, -16, 0])
        expect(model.getTotalVertices()).toBeGreaterThan(0)
        occupied.set(col, name)
        seen.add(name)
      }
      expect([...models.values()].filter(m => m.isEnabled())).toHaveLength(occupied.size)
    }
    expect(seen).toEqual(new Set(cells))
    selectVoyage(models, pondRun(11, progress, 1))
    expect([...models.values()].some(m => m.isEnabled())).toBe(false)
  } finally { engine.dispose() }
})

it.each(pondStages.slice(68).map((_, i) => i + 69))('draws stage %i with the fallback atlas and the selected Forma cell', stage => {
  const run = pondRun(73129, progress, stage)
  run.motion = 1100
  const atlas = { width: 256 } as HTMLCanvasElement
  const canvas = { width: 512 } as HTMLCanvasElement
  const pass = { canvas, voyage: run, loaded: true, ready: true, updated: 1.1, night: run.spot === 'night', struggle: false } as Lagoon
  const drawImage = vi.fn()
  const noop = () => {}
  const ctx = new Proxy({ drawImage }, { get: (target, key) => Reflect.get(target, key) ?? noop }) as unknown as CanvasRenderingContext2D
  const art = { light: canvas, shore: canvas, sea: canvas, fish: canvas }
  const column = voyageColumn(run.fish[0])
  for (const reduced of [true, false]) {
    pass.updated = reduced ? 0 : 1.1
    drawImage.mockClear()
    drawFishing(ctx, canvas, run, reduced, 1, 1.94, null, 1, art, 0, 1, null, null, null, null, atlas)
    expect(drawImage.mock.calls.some(([source, , y]) => source === atlas && y === column * 96)).toBe(true)
    drawImage.mockClear()
    drawFishing(ctx, canvas, run, reduced, 1, 1.94, null, 1, art, 0, 1, null, null, null, pass, atlas)
    expect(drawImage.mock.calls.some(([source, x, y]) => source === canvas && x === column * 128 && y === 512)).toBe(true)
  }
})

it('ships all six power-ups and nine rod models in inventory order', async () => {
  const { gear } = await import('../../gameplay/fishingRods')
  const { cells } = await import('../../../../assets/fishing/gear.json')
  const { powers } = await import('../../gameplay/fishingPowers.hot')
  expect(cells).toHaveLength(44)
  for (const [key, power] of Object.entries(powers)) expect(cells[power.cell]).toBe(key)
  expect(cells.slice(12, 25)).toEqual([
    'Bobber', 'Pulley', 'Open palm', 'Heart', 'Tractor ring', 'Prize claw', 'Closed claw', 'Grip', 'Thumbs up',
    'Frog resting', 'Frog opening', 'Curl fingers', 'Closing claw',
  ])
  expect(cells.slice(25, 28)).toEqual(['Pirate Cannon', 'Seagull Squadron', 'Pirate Anchor'])
  expect(cells.slice(32, 35)).toEqual(['Seagull spread', 'Seagull down', 'Seagull dive'])
  expect(cells.slice(35, 39)).toEqual(['', 'Pirate Cannon Barrel', 'Pirate Cannon Mount', ''])
  expect(cells.slice(39, 44)).toEqual([
    'Hover Carpet', 'Carpet Flat', 'Carpet Scoop', 'Carpet Roll', 'Flying Fringe',
  ])
  for (let skin = 0; skin < 8; skin++) {
    const kit = gear(25, skin)
    expect(cells[kit.rodCell]).toBe(kit.rod)
  }
  const data = await readFile('src/assets/fishing/gear.glb')
  const source = await readFile('src/assets/fishing/forma/gear.forma')
  const header = JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12)))
  expect(header.asset.extras).toMatchObject({ formaSha256: createHash('sha256').update(source).digest('hex') })
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine)
    vi.stubGlobal('fetch', async () => new Response(data))
    const mesh = await loadSchool(scene, configureLagoon(scene), new AbortController().signal, 'gear.glb')
    const pos = mesh!.getVerticesData('position')!
    const seen = new Set<number>()
    for (let i = 0; i < pos.length; i += 3) seen.add(Math.round(pos[i]/4) - 4*Math.round(pos[i+1]/4))
    expect(seen).toEqual(new Set(cells.flatMap((name, i) => (name ? [i] : []))))
  } finally {
    engine.dispose()
  }
})

it('draws every collectible from its Forma cell and falls back while the model loads', async () => {
  const { powers } = await import('../../gameplay/fishingPowers.hot')
  const { route } = await import('../../modes/pond/adventure')
  const canvas = { width: 512 } as HTMLCanvasElement
  const atlas = { width: 512 } as HTMLCanvasElement
  const art = { light: canvas, shore: canvas, sea: canvas, fish: canvas }
  const drawImage = vi.fn()
  const fillText = vi.fn()
  const noop = () => {}
  const ctx = new Proxy({ drawImage, fillText }, { get: (target, key) => Reflect.get(target, key) ?? noop }) as unknown as CanvasRenderingContext2D
  for (const [key, power] of Object.entries(powers)) {
    const run = pondRun(42, progress, route[power.unlock - 1])
    run.fish = run.fish.filter(f => f.power === key)
    run.started = true
    run.motion = run.elapsed = run.fish[0].appearsAt!
    drawImage.mockClear()
    fillText.mockClear()
    drawFishing(ctx, canvas, run, false, 1, 1, null, 1, art, 0, 1, null, null, null, null, null, atlas)
    expect(drawImage.mock.calls.some(([image, x, y]) => image === atlas && (x + 4 * y) / 128 === power.cell), key).toBe(true)
    drawFishing(ctx, canvas, run, false, 1, 1, null, 1, art, 0, 1, null, null, null, null)
    expect(fillText).toHaveBeenCalledWith(power.icon, 0, 8)
  }
})

it('closes two mirrored gloves around a catch, including on Perfect, and one claw', async () => {
  const { rodEnd } = await import('../art/rodArt.hot')
  const atlas = {} as HTMLCanvasElement
  const cells: number[] = []
  const drawImage = (image: HTMLCanvasElement, x: number, y: number) => {
    expect(image).toBe(atlas)
    if (y < gearFxRow * 128) cells.push((x + 4*y) / 128)
  }
  const noop = () => {}
  const scale = vi.fn()
  const ctx = new Proxy({ drawImage, scale }, { get: (target, key) => Reflect.get(target, key) ?? noop }) as unknown as CanvasRenderingContext2D
  for (let id = 0; id < 6; id++) rodEnd(ctx, atlas, id, 0, 0, 1, 0, 0, false, false)
  expect(cells).toEqual([12,13,14,15,16,17])
  cells.length = 0
  for (const grip of [0,.5,1]) {
    rodEnd(ctx, atlas, 5, 0, 0, 1, 1, .7, true, false, grip)
    rodEnd(ctx, atlas, 2, 0, 0, 1, 1, .7, true, grip === 1, grip)
  }
  expect(cells).toEqual([17,14,14,24,23,23,18,19,19])
  expect(scale.mock.calls.filter(([x]) => x === -1)).toHaveLength(3)
})

it('opens the frog jaw only during a cast and keeps the angler inside both vehicles', async () => {
  const { gear } = await import('../../gameplay/fishingRods')
  const canvas = { width: 512 } as HTMLCanvasElement
  const atlas = { width: 512 } as HTMLCanvasElement
  const shore = { width: 1280 } as HTMLCanvasElement
  const art = { light: canvas, shore, sea: canvas, fish: canvas }
  const sprites: number[] = []
  let standing = false
  const drawImage = (image: HTMLCanvasElement, x: number, y: number) => {
    if (image === atlas && (x + 4 * y) / 128 >= 6) sprites.push((x + 4 * y) / 128)
    if (image === shore && y === 4 * 272) standing = true
  }
  const noop = () => {}
  const ctx = new Proxy({ drawImage }, { get: (target, key) => Reflect.get(target, key) ?? noop }) as unknown as CanvasRenderingContext2D
  function render(skin: number, distance: number, reduced = false) {
    sprites.length = 0
    standing = false
    const run = pondRun(42, progress, 1, gear(20, skin))
    run.phase = distance ? 'cast' : 'aim'
    run.distance = distance
    run.hookY += distance
    drawFishing(ctx, canvas, run, reduced, 1.95, 2, null, 1, art, 0, 1, null, null, null, null, null, atlas)
    return sprites
  }
  expect(render(1, 0)).toEqual([7, 13])
  expect(standing).toBe(false)
  expect(render(4, 0)).toEqual([10, 45])
  expect(standing).toBe(false)
  expect(render(3, 0)).toEqual([21])
  expect(standing).toBe(true)
  expect(render(3, 12)).toEqual([22])
  expect(render(3, 60)).toEqual([9, 15])
  expect(render(3, 0, true)).toEqual([21])
  expect(render(3, 60, true)).toEqual([9, 15])
  expect(render(2, 0)).toEqual([8, 19])
  expect(render(2, 90)).toEqual([8, 14])
  expect(render(5, 0)).toEqual([11, 18])
  expect(render(5, 90)).toEqual([11, 17])
})

it.each([0, 1, 2, 3, 4, 5])('keeps rod %i and its working end through theft, recovery and a lost fight', async skin => {
  const { gear, rodCells } = await import('../../gameplay/fishingRods')
  const { impactMs, retreatMs, stealMs } = await import('../../gameplay/fishing.hot')
  const canvas = { width: 512 } as HTMLCanvasElement
  const atlas = { width: 512 } as HTMLCanvasElement
  const art = { light: canvas, shore: canvas, sea: canvas, fish: canvas, voxel: true }
  const drawImage = vi.fn()
  const noop = () => {}
  const ctx = new Proxy({ drawImage }, { get: (target, key) => Reflect.get(target, key) ?? noop }) as unknown as CanvasRenderingContext2D
  const equipment = gear(20, skin)
  const run = pondRun(42, progress, 3, equipment)
  const boss = pondRun(42, progress, 4, equipment)
  function render(state: typeof run, age: number, reduced = false, loaded = true) {
    drawImage.mockClear()
    state.motion = state.feedbackAt + age
    drawFishing(ctx, canvas, state, reduced, 1.95, 2.6, null, 1.64, art, 0, 1.64, null, null, null, null, null, loaded ? atlas : undefined)
    return drawImage.mock.calls.filter(([source, x, y]) => source === atlas && (x + 4 * y) / 128 >= 6 && y < gearFxRow * 128)
      .map(([, x, y]) => (x + 4 * y) / 128)
  }
  const head = [[12], [13], [19, 19], [15], [16], [18]][skin]
  const body = rodCells[skin]
  run.phase = 'rescue'
  run.feedback = 'octopus'
  run.feedbackAt = run.tugAt = 1000
  expect(render(run, stealMs, false, false)).toEqual([])
  for (const reduced of [false, true]) {
    expect(render(run, stealMs, reduced)).toEqual(expect.arrayContaining([...head, body]))
    expect(drawImage.mock.calls.some(([source, , y]) => source === canvas && y === 4 * 272)).toBe(skin !== 1 && skin !== 4)
  }
  run.tugs = 5
  run.tugAt += stealMs
  expect(render(run, stealMs + retreatMs - 10)).toEqual([skin === 3 ? 21 : body])
  boss.phase = 'splash'
  boss.feedbackAt = 2000
  boss.runaway = boss.fish[0]
  expect(render(boss, 600, false, false)).toEqual([])
  for (const age of [600, impactMs - 100]) {
    expect(render(boss, age)).toEqual(expect.arrayContaining([body, ...head]))
  }
  for (const reduced of [false, true]) {
    expect(render(boss, impactMs + 900, reduced)).toContain(skin === 3 ? 21 : body)
  }
})

it('extends a full spring and projects a widening beam without a cable', async () => {
  const { catchLift, rodLine } = await import('../art/rodArt.hot')
  const atlas = {} as HTMLCanvasElement
  const curve = vi.fn()
  const drawImage = vi.fn()
  const stroke = vi.fn()
  const cable = vi.fn()
  const noop = () => {}
  const ctx = new Proxy({ drawImage, stroke, quadraticCurveTo: cable, bezierCurveTo: curve },
    { get: (target, key) => Reflect.get(target, key) ?? noop }) as unknown as CanvasRenderingContext2D
  rodLine(ctx, atlas, 2, 1, .5, 0, 0, 0, 60, 0, false)
  expect(curve.mock.calls.at(-1)?.[5]).toBeCloseTo(43)
  rodLine(ctx, atlas, 2, 1, .7, 0, 0, 0, 360, 22, false)
  expect(curve.mock.calls.at(-1)?.[5]).toBeCloseTo(330)
  stroke.mockClear()
  rodLine(ctx, atlas, 4, 1, 1, 0, 0, 0, 360, 0, false)
  const width = drawImage.mock.calls[0][7]
  drawImage.mockClear()
  rodLine(ctx, atlas, 4, 1, 1, 0, 0, 0, 360, 26, false)
  expect(drawImage.mock.calls[0][7]).toBeGreaterThan(width)
  expect(stroke).not.toHaveBeenCalled()
  expect(cable).not.toHaveBeenCalled()
  expect(catchLift(.25, .34)).toBe(0)
  expect(catchLift(.75, .34)).toBeGreaterThan(0)
  expect(catchLift(1, .34)).toBe(1)
})

it.each([23, 27])('shows only blocked badges for availability in stage %i', number => {
  const run = pondRun(42, progress, number)
  const fish = run.fish[0]
  const arc = vi.fn()
  const noop = () => {}
  const ctx = new Proxy({ arc }, { get: (target, key) => Reflect.get(target, key) ?? noop }) as unknown as CanvasRenderingContext2D
  const draw = () => drawVoyageActor(ctx, null, {} as HTMLCanvasElement, run, fish, 1, 0)
  fish.x = 200
  fish.offset = 3
  expect(draw()).toBe(true)
  expect(arc).not.toHaveBeenCalled()
  fish.x = 320
  fish.offset = 0
  draw()
  expect(arc).toHaveBeenCalledExactlyOnceWith(10, -8, 3.5, 0, 2 * Math.PI)
})

it('keeps the crane outlet on the same pivot radius under load and recoil', async () => {
  const { craneShiftX, craneShiftY, rodLayout } = await import('../art/rodArt.hot')
  const rig = rodLayout[1]
  const dx = (14 + rig.tipX * 32) * rig.size / 128
  const dy = (-2 - rig.tipZ * 32) * rig.size / 128
  for (const angle of [-.06, 0, .22, .27]) {
    const x = dx + craneShiftX(angle)
    const y = dy + craneShiftY(angle)
    expect(Math.hypot(x, y)).toBeCloseTo(Math.hypot(dx, dy), 6)
    expect(Math.atan2(y, x) - Math.atan2(dy, dx)).toBeCloseTo(angle, 6)
  }
})
