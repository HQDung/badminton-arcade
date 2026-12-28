import { giantBits, isGiant, loadFestival, loadRecords, recordsEvent, type FishRecords } from './games/sunset-catch'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { makeGeometry } from './geometry'
import { bar, fish as reefFish, kelp, move } from './itemShapes'
import { shade } from './peopleShapes'

const colors = {
  minnow: '#9feade', puffer: '#ff7543', gold: '#ffd445', grouper: '#aa7051',
  balloon: '#fcb57e', tuna: '#6387d7', shark: '#c479f5', whale: '#4697b8',
}

export function buildAquarium(parent: TransformNode, { box, item, paint }: ReturnType<typeof makeGeometry>,
  tint: (mesh: Mesh, hex: string) => Mesh) {
  const scene = parent.getScene()
  const frame = paint('aquarium frame', '#ffffff', 0.25)
  // Sheets of glass and sand stay flat; the frame's rails, posts and foot are rounded.
  const pane = (color: string, y: number, z: number, h: number, d: number) => tint(box('aquarium pane', 0, y, z, 1.89, h, d, frame), color)
  const rail = (color: string, x: number, y: number, z: number, w: number, h: number, d: number) =>
    item('aquarium rail', [bar(color, [[-w / 2, 0, 0, d / 2, h / 2], [w / 2, 0, 0, d / 2, h / 2]], { sides: 16, square: 4, ends: 0.12 })], x, y, z, frame)
  const parts = [
    rail('#163e50', 0, 0.16, 0, 1.98, 0.2, 0.72),
    pane('#1a677c', 0.56, -0.31, 0.68, 0.06),
    pane('#448992', 0.27, 0, 0.06, 0.66),
    rail('#17435b', 0, 0.91, 0.32, 1.98, 0.07, 0.08),
    rail('#17435b', 0, 0.91, -0.32, 1.98, 0.07, 0.08),
    rail('#a1fff2', 0, 0.85, 0.32, 1.9, 0.03, 0.03),
  ]
  for (const side of [-1, 1]) {
    parts.push(rail('#17435b', side * 0.94, 0.57, 0, 0.06, 0.65, 0.69))
    for (let i = 0; i < 4; i++) {
      parts.push(item('aquarium weed', move(kelp(1, i % 2 ? '#76d787' : '#38b196', i), 0, 0, 0, i, 0.13 + (i % 3) * 0.1), side * (0.8 - i * 0.11), 0.3, -0.16, frame))
    }
  }
  const tank = Mesh.MergeMeshes(parts, true)!
  tank.name = 'dock aquarium'
  tank.parent = parent
  tank.isPickable = false
  tank.position.set(-27.1, 0, 26)
  const glass = paint('aquarium glass', '#7eeaff', 0.35)
  glass.alpha = 0.22
  const water = box('aquarium water', 0, 0.57, 0, 1.84, 0.55, 0.64, glass)
  water.parent = tank
  water.isPickable = false

  const swimmers: Mesh[] = []
  const present = new Set<string>()
  function stock(records: FishRecords) {
    const { album } = loadFestival()
    for (const kind of Object.keys(colors) as (keyof typeof colors)[]) {
      if (present.has(kind) || !(records[kind] || (isGiant(kind) && (album & giantBits[kind])))) continue
      present.add(kind)
      const color = colors[kind]
      const plump = kind === 'puffer' || kind === 'balloon'
      const fin = kind === 'shark' || kind === 'whale' ? shade(color, 0.85) : '#ffefbd'
      const fish = item('aquarium fish', move(reefFish(color, fin), 0, 0, 0, Math.PI / 2, plump ? 0.21 : 0.29), 0, 0, 0, frame)
      fish.name = 'aquarium ' + kind
      fish.parent = tank
      fish.isPickable = false
      swimmers.push(fish)
    }
    const scale = swimmers.length <= 2 ? 1.55 : swimmers.length <= 4 ? 1.22 : 0.95
    for (const fish of swimmers) fish.scaling.setAll(scale)
  }
  stock(loadRecords())
  const update = (event: Event) => stock((event as CustomEvent<FishRecords>).detail)
  window.addEventListener(recordsEvent, update)
  scene.onDisposeObservable.addOnce(() => window.removeEventListener(recordsEvent, update))
  return swimmers
}
