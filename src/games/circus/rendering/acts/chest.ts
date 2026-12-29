import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Chest } from '../../gameplay/chest'
import { gapTo } from '../../gameplay/chest'
import type { Show } from '../../gameplay/show'
import { cabinetDeep, cabinetFloor, cabinetHalf } from '../propSizes'
import { arcBand, patch } from './bands'
import { clockPieces, drawChest, half, middle, radii, type ChestScene } from './chest.hot'
import { actRoot, dressed, layShape, type ActView, type Backstage } from './view'

export async function makeChest(back: Backstage): Promise<ActView> {
  const { stage, props, white } = back, who = await dressed(back, 'chest'), root = actRoot(stage), turn = Math.PI * 2
  who.root.parent = root
  layShape(stage, 'cabinet', props.cabinet.frame, root, white)
  // One wide door, so that nothing stands before the face of whoever is inside.
  const door = layShape(stage, 'cabinet door', props.cabinet.door, root, white)
  door.position.set(-cabinetHalf, 0, cabinetDeep + 0.05)
  const shoes = ([-1, 1] as const).map((s) => { const mesh = layShape(stage, 'left shoes', props.shoe.shoe, root, white); mesh.position.set(s * 0.17, cabinetFloor + 0.14, 0.1); mesh.rotation.y = s * 0.25; return mesh })
  const light = (hex: string, { points, triangles }: ReturnType<typeof patch>, living = false) => { const made = stage.light(hex, points, triangles, root, living); made.mesh.position.set(0, middle, cabinetDeep + 0.2); return made }
  const around = (r: number, wide: number) => arcBand(r, 0, turn, wide, 72)
  const plate = new TransformNode('padlock', stage.scene), key = layShape(stage, 'key', props.lock.key, root, white)
  plate.parent = root
  layShape(stage, 'padlock', props.lock.body, plate, white)
  const shackle = layShape(stage, 'shackle', props.lock.shackle, plate, white)
  const s: ChestScene = {
    plate, shackle, key, halo: light('#ffd45c', patch(0.55, 0.4)),
    stage, who, door, shoes, cold: radii.map((r) => light('#8fa8ff', around(r, 0.07))), warm: radii.map((r) => light('#ffd45c', around(r, 0.13))), finger: light('#fff1d0', patch(0.34)), bolt: light('#ff4a3c', patch(0.4, 0.45)),
    // Clockwise from the top, so that it runs out towards the top.
    clock: light('#ff6b4a', arcBand(1.56, Math.PI / 2, Math.PI / 2 - turn, 0.06, clockPieces), true), clockStrength: Float32Array.from({ length: (clockPieces + 1) * 16 }, (_, i) => i % 4 < 3 ? 1 : 0),
    time: 0, open: 0, z: 0, x: 0, hop: 0, flash: 0, rings: 0,
  }
  stage.keepLit([...root.getChildMeshes()])
  const shown: [number, number, number] = [0, 0, cabinetDeep + 0.2]
  return {
    who, root, width: 5, half, middle, lower: 0.5,
    tint: [1.12, 0.74, 0.72],
    hues: ['#ff6b4a', '#ffd45c', '#ff6b4a', '#ff7fa8', '#ff6b4a', '#ffd45c'],
    /** The hand feels its way round to the right place and stays there. */
    points(show) {
      const act = show.act as Chest
      if (act.opened >= 0 || (act.held > 0 && (act.way !== 2 || act.feeling))) return null
      const round = Math.floor(s.time * 10) / 10 % 2.6, angle = act.way === 2 ? act.angle + act.dir * round * 2.4 : act.angle + gapTo(act) * Math.min(1, round / 1.3), r = radii[Math.min(2, act.ring)]
      shown[0] = Math.sin(angle) * r; shown[1] = middle + Math.cos(angle) * r
      return shown
    },
    draw(show, seconds) { drawChest(s, show as Show<Chest>, seconds) },
    dispose() { who.dispose(); root.dispose() },
  }
}
