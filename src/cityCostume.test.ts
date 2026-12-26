import { readFile } from 'node:fs/promises'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { afterEach, expect, it, vi } from 'vitest'
import { makeAthlete } from './athlete'
import { changeGender, changed, customLook, defaults, encodeAppearance, normalizeAppearance, normalizePresenceLook, readAppearance, selectClothingStyle, wearCostume } from './characterAppearance'
import { actIds } from './games/circus/save/circusSave'
import { makeGeometry } from './geometry'
import { loadTun } from './tunModel'

afterEach(() => vi.unstubAllGlobals())

it('keeps a costume in the save and sends it to the others, and drops one it does not know', () => {
  for (const id of actIds) {
    const look = wearCostume(defaults, id), sent = encodeAppearance(look)!
    expect(readAppearance(JSON.stringify(look))).toEqual(look)
    expect(sent.length).toBeLessThan(1024)
    expect(readAppearance(normalizePresenceLook(sent)!).costume).toBe(id)
  }
  for (const costume of ['clown', 3, null, {}]) expect(normalizeAppearance({ ...defaults, original: false, costume })).not.toHaveProperty('costume')
})

it('gives back the clothes from under the costume, and takes it off when other clothes are chosen', () => {
  const own = { ...customLook(defaults), top: 'hoodie' }, worn = wearCostume(own, 'lion')
  expect(wearCostume(worn, null)).toEqual(own)
  expect(changed(worn, 'topColor')).toEqual(own)
  expect(selectClothingStyle(worn, 'top', 'polo')).not.toHaveProperty('costume')
  for (const field of ['skin', 'hair', 'eyes', 'mouth', 'eyewear'] as const) expect(changed(worn, field).costume).toBe('lion')
  expect(changeGender(worn, 'female').costume).toBe('lion')
})

it('dresses the walker in every costume of the circus and leaves nothing behind', async () => {
  const engine = new NullEngine()
  const bytes = await readFile(new URL('./assets/court/people/tun.glb', import.meta.url))
  vi.stubGlobal('fetch', vi.fn(async () => new Response(new Uint8Array(bytes))))
  try {
    const scene = new Scene(engine)
    scene.useRightHandedSystem = true
    const athlete = makeAthlete(scene, makeGeometry(scene), new TransformNode('walker', scene), true)
    await loadTun(scene, athlete, () => {})
    const sewn = () => scene.meshes.filter(({ name }) => name === 'stage clothes'), count = () => [scene.meshes.length, scene.materials.length, scene.transformNodes.length]
    athlete.setAppearance(wearCostume(defaults, 'gala'))
    await vi.waitFor(() => expect(sewn().length).toBeGreaterThan(0), 20_000)
    athlete.setAppearance(customLook(defaults))
    expect(sewn()).toHaveLength(0)
    const plain = count()
    for (const build of ['classic', 'tall'] as const) for (const id of actIds) {
      athlete.setAppearance({ ...wearCostume(defaults, id), build })
      expect(sewn().length, id).toBeGreaterThan(0)
      expect(sewn().every((mesh) => !mesh.isPickable && mesh.isEnabled())).toBe(true)
    }
    athlete.setAppearance(customLook(defaults))
    expect(count()).toEqual(plain)
  } finally {
    engine.dispose()
  }
}, 60_000)
