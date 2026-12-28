import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { fighterOf, friends } from '../../../friends'
import { fighterTall, fighterWide, loadFighter } from './fighterShapes'

// There is no network here: the model files are read from where they lie.
vi.mock('@babylonjs/core/Loading/sceneLoader', async (original) => {
  const real = await original<typeof import('@babylonjs/core/Loading/sceneLoader')>()
  return { ...real, LoadAssetContainerAsync: (url: string, ...rest: [never, never]) => real.LoadAssetContainerAsync(new Uint8Array(readFileSync(fileURLToPath(url))) as never, ...rest) }
})

it('stands every friend of the book in a shape that fits its spot', async () => {
  const scene = new Scene(new NullEngine())
  for (const id of friends.map((friend) => fighterOf(friend.id)).filter((one) => one.includes(':'))) {
    const { body, limbs } = await loadFighter(scene, id)
    // Where every part stands at rest, what only shows in disguise left out.
    const shape = { indices: body.indices, positions: [...body.positions, ...limbs.filter((limb) => limb.role !== 'disguise').flatMap(({ shape, joint }) => shape.positions.map((value, i) => value + joint[i % 3]))] }
    // A ghost has a head or arms to move; an animal has legs.
    if (id.startsWith('ghost:')) expect(limbs.some((limb) => limb.role === 'head' || limb.role === 'arms'), id).toBe(true)
    if (id.startsWith('animal:') && !['animal:ruabien', 'animal:haicau'].includes(id)) expect(limbs.some((limb) => limb.role === 'legA' || limb.role === 'legB'), id).toBe(true)
    expect(shape.indices.length, id).toBeGreaterThan(0)
    const along = (axis: number) => { const all = shape.positions.filter((_, i) => i % 3 === axis); return Math.max(...all) - Math.min(...all) }
    expect(along(1), id).toBeLessThanOrEqual(fighterTall + 0.01)
    expect(Math.max(along(0), along(2)), id).toBeLessThanOrEqual(fighterWide + 0.01)
  }
  scene.dispose()
}, 120000)
