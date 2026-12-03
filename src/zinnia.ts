import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { characterMeshes, embeddedCharacter } from './plumberry'
import type { RigSource } from './athlete'
import { color, makeGeometry, vector } from './geometry'

const modules = import.meta.glob<string>('./zinnia.generated.ts', { eager: true, import: 'default' })
const turn = Quaternion.FromEulerAngles(0, Math.PI, 0)
const loadBody = embeddedCharacter(modules['./zinnia.generated.ts'])

export async function loadZinnia(scene: Scene, geometry: ReturnType<typeof makeGeometry>, player?: TransformNode) {
  const body = await loadBody(scene)
  const stage = new TransformNode('Zinnia stage', scene)
  try {
    const node = (name: string) => {
      const found = body.transformNodes.find((candidate) => candidate.name === name)
      if (!found) throw new Error(`Missing Zinnia node: ${name}`)
      return found
    }
    const clip = (name: string) => {
      const found = body.animationGroups.find((candidate) => candidate.name === name)
      if (!found) throw new Error(`Missing Zinnia clip: ${name}`)
      return found
    }
    const idle = clip('idle')
    const walk = clip('walk')
    const back = node('socket_back')
    const hand = node('socket_hand_r')
    const arm = node('arm_r')
    const armParent = arm.parent as TransformNode
    const armRest = arm.rotationQuaternion!.clone()
    const handAxis = hand.position.normalizeToNew()
    const restAxis = handAxis.applyRotationQuaternion(armRest)
    const inverse = Matrix.Identity()
    const reach = Vector3.Zero()
    const turnArm = Quaternion.Identity()

    characterMeshes(body, scene)
    stage.rotationQuaternion = Quaternion.Identity()
    const model = new TransformNode('Zinnia', scene)
    model.parent = stage
    model.rotationQuaternion = turn.clone()
    model.scaling.setAll(2.05)
    body.rootNodes.forEach((root) => { root.parent = model })

    // Preserve the stage axes at bind pose while letting the bag follow the spine.
    const bag = new TransformNode('Zinnia sling', scene)
    bag.position.copyFrom(back.computeWorldMatrix(true).getTranslation())
    bag.setParent(back)
    const { ball, beam, paint } = geometry
    const canvas = paint('sling canvas', '#203d48')
    const pocket = paint('sling pocket', '#426a71')
    const trim = paint('sling trim', '#ffcc7b')
    const handle = paint('sling racket grip', '#cc723e')
    ball('sling bag', 0.10, -0.025, 0.13, 0.43, 0.51, 0.29, canvas).parent = bag
    ball('sling pocket', 0.1, -0.08, 0.25, 0.32, 0.31, 0.12, pocket).parent = bag
    beam('sling zipper', vector(-0.035, 0.015, 0.268), vector(0.22, 0.015, 0.276), 0.022, trim).parent = bag
    const shaft = vector(0.135, 0.15, 0.20)
    const collar = vector(0.42, 0.52, 0.42)
    const tip = vector(0.67, 0.80, 0.56)
    const storedRacket = new TransformNode('stored racket', scene)
    storedRacket.parent = bag
    beam('stored shaft', shaft, collar, 0.041, trim).parent = storedRacket
    beam('stored grip', collar, tip, 0.09, handle).parent = storedRacket
    ball('stored racket butt cap', tip.x, tip.y, tip.z, 0.105, 0.078, 0.098, trim).parent = storedRacket
    storedRacket.setEnabled(Boolean(player))
    stage.parent = player ?? null

    let walking = false
    let courtPose: RigSource | undefined
    if (!player) {
      for (const { target, animation } of idle.targetedAnimations.slice()) {
        if (target === arm) idle.removeTargetedAnimation(animation)
      }
      // The animated shoulder must settle before solving the hand against the racket grip.
      scene.onAfterAnimationsObservable.add(() => {
        if (!courtPose) return
        armParent.computeWorldMatrix(true).invertToRef(inverse)
        Vector3.TransformCoordinatesToRef(courtPose.racketPosition, inverse, reach)
        reach.subtractInPlace(arm.position)
        const length = reach.length()
        if (length < 0.001) return
        Quaternion.FromUnitVectorsToRef(restAxis, reach.scaleInPlace(1 / length), turnArm)
        turnArm.multiplyToRef(armRest, arm.rotationQuaternion!)
        arm.scaling.y = length / hand.position.y
      })
    }
    idle.start(true)
    return {
      setGripColor: (hex = '#cc723e') => {
        handle.diffuseColor.copyFrom(color(hex))
        handle.diffuseColor.scaleToRef(0.18, handle.emissiveColor)
      },
      enable: (on: boolean) => stage.setEnabled(on),
      walk: (distance: number, moving: boolean) => {
        if (moving !== walking) {
          walking = moving
          if (moving) {
            idle.stop()
            walk.start(false)
            walk.pause()
          } else {
            walk.stop()
            idle.start(true)
          }
        }
        if (moving) walk.goToFrame(walk.from + (walk.to - walk.from) * (distance / 0.95 % 1))
      },
      update: (pose: RigSource) => {
        stage.position.copyFrom(pose.pelvis)
        stage.position.y -= 0.945
        stage.rotationQuaternion!.copyFrom(pose.torso)
        courtPose = pose
      },
    }
  } catch (error) {
    body.dispose()
    stage.dispose()
    throw error
  }
}
