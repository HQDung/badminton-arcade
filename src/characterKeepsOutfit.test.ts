import { readFile } from 'node:fs/promises'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { expect, it, vi } from 'vitest'
import { makeAthlete } from './athlete'
import { changeGender, customLook, defaults, wearsClubShirt, type Appearance } from './characterAppearance'
import { makeGeometry } from './geometry'
import { loadTun } from './tunModel'

const garments = ['shirt skin', 'trousers skin', 'shoes skin', 'body skin']
const headParts = ['hair shape', 'headband shape', 'brows_normal shape', 'mouth_normal shape', 'eye_L shape']
const without = (hidden: string[]) => [...garments, ...headParts].filter((name) => !hidden.includes(name))

it('changes only what was chosen and keeps the rest of the club player', async () => {
  const engine = new NullEngine()
  const bytes = await readFile(new URL('./assets/court/people/tun.glb', import.meta.url))
  vi.stubGlobal('fetch', vi.fn(async () => new Response(new Uint8Array(bytes))))
  try {
    const scene = new Scene(engine)
    scene.useRightHandedSystem = true
    const athlete = makeAthlete(scene, makeGeometry(scene), new TransformNode('player', scene), true)
    await loadTun(scene, athlete, () => {})
    const own = () => [...garments, ...headParts].filter((name) => scene.getMeshByName(name)!.isVisible)
    const count = () => [scene.meshes.length, scene.materials.length]
    const start = count(), change = (next: Partial<Appearance>) => athlete.setAppearance({ ...customLook(defaults), ...next })

    change({ eyes: 'happy' })
    expect(own()).toEqual(without(['eye_L shape']))
    // Only the new eyes are drawn; no second set of clothes.
    expect(scene.getMeshByName('cosmetic body')).toBeNull()
    change({ mouth: 'grin', eyebrows: 'arched' })
    expect(own()).toEqual(without(['mouth_normal shape', 'brows_normal shape']))
    change({ shoes: 'boots' })
    expect(own()).toEqual(without(['shoes skin']))
    change({ top: 'hoodie' })
    expect(own()).toEqual(without(['shirt skin', 'body skin']))
    change({ bottom: 'jeans' })
    expect(own()).toEqual(without(['trousers skin']))
    change({ hair: 'bun' })
    expect(own()).toEqual(without(['hair shape']))
    change({ headwear: 'none' })
    expect(own()).toEqual(without(['headband shape']))

    // A new colour repaints the club player's own piece and keeps its shape.
    change({ topColor: '#c45054' })
    expect(own()).toEqual(without(['shirt skin']))
    expect(scene.getMeshByName('repainted shirt skin')!.isVisible).toBe(true)
    expect(scene.getMeshByName('cosmetic body')).toBeNull()

    athlete.setAppearance(defaults)
    expect(own()).toEqual(without([]))
    expect(count()).toEqual(start)
  } finally {
    engine.dispose()
  }
}, 60_000)

it('keeps the face and the club clothes through a change of gender and in the races', () => {
  const face = { ...customLook(defaults), eyes: 'happy' }
  expect(wearsClubShirt(face)).toBe(true)
  expect(wearsClubShirt({ ...face, top: 'polo' })).toBe(false)
  expect(changeGender(defaults, 'female')).toMatchObject({ eyes: 'original', mouth: 'original', hair: 'bob', bottom: 'skirt' })
  expect(changeGender(face, 'female')).toMatchObject({ eyes: 'happy', top: 'original', bottom: 'original', shoes: 'original', hair: 'original' })
})
