// The short scenes between the rounds: in by the wrong door, down into the ball
// pit, and the loaf shared at the end. No words, and a tap skips them.
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import '@babylonjs/core/Meshes/instancedMesh'
import type { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import type { Appearance } from '../../../characterAppearance'
import type { PassageId } from '../rules/show'
import { makeBlocks, type Blocks } from './blocks'
import { makeImpostor, type Impostor } from './impostor'
import { dressProps } from './models'
import { modelParts, type Block, type ModelGroup } from './parts'
import { drawEnd, drawIntro, drawPit } from './passages.hot'
import type { SetView } from './stage'

export const passageMs: Record<PassageId, number> = { intro: 3800, pit: 2400, end: 4000 }

export type Guest = { node: TransformNode; x: number; y: number; z: number; beat: number }
export type Piece = { mesh: InstancedMesh; x: number; y: number; z: number; spin: number }
export type PassageParts = { impostor: Impostor; guests: readonly Guest[]; pieces: readonly Piece[]; door: TransformNode; last: number }

const party = ['#e5533d', '#f2c14e', '#4fae7a', '#4f86c6', '#f28ca6']
// The same scatter every time.
const scatter = (i: number, step: number) => ((i * step) % 1 + 1) % 1

function throwPieces(blocks: Blocks, count: number, round: boolean): Piece[] {
  const { geometry } = blocks
  const sources = party.map((hex) => {
    const paint = geometry.paint(`party ${hex}`, hex, 0.15)
    const mesh = round ? geometry.ball('ball', 0, -50, 0, 0.42, 0.42, 0.42, paint, 6) : geometry.box('confetti', 0, -50, 0, 0.09, 0.14, 0.02, paint)
    mesh.isPickable = false
    return mesh
  })
  return Array.from({ length: count }, (_, i) => {
    const mesh = sources[i % sources.length].createInstance(`piece ${i}`)
    const [x, z] = [scatter(i, 0.6180339887), scatter(i, 0.7548776662)]
    const piece = round
      ? { mesh, x: (x - 0.5) * 6, y: 0.1 + 0.3 * scatter(i, 0.5698402910), z: -1.9 + z * 4.4, spin: i }
      : { mesh, x: (x - 0.5) * 5, y: 2 + 5 * scatter(i, 0.5698402910), z: -1.6 + z * 3, spin: 1 + (i % 5) }
    mesh.position.set(piece.x, piece.y, piece.z)
    return piece
  })
}

export function buildPassage(engine: AbstractEngine, id: PassageId, look: Appearance | undefined): SetView {
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  scene.clearColor = id === 'pit' ? new Color4(0.24, 0.19, 0.31, 1) : id === 'end' ? new Color4(0.96, 0.72, 0.5, 1) : new Color4(0.98, 0.78, 0.55, 1)
  const camera = new FreeCamera('passage', new Vector3(0, 2.3, -7.4), scene)
  camera.setTarget(new Vector3(0, id === 'intro' ? 1.9 : 1.35, 0))
  camera.fov = 0.82
  camera.minZ = 0.1
  camera.maxZ = 40
  const light = new HemisphericLight('passage light', new Vector3(-0.35, 1, -0.8), scene)
  light.groundColor = new Color3(0.55, 0.48, 0.55)
  const blocks = makeBlocks(scene)
  const { studio, classroom, museum } = modelParts
  const ground = (light: string, dark: string): Block[] => Array.from({ length: 100 }, (_, i) => {
    const [x, z] = [i % 10 - 4.5, Math.floor(i / 10) - 4]
    return [(i % 10 + Math.floor(i / 10)) % 2 ? light : dark, x, -0.05, z, 1, 0.1, 1]
  })
  const guest = (group: ModelGroup, shape: readonly Block[], x: number, y: number, z: number, beat: number): Guest => {
    const node = blocks.prop(group, null, shape, group)
    node.position.set(x, y, z)
    return { node, x, y, z, beat }
  }
  // Pyjama legs for those who stand.
  const legs: readonly Block[] = [['#7fa9d8', 0.12, -0.6, 0, 0.18, 0.5, 0.22], ['#7fa9d8', -0.12, -0.6, 0, 0.18, 0.5, 0.22]]
  const standing = (i: number, x: number, z: number) => {
    const name = `guest${i % 3}` as 'guest0'
    const made = guest(name, studio[name], x, 0.86, z, i * 1.3)
    blocks.prop('legs', made.node, legs)
    return made
  }

  const impostor = makeImpostor(scene, blocks, look)
  let guests: Guest[] = []
  let pieces: Piece[] = []
  let door = impostor.root
  if (id === 'intro') {
    blocks.prop('street', null, [...ground('#c9a78c', '#bd9a80'), ['#c25f56', 0, 3, 2.1, 12, 6, 0.2], ['#9b4748', 0, 0.35, 1.98, 12, 0.7, 0.1], ['#f4d9b0', 0, 5.4, 1.98, 12, 0.2, 0.14]])
    door = blocks.prop('studio door', null, studio.studioDoor, 'studioDoor')
    door.position.z = 1.9
    guests = [standing(0, 1.9, 0.7), standing(1, 2.7, 0.7), standing(2, 3.5, 0.7)]
    impostor.wear(0, true)
    impostor.cap.setEnabled(true)
  } else if (id === 'pit') {
    blocks.prop('pit', null, [
      ['#6b4a7d', 0, 1.6, 2.7, 8, 4, 0.2], ['#8a63a0', 0, 0.2, 2.6, 8, 1.2, 0.2], ['#f2c14e', 0, 0.85, 2.5, 8, 0.12, 0.3], ['#4a3358', 0, -0.4, 0, 8, 0.4, 6],
      ['#8a63a0', 0, 0, -2.4, 8, 0.7, 0.2], ['#f2c14e', 0, 0.38, -2.4, 8, 0.1, 0.3],
    ])
    guests = [guest('guest0', studio.guest0, 1.15, 0.42, 0.8, 0), guest('guest1', studio.guest1, -1.25, 0.36, 1.2, 2.1)]
    pieces = throwPieces(blocks, 190, true)
    impostor.wear(0, true)
  } else {
    blocks.prop('party', null, [...ground('#e8b98a', '#dfae7d'), ['#e58a5a', 0, 2.5, 3.2, 12, 6, 0.2],
      ...party.flatMap((hex, i): Block[] => [[hex, 2 - i, 3.9 - 0.22 * (2 - Math.abs(2 - i)), 3, 0.5, 0.36, 0.05, 0.785]])])
    blocks.prop('table', null, studio.table, 'table').position.z = 0.5
    blocks.prop('loaf', null, studio.loaf, 'loaf').position.set(0, 0.8, 0.5)
    const teacher = guest('teacher', classroom.teacher, 1.05, 0, 1.75, 0.5)
    blocks.prop('teacher head', teacher.node, classroom.teacherHead, 'teacherHead').position.y = 1.42
    const guard = guest('guard', museum.guard, -1.05, 0, 1.75, 1.7)
    blocks.prop('guard head', guard.node, museum.guardHead, 'guardHead').position.y = 1.42
    guests = [teacher, guard, standing(0, 1.2, -0.75), standing(1, -1.2, -0.75), standing(2, 0, 2)]
    pieces = throwPieces(blocks, 70, false)
    impostor.wear(1, true)
    impostor.root.position.z = -1.1
    void dressProps(blocks, 'classroom')
    void dressProps(blocks, 'museum')
  }
  void dressProps(blocks, 'studio')
  void dressProps(blocks, 'wardrobe')

  const parts: PassageParts = { impostor, guests, pieces, door, last: 0 }
  const drawPassage = id === 'intro' ? drawIntro : id === 'pit' ? drawPit : drawEnd
  let from = -1
  return {
    scene,
    draw(seconds, reduced) {
      if (from < 0) from = seconds
      drawPassage(parts, seconds - from, reduced)
      parts.last = seconds - from
      scene.render()
    },
    dispose() { scene.dispose() },
  }
}
