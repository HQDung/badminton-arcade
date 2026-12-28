import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { vector } from './geometry'
import type { makeGeometry } from './geometry'
import { characterMeshes, embeddedCharacter } from './plumberry'
import type { RallyResult } from './games/badminton/gameplay/rally'
import { anchors } from './assets/court/umpire-chair.json'

const modules = import.meta.glob<string>('./orson.generated.ts', { eager: true, import: 'default' })
const loadBody = embeddedCharacter(modules['./orson.generated.ts'])

export async function loadOrson(scene: Scene, geometry: ReturnType<typeof makeGeometry>, parent: TransformNode) {
  const body = await loadBody(scene)
  const arm = body.transformNodes.find(({ name }) => name === 'arm_l')
  const hand = body.transformNodes.find(({ name }) => name === 'socket_hand_l')
  const sit = body.animationGroups.find(({ name }) => name === 'sit')
  if (!arm?.rotationQuaternion || !hand || !sit) {
    body.dispose()
    throw new Error('Missing Orson arm, hand socket or sit clip')
  }

  characterMeshes(body, scene)
  const stage = new TransformNode('Orson', scene)
  stage.parent = parent
  stage.rotation.y = -Math.PI * 0.40
  stage.scaling.setAll(1.46)
  const [rigX, rigY, rigZ] = anchors.orsonRig
  stage.position.set(rigX, rigY, rigZ)
  body.rootNodes.forEach((root) => { root.parent = stage })
  sit.start(false)
  sit.goToFrame(sit.from + (sit.to - sit.from) * 0.49)
  // Stop the sampled clip so it no longer writes to the arm we use for calls.
  sit.stop()
  const signalColor = geometry.paint('Orson call card', '#ffdf83', 0.66)
  const signal = geometry.box('Orson raised call card', 0.002, 0.034, 0, 0.162, 0.119, 0.022, signalColor)
  signal.parent = hand
  signal.rotation.y = -Math.PI / 5
  signal.setEnabled(false)
  const rest = arm.rotationQuaternion.clone()
  const restAxis = Vector3.Up().applyRotationQuaternion(rest)
  const armParent = arm.parent as TransformNode
  const inverse = Matrix.Identity()
  const direction = Vector3.Zero()
  const turnArm = Quaternion.Identity()
  const raised = Quaternion.Identity()

  return (scorer: RallyResult['scorer'] | undefined, amount: number) => {
    signal.setEnabled(Boolean(scorer) && amount > 0.2)
    if (!scorer || amount === 0) {
      arm.rotationQuaternion!.copyFrom(rest)
      return
    }
    armParent.computeWorldMatrix(true).invertToRef(inverse)
    const toward = vector(-0.34, 0.98, scorer === 'player' ? 0.62 : -0.62)
    Vector3.TransformNormalToRef(toward, inverse, direction)
    Quaternion.FromUnitVectorsToRef(restAxis, direction.normalize(), turnArm)
    turnArm.multiplyToRef(rest, raised)
    Quaternion.SlerpToRef(rest, raised, amount, arm.rotationQuaternion!)
  }
}
