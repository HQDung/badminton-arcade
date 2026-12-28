import {
  KAME_AURA_ALPHA,
  KAME_AURA_WIDTH,
  KAME_BEAM_ALPHA,
  KAME_CORE_WIDTH,
  KAME_FLARE_ALPHA,
  KAME_FLARE_SCALE,
  KAME_FLARE_SPREAD,
  KAME_HEAD_ALPHA,
  KAME_HEAD_SCALE,
  KAME_LENGTH,
  KAME_ORIGIN_GAP,
  KAME_SAMPLE_COUNT,
  KAME_SHEATH_WIDTH,
  KAME_SPARK_ALPHA,
  KAME_WIDTH,
  sampleKamehamehaInto,
} from './kamehamehaTimeline'
import { KAME_DEFAULT_MAX_LENGTH, KAME_SPARK_COUNT, type KamehamehaBeamEffect } from './kamehamehaBeam'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'

const sample = new Float64Array(KAME_SAMPLE_COUNT)

function setFresnelAlpha(mat: StandardMaterial, alpha: number): void {
  const value = alpha <= 0 ? 0 : alpha >= 1 ? 1 : alpha
  const fresnel = mat.opacityFresnelParameters
  if (fresnel) {
    fresnel.rightColor.set(value, value, value)
  } else {
    mat.alpha = value
  }
}

export function hideKamehamehaBeam(effect: KamehamehaBeamEffect): void {
  effect.headCore.setEnabled(false)
  effect.headRim.setEnabled(false)
  effect.headAuraInner.setEnabled(false)
  effect.headAuraOuter.setEnabled(false)
  effect.shaftCore.setEnabled(false)
  effect.shaftSheathInner.setEnabled(false)
  effect.shaftSheathOuter.setEnabled(false)
  effect.shaftAuraInner.setEnabled(false)
  effect.shaftAuraOuter.setEnabled(false)
  effect.ribbonsCyan.setEnabled(false)
  effect.ribbonsWhite.setEnabled(false)
  effect.flareInner.setEnabled(false)
  effect.flareMid.setEnabled(false)
  effect.flareOuter.setEnabled(false)
  effect.wispsForward.setEnabled(false)
  effect.impactCore.setEnabled(false)
  effect.impactAura.setEnabled(false)

  setFresnelAlpha(effect.headCoreMat, 0)
  setFresnelAlpha(effect.headRimMat, 0)
  setFresnelAlpha(effect.headAuraInnerMat, 0)
  setFresnelAlpha(effect.headAuraOuterMat, 0)
  setFresnelAlpha(effect.shaftCoreMat, 0)
  setFresnelAlpha(effect.shaftSheathInnerMat, 0)
  setFresnelAlpha(effect.shaftSheathOuterMat, 0)
  setFresnelAlpha(effect.shaftAuraInnerMat, 0)
  setFresnelAlpha(effect.shaftAuraOuterMat, 0)
  setFresnelAlpha(effect.ribbonsCyanMat, 0)
  setFresnelAlpha(effect.ribbonsWhiteMat, 0)
  setFresnelAlpha(effect.flareInnerMat, 0)
  setFresnelAlpha(effect.flareMidMat, 0)
  setFresnelAlpha(effect.flareOuterMat, 0)
  setFresnelAlpha(effect.wispsForwardMat, 0)
  setFresnelAlpha(effect.impactCoreMat, 0)
  setFresnelAlpha(effect.impactAuraMat, 0)

  for (let i = 0; i < KAME_SPARK_COUNT; i++) {
    effect.sparks[i].setEnabled(false)
    effect.sparkMats[i].alpha = 0
  }
}

export function stepKamehamehaBeam(
  effect: KamehamehaBeamEffect,
  elapsed: number,
  duration: number,
  reduced: boolean,
  maxLength = KAME_DEFAULT_MAX_LENGTH,
  stopLength = maxLength,
): void {
  sampleKamehamehaInto(elapsed, duration, reduced, sample)

  const beamAlpha = sample[KAME_BEAM_ALPHA]
  const auraAlpha = sample[KAME_AURA_ALPHA]
  const headAlpha = sample[KAME_HEAD_ALPHA]
  const flareAlpha = sample[KAME_FLARE_ALPHA]
  const sparkAlpha = sample[KAME_SPARK_ALPHA]

  if (beamAlpha <= 0.0005 && auraAlpha <= 0.0005 && headAlpha <= 0.0005 && flareAlpha <= 0.0005 && sparkAlpha <= 0.0005) {
    hideKamehamehaBeam(effect)
    return
  }

  const width = sample[KAME_WIDTH]
  const coreWidth = sample[KAME_CORE_WIDTH]
  const sheathWidth = sample[KAME_SHEATH_WIDTH]
  const auraWidth = sample[KAME_AURA_WIDTH]
  const lengthNorm = sample[KAME_LENGTH]
  const originGap = sample[KAME_ORIGIN_GAP]
  const headScale = sample[KAME_HEAD_SCALE]
  const flareScale = sample[KAME_FLARE_SCALE]
  const flareSpread = sample[KAME_FLARE_SPREAD]

  const safeMax = maxLength > 0 ? maxLength : KAME_DEFAULT_MAX_LENGTH
  const safeStop = stopLength < 0 ? 0 : stopLength
  const gapZ = originGap * safeMax
  const desiredEnd = safeMax * lengthNorm
  const endZ = desiredEnd < safeStop ? desiredEnd : safeStop
  const hitObstacle = safeStop < safeMax - 0.001 && desiredEnd >= safeStop
  const remaining = endZ - gapZ
  const spanOn = remaining > 0.02
  const activeLen = spanOn ? remaining : 0

  // 4 concentric feathered spheres for the blazing spherical muzzle head.
  const headOn = headAlpha > 0.001 && headScale > 0.01
  effect.headCore.setEnabled(headOn)
  effect.headRim.setEnabled(headOn)
  effect.headAuraInner.setEnabled(headOn)
  effect.headAuraOuter.setEnabled(headOn)
  const isClipped = safeStop < safeMax - 0.001
  if (headOn) {
    const coreZ = headScale * 1.12
    const rimZ = headScale * 1.18
    const innerZ = headScale * 1.24
    const outerZ = headScale * 1.28
    const cCoreZ = isClipped ? (coreZ < safeStop / 0.14 ? coreZ : safeStop / 0.14) : coreZ
    const cRimZ = isClipped ? (rimZ < safeStop / 0.21 ? rimZ : safeStop / 0.21) : rimZ
    const cInnerZ = isClipped ? (innerZ < safeStop / 0.28 ? innerZ : safeStop / 0.28) : innerZ
    const cOuterZ = isClipped ? (outerZ < safeStop / 0.39 ? outerZ : safeStop / 0.39) : outerZ

    const coreOn = !isClipped || cCoreZ > 0.05
    const rimOn = !isClipped || cRimZ > 0.05
    const innerOn = !isClipped || cInnerZ > 0.05
    const outerOn = !isClipped || cOuterZ > 0.05
    effect.headCore.setEnabled(coreOn)
    effect.headRim.setEnabled(rimOn)
    effect.headAuraInner.setEnabled(innerOn)
    effect.headAuraOuter.setEnabled(outerOn)

    effect.headCore.scaling.set(headScale * 0.94, headScale * 0.94, cCoreZ > 0.01 ? cCoreZ : 0.01)
    effect.headRim.scaling.set(headScale * 1.0, headScale * 1.0, cRimZ > 0.01 ? cRimZ : 0.01)
    effect.headAuraInner.scaling.set(headScale * 1.04, headScale * 1.04, cInnerZ > 0.01 ? cInnerZ : 0.01)
    effect.headAuraOuter.scaling.set(headScale * 1.08, headScale * 1.08, cOuterZ > 0.01 ? cOuterZ : 0.01)
    setFresnelAlpha(effect.headCoreMat, coreOn ? headAlpha * 1.0 : 0)
    setFresnelAlpha(effect.headRimMat, rimOn ? headAlpha * 0.88 : 0)
    setFresnelAlpha(effect.headAuraInnerMat, innerOn ? headAlpha * 0.62 : 0)
    setFresnelAlpha(effect.headAuraOuterMat, outerOn ? headAlpha * 0.34 : 0)
  }

  // Smooth high-tessellation longitudinal shaft tubes + twisting plasma ribbons.
  const shaftOn = beamAlpha > 0.001 && lengthNorm > 0.002 && width > 0.004 && spanOn
  const auraOn = auraAlpha > 0.001 && lengthNorm > 0.002 && width > 0.004 && spanOn
  effect.shaftCore.setEnabled(shaftOn)
  effect.shaftSheathInner.setEnabled(shaftOn)
  effect.shaftSheathOuter.setEnabled(shaftOn)
  effect.ribbonsCyan.setEnabled(shaftOn)
  effect.ribbonsWhite.setEnabled(shaftOn)
  effect.shaftAuraInner.setEnabled(auraOn)
  effect.shaftAuraOuter.setEnabled(auraOn)

  if (shaftOn) {
    effect.shaftCore.position.z = gapZ
    effect.shaftSheathInner.position.z = gapZ
    effect.shaftSheathOuter.position.z = gapZ
    effect.ribbonsCyan.position.z = gapZ
    effect.ribbonsWhite.position.z = gapZ

    effect.shaftCore.scaling.set(coreWidth, coreWidth, activeLen)
    effect.shaftSheathInner.scaling.set(sheathWidth * 0.94, sheathWidth * 0.94, activeLen)
    effect.shaftSheathOuter.scaling.set(sheathWidth * 1.04, sheathWidth * 1.04, activeLen)
    effect.ribbonsCyan.scaling.set(sheathWidth, sheathWidth, activeLen)
    effect.ribbonsWhite.scaling.set(coreWidth * 1.08, coreWidth * 1.08, activeLen)

    effect.shaftSheathInner.rotation.z = reduced ? 0 : elapsed * 3.2
    effect.shaftSheathOuter.rotation.z = reduced ? 0.4 : -elapsed * 2.4
    effect.ribbonsCyan.rotation.z = reduced ? 0 : elapsed * 5.8
    effect.ribbonsWhite.rotation.z = reduced ? 0.7 : -elapsed * 7.2

    setFresnelAlpha(effect.shaftCoreMat, beamAlpha * 1.0)
    setFresnelAlpha(effect.shaftSheathInnerMat, beamAlpha * 0.82)
    setFresnelAlpha(effect.shaftSheathOuterMat, beamAlpha * 0.68)
    setFresnelAlpha(effect.ribbonsCyanMat, beamAlpha * 0.72)
    setFresnelAlpha(effect.ribbonsWhiteMat, beamAlpha * 0.66)
  }

  if (auraOn) {
    effect.shaftAuraInner.position.z = gapZ
    effect.shaftAuraOuter.position.z = gapZ
    effect.shaftAuraInner.scaling.set(auraWidth * 0.96, auraWidth * 0.96, activeLen)
    effect.shaftAuraOuter.scaling.set(auraWidth * 1.08, auraWidth * 1.08, activeLen)
    effect.shaftAuraInner.rotation.z = reduced ? 0 : elapsed * 1.3
    effect.shaftAuraOuter.rotation.z = reduced ? 0.25 : -elapsed * 0.95

    setFresnelAlpha(effect.shaftAuraInnerMat, auraAlpha * 0.64)
    setFresnelAlpha(effect.shaftAuraOuterMat, auraAlpha * 0.34)
  }

  // Compact 3D swept-back comet crown spikes + forward side wisps.
  const flareMaxZ = isClipped ? (safeStop > 0.01 ? safeStop / 0.06 : 0) : Infinity
  const flareCapOn = !isClipped || flareMaxZ > 0.05
  const flareOn = flareAlpha > 0.001 && flareScale > 0.01 && flareCapOn
  effect.flareInner.setEnabled(flareOn)
  effect.flareMid.setEnabled(flareOn)
  effect.flareOuter.setEnabled(flareOn)
  const wispLimit = endZ > 0 ? endZ / 0.96 : 0
  const wispLen = lengthNorm < wispLimit ? lengthNorm : wispLimit
  effect.wispsForward.setEnabled(flareOn && wispLen > 0.05)
  if (flareOn) {
    const radialBoost = 1 + flareSpread * 0.42
    const innerR = flareScale * (0.9 + flareSpread * 0.26)
    const midR = flareScale * radialBoost
    const outerR = flareScale * (radialBoost * 1.08)
    const sweepZ = flareScale * (0.92 + width * 0.14)
    const innerZ = sweepZ * 0.95 < flareMaxZ ? sweepZ * 0.95 : flareMaxZ
    const midZ = sweepZ * 1.04 < flareMaxZ ? sweepZ * 1.04 : flareMaxZ
    const outerZ = sweepZ * 1.1 < flareMaxZ ? sweepZ * 1.1 : flareMaxZ

    effect.flareInner.scaling.set(innerR, innerR, innerZ)
    effect.flareMid.scaling.set(midR, midR, midZ)
    effect.flareOuter.scaling.set(outerR, outerR, outerZ)
    effect.wispsForward.scaling.set(width * 0.8 + flareSpread * 0.22, width * 0.8 + flareSpread * 0.22, wispLen)

    effect.flareInner.rotation.z = reduced ? 0 : elapsed * 1.5
    effect.flareMid.rotation.z = reduced ? 0.2 : -elapsed * 1.15
    effect.flareOuter.rotation.z = reduced ? 0.45 : elapsed * 0.72
    effect.wispsForward.rotation.z = reduced ? 0 : elapsed * 1.8

    setFresnelAlpha(effect.flareInnerMat, flareAlpha * 0.94)
    setFresnelAlpha(effect.flareMidMat, flareAlpha * 0.88)
    setFresnelAlpha(effect.flareOuterMat, flareAlpha * 0.78)
    setFresnelAlpha(effect.wispsForwardMat, flareAlpha * beamAlpha * 0.56)
  }

  // Dramatic wall/obstacle impact flare clamped flush behind the hit face so it never punches through thin walls.
  const impactOn = hitObstacle && beamAlpha > 0.001 && spanOn
  effect.impactCore.setEnabled(impactOn)
  effect.impactAura.setEnabled(impactOn)
  if (impactOn) {
    const pulse = reduced ? 1 : 0.92 + 0.14 * Math.sin(elapsed * 28)
    const coreS = (0.55 + width * 0.72) * pulse
    const auraS = (0.72 + width * 1.05) * pulse
    const coreZ = coreS * 0.65
    const auraZ = auraS * 0.72
    const cCoreZ = coreZ * 0.21 > safeStop ? safeStop / 0.21 : coreZ
    const cAuraZ = auraZ * 0.41 > safeStop ? safeStop / 0.41 : auraZ
    effect.impactCore.position.set(0, 0, safeStop - cCoreZ * 0.21)
    effect.impactAura.position.set(0, 0, safeStop - cAuraZ * 0.41)
    effect.impactCore.scaling.set(coreS, coreS, cCoreZ > 0.01 ? cCoreZ : 0.01)
    effect.impactAura.scaling.set(auraS, auraS, cAuraZ > 0.01 ? cAuraZ : 0.01)
    setFresnelAlpha(effect.impactCoreMat, beamAlpha * 0.98)
    setFresnelAlpha(effect.impactAuraMat, beamAlpha * 0.76)
  } else {
    setFresnelAlpha(effect.impactCoreMat, 0)
    setFresnelAlpha(effect.impactAuraMat, 0)
  }

  // Clearly visible glowing orb spark motes streaming forward and lingering during fade.
  const sparkOn = sparkAlpha > 0.001
  for (let i = 0; i < KAME_SPARK_COUNT; i++) {
    const spark = effect.sparks[i]
    const mat = effect.sparkMats[i]
    if (!sparkOn || endZ <= 0.02) {
      spark.setEnabled(false)
      mat.alpha = 0
      continue
    }
    const speed = effect.sparkSpeeds[i]
    const progress = (effect.sparkOffsets[i] + elapsed * speed * (reduced ? 0.25 : 0.78)) % 1
    const size = effect.sparkSizes[i] * (0.85 + width * 0.35) * (1 - progress * 0.25)
    const sparkMaxZ = endZ - size * 0.5
    if (sparkMaxZ <= 0.02) {
      spark.setEnabled(false)
      mat.alpha = 0
      continue
    }
    const rawZ = progress * (activeLen + gapZ)
    const zPos = rawZ < sparkMaxZ ? rawZ : sparkMaxZ
    const spreadOut = 0.78 + progress * 0.75 + originGap * 1.8
    const radius = effect.sparkRadii[i] * (width * 0.55 + 0.52) * spreadOut
    const angle = effect.sparkAngles[i] + (reduced ? 0 : elapsed * (0.48 + (i % 3) * 0.2))
    const twinkle = reduced ? 0.9 : 0.62 + 0.38 * Math.sin(elapsed * 10.5 + i * 2.1)
    const edgeFade = progress < 0.06 ? progress / 0.06 : progress > 0.86 ? (1 - progress) / 0.14 : 1

    spark.setEnabled(true)
    spark.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, zPos)
    spark.scaling.set(size, size, size)
    mat.alpha = sparkAlpha * twinkle * edgeFade * 0.95
  }
}

/**
 * Per-frame preview stepper (zero allocations). Advances elapsed when playing,
 * handles loop vs single-shot completion, steps the beam, and returns the new elapsed.
 */
export function stepKamehamehaPreview(
  effect: KamehamehaBeamEffect,
  elapsed: number,
  dt: number,
  duration: number,
  playing: boolean,
  loop: boolean,
  reduced: boolean,
  maxLength = KAME_DEFAULT_MAX_LENGTH,
): number {
  let next = elapsed
  if (playing) {
    next += dt
    if (next >= duration) {
      next = loop ? next % duration : duration
    }
  }
  stepKamehamehaBeam(effect, next, duration, reduced, maxLength)
  return next
}
