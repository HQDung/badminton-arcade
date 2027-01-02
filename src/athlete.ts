import { buildFittedAppearance } from './fittedAppearance'
import { buildVoxelAppearance } from './voxelAppearance'
import type { Appearance } from './characterAppearance'
import { poseWalker } from './character.hot'
import { contactShadow as softShadow } from './games/badminton/rendering/court/courtFinish'
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { CreateLineSystem } from '@babylonjs/core/Meshes/Builders/linesBuilder'
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { makeBlockHead, makeFoxTail } from './blockPeople'
import { lumpData } from './squareShapes'
import { color, vector } from './geometry'
import type { makeGeometry } from './geometry'
import { hitWindow, incoming, timingWindowFor } from './games/badminton/gameplay/game'
import type { Feed, Point, Shot } from './games/badminton/gameplay/game'
import { swingRecoveryMs } from './games/badminton/gameplay/rally'
import type { Smash } from './games/badminton/gameplay/highlight'
import { buildOf } from './tunBuild'
import type { TunRig } from './tunModel'
import { clearChest, poseTunArm, poseTunLeg } from './tunPose.hot'
import { poseTunSkin, strollTunArms } from './tunSkin.hot'
import { baseZ, faceFromGrip, gripFromWrist, megaRacketFace, jumpLandAt, phaseBetween, readyHipHeight, strokePhases, travelWeight } from './games/badminton/gameplay/stroke'
import { stepGokuPlayer } from './gokuPlayer.hot'
import type { GokuGameForm, GokuPlayer } from './gokuPlayer'
import { stepHarryPlayer } from './harryPlayer.hot'
import type { HarryFinish, HarryPlayer } from './harryPlayer'
import type { HarryAction } from './harryActions'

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

export function makeAthlete(scene: Scene, geometry: ReturnType<typeof makeGeometry>, root?: TransformNode, blockFox = false) {
  const { ball, beam, blockBeam, box, shaped, soft, paint } = geometry
  // The stand-in is square too, so nothing changes shape when the player's own model arrives.
  const form: typeof ball = blockFox ? (name, x, y, z, w, h, d, material) => shaped(name, x, y, z, lumpData(w, h, d), material) : ball
  const limb = blockFox ? blockBeam : beam
  const meshesBefore = scene.meshes.length
  const uniform = paint('matte orange jersey', blockFox ? '#507d75' : '#d95132', blockFox ? 0.08 : 0)
  const trim = paint('jersey piping', '#ffca80', 0.14)
  const panel = paint('jersey side panels', blockFox ? '#315650' : '#8b302b', blockFox ? 0.07 : 0)
  const shorts = paint('woven dark shorts', '#182538', blockFox ? 0.07 : 0)
  const skin = paint('skin', blockFox ? '#aa582f' : '#b77957', blockFox ? 0.08 : 0)
  if (blockFox) {
    for (const mat of [uniform, panel, shorts, skin]) {
      mat.specularColor = mat.diffuseColor.scale(0.30)
      mat.specularPower = 36
    }
  }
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
  const footShadowMaterial = paint('player foot contact', '#0b2224', 1)
  footShadowMaterial.disableLighting = true
  footShadowMaterial.disableDepthWrite = true
  footShadowMaterial.alpha = blockFox ? 0.72 : 0.56

  const shadow = softShadow(shadowMaterial, 1.55, 1.12, baseZ)
  const pelvis = new TransformNode('pelvis', scene)
  form('waist', 0, 0.03, 0, 0.44, 0.24, 0.3, shorts).parent = pelvis

  const shoulders = new TransformNode('shoulder rotation', scene)
  shoulders.parent = pelvis
  shoulders.position.y = 0.06
  form('waist of jersey', 0, 0.14, 0, 0.43, 0.36, 0.29, uniform).parent = shoulders
  form('jersey chest', 0, 0.34, 0, 0.55, 0.39, 0.32, uniform).parent = shoulders
  form('collar', 0, 0.5, -0.01, 0.23, 0.075, 0.21, panel).parent = shoulders
  form('jersey back stripe', 0, 0.358, 0.152, 0.23, 0.028, 0.026, trim).parent = shoulders
  form('jersey back stripe', 0, 0.321, 0.152, 0.15, 0.016, 0.026, trim).parent = shoulders
  for (const side of [-1, 1]) {
    form('jersey side panel', side * 0.167, 0.18, 0.038, 0.1, 0.27, 0.25, panel).parent = shoulders
  }
  const neck = form('neck', 0, 0.557, -0.016, 0.14, 0.14, 0.15, skin)
  neck.parent = shoulders
  const foxHead = blockFox ? makeBlockHead(scene, geometry, 'zinnia', shoulders, 0, 0.731, -0.038) : undefined
  const foxTail = blockFox ? makeFoxTail(scene, geometry, pelvis) : undefined
  const hipDrop = blockFox ? 0.15 : 0
  if (!blockFox) {
    ball('head', 0, 0.697, -0.034, 0.239, 0.3, 0.243, skin).parent = shoulders
    ball('hair', 0, 0.751, 0.003, 0.251, 0.225, 0.24, hair).parent = shoulders
    ball('hair at nape', 0, 0.683, 0.069, 0.19, 0.13, 0.094, hair).parent = shoulders
  }

  const offArm = new TransformNode('balance arm', scene)
  offArm.parent = shoulders
  offArm.position.set(-0.22, 0.407, 0)
  const offSleeve = limb('off sleeve', vector(0, 0, 0), vector(-0.11, -0.18, -0.02), 0.165, uniform)
  const offElbow = limb('off elbow', vector(-0.105, -0.16, -0.018), vector(-0.15, -0.253, -0.065), 0.105, skin)
  const offForearm = limb('off forearm', vector(-0.15, -0.253, -0.065), vector(-0.21, -0.237, -0.27), 0.092, skin)
  offSleeve.parent = offElbow.parent = offForearm.parent = offArm

  // The free forearm points ahead for balance in play, and hangs beside the body on a walk.
  const balanceRotation = offForearm.rotationQuaternion!.clone(), balancePosition = offForearm.position.clone()
  const hangRotation = Quaternion.Identity(), hangPosition = Vector3.Zero()
  {
    const elbow = vector(-0.15, -0.253, -0.065), way = vector(-0.36, -0.92, -0.16).normalize(), half = Vector3.Distance(balancePosition, elbow)
    Quaternion.FromUnitVectorsToRef(Vector3.Up(), way, hangRotation)
    hangPosition.copyFrom(elbow).addInPlace(way.scaleInPlace(half))
  }
  let armHangs = false
  /** Until the club player's joints are loaded, a chosen look stands on this procedural body. */
  let tallLook = false
  function hangOffArm(hangs: boolean) {
    if (hangs === armHangs) return
    armHangs = hangs
    offForearm.position.copyFrom(hangs ? hangPosition : balancePosition)
    offForearm.rotationQuaternion!.copyFrom(hangs ? hangRotation : balanceRotation)
    offArm.rotation.z = hangs ? 0.36 : 0
  }

  const arm = new TransformNode('racket shoulder', scene)
  arm.parent = shoulders
  arm.position.set(0.22, 0.41, 0)
  const sleeve = limb('racket sleeve', Vector3.Zero(), Vector3.Up(), 0.158, uniform)
  const upper = limb('upper arm', Vector3.Zero(), Vector3.Up(), 0.102, skin)
  const lower = limb('forearm', Vector3.Zero(), Vector3.Up(), 0.084, skin)
  const wrist = new TransformNode('racket wrist', scene)
  const raisedFinger = blockFox ? form('raised finger', 0, 0, 0, .05, .2, .05, skin) : null
  if (raisedFinger) {
    raisedFinger.parent = root ?? null
    raisedFinger.setEnabled(false)
  }
  if (root) {
    for (const node of [sleeve, upper, lower, wrist]) node.parent = root
  }

  const racket = new TransformNode('racket', scene)
  racket.parent = wrist
  racket.position.set(...gripFromWrist)
  const racketMount = new TransformNode('racket artwork', scene)
  racketMount.parent = racket
  const fallbackMount = new TransformNode('procedural racket artwork', scene)
  fallbackMount.parent = racket
  if (blockFox) fallbackMount.scaling.set(1.48, megaRacketFace[1] / faceFromGrip[1], 1)
  const poseRotation = wrist.rotationQuaternion = Quaternion.Identity()
  form('gripping hand', ...gripFromWrist, 0.079, 0.066, 0.063, skin).parent = wrist
  form('racket thumb', gripFromWrist[0] + 0.015, gripFromWrist[1] + 0.018, gripFromWrist[2] + 0.008,
    0.026, 0.043, 0.028, skin).parent = wrist
  const gripMesh = limb('grip', vector(0, -0.101, 0), vector(0, 0.068, 0), 0.032, grip)
  gripMesh.parent = fallbackMount
  limb('racket shaft', vector(0, 0.058, 0), vector(0, 0.326, faceFromGrip[2]), 0.01, frame).parent = fallbackMount
  const hoop = CreateTorus('oval racket frame', { diameter: 0.199, thickness: blockFox ? 0.012 : 0.01, tessellation: blockFox ? 8 : 32 }, scene)
  hoop.position.set(...faceFromGrip)
  hoop.rotation.x = Math.PI / 2
  if (blockFox) hoop.rotation.y = Math.PI / 8
  hoop.scaling.z = 1.2
  hoop.material = frame
  hoop.parent = fallbackMount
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
  stringBed.parent = fallbackMount

  const legs = [-1, 1].map((side) => {
    const thigh = limb('shorts leg', Vector3.Zero(), Vector3.Up(), 0.194, shorts)
    const calf = limb('calf', Vector3.Zero(), Vector3.Up(), 0.114, skin)
    const foot = new TransformNode('shoe pivot', scene)
    form('shoe sole', 0, 0.031, -0.062, 0.176, 0.062, 0.327, sole).parent = foot
    form('shoe upper', 0, 0.074, -0.067, 0.168, 0.107, 0.294, shoe).parent = foot
    form('sock', 0, 0.118, 0.019, 0.115, 0.15, 0.128, shoe).parent = foot
    form('shoe heel', 0, 0.069, 0.058, 0.112, 0.031, 0.039, trim).parent = foot
    form('shoe accent', 0, 0.099, -0.129, 0.151, 0.02, 0.032, panel).parent = foot
    const contactShadow = softShadow(footShadowMaterial, 0.32, 0.46)
    contactShadow.position.y = 0.017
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

  let tun: TunRig | undefined
  let setBuild: ReturnType<typeof buildOf> | undefined
  let upperLength = 0.264
  let lowerLength = 0.255
  const tunTorso = Quaternion.Identity()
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
  const wristToFace = Vector3.FromArray(blockFox ? megaRacketFace : faceFromGrip).addInPlaceFromFloats(...gripFromWrist)

  function orient(rotation: Quaternion, x: number, y: number, z: number, yaw: number) {
    shaft.set(x, y, z)
    faceNormal.set(Math.sin(yaw), 0.12, -Math.cos(yaw)).normalize()
    shaft.subtractInPlace(faceNormal.scaleToRef(Vector3.Dot(shaft, faceNormal), bend)).normalize()
    Quaternion.FromLookDirectionLHToRef(faceNormal, shaft, rotation)
  }

  function placeArm() {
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
    if (tun) {
      Quaternion.FromEulerAnglesToRef(shoulders.rotation.x, shoulders.rotation.y, shoulders.rotation.z, tunTorso)
      poseTunArm(tun.arm, shoulder, solvedElbow, wrist.position, tunTorso, poseRotation)
      if (tun.offArm.rotationQuaternion) {
        Quaternion.FromEulerAnglesToRef(offArm.rotation.x, offArm.rotation.y, offArm.rotation.z, tun.offArm.rotationQuaternion)
        clearChest(tun.offArm, -1)
      } else tun.offArm.rotation.copyFrom(offArm.rotation)
    }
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
    if (tun && striking && contact) {
      // The authored arm is shorter. Close the distance with the lunge, keeping both segments rigid.
      aimAtCork(contact.cork, contact.normal)
      impactWrist.subtractToRef(shoulder, reach)
      const length = reach.length()
      const excess = Math.max(0, length - (upperLength + lowerLength - 0.008))
      reach.scaleInPlace(excess / Math.max(length, 0.001) * (1 - swing) * (1 - recover))
      pelvis.position.addInPlace(reach)
      shoulder.addInPlace(reach)
    }
    readyWrist.copyFrom(shoulder).addInPlaceFromFloats(0.10, -0.18, -0.25)
    finishedWrist.copyFrom(shoulder).addInPlaceFromFloats(direction < 0 ? -0.30 : -0.14, -0.25, -0.23)
    orient(readyRotation, 0.49, 0.86, 0.15, -0.17)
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
    prepare?: Smash, feed?: Feed, ready = 0, whiff = false, balance = 0, slumped = false, lunge = 0) {
    const striking = whiff || (shot !== undefined && shot.timing !== 'miss')
    const window = feed ? timingWindowFor(feed) : hitWindow
    const hit = shot?.timing === 'hit'
    const { impactTime, load, recover: strokeRecover, swing: strokeSwing, jump, jumpAtStrike } = strokePhases(beforeContact, window, sinceShot,
      shot?.timing, prepare)
    const swing = whiff ? phaseBetween(sinceShot, -26, 108) : strokeSwing
    const recover = whiff ? phaseBetween(sinceShot, 86, swingRecoveryMs) : strokeRecover
    const turn = 1 - recover
    const direction = shot?.side === 'left' ? -1 : 1
    const tracking = hit && feed && !root ? trackShuttle(feed, impactTime, window) : contact?.cork
    const offsetX = tracking ? (root ? tracking.x * 0.35 : tracking.x - 0.58) : 0
    const offsetZ = tracking ? tracking.z + 0.28 - baseZ : 0
    const shiftX = (offsetX - (hit ? 0.10 * swing : 0)) * turn
    const shiftZ = (offsetZ - (hit ? 0.12 * swing : 0)) * turn
    const lift = jump * 0.13
    const landing = shot
      ? 0.08 * jumpAtStrike * phaseBetween(sinceShot, jumpLandAt - 40, jumpLandAt) * (1 - phaseBetween(sinceShot, jumpLandAt, 310))
      : 0

    const slumpDrop = slumped ? 0.095 : 0
    const lungeMag = Math.abs(lunge)
    hangOffArm(false)
    pelvis.position.set(-0.035 + shiftX + lunge * 0.26,
      readyHipHeight - hipDrop - 0.13 * ready - 0.043 * load * turn + lift - landing - slumpDrop - lungeMag * 0.2,
      baseZ + shiftZ)
    shoulders.rotation.set(-0.075 + 0.36 * swing * turn + (slumped ? 0.24 : 0) + lungeMag * 0.14,
      (-0.42 * load + 1.06 * swing) * turn,
      (0.06 * load - 0.19 * swing) * turn - balance * 0.12 - lunge * 0.34)
    offArm.rotation.set((-0.78 * load + 0.95 * swing) * turn - Math.abs(balance) * 0.28 - lungeMag * 0.4,
      0.22 * load * turn,
      (-0.44 * load + 0.58 * swing) * turn - Math.abs(balance) * 0.55 - lungeMag * 0.45)
    poseRacket(swing, recover, direction, striking, contact)
    if (foxTail) foxTail.rotation.y = 0.11 + (0.32 * load - 0.47 * swing) * turn
    shadow.position.x = pelvis.position.x + 0.07
    shadow.position.z = pelvis.position.z + 0.05
    shadow.scaling.set(1.55 + lift, 1, 1.12 + lift)
    shadowMaterial.alpha = Math.max(0.12, 0.54 - lift * 0.9)

    for (const { side, thigh, calf, foot, contactShadow, joints } of legs) {
      const isLead = side === 1
      if (hit && feed && !root) plantFoot(feed, impactTime, window, isLead, footfall)
      else footfall.setAll(0)
      const resetStep = hit ? phaseBetween(recover, isLead ? 0.2 : 0, isLead ? 1 : 0.8) : 0
      const advanceStep = hit && isLead ? swing : 0
      const footLift = footfall.y * (1 - recover) + 0.058 * Math.sin(Math.PI * resetStep) + lift
        + 0.042 * Math.sin(Math.PI * advanceStep) * (1 - jump) * turn
      foot.position.set(side * (0.23 + 0.04 * load * turn + lungeMag * 0.18) - 0.035 + lunge * 0.16 + footfall.x * (1 - resetStep),
        footLift, baseZ + (isLead ? 0.16 : -0.08) + footfall.z * (1 - resetStep)
        + (hit ? (isLead ? 0.12 * load - 0.36 * swing : 0.075 * swing) * turn : 0))
      foot.rotation.y = side * -0.14
      if (hit) foot.rotation.y += (-0.25 * load + 0.42 * swing) * turn
      contactShadow.position.x = foot.position.x + shiftX
      contactShadow.position.z = foot.position.z + shiftZ - 0.055
      const spread = 1 - footLift * 1.4
      contactShadow.scaling.set(0.32 * spread, 1, 0.46 * spread)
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
      if (tun) poseTunLeg(tun.legs[side === -1 ? 0 : 1], pelvis.position, foot.position, foot.rotation.y)
    }
    stepGoku()
    stepHarry(true, performance.now())
    rigUpdate?.(collect(contact))
  }

  // A swing on the walk, from 0 to 1 and below 0 for none; and both arms out, to carry somebody.
  let swingAt = -1, carries = false
  let walkMoving = false, walkStride = 0, walkAction = ''
  function walk(distance: number, moving: boolean, lateral = 0, action = '', time = 0) {
    walkMoving = moving
    walkStride = distance * 5.6
    walkAction = action
    const stride = distance * 5.6
    const bounce = moving ? 0.055 * Math.abs(Math.sin(stride)) : 0
    pelvis.position.set(0, 0.925 - hipDrop + bounce, baseZ)
    shadow.position.set(0, 0.012, baseZ)
    shoulders.rotation.set(0, lateral * -0.45, lateral * -0.21)
    const swing = moving ? Math.cos(stride) : 0
    if (foxTail) foxTail.rotation.y = 0.11 + swing * 0.18
    offArm.rotation.x = carries ? 1.15 : swing * 0.5
    const swings = swingAt >= 0 && swingAt < 1, share = swings ? Math.min(1, swingAt / 0.12, (1 - swingAt) / 0.3) : 0
    // From the right to the left, fastest where it hits.
    const k = Math.min(1, Math.max(0, (swingAt - 0.08) / 0.66)), sweep = 1.35 - 2.5 * k * k * (3 - 2 * k)
    if (swings) shoulders.rotation.y = -0.42 * sweep * share
    locateShoulder()
    const relaxed = tallLook && !action && !racket.isEnabled(false)
    hangOffArm(relaxed)
    if (relaxed) wristGoal.copyFrom(shoulder).addInPlaceFromFloats(0.1, -0.475, swing * -0.2 - 0.07)
    else wristGoal.copyFrom(shoulder).addInPlaceFromFloats(0.15, -0.34, swing * 0.13 - 0.05)
    const reachOut = Math.sin(Math.min(1,time/.65)*Math.PI)
    if(action==='Punch') wristGoal.addInPlaceFromFloats(0,.36*reachOut,-.62*reachOut)
    if(action==='Slap') wristGoal.addInPlaceFromFloats(.58*Math.sin(time*9)*reachOut,.44*reachOut,-.45*reachOut)
    if(action==='Middle finger') wristGoal.addInPlaceFromFloats(.12,.63,-.22)
    if(action==='Dance') {
      offArm.rotation.x=1.9+Math.sin(time*9)
      wristGoal.addInPlaceFromFloats(.15,.55+.24*Math.cos(time*9),-.15)
    }
    if(action==='Push-up') {
      offArm.rotation.x=1.5
      wristGoal.addInPlaceFromFloats(0,.28,-.36-.1*Math.sin(time*6))
    }
    if (carries) wristGoal.copyFrom(shoulder).addInPlaceFromFloats(-0.04, -0.12, -0.44)
    if (swings) {
      wristGoal.x += (shoulder.x + Math.sin(sweep) * 0.44 - wristGoal.x) * share
      wristGoal.y += (shoulder.y - 0.1 - wristGoal.y) * share
      wristGoal.z += (shoulder.z - Math.cos(sweep) * 0.44 - wristGoal.z) * share
    }
    // A loose hand points down along the arm; a hand with a racket holds it up.
    if (swings) orient(poseRotation, 0.38 + (Math.sin(sweep) - 0.38) * share, 0.56 - 0.4 * share, 0.72 - (Math.cos(sweep) + 0.72) * share, -0.35 + (sweep - 1.2) * share)
    else if (relaxed) orient(poseRotation, 0.12, -0.96, -0.2, 1.2)
    else orient(poseRotation, 0.38, 0.56, 0.72, -0.35)
    placeArm()
    if (tun?.offLower && !tallLook && !action && !racket.isEnabled(false)) strollTunArms(tun.arm, tun.offArm, tun.offLower, offArm.rotation.x)
    if (raisedFinger) {
      raisedFinger.setEnabled(action === 'Middle finger')
      raisedFinger.position.copyFrom(wrist.position).addInPlaceFromFloats(0,.11,0)
    }
    // The authored body is slim: its feet belong under its hips.
    const stance = !tun || tallLook ? 0.15 : appearance?.build === 'tall' ? 0.101 : 0.088
    for (const { side, thigh, calf, foot, contactShadow, joints } of legs) {
      const footLift = moving ? Math.max(0, side * Math.sin(stride)) * 0.16 : 0
      const strideOffset = side * swing * 0.26
      foot.position.set(side * stance + lateral * strideOffset * 0.55, footLift,
        baseZ + strideOffset * (lateral ? 0.4 : 1))
      contactShadow.position.set(foot.position.x, 0.017, foot.position.z - 0.055)
      const spread = 1 - footLift * 2
      contactShadow.scaling.set(0.32 * spread, 1, 0.46 * spread)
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
      if (tun) poseTunLeg(tun.legs[side === -1 ? 0 : 1], pelvis.position, foot.position, foot.rotation.y)
    }
    stepGoku()
    stepHarry(false, performance.now())
    rigUpdate?.(collect())
  }

  const procedural = scene.meshes.slice(meshesBefore)
  // Hand the visible body to a skinned model; the procedural rig keeps solving the pose.
  const hidden = procedural.filter((mesh) => mesh.material !== shadowMaterial && mesh.material !== footShadowMaterial)
  const exposed = [neck, offElbow, offForearm, upper, lower, ...wrist.getChildMeshes(true), ...legs.map(({ calf }) => calf)]
  const ownLimbs = [...exposed]
  if (raisedFinger) exposed.push(raisedFinger)
  let cosmetics: ReturnType<typeof buildVoxelAppearance> | ReturnType<typeof buildFittedAppearance> | undefined
  let appearance: Appearance | undefined
  let costumeKit: typeof import('./cityCostume') | undefined
  let gokuPlayer: GokuPlayer | undefined
  let gokuKit: typeof import('./gokuPlayer') | undefined
  let gokuLoading: Promise<void> | undefined
  let gokuActive = false
  let gokuFormWanted: GokuGameForm = 'base'
  let gokuReducedWanted = false
  let gokuTransformAt: number | undefined
  let gokuKamePending = false
  let gokuKameStopMeters: number | undefined
  let gokuKameHitObstacle = false
  const gokuReadyCallbacks: Array<() => void> = []
  let harryPlayer: HarryPlayer | undefined
  let harryKit: typeof import('./harryPlayer') | undefined
  let harryLoading: Promise<void> | undefined
  let harryActive = false
  let harryFinishWanted: HarryFinish = 'bright'
  let harryReducedWanted = false
  let harrySuppressedWanted = false
  const harryReadyCallbacks: Array<() => void> = []

  function flushGokuReady() {
    if (!gokuReadyCallbacks.length) return
    const callbacks = gokuReadyCallbacks.splice(0)
    for (const callback of callbacks) callback()
  }

  function flushHarryReady() {
    if (!harryReadyCallbacks.length) return
    const callbacks = harryReadyCallbacks.splice(0)
    for (const callback of callbacks) callback()
  }

  function ensureGoku() {
    if (gokuPlayer || gokuLoading || scene.isDisposed) return
    gokuLoading = import('./gokuPlayer').then(module => {
      gokuKit = module
      gokuLoading = undefined
      if (!gokuActive || gokuPlayer || scene.isDisposed) { flushGokuReady(); return }
      gokuPlayer = module.createGokuPlayer(scene, geometry, root ?? null, baseZ)
      module.setGokuPlayerForm(gokuPlayer, gokuFormWanted)
      module.setGokuPlayerReduced(gokuPlayer, gokuReducedWanted)
      module.setGokuPlayerActive(gokuPlayer, true)
      if (gokuTransformAt !== undefined) {
        module.startGokuPlayerTransform(gokuPlayer, gokuTransformAt)
        gokuTransformAt = undefined
      } else if (gokuKamePending) {
        module.startGokuPlayerKamehameha(gokuPlayer, performance.now(), gokuKameStopMeters, gokuKameHitObstacle)
        gokuKamePending = false
        gokuKameStopMeters = undefined
        gokuKameHitObstacle = false
      }
      dress(appearance)
      refreshAppearance()
      pose(-1000)
      flushGokuReady()
    }).catch(error => {
      gokuLoading = undefined
      gokuActive = false
      gokuTransformAt = undefined
      gokuKamePending = false
      if (!scene.isDisposed) console.warn('Goku player unavailable.', error)
      refreshAppearance()
      flushGokuReady()
    })
  }

  function ensureHarry() {
    if (harryPlayer || harryLoading || scene.isDisposed) return
    harryLoading = import('./harryPlayer').then(module => {
      harryKit = module
      harryLoading = undefined
      if (!harryActive || harryPlayer || scene.isDisposed) { flushHarryReady(); return }
      harryPlayer = module.createHarryPlayer(scene, geometry, root ?? null)
      module.setHarryPlayerFinish(harryPlayer, harryFinishWanted)
      module.setHarryPlayerReduced(harryPlayer, harryReducedWanted)
      module.setHarryPlayerSuppressed(harryPlayer, harrySuppressedWanted)
      module.setHarryPlayerActive(harryPlayer, true)
      dress(appearance)
      refreshAppearance()
      walk(0, false)
      flushHarryReady()
    }).catch(error => {
      harryLoading = undefined
      harryActive = false
      if (!scene.isDisposed) console.warn('Harry player unavailable.', error)
      refreshAppearance()
      flushHarryReady()
    })
  }

  let awaiting = false
  const standIn = [pelvis, shadow, sleeve, upper, lower, wrist, ...legs.flatMap(({ thigh, calf, foot, contactShadow }) => [thigh, calf, foot, contactShadow])]

  function refreshAppearance() {
    const gokuOn = gokuActive && !!gokuPlayer
    const harryOn = harryActive && !!harryPlayer
    const presetOn = gokuOn || harryOn
    if (tun) {
      const showTun = !presetOn && !tallLook
      tun.body.setEnabled(showTun)
      tun.skin?.root.setEnabled(showTun)
      for (const { leg } of tun.legs) leg.setEnabled(showTun)
    }
    // The authored shoulder and bone lengths only fit the authored body.
    if (presetOn) {
      arm.position.set(0.22, 0.41, 0)
      upperLength = 0.264
      lowerLength = 0.255
      racket.parent = wrist
    } else if (tun && !tallLook) {
      arm.position.copyFrom(tun.arm.upper.position).addInPlace(tun.body.position)
      upperLength = -tun.arm.lower.position.y
      lowerLength = -tun.arm.hand.position.y
      racket.parent = tun.arm.hand
    } else {
      arm.position.set(0.22, 0.41, 0)
      upperLength = 0.264
      lowerLength = 0.255
      racket.parent = wrist
    }
    for (const mesh of hidden) {
      mesh.isVisible = presetOn
        ? mesh.isDescendantOf(racket)
        : mesh.isDescendantOf(racket) || (!tun && !cosmetics)
    }
    for (const mesh of exposed) {
      if (presetOn) {
        mesh.isVisible = mesh.isDescendantOf(racket)
        continue
      }
      mesh.material = cosmetics?.skin ?? skin
      if (tallLook) mesh.isVisible = true
    }
    // The outfit brings its own neck, arms, hands and lower legs.
    if (presetOn) {
      for (const mesh of ownLimbs) {
        if (!mesh.isDescendantOf(racket)) mesh.isVisible = false
      }
    } else if (cosmetics) {
      for (const mesh of ownLimbs) mesh.isVisible = false
    }
  }

  function setAppearance(next?: Appearance) {
    if (!blockFox || appearance === next) return
    appearance = next
    const wantsGoku = next?.character === 'goku'
    const wantsHarry = next?.character === 'harry'
    const gokuSwitched = gokuActive !== wantsGoku
    if (gokuSwitched) {
      gokuActive = wantsGoku
      if (!wantsGoku) {
        gokuFormWanted = 'base'
        gokuTransformAt = undefined
        gokuKamePending = false
      } else ensureGoku()
      if (gokuPlayer && gokuKit) {
        gokuKit.setGokuPlayerForm(gokuPlayer, gokuFormWanted)
        gokuKit.setGokuPlayerReduced(gokuPlayer, gokuReducedWanted)
        gokuKit.setGokuPlayerActive(gokuPlayer, wantsGoku)
        if (wantsGoku && gokuTransformAt !== undefined) {
          gokuKit.startGokuPlayerTransform(gokuPlayer, gokuTransformAt)
          gokuTransformAt = undefined
        } else if (wantsGoku && gokuKamePending) {
          gokuKit.startGokuPlayerKamehameha(gokuPlayer, performance.now(), gokuKameStopMeters, gokuKameHitObstacle)
          gokuKamePending = false
          gokuKameStopMeters = undefined
          gokuKameHitObstacle = false
        }
      }
    } else if (wantsGoku) ensureGoku()
    const harrySwitched = harryActive !== wantsHarry
    if (harrySwitched) {
      harryActive = wantsHarry
      if (!wantsHarry) harryFinishWanted = 'bright'
      else {
        harryFinishWanted = next?.harryFinish ?? 'bright'
        ensureHarry()
      }
      if (harryPlayer && harryKit) {
        harryKit.setHarryPlayerFinish(harryPlayer, harryFinishWanted)
        harryKit.setHarryPlayerReduced(harryPlayer, harryReducedWanted)
        harryKit.setHarryPlayerActive(harryPlayer, wantsHarry)
        if (!wantsHarry) harryKit.cancelHarryPlayerActions(harryPlayer)
      }
    } else if (wantsHarry) {
      if (next?.harryFinish && next.harryFinish !== harryFinishWanted) setHarryFinish(next.harryFinish)
      ensureHarry()
    }
    const switched = gokuSwitched || harrySwitched
    if (switched && awaiting) {
      cosmetics?.dispose()
      cosmetics = undefined
      tallLook = false
    } else if (!awaiting) dress(next)
    refreshAppearance()
    if (wantsGoku && gokuPlayer) pose(-1000)
    if (gokuSwitched && !wantsGoku) flushGokuReady()
    if (harrySwitched && !wantsHarry) flushHarryReady()
  }

  /** While its own model is on the way nobody stands here: the procedural figure is another character, and must not flash by first. */
  function awaitModel(on: boolean) {
    if (awaiting === on) return
    awaiting = on
    for (const node of standIn) node.setEnabled(!on)
    if (!on && !tun && appearance) dress(appearance)
  }

  function dress(next?: Appearance) {
    const headRotation = (cosmetics?.head ?? tun?.head ?? foxHead?.socket)?.rotation.clone()
    cosmetics?.dispose()
    cosmetics = gokuActive || harryActive ? undefined
      : !next || next.original ? undefined
        : tun?.skin ? next.costume && costumeKit ? costumeKit.wearInCity(scene, geometry, next, next.costume, tun) : buildFittedAppearance(scene, geometry, next, tun)
          : buildVoxelAppearance(scene, geometry, next, { pelvis, shoulders, sleeve, upper, lower, offSleeve, offElbow, offForearm, wrist, legs })
    // The clothes of the circus come when they are first needed; until then the chosen ones are worn.
    if (next?.costume && !costumeKit) void import('./cityCostume').then((kit) => {
      costumeKit = kit
      if (appearance === next && !awaiting && !scene.isDisposed) dress(next)
    }).catch((error) => console.warn('The costume could not be put on.', error))
    setBuild?.(next?.build ?? 'classic')
    tallLook = cosmetics !== undefined && !cosmetics.fitted
    const head = cosmetics?.head ?? tun?.head ?? foxHead?.socket
    if (headRotation) head?.rotation.copyFrom(headRotation)
    refreshAppearance()
  }

  function setGokuForm(form: GokuGameForm) {
    if (!gokuActive) return
    gokuFormWanted = form
    if (gokuPlayer && gokuKit) gokuKit.setGokuPlayerForm(gokuPlayer, form)
  }

  function startGokuTransform(now: number) {
    if (!gokuActive) return false
    if (gokuPlayer && gokuKit) {
      const started = gokuKit.startGokuPlayerTransform(gokuPlayer, now)
      if (started) gokuTransformAt = undefined
      return started
    }
    if (gokuTransformAt !== undefined || gokuKamePending) return false
    gokuTransformAt = now
    return true
  }

  function startGokuKamehameha(now: number, stopMeters?: number, hitObstacle = false) {
    if (!gokuActive) return false
    if (gokuPlayer && gokuKit) return gokuKit.startGokuPlayerKamehameha(gokuPlayer, now, stopMeters, hitObstacle)
    if (gokuTransformAt !== undefined || gokuKamePending) return false
    ensureGoku()
    gokuKamePending = true
    gokuKameStopMeters = stopMeters
    gokuKameHitObstacle = hitObstacle
    return true
  }

  function gokuCasting() {
    if (!gokuActive) return false
    if (gokuKamePending) return true
    return !!gokuPlayer && !!gokuKit && gokuKit.gokuPlayerCasting(gokuPlayer)
  }

  function gokuAnimating() {
    return gokuActive && !!gokuPlayer && !!gokuKit && gokuKit.gokuPlayerAnimating(gokuPlayer)
  }

  function cancelGokuKamehameha() {
    gokuKamePending = false
    gokuKameStopMeters = undefined
    gokuKameHitObstacle = false
    if (gokuPlayer && gokuKit) gokuKit.cancelGokuPlayerKamehameha(gokuPlayer)
  }

  function setGokuReduced(reduced: boolean) {
    gokuReducedWanted = reduced
    if (gokuPlayer && gokuKit) gokuKit.setGokuPlayerReduced(gokuPlayer, reduced)
  }

  function gokuState(): GokuGameForm | 'transforming' {
    if (!gokuActive || !gokuPlayer) return 'base'
    if (gokuPlayer.transformStartedAt >= 0) return 'transforming'
    return gokuPlayer.gold ? 'gold' : 'base'
  }

  function stepGoku(now = performance.now()) {
    if (!gokuActive || !gokuPlayer || !gokuKit) return
    gokuKit.syncGokuPlayer(gokuPlayer)
    stepGokuPlayer(gokuPlayer, pelvis.position, shoulders.rotation, shoulder, solvedElbow, wrist.position, offArm.rotation,
      legs[0].foot.position, legs[1].foot.position, legs[0].foot.rotation.y, legs[1].foot.rotation.y, now)
  }

  function tickGoku(now: number) {
    if (!gokuAnimating()) return false
    stepGoku(now)
    return true
  }

  function whenGokuReady(callback: () => void) {
    if (!gokuActive || gokuPlayer || scene.isDisposed) { callback(); return }
    ensureGoku()
    gokuReadyCallbacks.push(callback)
  }

  function stepHarry(court: boolean, now: number) {
    if (!harryActive || !harryPlayer || !harryKit) return
    harryKit.syncHarryPlayer(harryPlayer)
    if (harryPlayer.suppressed !== harrySuppressedWanted) harryKit.setHarryPlayerSuppressed(harryPlayer, harrySuppressedWanted)
    stepHarryPlayer(harryPlayer, pelvis.position, shoulders.rotation, wrist.position, wrist.rotationQuaternion,
      legs[0].foot.position, legs[1].foot.position, legs[0].foot.rotation.y, legs[1].foot.rotation.y,
      court ? false : walkMoving, court ? 0 : walkStride, court ? '' : walkAction, carries, court, now, 0.15)
  }

  function setHarryFinish(finish: HarryFinish) {
    harryFinishWanted = finish
    if (harryPlayer && harryKit) harryKit.setHarryPlayerFinish(harryPlayer, finish)
  }

  function setHarryReduced(reduced: boolean) {
    harryReducedWanted = reduced
    if (harryPlayer && harryKit) harryKit.setHarryPlayerReduced(harryPlayer, reduced)
  }

  function setHarrySuppressed(suppressed: boolean) {
    harrySuppressedWanted = suppressed
    if (harryPlayer && harryKit) harryKit.setHarryPlayerSuppressed(harryPlayer, suppressed)
  }

  function harryAction(action: HarryAction, now: number) {
    if (!harryActive || !harryPlayer || !harryKit) return false
    return harryKit.startHarryPlayerAction(harryPlayer, action, now)
  }

  function harryAiming() {
    return !!harryPlayer && !!harryKit && harryKit.harryPlayerAiming(harryPlayer)
  }

  function harryBusy() {
    return !!harryPlayer && !!harryKit && harryKit.harryPlayerBusy(harryPlayer)
  }

  function harryFlash() {
    return !!harryPlayer && !!harryKit && harryKit.harryPlayerFlash(harryPlayer)
  }

  function cancelHarryActions() {
    if (harryPlayer && harryKit) harryKit.cancelHarryPlayerActions(harryPlayer)
  }

  function whenHarryReady(callback: () => void) {
    if (!harryActive || harryPlayer || scene.isDisposed) { callback(); return }
    ensureHarry()
    harryReadyCallbacks.push(callback)
  }

  function follow(update: (pose: RigSource) => void, { keepRacket = false } = {}) {
    rigUpdate = update
    for (const mesh of hidden) mesh.isVisible = keepRacket && mesh.isDescendantOf(racket)
    pose(-1000)
  }

  function unfollow() {
    rigUpdate = undefined
    refreshAppearance()
    pose(-1000)
  }

  pose(-1000)
  const racketFallback = fallbackMount.getChildMeshes(true)
  let gripColor: string | undefined
  let recolorRacket: ((hex?: string) => void) | undefined
  let glowRacket: ((ready: boolean) => void) | undefined
  let fireReady = false
  let usingLegacyRacket = false
  function setGripColor(hex?: string) {
    gripColor = hex
    grip.diffuseColor.copyFrom(color(hex ?? '#475050'))
    grip.diffuseColor.scaleToRef(0.18, grip.emissiveColor)
    if (usingLegacyRacket) gripMesh.setEnabled(hex !== undefined)
    recolorRacket?.(hex)
  }
  function setFireReady(ready: boolean) {
    fireReady = ready
    frame.emissiveColor.set(ready ? 0.72 : 0, ready ? 0.35 : 0, ready ? 0.06 : 0)
    glowRacket?.(ready)
  }
  function replaceRacket(recolor?: (hex?: string) => void, setReadyGlow?: (ready: boolean) => void) {
    recolorRacket = recolor
    glowRacket = setReadyGlow
    glowRacket?.(fireReady)
    usingLegacyRacket = !recolor
    for (const mesh of racketFallback) mesh.setEnabled(false)
    setGripColor(gripColor)
  }
  function racketHead(out: Vector3) {
    hoop.computeWorldMatrix(true).getTranslationToRef(out)
  }

  let lastMood: 'normal' | 'miss' | 'fire' = 'normal'
  function setExpression(mood: 'normal' | 'miss' | 'fire', lookX = 0, lookY = 0, at = 0, reducedMotion = false) {
    if (mood !== lastMood) {
      lastMood = mood
      foxHead?.setMood?.(mood)
      tun?.setMood(mood)
    }
    const head = cosmetics?.head ?? tun?.head ?? foxHead?.socket
    if (head) {
      const clampedX = Math.max(-0.34, Math.min(0.34, lookX))
      const clampedY = Math.max(-0.34, Math.min(0.18, lookY))
      head.rotation.set(mood === 'miss' ? 0.28 : clampedY, clampedX, mood === 'miss' ? 0.08 : 0)
    }
    if (foxTail) {
      if (mood === 'fire') {
        foxTail.rotation.x = -0.16
        foxTail.rotation.y = reducedMotion ? 0.25 : Math.sin(at * 0.042) * 0.55
      } else if (mood === 'miss') {
        foxTail.rotation.x = -0.82
        foxTail.rotation.y = 0.04
      } else {
        foxTail.rotation.x = -0.48
      }
    }
  }

  function mountTun(rig: TunRig) {
    tun = rig
    // Align the authored ground origin with the procedural ready stance.
    const restPelvis = readyHipHeight - hipDrop
    rig.body.parent = shoulders
    rig.body.position.y = -restPelvis - shoulders.position.y
    for (const { leg } of rig.legs) {
      leg.parent = pelvis
      leg.position.y -= restPelvis
    }
    const skin = rig.skin
    if (skin) {
      skin.root.parent = root ?? null
      skin.shoes = legs.map(({ foot }) => foot)
      const chain = new Set<TransformNode>()
      const climb = (node: TransformNode | null) => {
        if (!node || chain.has(node)) return
        climb(node.parent as TransformNode | null)
        chain.add(node)
      }
      for (const node of [...skin.joints, ...skin.shoes]) climb(node)
      skin.chain = [...chain]
      const follow = scene.onBeforeRenderObservable.add(() => poseTunSkin(skin))
      skin.root.onDisposeObservable.addOnce(() => scene.onBeforeRenderObservable.remove(follow))
    }
    setBuild = buildOf(rig)
    if (appearance) dress(appearance)
    refreshAppearance()
    rig.setMood(lastMood)
    pose(-1000)
  }

  function lobbyExpression(seconds: number, moving: boolean, still: boolean) {
    if (cosmetics) {
      shoulders.position.y = 0.06
      if (!moving) shoulders.rotation.set(0, 0, 0)
    }
    poseWalker(shoulders, cosmetics?.head ?? tun?.head ?? foxHead?.socket, tallLook ? undefined : tun, seconds, moving, still)
  }

  return { pose, walk, swing: (progress: number) => { swingAt = progress }, carry: (on: boolean) => { carries = on }, lobbyExpression, setExpression, setAppearance, awaitModel, mountTun, shoulders, baseZ, follow, unfollow, setGripColor, setFireReady, racketHead, racket, racketMount, replaceRacket,
    setGokuForm, setGokuReduced, startGokuTransform, startGokuKamehameha, cancelGokuKamehameha, gokuCasting, gokuAnimating, tickGoku, whenGokuReady, gokuState, goku: () => gokuPlayer,
    setHarryFinish, setHarryReduced, setHarrySuppressed, harryAction, harryAiming, harryBusy, harryFlash, cancelHarryActions, whenHarryReady, harry: () => harryPlayer }
}
