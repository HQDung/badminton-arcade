import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { CreateLineSystem } from '@babylonjs/core/Meshes/Builders/linesBuilder'
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { color, vector } from './geometry'
import type { makeGeometry } from './geometry'
import { hitWindow, incoming, timingWindowFor } from './game'
import type { Feed, Point, Shot } from './game'
import type { Smash } from './highlight'
import { baseZ, faceFromGrip, gripFromWrist, jumpLandAt, phaseBetween, readyHipHeight, strokePhases, travelWeight } from './stroke'

export type ContactPose = { cork: Vector3; normal: Vector3; age: number }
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
  strikeWrist?: Vector3
}
const makeArm = (): ArmJoints => ({ shoulder: Vector3.Zero(), elbow: Vector3.Zero(), hand: Vector3.Zero() })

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

  const arm = new TransformNode('racket shoulder', scene)
  arm.parent = shoulders
  arm.position.set(0.22, 0.41, 0)
  const sleeve = beam('racket sleeve', Vector3.Zero(), Vector3.Up(), 0.158, uniform)
  const upper = beam('upper arm', Vector3.Zero(), Vector3.Up(), 0.102, skin)
  const lower = beam('forearm', Vector3.Zero(), Vector3.Up(), 0.084, skin)
  const wrist = new TransformNode('racket wrist', scene)
  if (root) {
    for (const node of [sleeve, upper, lower, wrist]) node.parent = root
  }

  const racket = new TransformNode('racket', scene)
  racket.parent = wrist
  racket.position.set(...gripFromWrist)
  const poseRotation = wrist.rotationQuaternion = Quaternion.Identity()
  ball('gripping hand', ...gripFromWrist, 0.093, 0.087, 0.074, skin).parent = wrist
  ball('racket thumb', gripFromWrist[0] + 0.021, gripFromWrist[1] + 0.027, gripFromWrist[2] + 0.016,
    0.036, 0.064, 0.035, skin).parent = wrist
  beam('grip', vector(0, -0.101, 0), vector(0, 0.068, 0), 0.032, grip).parent = racket
  beam('racket shaft', vector(0, 0.058, 0), vector(0, 0.326, faceFromGrip[2]), 0.009, frame).parent = racket
  const hoop = CreateTorus('oval racket frame', { diameter: 0.199, thickness: 0.01, tessellation: 32 }, scene)
  hoop.position.set(...faceFromGrip)
  hoop.rotation.x = Math.PI / 2
  hoop.scaling.z = 1.2
  hoop.material = frame
  hoop.parent = racket
  const strings: Vector3[][] = []
  for (let i = -5; i <= 5; i++) {
    const x = i * 0.016
    const y = i * 0.019
    const vertical = 0.117 * Math.sqrt(1 - (x / 0.098) ** 2)
    const horizontal = 0.098 * Math.sqrt(1 - (y / 0.117) ** 2)
    strings.push([vector(x, -vertical, 0), vector(x, vertical, 0)])
    strings.push([vector(-horizontal, y, 0), vector(horizontal, y, 0)])
  }
  const stringBed = CreateLineSystem('racket strings', { lines: strings }, scene)
  stringBed.color = color('#c7dadd')
  stringBed.position.copyFrom(hoop.position)
  stringBed.parent = racket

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
  const rootInverse = Matrix.Identity()

  function locateShoulder() {
    arm.computeWorldMatrix(true).getTranslationToRef(shoulder)
    if (root) {
      root.computeWorldMatrix(true).invertToRef(rootInverse)
      Vector3.TransformCoordinatesToRef(shoulder, rootInverse, shoulder)
    }
  }
  const solvedElbow = Vector3.Zero()
  const wristGoal = Vector3.Zero()
  const impactWrist = Vector3.Zero()
  const gripAxis = Vector3.Zero()
  const faceNormal = Vector3.Zero()
  const reach = Vector3.Zero()
  const bend = Vector3.Zero()
  const sleeveEnd = Vector3.Zero()
  const readyRotation = Quaternion.Identity()
  const hitRotation = Quaternion.Identity()
  const finishRotation = Quaternion.Identity()
  const shaft = Vector3.Zero()
  const readyWrist = Vector3.Zero()
  const finishedWrist = Vector3.Zero()
  const wristToFace = vector(gripFromWrist[0], gripFromWrist[1] + faceFromGrip[1], gripFromWrist[2] + faceFromGrip[2])

  function orient(rotation: Quaternion, x: number, y: number, z: number, yaw: number) {
    shaft.set(x, y, z)
    faceNormal.set(Math.sin(yaw), 0.12, -Math.cos(yaw)).normalize()
    shaft.subtractInPlace(faceNormal.scaleToRef(Vector3.Dot(shaft, faceNormal), bend)).normalize()
    Quaternion.FromLookDirectionLHToRef(faceNormal, shaft, rotation)
  }

  function placeArm() {
    const upperLength = 0.264
    const lowerLength = 0.255
    wristGoal.subtractToRef(shoulder, reach)
    const length = Math.max(0.08, Math.min(upperLength + lowerLength - 0.008, reach.length()))
    reach.normalize()
    wrist.position.copyFrom(shoulder).addInPlace(reach.scaleToRef(length, solvedElbow))
    bend.set(0.82, -0.57, 0.14)
    bend.subtractInPlace(reach.scaleToRef(Vector3.Dot(bend, reach), solvedElbow)).normalize()
    const along = (upperLength ** 2 - lowerLength ** 2 + length ** 2) / (2 * length)
    const height = Math.sqrt(Math.max(0, upperLength ** 2 - along ** 2))
    solvedElbow.copyFrom(shoulder).addInPlace(reach.scaleInPlace(along)).addInPlace(bend.scaleInPlace(height))
    Vector3.LerpToRef(shoulder, solvedElbow, 0.58, sleeveEnd)
    aim(sleeve, shoulder, sleeveEnd)
    aim(upper, sleeveEnd, solvedElbow)
    aim(lower, solvedElbow, wrist.position)
  }

  function aimAtCork(cork: Point, normal: Vector3) {
    gripAxis.set(cork.x - shoulder.x, Math.max(0.23, cork.y - shoulder.y), cork.z - shoulder.z)
    gripAxis.subtractInPlace(normal.scaleToRef(Vector3.Dot(gripAxis, normal), bend)).normalize()
    Quaternion.FromLookDirectionLHToRef(normal, gripAxis, hitRotation)
    wristToFace.rotateByQuaternionToRef(hitRotation, reach)
    impactWrist.set(cork.x - reach.x, cork.y - reach.y, cork.z - reach.z)
  }

  function poseRacket(swing: number, recover: number, direction: number, striking: boolean, contact?: ContactPose) {
    locateShoulder()
    readyWrist.copyFrom(shoulder).addInPlaceFromFloats(0.10, -0.18, -0.25)
    finishedWrist.copyFrom(shoulder).addInPlaceFromFloats(direction < 0 ? -0.30 : -0.14, -0.25, -0.23)
    orient(readyRotation, 0.33, 0.92, 0.20, -0.32)
    orient(finishRotation, -0.62, -0.68, -0.23, direction * 0.7)
    wristGoal.copyFrom(readyWrist)
    poseRotation.copyFrom(readyRotation)

    if (striking) {
      if (contact) {
        aimAtCork(contact.cork, contact.normal)
      } else {
        orient(hitRotation, 0.55, 0.83, -0.14, direction * 0.2)
        impactWrist.copyFrom(shoulder).addInPlaceFromFloats(0.19, 0.25, -0.15)
      }
      Vector3.LerpToRef(impactWrist, finishedWrist, swing, wristGoal)
      Quaternion.SlerpToRef(hitRotation, finishRotation, swing, poseRotation)
    }

    Vector3.LerpToRef(wristGoal, readyWrist, recover, wristGoal)
    Quaternion.SlerpToRef(poseRotation, readyRotation, recover, poseRotation)
    placeArm()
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
    racketArm.shoulder.copyFrom(shoulder)
    racketArm.elbow.copyFrom(solvedElbow)
    racketArm.hand.copyFrom(wrist.position)
    source.strikeWrist = contact && contact.age < 132 ? wristGoal : undefined
    const offMatrix = offArm.computeWorldMatrix(true)
    offMatrix.getTranslationToRef(offJoints.shoulder)
    Vector3.TransformCoordinatesToRef(offElbowLocal, offMatrix, offJoints.elbow)
    Vector3.TransformCoordinatesToRef(offHandLocal, offMatrix, offJoints.hand)
    source.contact = contact
    return source
  }

  function trackShuttle(feed: Feed, age: number, window: number) {
    return incoming(feed, feed.contact + Math.max(-window, Math.min(age, window)))
  }

  function plantFoot(feed: Feed, age: number, window: number, lead: boolean, out: Vector3) {
    // Sample the same approach path at each footfall. The foot holds its target until the next step.
    const stride = 200
    const cycle = age + window + 640 + (lead ? 0 : stride * 0.5)
    const elapsed = ((cycle % stride) + stride) % stride
    const start = age - elapsed
    const from = trackShuttle(feed, start, window)
    const to = trackShuttle(feed, start + stride, window)
    const fromWeight = travelWeight(start, window)
    const toWeight = travelWeight(start + stride, window)
    const slide = phaseBetween(elapsed, 0, stride * 0.58)
    out.set((from.x - 0.58) * fromWeight, 0, (from.z + 0.28 - baseZ) * fromWeight)
    const dx = (to.x - 0.58) * toWeight - out.x
    const dz = (to.z + 0.28 - baseZ) * toWeight - out.z
    out.addInPlaceFromFloats(dx * slide, Math.min(0.08, Math.hypot(dx, dz) * 0.16) * Math.sin(Math.PI * slide), dz * slide)
  }

  const footfall = Vector3.Zero()

  function pose(beforeContact: number, shot?: Shot, sinceShot = 0, contact?: ContactPose,
    prepare?: Smash, feed?: Feed, ready = 0) {
    const striking = shot !== undefined && shot.timing !== 'miss'
    const window = feed ? timingWindowFor(feed) : hitWindow
    const hit = shot?.timing === 'hit'
    const { impactTime, load, recover, swing, jump, jumpAtStrike } = strokePhases(beforeContact, window, sinceShot,
      shot?.timing, prepare)
    const turn = 1 - recover
    const direction = shot?.side === 'left' ? -1 : 1
    const tracking = hit && feed && !root ? trackShuttle(feed, impactTime, window) : contact?.cork
    const offsetX = tracking ? tracking.x - 0.58 : 0
    const offsetZ = tracking ? tracking.z + 0.28 - baseZ : 0
    const shiftX = (offsetX - (hit ? 0.10 * swing : 0)) * turn
    const shiftZ = (offsetZ - (hit ? 0.12 * swing : 0)) * turn
    const lift = jump * 0.13
    const landing = shot
      ? 0.08 * jumpAtStrike * phaseBetween(sinceShot, jumpLandAt - 40, jumpLandAt) * (1 - phaseBetween(sinceShot, jumpLandAt, 310))
      : 0

    pelvis.position.set(-0.035 + shiftX, readyHipHeight - 0.11 * ready - 0.043 * load * turn + lift - landing,
      baseZ + shiftZ)
    shoulders.rotation.set(-0.075 + 0.29 * swing * turn, (-0.42 * load + 0.94 * swing) * turn,
      (0.06 * load - 0.19 * swing) * turn)
    offArm.rotation.set((-0.78 * load + 0.95 * swing) * turn, 0.22 * load * turn, (-0.44 * load + 0.58 * swing) * turn)
    poseRacket(swing, recover, direction, striking, contact)
    shadow.position.x = pelvis.position.x + 0.07
    shadow.position.z = pelvis.position.z + 0.05
    shadow.scaling.set(1 + lift, 1, 1 + lift)
    shadowMaterial.alpha = 0.46 - lift * 0.9

    for (const { side, thigh, calf, foot, contactShadow, joints } of legs) {
      const isLead = side === 1
      if (hit && feed && !root) plantFoot(feed, impactTime, window, isLead, footfall)
      else footfall.setAll(0)
      const resetStep = hit ? phaseBetween(recover, isLead ? 0.2 : 0, isLead ? 1 : 0.8) : 0
      const advanceStep = hit && isLead ? swing : 0
      const footLift = footfall.y * (1 - recover) + 0.058 * Math.sin(Math.PI * resetStep) + lift
        + 0.042 * Math.sin(Math.PI * advanceStep) * (1 - jump) * turn
      foot.position.set(side * (0.23 + 0.04 * load * turn) - 0.035 + footfall.x * (1 - resetStep),
        footLift, baseZ + (isLead ? 0.16 : -0.08) + footfall.z * (1 - resetStep)
        + (hit ? (isLead ? 0.12 * load - 0.36 * swing : 0.075 * swing) * turn : 0))
      foot.rotation.y = side * -0.14
      if (hit) foot.rotation.y += (-0.25 * load + 0.42 * swing) * turn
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

  function walk(distance: number, moving: boolean, lateral = 0) {
    const stride = distance * 5.6
    const bounce = moving ? 0.055 * Math.abs(Math.sin(stride)) : 0
    pelvis.position.set(0, 0.925 + bounce, baseZ)
    shadow.position.set(0, 0.012, baseZ)
    shoulders.rotation.set(0, lateral * -0.45, lateral * -0.14)
    const swing = moving ? Math.cos(stride) : 0
    offArm.rotation.x = swing * 0.5
    locateShoulder()
    wristGoal.copyFrom(shoulder).addInPlaceFromFloats(0.15, -0.34, swing * 0.13 - 0.05)
    orient(poseRotation, 0.38, 0.56, 0.72, -0.35)
    placeArm()
    for (const { side, thigh, calf, foot, contactShadow, joints } of legs) {
      const footLift = moving ? Math.max(0, side * Math.sin(stride)) * 0.16 : 0
      const strideOffset = side * swing * 0.26
      foot.position.set(side * 0.15 + lateral * strideOffset * 0.55, footLift,
        baseZ + strideOffset * (lateral ? 0.4 : 1))
      contactShadow.position.set(foot.position.x, 0.012, foot.position.z - 0.055)
      contactShadow.scaling.setAll(1 - footLift * 2)
      hip.copyFrom(pelvis.position).addInPlaceFromFloats(side * 0.135, 0.016, 0)
      ankle.copyFrom(foot.position).addInPlaceFromFloats(0, 0.135, 0.012)
      hip.addToRef(ankle, knee).scaleInPlace(0.5).addInPlaceFromFloats(0, -0.015, -0.14)
      aim(thigh, hip, knee)
      aim(calf, knee, ankle)
      joints.hip.copyFrom(hip)
      joints.knee.copyFrom(knee)
      joints.ankle.copyFrom(ankle)
      joints.foot.copyFrom(foot.position)
      joints.yaw = foot.rotation.y
    }
    rigUpdate?.(collect())
  }

  const procedural = scene.meshes.slice(meshesBefore)
  // Hand the visible body to a skinned model; the procedural rig keeps solving the pose.
  const hidden = procedural.filter((mesh) => mesh.material !== shadowMaterial)
  function follow(update: (pose: RigSource) => void, { keepRacket = false } = {}) {
    rigUpdate = update
    for (const mesh of hidden) mesh.isVisible = keepRacket && mesh.isDescendantOf(racket)
    pose(-1000)
  }

  function unfollow() {
    rigUpdate = undefined
    for (const mesh of hidden) mesh.isVisible = true
    pose(-1000)
  }

  pose(-1000)
  function setGripColor(hex = '#475050') {
    grip.diffuseColor.copyFrom(color(hex))
    grip.diffuseColor.scaleToRef(0.18, grip.emissiveColor)
  }
  function racketHead(out: Vector3) {
    hoop.computeWorldMatrix(true).getTranslationToRef(out)
  }

  return { pose, walk, baseZ, follow, unfollow, setGripColor, racketHead }
}
