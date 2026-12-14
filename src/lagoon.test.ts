import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Material } from '@babylonjs/core/Materials/material'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Scene } from '@babylonjs/core/scene'
import { afterEach, expect, it, vi } from 'vitest'
import { type Lagoon, blockSchool, configureLagoon, loadSchool, loadVoyage, selectVoyage } from './lagoon'
import { actorCell, drawActor, renderLagoon, voyageColumn } from './lagoon.hot'
import { drawFishing } from './fishingArt.hot'
import { pondRun } from './fishing'
import { pondStages } from './pond.hot'
import spec from './assets/fishing/lagoon.json'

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

it('routes the original Forma regions to all models including four bosses', () => {
  const slots = new Set<number>()
  const bosses: number[] = []
  for (let stage = 1; stage <= pondStages.length; stage++) {
    const run = pondRun(11, progress, stage)
    if (run.voyage) continue
    for (const fish of run.fish) slots.add(actorCell(run, fish))
    if (pondStages[stage - 1].boss) bosses.push(actorCell(run, run.fish[0]))
  }
  expect(slots).toEqual(new Set(Array.from({ length: 15 }, (_, i) => i)))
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
      lost: false, updated: -Infinity, night: false, struggle: false, dispose: () => engine.dispose(),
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
  const { cells, triangles } = await import('./assets/fishing/voyage.json')
  const { coasts, tools } = await import('./voyage')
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
    expect(header.asset.extras).toEqual({ formaSha256: createHash('sha256').update(source).digest('hex'), cells })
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

it('ships all 25 charm and six rod models in inventory order', async () => {
  const { charms, gear, charmCell } = await import('./fishingCharms')
  const { cells } = await import('./assets/fishing/charms.json')
  expect(cells).toHaveLength(31)
  charms.forEach(([name], i) => expect(cells[charmCell(i+1)]).toBe(name))
  for (const count of [1,5,10,15,20,25]) {
    const kit = gear(Array(count*4).fill(1))
    expect(cells[kit.rodCell]).toBe(kit.rod)
  }
  const data = await readFile('src/assets/fishing/charms.glb')
  const source = await readFile('src/assets/fishing/forma/charms.forma')
  const header = JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12)))
  expect(header.asset.extras).toEqual({ formaSha256: createHash('sha256').update(source).digest('hex'), cells })
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine)
    vi.stubGlobal('fetch', async () => new Response(data))
    const mesh = await loadSchool(scene, configureLagoon(scene), new AbortController().signal, 'charms.glb')
    const pos = mesh!.getVerticesData('position')!
    const seen = new Set<number>()
    for (let i = 0; i < pos.length; i += 3) seen.add(Math.round(pos[i]/4) - 4*Math.round(pos[i+1]/4))
    expect(seen).toEqual(new Set(cells.map((_,i) => i)))
  } finally {
    engine.dispose()
  }
})
