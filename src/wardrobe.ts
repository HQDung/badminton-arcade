import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { Appearance } from './characterAppearance'
import type { makeGeometry } from './geometry'
import { shade, type Piece } from './peopleShapes'
import type { SleeveLook } from './playerShapes'

/** What the chosen clothes cover, for either body. */
export function outfitOf(a: Appearance) {
  const dressOn = a.gender === 'female' && a.dress !== 'none'
  const varsity = a.top === 'varsity-jacket'
  const bareTop = ['tank', 'camisole', 'halter-top', 'off-shoulder'].includes(a.top)
  const long = !dressOn && ['hoodie', 'long-sleeve', 'jacket', 'varsity-jacket', 'cropped-cardigan', 'cardigan', 'cute-sweater'].includes(a.top)
  const bare = dressOn ? a.dress !== 'casual-dress' : bareTop
  const sleeveHex = bare ? a.skin : dressOn ? a.dressColor : varsity ? a.trimColor : a.topColor
  const sleeve: SleeveLook = { hex: sleeveHex, bare, puff: !dressOn && a.top === 'puff-sleeve', long, stripe: !dressOn && a.top === 'striped-tee' ? a.trimColor : undefined, seam: shade(sleeveHex, .74), trim: dressOn ? a.dressTrimColor : a.trimColor }
  const cuff = varsity ? shade(a.topColor, .7) : a.trimColor
  const covered = !dressOn && ['original', 'jeans', 'trousers', 'cargo-pants', 'flared-trousers'].includes(a.bottom)
  const bareLeg = dressOn || a.bottom === 'skirt'
  return { dressOn, long, sleeve, cuff, covered, bareLeg }
}

/** Builds and owns the meshes and colours of one outfit. */
export function wardrobe(scene: Scene, geometry: ReturnType<typeof makeGeometry>) {
  const materials = new Map<string, StandardMaterial>()
  const nodes: TransformNode[] = []
  function paint(hex: string) {
    let mat = materials.get(hex)
    if (!mat) {
      mat = geometry.paint('cosmetic ' + hex, hex, .1)
      materials.set(hex, mat)
    }
    return mat
  }
  /** One mesh for each colour of a group, in the order the colours first come. */
  function group(name: string, parent: TransformNode, pieces: readonly Piece[]) {
    const node = new TransformNode(name, scene)
    const colours = new Map<string, Piece[]>()
    for (const piece of pieces) {
      const batch = colours.get(piece.hex)
      if (batch) batch.push(piece)
      else colours.set(piece.hex, [piece])
    }
    for (const [hex, batch] of colours) {
      const mesh = geometry.surface(name, batch.map(({ shape }) => shape), paint(hex))
      mesh.parent = node
      mesh.isPickable = false
    }
    node.parent = parent
    nodes.push(node)
    return node
  }
  function dispose() {
    for (const node of nodes) node.dispose()
    for (const mat of materials.values()) mat.dispose()
  }
  return { paint, group, dispose }
}
