import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { describe, expect, it } from 'vitest'
import { makeGeometry } from './geometry'
import { createKamehamehaBeam } from './kamehamehaBeam'
import { hideKamehamehaBeam, stepKamehamehaBeam } from './kamehamehaBeam.hot'
import { KAME_BEAM_DURATION } from './kamehamehaTimeline'

describe('kamehamehaBeam', () => {
  it('constructs with zero textures, animates cleanly, hides at bounds, and disposes', () => {
    const engine = new NullEngine()
    const scene = new Scene(engine)
    const geometry = makeGeometry(scene)
    const effect = createKamehamehaBeam(scene, geometry)

    expect(effect.shaftCoreMat.emissiveTexture).toBeNull()
    expect(effect.shaftSheathOuterMat.opacityFresnelParameters?.isEnabled).toBe(true)
    expect(effect.headAuraOuterMat.opacityFresnelParameters?.isEnabled).toBe(true)

    // At t = 0 everything is hidden.
    stepKamehamehaBeam(effect, 0, KAME_BEAM_DURATION, false)
    expect(effect.headCore.isEnabled()).toBe(false)
    expect(effect.shaftCore.isEnabled()).toBe(false)
    expect(effect.flareOuter.isEnabled()).toBe(false)
    expect(effect.sparks.every((s) => !s.isEnabled())).toBe(true)

    // Ease-in: beam shoots forward with narrower width.
    stepKamehamehaBeam(effect, 0.06 * KAME_BEAM_DURATION, KAME_BEAM_DURATION, false)
    expect(effect.headCore.isEnabled()).toBe(true)
    expect(effect.shaftCore.isEnabled()).toBe(true)
    expect(effect.ribbonsCyan.isEnabled()).toBe(true)
    expect(effect.shaftCore.position.z).toBe(0)
    const earlyWidth = effect.shaftSheathInner.scaling.x

    // Hold peak surge: wider roaring beam and active compact muzzle crown.
    let peakWidth = earlyWidth
    for (let i = 24; i < 72; i++) {
      stepKamehamehaBeam(effect, (i / 100) * KAME_BEAM_DURATION, KAME_BEAM_DURATION, false)
      peakWidth = Math.max(peakWidth, effect.shaftSheathInner.scaling.x)
    }
    expect(peakWidth).toBeGreaterThan(earlyWidth * 2)
    expect(effect.flareMid.isEnabled()).toBe(true)
    expect(effect.sparks.some((s) => s.isEnabled())).toBe(true)

    // Shatter moment (~79%): beam already visibly pinched thin while crown flares.
    stepKamehamehaBeam(effect, 0.79 * KAME_BEAM_DURATION, KAME_BEAM_DURATION, false)
    expect(effect.shaftSheathInner.scaling.x).toBeLessThan(peakWidth * 0.5)
    expect(effect.flareOuter.isEnabled()).toBe(true)

    // Ease-out detach: origin gap opens and beam narrows.
    stepKamehamehaBeam(effect, 0.92 * KAME_BEAM_DURATION, KAME_BEAM_DURATION, false)
    expect(effect.shaftCore.position.z).toBeGreaterThan(0.25)
    expect(effect.shaftSheathInner.scaling.x).toBeLessThan(peakWidth * 0.2)

    // Clean hide at t >= duration.
    stepKamehamehaBeam(effect, KAME_BEAM_DURATION, KAME_BEAM_DURATION, false)
    expect(effect.headCore.isEnabled()).toBe(false)
    expect(effect.shaftCore.isEnabled()).toBe(false)
    expect(effect.shaftAuraOuter.isEnabled()).toBe(false)
    expect(effect.flareInner.isEnabled()).toBe(false)
    expect(effect.sparks.every((s) => !s.isEnabled())).toBe(true)

    // Explicit hide helper.
    stepKamehamehaBeam(effect, 0.5 * KAME_BEAM_DURATION, KAME_BEAM_DURATION, true)
    expect(effect.shaftCore.isEnabled()).toBe(true)
    hideKamehamehaBeam(effect)
    expect(effect.shaftCore.isEnabled()).toBe(false)
    expect(effect.headCoreMat.opacityFresnelParameters?.rightColor.r).toBe(0)

    effect.root.dispose()
    expect(effect.root.isDisposed()).toBe(true)
    scene.dispose()
    engine.dispose()
  })

  it('clamps shaft, wisps, and sparks at obstacles, shows impact flare, and hides cleanly in tail', () => {
    const engine = new NullEngine()
    const scene = new Scene(engine)
    const geometry = makeGeometry(scene)
    const effect = createKamehamehaBeam(scene, geometry)
    const maxLen = 10 / 0.56
    const stopLen = 3.2 / 0.56

    // Early ease-in before reaching stopLen: impact flare stays hidden.
    stepKamehamehaBeam(effect, 0.02 * KAME_BEAM_DURATION, KAME_BEAM_DURATION, false, maxLen, stopLen)
    expect(effect.impactCore.isEnabled()).toBe(false)
    expect(effect.impactAura.isEnabled()).toBe(false)

    // Hold phase: clamped cleanly at stopLen with impact flare active.
    stepKamehamehaBeam(effect, 0.5 * KAME_BEAM_DURATION, KAME_BEAM_DURATION, false, maxLen, stopLen)
    expect(effect.shaftCore.isEnabled()).toBe(true)
    expect(effect.shaftCore.scaling.z).toBeCloseTo(stopLen, 3)
    expect(effect.shaftAuraOuter.scaling.z).toBeCloseTo(stopLen, 3)
    expect(effect.wispsForward.scaling.z * 0.96).toBeLessThanOrEqual(stopLen + 0.001)
    for (const spark of effect.sparks) {
      if (spark.isEnabled()) expect(spark.position.z + spark.scaling.z * 0.5).toBeLessThanOrEqual(stopLen + 0.001)
    }
    expect(effect.impactCore.isEnabled()).toBe(true)
    expect(effect.impactAura.isEnabled()).toBe(true)
    expect(effect.impactCore.position.z + effect.impactCore.scaling.z * 0.21).toBeCloseTo(stopLen, 3)
    expect(effect.impactAura.position.z + effect.impactAura.scaling.z * 0.41).toBeCloseTo(stopLen, 3)
    expect(effect.headCore.scaling.z * 0.14).toBeLessThanOrEqual(stopLen + 0.001)
    expect(effect.headAuraOuter.scaling.z * 0.39).toBeLessThanOrEqual(stopLen + 0.001)
    expect(effect.impactCoreMat.opacityFresnelParameters?.rightColor.r).toBeGreaterThan(0.8)

    // Detached tail where gapZ >= stopLen: shaft and impact hide so nothing pokes past the obstacle.
    stepKamehamehaBeam(effect, 0.96 * KAME_BEAM_DURATION, KAME_BEAM_DURATION, false, maxLen, 1.0)
    expect(effect.shaftCore.isEnabled()).toBe(false)
    expect(effect.impactCore.isEnabled()).toBe(false)
    expect(effect.impactAura.isEnabled()).toBe(false)

    hideKamehamehaBeam(effect)
    expect(effect.impactCore.isEnabled()).toBe(false)
    expect(effect.impactAura.isEnabled()).toBe(false)
    expect(effect.impactCoreMat.opacityFresnelParameters?.rightColor.r).toBe(0)
    expect(effect.impactAuraMat.opacityFresnelParameters?.rightColor.r).toBe(0)

    effect.root.dispose()
    expect(effect.impactCore.isDisposed()).toBe(true)
    expect(effect.impactAura.isDisposed()).toBe(true)
    scene.dispose()
    engine.dispose()
  })
})
