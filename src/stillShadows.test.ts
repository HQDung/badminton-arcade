import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture'
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder'
import { Scene } from '@babylonjs/core/scene'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { calmFrames, stepStillShadows, type StillShadows } from './stillShadows.hot'
import { keepStillShadows } from './stillShadows'

// The copy itself needs a real graphics card and is only counted here.
let engine: NullEngine, scene: Scene, shadows: StillShadows, generator: ShadowGenerator, moves: ReturnType<typeof keepStillShadows>['moves']
let copies = 0, bakes: string[][] = [], redraws = 0
const box = (name: string, x = 0) => {
  const mesh = CreateBox(name, { size: 1 }, scene)
  mesh.position.x = x
  generator.addShadowCaster(mesh, false)
  return mesh
}
const step = (frames = 1) => {
  for (let i = 0; i < frames; i++) {
    scene.incrementRenderId()
    for (const mesh of scene.meshes) mesh.computeWorldMatrix()
    stepStillShadows(shadows)
  }
}
beforeEach(() => {
  engine = new NullEngine()
  Object.assign(engine, { _gl: { bindFramebuffer() {}, blitFramebuffer() { copies++ } } })
  engine._features.supportDepthStencilTexture = true
  scene = new Scene(engine)
  new FreeCamera('eye', new Vector3(0, 0, -5), scene)
  const sun = new DirectionalLight('sun', new Vector3(0, -1, 0.1), scene)
  sun.position.set(0, 20, 0)
  sun.autoUpdateExtends = false
  sun.orthoLeft = sun.orthoBottom = -10
  sun.orthoRight = sun.orthoTop = 10
  sun.shadowMinZ = 1
  sun.shadowMaxZ = 60
  generator = new ShadowGenerator(64, sun)
  vi.spyOn(RenderTargetTexture.prototype, 'createDepthStencilTexture').mockImplementation(() => {})
  ;({ shadows, moves } = keepStillShadows(scene, generator))
  copies = redraws = 0
  bakes = []
  const map = generator.getShadowMap()!
  map.customIsReadyFunction = () => true
  vi.spyOn(map, 'resetRefreshCounter').mockImplementation(() => { redraws++ })
  vi.spyOn(map, 'render').mockImplementation(() => { bakes.push(map.getCustomRenderList!(0, null, 0)!.map(({ name }) => name)) })
})
afterEach(() => { vi.restoreAllMocks(); scene.dispose(); engine.dispose() })

describe('kept shadows', () => {
  it('draws everything until the scenery has settled, then nothing at all', () => {
    box('wall')
    box('tree', 3)
    step(5)
    expect(shadows.drawing).toBeNull()
    expect(redraws).toBe(5)
    step(calmFrames + 5)
    expect(bakes).toEqual([['wall', 'tree']])
    expect(copies).toBe(1)
    redraws = 0
    step(10)
    expect(redraws).toBe(0)
  })

  it('draws only what moves, and wipes its shadow when it is gone', () => {
    box('wall')
    const walker = box('walker', 2)
    moves(walker)
    step(calmFrames + 5)
    expect(bakes).toEqual([['wall']])
    expect(shadows.drawing!.map(({ name }) => name)).toEqual(['walker'])
    walker.setEnabled(false)
    redraws = 0
    step(5)
    expect(redraws).toBe(1)
    expect(bakes).toHaveLength(1)
  })

  it('leaves out movers whose shadow falls outside the map', () => {
    box('wall')
    const walker = box('walker', 60)
    moves(walker)
    step(calmFrames + 5)
    expect(shadows.drawing).toEqual([])
    walker.position.x = 5
    step()
    expect(shadows.drawing).toEqual([walker])
  })

  it('starts over when scenery comes, goes or is moved, and when the sun moves', () => {
    const wall = box('wall')
    step(calmFrames + 5)
    box('stall', -3)
    step()
    expect(shadows.drawing).toBeNull()
    step(calmFrames + 5)
    expect(bakes.at(-1)).toEqual(['wall', 'stall'])
    wall.setEnabled(false)
    step(calmFrames + 5)
    expect(bakes.at(-1)).toEqual(['stall'])
    generator.getLight().position.y = 25
    step()
    expect(shadows.drawing).toBeNull()
  })

  it('takes a thing that starts to move for a mover from then on', () => {
    box('wall')
    const cart = box('cart', 2)
    step(calmFrames + 5)
    cart.position.x = 3
    step(calmFrames + 5)
    expect(bakes.at(-1)).toEqual(['wall'])
    expect(shadows.drawing).toEqual([cart])
  })
})
