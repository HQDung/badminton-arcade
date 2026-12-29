// Zero-allocation per-frame animation & camera update for "Đấm vào mồm" (Jawbreaker Ring).
// Enforced by src/hot.test.ts: no allocations inside any function.
import type { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { ring } from '../../../boxingLayout'
import { MAX_CHARGE_SEC, PUNCH_ACTIVE_SEC, type BoxingMatch } from '../gameplay/boxingRules'

export type FighterRig = {
  root: TransformNode
  body: TransformNode
  leftArm: TransformNode
  rightArm: TransformNode
  ringMark: Mesh
  chargeRing: Mesh
}

export type BoxingCameraState = {
  targetX: number
  targetY: number
  targetZ: number
  shakeSec: number
  shakeMag: number
  time: number
}

const DECK_Y = ring.deckY

/** Updates every fighter's 3D transform, punch swing, charge wobble, KO tumble, and camera framing. Zero allocations. */
export function stepBoxingVisuals(
  match: BoxingMatch,
  rigs: readonly FighterRig[],
  localIndex: number,
  camera: ArcRotateCamera,
  camState: BoxingCameraState,
  dt: number,
): void {
  camState.time += dt
  const t = camState.time
  const count = Math.min(match.fighters.length, rigs.length)

  if (match.lastHitPower > 7) {
    const mag = Math.min(0.45, (match.lastHitPower - 6) * 0.025)
    if (mag > camState.shakeMag) {
      camState.shakeMag = mag
      camState.shakeSec = 0.18
    }
  }
  if (match.lastKoVictim >= 0) {
    camState.shakeMag = 0.52
    camState.shakeSec = 0.28
  }

  for (let i = 0; i < count; i++) {
    const f = match.fighters[i]
    const rig = rigs[i]
    const speed = Math.hypot(f.vx, f.vz)
    const bob = f.alive && f.y <= 0.02 && speed > 0.4 ? Math.abs(Math.sin(t * 14 + i)) * 0.09 : 0

    rig.root.position.set(f.x, DECK_Y + f.y + bob, f.z)
    rig.root.rotation.y = f.yaw

    // Body lean, hitstun recoil, charge crouch, or KO tumble
    if (!f.alive) {
      rig.body.rotation.x = Math.min(Math.PI * 0.5, (match.elapsedSec - f.eliminatedAtSec) * 4.2)
      rig.body.rotation.z = Math.sin(t * 8 + i) * 0.25
    } else if (f.stunSec > 0) {
      rig.body.rotation.x = -0.32
      rig.body.rotation.z = Math.sin(t * 42) * 0.14
    } else if (f.chargeSec > 0) {
      const c = Math.min(1, f.chargeSec / MAX_CHARGE_SEC)
      rig.body.rotation.x = 0.15 * c
      rig.body.rotation.z = Math.sin(t * 36) * 0.07 * c
    } else {
      rig.body.rotation.x = Math.min(0.18, speed * 0.025)
      rig.body.rotation.z = 0
    }

    // Articulated arm swings (never stretch scaling.y; rotate shoulders cleanly)
    if (f.punchActiveSec > 0) {
      const p = 1 - f.punchActiveSec / PUNCH_ACTIVE_SEC
      const thrust = Math.sin(p * Math.PI)
      rig.rightArm.rotation.x = -1.45 * thrust
      rig.leftArm.rotation.x = 0.45 * thrust
    } else if (f.chargeSec > 0) {
      const c = Math.min(1, f.chargeSec / MAX_CHARGE_SEC)
      rig.rightArm.rotation.x = 0.95 * c
      rig.leftArm.rotation.x = -0.75 * c
    } else {
      const guardWave = Math.sin(t * 6 + i * 1.3) * 0.12
      rig.rightArm.rotation.x = -0.85 + guardWave
      rig.leftArm.rotation.x = -0.95 - guardWave
    }

    // Local player ground ring & charge telegraph ring
    rig.ringMark.isVisible = f.alive && i === localIndex
    if (f.alive && f.chargeSec > 0.06) {
      const s = 0.65 + (f.chargeSec / MAX_CHARGE_SEC) * 0.95
      rig.chargeRing.isVisible = true
      rig.chargeRing.scaling.set(s, 1, s)
    } else {
      rig.chargeRing.isVisible = false
    }
  }

  // Smooth camera tracking biased toward the local alive player while keeping the ring readable
  let focusX = 0
  let focusZ = 0
  if (localIndex >= 0 && localIndex < count && match.fighters[localIndex].alive) {
    focusX = match.fighters[localIndex].x * 0.42
    focusZ = match.fighters[localIndex].z * 0.42
  }
  const lerp = Math.min(1, dt * 6)
  camState.targetX += (focusX - camState.targetX) * lerp
  camState.targetZ += (focusZ - camState.targetZ) * lerp
  camState.targetY = DECK_Y + 0.9

  let shakeX = 0
  let shakeY = 0
  if (camState.shakeSec > 0) {
    camState.shakeSec = Math.max(0, camState.shakeSec - dt)
    const decay = camState.shakeSec / 0.25
    shakeX = Math.sin(t * 67) * camState.shakeMag * decay
    shakeY = Math.cos(t * 53) * camState.shakeMag * decay * 0.7
  } else {
    camState.shakeMag = 0
  }

  camera.target.set(camState.targetX + shakeX, camState.targetY + shakeY, camState.targetZ)
}
