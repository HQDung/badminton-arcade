// Everything that moves while the house is guarded, made once: a layer of instances for
// each part of a zombie or a friend, and for what flies, burns and lies about.
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import type { Scene } from '@babylonjs/core/scene'
import { joined, loadDoorModels, type ColoredShape } from '../../../doorModels'
import { parkPlantIds, type ParkPlantId } from '../../../friends'
import type { makeGeometry } from '../../../geometry'
import { bar, pebble, spun } from '../../../itemShapes'
import type { Piece } from '../../../peopleShapes'
import { ringData } from '../../../roundShapes'
import { mostFoes, mostPosts } from '../gameplay/guard'
import type { Bits, GuardArt, Layer, PlantLayers, ZombieLayers } from './guardArt.hot'

type Geometry = ReturnType<typeof makeGeometry>
const flying = 12

export async function makeGuardArt(scene: Scene, geometry: Geometry, root: TransformNode): Promise<GuardArt> {
  const models = await loadDoorModels(scene), all: Layer[] = [], white = geometry.paint('guard friends', '#ffffff')
  function layer(name: string, shape: ColoredShape, most: number, glow?: string): Layer {
    const paint = glow ? geometry.paint(name, glow, 1) : white, mesh = geometry.shaped(`guard ${name}`, 0, 0, 0, { ...shape, uvs: [] }, paint), at = new Float32Array(most * 16)
    if (glow) paint.disableLighting = true
    else mesh.setVerticesData('color', shape.colors)
    mesh.parent = root
    mesh.isPickable = false
    mesh.alwaysSelectAsActiveMesh = true
    mesh.freezeWorldMatrix()
    mesh.thinInstanceSetBuffer('matrix', at, 16, false)
    mesh.thinInstanceCount = 0
    mesh.setEnabled(false)
    const made = { mesh, at, n: 0, most }
    all.push(made)
    return made
  }
  const glowing = (name: string, pieces: readonly Piece[], most: number, hex: string) => layer(name, joined(pieces), most, hex)
  const bits = (name: string, pieces: readonly Piece[], most: number, heavy: number, glow?: string): Bits => ({
    x: new Float32Array(most), y: new Float32Array(most), z: new Float32Array(most), vx: new Float32Array(most), vy: new Float32Array(most), vz: new Float32Array(most),
    left: new Float32Array(most), next: 0, heavy, layer: layer(name, joined(pieces), most, glow),
  })
  const friend = (id: ParkPlantId, held: boolean): PlantLayers => {
    const { plant, fruit, eyes } = models[id], name = held ? `held ${id}` : id, more = held ? 1 : mostPosts + flying
    const made = { plant: layer(`${name} plant`, plant, held ? 1 : mostPosts), fruit: fruit ? layer(`${name} fruit`, fruit, more) : null, eyes: layer(`${name} eyes`, eyes, more) }
    if (held) for (const part of [made.plant, made.fruit, made.eyes]) if (part) part.mesh.visibility = 0.62
    return made
  }
  const friends = (held: boolean) => Object.fromEntries(parkPlantIds.map((id) => [id, friend(id, held)])) as Record<ParkPlantId, PlantLayers>
  const zombie = (name: 'zombie' | 'zombie-toc') => Object.fromEntries(Object.entries(models[name]).map(([group, shape]) => [group, layer(`${name} ${group}`, shape, mostFoes)])) as ZombieLayers
  // A shadow is darkest under the feet and gone at its edge.
  const shade = (() => {
    const sides = 20, shape: ColoredShape = { positions: [0, 0, 0], normals: [0, 1, 0], colors: [0.04, 0.09, 0.09, 0.5], indices: [] }
    for (const [k, [far, dark]] of ([[0.55, 0.3], [1, 0]] as const).entries()) for (let i = 0; i < sides; i++) {
      const a = i / sides * Math.PI * 2, next = (i + 1) % sides, here = 1 + k * sides, inner = here - sides
      shape.positions.push(Math.cos(a) * far, 0, Math.sin(a) * far)
      shape.normals.push(0, 1, 0)
      shape.colors.push(0.04, 0.09, 0.09, dark)
      if (k) shape.indices.push(inner + i, inner + next, here + i, inner + next, here + next, here + i)
      else shape.indices.push(0, here + next, here + i)
    }
    const made = layer('shade', shape, mostFoes + mostPosts, '#0b1818')
    made.mesh.setVerticesData('color', shape.colors)
    made.mesh.hasVertexAlpha = true
    const paint = made.mesh.material as ReturnType<Geometry['paint']>
    paint.backFaceCulling = false
    paint.disableDepthWrite = true
    paint.zOffset = -1
    return made
  })()
  const ring = (name: string, hex: string) => {
    const made = glowing(name, [{ hex: '#ffffff', shape: ringData(1, 0.022, 48) }], 2, hex)
    made.mesh.visibility = 0.85
    return made
  }
  return {
    all, plants: friends(false), held: friends(true), zombies: { thuong: zombie('zombie'), toc: zombie('zombie-toc') }, shade,
    drop: glowing('drop', [spun('#ffffff', [[0, -0.17], [0.13, -0.1], [0.15, 0], [0.08, 0.14], [0, 0.28]], 0, 0, 0)], 24, '#ffd45c'),
    free: ring('free', '#9fe08a'), taken: ring('taken', '#ff7a5c'),
    flame: glowing('flame', [bar('#ffffff', [[0, 0, 0, 0.12], [0.03, 0.22, 0, 0.17], [-0.03, 0.5, 0, 0.09], [0.05, 0.78, 0, 0.01]], { sides: 8, smooth: 3 })], 48, '#ff8a3d'),
    puff: glowing('puff', [pebble('#ffffff', 0, 0, 0, 0.24, 0.2, 0.24, undefined, 9)], mostFoes * 3 + 36, '#c9cf5a'),
    knot: glowing('knot', [{ hex: '#ffffff', shape: ringData(0.42, 0.06, 22) }], mostFoes, '#ef5a4a'),
    leaves: bits('leaves', [bar('#8fae4a', [[0, 0, -0.13, 0.01, 0.01], [0, 0.03, 0, 0.075, 0.015], [0, 0, 0.13, 0.01, 0.01]], { sides: 6 })], 96, 6),
    juice: bits('juice', [pebble('#ffffff', 0, 0, 0, 0.13, 0.11, 0.13, undefined, 7)], 64, 6, '#ff8f7a'),
    sparks: bits('sparks', [pebble('#ffffff', 0, 0, 0, 0.08, 0.08, 0.08, undefined, 7)], 24, 5, '#fff4d0'),
    dreams: bits('dreams', [pebble('#ffffff', 0, 0, 0, 0.14, 0.14, 0.14, undefined, 9)], 24, -0.1, '#bcd4e6'),
    was: new Uint8Array(mostFoes), seenX: new Float32Array(mostFoes), seenZ: new Float32Array(mostFoes), walked: new Float32Array(mostFoes), flying: new Uint8Array(flying),
    time: 0, reduced: false, swung: 9, alive: 0,
  }
}
