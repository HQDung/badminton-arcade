import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import {
  concertBeat, concertFireworkAlpha, fillAudiencePose, fillBeamPose, fillFireworkSpark, fillLedColor, fillLedPose, fillSingerPose,
  type AudiencePose, type BeamPose, type ConcertMode, type FireworkSparkPose, type LedColor, type LedPose, type SingerPose,
} from './concertMath'
import { crowdPropPhase } from './concertCrowdProps'
import type { ConcertBeam, ConcertLed, ConcertSingerRig, ConcertAudiencePart, ConcertFirework } from './concertStage'

const singerPose: SingerPose = {
  pelvisY: 0, torsoX: 0, torsoY: 0, torsoZ: 0, headX: 0, headY: 0, headZ: 0,
  armLX: 0, armLZ: 0, forearmLX: 0, armRX: 0, armRZ: 0, forearmRX: 0,
  legLX: 0, legRX: 0, micX: 0,
}
const ledPose: LedPose = { center: 0, left: 0, right: 0, lower: 0, header: 0, trim: 0 }
const ledColor: LedColor = { r: 0, g: 0, b: 0 }
const beamPose: BeamPose = { yaw: 0, pitch: 0, length: 1, alpha: 0, heat: 0 }
const audiencePose: AudiencePose = { bob: 0, sway: 0, stick: 0, glow: 0 }
const fireworkPose: FireworkSparkPose = { x: 0, y: 0, z: 0, scale: 0 }
const jointRotation = new Quaternion()
const partQuat = new Quaternion()
const partScale = new Vector3(1, 1, 1)
const partPos = new Vector3(0, 0, 0)
const partMatrix = Matrix.Identity()
const fireworkQuat = new Quaternion()
const fireworkScale = new Vector3(1, 1, 1)
const fireworkPos = new Vector3(0, 0, 0)

function rotateJoint(node: TransformNode | undefined, x: number, y: number, z: number) {
  if (!node) return
  if (node.rotationQuaternion) {
    Quaternion.RotationYawPitchRollToRef(y, x, z, jointRotation)
    node.rotationQuaternion.copyFrom(jointRotation)
  } else {
    node.rotation.set(x, y, z)
  }
}

export function applyConcertSinger(rig: ConcertSingerRig, now: number, mode: ConcertMode, reduced: boolean) {
  if (!rig.root.isEnabled()) return
  fillSingerPose(singerPose, now, mode, reduced)
  const joints = rig.joints
  if (joints.Pelvis) joints.Pelvis.position.y = 0.868 + singerPose.pelvisY
  rotateJoint(joints.Torso, singerPose.torsoX, singerPose.torsoY, singerPose.torsoZ)
  rotateJoint(joints.Head, singerPose.headX, singerPose.headY, singerPose.headZ)
  rotateJoint(joints.ArmL, singerPose.armLX, 0, singerPose.armLZ)
  rotateJoint(joints.ForearmL, singerPose.forearmLX, 0, 0)
  rotateJoint(joints.ArmR, singerPose.armRX, 0, singerPose.armRZ)
  rotateJoint(joints.ForearmR, singerPose.forearmRX, 0, 0)
  rotateJoint(joints.LegL, singerPose.legLX, 0, 0)
  rotateJoint(joints.LegR, singerPose.legRX, 0, 0)
  rotateJoint(joints.Mic, singerPose.micX, 0, 0)
}

export function applyConcertLeds(leds: readonly ConcertLed[], now: number, mode: ConcertMode, reduced: boolean) {
  fillLedPose(ledPose, now, mode, reduced)
  const values = ledPose
  for (const led of leds) {
    if (!led.node.isEnabled()) continue
    fillLedColor(ledColor, led.channel, now, mode, reduced)
    const level = led.channel === 0 ? values.center : led.channel === 1 ? values.left
      : led.channel === 2 ? values.right : led.channel === 3 ? values.lower
        : led.channel === 4 ? values.header : values.trim
    const glow = 0.45 + level * 0.55
    led.material.emissiveColor.set(ledColor.r * glow, ledColor.g * glow, ledColor.b * glow)
    led.material.diffuseColor.set(ledColor.r * (0.5 + level * 0.35), ledColor.g * (0.5 + level * 0.35), ledColor.b * (0.5 + level * 0.35))
  }
}

export function applyConcertBeams(beams: readonly ConcertBeam[], now: number, mode: ConcertMode, reduced: boolean) {
  for (const beam of beams) {
    if (!beam.pivot.isEnabled()) continue
    fillBeamPose(beamPose, now, beam.index, mode, reduced)
    beam.pivot.rotation.y = beamPose.yaw
    beam.pivot.rotation.x = beamPose.pitch
    beam.cone.scaling.y = beamPose.length
    beam.cone.position.y = -beamPose.length / 2
    beam.material.alpha = beamPose.alpha
    if (beam.cool) beam.material.emissiveColor.set(0.55 + beamPose.heat * 0.35, 0.82 + beamPose.heat * 0.16, 1)
    else beam.material.emissiveColor.set(1, 0.18 + beamPose.heat * 0.25, 0.22 + beamPose.heat * 0.2)
  }
}

export function applyConcertAudience(parts: readonly ConcertAudiencePart[], now: number, mode: ConcertMode, reduced: boolean) {
  for (const part of parts) {
    if (!part.mesh.isEnabled()) continue
    if (part.lightstick) {
      const crest = reduced ? 0 : (0.5 + 0.5 * Math.cos(concertBeat(now) * 2 * Math.PI - part.lightstick.phase)) ** 4
      const brightness = mode === 'show' ? 0.65 + crest * 0.55 : 0.65
      const { base, material } = part.lightstick
      const white = mode === 'show' ? crest * 0.65 : 0
      material.emissiveColor.set(
        (base.r + (1 - base.r) * white) * brightness,
        (base.g + (1 - base.g) * white) * brightness,
        (base.b + (1 - base.b) * white) * brightness,
      )
    }
    for (let i = 0; i < part.members.length; i++) {
      const member = part.members[i]
      fillAudiencePose(audiencePose, now, crowdPropPhase(member), mode, reduced)
      const scale = member.scale
      if (part.kind === 'body') {
        partScale.set(scale, scale, scale)
        partPos.set(member.x, 0.45 + audiencePose.bob, member.z)
        Quaternion.RotationYawPitchRollToRef(member.yaw, 0, audiencePose.sway, partQuat)
      } else if (part.kind === 'head') {
        partScale.set(scale, scale, scale)
        partPos.set(member.x, 1.02 + audiencePose.bob, member.z)
        Quaternion.RotationYawPitchRollToRef(member.yaw, audiencePose.sway * 0.35, 0, partQuat)
      } else {
        const hand = 0.27
        partScale.set(scale, scale, scale)
        partPos.set(member.x + Math.sin(member.yaw + 0.55) * hand, 0.98 + audiencePose.bob + audiencePose.stick * 0.12,
          member.z + Math.cos(member.yaw + 0.55) * hand)
        Quaternion.RotationYawPitchRollToRef(member.yaw, 0, audiencePose.stick, partQuat)
      }
      Matrix.ComposeToRef(partScale, partQuat, partPos, partMatrix)
      partMatrix.copyToArray(part.matrices, i * 16)
    }
    part.mesh.thinInstanceBufferUpdated('matrix')
  }
}

export function applyConcertFireworks(fireworks: readonly ConcertFirework[], now: number, mode: ConcertMode, reduced: boolean) {
  for (let f = 0; f < fireworks.length; f++) {
    const firework = fireworks[f]!
    if (!firework.mesh.isEnabled()) continue
    const alpha = concertFireworkAlpha(now, mode, reduced)
    firework.material.alpha = alpha
    if (alpha <= 0) continue
    const sparks = firework.matrices.length / 16
    for (let i = 0; i < sparks; i++) {
      fillFireworkSpark(fireworkPose, now, i, mode, reduced)
      const scale = fireworkPose.scale
      fireworkScale.set(scale, scale, scale)
      fireworkPos.set(fireworkPose.x, fireworkPose.y, fireworkPose.z)
      Matrix.ComposeToRef(fireworkScale, fireworkQuat, fireworkPos, partMatrix)
      partMatrix.copyToArray(firework.matrices, i * 16)
    }
    firework.mesh.thinInstanceBufferUpdated('matrix')
  }
}

export function applyConcertPose(rig: ConcertSingerRig, leds: readonly ConcertLed[], beams: readonly ConcertBeam[],
  audience: readonly ConcertAudiencePart[], fireworks: readonly ConcertFirework[], now: number, mode: ConcertMode, reduced: boolean) {
  applyConcertSinger(rig, now, mode, reduced)
  applyConcertLeds(leds, now, mode, reduced)
  applyConcertBeams(beams, now, mode, reduced)
  applyConcertAudience(audience, now, mode, reduced)
  applyConcertFireworks(fireworks, now, mode, reduced)
}
