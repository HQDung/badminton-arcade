import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Scene } from '@babylonjs/core/scene'
import spec from '../../../../assets/race/kart-items.json'
import racerSpec from '../../../../assets/race/kart-racers.json'
import {
  createProceduralRaceModels,
  createProceduralRacerModels,
  KART_MODEL_CELLS,
  loadRaceModels,
  loadRacerModels,
  RACER_MODEL_CELLS,
} from './raceModels'

describe('Wheelchair Race Forma 3D models (K3 & racers)', () => {
  it('matches the kart-items Forma spec cells (14 incl. obstacle) and SHA-256 in the packed GLB', async () => {
    const formaBytes = await readFile('src/assets/race/forma/kart-items.forma')
    const glbBytes = await readFile('src/assets/race/kart-items.glb')
    const jsonLen = glbBytes.readUInt32LE(12)
    const gltf = JSON.parse(glbBytes.subarray(20, 20 + jsonLen).toString('utf8'))
    const expectedSha = createHash('sha256').update(formaBytes).digest('hex')

    expect(gltf.asset.extras.formaSha256).toBe(expectedSha)
    expect(gltf.asset.extras.cells).toEqual(spec.cells)
    expect(spec.cells).toEqual([...KART_MODEL_CELLS])
    expect(KART_MODEL_CELLS).toContain('obstacle')
  })

  it('matches the kart-racers Forma spec cells (8) and SHA-256 in the packed GLB', async () => {
    const formaBytes = await readFile('src/assets/race/forma/kart-racers.forma')
    const glbBytes = await readFile('src/assets/race/kart-racers.glb')
    const jsonLen = glbBytes.readUInt32LE(12)
    const gltf = JSON.parse(glbBytes.subarray(20, 20 + jsonLen).toString('utf8'))
    const expectedSha = createHash('sha256').update(formaBytes).digest('hex')

    expect(gltf.asset.extras.formaSha256).toBe(expectedSha)
    expect(gltf.asset.extras.cells).toEqual(racerSpec.cells)
    expect(racerSpec.cells).toEqual([...RACER_MODEL_CELLS])
  })

  it('extracts all 14 kart-items Forma cell meshes centered around origin', async () => {
    const glbBytes = await readFile('src/assets/race/kart-items.glb')
    vi.stubGlobal('fetch', vi.fn(async () => new Response(glbBytes, { status: 200 })))

    const engine = new NullEngine()
    const scene = new Scene(engine)
    scene.useRightHandedSystem = true
    try {
      const { templates, source } = await loadRaceModels(scene, new AbortController().signal, '/mock/kart-items.glb')
      expect(source).toBe('forma')
      for (const key of KART_MODEL_CELLS) {
        const mesh = templates[key]
        expect(mesh).toBeDefined()
        expect(mesh.getTotalVertices()).toBeGreaterThan(0)
        expect(mesh.isEnabled()).toBe(false)
        mesh.computeWorldMatrix(true)
        const { centerWorld } = mesh.getBoundingInfo().boundingBox
        expect(Math.abs(centerWorld.x)).toBeLessThan(1.5)
        expect(Math.abs(centerWorld.y)).toBeLessThan(1.5)
        expect(Math.abs(centerWorld.z)).toBeLessThan(1.5)
      }
    } finally {
      engine.dispose()
      vi.unstubAllGlobals()
    }
  })

  it('extracts all 8 kart-racers Forma cells with team sub-meshes on chairFrame and chairWheel', async () => {
    const glbBytes = await readFile('src/assets/race/kart-racers.glb')
    vi.stubGlobal('fetch', vi.fn(async () => new Response(glbBytes, { status: 200 })))

    const engine = new NullEngine()
    const scene = new Scene(engine)
    scene.useRightHandedSystem = true
    try {
      const { templates, source } = await loadRacerModels(scene, new AbortController().signal, '/mock/kart-racers.glb')
      expect(source).toBe('forma')
      for (const key of RACER_MODEL_CELLS) {
        const part = templates[key]
        expect(part.base.getTotalVertices()).toBeGreaterThan(0)
        expect(part.base.isEnabled()).toBe(false)
      }
      expect(templates.chairFrame.team?.getTotalVertices()).toBeGreaterThan(0)
      expect(templates.chairWheel.team?.getTotalVertices()).toBeGreaterThan(0)
      // Neon Circuit accents: opaque neon trim and translucent energy cores on
      // the frame (trim, guards, pod, tail light) and wheels (rim, axle, disc).
      for (const key of ['chairFrame', 'chairWheel'] as const) {
        expect(templates[key].neon?.getTotalVertices()).toBeGreaterThan(0)
        expect(templates[key].energy?.getTotalVertices()).toBeGreaterThan(0)
      }
    } finally {
      engine.dispose()
      vi.unstubAllGlobals()
    }
  })

  it('falls back cleanly to procedural meshes when either GLB fails to load', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline') }))
    const engine = new NullEngine()
    const scene = new Scene(engine)
    scene.useRightHandedSystem = true
    try {
      const { templates, source } = await loadRaceModels(scene, new AbortController().signal, '/missing/kart-items.glb')
      expect(source).toBe('fallback')
      const procedural = createProceduralRaceModels(scene)
      for (const key of KART_MODEL_CELLS) {
        expect(templates[key].getTotalVertices()).toBeGreaterThan(0)
        expect(procedural[key].getTotalVertices()).toBeGreaterThan(0)
      }

      const racers = await loadRacerModels(scene, new AbortController().signal, '/missing/kart-racers.glb')
      expect(racers.source).toBe('fallback')
      const procRacers = createProceduralRacerModels(scene)
      for (const key of RACER_MODEL_CELLS) {
        expect(racers.templates[key].base.getTotalVertices()).toBeGreaterThan(0)
        expect(procRacers[key].base.getTotalVertices()).toBeGreaterThan(0)
      }
      // The procedural fallback carries the same neon/energy layers so a slow
      // or broken GLB still shows luminous wheels and trim.
      for (const key of ['chairFrame', 'chairWheel'] as const) {
        expect(racers.templates[key].neon?.getTotalVertices()).toBeGreaterThan(0)
        expect(racers.templates[key].energy?.getTotalVertices()).toBeGreaterThan(0)
        expect(procRacers[key].neon?.getTotalVertices()).toBeGreaterThan(0)
        expect(procRacers[key].energy?.getTotalVertices()).toBeGreaterThan(0)
      }
    } finally {
      engine.dispose()
      vi.unstubAllGlobals()
    }
  })

  it('shows the outside of every model, as the stand-ins do', async () => {
    const engine = new NullEngine()
    const scene = new Scene(engine)
    scene.useRightHandedSystem = true
    // Above 0 when faces are wound with their normals.
    const facing = (mesh: Mesh) => {
      const p = mesh.getVerticesData('position')!, n = mesh.getVerticesData('normal')!, list = mesh.getIndices()!
      let sum = 0
      for (let i = 0; i < list.length; i += 3) {
        const [a, b, c] = [list[i] * 3, list[i + 1] * 3, list[i + 2] * 3]
        const u = [0, 1, 2].map((k) => p[b + k] - p[a + k]), v = [0, 1, 2].map((k) => p[c + k] - p[a + k])
        sum += (u[1] * v[2] - u[2] * v[1]) * n[a] + (u[2] * v[0] - u[0] * v[2]) * n[a + 1] + (u[0] * v[1] - u[1] * v[0]) * n[a + 2]
      }
      return Math.sign(sum)
    }
    const files = ['kart-items', 'kart-racers'].flatMap((name) => [`src/assets/race/${name}.glb`, `src/assets/race/soft/${name}.glb`])
    try {
      const outside = facing(createProceduralRaceModels(scene).thermos)
      for (const file of files) {
        const bytes = await readFile(file)
        vi.stubGlobal('fetch', vi.fn(async () => new Response(bytes, { status: 200 })))
        const signal = new AbortController().signal, items = file.includes('items')
        const loaded = items ? await loadRaceModels(scene, signal, '/mock/a.glb') : await loadRacerModels(scene, signal, '/mock/a.glb')
        expect(loaded.source).toBe('forma')
        for (const [key, model] of Object.entries(loaded.templates)) {
          for (const mesh of items ? [model as Mesh] : [(model as { base: Mesh }).base, (model as { team: Mesh | null }).team]) {
            if (mesh?.getTotalVertices()) expect(facing(mesh), `${file} ${key}`).toBe(outside)
          }
        }
      }
    } finally {
      engine.dispose()
      vi.unstubAllGlobals()
    }
  })
})
