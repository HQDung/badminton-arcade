import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { AssetContainer } from '@babylonjs/core/assetContainer'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Scene } from '@babylonjs/core/scene'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { makeGeometry } from '../../../geometry'
import { loadGlb } from '../../../loadGlb'
import { cityStops } from '../../../walkmap'
import { makeConcertStage } from './stage'
import { concertBeamFloorRadius, concertFireworkSparks } from './math'
import {
  concertAudience, concertBeamFixtures, concertDeckTopY, concertSinger, concertStageAnchor, concertStageScale, concertStageSize,
} from '../layout'
import { makeSeeThrough } from '../../../seeThrough'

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
    effect.step({ x, y: 4.4, z: 44 }, { x, y: 0, z: 39 }, true, 1 / 60)
    expect(ghosts()).toEqual([])
    effect.step({ x: x + 8, y: 4.4, z: 66 }, { x: x + 8, y: 0, z: 54 }, true, 1 / 60)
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
    expect(handle.update(1000, -12, 42, false)).toBe(true)
    expect(handle.update(1000, cityStops['tuan-tour'].x, cityStops['tuan-tour'].z, false)).toBe(true)
    expect(handle.update(1000, -100, 32, false)).toBe(false)
    handle.setLite(true)
    for (let index = 0; index < 4; index++) {
      expect(scene.getTransformNodeByName(`concert beam pivot ${index}`)!.isEnabled()).toBe(true)
    }
    const fireworkMaterial = scene.getMeshByName('concert fireworks')!.material as StandardMaterial
    const beamPivot = scene.getTransformNodeByName('concert beam pivot 0')!
    expect(handle.update(1000, cityStops['tuan-tour'].x, cityStops['tuan-tour'].z, false)).toBe(true)
    const pitchAt1000 = beamPivot.rotation.x
    expect(fireworkMaterial.alpha).toBeGreaterThan(0)
    expect(handle.update(1500, cityStops['tuan-tour'].x, cityStops['tuan-tour'].z, false)).toBe(true)
    expect(beamPivot.rotation.x).not.toBeCloseTo(pitchAt1000, 4)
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
    expect(handle.update(1000, -12, 42, false)).toBe(true)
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
    const banner = scene.getTransformNodeByName('jack 5 củ')!
    const phone = scene.getTransformNodeByName('concert recording fan prop')!
    handle.setShowMode('show')
    handle.update(1120, x, 56.5, false)
    const showBannerY = banner.position.y
    const showPhoneY = phone.position.y
    const showSinger = pose()
    handle.setShowMode('idle')
    handle.update(1120, x, 56.5, false)
    expect(banner.position.y).toBeCloseTo(showBannerY - 0.05)
    expect(phone.position.y).toBeCloseTo(showPhoneY)
    expect(pose()).toEqual(showSinger)
    handle.update(1120, x, 56.5, true)
    expect(banner.position.y).toBeCloseTo(1.73)
    expect(phone.position.y).toBeCloseTo(1.3)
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

  it('keeps the neck ribbon fixed to the torso in the loaded GLB', async () => {
    const engine = new NullEngine()
    const scene = new Scene(engine)
    scene.useRightHandedSystem = true
    const geometry = makeGeometry(scene)
    const handle = makeConcertStage(scene, geometry, {
      stageBytes: new Uint8Array(readFileSync('src/assets/concert/stage.glb')),
      singerBytes: new Uint8Array(readFileSync('src/assets/concert/singer.glb')),
      loader,
    })
    await handle.ready
    expect(handle.singer.joints.NeckRibbon).toBeUndefined()
    const ribbon = scene.getMeshByName('NeckRibbon')!
    expect(ribbon.parent?.name).toBe('Torso')
    const snapshot = () => [
      ribbon.position.x, ribbon.position.y, ribbon.position.z,
      ribbon.rotation.x, ribbon.rotation.y, ribbon.rotation.z,
      ribbon.rotationQuaternion?.x ?? 0, ribbon.rotationQuaternion?.y ?? 0,
      ribbon.rotationQuaternion?.z ?? 0, ribbon.rotationQuaternion?.w ?? 1,
    ]
    const initial = snapshot()
    const { x } = concertStageAnchor
    for (const now of [500, 1500, 3200]) {
      expect(handle.update(now, x, 56.5, false)).toBe(true)
      const current = snapshot()
      for (let i = 0; i < initial.length; i++) expect(current[i], `component ${i}`).toBeCloseTo(initial[i]!, 6)
    }
    handle.dispose()
    scene.dispose()
    engine.dispose()
  })

  it('keeps the fallback ribbon fixed to the torso', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const engine = new NullEngine()
    const scene = new Scene(engine)
    const geometry = makeGeometry(scene)
    const handle = makeConcertStage(scene, geometry, {
      loader: async () => { throw new Error('simulated asset failure') },
    })
    await handle.ready
    expect(handle.singer.joints.NeckRibbon).toBeUndefined()
    const ribbon = scene.getMeshByName('concert singer ribbon')!
    expect(ribbon.parent?.name).toBe('Torso')
    const initial = [ribbon.position.x, ribbon.position.y, ribbon.position.z, ribbon.rotation.x, ribbon.rotation.y, ribbon.rotation.z]
    const { x } = concertStageAnchor
    for (const now of [500, 1500, 3200]) {
      expect(handle.update(now, x, 56.5, false)).toBe(true)
      const current = [ribbon.position.x, ribbon.position.y, ribbon.position.z, ribbon.rotation.x, ribbon.rotation.y, ribbon.rotation.z]
      for (let i = 0; i < initial.length; i++) expect(current[i], `component ${i}`).toBeCloseTo(initial[i]!, 6)
    }
    handle.dispose()
    scene.dispose()
    engine.dispose()
    warn.mockRestore()
  })

  it('hangs four beams from the LightRigTop fixtures and lands them on the deck', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const engine = new NullEngine()
    const scene = new Scene(engine)
    scene.useRightHandedSystem = true
    const geometry = makeGeometry(scene)
    const handle = makeConcertStage(scene, geometry, {
      loader: async () => { throw new Error('simulated asset failure') },
    })
    await handle.ready
    expect(concertBeamFixtures).toHaveLength(4)
    for (let index = 0; index < concertBeamFixtures.length; index++) {
      const fixture = concertBeamFixtures[index]!
      const pivot = scene.getTransformNodeByName(`concert beam pivot ${index}`)!
      expect(pivot.parent).toBe(handle.root)
      expect(pivot.position.x).toBeCloseTo(fixture.x, 5)
      expect(pivot.position.y).toBeCloseTo(fixture.y, 5)
      expect(pivot.position.z).toBeCloseTo(fixture.z, 5)
      const cone = scene.getMeshByName(`concert beam ${index}`) as Mesh
      expect(cone.parent).toBe(pivot)
      expect(cone.position.y).toBeCloseTo(-cone.scaling.y / 2, 6)
      const positions = cone.getVerticesData(VertexBuffer.PositionKind)!
      let baseRadius = 0
      for (let v = 0; v < positions.length; v += 3) {
        if (positions[v + 1]! < -0.49) baseRadius = Math.max(baseRadius, Math.hypot(positions[v]!, positions[v + 2]!))
      }
      expect(baseRadius).toBeCloseTo(concertBeamFloorRadius, 3)
    }
    // The arch keeps the inner pair of fixtures higher than the outer pair.
    expect(scene.getTransformNodeByName('concert beam pivot 2')!.position.y)
      .toBeGreaterThan(scene.getTransformNodeByName('concert beam pivot 0')!.position.y)
    const deckWorldY = concertDeckTopY * concertStageScale.y
    for (const [mode, reduced] of [['show', false], ['idle', false], ['show', true]] as const) {
      handle.setShowMode(mode)
      const z = mode === 'idle' ? 25 : 56.5
      for (const now of [0, 1250, 3125, 6200]) {
        expect(handle.update(now, concertStageAnchor.x, z, reduced)).toBe(true)
        handle.root.computeWorldMatrix(true)
        for (let index = 0; index < concertBeamFixtures.length; index++) {
          const pivot = scene.getTransformNodeByName(`concert beam pivot ${index}`)!
          const cone = scene.getMeshByName(`concert beam ${index}`) as Mesh
          expect(cone.position.y).toBeCloseTo(-cone.scaling.y / 2, 6)
          const base = Vector3.TransformCoordinates(new Vector3(0, -cone.scaling.y, 0), pivot.computeWorldMatrix(true))
          expect(base.y, `${mode} ${reduced} beam ${index} at ${now}`).toBeCloseTo(deckWorldY, 4)
        }
      }
    }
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
        target.removeMesh(mesh)
        container.meshes.push(mesh)
        container.rootNodes.push(mesh)
        return container
      },
    })
    const fallbackMeshCount = scene.meshes.length
    await expect(handle.ready).resolves.toEqual({ stage: false, singer: false })
    expect(scene.meshes.length).toBe(fallbackMeshCount)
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
