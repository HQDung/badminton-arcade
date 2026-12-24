import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { expect, it } from 'vitest'
import { makeAthlete } from './athlete'
import { makeGeometry } from './geometry'

it('stands like four different statues, and walks as before afterwards', () => {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  const root = new TransformNode('root', scene)
  const athlete = makeAthlete(scene, makeGeometry(scene), root, true)
  const at = (name: string) => {
    const node = scene.getMeshByName(name)!
    return node.computeWorldMatrix(true).getTranslation()
  }
  const stand = (action: string) => {
    athlete.walk(0, false, 0, action)
    return { off: at('off forearm'), hand: at('gripping hand'), head: Vector3.TransformCoordinates(new Vector3(0, 0.73, 0), athlete.shoulders.computeWorldMatrix(true)) }
  }
  const rest = stand('')
  const up = stand('Statue up')
  expect(up.off.y).toBeGreaterThan(rest.off.y + 0.4)
  expect(up.hand.y).toBeGreaterThan(rest.hand.y + 0.4)
  const down = stand('Statue down')
  expect(down.head.y).toBeLessThan(rest.head.y - 0.25)
  const left = stand('Statue left')
  expect(left.off.x).toBeLessThan(rest.off.x - 0.05)
  expect(left.hand.x).toBeGreaterThan(rest.hand.x + 0.2)
  const feet = () => scene.meshes.filter(({ name }) => name === 'shoe upper').map((mesh) => mesh.computeWorldMatrix(true).getTranslation().y).sort()
  stand('Statue right')
  expect(feet()[1] - feet()[0]).toBeGreaterThan(0.3)
  const again = stand('')
  for (const key of ['off', 'hand', 'head'] as const) expect(Vector3.Distance(again[key], rest[key])).toBeLessThan(1e-6)
  scene.dispose()
  engine.dispose()
})
