import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader'
import type { AssetContainer } from '@babylonjs/core/assetContainer'
import type { Scene } from '@babylonjs/core/scene'
import '@babylonjs/loaders/glTF/glTFFileLoader'
import '@babylonjs/loaders/glTF/2.0/glTFLoader'
import '@babylonjs/loaders/glTF/2.0/Extensions/KHR_mesh_quantization'
import type { ArmJoints, RigSource } from './athlete'
import { gripFromWrist, readyHipHeight } from './stroke'

export type ModelKind = 'casual2'

type Spec = {
  file: string
  root: string
  torso: [string, number][]
  head: string
  arm: { r: [string, string, string]; l: [string, string, string] }
  leg: { r: [string, string, string]; l: [string, string, string] }
  // The foot bone is a free control at the scene root (true) or a child of the calf (false).
  freeFoot: boolean
  jersey: [number, number]
  // Torso back surface in model space (model faces +Z); undefined skips the number.
  back?: number
}

const specs: Record<ModelKind, Spec> = {
  casual2: {
    file: 'casual2.glb.gz', root: 'Body', head: 'Head', freeFoot: true, jersey: [0.94, 1.42], back: -0.055,
    torso: [['Torso', 0.5], ['Chest', 1]],
    arm: { r: ['UpperArm.R', 'LowerArm.R', 'Wrist.R'], l: ['UpperArm.L', 'LowerArm.L', 'Wrist.L'] },
    leg: { r: ['UpperLeg.R', 'LowerLeg.R', 'Foot.R'], l: ['UpperLeg.L', 'LowerLeg.L', 'Foot.L'] },
  },
}

const turn = Quaternion.FromEulerAngles(0, Math.PI, 0)

type Bone = { node: TransformNode; rest: Quaternion; position: Vector3; direction: Vector3; length: number }

const scratch = {
  delta: new Quaternion(),
  world: new Quaternion(),
  parent: new Quaternion(),
  inverse: new Quaternion(),
  matrix: new Matrix(),
  a: Vector3.Zero(),
  b: Vector3.Zero(),
  c: Vector3.Zero(),
  d: Vector3.Zero(),
}

function refresh(node: TransformNode) {
  const chain: TransformNode[] = []
  for (let current: TransformNode | null = node; current; current = current.parent as TransformNode | null) chain.unshift(current)
  for (const item of chain) item.computeWorldMatrix(true)
}

function setWorldRotation(node: TransformNode, rotation: Quaternion) {
  const { parent, inverse } = scratch
  const owner = node.parent as TransformNode | null
  if (owner) {
    refresh(owner)
    owner.getWorldMatrix().decompose(undefined, parent)
    Quaternion.InverseToRef(parent, inverse)
    inverse.multiplyToRef(rotation, node.rotationQuaternion ??= new Quaternion())
  } else {
    node.rotationQuaternion = rotation.clone()
  }
  node.computeWorldMatrix(true)
}

function setWorldPosition(node: TransformNode, position: Vector3) {
  const owner = node.parent as TransformNode | null
  if (!owner) return node.position.copyFrom(position)
  refresh(owner)
  owner.getWorldMatrix().invertToRef(scratch.matrix)
  Vector3.TransformCoordinatesToRef(position, scratch.matrix, node.position)
  node.computeWorldMatrix(true)
}

function worldRotation(node: TransformNode, out: Quaternion) {
  refresh(node)
  node.getWorldMatrix().decompose(undefined, out)
  return out
}

function captureBone(node: TransformNode, toward: TransformNode | undefined, fallback?: Bone): Bone {
  refresh(node)
  const position = node.getAbsolutePosition().clone()
  const rest = worldRotation(node, new Quaternion()).clone()
  if (!toward) return { node, rest, position, direction: fallback!.direction.clone(), length: fallback!.length }
  refresh(toward)
  const offset = toward.getAbsolutePosition().subtract(position)
  const length = offset.length()
  return { node, rest, position, direction: offset.scaleInPlace(1 / length), length }
}

function aim(bone: Bone, direction: Vector3, spin?: Quaternion) {
  Quaternion.FromUnitVectorsToRef(bone.direction, direction, scratch.delta)
  scratch.delta.multiplyToRef(bone.rest, scratch.world)
  if (spin) spin.multiplyToRef(scratch.world, scratch.world)
  setWorldRotation(bone.node, scratch.world)
}

// Two-bone solve: the middle joint sits on the plane spanned by the reach line and the pole hint.
function solveLimb(from: Vector3, to: Vector3, pole: Vector3, upper: number, lower: number, middle: Vector3, end: Vector3) {
  const { a } = scratch
  to.subtractToRef(from, a)
  const dist = Math.min(upper + lower - 1e-3, Math.max(0.05, a.length()))
  a.normalize()
  const along = (upper ** 2 - lower ** 2 + dist ** 2) / (2 * dist)
  const height = Math.sqrt(Math.max(0, upper ** 2 - along ** 2))
  const bend = scratch.b.copyFrom(pole)
  bend.subtractInPlace(scratch.c.copyFrom(a).scaleInPlace(Vector3.Dot(pole, a)))
  if (bend.lengthSquared() < 1e-8) bend.set(0, 0, -1)
  bend.normalize()
  middle.copyFrom(from).addInPlace(scratch.c.copyFrom(a).scaleInPlace(along)).addInPlace(bend.scaleInPlace(height))
  end.copyFrom(from).addInPlace(a.scaleInPlace(dist))
}

function byName(container: AssetContainer, name: string) {
  const node = container.transformNodes.find((item) => item.name === name)
    ?? container.meshes.find((item) => item.name === name)
  if (!node) throw new Error(`missing node ${name}`)
  return node as TransformNode
}

function toStandard(scene: Scene, mesh: AbstractMesh) {
  const source = mesh.material as PBRMaterial | null
  if (!source) return
  const material = new StandardMaterial(`${source.name} standard`, scene)
  material.diffuseColor = source.albedoColor.toGammaSpace()
  if (source.albedoTexture) {
    material.diffuseTexture = source.albedoTexture
    material.diffuseColor = Color3.White()
  }
  material.specularColor = Color3.Black()
  mesh.material = material
  mesh.hasVertexAlpha = false
  mesh.alwaysSelectAsActiveMesh = true
  mesh.receiveShadows = false
}

function jerseyNumber(scene: Scene, bone: TransformNode, rest: Quaternion, holder: TransformNode, band: [number, number], back: number) {
  const texture = new DynamicTexture('jersey number', { width: 128, height: 128 }, scene, true)
  texture.hasAlpha = true
  const context = texture.getContext() as CanvasRenderingContext2D
  context.clearRect(0, 0, 128, 128)
  context.font = '900 108px "Arial Black", Arial, sans-serif'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.lineWidth = 10
  context.strokeStyle = '#8b302b'
  context.strokeText('7', 64, 68)
  context.fillStyle = '#fff4dc'
  context.fillText('7', 64, 68)
  texture.update()
  const material = new StandardMaterial('jersey number', scene)
  material.diffuseTexture = texture
  material.opacityTexture = texture
  material.emissiveColor = Color3.White()
  material.disableLighting = true
  material.specularColor = Color3.Black()
  material.backFaceCulling = false
  const plane = CreatePlane('jersey number', { size: 0.2 }, scene)
  plane.material = material
  plane.parent = bone
  refresh(bone)
  const place = Matrix.Identity()
  bone.getWorldMatrix().invertToRef(place)
  const point = Vector3.TransformCoordinates(new Vector3(0, band[1] - 0.26, back - 0.012), holder.getWorldMatrix())
  Vector3.TransformCoordinatesToRef(point, place, plane.position)
  // The plane faces the camera behind the player (+Z) at rest.
  plane.rotationQuaternion = Quaternion.Inverse(rest).multiply(Quaternion.Identity())
  return plane
}

export type RiggedAthlete = {
  kind: ModelKind
  update: (pose: RigSource) => void
  attachWalker: (player: TransformNode, outfit: (anchor: TransformNode) => void) => void
  faceError: () => number
  enable: (on: boolean) => void
  dispose: () => void
}

// Assets ship gzipped so the download is small on any host; a server that already decodes them is handled too.
async function fetchGlb(file: string, signal: AbortSignal) {
  const response = await fetch(`${import.meta.env.BASE_URL}assets/${file}`, { signal })
  if (!response.ok) throw new Error(`${file}: HTTP ${response.status}`)
  const bytes = new Uint8Array(await response.arrayBuffer())
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

async function load(scene: Scene, file: string, signal: AbortSignal) {
  return LoadAssetContainerAsync(await fetchGlb(file, signal), scene, { pluginExtension: '.glb' })
}

export async function loadRiggedAthlete(scene: Scene, kind: ModelKind, timeout = 20000): Promise<RiggedAthlete> {
  const spec = specs[kind]
  const abort = new AbortController()
  const timer = setTimeout(() => abort.abort(), timeout)
  const [bodyResult, racketResult] = await Promise.allSettled([
    load(scene, `athletes/${spec.file}`, abort.signal),
    load(scene, 'racket.glb.gz', abort.signal),
  ]).finally(() => clearTimeout(timer))
  if (bodyResult.status === 'rejected' || racketResult.status === 'rejected' || scene.isDisposed) {
    if (bodyResult.status === 'fulfilled') bodyResult.value.dispose()
    if (racketResult.status === 'fulfilled') racketResult.value.dispose()
    if (bodyResult.status === 'rejected') throw bodyResult.reason
    if (racketResult.status === 'rejected') throw racketResult.reason
    throw new Error('Scene closed')
  }
  const body = bodyResult.value
  const racketAsset = racketResult.value
  const holder = new TransformNode('rigged athlete', scene)
  try {
    body.animationGroups.forEach((group) => group.dispose())
    body.addAllToScene()
    racketAsset.addAllToScene()
    for (const node of body.rootNodes) node.parent = holder
    holder.rotationQuaternion = turn.clone()
    body.meshes.forEach((mesh) => toStandard(scene, mesh))
    racketAsset.meshes.forEach((mesh) => toStandard(scene, mesh))
    return build(scene, body, racketAsset, spec, kind, holder)
  } catch (error) {
    body.dispose()
    racketAsset.dispose()
    holder.dispose()
    throw error
  }
}

function build(scene: Scene, body: AssetContainer, racketAsset: AssetContainer, spec: Spec, kind: ModelKind, holder: TransformNode): RiggedAthlete {
  holder.computeWorldMatrix(true)
  const root = captureBone(byName(body, spec.root), undefined, { direction: Vector3.Up(), length: 1 } as Bone)
  const torso = spec.torso.map(([name, weight]) => ({ bone: captureBone(byName(body, name), undefined, { direction: Vector3.Up(), length: 1 } as Bone), weight }))
  const head = captureBone(byName(body, spec.head), undefined, { direction: Vector3.Up(), length: 1 } as Bone)

  const makeArm = (names: [string, string, string]) => {
    const [upperNode, lowerNode, handNode] = names.map((name) => byName(body, name))
    const upper = captureBone(upperNode, lowerNode)
    const lower = captureBone(lowerNode, handNode)
    return { upper, lower, hand: captureBone(handNode, undefined, lower) }
  }
  const arms = { r: makeArm(spec.arm.r), l: makeArm(spec.arm.l) }

  const makeLeg = (names: [string, string, string]) => {
    const [thighNode, calfNode, footNode] = names.map((name) => byName(body, name))
    const thigh = captureBone(thighNode, calfNode)
    const calf = captureBone(calfNode, spec.freeFoot ? undefined : footNode, thigh)
    const foot = captureBone(footNode, undefined, thigh)
    // A free foot control sits below the ankle; the calf then ends one thigh length (minus the foot height) down.
    const ankle = spec.freeFoot
      ? new Vector3(calf.position.x, foot.position.y + 0.035, calf.position.z)
      : foot.position.clone()
    const lower = spec.freeFoot ? calf.position.y - ankle.y : calf.length
    return { thigh, calf, foot, ankle, lower, offset: foot.position.subtract(ankle) }
  }
  const legs = [makeLeg(spec.leg.l), makeLeg(spec.leg.r)]
  const hipMiddle = legs[0].thigh.position.add(legs[1].thigh.position).scaleInPlace(0.5)
  const rootToHip = hipMiddle.subtract(root.position)
  const stance = hipMiddle.y

  const racket = new TransformNode('racket', scene)
  racketAsset.rootNodes.forEach((node) => { node.parent = racket })
  racket.parent = arms.r.hand.node
  racket.rotationQuaternion = new Quaternion()

  const faceNode = racketAsset.transformNodes.find((node) => node.name === 'face')
    ?? racketAsset.meshes.find((node) => node.name === 'face')
  const chest = torso[torso.length - 1].bone
  const number = spec.back === undefined ? undefined : jerseyNumber(scene, chest.node, chest.rest, holder, spec.jersey, spec.back)
  let walker: TransformNode | undefined

  function attachWalker(player: TransformNode, outfit: (anchor: TransformNode) => void) {
    const anchor = new TransformNode('club sling anchor', scene)
    refresh(chest.node)
    anchor.setParent(chest.node)
    outfit(anchor)
    racket.setEnabled(false)
    walker = player
    holder.parent = player
  }

  const target = Vector3.Zero()
  const hipWorld = Vector3.Zero()
  const shoulder = Vector3.Zero()
  const elbow = Vector3.Zero()
  const wrist = Vector3.Zero()
  const pole = Vector3.Zero()
  const swing = new Quaternion()
  const partial = new Quaternion()
  const yaw = new Quaternion()
  const identity = Quaternion.Identity()
  const reach = Vector3.Zero()
  const grip = new Vector3(...gripFromWrist)
  const gripToFingers = new Vector3(0.80, 0.58, -0.12).normalize()
  const fingers = byName(body, 'Middle1.R')
  const thumb = byName(body, 'Thumb2.R')
  refresh(fingers)
  refresh(thumb)
  const hand = arms.r.hand
  const fingerAxis = fingers.getAbsolutePosition().subtract(hand.position).normalize()
  const thumbAxis = thumb.getAbsolutePosition().subtract(fingers.getAbsolutePosition())
  thumbAxis.subtractInPlace(fingerAxis.scale(Vector3.Dot(thumbAxis, fingerAxis))).normalize()
  const palmNormal = Vector3.Cross(fingerAxis, thumbAxis).normalize()
  const bindBasis = Quaternion.FromLookDirectionLH(palmNormal, fingerAxis).invert()
  const thumbUp = Vector3.Up()
  thumbUp.subtractInPlace(gripToFingers.scale(Vector3.Dot(thumbUp, gripToFingers))).normalize()
  const gripBasis = Quaternion.FromLookDirectionLH(Vector3.Cross(gripToFingers, thumbUp).normalize(), gripToFingers)
  const gripToHand = gripBasis.multiply(bindBasis).multiply(hand.rest)
  const handToGrip = gripToHand.clone().invert()
  grip.rotateByQuaternionToRef(handToGrip, racket.position)
  racket.rotationQuaternion.copyFrom(handToGrip)

  const fingerRotations = []
  for (const name of ['Index', 'Middle', 'Ring', 'Pinky']) {
    for (const [joint, angle] of [[1, 0.85], [2, 1.25], [3, 0.95]] as const) {
      const finger = byName(body, `${name}${joint}.R`)
      const next = byName(body, `${name}${joint + 1}.R`)
      refresh(next)
      const axis = next.getAbsolutePosition().subtract(finger.getAbsolutePosition()).normalize()
      const hinge = Vector3.Cross(axis, palmNormal).normalize()
      const localHinge = hinge.applyRotationQuaternion(worldRotation(finger, Quaternion.Identity()).invert())
      fingerRotations.push({ finger, rotation: Quaternion.RotationAxis(localHinge, angle) })
    }
  }
  for (const { finger, rotation } of fingerRotations) finger.rotationQuaternion?.multiplyInPlace(rotation)
  const faceWorld = Vector3.Zero()
  let faceError = Infinity

  function placeArm(bone: ReturnType<typeof makeArm>, joints: ArmJoints, handAim?: Vector3) {
    refresh(bone.upper.node)
    shoulder.copyFrom(bone.upper.node.getAbsolutePosition())
    const hand = handAim ?? joints.hand
    pole.copyFrom(joints.elbow).subtractInPlace(joints.shoulder)
    reach.copyFrom(joints.hand).subtractInPlace(joints.shoulder)
    pole.subtractInPlace(reach.scaleInPlace(Vector3.Dot(pole, reach) / Math.max(1e-6, reach.lengthSquared())))
    solveLimb(shoulder, hand, pole, bone.upper.length, bone.lower.length, elbow, target)
    aim(bone.upper, scratch.d.copyFrom(elbow).subtractInPlace(shoulder).normalize())
    aim(bone.lower, scratch.d.copyFrom(target).subtractInPlace(elbow).normalize())
    return target
  }

  function update(pose: RigSource) {
    // Pelvis follows the procedural solve, at the model's own standing height.
    hipWorld.set(pose.pelvis.x, stance + (pose.pelvis.y - readyHipHeight), pose.pelvis.z)
    setWorldPosition(root.node, hipWorld.subtractToRef(rootToHip, scratch.c))
    // Spine twist and lean from the procedural shoulders; the head keeps looking forward.
    for (const { bone, weight } of torso) {
      Quaternion.SlerpToRef(identity, pose.torso, weight, partial)
      partial.multiplyToRef(bone.rest, swing)
      setWorldRotation(bone.node, swing)
    }
    Quaternion.SlerpToRef(identity, pose.torso, 0.35, partial)
    partial.multiplyToRef(head.rest, swing)
    setWorldRotation(head.node, swing)

    if (walker) {
      const end = placeArm(arms.r, pose.racketArm)
      aim(arms.r.hand, scratch.d.copyFrom(end).subtractInPlace(elbow).normalize())
    } else {
      wrist.copyFrom(pose.strikeWrist ?? pose.racketArm.hand)
      // The procedural and skinned shoulders differ slightly. Transfer excess reach through the trunk.
      refresh(arms.r.upper.node)
      shoulder.copyFrom(arms.r.upper.node.getAbsolutePosition())
      const armLength = arms.r.upper.length + arms.r.lower.length
      wrist.subtractToRef(shoulder, reach)
      const excess = Math.min(0.13, reach.length() - armLength * 0.98)
      if (excess > 0) {
        hipWorld.subtractToRef(rootToHip, scratch.c).addInPlace(reach.normalize().scaleInPlace(excess))
        setWorldPosition(root.node, scratch.c)
      }
      placeArm(arms.r, pose.racketArm, wrist)
      pose.racketRotation.multiplyToRef(gripToHand, swing)
      setWorldRotation(arms.r.hand.node, swing)
    }

    const left = placeArm(arms.l, pose.offArm)
    if (walker) aim(arms.l.hand, scratch.d.copyFrom(left).subtractInPlace(elbow).normalize())

    legs.forEach((leg, index) => {
      const joints = pose.legs[index]
      refresh(leg.thigh.node)
      shoulder.copyFrom(leg.thigh.node.getAbsolutePosition())
      scratch.d.copyFrom(joints.foot).addInPlaceFromFloats(0, leg.ankle.y, 0.012)
      pole.set(index === 1 ? 0.12 : -0.12, 0.02, -1)
      solveLimb(shoulder, scratch.d, pole, leg.thigh.length, leg.lower, elbow, target)
      aim(leg.thigh, scratch.c.copyFrom(elbow).subtractInPlace(shoulder).normalize())
      aim(leg.calf, scratch.c.copyFrom(target).subtractInPlace(elbow).normalize())
      Quaternion.FromEulerAnglesToRef(0, joints.yaw, 0, yaw)
      if (spec.freeFoot) {
        if (walker) scratch.c.set(0, leg.offset.y, 0)
        else Vector3.TransformCoordinatesToRef(leg.offset, Matrix.RotationYawPitchRoll(joints.yaw, 0, 0), scratch.c)
        setWorldPosition(leg.foot.node, scratch.c.addInPlace(target))
      }
      yaw.multiplyToRef(leg.foot.rest, swing)
      setWorldRotation(leg.foot.node, swing)
    })

    if (pose.contact && faceNode && pose.contact.age <= 20) {
      refresh(faceNode)
      faceWorld.copyFrom(faceNode.getAbsolutePosition())
      faceError = Math.min(faceError, Vector3.Distance(faceWorld, pose.contact.cork))
    }
  }

  return {
    kind,
    update(pose) {
      // The two-bone solver uses model-stage coordinates. Apply the actor transform after solving.
      if (!walker) return update(pose)
      holder.parent = null
      try {
        update(pose)
      } finally {
        holder.parent = walker
      }
    },
    attachWalker,
    faceError: () => faceError,
    enable: (on) => holder.setEnabled(on),
    dispose: () => { number?.dispose(); body.dispose(); racketAsset.dispose(); holder.dispose() },
  }
}
