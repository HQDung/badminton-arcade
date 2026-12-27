// What is seen when a friend is made: the walker does it by themself. A hug sets
// leaves swirling, a hand pets or rubs, a paper charm flies at a ghost; then a heart goes up.
import '@babylonjs/core/Meshes/thinInstanceMesh'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { makeGeometry } from './geometry'
import { bar, pebble } from './itemShapes'
import { joined } from './doorModels'
import type { Piece } from './peopleShapes'
import { playBefriend, type BefriendFx, type Befriending } from './befriendFx.hot'

export type { Befriending }
type Geometry = ReturnType<typeof makeGeometry>
const bits = 14

export function makeBefriendFx(geometry: Geometry, walker: TransformNode): BefriendFx {
  const part = (name: string, hex: string, pieces: readonly Piece[], most: number) => {
    const paint = geometry.paint(`befriend ${name}`, hex, 1)
    paint.disableLighting = true
    paint.emissiveColor = Color3.FromHexString(hex)
    const shape = joined(pieces)
    const mesh = geometry.shaped(`befriend ${name}`, 0, 0, 0, { ...shape, uvs: [] }, paint), at = new Float32Array(most * 16)
    mesh.isPickable = false
    mesh.alwaysSelectAsActiveMesh = true
    mesh.thinInstanceSetBuffer('matrix', at, 16, false)
    mesh.setEnabled(false)
    return { mesh, at, n: 0 }
  }
  return {
    drop: part('drop', '#7fd4ff', [pebble('#ffffff', 0, 0, 0, 0.09, 0.16, 0.09, undefined, 8)], bits),
    stick: part('stick', '#c4453a', [bar('#ffffff', [[0, -0.3, 0, 0.025], [0, 0.35, 0, 0.02]], { sides: 8, smooth: 0 })], 3),
    walker, kind: 'hug', left: 0, x: 0, y: 0, z: 0,
    leaf: part('leaf', '#8fd36a', [pebble('#ffffff', 0, 0, 0, 0.2, 0.05, 0.11, undefined, 8)], bits),
    hand: part('hand', '#f2c19b', [pebble('#ffffff', 0, 0, 0, 0.3, 0.14, 0.34, undefined, 12), ...[-0.1, 0, 0.1].map((x) => bar('#ffffff', [[x, 0, 0.12, 0.05], [x, 0, 0.3, 0.035]], { sides: 8 }))], 1),
    charm: part('charm', '#ffd45c', [bar('#ffffff', [[0, -0.28, 0, 0.14, 0.012], [0, 0.28, 0, 0.14, 0.012]], { sides: 12, smooth: 0 })], 1),
    spark: part('spark', '#fff1b0', [pebble('#ffffff', 0, 0, 0, 0.11, 0.11, 0.11, undefined, 7)], bits),
    heart: part('heart', '#ff5a6e', [pebble('#ffffff', -0.11, 0.07, 0, 0.26, 0.26, 0.16, undefined, 10), pebble('#ffffff', 0.11, 0.07, 0, 0.26, 0.26, 0.16, undefined, 10), bar('#ffffff', [[0, -0.22, 0, 0.01], [0, 0.05, 0, 0.2, 0.08]], { sides: 12 })], 1),
  }
}

export function befriendAt(fx: BefriendFx, kind: Befriending, x: number, y: number, z: number) {
  Object.assign(fx, { kind, x, y, z, left: playBefriend.long })
}
