// The classroom, seen from the glass blackboard: the teacher writes towards us,
// close by, and behind his back the class falls asleep.
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import type { Appearance } from '../../../characterAppearance'
import type { Classroom } from '../rules/classroom'
import { makeBlocks } from './blocks'
import { drawClassroom } from './classroomSet.hot'
import { makeImpostor, type Impostor } from './impostor'
import { dressProps } from './models'
import { chalkBar, modelParts, type Block } from './parts'
import type { SetView } from './stage'

export type Pupil = { hinge: TransformNode; lean: number; lag: number; deep: boolean }
export type ClassroomParts = {
  scene: Scene
  light: HemisphericLight
  impostor: Impostor
  teacher: TransformNode
  teacherHead: TransformNode
  chalkArm: TransformNode
  alarm: TransformNode
  scribble: readonly TransformNode[]
  pupils: readonly Pupil[]
  bubble: Mesh
  snores: readonly TransformNode[]
  hand: TransformNode
  book: TransformNode
  page: TransformNode
  slept: number
  hole: TransformNode
  lean: number
  puff: number
  overAt: number
  last: number
}

// Screen right is -x: the camera looks towards +z. The player sits a little to the
// right of the middle, clear of the teacher.
export const seatX = -0.2
const seats = [[-1.02, 0.75], [1.02, 0.75], [0, 2.1], [-1.05, 2.3], [1.05, 2.3]] as const

const bar = chalkBar
const snore: readonly Block[] = [[bar, 0, 0.07, 0, 0.16, 0.035, 0.03], [bar, 0, 0, 0, 0.17, 0.035, 0.03, -0.75], [bar, 0, -0.07, 0, 0.16, 0.035, 0.03]]

export function buildClassroomSet(engine: AbstractEngine, state: Classroom, look: Appearance | undefined): SetView {
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  scene.clearColor = new Color4(0.95, 0.86, 0.68, 1)
  const camera = new FreeCamera('blackboard', new Vector3(0, 2.75, -5.1), scene)
  camera.setTarget(new Vector3(0, 1.22, 0.4))
  camera.fov = 0.8
  camera.minZ = 0.1
  camera.maxZ = 30
  const light = new HemisphericLight('classroom light', new Vector3(-0.35, 1, -0.75), scene)
  light.groundColor = new Color3(0.55, 0.48, 0.5)
  light.intensity = 0.95
  const blocks = makeBlocks(scene)
  const { prop, geometry } = blocks
  const { classroom, wardrobe } = modelParts

  const floor: Block[] = []
  for (let x = -4; x <= 4; x++) for (let z = -3; z <= 5; z++) {
    floor.push([(x + z) % 2 ? '#d9b98b' : '#cfac7b', x, -0.05, z, 1, 0.1, 1])
  }
  prop('classroom', null, [
    ...floor,
    ['#a9cdb9', 0, 2.2, 5.2, 9, 4.6, 0.1], ['#7fae98', 0, 0.55, 5.12, 9, 1.1, 0.08], ['#f4ead2', 0, 1.13, 5.1, 9, 0.07, 0.1],
    // Drawings on the back wall, and two windows.
    ['#fff6df', 0.95, 1.85, 5.1, 0.6, 0.75, 0.04], ['#ef8354', 0.95, 1.95, 5.06, 0.3, 0.3, 0.03], ['#5a9e6f', 0.95, 1.62, 5.06, 0.44, 0.12, 0.03],
    ['#fff6df', -0.95, 1.9, 5.1, 0.7, 0.6, 0.04], ['#4f86c6', -0.95, 1.8, 5.06, 0.5, 0.22, 0.03], ['#f2c14e', -0.75, 2.05, 5.06, 0.16, 0.16, 0.03],
    ['#fffaf0', 3, 2.4, 5.1, 1.7, 1.7, 0.06], ['#a8dcf0', 3, 2.4, 5.05, 1.5, 1.5, 0.04],
    ['#fffaf0', -3, 2.4, 5.1, 1.7, 1.7, 0.06], ['#a8dcf0', -3, 2.4, 5.05, 1.5, 1.5, 0.04],
  ])
  // The hand goes round once in a round.
  prop('clock', null, classroom.clock, 'clock').position.set(0, 2.95, 5.08)
  const hand = prop('clock hand', null, [['#d0432f', 0, 0.16, 0, 0.055, 0.34, 0.02], ['#251d28', 0, 0, 0, 0.1, 0.1, 0.03]])
  hand.position.set(0, 2.95, 4.95)

  prop('desk', null, classroom.desk, 'desk').position.x = seatX
  const impostor = makeImpostor(scene, blocks, look)
  impostor.root.position.set(seatX, -0.5, 0)
  const hole = prop('trapdoor', null, [['#1d1620', seatX, 0.011, -0.05, 0.95, 0.02, 0.8]])
  hole.setEnabled(false)

  const pupils = seats.map(([x, z], i): Pupil => {
    prop(`seat ${i}`, null, classroom.desk, 'desk').position.set(x, 0, z)
    const name = `pupil${i}` as 'pupil0'
    const hinge = prop(name, null, classroom[name], name)
    hinge.position.set(x, 0.78, z)
    // One of them sleeps through everything, and is never caught.
    return { hinge, lean: 0, lag: 0.1 + 0.17 * ((i * 3) % 5), deep: i === 4 }
  })
  // What he wakes up with.
  const book = prop('book', null, wardrobe.book, 'book')
  book.position.set(seatX, 0.92, -0.52)
  const page = prop('page', impostor.athlete.shoulders, wardrobe.page, 'page')
  page.position.set(0.15, 0.72, -0.26)

  const teacher = prop('teacher', null, classroom.teacher, 'teacher')
  teacher.position.set(0.5, 0, -1.75)
  const teacherHead = prop('teacher head', teacher, classroom.teacherHead, 'teacherHead')
  teacherHead.position.y = 1.42
  const chalkArm = prop('chalk arm', teacher, classroom.chalkArm, 'chalkArm')
  chalkArm.position.set(0.3, 1.28, -0.12)
  const alarm = prop('alarm', null, [['#e5352b', 0, 0.12, 0, 0.1, 0.27, 0.06], ['#e5352b', 0, -0.1, 0, 0.1, 0.09, 0.06]])
  alarm.position.set(0.44, 2.1, -1.75)
  // Sums on the glass, one stroke after another.
  const strokes: readonly Block[] = [
    [bar, 0.62, 0, 0, 0.03, 0.15, 0.01], [bar, 0.5, 0, 0, 0.1, 0.022, 0.01], [bar, 0.5, 0, 0, 0.022, 0.1, 0.01],
    [bar, 0.38, 0, 0, 0.03, 0.15, 0.01], [bar, 0.26, 0.025, 0, 0.1, 0.02, 0.01], [bar, 0.26, -0.025, 0, 0.1, 0.02, 0.01],
    [bar, 0.12, 0.06, 0, 0.1, 0.022, 0.01], [bar, 0.09, 0, 0, 0.022, 0.12, 0.01], [bar, 0.12, -0.06, 0, 0.1, 0.022, 0.01], [bar, 0.12, 0, 0, 0.09, 0.022, 0.01],
  ]
  const scribble = strokes.map((stroke, i) => {
    const node = prop(`chalk ${i}`, null, [stroke])
    node.position.set(-0.12, 2.32, -2.25)
    return node
  })

  const bubble = geometry.ball('sleep bubble', 0, 0, 0, 1, 1, 1, geometry.paint('bubble', '#9fe3f5', 0.35), 14)
  const skin = bubble.material as ReturnType<typeof geometry.paint>
  skin.alpha = 0.55
  skin.specularColor = new Color3(0.9, 0.9, 0.9)
  const snores = [0, 1, 2].map((i) => prop(`snore ${i}`, null, snore))

  const parts: ClassroomParts = {
    scene, light, impostor, teacher, teacherHead, chalkArm, alarm, scribble, pupils, bubble, snores, hand, hole, book, page, slept: 0,
    lean: 0, puff: 0, overAt: -1, last: 0,
  }
  void dressProps(blocks, 'classroom')
  void dressProps(blocks, 'wardrobe')
  return {
    scene,
    draw(seconds, reduced) {
      impostor.wear(state.disguise.layers)
      drawClassroom(parts, state, seconds, reduced)
      scene.render()
    },
    dispose() { scene.dispose() },
  }
}
