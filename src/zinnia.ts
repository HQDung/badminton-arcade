import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { characterMeshes, embeddedCharacter } from './plumberry'
import type { RigSource } from './athlete'
import { color, makeGeometry, vector } from './geometry'
import { readyHipHeight } from './games/badminton/gameplay/stroke'

const modules = import.meta.glob<string>('./zinnia.generated.ts', { eager: true, import: 'default' })
const turn = Quaternion.FromEulerAngles(0, Math.PI, 0)
const loadBody = embeddedCharacter(modules['./zinnia.generated.ts'])

export async function loadZinnia(scene: Scene, geometry: ReturnType<typeof makeGeometry>, player?: TransformNode, onModelLoaded?: () => void) {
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
    const feet = ['leg_l_geo', 'leg_r_geo'].map(name => {
      const mesh = body.meshes.find(candidate => candidate.name === name)
      const positions = mesh?.getVerticesData('position')
      if (!mesh || !positions) throw new Error(`Missing Zinnia foot mesh: ${name}`)
      return { mesh, positions }
    })
    const armParent = arm.parent as TransformNode
    const armRest = arm.rotationQuaternion!.clone()
    const restHand = hand.position.clone()
    const restLen = Math.max(0.001, restHand.length())
    const restAxis = Vector3.Zero()
    const inverse = Matrix.Identity()
    const reach = Vector3.Zero()
    const turnArm = Quaternion.Identity()

    characterMeshes(body, scene)
    stage.rotationQuaternion = Quaternion.Identity()
    const model = new TransformNode('Zinnia', scene)
    model.parent = stage
    model.rotationQuaternion = turn.clone()
    model.scaling.setAll(1.90)
    body.rootNodes.forEach((root) => { root.parent = model })

    // Preserve the stage axes at bind pose while letting the bag follow the spine.
    const bag = new TransformNode('Zinnia sling', scene)
    bag.position.copyFrom(back.computeWorldMatrix(true).getTranslation())
    bag.setParent(back)
    const fallbackBag = new TransformNode('Zinnia sling Babylon', scene)
    fallbackBag.parent = bag
    const { box, blockBeam, paint } = geometry
    const canvas = paint('sling canvas', '#203d48')
    const pocket = paint('sling pocket', '#426a71')
    const trim = paint('sling trim', '#ffcc7b')
    const handle = paint('sling racket grip', '#cc723e')
    box('sling bag', 0.10, -0.025, 0.13, 0.42, 0.49, 0.28, canvas).parent = fallbackBag
    box('sling pocket', 0.1, -0.08, 0.26, 0.31, 0.30, 0.11, pocket).parent = fallbackBag
    blockBeam('sling zipper', vector(-0.035, 0.015, 0.275), vector(0.22, 0.015, 0.283), 0.024, trim).parent = fallbackBag
    const shaft = vector(0.135, 0.15, 0.20)
    const collar = vector(0.42, 0.52, 0.42)
    const tip = vector(0.67, 0.80, 0.56)
    const storedRacket = new TransformNode('stored racket', scene)
    storedRacket.parent = fallbackBag
    blockBeam('stored shaft', shaft, collar, 0.042, trim).parent = storedRacket
    blockBeam('stored grip', collar, tip, 0.09, handle).parent = storedRacket
    box('stored racket butt cap', tip.x, tip.y, tip.z, 0.105, 0.08, 0.098, trim).parent = storedRacket
    storedRacket.setEnabled(Boolean(player))
    stage.parent = player ?? null

    let gripColor: string | undefined
    let recolorSling: ((hex?: string) => void) | undefined
    void import('./slingModel').then(({ loadSlingModel }) => {
      if (!scene.isDisposed) return loadSlingModel(scene, bag, Boolean(player))
    }).then((sling) => {
      if (!sling) return
      recolorSling = sling.setGripColor
      recolorSling(gripColor)
      fallbackBag.setEnabled(false)
      sling.model.setEnabled(true)
      onModelLoaded?.()
    }).catch(error => {
      if (!scene.isDisposed) console.warn('Forma sling unavailable.', error)
    })

    let walking = false
    let courtPose: RigSource | undefined
    if (!player) {
      for (const { target, animation } of idle.targetedAnimations.slice()) {
        if (target === arm) idle.removeTargetedAnimation(animation)
      }
    }
    // Ground the animated soles before solving the hand. Keep the lift from the court pose on a jump.
    scene.onAfterAnimationsObservable.add(() => {
      if (!stage.isEnabled() || (!player && !courtPose)) return
      const floor = courtPose ? Math.min(courtPose.legs[0].foot.y, courtPose.legs[1].foot.y) : 0
      let sole = Infinity
      for (const { mesh, positions } of feet) {
        const m = mesh.computeWorldMatrix(true).m
        for (let i = 0; i < positions.length; i += 3) {
          const y = positions[i] * m[1] + positions[i + 1] * m[5] + positions[i + 2] * m[9] + m[13]
          sole = Math.min(sole, y)
        }
      }
      stage.position.y += floor - sole
      if (!courtPose) return

      armParent.computeWorldMatrix(true).invertToRef(inverse)
      Vector3.TransformCoordinatesToRef(courtPose.racketPosition, inverse, reach)
      reach.subtractInPlace(arm.position)
      const length = reach.length()
      if (length < 0.001) return
      // Rigid Minecraft block arm: never stretch arm.scaling.y; rotate shoulder cleanly and lean torso if needed.
      arm.scaling.set(1, 1, 1)
      restHand.rotateByQuaternionToRef(armRest, restAxis).normalize()
      Quaternion.FromUnitVectorsToRef(restAxis, reach.scale(1 / length), turnArm)
      turnArm.multiplyToRef(armRest, arm.rotationQuaternion!)
      if (length > restLen) {
        const shortfall = Math.min(0.24, (length - restLen) * 1.9)
        const dirX = courtPose.racketPosition.x - stage.position.x
        const dirZ = courtPose.racketPosition.z - stage.position.z
        const horiz = Math.hypot(dirX, dirZ)
        if (horiz > 0.001) {
          stage.position.x += (dirX / horiz) * shortfall
          stage.position.z += (dirZ / horiz) * shortfall
        }
      }
    })
    idle.start(true)
    return {
      setGripColor: (hex?: string) => {
        gripColor = hex
        handle.diffuseColor.copyFrom(color(hex ?? '#cc723e'))
        handle.diffuseColor.scaleToRef(0.18, handle.emissiveColor)
        recolorSling?.(hex)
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
        stage.position.y -= readyHipHeight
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
