import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { expect, it } from 'vitest'
import { fighterOf, friends } from '../../../friends'
import { fighterTall, fighterWide, loadFighterShape } from './fighterShapes'

it('stands every friend of the book in a shape that fits its spot', async () => {
  const scene = new Scene(new NullEngine())
  for (const id of friends.map((friend) => fighterOf(friend.id)).filter((one) => one.includes(':'))) {
    const shape = await loadFighterShape(scene, id)
    expect(shape.indices.length, id).toBeGreaterThan(0)
    const along = (axis: number) => { const all = shape.positions.filter((_, i) => i % 3 === axis); return Math.max(...all) - Math.min(...all) }
    expect(along(1), id).toBeLessThanOrEqual(fighterTall + 0.01)
    expect(Math.max(along(0), along(2)), id).toBeLessThanOrEqual(fighterWide + 0.01)
  }
  scene.dispose()
}, 120000)
