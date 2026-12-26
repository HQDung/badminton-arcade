import { beforeEach, describe, expect, it } from 'vitest'
import { groupBlocks } from './sceneObjects'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { makeGeometry } from './geometry'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import { adoptLayouts, adoptThings, layAround, makeSeeThrough, refreshThings, setThings, warmGhosts } from './seeThrough'
import { ghostAlpha, seeThrough, slots, stepSeeThrough, touchesHidden } from './seeThrough.hot'

// Opacity of whatever thing holds the point.
function opacityAt(x: number, y: number, z: number) {
  const { sides, spans, count } = seeThrough
  let alpha = 1
  for (let at = 0; at < count * 4; at += 4) {
    if (x >= sides[at] && z >= sides[at + 1] && x <= sides[at + 2] && z <= sides[at + 3] && y >= spans[at] && y <= spans[at + 1]) alpha = Math.min(alpha, spans[at + 2])
  }
  return alpha
}

const trunk = [-0.1, 0, 2.9, 0.1, 2, 3.1]
const crown = [-1, 2, 2, 1, 3.5, 4]
const lamp = [5, 0, 3, 5.2, 3, 3.2]
const slab = [-20, -0.5, -20, 20, 0.01, 20]

describe('things of a merged scene', () => {
  it('joins touching blocks, keeps separate things apart and leaves the ground out', () => {
    expect([...groupBlocks([...slab, ...lamp, ...crown, ...trunk])].map((v) => +v.toFixed(2)))
      .toEqual([-1, 0, 2, 1, 3.5, 4, 5, 0, 3, 5.2, 3, 3.2])
  })

  it('takes a letterbox under the eaves along with its house, but not a lamp in the street', () => {
    const house = [[0.5, 0, 0.5, 5.5, 3, 4.5], [0, 3, 0, 6, 4, 5]].flat()
    const letterbox = [5.8, 0, -0.2, 6, 0.8, 0.05]
    const things = [...groupBlocks([...house, ...letterbox, 7, 0, 0, 7.2, 3, 0.2])].map((v) => +v.toFixed(2))
    expect(things).toEqual([0, 0, -0.2, 6, 4, 5, 7, 0, 0, 7.2, 3, 0.2])
  })

  it('keeps the walls of a room apart', () => {
    const room = { x0: 0, x1: 6, z0: 0, z1: 6 }
    const walls = [[0, 0, 0, 6, 3, 0.2], [0, 0, 5.8, 6, 3, 6], [0, 0, 0, 0.2, 3, 6]].flat()
    expect(groupBlocks(walls)).toHaveLength(6)
    expect(groupBlocks(walls, 13, [room])).toHaveLength(18)
  })

  it('takes a long run piece by piece', () => {
    const fence = Array.from({ length: 30 }, (_, i) => [i, 0, 0, i + 1, 1, 0.1]).flat()
    const pieces = groupBlocks(fence)
    expect(pieces.length).toBeGreaterThan(6)
    for (let i = 0; i < pieces.length; i += 6) expect(pieces[i + 3] - pieces[i]).toBeLessThanOrEqual(13)
  })
})

describe('see-through things', () => {
  // The camera hangs 6 m south of the walker, 4.4 m up; the tree is between them.
  const settle = (x: number, on = true) => { for (let i = 0; i < 120; i++) stepSeeThrough(x, 4.4, 6, x, 0, 0, on, 1 / 60) }
  beforeEach(() => {
    seeThrough.count = 0
    setThings(groupBlocks([...slab, ...lamp, ...crown, ...trunk]))
  })

  it('fades the whole thing in the way, and only that thing', () => {
    expect(stepSeeThrough(0, 4.4, 6, 0, 0, 0, true, 1 / 60)).toBe(true)
    expect(opacityAt(0, 3, 3)).toBeGreaterThan(ghostAlpha)
    settle(0)
    expect(opacityAt(0, 3.4, 3.9)).toBeCloseTo(ghostAlpha)
    expect(opacityAt(0, 0.5, 3)).toBeCloseTo(ghostAlpha)
    expect(opacityAt(5.1, 1, 3.1)).toBe(1)
    expect(stepSeeThrough(0, 4.4, 6, 0, 0, 0, true, 1 / 60)).toBe(false)
  })

  it('fades a gate and the banner on it at the same moment', () => {
    // From here the sightline meets the gate post, and passes under the banner.
    const post = [-0.2, 0, 1.5, 0.2, 3, 1.7]
    const banner = [-4, 2.6, 1.75, -0.1, 3.2, 1.8]
    const other = [3, 0, 1.5, 3.4, 3, 1.7]
    setThings(new Float32Array([...post, ...banner, ...other]))
    stepSeeThrough(0, 4.4, 6, 0, 0, 0, true, 1 / 60)
    expect(opacityAt(0, 1, 1.6)).toBeLessThan(1)
    expect(opacityAt(-3, 3, 1.78)).toBe(opacityAt(0, 1, 1.6))
    expect(opacityAt(3.2, 1, 1.6)).toBe(1)
  })

  it('takes along what hangs across two walls, whichever of them fades', () => {
    const left = [-6, 0, 1.5, -0.02, 6, 1.7]
    const right = [0.02, 0, 1.5, 9, 6, 1.7]
    const emblem = [-1, 5, 1.72, 1, 7.5, 1.8]
    for (const x of [-3, 3]) {
      seeThrough.count = 0
      setThings(new Float32Array([...left, ...right, ...emblem]))
      stepSeeThrough(x, 4.4, 6, x, 0, 0, true, 1 / 60)
      expect(opacityAt(x, 1, 1.6)).toBeLessThan(1)
      expect(opacityAt(-x, 1, 1.6)).toBe(1)
      expect(opacityAt(0, 7, 1.76)).toBeLessThan(1)
    }
  })

  it('takes a balcony along with its wall, but not the wall with the balcony', () => {
    const wall = [-4, 0, 1.5, 4, 3, 1.7]
    const balcony = [-4, 3, 1.5, 4, 3.3, 5.6]
    setThings(new Float32Array([...wall, ...balcony]))
    stepSeeThrough(0, 2, 6.9, 0, 0, 0, true, 1 / 60)
    expect(opacityAt(3, 3.1, 4)).toBeLessThan(1)
    seeThrough.count = 0
    // Beyond the wall, only the balcony overhead is in the way.
    stepSeeThrough(0, 4.4, 8, 0, 0, 2.6, true, 1 / 60)
    expect(opacityAt(3, 3.1, 4)).toBeLessThan(1)
    expect(opacityAt(3, 1, 1.6)).toBe(1)
  })

  it('keeps the roof over the walker while the camera is under it', () => {
    const wall = [-4, 0, 3, 4, 4.2, 3.2]
    const roof = [-4, 4.2, -5, 4, 4.4, 3.2]
    for (const [eye, kept] of [[3.85, true], [6, false]] as const) {
      seeThrough.count = 0
      setThings(new Float32Array([...wall, ...roof]))
      for (let i = 0; i < 60; i++) stepSeeThrough(0, eye, 4.4, 0, 0, 0, true, 1 / 60)
      expect(opacityAt(0, 2, 3.1)).toBeCloseTo(ghostAlpha, 2)
      expect(opacityAt(3, 4.3, -4) === 1).toBe(kept)
    }
  })

  it('clears what would fill the lens', () => {
    setThings(new Float32Array([-2, 3, 5.4, 2, 3.7, 5.5]))
    settle(0)
    expect(seeThrough.count).toBe(1)
  })

  it('makes it whole again once the view is clear or the effect is off', () => {
    settle(0)
    settle(2.5)
    expect(seeThrough.count).toBe(0)
    settle(0)
    settle(0, false)
    expect(seeThrough.count).toBe(0)
  })

  it('leaves things beyond the walker alone', () => {
    for (let i = 0; i < 60; i++) stepSeeThrough(0, 4.4, 10.5, 0, 0, 4.6, true, 1 / 60)
    expect(seeThrough.count).toBe(0)
  })

  it('never holds more things than the shader has room for', () => {
    setThings(new Float32Array(Array.from({ length: slots + 4 }, (_, i) => [-1, 0, 1 + i * 0.1, 1, 5, 1.02 + i * 0.1]).flat()))
    settle(0)
    expect(seeThrough.count).toBe(slots)
  })

  it('keeps what is fading when the scenery list changes', () => {
    settle(0)
    setThings(groupBlocks([...lamp, 8, 0, 8, 9, 3, 9, ...crown, ...trunk]))
    expect(seeThrough.count).toBe(1)
    expect(stepSeeThrough(0, 4.4, 6, 0, 0, 0, true, 1 / 60)).toBe(false)
    expect(touchesHidden(-0.1, 1, 3, 0.1, 1.2, 3.1)).toBe(true)
    expect(touchesHidden(5, 1, 3, 5.1, 1.2, 3.1)).toBe(false)
    setThings(groupBlocks(lamp))
    expect(seeThrough.count).toBe(0)
  })
})

describe('see-through scenery', () => {
  it('draws a ghost of the mesh in the way, and only in scenes that asked for it', () => {
    const engine = new NullEngine()
    const scene = new Scene(engine)
    const court = new Scene(engine)
    const geometry = makeGeometry(scene)
    const wall = geometry.box('wall', 0, 2, 3, 4, 4, 0.2, geometry.paint('wall', '#aabbcc'))
    const other = geometry.box('other', 30, 2, 3, 4, 4, 0.2, geometry.paint('other', '#aabbcc'))
    adoptThings(court, [wall])
    expect(wall.material?.pluginManager?.getPlugin('SeeThrough')).toBeFalsy()

    const effect = makeSeeThrough(scene)
    adoptThings(scene, [wall])
    adoptThings(scene, [other])
    const eye = { x: 0, y: 4.4, z: 6 }
    const feet = { x: 0, y: 0, z: 0 }
    const ghost = (name: string) => scene.getMeshByName(`${name} see-through`)
    expect(effect.step(eye, feet, true, 1 / 60)).toBe(true)
    expect(ghost('wall')?.isEnabled()).toBe(true)
    expect(ghost('wall')?.getTotalVertices()).toBe(wall.getTotalVertices())
    expect(ghost('other')).toBeNull()
    for (let i = 0; i < 120; i++) effect.step(eye, feet, false, 1 / 60)
    expect(ghost('wall')?.isEnabled()).toBe(false)

    // Scenery that was swapped out no longer counts.
    wall.setEnabled(false)
    refreshThings(scene)
    expect(effect.step(eye, feet, true, 1 / 60)).toBe(false)
    engine.dispose()
  })

  it('makes the ghosts ready ahead of time, hidden until something is in the way', async () => {
    const engine = new NullEngine()
    const scene = new Scene(engine)
    const geometry = makeGeometry(scene)
    const effect = makeSeeThrough(scene)
    const wall = geometry.box('wall', 0, 2, 3, 4, 4, 0.2, geometry.paint('wall', '#aabbcc'))
    adoptThings(scene, [wall])
    await warmGhosts(scene)
    const ghost = scene.getMeshByName('wall see-through')
    expect(ghost?.isEnabled()).toBe(false)
    expect(ghost?.material?.needDepthPrePass).toBe(true)
    expect(engine.getColorWrite()).toBe(true)
    effect.step({ x: 0, y: 4.4, z: 6 }, { x: 0, y: 0, z: 0 }, true, 1 / 60)
    expect(ghost?.isEnabled()).toBe(true)
    expect(scene.meshes.filter(({ name }) => name === 'wall see-through')).toHaveLength(1)
    engine.dispose()
  })

  it('draws only the fading trees of a wood a second time, and leaves the wood itself as it was', () => {
    const engine = new NullEngine()
    const scene = new Scene(engine)
    const geometry = makeGeometry(scene)
    const effect = makeSeeThrough(scene)
    const tree = geometry.box('tree', 0, 0, 0, 1, 4, 1, geometry.paint('tree', '#aabbcc'))
    const places = [[30, 0], [0, 3], [-30, 5]]
    const copies = new Float32Array(places.flatMap(([x, z]) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 2, z, 1]))
    tree.thinInstanceSetBuffer('matrix', copies, 16, false)
    const things = Float32Array.from(places.flatMap(([x, z]) => [x - 0.5, 0, z - 0.5, x + 0.5, 4, z + 0.5]))
    adoptLayouts(scene, [{ mesh: tree, copies, things }])
    layAround(scene, { x: 0, z: 0 })
    const before = tree.getVertexBuffer('world3')
    effect.step({ x: 0, y: 4.4, z: 6 }, { x: 0, y: 0, z: 0 }, true, 1 / 60)
    const ghost = scene.getMeshByName('tree see-through') as typeof tree
    expect(ghost.isEnabled()).toBe(true)
    expect(ghost.thinInstanceCount).toBe(1)
    expect(ghost.getTotalVertices()).toBe(tree.getTotalVertices())
    expect(tree.thinInstanceCount).toBe(3)
    expect(tree.getVertexBuffer('world3')).toBe(before)
    expect(ghost.getVertexBuffer('world3')).not.toBe(before)
    engine.dispose()
  })
})
