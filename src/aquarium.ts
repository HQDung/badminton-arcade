import { loadFestival, loadRecords } from './fishingSave'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { makeGeometry } from './geometry'
import { recordsEvent, type FishRecords } from './fishing'
import { giantBits, isGiant } from './fishing.hot'

const colors = {
  minnow: '#9feade', puffer: '#ff7543', gold: '#ffd445', grouper: '#aa7051',
  balloon: '#fcb57e', tuna: '#6387d7', shark: '#c479f5', whale: '#4697b8',
}

export function buildAquarium(parent: TransformNode, { box, paint }: ReturnType<typeof makeGeometry>,
  tint: (mesh: Mesh, hex: string) => Mesh) {
  const scene = parent.getScene()
  const frame = paint('aquarium frame', '#ffffff', 0.25)
  function part(color: string, x: number, y: number, z: number, w: number, h: number, d: number) {
    return tint(box('aquarium block', x, y, z, w, h, d, frame), color)
  }
  const parts = [
    part('#163e50', 0, 0.16, 0, 1.98, 0.2, 0.72),
    part('#1a677c', 0, 0.56, -0.31, 1.9, 0.68, 0.06),
    part('#448992', 0, 0.27, 0, 1.89, 0.06, 0.66),
    part('#17435b', 0, 0.91, 0.32, 1.98, 0.07, 0.08),
    part('#17435b', 0, 0.91, -0.32, 1.98, 0.07, 0.08),
    part('#a1fff2', 0, 0.85, 0.32, 1.9, 0.03, 0.03),
  ]
  for (const side of [-1, 1]) {
    parts.push(part('#17435b', side * 0.94, 0.57, 0, 0.06, 0.65, 0.69))
    for (let i = 0; i < 4; i++) {
      const h = 0.09 + (i % 3) * 0.08
      parts.push(part(i % 2 ? '#76d787' : '#38b196', side * (0.82 - i * 0.07), 0.3 + h / 2, -0.18, 0.05, h, 0.06))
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
      const h = kind === 'puffer' || kind === 'balloon' ? 0.14 : 0.09
      const fish = Mesh.MergeMeshes([
        part(color, 0, 0, 0, 0.19, h, 0.075),
        part(color, -0.115, 0, 0, 0.05, 0.06, 0.04),
        part(color, -0.15, 0, 0, 0.035, 0.12, 0.04),
        part(kind === 'shark' ? color : '#ffefbd', -0.01, h / 2, 0, 0.06, 0.055, 0.04),
        part('#102038', 0.055, 0.014, 0, 0.028, 0.028, 0.08),
      ], true)!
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
