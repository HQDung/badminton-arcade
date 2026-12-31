import { expect, test } from 'vitest'
import { readFileSync } from 'node:fs'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'

// The walkway leaves it to the light to tell its meshes that shadows went off or on. Should a new Babylon stop
// doing so, materials would keep the shadow sampler.
test('a light tells the meshes it falls on that its shadows were switched', () => {
  const engine = new NullEngine(), scene = new Scene(engine)
  scene.activeCamera = new FreeCamera('eye', new Vector3(0, 0, -5), scene)
  const sun = new DirectionalLight('sun', new Vector3(0, -1, 0.2), scene)
  const box = CreateBox('box', {}, scene)
  new ShadowGenerator(64, sun).getShadowMap()!.renderList = [CreateBox('caster', {}, scene)]
  box.material = new StandardMaterial('paint', scene)
  box.receiveShadows = true
  scene.render()
  const defines = () => box.subMeshes[0].materialDefines as unknown as Record<string, boolean> & { _areLightsDirty: boolean }
  expect(defines().SHADOW0).toBe(true)
  for (const on of [false, true]) {
    sun.shadowEnabled = on
    expect(defines()._areLightsDirty).toBe(true)
    scene.render()
    expect(Boolean(defines().SHADOW0)).toBe(on)
  }
  scene.dispose()
  engine.dispose()
})

test('the city never has every material go through every mesh', () => {
  for (const file of ['court', 'lobby', 'walkway', 'city']) expect(readFileSync(`src/${file}.ts`, 'utf8'), file).not.toMatch(/\.markAllMaterialsAsDirty\(/)
})
