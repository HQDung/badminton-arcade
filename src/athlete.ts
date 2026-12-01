import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { CreateLineSystem } from '@babylonjs/core/Meshes/Builders/linesBuilder'
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { color, vector } from './geometry'
import type { makeGeometry } from './geometry'
import type { Shot } from './game'
import type { Smash } from './highlight'

export type ContactPose = { kind: Smash; cork: Vector3; normal: Vector3; age: number }
export type ArmJoints = { shoulder: Vector3; elbow: Vector3; hand: Vector3 }
export type LegJoints = { hip: Vector3; knee: Vector3; ankle: Vector3; foot: Vector3; yaw: number }
// World-space pose solved by the procedural athlete; a skinned model follows it each frame.
export type RigSource = {
  pelvis: Vector3
  torso: Quaternion
  racketPosition: Vector3
  racketRotation: Quaternion
  racketArm: ArmJoints
  offArm: ArmJoints
  legs: LegJoints[]
  contact?: ContactPose
}
const makeArm = (): ArmJoints => ({ shoulder: Vector3.Zero(), elbow: Vector3.Zero(), hand: Vector3.Zero() })

export const stepAt = -465
export const landAfter = 255
const baseZ = 4.84

const ease = (value: number) => {
  const t = Math.min(1, Math.max(0, value))
  return t * t * (3 - 2 * t)
}
const part = (value: number, from: number, to: number) => ease((value - from) / (to - from))

export function makeAthlete(scene: Scene, { ball, beam, box, paint }: ReturnType<typeof makeGeometry>, root?: TransformNode) {
  const meshesBefore = scene.meshes.length
  const uniform = paint('matte orange jersey', '#d95132')
  const trim = paint('jersey piping', '#ffca80')
  const panel = paint('jersey side panels', '#8b302b')
  const shorts = paint('woven dark shorts', '#182538')
  const skin = paint('skin', '#b77957')
  const hair = paint('hair', '#1b1822')
  const shoe = paint('shoe uppers', '#f2eadb')
  const sole = paint('gum rubber outsoles', '#ad7554')
  const frame = paint('carbon racket', '#28424b')
  frame.specularColor = color('#8ea9a7')
  frame.specularPower = 52
  const grip = paint('racket grip', '#475050')
  const shadowMaterial = paint('player shadow', '#112d2e')
  shadowMaterial.disableLighting = true
  shadowMaterial.emissiveColor = shadowMaterial.diffuseColor
  shadowMaterial.alpha = 0.44

  const shadow = ball('body shadow', 0, 0.012, baseZ, 1.13, 0.017, 0.81, shadowMaterial)
  const pelvis = new TransformNode('pelvis', scene)
  ball('waist', 0, 0.03, 0, 0.44, 0.24, 0.3, shorts).parent = pelvis

  const shoulders = new TransformNode('shoulder rotation', scene)
  shoulders.parent = pelvis
  shoulders.position.y = 0.06
  ball('waist of jersey', 0, 0.14, 0, 0.43, 0.36, 0.29, uniform).parent = shoulders
  ball('jersey chest', 0, 0.34, 0, 0.55, 0.39, 0.32, uniform).parent = shoulders
  ball('collar', 0, 0.5, -0.01, 0.23, 0.075, 0.21, panel).parent = shoulders
  box('jersey back stripe', 0, 0.358, 0.158, 0.23, 0.025, 0.014, trim).parent = shoulders
  box('jersey back stripe', 0, 0.321, 0.157, 0.15, 0.013, 0.016, trim).parent = shoulders
  for (const side of [-1, 1]) {
    ball('jersey side panel', side * 0.167, 0.18, 0.038, 0.1, 0.27, 0.25, panel).parent = shoulders
  }
  ball('neck', 0, 0.557, -0.016, 0.14, 0.14, 0.15, skin).parent = shoulders
  ball('head', 0, 0.697, -0.034, 0.239, 0.3, 0.243, skin).parent = shoulders
  ball('hair', 0, 0.751, 0.003, 0.251, 0.225, 0.24, hair).parent = shoulders
  ball('hair at nape', 0, 0.683, 0.069, 0.19, 0.13, 0.094, hair).parent = shoulders

  const offArm = new TransformNode('balance arm', scene)
  offArm.parent = shoulders
  offArm.position.set(-0.22, 0.407, 0)
  beam('off sleeve', vector(0, 0, 0), vector(-0.11, -0.18, -0.02), 0.165, uniform).parent = offArm
  beam('off elbow', vector(-0.105, -0.16, -0.018), vector(-0.15, -0.253, -0.065), 0.105, skin).parent = offArm
  beam('off forearm', vector(-0.15, -0.253, -0.065), vector(-0.21, -0.237, -0.27), 0.092, skin).parent = offArm

  const arm = new TransformNode('racket arm', scene)
  arm.parent = shoulders
  arm.position.set(0.22, 0.41, 0)
  beam('racket sleeve', vector(0, 0, 0), vector(0.16, -0.057, 0), 0.169, uniform).parent = arm
  beam('upper arm', vector(0.14, -0.052, 0), vector(0.259, -0.082, -0.065), 0.11, skin).parent = arm
  const elbow = new TransformNode('racket elbow', scene)
  elbow.parent = arm
  elbow.position.set(0.259, -0.082, -0.065)
  beam('forearm', vector(0, 0, 0), vector(0.11, 0.18, -0.095), 0.09, skin).parent = elbow
  ball('racket hand', 0.11, 0.19, -0.098, 0.09, 0.113, 0.092, skin).parent = elbow

  const wrist = new TransformNode('racket wrist', scene)
  wrist.parent = elbow
  wrist.position.set(0.11, 0.19, -0.098)
  const racket = new TransformNode('racket', scene)
  racket.parent = wrist
  racket.rotation.set(-0.39, 0, -0.29)
  let stringsHeight = 0.375
  beam('grip', vector(0, -0.07, 0), vector(0, 0.106, 0), 0.038, grip).parent = racket
  beam('racket shaft', vector(0, 0.099, 0), vector(0, 0.179, 0), 0.019, frame).parent = racket
  const hoop = CreateTorus('oval racket frame', { diameter: 0.36, thickness: 0.023, tessellation: 24 }, scene)
  hoop.position.y = stringsHeight
  hoop.rotation.x = Math.PI / 2
  hoop.scaling.z = 1.16
  hoop.material = frame
  hoop.parent = racket
  const strings: Vector3[][] = []
  for (let i = -3; i <= 3; i++) {
    const u = i * 0.043
    const extent = Math.sqrt(1 - (u / 0.174) ** 2)
    strings.push([vector(u, -0.197 * extent, 0), vector(u, 0.197 * extent, 0)])
    strings.push([vector(-0.174 * extent, u * 1.15, 0), vector(0.174 * extent, u * 1.15, 0)])
  }
  const stringBed = CreateLineSystem('racket strings', { lines: strings }, scene)
  stringBed.color = color('#c7dadd')
  stringBed.position.copyFrom(hoop.position)
  stringBed.parent = racket
  const regularRacketRotation = Quaternion.FromEulerVector(racket.rotation)
  racket.rotationQuaternion = regularRacketRotation.clone()
  const contactArm = new TransformNode('contact arm', scene)
  const contactSleeve = beam('contact sleeve', Vector3.Zero(), Vector3.Up(), 0.169, uniform)
  const contactUpper = beam('contact upper arm', Vector3.Zero(), Vector3.Up(), 0.107, skin)
  const contactLower = beam('contact forearm', Vector3.Zero(), Vector3.Up(), 0.09, skin)
  const contactWrist = new TransformNode('contact wrist', scene)
  const contactHand = ball('contact hand', 0, 0, 0, 0.093, 0.115, 0.095, skin)
  const wristTape = ball('grip wrist tape', 0, -0.052, 0, 0.086, 0.039, 0.087, trim)
  for (const node of [contactSleeve, contactUpper, contactLower, contactWrist]) node.parent = contactArm
  contactHand.parent = wristTape.parent = contactWrist
  contactArm.setEnabled(false)

  const legs = [-1, 1].map((side) => {
    const thigh = beam('shorts leg', Vector3.Zero(), Vector3.Up(), 0.194, shorts)
    const calf = beam('calf', Vector3.Zero(), Vector3.Up(), 0.114, skin)
    const foot = new TransformNode('shoe pivot', scene)
    ball('shoe sole', 0, 0.031, -0.062, 0.176, 0.062, 0.327, sole).parent = foot
    ball('shoe upper', 0, 0.074, -0.067, 0.168, 0.107, 0.294, shoe).parent = foot
    ball('sock', 0, 0.118, 0.019, 0.115, 0.15, 0.128, shoe).parent = foot
    box('shoe heel', 0, 0.069, 0.058, 0.112, 0.031, 0.039, trim).parent = foot
    box('shoe accent', 0, 0.099, -0.129, 0.151, 0.02, 0.032, panel).parent = foot
    const contactShadow = ball('foot contact shadow', 0, 0.012, 0, 0.23, 0.015, 0.38, shadowMaterial)
    const joints: LegJoints = { hip: Vector3.Zero(), knee: Vector3.Zero(), ankle: Vector3.Zero(), foot: Vector3.Zero(), yaw: 0 }
    return { side, thigh, calf, foot, contactShadow, joints }
  })
  if (root) {
    pelvis.parent = shadow.parent = root
    for (const { thigh, calf, foot, contactShadow } of legs) {
      thigh.parent = calf.parent = foot.parent = contactShadow.parent = root
    }
  }

  const hip = Vector3.Zero()
  const knee = Vector3.Zero()
  const ankle = Vector3.Zero()
  const direction = Vector3.Zero()
  const up = Vector3.Up()

  function aim(mesh: typeof legs[number]['thigh'], from: Vector3, to: Vector3) {
    to.subtractToRef(from, direction)
    mesh.scaling.y = direction.length()
    Quaternion.FromUnitVectorsToRef(up, direction.normalize(), mesh.rotationQuaternion!)
    from.addToRef(to, mesh.position).scaleInPlace(0.5)
  }

  const shoulder = Vector3.Zero()
  const regularElbow = Vector3.Zero()
  const regularHand = Vector3.Zero()
  const solvedElbow = Vector3.Zero()
  const solvedHand = Vector3.Zero()
  const gripAxis = Vector3.Zero()
  const faceNormal = Vector3.Zero()
  const reach = Vector3.Zero()
  const bend = Vector3.Zero()
  const sleeveEnd = Vector3.Zero()
  const regularWristRotation = Quaternion.Identity()
  const worldRacketRotation = Quaternion.Identity()
  const contactRotation = Quaternion.Identity()
  const identityRotation = Quaternion.Identity()
  let usingContactArm = false

  function poseRacket(contact: ContactPose | undefined, side: number) {
    if (Boolean(contact) !== usingContactArm) {
      usingContactArm = Boolean(contact)
      arm.setEnabled(!usingContactArm)
      contactArm.setEnabled(usingContactArm)
      racket.parent = usingContactArm ? contactWrist : wrist
      racket.rotationQuaternion!.copyFrom(usingContactArm ? identityRotation : regularRacketRotation)
    }
    if (!contact) return

    const followThrough = part(contact.age, 0, 100)
    const recovery = part(contact.age, 85, 245)
    const cross = contact.kind === 'cross'
    gripAxis.set(0.49 - side * followThrough * (cross ? 0.75 : 0.46), 0.87 - followThrough * 0.76,
      -0.19 - followThrough * 0.63).normalize()
    faceNormal.copyFrom(contact.normal)
    faceNormal.z -= followThrough * 0.12
    faceNormal.normalize()
    gripAxis.subtractInPlace(faceNormal.scaleToRef(Vector3.Dot(gripAxis, faceNormal), reach)).normalize()
    Quaternion.FromLookDirectionLHToRef(faceNormal, gripAxis, contactRotation)
    solvedHand.copyFrom(contact.cork).addInPlaceFromFloats(-side * followThrough * 0.18, -followThrough * 0.29, -followThrough * 0.32)
    solvedHand.subtractInPlace(gripAxis.scaleToRef(stringsHeight, reach))

    arm.computeWorldMatrix(true).getTranslationToRef(shoulder)
    elbow.computeWorldMatrix(true).getTranslationToRef(regularElbow)
    wrist.computeWorldMatrix(true).decompose(undefined, regularWristRotation, regularHand)
    regularWristRotation.multiplyToRef(regularRacketRotation, worldRacketRotation)
    Quaternion.SlerpToRef(contactRotation, worldRacketRotation, recovery,
      contactWrist.rotationQuaternion ??= Quaternion.Identity())

    solvedHand.subtractToRef(shoulder, reach)
    const upperArm = 0.285
    const forearm = 0.252
    const distance = Math.max(0.05, Math.min(0.53, reach.length()))
    reach.normalize()
    solvedHand.copyFrom(shoulder).addInPlace(reach.scaleToRef(distance, solvedElbow))
    bend.set(0.88, -0.36, 0.26)
    bend.subtractInPlace(reach.scaleToRef(Vector3.Dot(bend, reach), solvedElbow)).normalize()
    // Elbow outside the torso, with a small amount of flex left at full reach.
    const alongArm = (upperArm ** 2 - forearm ** 2 + distance ** 2) / (2 * distance)
    const height = Math.sqrt(upperArm ** 2 - alongArm ** 2)
    solvedElbow.copyFrom(shoulder).addInPlace(reach.scaleInPlace(alongArm)).addInPlace(bend.scaleInPlace(height))
    Vector3.LerpToRef(solvedElbow, regularElbow, recovery, solvedElbow)
    Vector3.LerpToRef(solvedHand, regularHand, recovery, contactWrist.position)
    Vector3.LerpToRef(shoulder, solvedElbow, 0.55, sleeveEnd)
    aim(contactSleeve, shoulder, sleeveEnd)
    aim(contactUpper, sleeveEnd, solvedElbow)
    aim(contactLower, solvedElbow, contactWrist.position)
  }

  const source: RigSource = {
    pelvis: Vector3.Zero(), torso: Quaternion.Identity(), racketPosition: Vector3.Zero(), racketRotation: Quaternion.Identity(),
    racketArm: makeArm(), offArm: makeArm(), legs: legs.map(({ joints }) => joints),
  }
  const offElbowLocal = vector(-0.15, -0.253, -0.065)
  const offHandLocal = vector(-0.21, -0.237, -0.27)
  let rigUpdate: ((pose: RigSource) => void) | undefined

  function collect(contact?: ContactPose) {
    pelvis.computeWorldMatrix(true).getTranslationToRef(source.pelvis)
    shoulders.computeWorldMatrix(true).decompose(undefined, source.torso)
    racket.computeWorldMatrix(true).decompose(undefined, source.racketRotation, source.racketPosition)
    const { racketArm, offArm: offJoints } = source
    if (usingContactArm) {
      racketArm.shoulder.copyFrom(shoulder)
      racketArm.elbow.copyFrom(solvedElbow)
      racketArm.hand.copyFrom(contactWrist.position)
    } else {
      arm.computeWorldMatrix(true).getTranslationToRef(racketArm.shoulder)
      elbow.computeWorldMatrix(true).getTranslationToRef(racketArm.elbow)
      wrist.computeWorldMatrix(true).getTranslationToRef(racketArm.hand)
    }
    const offMatrix = offArm.computeWorldMatrix(true)
    offMatrix.getTranslationToRef(offJoints.shoulder)
    Vector3.TransformCoordinatesToRef(offElbowLocal, offMatrix, offJoints.elbow)
    Vector3.TransformCoordinatesToRef(offHandLocal, offMatrix, offJoints.hand)
    source.contact = contact
    return source
  }

  function pose(beforeContact: number, shot?: Shot, sinceShot = 0, contact?: ContactPose, prepare?: Smash, presented = false) {
    const tapped = shot?.side !== undefined
    const finish = tapped ? part(sinceShot, 8, 135) * (1 - part(sinceShot, 155, 530)) : 0
    const recovery = shot ? part(sinceShot, 160, 620) : 0
    const load = part(beforeContact, -580, -90) * (1 - recovery) * (1 - finish)
    const footRecovery = presented ? part(sinceShot, 320, 620) : recovery
    const lead = part(beforeContact, -660, stepAt) * (1 - footRecovery)
    const trail = part(beforeContact, -450, -240) * (1 - footRecovery)
    const highlightWeight = contact ? 1 - part(contact.age, 85, 245) : 0
    const lift = contact
      ? contact.kind === 'jump' ? 0.135 * (1 - part(contact.age, 26, 164)) : 0
      : shot?.timing === 'hit' && !presented
        ? 0.105 * part(sinceShot, 0, 92) * (1 - part(sinceShot, 92, landAfter))
        : prepare === 'jump' && !shot
          ? 0.135 * part(beforeContact, -150, -45) * (1 - part(beforeContact, 45, 170))
          : 0
    const landing = contact?.kind === 'jump'
      ? 0.063 * part(contact.age, 127, 164) * (1 - part(contact.age, 164, 245))
      : shot?.timing === 'hit' && !presented
        ? 0.067 * part(sinceShot, 196, landAfter) * (1 - part(sinceShot, landAfter, 450))
        : 0
    const reachX = contact ? (contact.cork.x - 0.72) * highlightWeight : 0
    const reachZ = contact ? (contact.cork.z - 4.61) * highlightWeight : 0

    pelvis.position.set(-0.11 + 0.12 * lead - 0.11 * finish + reachX,
      0.945 - 0.035 * load + lift - landing, baseZ + 0.14 - 0.16 * lead + reachZ)
    const direction = shot?.side === 'right' ? -1 : 1
    shoulders.rotation.set(-0.09 + finish * 0.34, -0.27 * load + finish * 0.65 * direction, -0.065 * load - finish * 0.17)
    offArm.rotation.set(0.15 * load - 0.42 * finish, 0, -0.42 * load + 0.24 * finish)
    arm.rotation.set(0.21 * load - 1.24 * finish, -0.29 * load + direction * 0.61 * finish, 0.35 * load + 0.64 * finish)
    elbow.rotation.x = 0.23 * load - 0.37 * finish
    wrist.rotation.z = -0.23 * load + finish * 0.55
    poseRacket(contact, direction)
    shadow.position.x = pelvis.position.x + 0.07
    shadow.position.z = pelvis.position.z + 0.05
    shadow.scaling.set(1 + lift, 1, 1 + lift)
    shadowMaterial.alpha = 0.46 - lift * 0.9

    for (const { side, thigh, calf, foot, contactShadow, joints } of legs) {
      const isLead = side === 1
      const step = isLead ? lead : trail
      const footLift = (0.075 * Math.sin(Math.PI * step) + lift * (isLead ? 0.75 : 1))
      foot.position.set(side * 0.277 - 0.12 + step * (isLead ? 0.19 : 0.095), footLift,
        baseZ + (isLead ? -0.07 : 0.31) - step * (isLead ? 0.24 : 0.18))
      foot.rotation.y = side * -0.18
      contactShadow.position.x = foot.position.x
      contactShadow.position.z = foot.position.z - 0.055
      contactShadow.scaling.setAll(1 - footLift * 1.4)
      hip.copyFrom(pelvis.position).addInPlaceFromFloats(side * 0.135, 0.016, 0)
      ankle.copyFrom(foot.position).addInPlaceFromFloats(0, 0.135, 0.012)
      hip.addToRef(ankle, knee).scaleInPlace(0.5).addInPlaceFromFloats(side * 0.025, -0.015, -0.14 - landing)
      aim(thigh, hip, knee)
      aim(calf, knee, ankle)
      joints.hip.copyFrom(hip)
      joints.knee.copyFrom(knee)
      joints.ankle.copyFrom(ankle)
      joints.foot.copyFrom(foot.position)
      joints.yaw = foot.rotation.y
    }
    rigUpdate?.(collect(contact))
  }

  function walk(distance: number, moving: boolean) {
    const stride = distance * 5.6
    const bounce = moving ? 0.055 * Math.abs(Math.sin(stride)) : 0
    pelvis.position.set(0, 0.925 + bounce, baseZ)
    shadow.position.set(0, 0.012, baseZ)
    const swing = moving ? Math.cos(stride) : 0
    offArm.rotation.x = swing * 0.5
    arm.rotation.x = -swing * 0.35
    for (const { side, thigh, calf, foot, contactShadow } of legs) {
      const footLift = moving ? Math.max(0, side * Math.sin(stride)) * 0.16 : 0
      foot.position.set(side * 0.15, footLift, baseZ + side * swing * 0.28)
      contactShadow.position.set(foot.position.x, 0.012, foot.position.z - 0.055)
      contactShadow.scaling.setAll(1 - footLift * 2)
      hip.copyFrom(pelvis.position).addInPlaceFromFloats(side * 0.135, 0.016, 0)
      ankle.copyFrom(foot.position).addInPlaceFromFloats(0, 0.135, 0.012)
      hip.addToRef(ankle, knee).scaleInPlace(0.5).addInPlaceFromFloats(0, -0.015, -0.14)
      aim(thigh, hip, knee)
      aim(calf, knee, ankle)
    }
  }

  const procedural = scene.meshes.slice(meshesBefore)
  // Hand the visible body to a skinned model; the procedural rig keeps solving the pose.
  const hidden = procedural.filter((mesh) => mesh.material !== shadowMaterial)
  function follow(update: (pose: RigSource) => void, handToFace: number) {
    stringsHeight = handToFace
    rigUpdate = update
    for (const mesh of hidden) mesh.isVisible = false
    pose(-1000)
  }

  function unfollow() {
    stringsHeight = 0.375
    rigUpdate = undefined
    for (const mesh of hidden) mesh.isVisible = true
    pose(-1000)
  }

  pose(-1000)
  return { pose, walk, baseZ, follow, unfollow }
}
