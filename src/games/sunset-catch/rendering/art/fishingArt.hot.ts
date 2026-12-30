import { glint, mark } from './softPen.hot'
import { startSplash, type Splash } from '../fx/splash'
import { splashCrossed, updateSplash, drawSplash } from '../fx/splash.hot'
import { cannonCanvasAngle, cannonShiftX, cannonShiftY, carpetDiveTransitionMs, carpetHoverScale, carpetKnotLocalX, carpetKnotLocalY, carpetMissGagMs, carpetRollShake, craneShiftX, craneShiftY, catchLift, clipCarpetFish, drawCarpetAimThread, drawCarpetSleeve, drawCarpetWrapEffects, drawGullActor, drawGullFlightTrail, drawGullSplash, gullOrbitScale, gullOrbitVx, gullOrbitVy, gullOrbitX, gullOrbitY, gullTransitionDurationMs, rodBody, rodLine, rodEnd, rodLayout } from './rodArt.hot'
import { active, current, hasLuredFish, isBellStage, isFlagStage, isFloatLit, isFloatStage, isKeyOrbStage, isKnotStage, isLensStage, isPearlLit, isPearlStage, isPinActive, isPinPeak, isPinStage, isSinkerStage, pinFishLayerY, pinWarnMs } from '../../modes/voyage/voyage.hot'
import { drawBellRootsForeground, drawCoast, drawFloat } from './voyageArt.hot'
import type { Lagoon } from '../lagoon/lagoon'
import { actorCell, actorDrawWidth, renderLagoon } from '../lagoon/lagoon.hot'
import { swimWake, lightWater } from './pondArt.hot'
import { pondStages } from '../../modes/pond/pond.hot'
import type { PondLight } from '../lagoon/pondLight'
import { paintHarbour } from '../fx/voxelCatch.hot'
import { paintBlast, paintInk, danceFloor, rodThief } from './fishingShow.hot'
import { paintArcadeWeather, paintTide, paintUnderwaterWorld, paintWake } from '../fx/tide.hot'
import { fishPersonality } from '../../gameplay/fishPersonality'
import { bossWarning, bossWeakpointKind, celebrationMs, fishingAimTarget, fishingFightCue, fishingHeight, fishingLeadAngle, fishingRadius, fishingWidth, impactMs, isGiant, landingMs, lineLoad, phase5aBossAnchorX, rodX, rodY, waterline, weakpointX, weakpointY, diveMs, struggleMs, type FishingRun } from '../../gameplay/fishing.hot'
import type { Phase5aArt } from './phase5aArt'
import { paintShore, paintShoreSky, projectY, shoreArtScale, shoreProjectedX, shoreProjectedY, strokeLine, tensionBend, zoomShore, drawCatchPoseWater } from './fishingShoreArt.hot'
import { anchorCanvasX, anchorCanvasY, defaultBossLabels, defaultBossLabelsVi, drawBellPulse, drawBellTimer, drawFlagCharges, drawFlashTimer, drawFloatCharges, drawFloatVeil, drawGateTimer, drawKelpCurrent, drawKnotBadge, drawLensOverlay, drawMoonTimer, drawPearlTimer, drawPearlVeil, drawPinDeflectBurst, drawPinPlant, drawPinRejectFeedback, drawRainChannelLightning, drawRainChannelSky, drawSinkerIndicator, drawSplitQuotaBadge, drawTideCurrent, drawUnlockGuide, isRainChannelStage, phase5aLayers, sampleKelpCurrent, kelpLineSlack } from './fishingToolArt.hot'
import { drawDive, drawFightCueOverlay, drawFightingFish, drawSchoolFishPass, hookBlend, loaded, paintAtlasFish, paintCatchSparkles, paintGiant, paintSpot, paintSpout, paintVisitor, type FishingArt } from './fishingFishArt.hot'
import { craneUnlocked, drawFestivalReaction } from './fishingFestivalArt.hot'

export {
  pinDropMs,
  sampleKelpCurrent,
  kelpLineSlack,
  computePinPlantLayout,
} from './fishingToolArt.hot'
export {
  paintShoreSky,
  shoreArtScale,
  shoreProjectedX,
  shoreProjectedY,
  zoomShore,
  paintLayeredShoreDepth,
  catchPoseDurationMs,
  catchPoseReducedMs,
  catchPoseElapsed,
  catchFishAngleDeg,
  catchBodyBob,
  catchLowerOffset,
  anglerV7Pose,
  anglerV7Arm,
  anglerV7Reel,
  anglerV7Pivot,
  projectY,
  tensionBend,
  tensionPitch,
} from './fishingShoreArt.hot'
export { hookBlend, type FishingArt } from './fishingFishArt.hot'
export { drawFestivalPhoto } from './fishingFestivalArt.hot'

export function drawFishing(ctx: CanvasRenderingContext2D, backdrop: HTMLCanvasElement, run: FishingRun, reduced: boolean,
  skyScale: number, waterScale: number, sprites: HTMLImageElement | null, unit: number, art: FishingArt, shoreLift: number, pixelUnit: number,
  light: PondLight = null, ink: CanvasRenderingContext2D | null = null, cleared: Path2D | null = null, lagoon: Lagoon | null = null, coastAtlas: HTMLCanvasElement | null = null, gearImage = lagoon?.atlas, langVi = false, phase5a: Phase5aArt | null = null,
  bossLabels: readonly [string, string, string] = langVi ? defaultBossLabelsVi : defaultBossLabels, lowQuality = false, splash: Splash | null = null, aimTarget?: number) {
  const surface = waterline * skyScale
  const shore = loaded(art.shore) ? art.shore : null
  const fishArt = loaded(art.fish) ? art : null
  const depth = fishingHeight - waterline
  ctx.save()
  if (shoreLift) {
    ctx.fillStyle = '#795b8c'
    ctx.fillRect(0, 0, fishingWidth, shoreLift + 1)
    ctx.translate(0, shoreLift)
  }
  const biteAge = run.biteEffectMs ?? Infinity
  if (!reduced && biteAge < 150) {
    const strength = 3 * pixelUnit * (1 - biteAge / 150)
    ctx.translate(Math.sin(biteAge * .17) * strength, Math.cos(biteAge * .23) * strength)
  }
  const blastAge = run.motion - run.blastAt
  const impactAge = run.phase === 'splash' ? run.motion - run.feedbackAt - impactMs : blastAge
  const shakeMs = run.phase === 'splash' ? 220 : 300
  if (!reduced && impactAge >= 0 && impactAge < shakeMs) {
    const shake = 6 * (1 - impactAge / shakeMs)
    ctx.translate(-shake, shake * (Math.sin(impactAge / 14) - 1))
    ctx.scale(1 + shake / 320, 1 + shake / (surface + depth * waterScale) * 2)
  }
  const layers5a = phase5aLayers(run, phase5a)
  const has5aWater = Boolean(layers5a && layers5a.water.naturalWidth)
  const has5aSky = Boolean(layers5a && layers5a.sky.naturalWidth)
  if (shore && !has5aSky) paintShoreSky(ctx, skyScale, shoreLift)
  ctx.imageSmoothingEnabled = true
  if (has5aWater && layers5a) {
    ctx.drawImage(layers5a.water, 0, surface, fishingWidth, depth * waterScale)
    if (layers5a.underwater.naturalWidth) ctx.drawImage(layers5a.underwater, 0, surface, fishingWidth, depth * waterScale)
    if (layers5a.bottom.naturalWidth) ctx.drawImage(layers5a.bottom, 0, surface, fishingWidth, depth * waterScale)
    const fxImg = !reduced && Math.floor(run.motion / 450) % 2 ? layers5a.effect1 : layers5a.effect0
    if (fxImg.naturalWidth) ctx.drawImage(fxImg, 0, surface, fishingWidth, depth * waterScale)
  } else {
    if (loaded(art.sea)) ctx.drawImage(art.sea, 0, surface, fishingWidth, depth * waterScale)
    else ctx.drawImage(backdrop, 0, waterline, fishingWidth, depth, 0, surface, fishingWidth, depth * waterScale)
    if (!shore) ctx.drawImage(backdrop, 0, 0, fishingWidth, waterline, 0, 0, fishingWidth, surface)
  }
  const time = reduced ? 0 : run.motion / 1000
  const kelpPinStage = isPinStage(run.stage)
  const pearlStage = isPearlStage(run.stage)
  const floatStage = isFloatStage(run.stage)
  const keyOrbStage = isKeyOrbStage(run.stage)
  const bellStage = isBellStage(run.stage)
  const lensStage = isLensStage(run.stage)
  const knotStage = isKnotStage(run.stage)
  const sinkerStage = isSinkerStage(run.stage)
  const flagStage = isFlagStage(run.stage)
  const pearlLit = pearlStage && isPearlLit(run, run.motion)
  const floatLit = floatStage && isFloatLit(run, run.motion)
  const bellLit = bellStage && hasLuredFish(run, run.motion)
  const toolActive = run.voyage ? active(run.voyage, run.motion) : false
  const openGate82 = run.stage === 82 && Boolean(run.voyage && (run.voyage.gates[0] > run.motion || run.voyage.gates[1] > run.motion))
  // The foam is the only ambient horizontal motion on the pin lesson.
  const ambientTime = kelpPinStage ? 0 : time
  const kelpCurrent = sampleKelpCurrent(run, reduced)
  const actors = renderLagoon(lagoon, run, time, reduced)
  const sin = Math.sin(run.angle)
  const cos = Math.cos(run.angle)
  const frame = reduced ? 0 : Math.floor(run.motion / 180) % 2
  const cue = run.phase === 'fight' ? fishingFightCue(run) : null
  const load = reduced ? 0 : lineLoad(run, 38)
  const brace = reduced ? 0 : lineLoad(run, 115)
  const caughtProfile = fishPersonality(run, run.caught)
  const sweep = run.stage === 4 ? Math.sin(time * 8 + Math.sin(time * 4))
    : run.stage === 100 ? Math.sin(time * 5.2) * Math.cos(time * 2.1)
    : run.caught?.kind === 'whale' ? Math.sin(time * 4)
    : run.caught?.kind === 'tuna' ? Math.tanh(3 * Math.sin(time * 10))
    : run.caught ? Math.sin(time * (14 - 4 * caughtProfile.weight) + run.beats + caughtProfile.style * 0.7)
    : Math.sin(time * 15 + run.beats)
  const sway = cue ? sweep * load * 9 : 0
  const atlas = run.gear && gearImage
  const skin = atlas ? run.gear?.rodId ?? 0 : 0
  const rig = atlas ? rodLayout[skin] : undefined
  const drop = craneUnlocked(run) || skin ? 0 : 24 * load
  const mountY = ((rig?.originY ?? rodY) + drop) * skyScale
  let boom = 0
  if (skin === 1 && !reduced) {
    // The heavy boom follows the cable, then recoils as the fish dives away.
    boom = .22 * lineLoad(run, 82)
    if (run.voyage?.rehookUntil) {
      const age = run.motion - run.voyage.landingAt! + diveMs
      const free = Math.max(0, age - struggleMs)
      boom = free ? .2 * Math.exp(-free / 165) * Math.cos(free / 72)
        : .04 + Math.min(1, age / 260) * (.16 + .045 * Math.sin(age / 95))
    }
  }
  const animatedAngle = reduced ? 0 : (run.phase === 'celebrate' || (run.phase === 'done' && run.bossLanded)) ? run.angle - 0.14 - 0.08 * Math.sin(time * 9) : run.angle
  const cannonRecoil = skin === 6 && !reduced && run.phase !== 'aim' && run.motion >= run.castAt && run.motion - run.castAt < 340
    ? (run.motion - run.castAt) / 1000 : 0
  const cannonRot = skin === 6 ? cannonCanvasAngle(animatedAngle) : 0
  const rawTipX = rodX + (skin === 6 ? cannonShiftX(cannonRot, cannonRecoil || -1) : boom ? craneShiftX(boom) : 0)
  const rawTipY = mountY + (skin === 6 ? cannonShiftY(cannonRot, cannonRecoil || -1) : boom ? craneShiftY(boom) : 0) * skyScale
  const tipX = shoreProjectedX(rawTipX, skyScale)
  const tipY = shoreProjectedY(rawTipY, skyScale)
  const seated = rig?.seated && !(run.phase === 'rescue' && run.feedback === 'crab')
  const hand = skin === 2 || skin === 5
  const beam = skin === 4
  const resting = run.phase === 'aim' || run.phase === 'done'
  const age = run.motion - (run.hookedAt ?? run.motion)
  const extension = resting ? 0 : reduced ? 1 : Math.min(1, run.distance / (hand ? 65 : 24))
  const grip = run.caught ? (reduced ? 1 : Math.min(1, age / 125)) : hand ? 1 - extension : 0
  const blend = hookBlend(run)
  const visibleY = blend === 1 ? run.hookY : run.settleY! + (run.hookY - run.settleY!) * blend
  let hookX = (blend === 1 ? run.hookX : run.settleX! + (run.hookX - run.settleX!) * blend) + sway
  let hookY = projectY(visibleY, skyScale, waterScale)
  let wriggle = 0
  // The hooked fish keeps its contact coordinates while the simulation reels.
  // Hold it there briefly, then converge on the same landing tick as the plain rod.
  if (hand && !run.caught && run.distance < 28) {
    // Start at the parked wrist rather than snapping back to the launcher on tap.
    hookX = rodX + sin * 28
    hookY = projectY(rodY + cos * 28, skyScale, waterScale)
  }
  if ((beam || hand || skin === 8) && !reduced && run.caught && run.phase === 'reel') {
    const fish = run.caught
    const start = Math.hypot(fish.x - rodX, fish.y - rodY)
    const progress = 1 - run.distance / Math.max(1, start)
    const lift = catchLift(progress, beam ? .34 : skin === 8 ? .26 : .16)
    hookX = fish.x + (rodX - fish.x) * lift
    const y = projectY(fish.y, skyScale, waterScale)
    hookY = y + (tipY - y) * lift
    if (beam) {
      wriggle = Math.sin(age * .056) * (1 - lift)
      hookX += wriggle * 4 * unit
      hookY += Math.sin(age * .043) * (1 - lift) * 2 * unit
    }
  }
  if (!reduced && run.phase === 'land') {
    const lp = Math.max(0, Math.min(1, (run.motion - run.landAt) / landingMs))
    const weight = caughtProfile.weight
    // Brief wind-up dip, then a weighted breach out of the water and smooth settle to the celebrate anchor.
    const dip = lp < 0.18 ? Math.sin(lp / 0.18 * Math.PI) * 14 * weight * unit : 0
    const arc = lp >= 0.18 ? Math.sin(Math.PI * (lp - 0.18) / 0.82) : 0
    const settle = lp > 0.55 ? (lp - 0.55) / 0.45 : 0
    hookX += arc * (run.caught?.direction ?? 1) * (22 + 12 * weight) * unit + 28 * unit * settle
    hookY = hookY + dip - arc * (32 + 24 * weight) * unit + (surface - 18 * unit - hookY) * settle
  }
  // Stop at the wrist or motor so the spring and cable never reel backwards.
  if (hand && run.caught) hookY = Math.max(hookY, tipY + (skin === 2 ? 34 : 28) * unit)
  if (splash && splashCrossed(splash, run.caught, hookY, surface)) {
    startSplash(splash, run.motion, run.seed, hookX, caughtProfile.weight, reduced)
  }
  let dashX = -999
  let dashY = -999
  let dashStrength = 0
  if (!reduced) {
    if (run.caught && (run.phase === 'fight' || run.phase === 'land')) {
      dashX = hookX
      dashY = hookY
      dashStrength = run.phase === 'land' ? 0.95 : Math.min(1, lineLoad(run, 0) * 0.9)
    } else if (run.runaway && run.phase === 'splash') {
      dashX = run.runaway.x
      dashY = projectY(run.runaway.y, skyScale, waterScale)
      dashStrength = 1
    } else if (run.voyage?.rehookUntil) {
      dashX = run.fish[0].x
      dashY = projectY(run.fish[0].y, skyScale, waterScale)
      dashStrength = 0.85
    } else {
      for (let i = 0; i < run.fish.length; i++) {
        const f = run.fish[i]
        if (f.readyAt === 0 && f.scatterAt !== undefined && run.motion - f.scatterAt < 650) {
          dashX = f.x
          dashY = projectY(f.y, skyScale, waterScale)
          dashStrength = 1 - (run.motion - f.scatterAt) / 650
          break
        }
      }
      if (dashStrength === 0 && run.fish[0] && isGiant(run.fish[0].kind) && run.fish[0].readyAt === 0) {
        dashX = run.fish[0].x
        dashY = projectY(run.fish[0].y, skyScale, waterScale)
        dashStrength = 0.45
      }
    }
  }
  if (!has5aWater) {
    paintTide(ctx, art.light, surface, waterScale, ambientTime, dashX, dashStrength, reduced || kelpPinStage, lowQuality)
    paintUnderwaterWorld(ctx, run, surface, waterScale, ambientTime, reduced || kelpPinStage, dashX, dashY, dashStrength)
  }
  const radius = run.caught ? Math.max(22, fishingRadius(run.caught, run.elapsed)) : 0
  const jokeAge = run.motion - run.feedbackAt
  const celebrating = !reduced && (run.phase === 'celebrate' || (run.phase === 'done' && run.bossLanded))
  if (has5aSky && layers5a) {
    if (shoreLift > 0) ctx.drawImage(layers5a.sky, 0, 0, 360, 4, 0, -shoreLift, fishingWidth, shoreLift + 2)
    ctx.drawImage(layers5a.sky, 0, 0, fishingWidth, surface)
    if (layers5a.far.naturalWidth) ctx.drawImage(layers5a.far, 0, 0, fishingWidth, surface)
  }
  const rainSky = isRainChannelStage(run.stage)
  if (rainSky) drawRainChannelSky(ctx, run, surface, shoreLift, reduced)
  if (shore) {
    const craneHere = run.phase !== 'splash' && craneUnlocked(run) && !(run.phase === 'celebrate' && run.feedback === 'whale')
    zoomShore(ctx, skyScale)
    paintShore(ctx, shore, run, skyScale, craneHere, seated || run.phase === 'splash' || craneUnlocked(run),
      brace, seated ? undefined : rig?.gripX, celebrating, jokeAge, has5aSky || rainSky, skin === 6 && art.anglerPirate ? art.anglerPirate : art.angler, reduced, actors, lowQuality, skin === 6)
    ctx.restore()
  }
  if (art.voxel && !has5aSky && !rainSky) paintHarbour(ctx, run, time, skyScale, shoreLift, surface, jokeAge, reduced, seated ? 245 : rig?.gripX, art.corgi, false)
  if (shore && art.angler && !seated && run.phase === 'aim' && !reduced && !craneUnlocked(run)) {
    zoomShore(ctx, skyScale)
    drawCatchPoseWater(ctx, run, skyScale, rig?.gripX, actors)
    ctx.restore()
  }
  if (!has5aSky && !rainSky && loaded(art.light)) {
    zoomShore(ctx, skyScale)
    ctx.drawImage(art.light, 0, 0, fishingWidth, waterline, 0, 0, fishingWidth, surface)
    ctx.restore()
  }
  ctx.imageSmoothingEnabled = true
  if (!has5aWater) paintSpot(ctx, run, surface, depth * waterScale, ambientTime)
  const pinStopped30 = kelpPinStage && isPinActive(run, run.motion)
  lightWater(ctx, light, surface, depth * waterScale, ambientTime, kelpPinStage ? 0 : run.spot === 'river' ? 1 : 0, reduced, lowQuality)
  paintArcadeWeather(ctx, run, surface, waterScale, time, reduced)
  if (splash) { updateSplash(splash, run.motion); drawSplash(ctx, splash, run.motion, surface) }
  zoomShore(ctx, skyScale)
  drawFestivalReaction(ctx, run, skyScale, surface, jokeAge, reduced, run.feedback, false, shore, fishArt, unit, coastAtlas, actors, sprites, seated, atlas, phase5a)
  ctx.restore()
  const celebrateBounce = reduced ? 0 : Math.sin(time * 7) * 3.5 * unit
  const celebrateX = rodX + 28 * unit
  const celebrateY = surface - 18 * unit + celebrateBounce
  if ((run.phase === 'celebrate' || (run.phase === 'done' && run.bossLanded)) && isGiant(run.feedback) && run.feedback !== 'whale') {
    const x = celebrateX
    const y = celebrateY
    if (!reduced && jokeAge < 900) {
      const sp = jokeAge / 900
      ctx.save()
      ctx.globalAlpha = Math.max(0, 1 - sp)
      ctx.strokeStyle = '#a8fff2'
      ctx.lineWidth = 2 * pixelUnit
      ctx.beginPath()
      ctx.ellipse(x, surface + 3 * unit, (16 + sp * 46) * unit, (4 + sp * 9) * unit, 0, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()
    }
    if (run.stage && run.fish[0] && isGiant(run.fish[0].kind)) {
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(1.06, 1.06)
      if (!reduced) ctx.rotate(run.fish[0].direction * (-0.18 + 0.08 * Math.sin(time * 9)))
      drawFightingFish(ctx, run, run.fish[0], unit, time, frame, actors, coastAtlas, fishArt, sprites, reduced, phase5a, lowQuality)
      ctx.restore()
    } else if (fishArt) {
      paintAtlasFish(ctx, fishArt, run.feedback, x, y, unit * 1.12, 1, 0)
    } else {
      ctx.save()
      ctx.translate(x, y)
      paintGiant(ctx, run.feedback, 0)
      ctx.restore()
    }
    paintCatchSparkles(ctx, x, y, unit, reduced ? 0 : Math.min(1, jokeAge / celebrationMs))
  }
  if (run.caught?.kind === 'shark' && cue) {
    danceFloor(ctx, surface, depth * waterScale, reduced ? 0 : Math.max(0, run.motion - run.beatAt))
  }
  if (run.voyage) drawCoast(ctx, actors, run, surface, depth * waterScale, reduced, phase5a)
  if (kelpPinStage) drawKelpCurrent(ctx, surface, depth * waterScale, kelpCurrent.shift, kelpCurrent.velocity, kelpCurrent.visibility, projectY(pinFishLayerY, skyScale, waterScale) - surface, pinStopped30, run.stage === 86, run.stage === 86 && isPinPeak(run.stage, run.motion), pinStopped30 && (run.voyage?.until ?? 0) - run.motion <= pinWarnMs, run.motion, reduced)
  if (pinStopped30) drawPinPlant(ctx, run, surface, depth, skyScale, waterScale, unit, reduced)
  if (kelpPinStage) {
    drawPinRejectFeedback(ctx, run, skyScale, waterScale, unit, reduced)
    drawPinDeflectBurst(ctx, run, skyScale, waterScale, unit, reduced)
  }
  const target = aimTarget ?? (run.phase === 'aim' ? fishingAimTarget(run) : -1)
  if (run.voyage) drawFloat(ctx, run, hookX, hookY, unit, surface)
  drawSchoolFishPass(
    ctx, run, surface, depth, skyScale, waterScale, unit, pixelUnit, time, reduced, lowQuality, frame, target,
    kelpPinStage, pinStopped30, pearlStage, pearlLit, floatStage, floatLit, keyOrbStage, openGate82, bellStage, bellLit,
    lensStage, toolActive, knotStage, sinkerStage, flagStage, actors, coastAtlas, fishArt, sprites, gearImage, art.voxel, phase5a,
  )

  if (run.practice && run.practiceMisses === 2 && target >= 0 && run.phase === 'aim') {
    const fish = run.fish[target]
    const y = fish.lane ?? fish.y
    const x = rodX + Math.tan(fishingLeadAngle(run)) * (y - rodY)
    ctx.save()
    ctx.strokeStyle = '#fff2da'
    ctx.lineWidth = 2 * pixelUnit
    ctx.beginPath()
    ctx.arc(x, projectY(y, skyScale, waterScale), 4 * unit, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
  }

  if (run.phase === 'aim' && run.feedback === 'miss' &&
    (run.missReason === 'early' || run.missReason === 'late') && run.missGap < 95 && run.missHookX !== undefined && run.missHookY !== undefined) {
    const age = run.motion - run.feedbackAt
    if (age >= 0 && age < 250) {
      const x = run.missHookX
      const y = projectY(run.missHookY, skyScale, waterScale)
      ctx.save()
      ctx.globalAlpha *= reduced ? 1 : 1 - age / 250
      ctx.fillStyle = '#fff2da'
      ctx.beginPath()
      ctx.arc(x, y, 3 * unit, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#fff2da'
      ctx.lineWidth = pixelUnit * 2
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x - run.missSide * Math.min(run.missGap, 24), y)
      ctx.stroke()
      ctx.restore()
    }
  }

  if (pearlStage) {
    drawPearlVeil(ctx, run, surface, depth, skyScale, waterScale, reduced)
    drawPearlTimer(ctx, run, surface, unit, reduced)
  }
  if (floatStage) {
    drawFloatVeil(ctx, run, surface, depth, skyScale, waterScale, unit)
    drawFloatCharges(ctx, run, surface, unit)
  }
  if (keyOrbStage) {
    drawUnlockGuide(ctx, run, surface, depth, skyScale, waterScale, unit, reduced)
    drawGateTimer(ctx, run, surface, unit)
  }
  if (bellStage) {
    drawBellRootsForeground(ctx, run, surface, depth * waterScale, reduced)
    drawBellPulse(ctx, run, skyScale, waterScale, unit, reduced)
    drawBellTimer(ctx, run, surface, unit)
  }
  if (rainSky) drawRainChannelLightning(ctx, run, surface, shoreLift, reduced)
  if (lensStage) drawLensOverlay(ctx, run, surface, depth, waterScale, unit)
  if (knotStage) drawKnotBadge(ctx, run, surface, unit)
  if (sinkerStage) drawSinkerIndicator(ctx, run, hookX, hookY, surface, unit, reduced)
  if (flagStage) drawFlagCharges(ctx, run, surface, unit)
  if (run.stage === 35) drawFlashTimer(ctx, run, surface, unit)
  if (run.stage === 75) drawMoonTimer(ctx, run, surface, unit)
  if (run.stage === 87) {
    drawTideCurrent(ctx, surface, depth * waterScale, current(run.stage, run.motion), time, reduced)
    drawSplitQuotaBadge(ctx, run, surface, unit)
  }
  if (run.stage === 98) drawSplitQuotaBadge(ctx, run, surface, unit)

  const breakAge = run.motion - (run.armorBreakAt ?? -Infinity)
  if (!reduced && breakAge >= 0 && breakAge < 220 && run.armorBreakX !== undefined && run.armorBreakY !== undefined) {
    const bx = run.armorBreakX
    const by = projectY(run.armorBreakY, skyScale, waterScale)
    const bp = breakAge / 220
    ctx.save()
    ctx.globalAlpha = 1 - bp
    for (let i = 0; i < 4; i++) {
      const a = i * 1.5708 + 0.7854
      ctx.save()
      ctx.translate(bx + Math.cos(a) * (8 + bp * 32) * unit, by + Math.sin(a) * (8 + bp * 32) * unit)
      ctx.rotate(a + bp * 2.4)
      ctx.fillStyle = i % 2 === 0 ? '#c7e2e8' : '#536681'
      mark(ctx, -5 * unit, -3 * unit, 10 * unit, 6 * unit)
      ctx.restore()
    }
    ctx.restore()
  }

  const armorAge = run.motion - (run.armorAt ?? -Infinity)
  if (armorAge >= 0 && armorAge < 550 && run.armorX !== undefined && run.armorY !== undefined) {
    const ax = run.armorX
    const ay = projectY(run.armorY, skyScale, waterScale)
    const p = armorAge / 550
    ctx.save()
    ctx.globalAlpha = 1 - p
    ctx.strokeStyle = '#9fe9ff'
    ctx.lineWidth = 2 * pixelUnit
    ctx.beginPath()
    ctx.ellipse(ax, ay, (14 + p * 30) * unit, (5 + p * 9) * unit, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.strokeStyle = '#ffe98f'
    ctx.lineWidth = 2.2 * pixelUnit
    for (let s = 0; s < 5; s++) {
      const a = -2.2 + s * 0.55
      const r0 = (6 + p * 10) * unit
      const r1 = (16 + p * 22) * unit
      ctx.beginPath()
      ctx.moveTo(ax + Math.cos(a) * r0, ay + Math.sin(a) * r0)
      ctx.lineTo(ax + Math.cos(a + 0.14) * ((r0 + r1) * 0.5), ay + Math.sin(a + 0.14) * ((r0 + r1) * 0.5))
      ctx.lineTo(ax + Math.cos(a) * r1, ay + Math.sin(a) * r1)
      ctx.stroke()
    }
    ctx.fillStyle = '#0c1c30'
    ctx.strokeStyle = '#8de8ff'
    ctx.lineWidth = 2 * unit
    ctx.beginPath()
    ctx.moveTo(ax, ay - 11 * unit)
    ctx.lineTo(ax + 9 * unit, ay - 6 * unit)
    ctx.quadraticCurveTo(ax + 9 * unit, ay + 6 * unit, ax, ay + 12 * unit)
    ctx.quadraticCurveTo(ax - 9 * unit, ay + 6 * unit, ax - 9 * unit, ay - 6 * unit)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }

  if (run.motion < run.turboUntil && run.phase === 'reel') {
    ctx.strokeStyle = '#ffed79'
    ctx.lineWidth = 4 * unit
    ctx.beginPath()
    ctx.moveTo(tipX, tipY)
    ctx.lineTo(hookX, hookY)
    ctx.stroke()
  }
  if (blastAge < 700) paintBlast(ctx, run.blastX, projectY(run.blastY, skyScale, waterScale), blastAge, reduced)
  if (jokeAge >= 0 && jokeAge < (reduced ? 250 : 540) && run.awarded > 0 && run.lastCatch &&
    (run.feedback === run.lastCatch || run.feedback === 'pearl') && !isGiant(run.lastCatch)) {
    const progress = reduced ? 0.5 : jokeAge / 540
    ctx.save()
    ctx.globalAlpha = 1 - progress
    ctx.strokeStyle = run.perfect ? '#ffeb89' : '#a6fff5'
    ctx.lineWidth = 2 * pixelUnit
    ctx.beginPath()
    ctx.ellipse(rodX, surface, (8 + progress * 42) * unit, (2 + progress * 9) * unit, 0, 0, Math.PI * 2)
    ctx.stroke()
    for (let i = 0; i < (reduced ? 0 : run.perfect ? 10 : 5); i++) {
      const dx = (i % 2 ? -1 : 1) * (8 + i * 5) * progress
      const dy = progress * (progress * 104 - 89 - i % 3 * 15)
      ctx.fillStyle = i % 3 || !run.perfect ? '#b4fff1' : '#ffdc6e'
      mark(ctx, rodX + dx * unit, surface + dy * unit, 3 * unit, 3 * unit)
    }
    ctx.restore()
    if (run.perfect && !reduced) paintCatchSparkles(ctx, rodX, surface, unit, progress)
  }
  if (run.phase === 'rescue') {
    if (run.feedback === 'crab') {
      ctx.translate(rodX, surface + 26)
      ctx.scale(1.6, 1.6)
      paintVisitor(ctx, run, unit, true)
    } else {
      rodThief(ctx, run, surface, depth * waterScale, reduced, actors, atlas, art.angler)
    }
    ctx.restore()
    return
  }

  // Render the luminous shaft behind a catch, keeping fish colors readable.
  if (atlas && beam && run.caught) {
    rodLine(ctx, atlas, skin, unit, time, tipX, tipY, hookX, hookY, radius, cue === 'release', tipX, tipY, 0, load)
  }
  const caughtRot = !reduced && run.caught ? run.caught.direction * (-0.35 + sweep * (cue ? .12 + load * .32 : .13) + (cue === 'bite' ? -0.18 * caughtProfile.windup : 0)) : 0
  const carpetRig = skin === 8 ? rodLayout[8] : undefined
  const carpetShoreX = carpetRig ? rodX - carpetRig.tipX * (carpetRig.size / 4) : rodX
  const carpetShoreY = carpetRig ? (carpetRig.originY + carpetRig.tipZ * (carpetRig.size / 4)) * skyScale : mountY
  const carpetAnchorX = carpetRig ? shoreProjectedX(carpetShoreX, skyScale) : tipX
  const carpetAnchorY = carpetRig ? shoreProjectedY(carpetShoreY, skyScale) : tipY
  const carpetStartDist = run.caught ? Math.hypot(run.caught.x - rodX, run.caught.y - rodY) : 1
  const carpetWrapProgress = skin === 8 && run.caught
    ? run.phase === 'celebrate' || run.phase === 'done' ? 1
    : run.phase === 'land' ? Math.max(0.85, Math.min(1, 0.85 + 0.15 * ((run.motion - run.landAt) / landingMs)))
    : Math.max(0, Math.min(0.85, Math.min(age / 320, 1) * 0.36 + (1 - run.distance / Math.max(1, carpetStartDist)) * 0.56))
    : -1
  if (run.caught) {
    const carpet = skin === 8 ? atlas : null
    if (carpet) {
      rodEnd(ctx, carpet, skin, hookX, hookY, unit, time, 0, true, run.perfect, grip, reduced, carpetWrapProgress)
    }
    ctx.save()
    ctx.translate(hookX, hookY)
    if (beam) {
      ctx.rotate(wriggle * .55)
      if (run.phase === 'reel') {
        const shrink = Math.min(1, Math.hypot(hookX - rodX, hookY - tipY) / (28 * unit))
        ctx.scale(shrink, shrink)
      }
    }
    if (run.stage && cue && !reduced) {
      swimWake(ctx, run.caught.direction, unit, time * 12, true, cue === 'release' || bossWarning(run))
    }
    // Mute-safe, label-free visual tells for bite (wind-up) and release (danger surge) in Arcade mode.
    if (!run.stage) {
      if (cue === 'bite' && !reduced) {
        const coil = Math.sin(Math.min(Math.PI, (run.motion - run.fightAt) / 260))
        ctx.strokeStyle = caughtProfile.accent
        ctx.lineWidth = 2 * pixelUnit
        ctx.beginPath()
        ctx.arc(0, 0, (24 + coil * 10) * unit, 0, Math.PI * 2)
        ctx.stroke()
      } else if (cue === 'release') {
        const pulse = reduced ? 0.8 : 0.65 + 0.35 * Math.sin(time * 26)
        ctx.save()
        ctx.globalAlpha = pulse
        ctx.strokeStyle = '#ff6b52'
        ctx.lineWidth = 2.6 * pixelUnit
        ctx.beginPath()
        ctx.arc(0, 0, (32 + (reduced ? 0 : 4 * Math.sin(time * 22))) * unit, 0, Math.PI * 2)
        ctx.stroke()
        ctx.restore()
      }
    }
    if (cue && (run.stage === 8 || run.stage === 12)) {
      const beat = run.beats + (cue === 'release' ? 1 : 0)
      if (beat < 3 && (run.stage === 8 ? beat === 1 : beat !== 1)) {
        ctx.save()
        ctx.scale(unit, unit)
        ctx.translate(0, -44)
        if (run.stage === 12) ctx.rotate(-Math.PI / 2)
        ctx.strokeStyle = '#ffe694'
        ctx.lineWidth = 3
        for (let i = 0; i <= 8; i += 8) {
          ctx.beginPath()
          ctx.moveTo(-9, i - 6)
          ctx.lineTo(0, i)
          ctx.lineTo(9, i - 6)
          ctx.stroke()
        }
        ctx.restore()
      }
    }
    if (run.caught.kind === 'balloon' && cue && !reduced) {
      const age = run.motion - run.beatAt
      const puff = Math.max(0, Math.min(1, (age - 780) / 800, (1780 - age) / 200))
      const zoom = 1 + puff * 7
      ctx.translate((320 - hookX) * puff, (surface + depth * waterScale / 2 - hookY) * puff)
      ctx.scale(zoom, zoom)
    }
    if (!reduced) ctx.rotate(caughtRot)
    if (run.puffed) ctx.scale(1.55, 1.55)
    const fish = run.caught
    const slot = carpet && actors ? actorCell(run, fish) : -1
    const actor = slot >= 0 && (actors?.loaded || slot <= 2)
    const wrapWidth = unit * (actor ? actorDrawWidth(slot) : isGiant(fish.kind) ? 56 : fishArt ? 40 : 32)
    const wrapDirection = actor && slot >= 7 ? 1 : fish.direction
    const round = fish.kind === 'puffer' || fish.kind === 'balloon'
    if (carpet) {
      ctx.rotate(carpetRollShake(Math.min(1, carpetWrapProgress / 0.32), reduced) * 0.5)
      drawCarpetSleeve(ctx, carpet, wrapWidth, wrapDirection, carpetWrapProgress, false, round)
      ctx.save()
      clipCarpetFish(ctx, wrapWidth, wrapDirection, carpetWrapProgress, round)
    }
    drawFightingFish(ctx, run, fish, unit, time, frame, actors, coastAtlas, fishArt, sprites, reduced, phase5a, lowQuality)
    if (carpet) {
      ctx.restore()
      drawCarpetSleeve(ctx, carpet, wrapWidth, wrapDirection, carpetWrapProgress, true, round)
    }
    ctx.restore()
    if (carpet) {
      drawCarpetWrapEffects(ctx, hookX, hookY, wrapWidth / 67, time, carpetWrapProgress, run.perfect, reduced)
    }
    if (run.phase === 'land' && !reduced) {
      // Trailing water ribbon and heavy droplets during breach.
      const lp = Math.max(0, Math.min(1, (run.motion - run.landAt) / landingMs))
      if (lp >= 0.15) {
        const dropCount = Math.round(4 + caughtProfile.weight * 5)
        ctx.fillStyle = caughtProfile.accent
        for (let i = 0; i < dropCount; i++) {
          const frac = (i + 1) / (dropCount + 1)
          const tx = hookX + Math.sin(i * 2.1 + time * 14) * 9 * unit
          const ty = hookY + (surface - hookY) * frac + Math.sin(lp * Math.PI + i) * 6 * unit
          const sz = (3.5 - frac * 1.5 + caughtProfile.weight * 2) * unit
          mark(ctx, tx - sz * 0.5, ty - sz * 0.5, sz, sz)
        }
      }
    }
    if (fishArt && run.caught.kind === 'whale' && visibleY <= waterline) {
      paintSpout(ctx, hookX + run.caught.direction * 4 * unit, hookY - 12 * unit, (reduced ? 13 : 16) * unit, unit)
    }
    if (cue === 'release' || cue === 'bite' || run.phase === 'land') {
      const spray = reduced ? 0 : (run.motion % 270) / 270
      ctx.fillStyle = '#b2f5eb'
      for (let i = -2; i <= 2; i++) {
        const x = hookX + i * (12 + spray * 10) - sway * spray * 2
        const y = hookY - Math.abs(i) * (5 + spray * 12 + load * 4)
        if (hookY <= surface + 14 * unit) mark(ctx, x, y, 5, 4)
        else {
          ctx.strokeStyle = '#b2f5eb'
          ctx.lineWidth = 1.5
          ctx.beginPath()
          ctx.arc(x, y - 8, 2 + Math.abs(i), 0, Math.PI * 2)
          ctx.stroke()
        }
      }
    }
    if (!reduced && age >= 0 && age < 180) {
      const biteProgress = age / 180
      ctx.save()
      ctx.globalAlpha = 1 - biteProgress
      ctx.strokeStyle = '#fff5b8'
      ctx.lineWidth = 2.5 * pixelUnit
      ctx.beginPath()
      ctx.arc(hookX, hookY, (12 + biteProgress * 22) * unit, 0, Math.PI * 2)
      ctx.stroke()
      ctx.fillStyle = '#c8fff5'
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + 0.5
        mark(ctx, hookX + Math.cos(a) * (10 + biteProgress * 16) * unit, hookY + Math.sin(a) * (10 + biteProgress * 16) * unit, 3 * unit, 3 * unit)
      }
      ctx.restore()
    }
  }

  if (run.phase === 'splash' || (run.phase === 'celebrate' && run.feedback === 'whale')) {
    ctx.restore()
    return
  }
  const cleanFlick = run.stage === 4 && !reduced && (run.releaseGrade === 'good' || run.releaseGrade === 'perfect') && run.releasedAt !== undefined
    ? Math.max(0, 1 - (run.motion - run.releasedAt) / 220) * 18 : 0
  const binocEyeX = skin === 7 ? shoreProjectedX(rodX - 63, skyScale) : 0
  const binocEyeY = skin === 7 ? shoreProjectedY(mountY - 12 * skyScale, skyScale) : 0
  const gullAngle = skin === 7
    ? run.phase === 'aim'
      ? Math.max(-0.12, Math.min(0.66, 0.28 - run.angle * 0.42))
      : reduced
        ? 0.2
        : Math.max(-0.12, Math.min(0.66, (Math.atan2(hookY - binocEyeY, hookX - binocEyeX) - 0.55) * 0.65 + 0.25))
    : undefined
  if (!craneUnlocked(run)) {
    // Hover Carpet (#8): draw the golden aim thread BEFORE rodBody so it tucks cleanly behind the pinned tassel knot.
    if (run.gear && atlas && skin === 8 && run.phase === 'aim' && carpetRig) {
      const rodHoldMs = run.holdAt !== undefined ? run.motion - run.holdAt : 0
      const missAgeMs = run.motion - run.feedbackAt
      const rodRoll = run.feedback === 'miss' && missAgeMs >= 0 && missAgeMs < carpetMissGagMs && run.castAt < run.feedbackAt
      if (!rodRoll) {
        const hoverDrawSize = carpetRig.size * carpetHoverScale
        const artSx = Math.max(1, shoreArtScale(skyScale))
        const artSy = shoreArtScale(skyScale)
        const knotX = carpetAnchorX + carpetKnotLocalX(hoverDrawSize, time, animatedAngle, rodHoldMs, reduced) * artSx
        const knotY = carpetAnchorY + carpetKnotLocalY(hoverDrawSize, time, animatedAngle, rodHoldMs, reduced) * artSy
        const surfDist = Math.max(0, (waterline - rodY) / Math.max(0.2, cos))
        const entryX = rodX + sin * surfDist
        drawCarpetAimThread(ctx, knotX, knotY, entryX, surface, sin, cos, pixelUnit, rodHoldMs, reduced)
      }
    }
    zoomShore(ctx, skyScale)
    const whip = run.phase === 'cast' && !reduced && run.motion - run.castAt < 140 ? -11 * (1 - (run.motion - run.castAt) / 140) : 0
    const weightBend = run.caught ? (run.puffed ? 16 : isGiant(run.caught.kind) ? 14 : 7) : 0
    const bend = (celebrating ? 54 : cue === 'release' ? 126 - cleanFlick : cue === 'bite' ? 106
      : run.phase === 'land' ? 67 : run.caught ? 88 + weightBend + (run.held ? 14 : 0) : 70) + whip
    if (run.gear && atlas) {
      ctx.save()
      ctx.translate(rodX, mountY)
      ctx.scale(1, skyScale)
      const newRod = skin === 8
      const newRodOut = run.phase === 'cast' || run.phase === 'reel' || run.phase === 'fight' || run.phase === 'land' || run.phase === 'celebrate'
      const bodyFlex = skin === 6 ? cannonRecoil : run.caught ? tensionBend(caughtProfile.weight, load, reduced) : 0
      const bodyPulling = skin === 6 ? (cue === 'bite' || (!!run.caught && run.phase === 'fight' && !run.held)) : newRod ? newRodOut : !!run.caught
      const rodHoldMs = skin === 8 && run.holdAt !== undefined ? run.motion - run.holdAt : 0
      const missAgeMs = run.motion - run.feedbackAt
      const rodRoll = skin === 8 && run.phase === 'aim' && run.feedback === 'miss' && missAgeMs >= 0 && missAgeMs < carpetMissGagMs && run.castAt < run.feedbackAt
      rodBody(ctx, atlas, skin, rodLayout[skin].size, time, animatedAngle, bodyPulling, extension, drop, brace, boom, bodyFlex, art.angler, gullAngle,
        reduced, rodHoldMs, rodRoll, missAgeMs)
      ctx.restore()
    } else {
      ctx.beginPath()
      ctx.moveTo((shore ? 264 : 273) + run.slips * (cue && !reduced ? 6 : 0), (shore ? 91 : 110) * skyScale)
      const tension = run.caught ? -tensionBend(caughtProfile.weight, load, reduced) : 0
      ctx.quadraticCurveTo(300, (bend + tension) * skyScale, rawTipX, rawTipY - cleanFlick * skyScale)
      ctx.lineWidth = 8
      ctx.strokeStyle = '#49334d'
      ctx.stroke()
      ctx.lineWidth = 4
      ctx.strokeStyle = '#ffdc81'
      ctx.stroke()
    }
    if (run.rod === 'motor' && !shore) {
      ctx.fillStyle = '#485a65'
      mark(ctx, 279 + run.slips * (cue ? 6 : 0), 105 * skyScale, 17, 13 * skyScale)
      ctx.fillStyle = '#ffc36c'
      mark(ctx, 283 + run.slips * (cue ? 6 : 0), 108 * skyScale, 9, 7 * skyScale)
    }
    ctx.restore()
  }

  const gullCenterX = skin === 7 ? shoreProjectedX(rodX - 63, skyScale) : 0
  const gullCenterY = skin === 7 ? shoreProjectedY(mountY - 26 * skyScale, skyScale) : 0
  const gullRx = 46 * unit
  const gullRy = 13 * unit
  const emptyReturn = run.phase === 'reel' && !run.caught
  const lineColor = cue === 'release' ? '#ff8c73' : emptyReturn ? '#a9c0d1' : load > .85 ? '#ff725e' : load > .45 ? '#ffc16a' : '#fff0b6'
  ctx.lineCap = 'round'
  if (run.phase === 'celebrate' || (run.phase === 'done' && run.bossLanded)) {
    const x = celebrateX - 4 * unit
    const y = celebrateY
    if (atlas) {
      rodLine(ctx, atlas, skin, unit, time, tipX, tipY, x, y, 33, false)
      if (skin === 7) {
        drawGullActor(ctx, atlas, x, y, unit, time, gullCenterX - x, -18 * unit, false, true, !!run.caught && isGiant(run.caught.kind), 1, reduced)
      } else {
        rodEnd(ctx, atlas, skin, x, y, unit, time, 0, true, run.perfect, 1, reduced)
      }
    } else {
      ctx.beginPath()
      ctx.moveTo(tipX, tipY)
      ctx.lineTo(x, y)
      strokeLine(ctx, lineColor, pixelUnit)
    }
  } else if (run.voyage?.rehookUntil) {
    drawDive(ctx, run, unit, skyScale, waterScale, reduced, time, frame, actors, coastAtlas, fishArt, sprites, atlas, tipX, tipY, langVi, phase5a, bossLabels[2])
  } else if (run.phase === 'aim') {
    const reach = hand ? 28 : 49
    const endX = rodX + sin * reach
    const endY = projectY(rodY + cos * reach, skyScale, waterScale)
    const guideLength = run.stage === 1 ? 216 : run.stage === 2 ? 192 : run.stage === 3 ? 168 : 120
    if (atlas) {
      if (!beam && skin !== 3) {
        if (skin === 7 && gullAngle !== undefined) {
          const lampX = shoreProjectedX(rodX - 63 + Math.cos(gullAngle) * 15, skyScale)
          const lampY = shoreProjectedY(mountY + (-12 + Math.sin(gullAngle) * 15) * skyScale, skyScale)
          const surfaceDist = (waterline - rodY) / Math.max(0.2, cos)
          const entryX = rodX + sin * surfaceDist
          const entryY = surface
          const deepDist = Math.max(guideLength + 90, 230)
          const deepX = rodX + sin * deepDist
          const deepY = projectY(rodY + cos * deepDist, skyScale, waterScale)
          const sdx = entryX - lampX
          const sdy = entryY - lampY
          const slen = Math.max(1, Math.hypot(sdx, sdy))
          const snx = -sdy / slen
          const sny = sdx / slen
          const wdx = deepX - entryX
          const wdy = deepY - entryY
          const wlen = Math.max(1, Math.hypot(wdx, wdy))
          const wnx = -wdy / wlen
          const wny = wdx / wlen

          ctx.save()
          // Sky beam (2 nested conical layers: outer warm cream, inner brighter core)
          ctx.fillStyle = '#ffe08a'
          ctx.globalAlpha = 0.16
          ctx.beginPath()
          ctx.moveTo(lampX + snx * 2 * pixelUnit, lampY + sny * 2 * pixelUnit)
          ctx.lineTo(entryX + snx * 18 * pixelUnit, entryY)
          ctx.lineTo(entryX - snx * 18 * pixelUnit, entryY)
          ctx.lineTo(lampX - snx * 2 * pixelUnit, lampY - sny * 2 * pixelUnit)
          ctx.closePath()
          ctx.fill()

          ctx.fillStyle = '#fff6bf'
          ctx.globalAlpha = 0.26
          ctx.beginPath()
          ctx.moveTo(lampX + snx * 1 * pixelUnit, lampY + sny * 1 * pixelUnit)
          ctx.lineTo(entryX + snx * 8 * pixelUnit, entryY)
          ctx.lineTo(entryX - snx * 8 * pixelUnit, entryY)
          ctx.lineTo(lampX - snx * 1 * pixelUnit, lampY - sny * 1 * pixelUnit)
          ctx.closePath()
          ctx.fill()

          // Lamp head warm glow dot
          ctx.globalAlpha = 0.85
          ctx.fillStyle = '#fff8cf'
          ctx.beginPath()
          ctx.arc(lampX, lampY, 3.5 * pixelUnit, 0, Math.PI * 2)
          ctx.fill()

          // Underwater beam (2 nested conical layers aligned 100% to cast axis)
          ctx.fillStyle = '#d8fff5'
          ctx.globalAlpha = 0.12
          ctx.beginPath()
          ctx.moveTo(entryX + wnx * 14 * pixelUnit, entryY)
          ctx.lineTo(deepX + wnx * 30 * pixelUnit, deepY + wny * 30 * pixelUnit)
          ctx.lineTo(deepX - wnx * 30 * pixelUnit, deepY - wny * 30 * pixelUnit)
          ctx.lineTo(entryX - wnx * 14 * pixelUnit, entryY)
          ctx.closePath()
          ctx.fill()

          ctx.fillStyle = '#fff4b8'
          ctx.globalAlpha = 0.2
          ctx.beginPath()
          ctx.moveTo(entryX + wnx * 6 * pixelUnit, entryY)
          ctx.lineTo(deepX + wnx * 13 * pixelUnit, deepY + wny * 13 * pixelUnit)
          ctx.lineTo(deepX - wnx * 13 * pixelUnit, deepY - wny * 13 * pixelUnit)
          ctx.lineTo(entryX - wnx * 6 * pixelUnit, entryY)
          ctx.closePath()
          ctx.fill()

          // Water surface 2-layer highlight ellipse at plunge point
          ctx.globalAlpha = 0.55
          ctx.fillStyle = '#fff8cf'
          ctx.beginPath()
          ctx.ellipse(entryX, entryY, 15 * pixelUnit, 3.8 * pixelUnit, 0, 0, Math.PI * 2)
          ctx.fill()
          ctx.globalAlpha = 0.85
          ctx.fillStyle = '#ffffff'
          ctx.beginPath()
          ctx.ellipse(entryX, entryY, 7 * pixelUnit, 1.8 * pixelUnit, 0, 0, Math.PI * 2)
          ctx.fill()
          ctx.restore()

          // Crisp center aim dots along the exact underwater trajectory
          const aimMax = Math.max(guideLength, 180)
          for (let d = surfaceDist + 8; d <= aimMax; d += 12) {
            const sx = rodX + d * sin
            const sy = projectY(rodY + d * cos, skyScale, waterScale)
            ctx.fillStyle = '#3a263e'
            mark(ctx, sx - 2.2 * pixelUnit, sy - 2.2 * pixelUnit, 4.4 * pixelUnit, 4.4 * pixelUnit)
            ctx.fillStyle = '#fff9d6'
            mark(ctx, sx - 1.5 * pixelUnit, sy - 1.5 * pixelUnit, 3 * pixelUnit, 3 * pixelUnit)
          }

          const ox = gullOrbitX(gullCenterX, time, gullRx, reduced)
          const oy = gullOrbitY(gullCenterY, time, gullRy, reduced)
          const ovx = reduced ? 1 : gullOrbitVx(time, gullRx)
          const ovy = reduced ? 0 : gullOrbitVy(time, gullRy)
          const oScale = gullOrbitScale(time, reduced)
          drawGullActor(ctx, atlas, ox, oy, unit, time, ovx, ovy, false, false, false, oScale, reduced)
        } else if (skin === 8) {
          // Aim thread is already drawn behind the pinned tassel knot before rodBody.
        } else if (skin < 7) {
          rodLine(ctx, atlas, skin, unit, time, tipX, tipY, endX, endY, 0, false)
          rodEnd(ctx, atlas, skin, endX, endY, unit, time, Math.atan2(endX - tipX, endY - tipY), false, false, grip)
        }
      }
    } else {
      ctx.beginPath()
      ctx.moveTo(tipX, tipY)
      const surfaceDistance = (waterline - rodY) / cos
      if (surfaceDistance < 49) ctx.lineTo(rodX + sin * surfaceDistance, surface)
      ctx.lineTo(endX, endY)
      strokeLine(ctx, lineColor, pixelUnit)
    }
    if (skin !== 7) {
      const startDist = skin === 8 ? Math.max(0, (waterline - rodY) / Math.max(0.2, cos)) + 5 : beam || skin === 3 ? 24 : 60
      for (let distance = startDist; distance <= guideLength; distance += 12) {
        const x = rodX + distance * sin
        const y = projectY(rodY + distance * cos, skyScale, waterScale)
        ctx.fillStyle = '#493349'
        mark(ctx, x - 1.5 * pixelUnit, y - 1.5 * pixelUnit, 3 * pixelUnit, 3 * pixelUnit)
        ctx.fillStyle = lineColor
        mark(ctx, x - pixelUnit, y - pixelUnit, 2 * pixelUnit, 2 * pixelUnit)
      }
    }
  } else if (run.phase !== 'done') {
    const wpCaught = run.caught ? bossWeakpointKind(run, run.caught) : null
    const has5aPin = Boolean(run.caught && isGiant(run.caught.kind) && phase5aBossAnchorX(run.stage) !== 0)
    const caughtBossSize = run.caught ? unit * 3.65 * fishingRadius(run.caught, run.elapsed) / 43 : 1
    const pinX = has5aPin && run.caught ? anchorCanvasX(run.stage, hookX, run.caught.direction, caughtBossSize, caughtRot)
      : wpCaught && run.caught ? weakpointX(run, run.caught, hookX, run.caught.direction) : hookX
    const pinY = has5aPin && run.caught ? anchorCanvasY(run.stage, hookY, run.caught.direction, caughtBossSize, caughtRot)
      : wpCaught && run.caught ? projectY(weakpointY(run, run.caught, visibleY), skyScale, waterScale) : hookY
    const submerged = pinY > surface
    const crosses = submerged && !hand && !beam
    const entryX = !crosses ? tipX : skin === 1
      ? tipX + (pinX - tipX) * (surface - tipY) / (pinY - tipY)
      : rodX + sin * (waterline - rodY) / cos
    const entryY = crosses ? surface : tipY
    const drag = submerged && !run.caught && !reduced ? Math.min(18, (pinY - surface) * .08) * sin : 0
    const slack = hand ? 0 : (run.slack - drag) * (1 - Math.min(1, Math.max(0, load))) + (cue ? 3 * load * Math.sin(time * 46) : 0)
    const deflectAge = kelpPinStage && run.voyage?.pinDeflectAt !== undefined ? run.motion - run.voyage.pinDeflectAt : Infinity
    const deflectPush = deflectAge >= 0 && deflectAge < 480
      ? (run.voyage?.pinDeflectDir ?? 1) * (reduced ? 34 : 68) * unit * Math.sin(Math.min(1, deflectAge / 480) * Math.PI)
      : 0
    const waterSlack = kelpPinStage && crosses && (run.phase === 'cast' || run.voyage?.pinDeflected || deflectPush !== 0)
      ? kelpLineSlack(pinY - surface, kelpCurrent.velocity) + deflectPush
      : 0
    if (atlas) {
      if (!beam || !run.caught) {
        rodLine(ctx, atlas, skin, unit, time, tipX, tipY, pinX, pinY, radius, cue === 'release', entryX, entryY, slack + waterSlack, load)
      }
    } else {
      ctx.beginPath()
      ctx.moveTo(tipX, tipY)
      if (submerged) ctx.lineTo(entryX, entryY)
      ctx.quadraticCurveTo((entryX + pinX) / 2 + slack + waterSlack, (entryY + pinY) / 2, pinX, pinY)
      strokeLine(ctx, lineColor, pixelUnit)
    }
    const hitAge = run.motion - run.waterHitAt
    if (submerged) {
      const wakeX = crosses ? entryX : rodX + (pinX - rodX) * (surface - tipY) / (pinY - tipY)
      paintWake(ctx, wakeX, surface, time)
      if (skin !== 7 && !reduced && hitAge >= 0 && hitAge < 420) {
        const k = hitAge / 420
        ctx.save()
        ctx.globalAlpha = 1 - k
        ctx.strokeStyle = '#c8fff5'
        ctx.lineWidth = 2 * pixelUnit
        ctx.beginPath()
        ctx.ellipse(wakeX, surface, (6 + k * 28) * unit, (2 + k * 6) * unit, 0, 0, Math.PI * 2)
        ctx.stroke()
        ctx.restore()
      }
    }
    if (skin === 7 && run.waterHitAt >= 0 && hitAge >= 0) {
      const hitWakeX = Math.max(26, Math.min(614, rodX + sin * (waterline - rodY) / Math.max(0.05, cos)))
      drawGullSplash(ctx, hitWakeX, surface, hitAge, unit, pixelUnit, reduced)
    }
    if (atlas) {
      const tangent = Math.atan2(pinX - entryX - 2 * slack, pinY - entryY)
      if (skin === 7) {
        const gullAge = run.gullUTurnAt !== undefined ? run.motion - run.gullUTurnAt : -1
        const inUTurn = gullAge >= 0 && gullAge < 260
        const uOffset = !reduced && inUTurn ? Math.sin(gullAge / 260 * Math.PI) * 18 * unit : 0
        let drawX = Math.max(26, Math.min(614, pinX + uOffset))
        let drawY = !reduced && inUTurn ? pinY + Math.sin(gullAge / 260 * Math.PI) * 8 * unit : pinY
        const castAge = run.motion - run.castAt
        const transitionMs = gullTransitionDurationMs()
        const diving = !run.caught && run.phase === 'cast' && !inUTurn
        const castDirX = sin
        const castDirY = cos * (drawY > surface ? waterScale : skyScale)
        let gvx = diving ? castDirX : gullCenterX - drawX
        let gvy = diving ? castDirY : -Math.max(12 * unit, Math.abs(gvx) * 0.22)
        if (diving && !reduced && castAge >= 0 && castAge < transitionMs) {
          const launchTime = run.castAt / 1000
          const startX = gullOrbitX(gullCenterX, launchTime, gullRx, false)
          const startY = gullOrbitY(gullCenterY, launchTime, gullRy, false)
          const k = castAge / transitionMs
          const ease = 1 - (1 - k) * (1 - k)
          drawX = startX + (drawX - startX) * ease
          drawY = startY + (drawY - startY) * ease
          const dirX = (drawX - startX) + castDirX * 80 * unit * k
          const dirY = (drawY - startY) + castDirY * 80 * unit * k
          gvx = dirX * (0.35 + 0.65 * k) + castDirX * 40 * unit * k
          gvy = dirY * (0.35 + 0.65 * k) + castDirY * 40 * unit * k
        }
        if (inUTurn && !reduced) {
          const uk = gullAge / 260
          gvx = Math.cos(uk * Math.PI) * 18 * unit
          gvy = Math.cos(uk * Math.PI) * 8 * unit - 10 * unit * uk
        }
        if (diving && !reduced) {
          drawGullFlightTrail(ctx, drawX, drawY, gvx, gvy, drawY > surface, time, unit, pixelUnit)
        }
        const endBoss = !!run.caught && isGiant(run.caught.kind)
        drawGullActor(ctx, atlas, drawX, drawY, unit, time, gvx, gvy, diving, !!run.caught, endBoss, 1, reduced)
      } else if (skin === 8) {
        if (!run.caught) {
          let drawX = pinX
          let drawY = pinY
          let diveAngle = tangent
          const castAge = run.motion - run.castAt
          if (run.phase === 'cast' && !reduced && castAge >= 0 && castAge < carpetDiveTransitionMs) {
            const k = castAge / carpetDiveTransitionMs
            if (k < 0.18) {
              // Anticipation: brief upward/back coil tilting nose down toward target
              const ak = k / 0.18
              const wind = Math.sin(ak * Math.PI * 0.5)
              drawX = carpetAnchorX + wind * 5 * unit
              drawY = carpetAnchorY - wind * 11 * unit
              diveAngle = Math.atan2(pinX - carpetAnchorX, pinY - carpetAnchorY) * (0.4 + 0.6 * wind)
            } else {
              // Smooth pitch-down dive along the flight tangent
              const dk = (k - 0.18) / 0.82
              const ease = dk * dk * (3 - 2 * dk)
              const startX = carpetAnchorX + 5 * unit
              const startY = carpetAnchorY - 11 * unit
              drawX = startX + (pinX - startX) * ease
              drawY = startY + (pinY - startY) * ease
              diveAngle = Math.atan2(pinX - startX, pinY - startY)
              ctx.save()
              ctx.fillStyle = '#fff3b8'
              for (let i = 1; i <= 4; i++) {
                const tk = Math.max(0, ease - i * 0.07)
                const sx = startX + (pinX - startX) * tk + Math.sin(time * 9 + i) * 2.5 * unit
                const sy = startY + (pinY - startY) * tk
                ctx.globalAlpha = (1 - i * 0.22) * 0.72
                glint(ctx, '#ffe48b', sx, sy, 2.0 * unit, 2.0 * unit)
              }
              ctx.restore()
            }
          } else if (run.phase === 'reel' && !reduced) {
            const returnK = Math.max(0, Math.min(1, 1 - run.distance / 110))
            const ease = returnK * returnK * (3 - 2 * returnK)
            drawX = pinX + (carpetAnchorX - pinX) * ease
            drawY = pinY + (carpetAnchorY - pinY) * ease
            diveAngle = Math.atan2(carpetAnchorX - pinX, carpetAnchorY - pinY)
          }
          rodEnd(ctx, atlas, skin, drawX, drawY, unit, time, diveAngle, false, false, grip, reduced, -1)
        }
      } else if (skin !== 3 || extension === 1) {
        const endGrip = skin === 5 && cue && !reduced ? grip * (.66 + .34 * load) : grip
        rodEnd(ctx, atlas, skin, pinX, pinY, unit, time, tangent, !!run.caught, !!run.caught && run.perfect, endGrip, reduced)
      }
    } else {
      ctx.beginPath()
      ctx.moveTo(pinX, pinY)
      ctx.lineTo(pinX, pinY + 7)
      ctx.quadraticCurveTo(pinX + 1, pinY + 13, pinX + 7, pinY + 10)
      ctx.lineTo(pinX + 8, pinY + 5)
      strokeLine(ctx, lineColor, pixelUnit)
    }
    if (run.caught) {
      if (!reduced && Math.abs(visibleY - waterline) < 17) {
        ctx.fillStyle = '#d9ffec'
        for (let i = -2; i <= 2; i++) mark(ctx, run.hookX + i * 9, surface - Math.abs(i) * 5, 4, 4)
      }
      if (run.stage && pondStages[run.stage - 1]?.boss && run.phase === 'fight' && cue) {
        const cueX = has5aPin ? pinX : hookX
        const cueY = has5aPin ? pinY : hookY
        drawFightCueOverlay(ctx, run, cueX, cueY, unit, pixelUnit, reduced, langVi, bossLabels)
      }
    }
  }
  if (run.biteFlash && run.caught) {
    ctx.save()
    ctx.strokeStyle = '#fff9d5'
    ctx.lineWidth = 2 * pixelUnit
    ctx.beginPath()
    ctx.ellipse(hookX, hookY, Math.max(14, radius) * unit, Math.max(10, radius * .65) * unit, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
  }
  if (run.inkLeft && ink) {
    ink.clearRect(0, 0, ink.canvas.width, ink.canvas.height)
    const top = (shoreLift + surface) / pixelUnit
    paintInk(ink, run, top, ink.canvas.height - top, reduced, 1 / pixelUnit)
    if (cleared) {
      ink.save()
      ink.globalCompositeOperation = 'destination-out'
      ink.lineWidth = 74
      ink.lineCap = 'round'
      ink.stroke(cleared)
      ink.restore()
    }
    ctx.drawImage(ink.canvas, 0, -shoreLift, fishingWidth, ink.canvas.height * pixelUnit)
  } else if (run.inkLeft > 0 || run.squidIn <= 800) paintInk(ctx, run, surface, depth * waterScale, reduced)
  ctx.restore()
}
