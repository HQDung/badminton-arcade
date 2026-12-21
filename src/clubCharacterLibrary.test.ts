import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { createClubCharacter, clubCharacterAssets } from './clubCharacterLibrary'
import { loadGlb } from './loadGlb'

type Spec = {
  name: string
  glb: string
  glbBytes: number
  glbSha256: string
  forma: string
  formaBytes: number
  formaSha256: string
  nodeNames: string[]
  nodes: { name: string; parent: string | null; translation: number[] }[]
  bounds: { min: number[]; max: number[] }
  triangles: number
  textures: number
  materials: number
  libraryOnly: boolean
}

const characters = [
  { kind: 'ninjaLead' as const, file: 'ninja-lead' },
  { kind: 'villageDog' as const, file: 'vietnamese-dog' },
]

function specFor(file: string): Spec {
  return JSON.parse(readFileSync(`src/assets/club/${file}.json`, 'utf8')) as Spec
}

function glbJson(file: string) {
  const bytes = readFileSync(`src/assets/club/${file}.glb`)
  const length = bytes.readUInt32LE(12)
  return JSON.parse(bytes.toString('utf8', 20, 20 + length)) as {
    nodes: { name: string; children?: number[]; translation?: number[] }[]
  }
}

describe('club character asset library', () => {
  it.each(characters)('keeps $file Forma/GLB/JSON hashes and sizes in sync', ({ file }) => {
    const spec = specFor(file)
    const glb = readFileSync(`src/assets/club/${file}.glb`)
    const forma = readFileSync(`src/assets/club/forma/${file}.forma`)
    expect(glb.length).toBe(spec.glbBytes)
    expect(forma.length).toBe(spec.formaBytes)
    expect(glb.length).toBeLessThanOrEqual(150 * 1024)
    expect(forma.length).toBeLessThanOrEqual(150 * 1024)
    expect(createHash('sha256').update(glb).digest('hex')).toBe(spec.glbSha256)
    expect(createHash('sha256').update(forma).digest('hex')).toBe(spec.formaSha256)
    expect(spec.libraryOnly).toBe(true)
    expect(spec.textures).toBe(0)
    expect(spec.materials).toBe(0)
    expect(spec.triangles).toBeGreaterThan(0)
    for (const node of spec.nodeNames) expect(forma.toString('utf8')).toContain(node)
  })

  it.each(characters)('records the articulated $file node hierarchy', ({ file }) => {
    const spec = specFor(file)
    const raw = glbJson(file)
    expect(raw.nodes.map(node => node.name)).toEqual(spec.nodeNames)
    for (const node of spec.nodes) {
      const rawNode = raw.nodes.find(entry => entry.name === node.name)!
      expect(rawNode).toBeTruthy()
      const childNames = (rawNode.children ?? []).map(index => raw.nodes[index].name)
      const expectedChildren = spec.nodes.filter(entry => entry.parent === node.name).map(entry => entry.name)
      expect(childNames.sort()).toEqual(expectedChildren.sort())
      expect(rawNode.translation ?? [0, 0, 0]).toEqual(node.translation.map(value => expect.closeTo(value, 5)))
    }
  })

  it.each(characters)('loads $file in NullEngine with its articulated joints and bounds', async ({ kind, file }) => {
    const spec = specFor(file)
    const engine = new NullEngine()
    const scene = new Scene(engine)
    scene.useRightHandedSystem = true
    const bytes = new Uint8Array(readFileSync(`src/assets/club/${file}.glb`))
    const handle = createClubCharacter(scene, kind, {
      bytes,
      loader: (target, url, payload) => loadGlb(target, url, undefined, payload),
    })
    await expect(handle.ready).resolves.toBe(true)
    expect(handle.loaded).toBe(true)
    expect(handle.fallbackRoot.isEnabled()).toBe(false)
    expect(handle.modelRoot.isEnabled()).toBe(true)
    for (const name of spec.nodeNames) expect(handle.joints[name], name).toBeTruthy()
    for (const mesh of handle.modelRoot.getChildMeshes(false)) {
      if (!mesh.getTotalVertices()) continue
      expect(mesh.useVertexColors).toBe(true)
      expect(mesh.material?.getClassName()).toBe('StandardMaterial')
    }
    const { min, max } = handle.modelRoot.getHierarchyBoundingVectors(true)
    expect(min.x).toBeCloseTo(spec.bounds.min[0], 4)
    expect(min.y).toBeCloseTo(spec.bounds.min[1], 4)
    expect(min.z).toBeCloseTo(spec.bounds.min[2], 4)
    expect(max.x).toBeCloseTo(spec.bounds.max[0], 4)
    expect(max.y).toBeCloseTo(spec.bounds.max[1], 4)
    expect(max.z).toBeCloseTo(spec.bounds.max[2], 4)
    expect(clubCharacterAssets[kind].nodes).toEqual(spec.nodeNames)
    handle.dispose()
    scene.dispose()
    engine.dispose()
  })

  it.each(characters)('keeps the procedural $file fallback when loading fails', async ({ kind, file }) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const engine = new NullEngine()
    const scene = new Scene(engine)
    const handle = createClubCharacter(scene, kind, {
      loader: async () => { throw new Error('simulated asset failure') },
    })
    await expect(handle.ready).resolves.toBe(false)
    expect(handle.loaded).toBe(false)
    expect(handle.fallbackRoot.isEnabled()).toBe(true)
    expect(handle.modelRoot.isEnabled()).toBe(false)
    for (const name of specFor(file).nodeNames) expect(handle.joints[name], name).toBeTruthy()
    const meshes = handle.fallbackRoot.getChildMeshes(false)
    expect(meshes.length).toBeGreaterThan(4)
    expect(meshes.every(mesh => !mesh.isPickable)).toBe(true)
    expect(warn).toHaveBeenCalled()
    handle.dispose()
    scene.dispose()
    engine.dispose()
    warn.mockRestore()
  })

  it('releases vertex materials and scene observers across repeated load/dispose', async () => {
    const engine = new NullEngine()
    const scene = new Scene(engine)
    scene.useRightHandedSystem = true
    const warmBytes = new Uint8Array(readFileSync('src/assets/club/ninja-lead.glb'))
    const warm = createClubCharacter(scene, 'ninjaLead', {
      bytes: warmBytes,
      loader: (target, url, payload) => loadGlb(target, url, undefined, payload),
    })
    await expect(warm.ready).resolves.toBe(true)
    warm.dispose()
    await new Promise(resolve => setTimeout(resolve, 0))
    // Babylon caches one scene-level BRDF observer on the first PBR load; it
    // is not owned by a character handle, so measure after that warm-up.
    const baselineMaterials = scene.materials.length
    const baselineObservers = scene.onDisposeObservable.observers.length
    for (const { kind, file } of characters) {
      for (let pass = 0; pass < 3; pass++) {
        const bytes = new Uint8Array(readFileSync(`src/assets/club/${file}.glb`))
        const handle = createClubCharacter(scene, kind, {
          bytes,
          loader: (target, url, payload) => loadGlb(target, url, undefined, payload),
        })
        await expect(handle.ready).resolves.toBe(true)
        expect(scene.materials.length).toBeGreaterThan(baselineMaterials)
        handle.dispose()
        await new Promise(resolve => setTimeout(resolve, 0))
        expect(scene.materials.length).toBe(baselineMaterials)
        expect(scene.onDisposeObservable.observers.length).toBe(baselineObservers)
        expect(scene.onDisposeObservable.observers.every(observer => !String(observer.callback).includes('releaseMounted'))).toBe(true)
      }
    }
    scene.dispose()
    engine.dispose()
  })

  it('aligns the fallback Ninja Lead front wheel with the GLB steering pivot', async () => {
    const engine = new NullEngine()
    const scene = new Scene(engine)
    const handle = createClubCharacter(scene, 'ninjaLead', {
      loader: async () => { throw new Error('simulated asset failure') },
    })
    await expect(handle.ready).resolves.toBe(false)
    const wheel = handle.joints.WheelFront!
    wheel.computeWorldMatrix(true)
    expect(wheel.getAbsolutePosition().x).toBeCloseTo(0, 5)
    expect(wheel.getAbsolutePosition().y).toBeCloseTo(0.252, 5)
    expect(wheel.getAbsolutePosition().z).toBeCloseTo(0.615, 5)
    handle.dispose()
    scene.dispose()
    engine.dispose()
  })

  it('stays out of the live scene entry points', () => {
    for (const file of ['src/lobby.ts', 'src/App.tsx', 'src/court.ts']) {
      expect(readFileSync(file, 'utf8')).not.toContain('clubCharacterLibrary')
    }
  })
})
