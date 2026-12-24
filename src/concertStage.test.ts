import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { AssetContainer } from '@babylonjs/core/assetContainer'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder'
import { Scene } from '@babylonjs/core/scene'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { makeGeometry } from './geometry'
import { loadGlb } from './loadGlb'
import { makeConcertStage } from './concertStage'
import { concertFireworkSparks } from './concertMath'
import { concertAudience, concertSinger, concertStageAnchor, concertStageScale, concertStageSize } from './concertLayout'
import { makeSeeThrough } from './seeThrough'

type Spec = {
  glb: string
  glbBytes: number
  glbSha256: string
  forma: string
  formaBytes: number
  formaSha256: string
  nodeNames: string[]
  triangles: number
  textures: number
  materials: number
}
const files = ['singer', 'stage']
const specFor = (file: string) => JSON.parse(readFileSync(`src/assets/concert/${file}.json`, 'utf8')) as Spec
const loader = (target: Scene, url: string, bytes?: Uint8Array) => loadGlb(target, url, undefined, bytes)

describe('concert asset pair', () => {
  it.each(files)('keeps the %s Forma/GLB/JSON hash, size and nodes in sync', file => {
    const spec = specFor(file)
    const glb = readFileSync(`src/assets/concert/${file}.glb`)
    const forma = readFileSync(`src/assets/concert/forma/${file}.forma`)
    expect(glb.length).toBe(spec.glbBytes)
    expect(forma.length).toBe(spec.formaBytes)
    expect(createHash('sha256').update(glb).digest('hex')).toBe(spec.glbSha256)
    expect(createHash('sha256').update(forma).digest('hex')).toBe(spec.formaSha256)
    expect(spec.textures).toBe(0)
    expect(spec.materials).toBe(0)
    expect(spec.triangles).toBeGreaterThan(1000)
    for (const name of spec.nodeNames) expect(forma.toString('utf8')).toContain(name)
  })

  it('fades the whole stage, screens and beams when it hides the walker', async () => {
    const engine = new NullEngine()
    const scene = new Scene(engine)
    scene.useRightHandedSystem = true
    const effect = makeSeeThrough(scene)
    const handle = makeConcertStage(scene, makeGeometry(scene), {
      stageBytes: new Uint8Array(readFileSync('src/assets/concert/stage.glb')),
      singerBytes: new Uint8Array(readFileSync('src/assets/concert/singer.glb')),
      loader,
    })
    await handle.ready
    const { x } = concertStageAnchor
    const ghosts = () => scene.meshes.filter(mesh => mesh.isEnabled() && mesh.name.endsWith(' see-through')).map(mesh => mesh.name.replace(' see-through', ''))
    // In front of the stage, on the apron, nothing is in the way.
    effect.step({ x, y: 4.4, z: 52 }, { x, y: 0, z: 47 }, true, 1 / 60)
    expect(ghosts()).toEqual([])
    effect.step({ x: x + 8, y: 4.4, z: 74 }, { x: x + 8, y: 0, z: 62 }, true, 1 / 60)
    expect(ghosts()).toEqual(expect.arrayContaining(['Stage', 'LedCenter', 'LedHeader', 'SpeakerL', 'LightRigTop']))
    expect(ghosts().some(name => name.includes('beam'))).toBe(false)
    engine.dispose()
  })

  it('loads the real stage and singer and swaps both fallbacks', async () => {
    const engine = new NullEngine()
    const scene = new Scene(engine)
    scene.useRightHandedSystem = true
    const geometry = makeGeometry(scene)
    const handle = makeConcertStage(scene, geometry, {
      stageBytes: new Uint8Array(readFileSync('src/assets/concert/stage.glb')),
      singerBytes: new Uint8Array(readFileSync('src/assets/concert/singer.glb')),
      loader,
    })
    await expect(handle.ready).resolves.toEqual({ stage: true, singer: true })
    expect(handle.root.position.z).toBeCloseTo(concertStageAnchor.z)
    expect(handle.root.scaling.x).toBeCloseTo(concertStageScale.x)
    expect(handle.root.scaling.y).toBeCloseTo(concertStageScale.y)
    expect(handle.root.scaling.z).toBeCloseTo(concertStageScale.z)
    const stageBox = scene.getTransformNodeByName('concert stage glb')!.getHierarchyBoundingVectors(true)
    expect(stageBox.max.y - stageBox.min.y).toBeCloseTo(concertStageSize.height, 3)
    expect(stageBox.max.x - stageBox.min.x).toBeCloseTo(concertStageSize.width, 3)
    expect(stageBox.max.z - stageBox.min.z).toBeCloseTo(concertStageSize.depth, 3)
    expect(handle.singer.root.getAbsolutePosition().y).toBeCloseTo(concertSinger.y, 4)
    expect(handle.singer.root.getAbsolutePosition().z).toBeCloseTo(concertSinger.z, 3)
    expect(handle.singer.root.scaling.y).toBeCloseTo(1 / concertStageScale.y)
    expect(scene.getTransformNodeByName('concert stage fallback')!.isEnabled()).toBe(false)
    expect(scene.getTransformNodeByName('concert stage glb')!.isEnabled()).toBe(true)
    expect(scene.getTransformNodeByName('concert singer fallback')!.isEnabled()).toBe(false)
    expect(handle.singer.joints.ArmL).toBeTruthy()
    expect(handle.singer.joints.ForearmR).toBeTruthy()
    expect(handle.singer.joints.Mic).toBeTruthy()
    for (const name of ['LedCenter', 'LedLeft', 'LedRight', 'LedLower', 'LedHeader', 'DeckTrimLed']) {
      const node = scene.getMeshByName(name)!
      for (const target of [node, ...node.getChildMeshes(false)]) {
        const material = target.material as StandardMaterial
        expect(material.disableLighting, name).toBe(true)
        expect(material.backFaceCulling, name).toBe(false)
        expect(material.forceDepthWrite, name).toBe(true)
        expect(target.useVertexColors, name).toBe(false)
        expect(target.hasVertexAlpha, name).toBe(false)
        expect(target.getVerticesData(VertexBuffer.ColorKind), name).toBeFalsy()
      }
    }
    const stageColors = scene.getMeshByName('Stage')!.getVerticesData(VertexBuffer.ColorKind)!
    let darkest = 1
    for (let i = 0; i < stageColors.length; i += 4) darkest = Math.min(darkest, (stageColors[i] + stageColors[i + 1] + stageColors[i + 2]) / 3)
    expect(darkest).toBeGreaterThanOrEqual(0.16)
    expect(scene.getMeshByName('LedCenter')!.parent?.name).toBe('concert led wall')
    expect(scene.getTransformNodeByName('concert led wall')!.rotation.y).toBeCloseTo(Math.PI)
    expect((scene.getMeshByName('concert crowd heads') as Mesh).thinInstanceCount).toBe(concertAudience.length)
    expect((scene.getMeshByName('concert fireworks') as Mesh).thinInstanceCount).toBe(concertFireworkSparks)
    expect(handle.update(1000, -97, 42, false)).toBe(true)
    expect(handle.update(1000, -88.6, 56.5, false)).toBe(true)
    expect(handle.update(1000, 0, 32, false)).toBe(false)
    handle.setLite(true)
    expect(scene.getTransformNodeByName('concert beam pivot 0')!.isEnabled()).toBe(false)
    handle.setLite(false)
    expect(scene.getTransformNodeByName('concert beam pivot 0')!.isEnabled()).toBe(true)
    handle.dispose()
    scene.dispose()
    engine.dispose()
  })

  it('keeps procedural fallbacks when the GLBs fail', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const engine = new NullEngine()
    const scene = new Scene(engine)
    const geometry = makeGeometry(scene)
    const handle = makeConcertStage(scene, geometry, {
      loader: async () => { throw new Error('simulated asset failure') },
    })
    await expect(handle.ready).resolves.toEqual({ stage: false, singer: false })
    expect(scene.getTransformNodeByName('concert stage fallback')!.isEnabled()).toBe(true)
    expect(scene.getTransformNodeByName('concert stage glb')!.isEnabled()).toBe(false)
    expect(scene.getTransformNodeByName('concert singer fallback')!.isEnabled()).toBe(true)
    expect(handle.singer.joints.Pelvis).toBeTruthy()
    expect(handle.singer.joints.Mic).toBeTruthy()
    expect(handle.update(1000, -97, 42, false)).toBe(true)
    expect(scene.meshes.filter(mesh => mesh.name.startsWith('concert')).length).toBeGreaterThan(12)
    expect(warn).toHaveBeenCalledTimes(2)
    handle.dispose()
    scene.dispose()
    engine.dispose()
    warn.mockRestore()
  })

  it('keeps the show animating at the catwalk in both show and idle modes', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const engine = new NullEngine()
    const scene = new Scene(engine)
    const geometry = makeGeometry(scene)
    const handle = makeConcertStage(scene, geometry, {
      loader: async () => { throw new Error('simulated asset failure') },
    })
    await handle.ready
    const { x } = concertStageAnchor
    const pose = () => {
      const head = handle.singer.joints.Head
      const arm = handle.singer.joints.ArmL
      const leg = handle.singer.joints.LegL
      return [head?.rotation.x ?? 0, head?.rotation.y ?? 0, arm?.rotation.z ?? 0, arm?.rotation.x ?? 0, leg?.rotation.x ?? 0]
    }
    for (const mode of ['show', 'idle'] as const) {
      handle.setShowMode(mode)
      // Standing at the catwalk tip, facing the stage: the show must move.
      expect(handle.update(1000, x, 56.5, false)).toBe(true)
      const first = pose()
      expect(handle.update(1500, x, 56.5, false)).toBe(true)
      const second = pose()
      expect(first.some((value, i) => Math.abs(value - second[i]!) > 1e-4), mode).toBe(true)
      // Far down the street the idle stage still drifts, never freezing.
      expect(handle.update(2000, x, 25, false)).toBe(true)
      const farFirst = pose()
      expect(handle.update(2600, x, 25, false)).toBe(true)
      const farSecond = pose()
      expect(farFirst.some((value, i) => Math.abs(value - farSecond[i]!) > 1e-5), `${mode} far`).toBe(true)
    }
    const fireworkMaterial = scene.getMeshByName('concert fireworks')!.material as StandardMaterial
    handle.setShowMode('show')
    expect(handle.update(1000, x, 56.5, false)).toBe(true)
    expect(fireworkMaterial.alpha).toBeGreaterThan(0)
    expect(handle.update(1000, x, 56.5, true)).toBe(true)
    expect(fireworkMaterial.alpha).toBe(0)
    handle.dispose()
    scene.dispose()
    engine.dispose()
    warn.mockRestore()
  })

  it('disposes containers rejected for missing required nodes', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const engine = new NullEngine()
    const scene = new Scene(engine)
    const geometry = makeGeometry(scene)
    const baselineMeshes = scene.meshes.length
    const baselineObservers = scene.onDisposeObservable.observers.length
    const handle = makeConcertStage(scene, geometry, {
      loader: async (target) => {
        const container = new AssetContainer(target)
        const mesh = CreateBox('incomplete asset', { size: 1 }, target)
        container.meshes.push(mesh)
        container.rootNodes.push(mesh)
        return container
      },
    })
    await expect(handle.ready).resolves.toEqual({ stage: false, singer: false })
    expect(scene.meshes.length).toBe(baselineMeshes + 41)
    handle.dispose()
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(scene.meshes.length).toBe(baselineMeshes)
    expect(scene.onDisposeObservable.observers.filter(observer => observer).length).toBe(baselineObservers)
    scene.dispose()
    engine.dispose()
    warn.mockRestore()
  })

  it('disposes loaded assets, fallback meshes and materials cleanly', async () => {
    const engine = new NullEngine()
    const scene = new Scene(engine)
    scene.useRightHandedSystem = true
    const geometry = makeGeometry(scene)
    const baselineMeshes = scene.meshes.length
    const baselineMaterials = scene.materials.length
    const handle = makeConcertStage(scene, geometry, {
      stageBytes: new Uint8Array(readFileSync('src/assets/concert/stage.glb')),
      singerBytes: new Uint8Array(readFileSync('src/assets/concert/singer.glb')),
      loader,
    })
    await handle.ready
    expect(scene.meshes.length).toBeGreaterThan(baselineMeshes)
    handle.dispose()
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(scene.meshes.length).toBe(baselineMeshes)
    expect(scene.materials.length).toBe(baselineMaterials)
    scene.dispose()
    engine.dispose()
  })
})
