import { startSplash, type Splash } from '../fx/splash'
import { splashCrossed, updateSplash, drawSplash } from '../fx/splash.hot'
import { craneShiftX, craneShiftY, catchLift, rodBody, rodLine, rodEnd, rodLayout } from './rodArt.hot'
import { powers } from '../../gameplay/fishingPowers.hot'
import { active, bellPulseMs, current, floatDepthY, hasLuredFish, isBellStage, isFlagStage, isFloatLit, isFloatStage, isKeyOrbStage, isKnotStage, isLensStage, isPearlLit, isPearlStage, isPinActive, isPinPeak, isPinStage, isSinkerStage, lanternOpen, pearlWarnMs, pinFishLayerY, pinWarnMs, toolBarWarnMs, toolWarnMs, unlockGuideMs } from '../../modes/voyage/voyage.hot'
import { chestMouthX, chestMouthY, drawBellRootsForeground, drawCoast, drawFloat, drawVoyageActor } from './voyageArt.hot'
import type { Lagoon } from '../lagoon/lagoon'
import { drawActor, drawThief, renderLagoon } from '../lagoon/lagoon.hot'
import { swimWake, itemBadge, lightWater, koi, riverBeast, powerTag, toolHalo } from './pondArt.hot'
import { pondStages } from '../../modes/pond/pond.hot'
import type { PondLight } from '../lagoon/pondLight'
import { paintHarbour } from '../fx/voxelCatch.hot'
import { paintItem, paintBlast, paintInk, danceFloor, discoShark, rodThief, spray } from './fishingShow.hot'
import { fishDepthTint, paintArcadeWeather, paintTide, paintUnderwaterWorld, paintWake } from '../fx/tide.hot'
import { fishPersonality } from '../../gameplay/fishPersonality'
import { armorBodyRadius, armorBodyX, bossFeint, bossWarning, bossWeakpointKind, fastNextWarning, hasRehookDecoy, hasRehookTimingRing, landingMs, lineLoad, diveMs, escapeMs, returnMs, struggleMs, tapRadius, isDebris, fishAvailable, impactMs, stumbleMs, catchTypes, celebrationMs, fishingRadius, hookRadius, fishingAimTarget, fishingFightCue, isGiant, fishingHeight, fishingWidth, phase5aBossAnchorX, phase5aBossAnchorY, rodX, rodY, waterline, rehookRingScale, rehookZone, requiredStagePull, twinDecoyX, weakpointX, weakpointY, type Fish, type FishingRun, type Giant } from '../../gameplay/fishing.hot'
import type { Phase5aArt, Phase5aRegionLayers } from './phase5aArt'

function phase5aLayers(run: FishingRun, phase5a: Phase5aArt | null): Phase5aRegionLayers | null {
  if (!phase5a || !run.voyage) return null
  const h = run.voyage.coast.habitat
  if (h === 'volcanic') return phase5a.regions.volcanic
  if (h === 'clockwork') return phase5a.regions.clockwork
  if (h === 'mirage') return phase5a.regions.mirage
  if (h === 'maelstrom') return phase5a.regions.maelstrom
  if (h === 'starlight') return phase5a.regions.starlight
  return null
}

function anchorCanvasX(stage: number, cx: number, direction: number, size: number, rot: number) {
  const lx = direction * size * phase5aBossAnchorX(stage)
  const ly = size * phase5aBossAnchorY(stage)
  return cx + lx * Math.cos(rot) - ly * Math.sin(rot)
}

function anchorCanvasY(stage: number, cy: number, direction: number, size: number, rot: number) {
  const lx = direction * size * phase5aBossAnchorX(stage)
  const ly = size * phase5aBossAnchorY(stage)
  return cy + lx * Math.sin(rot) + ly * Math.cos(rot)
}

const dashOpen = [6, 5]
const dashNone: number[] = []
const powerTagText = { extraTime: '+5s', shield: '1×', magnet: '×2', fishFreeze: '4s', turbo: '3×', timeFreeze: '5s' } as const
const pinSecLabels = ['0s', '1s', '2s', '3s', '4s', '5s', '6s', '7s', '8s', '9s', '10s'] as const
const pinFonts = [
  '900 18px system-ui',
  '900 19px system-ui',
  '900 20px system-ui',
  '900 21px system-ui',
  '900 22px system-ui',
  '900 23px system-ui',
  '900 24px system-ui',
  '900 25px system-ui',
  '900 26px system-ui',
] as const
const pinLayoutScratch = {
  x: 0,
  y: 0,
  startY: 0,
  targetY: 0,
  waterBottom: 0,
  ringRadius: 22,
  shaftBelow: 16,
  fontPx: 18,
  dropProgress: 1,
  rippleProgress: 1,
}
const defaultBossLabels = ['HOLD', 'LET GO!', 'TAP THE BOSS!'] as const
const defaultBossLabelsVi = ['GIỮ', 'NHẢ!', 'CHẠM BOSS!'] as const

const pinLayerDash = [10, 8]
const pearlTimerFonts = [
  '800 13px system-ui',
  '800 14px system-ui',
  '800 15px system-ui',
] as const

function drawToolBeacon(ctx: CanvasRenderingContext2D, x: number, y: number, unit: number, time: number, reduced: boolean, warnFlash: boolean) {
  const pulse = reduced ? 0 : Math.sin(time * (warnFlash ? 16 : 5.4))
  const bob = reduced ? 0 : Math.sin(time * (warnFlash ? 14 : 4.5)) * 3.5 * unit
  const outerColor = warnFlash ? '#ff6f2d88' : '#ffdf7455'
  const mainColor = warnFlash ? '#ffb347' : '#fff2a6'
  ctx.save()
  ctx.fillStyle = warnFlash ? '#ff9b4238' : '#fff2a634'
  ctx.beginPath()
  ctx.arc(x, y, (warnFlash ? 32 : 29) * unit + pulse * 3 * unit, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = outerColor
  ctx.lineWidth = (warnFlash ? 5.5 : 4) * unit
  ctx.beginPath()
  ctx.arc(x, y, (warnFlash ? 26 : 23) * unit + pulse * 2.2 * unit, 0, Math.PI * 2)
  ctx.stroke()
  ctx.strokeStyle = mainColor
  ctx.lineWidth = (warnFlash ? 2.6 : 2.1) * unit
  ctx.beginPath()
  ctx.arc(x, y, (warnFlash ? 21 : 18.5) * unit + pulse * 1.1 * unit, 0, Math.PI * 2)
  ctx.stroke()
  const arrowY = y - (30 + (warnFlash ? 3 : 0)) * unit + bob
  ctx.fillStyle = mainColor
  ctx.strokeStyle = '#14233b'
  ctx.lineWidth = 1.6 * unit
  ctx.beginPath()
  ctx.moveTo(x, arrowY + 10 * unit)
  ctx.lineTo(x - 8 * unit, arrowY - 2 * unit)
  ctx.lineTo(x - 3 * unit, arrowY - 2 * unit)
  ctx.lineTo(x - 3 * unit, arrowY - 12 * unit)
  ctx.lineTo(x + 3 * unit, arrowY - 12 * unit)
  ctx.lineTo(x + 3 * unit, arrowY - 2 * unit)
  ctx.lineTo(x + 8 * unit, arrowY - 2 * unit)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}

function drawFloatVeil(ctx: CanvasRenderingContext2D, run: FishingRun, surface: number, depth: number, skyScale: number, waterScale: number, unit: number) {
  const v = run.voyage
  if (!v || !isFloatStage(run.stage)) return
  const lit = isFloatLit(run, run.motion)
  const waterBottom = surface + depth * waterScale
  const topY = projectY(194, skyScale, waterScale)
  const fullDarkY = projectY(226, skyScale, waterScale)
  ctx.save()
  if (!lit) {
    const grad = typeof ctx.createLinearGradient === 'function' ? ctx.createLinearGradient(0, topY, 0, fullDarkY) : null
    if (grad) {
      grad.addColorStop(0, 'rgba(4, 10, 26, 0.08)')
      grad.addColorStop(1, 'rgba(4, 10, 26, 0.66)')
      ctx.fillStyle = grad
      ctx.fillRect(0, topY, fishingWidth, Math.max(0, fullDarkY - topY))
    } else {
      ctx.fillStyle = 'rgba(4, 10, 26, 0.34)'
      ctx.fillRect(0, topY, fishingWidth, Math.max(0, fullDarkY - topY))
    }
    ctx.fillStyle = 'rgba(3, 8, 22, 0.68)'
    ctx.fillRect(0, fullDarkY, fishingWidth, Math.max(0, waterBottom - fullDarkY))
    ctx.restore()
    return
  }
  if (run.stage === 58) {
    // Exact scoring threshold in voyage.hot.ts recordCatch: f.y >= 320.
    const splitY = projectY(floatDepthY, skyScale, waterScale)
    ctx.fillStyle = 'rgba(4, 10, 26, 0.34)'
    ctx.fillRect(0, surface, fishingWidth, Math.max(0, splitY - surface))
    ctx.strokeStyle = '#ffdf74dd'
    ctx.lineWidth = 2.2
    ctx.setLineDash(pinLayerDash)
    ctx.beginPath()
    ctx.moveTo(0, splitY)
    ctx.lineTo(fishingWidth, splitY)
    ctx.stroke()
    ctx.setLineDash(dashNone)
    ctx.fillStyle = '#fff2a6'
    ctx.strokeStyle = '#14233b'
    ctx.lineWidth = 1.4
    for (let i = 0; i < 3; i++) {
      const cx = (120 + i * 200)
      ctx.beginPath()
      ctx.moveTo(cx, splitY + 12 * unit)
      ctx.lineTo(cx - 6 * unit, splitY + 3 * unit)
      ctx.lineTo(cx + 6 * unit, splitY + 3 * unit)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
    }
  }
  ctx.restore()
}

function drawFloatCharges(ctx: CanvasRenderingContext2D, run: FishingRun, surface: number, unit: number) {
  const v = run.voyage
  if (!v || !isFloatStage(run.stage) || !isFloatLit(run, run.motion)) return
  const total = 2
  const left = Math.min(total, Math.max(0, v.charges))
  const r = 6 * unit
  const gap = 18 * unit
  const x = 18 * unit
  const y = surface + 10 * unit
  const pillW = 20 * unit + gap * total
  const pillH = 22 * unit
  ctx.save()
  ctx.fillStyle = '#07182ccc'
  ctx.beginPath()
  ctx.roundRect(x, y, pillW, pillH, 10 * unit)
  ctx.fill()
  for (let i = 0; i < total; i++) {
    const cx = x + 16 * unit + i * gap
    const cy = y + pillH * 0.5
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    if (i < left) {
      ctx.fillStyle = '#ffdf74'
      ctx.fill()
      ctx.strokeStyle = '#fff9d6'
      ctx.lineWidth = 1.6 * unit
      ctx.stroke()
    } else {
      ctx.fillStyle = '#1e354d'
      ctx.fill()
      ctx.strokeStyle = '#6c8aa3'
      ctx.lineWidth = 1.4 * unit
      ctx.stroke()
    }
  }
  ctx.restore()
}

function drawUnlockGuide(ctx: CanvasRenderingContext2D, run: FishingRun, surface: number, depth: number, skyScale: number, waterScale: number, unit: number, reduced: boolean) {
  const v = run.voyage
  if (!v || !isKeyOrbStage(run.stage) || v.unlockAt === undefined || v.unlockX === undefined || v.unlockY === undefined) return
  const age = run.motion - v.unlockAt
  if (age < 0 || age >= unlockGuideMs) return
  let tx = 0
  let ty = 0
  if (run.stage === 82 && v.unlockGate !== undefined) {
    tx = v.unlockGate ? 520 : 120
    ty = 300
  } else if (v.marked) {
    tx = v.marked.x
    ty = v.marked.y
  } else return
  const fromChest = v.tool === 'key' && v.unlockGate !== undefined
  const sx = fromChest ? chestMouthX(v.unlockGate!) : v.unlockX
  const sy = fromChest ? chestMouthY(surface, depth * waterScale) : projectY(v.unlockY, skyScale, waterScale)
  const ex = tx
  const ey = projectY(ty, skyScale, waterScale)
  const p = reduced ? 0.5 : age / unlockGuideMs
  ctx.save()
  ctx.globalAlpha = reduced ? 0.72 : Math.max(0, 1 - p * p)
  ctx.strokeStyle = '#ffdf74aa'
  ctx.lineWidth = 5 * unit
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(sx, sy)
  ctx.lineTo(sx + (ex - sx) * (reduced ? 1 : Math.min(1, p * 2.2)), sy + (ey - sy) * (reduced ? 1 : Math.min(1, p * 2.2)))
  ctx.stroke()
  ctx.strokeStyle = '#fff9d6'
  ctx.lineWidth = 2.2 * unit
  ctx.stroke()
  ctx.restore()
}

const gateSecLabels = ['0s', '1s', '2s', '3s', '4s', '5s', '6s', '7s', '8s', '9s', '10s', '11s', '12s']
const bellSecLabels = ['0s', '1s', '2s', '3s', '4s'] as const
const lensSecLabels = ['0s', '1s', '2s', '3s', '4s', '5s'] as const
const countOfTwoLabels = ['0/2', '1/2', '2/2'] as const
const badgeFonts = [
  '800 10px system-ui',
  '800 12px system-ui',
  '800 13px system-ui',
] as const

function drawBellPulse(ctx: CanvasRenderingContext2D, run: FishingRun, skyScale: number, waterScale: number, unit: number, reduced: boolean) {
  const v = run.voyage
  if (!v || !isBellStage(run.stage) || v.bellPulseAt === undefined || v.bellPulseX === undefined || v.bellPulseY === undefined) return
  const age = run.motion - v.bellPulseAt
  if (age < 0 || age >= bellPulseMs) return
  const x = v.bellPulseX
  const y = projectY(v.bellPulseY, skyScale, waterScale)
  const p = reduced ? 0.35 : age / bellPulseMs
  ctx.save()
  ctx.globalAlpha = reduced ? 0.65 : Math.max(0, 1 - p)
  ctx.strokeStyle = '#fff2a6'
  ctx.lineWidth = (2.8 - p * 1.4) * unit
  ctx.beginPath()
  ctx.arc(x, y, (18 + p * 68) * unit, 0, Math.PI * 2)
  ctx.stroke()
  if (p > 0.16) {
    const p2 = (p - 0.16) / 0.84
    ctx.strokeStyle = '#ffdf74cc'
    ctx.lineWidth = (2.2 - p2 * 1.2) * unit
    ctx.beginPath()
    ctx.arc(x, y, (12 + p2 * 44) * unit, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.restore()
}

function drawBellTimer(ctx: CanvasRenderingContext2D, run: FishingRun, surface: number, unit: number) {
  const v = run.voyage
  if (!v || !isBellStage(run.stage)) return
  const t = run.motion
  let maxUntil = 0
  for (let i = 0; i < run.fish.length; i++) {
    const f = run.fish[i]
    if (f.species && (f.luredUntil ?? 0) > maxUntil) maxUntil = f.luredUntil!
  }
  const left = maxUntil - t
  if (left <= 0) return
  const total = 4000
  const ratio = Math.max(0, Math.min(1, left / total))
  const urgent = left <= toolBarWarnMs
  const barW = 96 * unit
  const barH = 7 * unit
  const x = 18 * unit
  const y = surface + 10 * unit
  ctx.save()
  ctx.fillStyle = '#07182ccc'
  ctx.beginPath()
  ctx.roundRect(x - 3 * unit, y - 3 * unit, barW + 32 * unit, barH + 6 * unit, 6 * unit)
  ctx.fill()
  ctx.fillStyle = '#1e354d'
  ctx.fillRect(x, y, barW, barH)
  ctx.fillStyle = urgent ? '#ff9a3c' : '#fff2a6'
  ctx.fillRect(x, y, barW * ratio, barH)
  const sec = Math.min(4, Math.max(0, Math.ceil(left / 1000)))
  const fi = unit >= 1.8 ? 2 : unit >= 1.45 ? 1 : 0
  ctx.font = pearlTimerFonts[fi]
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = urgent ? '#ffd0a1' : '#fff8d4'
  ctx.fillText(bellSecLabels[sec], x + barW + 6 * unit, y + barH * 0.5 + 0.5)
  ctx.restore()
}

function drawLensOverlay(ctx: CanvasRenderingContext2D, run: FishingRun, surface: number, depth: number, waterScale: number, unit: number) {
  const v = run.voyage
  if (!v || !isLensStage(run.stage) || v.until <= run.motion) return
  const left = Math.max(0, v.until - run.motion)
  const total = 5000
  const ratio = Math.max(0, Math.min(1, left / total))
  const urgent = left <= toolBarWarnMs
  ctx.save()
  // Light translucent lens filter + crisp thin edge (keeps water fully readable).
  ctx.fillStyle = 'rgba(148, 240, 255, 0.08)'
  ctx.fillRect(0, surface, fishingWidth, depth * waterScale)
  ctx.strokeStyle = urgent ? '#ff9a3c88' : '#b2f7ff88'
  ctx.lineWidth = 2.4 * unit
  ctx.strokeRect(2 * unit, surface + 2 * unit, fishingWidth - 4 * unit, depth * waterScale - 4 * unit)
  const barW = 96 * unit
  const barH = 7 * unit
  const x = 18 * unit
  const y = surface + 10 * unit
  ctx.fillStyle = '#07182ccc'
  ctx.beginPath()
  ctx.roundRect(x - 3 * unit, y - 3 * unit, barW + 32 * unit, barH + 6 * unit, 6 * unit)
  ctx.fill()
  ctx.fillStyle = '#1e354d'
  ctx.fillRect(x, y, barW, barH)
  ctx.fillStyle = urgent ? '#ff9a3c' : '#9cf2ff'
  ctx.fillRect(x, y, barW * ratio, barH)
  const sec = Math.min(5, Math.max(0, Math.ceil(left / 1000)))
  const fi = unit >= 1.8 ? 2 : unit >= 1.45 ? 1 : 0
  ctx.font = pearlTimerFonts[fi]
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = urgent ? '#ffd0a1' : '#e6fbff'
  ctx.fillText(lensSecLabels[sec], x + barW + 6 * unit, y + barH * 0.5 + 0.5)
  ctx.restore()
}

function drawKnotBadge(ctx: CanvasRenderingContext2D, run: FishingRun, surface: number, unit: number) {
  const v = run.voyage
  if (!v || !isKnotStage(run.stage) || (!v.charges && !v.saved)) return
  const guardOn = v.charges > 0
  const x = 18 * unit
  const y = surface + 10 * unit
  const fi = unit >= 1.8 ? 2 : unit >= 1.45 ? 1 : 0
  ctx.save()
  ctx.fillStyle = '#07182ccc'
  ctx.beginPath()
  ctx.roundRect(x - 3 * unit, y - 3 * unit, 52 * unit, 20 * unit, 10 * unit)
  ctx.fill()
  ctx.fillStyle = guardOn ? '#fff2a6' : '#586f86'
  ctx.strokeStyle = guardOn ? '#ffdf74' : '#3d5266'
  ctx.lineWidth = 1.6 * unit
  ctx.beginPath()
  ctx.arc(x + 9 * unit, y + 7 * unit, 5.5 * unit, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  ctx.font = badgeFonts[fi]
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = guardOn ? '#fff8d4' : '#9bb0c4'
  ctx.fillText(guardOn ? '1×' : '✓', x + 21 * unit, y + 7.5 * unit)
  ctx.restore()
}

function drawSinkerIndicator(ctx: CanvasRenderingContext2D, run: FishingRun, hookX: number, hookY: number, surface: number, unit: number, reduced: boolean) {
  const v = run.voyage
  if (!v || !isSinkerStage(run.stage)) return
  if (v.charges > 0 || v.powered) {
    // Subtle amber speed-weight chevrons around the hook while sinker is active.
    const shift = reduced ? 0 : (run.motion % 420) / 420 * 5 * unit
    ctx.save()
    ctx.strokeStyle = '#ffbf5e'
    ctx.lineWidth = 2 * unit
    ctx.lineCap = 'round'
    for (let k = 0; k < 2; k++) {
      const cy = hookY - (8 + k * 7) * unit + shift
      ctx.beginPath()
      ctx.moveTo(hookX - 6 * unit, cy - 3 * unit)
      ctx.lineTo(hookX, cy + 2 * unit)
      ctx.lineTo(hookX + 6 * unit, cy - 3 * unit)
      ctx.stroke()
    }
    ctx.restore()
  }
  if (run.stage === 42 && v.charges > 0) {
    const x = 18 * unit
    const y = surface + 10 * unit
    ctx.save()
    ctx.fillStyle = '#07182ccc'
    ctx.beginPath()
    ctx.roundRect(x - 3 * unit, y - 3 * unit, 28 * unit, 18 * unit, 9 * unit)
    ctx.fill()
    ctx.fillStyle = '#ffb347'
    ctx.strokeStyle = '#fff2a6'
    ctx.lineWidth = 1.6 * unit
    ctx.beginPath()
    ctx.arc(x + 11 * unit, y + 6 * unit, 5 * unit, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }
}

function drawFlagCharges(ctx: CanvasRenderingContext2D, run: FishingRun, surface: number, unit: number) {
  const v = run.voyage
  if (!v || !isFlagStage(run.stage) || v.charges <= 0) return
  const total = 2
  const charges = Math.max(0, Math.min(total, v.charges))
  const r = 5.5 * unit
  const gap = 15 * unit
  const x = 18 * unit
  const y = surface + 10 * unit
  ctx.save()
  ctx.fillStyle = '#07182ccc'
  ctx.beginPath()
  ctx.roundRect(x - 4 * unit, y - 3 * unit, total * gap + 10 * unit, r * 2 + 8 * unit, 10 * unit)
  ctx.fill()
  for (let i = 0; i < total; i++) {
    ctx.beginPath()
    ctx.arc(x + r + 3 * unit + i * gap, y + r + 1 * unit, r, 0, Math.PI * 2)
    if (i < charges) {
      ctx.fillStyle = '#fff2a6'
      ctx.fill()
      ctx.strokeStyle = '#ffdf74'
      ctx.lineWidth = 1.6 * unit
      ctx.stroke()
    } else {
      ctx.fillStyle = '#1e354d'
      ctx.fill()
      ctx.strokeStyle = '#6c8aa3'
      ctx.lineWidth = 1.4 * unit
      ctx.stroke()
    }
  }
  ctx.restore()
}

function drawFlashTimer(ctx: CanvasRenderingContext2D, run: FishingRun, surface: number, unit: number) {
  const v = run.voyage
  if (!v || run.stage !== 35) return
  const t = run.motion
  const phase = t % 3000
  const open = phase < 1500 && Math.floor(t / 3000) !== v.lastFlash
  const ratio = open ? Math.max(0, Math.min(1, (1500 - phase) / 1500)) : 0
  const barW = 88 * unit
  const barH = 7 * unit
  const x = 18 * unit
  const y = surface + 10 * unit
  ctx.save()
  ctx.fillStyle = '#07182ccc'
  ctx.beginPath()
  ctx.roundRect(x - 3 * unit, y - 3 * unit, barW + 18 * unit, barH + 6 * unit, 6 * unit)
  ctx.fill()
  ctx.fillStyle = '#1e354d'
  ctx.fillRect(x, y, barW, barH)
  ctx.fillStyle = open ? (ratio < 0.3 ? '#ff9a3c' : '#fff2a6') : '#5d7388'
  ctx.fillRect(x, y, open ? barW * ratio : barW * 0.16, barH)
  // Small lightning bolt icon to the right of the bar.
  const bx = x + barW + 7 * unit
  const by = y + barH * 0.5
  ctx.fillStyle = open ? '#fff2a6' : '#7a90a6'
  ctx.beginPath()
  ctx.moveTo(bx + 1.5 * unit, by - 5 * unit)
  ctx.lineTo(bx - 3 * unit, by + 0.5 * unit)
  ctx.lineTo(bx + 0.5 * unit, by + 0.5 * unit)
  ctx.lineTo(bx - 1.5 * unit, by + 5 * unit)
  ctx.lineTo(bx + 3 * unit, by - 0.5 * unit)
  ctx.lineTo(bx - 0.5 * unit, by - 0.5 * unit)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function drawMoonTimer(ctx: CanvasRenderingContext2D, run: FishingRun, surface: number, unit: number) {
  if (!run.voyage || run.stage !== 75) return
  const phase = run.motion % 4000
  const left = 4000 - phase
  const ratio = Math.max(0, Math.min(1, left / 4000))
  const urgent = phase >= 3200
  const barW = 86 * unit
  const barH = 7 * unit
  const x = 18 * unit
  const y = surface + 10 * unit
  ctx.save()
  ctx.fillStyle = '#07182ccc'
  ctx.beginPath()
  ctx.roundRect(x - 3 * unit, y - 3 * unit, barW + 22 * unit, barH + 6 * unit, 6 * unit)
  ctx.fill()
  ctx.fillStyle = '#1e354d'
  ctx.fillRect(x, y, barW, barH)
  ctx.fillStyle = urgent ? '#ff9a3c' : '#fff2a6'
  ctx.fillRect(x, y, barW * ratio, barH)
  const mx = x + barW + 10 * unit
  const my = y + barH * 0.5
  ctx.fillStyle = urgent ? '#ffb347' : '#fff2a6'
  ctx.beginPath()
  ctx.arc(mx, my, 4.5 * unit, 0.35, Math.PI * 1.65)
  ctx.arc(mx + 2 * unit, my - 1 * unit, 3.6 * unit, Math.PI * 1.48, 0.65, true)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function drawTideCurrent(ctx: CanvasRenderingContext2D, surface: number, depth: number, flow: number, time: number, reduced: boolean) {
  const absFlow = Math.abs(flow)
  if (absFlow <= 0.12) return
  const dir = flow >= 0 ? 1 : -1
  ctx.save()
  ctx.fillStyle = '#d8f6ff55'
  ctx.strokeStyle = '#d8f6ffaa'
  ctx.lineWidth = 1.3
  for (let i = 0; i < 12; i++) {
    const lane = i % 4
    const y = surface + 32 + lane * ((depth - 64) / 3)
    const speed = reduced ? 0 : time * (36 + absFlow * 48) * dir
    const raw = (i * 113 + speed) % 660
    const x = raw < 0 ? raw + 660 : raw - 10
    const r = 2.4 + (i % 3) * 1.1
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    // Short wake + crisp directional chevron showing horizontal drift.
    ctx.beginPath()
    ctx.moveTo(x - dir * (r + 2), y)
    ctx.lineTo(x - dir * (r + 11 + absFlow * 10), y)
    ctx.stroke()
    if (i % 2 === 0) {
      const ax = x + dir * (r + 5)
      ctx.beginPath()
      ctx.moveTo(ax - dir * 4, y - 3.5)
      ctx.lineTo(ax + dir * 2, y)
      ctx.lineTo(ax - dir * 4, y + 3.5)
      ctx.stroke()
    }
  }
  ctx.restore()
}

function isRainChannelStage(stage: number) {
  return stage >= 33 && stage <= 36
}

function rainChannelLightningActive(run: FishingRun) {
  const v = run.voyage
  if (!v || !isRainChannelStage(run.stage)) return false
  const t = run.motion
  if (run.stage === 35) return t % 3000 < 1500 && Math.floor(t / 3000) !== v.lastFlash
  if (run.stage === 36 && run.phase === 'fight') return run.cleanBeats >= 2 && t - run.beatAt < 280
  return t % 3000 < 280
}

function drawRainChannelSky(ctx: CanvasRenderingContext2D, run: FishingRun, surface: number, shoreLift: number, reduced: boolean) {
  if (!isRainChannelStage(run.stage)) return
  const top = -shoreLift
  const totalH = surface + shoreLift
  const t = reduced ? 0 : run.motion
  ctx.save()
  // Overcast slate-blue storm sky replacing the sunny river sky above the waterline.
  const grad = typeof ctx.createLinearGradient === 'function' ? ctx.createLinearGradient(0, top, 0, surface) : null
  if (grad) {
    grad.addColorStop(0, '#1e2c3f')
    grad.addColorStop(0.55, '#334860')
    grad.addColorStop(1, '#496176')
    ctx.fillStyle = grad
  } else {
    ctx.fillStyle = '#2d4157'
  }
  ctx.fillRect(0, top, fishingWidth, totalH)
  for (let i = 0; i < 6; i++) {
    const cx = (i * 128 + t * 0.012 * (i % 2 ? 0.8 : 1.1)) % 760 - 60
    const cy = top + totalH * (0.34 + (i % 3 - 1) * 0.035)
    const rx = 65 + (i % 3) * 12
    ctx.fillStyle = '#526a7c'
    for (let j = 0; j < 4; j++) {
      ctx.beginPath()
      ctx.ellipse(cx + (j - 1.5) * rx * 0.42, cy - 9 - (j % 2) * 7, rx * 0.34, 17 + (j % 2) * 5, 0, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.fillStyle = '#1b293b'
    ctx.beginPath()
    ctx.ellipse(cx, cy + 5, rx, 15, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#b9d5e633'
    ctx.lineWidth = 1
    for (let j = 0; j < 3; j++) {
      const x = cx + (j - 1) * 32
      ctx.beginPath()
      ctx.moveTo(x, cy + 20)
      ctx.lineTo(x - 13, surface - 2)
      ctx.stroke()
    }
  }
  ctx.restore()
}

function drawRainChannelLightning(ctx: CanvasRenderingContext2D, run: FishingRun, surface: number, shoreLift: number, reduced: boolean) {
  if (!rainChannelLightningActive(run)) return
  const t = run.motion
  const cycle = t % 3000
  const burst = run.stage === 35 ? cycle < 320 : true
  const flashAlpha = reduced ? 0 : run.stage === 35 ? (burst ? (1 - cycle / 320) * 0.22 : 0) : 0.18
  const boltIndex = Math.floor(t / 3000) % 3
  const boltX = reduced ? 445 : boltIndex === 0 ? 340 : boltIndex === 1 ? 445 : 535
  const startY = -shoreLift + (surface + shoreLift) * 0.36
  const mid1Y = startY + (surface - startY) * 0.32
  const mid2Y = startY + (surface - startY) * 0.68
  const jag = reduced ? 0 : (Math.floor(t / 70) % 2 ? 4 : -4)
  ctx.save()
  if (flashAlpha > 0) {
    ctx.globalAlpha = flashAlpha
    ctx.fillStyle = '#d7f0ff'
    ctx.fillRect(0, -shoreLift, fishingWidth, surface + shoreLift)
    ctx.globalAlpha = 1
  }
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  if (reduced) {
    ctx.strokeStyle = '#fff5b8aa'
    ctx.lineWidth = 2.2
    ctx.beginPath()
    ctx.moveTo(boltX, startY)
    ctx.lineTo(boltX, surface)
    ctx.stroke()
  } else {
    ctx.fillStyle = '#d7f5ff88'
    ctx.beginPath()
    ctx.ellipse(boltX, startY, 18, 7, 0, 0, Math.PI * 2)
    ctx.fill()
    if (burst && cycle < 320) {
      ctx.strokeStyle = '#e8ffffbb'
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(boltX - 12 + jag, mid1Y)
      ctx.lineTo(boltX - 28, mid1Y + 16)
      ctx.lineTo(boltX - 33, mid2Y)
      ctx.stroke()
    }
    // Outer blue/gold glow
    ctx.strokeStyle = burst ? '#9eeeffcc' : '#ffea9877'
    ctx.lineWidth = burst ? 9 : 4.5
    ctx.beginPath()
    ctx.moveTo(boltX, startY)
    ctx.lineTo(boltX + 8, startY + (surface - startY) * 0.16)
    ctx.lineTo(boltX - 12 + jag, mid1Y)
    ctx.lineTo(boltX + 10 - jag, mid2Y)
    ctx.lineTo(boltX + 6, startY + (surface - startY) * 0.84)
    ctx.lineTo(boltX, surface)
    ctx.stroke()
    // Hot white core
    ctx.strokeStyle = burst ? '#ffffff' : '#fff7ccdd'
    ctx.lineWidth = burst ? 3.2 : 1.8
    ctx.beginPath()
    ctx.moveTo(boltX, startY)
    ctx.lineTo(boltX + 8, startY + (surface - startY) * 0.16)
    ctx.lineTo(boltX - 12 + jag, mid1Y)
    ctx.lineTo(boltX + 10 - jag, mid2Y)
    ctx.lineTo(boltX + 6, startY + (surface - startY) * 0.84)
    ctx.lineTo(boltX, surface)
    ctx.stroke()
    // Impact splash sparks on the waterline
    ctx.strokeStyle = burst ? '#fff8c4' : '#ffe896aa'
    ctx.lineWidth = burst ? 2 : 1.3
    const sr = burst ? 13 : 7
    for (let i = -2; i <= 2; i++) {
      if (i === 0) continue
      ctx.beginPath()
      ctx.moveTo(boltX, surface)
      ctx.lineTo(boltX + i * sr * 0.65, surface - Math.abs(3 - Math.abs(i)) * (burst ? 4.5 : 2.5))
      ctx.stroke()
    }
    ctx.fillStyle = burst ? '#e8fbff88' : '#ffefaa55'
    ctx.beginPath()
    ctx.ellipse(boltX, surface + 1, burst ? 18 : 10, burst ? 4.5 : 2.5, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

function drawSplitQuotaBadge(ctx: CanvasRenderingContext2D, run: FishingRun, surface: number, unit: number) {
  const v = run.voyage
  if (!v || (run.stage !== 87 && run.stage !== 98)) return
  const c1 = Math.max(0, Math.min(2, v.side))
  const c2 = Math.max(0, Math.min(2, v.progress - v.side))
  let active1 = false
  let active2 = false
  if (run.stage === 87) {
    const flow = current(run.stage, run.motion)
    active1 = flow < -0.12 && c1 < 2
    active2 = flow > 0.12 && c2 < 2
  } else {
    active1 = c1 < 2
    active2 = c2 < 2
  }
  const fi = unit >= 1.8 ? 2 : unit >= 1.45 ? 1 : 0
  const x = 18 * unit
  const y = surface + 10 * unit
  const h = 19 * unit
  const halfW = 46 * unit
  ctx.save()
  ctx.fillStyle = '#07182ccc'
  ctx.beginPath()
  ctx.roundRect(x - 3 * unit, y - 3 * unit, halfW * 2 + 12 * unit, h + 6 * unit, 9 * unit)
  ctx.fill()
  ctx.font = badgeFonts[fi]
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  const arrow1 = run.stage === 87 ? '◀ ' : '▲ '
  const arrow2 = run.stage === 87 ? '▶ ' : '▼ '
  const label1 = c1 >= 2 ? arrow1 + '✓' : arrow1 + countOfTwoLabels[c1]
  const label2 = c2 >= 2 ? arrow2 + '✓' : arrow2 + countOfTwoLabels[c2]
  ctx.fillStyle = c1 >= 2 ? '#8ca8bd' : active1 ? '#fff2a6' : '#a8bfd4'
  ctx.fillText(label1, x + 4 * unit, y + h * 0.5 + 0.5)
  ctx.fillStyle = c2 >= 2 ? '#8ca8bd' : active2 ? '#fff2a6' : '#a8bfd4'
  ctx.fillText(label2, x + halfW + 8 * unit, y + h * 0.5 + 0.5)
  ctx.restore()
}

function drawGateTimer(ctx: CanvasRenderingContext2D, run: FishingRun, surface: number, unit: number) {
  const v = run.voyage
  if (!v || run.stage !== 82) return
  const t = run.motion
  const activeGate = v.gates[0] > t && v.side !== 1 ? v.gates[0] : v.gates[1] > t && v.side !== 2 ? v.gates[1] : 0
  if (!activeGate || !Number.isFinite(activeGate)) return
  const left = Math.max(0, activeGate - t)
  const total = 12000
  const ratio = Math.max(0, Math.min(1, left / total))
  const barW = 112 * unit
  const barH = 7 * unit
  const x = 18 * unit
  const y = surface + 10 * unit
  ctx.save()
  ctx.fillStyle = '#07182ccc'
  ctx.beginPath()
  ctx.roundRect(x - 3 * unit, y - 3 * unit, barW + 38 * unit, barH + 6 * unit, 6 * unit)
  ctx.fill()
  ctx.fillStyle = '#1e354d'
  ctx.fillRect(x, y, barW, barH)
  ctx.fillStyle = left <= 2000 ? '#ff9a3c' : '#8ef0ff'
  ctx.fillRect(x, y, barW * ratio, barH)
  const sec = Math.min(12, Math.max(0, Math.ceil(left / 1000)))
  const fi = unit >= 1.8 ? 2 : unit >= 1.45 ? 1 : 0
  ctx.font = pearlTimerFonts[fi]
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = left <= 2000 ? '#ffd0a1' : '#e6fbff'
  ctx.fillText(gateSecLabels[sec], x + barW + 6 * unit, y + barH * 0.5 + 0.5)
  ctx.restore()
}

function drawPearlBeacon(ctx: CanvasRenderingContext2D, x: number, y: number, unit: number, time: number, reduced: boolean) {
  const pulse = reduced ? 0 : Math.sin(time * 5.2)
  const bob = reduced ? 0 : Math.sin(time * 4.4) * 3.5 * unit
  ctx.save()
  // Soft pearlescent radial glow
  ctx.fillStyle = '#fff5c838'
  ctx.beginPath()
  ctx.arc(x, y, (30 + pulse * 3) * unit, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#9effea99'
  ctx.lineWidth = 4 * unit
  ctx.beginPath()
  ctx.arc(x, y, (24 + pulse * 2.5) * unit, 0, Math.PI * 2)
  ctx.stroke()
  ctx.strokeStyle = '#fff7c4'
  ctx.lineWidth = 2.2 * unit
  ctx.beginPath()
  ctx.arc(x, y, (19 + pulse * 1.2) * unit, 0, Math.PI * 2)
  ctx.stroke()
  // Clear downward arrow beacon (stays visible in reduced motion)
  const arrowY = y - 30 * unit + bob
  ctx.fillStyle = '#fff7c4'
  ctx.strokeStyle = '#14233b'
  ctx.lineWidth = 1.6 * unit
  ctx.beginPath()
  ctx.moveTo(x, arrowY + 10 * unit)
  ctx.lineTo(x - 8 * unit, arrowY - 2 * unit)
  ctx.lineTo(x - 3 * unit, arrowY - 2 * unit)
  ctx.lineTo(x - 3 * unit, arrowY - 12 * unit)
  ctx.lineTo(x + 3 * unit, arrowY - 12 * unit)
  ctx.lineTo(x + 3 * unit, arrowY - 2 * unit)
  ctx.lineTo(x + 8 * unit, arrowY - 2 * unit)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}

function drawPearlVeil(ctx: CanvasRenderingContext2D, run: FishingRun, surface: number, depth: number, skyScale: number, waterScale: number, reduced: boolean) {
  const v = run.voyage
  if (!v || !isPearlStage(run.stage)) return
  const t = run.motion
  const lit = isPearlLit(run, t)
  const waterBottom = surface + depth * waterScale
  const topY = projectY(194, skyScale, waterScale)
  const fullDarkY = projectY(226, skyScale, waterScale)
  ctx.save()
  if (!lit) {
    // Dark veil (~70%) over the fish layer while keeping silhouettes faintly visible.
    const grad = typeof ctx.createLinearGradient === 'function' ? ctx.createLinearGradient(0, topY, 0, fullDarkY) : null
    if (grad) {
      grad.addColorStop(0, 'rgba(4, 10, 26, 0.08)')
      grad.addColorStop(1, 'rgba(4, 10, 26, 0.70)')
      ctx.fillStyle = grad
      ctx.fillRect(0, topY, fishingWidth, Math.max(0, fullDarkY - topY))
    } else {
      ctx.fillStyle = 'rgba(4, 10, 26, 0.35)'
      ctx.fillRect(0, topY, fishingWidth, Math.max(0, fullDarkY - topY))
    }
    ctx.fillStyle = 'rgba(3, 8, 22, 0.74)'
    ctx.fillRect(0, fullDarkY, fishingWidth, Math.max(0, waterBottom - fullDarkY))
    ctx.restore()
    return
  }
  const left = Math.max(0, v.until - t)
  const age = Math.max(0, t - (v.pearlStartMs ?? t))
  if (age < 650) {
    if (reduced) {
      ctx.fillStyle = 'rgba(255, 248, 204, 0.14)'
      ctx.fillRect(0, surface, fishingWidth, Math.max(0, waterBottom - surface))
    } else {
      const p = age / 650
      const fx = v.pearlX ?? rodX
      const fy = projectY(v.pearlY ?? 177, skyScale, waterScale)
      const grad = typeof ctx.createRadialGradient === 'function' ? ctx.createRadialGradient(fx, fy, 12, fx, fy, 90 + p * 520) : null
      if (grad) {
        grad.addColorStop(0, 'rgba(255, 252, 220, 0.55)')
        grad.addColorStop(0.45, 'rgba(150, 255, 232, 0.28)')
        grad.addColorStop(1, 'rgba(150, 255, 232, 0)')
        ctx.globalAlpha = 1 - p
        ctx.fillStyle = grad
        ctx.fillRect(0, surface, fishingWidth, Math.max(0, waterBottom - surface))
        ctx.globalAlpha = 1
      }
    }
  }
  // Gentle fade-in warning during the last ~2 seconds before the pearl light goes out
  if (left <= pearlWarnMs) {
    const fade = (1 - left / pearlWarnMs) * 0.30
    ctx.fillStyle = 'rgba(4, 10, 26, 1)'
    ctx.globalAlpha = fade
    ctx.fillRect(0, fullDarkY, fishingWidth, Math.max(0, waterBottom - fullDarkY))
    ctx.globalAlpha = 1
  }
  ctx.restore()
}

function drawPearlTimer(ctx: CanvasRenderingContext2D, run: FishingRun, surface: number, unit: number, reduced: boolean) {
  const v = run.voyage
  if (!v || !isPearlStage(run.stage) || !isPearlLit(run, run.motion)) return
  const left = Math.max(0, v.until - run.motion)
  const total = v.pearlTotalMs && v.pearlTotalMs > 0 ? v.pearlTotalMs : 5000
  const ratio = Math.max(0, Math.min(1, left / total))
  const urgent = left <= pearlWarnMs
  const pulse = urgent && !reduced ? 0.72 + 0.28 * Math.sin(run.motion / 90) : 1
  const barW = 136 * unit
  const barH = 7 * unit
  const x = 18 * unit
  const y = surface + 10 * unit
  ctx.save()
  ctx.fillStyle = '#07182ccc'
  ctx.beginPath()
  ctx.roundRect(x - 3 * unit, y - 3 * unit, barW + 38 * unit, barH + 6 * unit, 6 * unit)
  ctx.fill()
  ctx.fillStyle = '#1e354d'
  ctx.fillRect(x, y, barW, barH)
  ctx.globalAlpha = pulse
  ctx.fillStyle = urgent ? '#ff9a3c' : '#fff09c'
  ctx.fillRect(x, y, barW * ratio, barH)
  ctx.globalAlpha = 1
  const sec = Math.min(10, Math.max(0, Math.ceil(left / 1000)))
  const fi = unit >= 1.8 ? 2 : unit >= 1.45 ? 1 : 0
  ctx.font = pearlTimerFonts[fi]
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = urgent ? '#ffd0a1' : '#fff8d4'
  ctx.fillText(pinSecLabels[sec], x + barW + 6 * unit, y + barH * 0.5 + 0.5)
  ctx.restore()
}

function drawPinBeacon(ctx: CanvasRenderingContext2D, x: number, y: number, unit: number, time: number, reduced: boolean, warnFlash: boolean, peak = true) {
  const pulse = reduced ? 0 : Math.sin(time * (warnFlash ? 16 : peak ? 6 : 3.5))
  const bob = reduced ? 0 : Math.sin(time * (warnFlash ? 14 : peak ? 5 : 3)) * (peak ? 4 : 2) * unit
  const radius = (warnFlash ? 28 : peak ? 24 : 20) * unit + pulse * (warnFlash ? 5 : peak ? 2.5 : 1) * unit
  const color = warnFlash ? '#ffb347' : peak ? '#fff08a' : '#8cb6d9'
  ctx.save()
  ctx.strokeStyle = warnFlash ? '#ff6f2d88' : peak ? '#7efce266' : '#5f87ab44'
  ctx.lineWidth = (warnFlash ? 6 : peak ? 4 : 2.5) * unit
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, Math.PI * 2)
  ctx.stroke()
  ctx.strokeStyle = color
  ctx.lineWidth = (warnFlash ? 2.8 : peak ? 2 : 1.5) * unit
  if (!peak && !warnFlash) ctx.setLineDash(dashOpen)
  ctx.beginPath()
  ctx.arc(x, y, (warnFlash ? 22 : peak ? 19 : 17) * unit + pulse * unit, 0, Math.PI * 2)
  ctx.stroke()
  ctx.setLineDash(dashNone)
  const arrowY = y - (30 + (warnFlash ? 3 : 0)) * unit + bob
  ctx.fillStyle = color
  ctx.strokeStyle = '#14233b'
  ctx.lineWidth = 1.6 * unit
  ctx.beginPath()
  ctx.moveTo(x, arrowY + 10 * unit)
  ctx.lineTo(x - 8 * unit, arrowY - 2 * unit)
  ctx.lineTo(x - 3 * unit, arrowY - 2 * unit)
  ctx.lineTo(x - 3 * unit, arrowY - 12 * unit)
  ctx.lineTo(x + 3 * unit, arrowY - 12 * unit)
  ctx.lineTo(x + 3 * unit, arrowY - 2 * unit)
  ctx.lineTo(x + 8 * unit, arrowY - 2 * unit)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}

function drawPinRejectFeedback(ctx: CanvasRenderingContext2D, run: FishingRun, skyScale: number, waterScale: number, unit: number, reduced: boolean) {
  const v = run.voyage
  if (!v || v.pinRejectAt === undefined) return
  const age = run.motion - v.pinRejectAt
  if (age < 0 || age >= 900) return
  const p = age / 900
  const x = v.pinRejectX ?? rodX
  const y = projectY(v.pinRejectY ?? 177, skyScale, waterScale)
  const r = (18 + (reduced ? 0 : p * 22)) * unit
  ctx.save()
  ctx.globalAlpha = 1 - p
  ctx.strokeStyle = '#ff9a52'
  ctx.lineWidth = 3 * unit
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.stroke()
  ctx.strokeStyle = '#ffcf99'
  ctx.lineWidth = 2.6 * unit
  const s = 9 * unit
  ctx.beginPath()
  ctx.moveTo(x - s, y - s)
  ctx.lineTo(x + s, y + s)
  ctx.moveTo(x + s, y - s)
  ctx.lineTo(x - s, y + s)
  ctx.stroke()
  ctx.restore()
}

function drawPinDeflectBurst(ctx: CanvasRenderingContext2D, run: FishingRun, skyScale: number, waterScale: number, unit: number, reduced: boolean) {
  const v = run.voyage
  if (!v || v.pinDeflectAt === undefined) return
  const age = run.motion - v.pinDeflectAt
  if (age < 0 || age >= 550) return
  const p = age / 550
  const dir = v.pinDeflectDir ?? 1
  const x = (v.pinDeflectX ?? rodX) + (reduced ? dir * 12 * unit : dir * p * 54 * unit)
  const y = projectY(v.pinDeflectY ?? pinFishLayerY, skyScale, waterScale)
  ctx.save()
  ctx.globalAlpha = 1 - p
  ctx.strokeStyle = '#c8fff5'
  ctx.lineWidth = 2.6 * unit
  for (let i = 0; i < 3; i++) {
    const oy = (i - 1) * 7 * unit
    const len = (18 + i * 8) * unit
    ctx.beginPath()
    ctx.moveTo(x - dir * len * 0.5, y + oy)
    ctx.lineTo(x + dir * len * 0.5, y + oy)
    ctx.stroke()
  }
  ctx.restore()
}

export const pinDropMs = 600
const kelpCurrentPeriod = 1600
const kelpCurrentScratch = { shift: 0, velocity: 0, visibility: 0 }

export function sampleKelpCurrent(run: FishingRun, reduced: boolean) {
  const out = kelpCurrentScratch
  out.shift = out.velocity = out.visibility = 0
  const v = run.voyage
  if (!isPinStage(run.stage) || v?.tool !== 'pin') return out
  const t = run.motion
  const still = v.until > t
  const left = still ? v.until - t : 0
  if (reduced) {
    out.visibility = still ? (left <= pinWarnMs ? 0.65 : 0) : 1
    out.velocity = 0
    return out
  }
  const phase = t / kelpCurrentPeriod
  const start = v.pinStartMs ?? v.until - (v.pinTotalMs ?? 6500)
  const progress = still ? Math.min(1, Math.max(0, (t - start) / pinDropMs)) : 0
  const flow = 1 - progress
  const baseFlow = run.stage === 62 ? current(run.stage, t) : Math.cos(phase)
  // Integrate cos(phase) with a linear brake so the foam slows without jumping.
  out.shift = 125 * (still
    ? flow * Math.sin(phase) + kelpCurrentPeriod / pinDropMs *
      (Math.cos(start / kelpCurrentPeriod) - Math.cos((start + progress * pinDropMs) / kelpCurrentPeriod))
    : Math.sin(phase))
  const restart = !still && v.until > 0 ? Math.min(1, (t - v.until) / 180) : 1
  if (still && left <= pinWarnMs) {
    // Visual shiver during the final second before expiry; catch rules remain open until t >= v.until.
    const warn = 1 - left / pinWarnMs
    const shiver = Math.sin(t / 50) * 0.3 + 0.7
    out.velocity = (baseFlow === 0 ? 1 : Math.sign(baseFlow)) * (0.5 + 0.5 * warn) * shiver
    out.visibility = 0.55 + 0.45 * warn
    out.shift += Math.sin(t / 40) * (5 + 9 * warn)
    return out
  }
  if (run.stage === 62) {
    out.velocity = flow > 0 && restart > 0 ? baseFlow * flow * restart : 0
    out.shift = still ? (t - start) * -0.09 * flow : (t * -0.09) % 516
  } else {
    out.velocity = flow > 0 && restart > 0 ? baseFlow * flow * restart : 0
  }
  out.visibility = Math.min(1, Math.abs(out.velocity) * 2)
  return out
}

function drawKelpCurrent(ctx: CanvasRenderingContext2D, surface: number, depth: number, shift: number, velocity: number, visibility: number, fishLayerOffset = 0, pinActive = false, stormStage = false, stormPeak = false, warning = false, time = 0, reduced = false) {
  ctx.save()
  const layerTop = fishLayerOffset > 0 ? surface + fishLayerOffset : surface + depth * 0.12
  if (!pinActive && fishLayerOffset > 0) {
    ctx.strokeStyle = stormPeak ? '#ffe9a45c' : '#baf8f43d'
    ctx.lineWidth = 1
    ctx.setLineDash(pinLayerDash)
    ctx.beginPath()
    ctx.moveTo(0, layerTop)
    ctx.lineTo(fishingWidth, layerTop)
    ctx.stroke()
    ctx.setLineDash(dashNone)
  }
  const still = pinActive && !warning && visibility <= 0
  const strong = stormStage && stormPeak && !warning
  const count = still ? 6 : warning ? 12 : stormStage ? (strong ? 18 : 8) : 14
  const dir = velocity === 0 ? (shift >= 0 ? 1 : -1) : Math.sign(velocity)
  const startY = layerTop + 6
  const spanY = Math.max(1, surface + depth - startY - 8)
  ctx.globalAlpha *= still ? 0.34 : Math.max(0, Math.min(1, visibility)) * (stormStage && !strong && !warning ? 0.65 : 1)
  ctx.lineCap = 'round'
  for (let i = 0; i < count; i++) {
    const motion = reduced || still ? 0 : shift * (warning ? 1 : strong ? 1.85 : stormStage ? 0.55 : 1.4)
    let x = (i * 137 + 19 + motion) % fishingWidth
    if (x < 0) x += fishingWidth
    const y = ((i * 83 + 11 - (still && !reduced ? time * 0.025 : 0)) % spanY + spanY) % spanY + startY + (warning && !reduced ? Math.sin(time * 0.004 + i) * 2 : 0)
    const radius = still ? 2.8 + (i % 4) * 0.55 : warning ? 4.2 + (i % 4) * 0.8 : strong ? 5.2 + (i % 4) : stormStage ? 3.2 + (i % 4) * 0.53 : 4.6 + (i % 4) * 0.9
    const fill = warning ? 'rgba(255,195,105,0.32)' : strong ? 'rgba(255,245,175,0.36)' : 'rgba(186,248,255,0.26)'
    const rim = warning ? '#ffbe5c' : strong ? '#fff7bd' : still ? '#c8fbff' : '#d8feff'
    if (!still) {
      ctx.strokeStyle = warning ? 'rgba(255,184,77,0.28)' : 'rgba(216,254,255,0.24)'
      ctx.lineWidth = strong ? 3 : 2
      ctx.beginPath()
      ctx.moveTo(x - dir * (strong ? 24 + i % 11 : 16 + i % 11), y)
      ctx.lineTo(x, y)
      ctx.stroke()
    }
    const tails = still ? 0 : strong ? 3 : stormStage && !warning ? 1 : 2
    for (let j = 0; j <= tails; j++) {
      const r = radius * (j === 0 ? 1 : j === 1 ? 0.62 : j === 2 ? 0.38 : 0.24)
      const bx = x - dir * radius * (j === 0 ? 0 : j === 1 ? 2.1 : j === 2 ? 3.8 : 5.2)
      const by = y + (j ? Math.sin(i * 2 + j) * 2 : 0)
      ctx.fillStyle = fill
      ctx.strokeStyle = rim
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.ellipse(bx, by, r * (j === 0 && !still ? 1.15 : 1), r, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.arc(bx - r * 0.3, by - r * 0.35, r * 0.28, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  ctx.restore()
}

export function kelpLineSlack(depth: number, velocity: number) {
  return Math.min(18, Math.max(0, depth) * 0.075) * velocity
}

export function computePinPlantLayout(
  pinX: number | undefined,
  pinY: number | undefined,
  ageMs: number,
  surface: number,
  depth: number,
  skyScale: number,
  waterScale: number,
  unit: number,
  reduced: boolean,
  out = pinLayoutScratch,
) {
  const waterBottom = surface + depth * waterScale
  const ringRadius = Math.max(22, Math.min(34, 21 * unit))
  const shaftBelow = Math.round(ringRadius * 0.72)
  const bottomMargin = ringRadius + shaftBelow + 18
  const minCenterY = surface + ringRadius + 24
  const targetY = Math.max(minCenterY, waterBottom - bottomMargin)
  const startY = pinY !== undefined
    ? Math.max(minCenterY, Math.min(targetY, projectY(pinY, skyScale, waterScale)))
    : targetY
  const age = Math.max(0, ageMs)
  const dropProgress = reduced ? 1 : Math.min(1, age / pinDropMs)
  const eased = dropProgress * dropProgress
  const y = startY + (targetY - startY) * eased
  const x = Math.max(48, Math.min(fishingWidth - 48, pinX ?? rodX))
  const fontPx = Math.max(18, Math.min(26, Math.round(ringRadius * 0.78)))
  const landAge = reduced ? 0 : Math.max(0, age - pinDropMs)
  const rippleProgress = Math.min(1, landAge / 750)
  out.x = x
  out.y = y
  out.startY = startY
  out.targetY = targetY
  out.waterBottom = waterBottom
  out.ringRadius = ringRadius
  out.shaftBelow = shaftBelow
  out.fontPx = fontPx
  out.dropProgress = dropProgress
  out.rippleProgress = rippleProgress
  return out
}

function drawPinPlant(ctx: CanvasRenderingContext2D, run: FishingRun, surface: number, depth: number, skyScale: number, waterScale: number, unit: number, reduced: boolean) {
  const v = run.voyage
  if (!v || v.tool !== 'pin' || v.until <= run.motion) return
  const left = Math.max(0, v.until - run.motion)
  const total = v.pinTotalMs && v.pinTotalMs > 0 ? v.pinTotalMs : 6500
  const ratio = Math.max(0, Math.min(1, left / total))
  const urgent = left <= pinWarnMs
  const age = Math.max(0, run.motion - (v.pinStartMs ?? v.until - total))
  const layout = computePinPlantLayout(v.pinX, v.pinY, age, surface, depth, skyScale, waterScale, unit, reduced)
  const shake = urgent && !reduced ? Math.sin(run.motion / 38) * 2.2 : 0
  const x = layout.x + shake
  const y = layout.y
  const r = layout.ringRadius
  const ringColor = urgent ? '#ff9a3c' : '#7efce2'
  ctx.save()
  // Trail behind the pin as it falls from the hook position
  if (!reduced && layout.dropProgress < 1 && layout.y > layout.startY + layout.ringRadius + 4) {
    ctx.strokeStyle = '#9effee88'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(layout.x, Math.max(layout.startY, layout.y - 44))
    ctx.lineTo(layout.x, layout.y - r)
    ctx.stroke()
  }
  // Impact ripple at the planted base
  const rippleY = layout.targetY + r + layout.shaftBelow - 2
  if (reduced) {
    ctx.strokeStyle = '#7efce266'
    ctx.lineWidth = 2.4
    ctx.beginPath()
    ctx.ellipse(layout.x, rippleY, r * 1.45, r * 0.34, 0, 0, Math.PI * 2)
    ctx.stroke()
  } else if (layout.dropProgress >= 1 && layout.rippleProgress < 1) {
    ctx.globalAlpha = 1 - layout.rippleProgress
    ctx.strokeStyle = '#b6fff0'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.ellipse(layout.x, rippleY, r * 0.7 + layout.rippleProgress * 92, 6 + layout.rippleProgress * 18, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.globalAlpha = 1
  }
  // Planted pin shaft below the dial so it never slashes through countdown digits
  ctx.fillStyle = '#e8f4f8'
  ctx.strokeStyle = '#13243b'
  ctx.lineWidth = 1.6
  ctx.fillRect(x - 3, y + r - 3, 6, layout.shaftBelow + 3)
  ctx.strokeRect(x - 3, y + r - 3, 6, layout.shaftBelow + 3)
  // Glowing pin cap on top of the dial
  ctx.fillStyle = urgent ? '#ff7d3b' : '#ffe36e'
  ctx.beginPath()
  ctx.arc(x, y - r - 4, 7, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  // High-contrast countdown gauge dial
  ctx.fillStyle = '#091f34ee'
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#2c4c63'
  ctx.lineWidth = 4.5
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.stroke()
  ctx.strokeStyle = ringColor
  ctx.lineWidth = 4.5
  ctx.beginPath()
  ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + ratio * Math.PI * 2)
  ctx.stroke()
  const sec = Math.min(10, Math.max(0, Math.ceil(left / 1000)))
  ctx.font = pinFonts[layout.fontPx - 18]
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.strokeStyle = '#081726'
  ctx.lineWidth = 3.5
  ctx.strokeText(pinSecLabels[sec], x, y + 1)
  ctx.fillStyle = urgent ? '#ffd0a1' : '#eafff9'
  ctx.fillText(pinSecLabels[sec], x, y + 1)
  ctx.restore()
}

type Atlas = HTMLImageElement | HTMLCanvasElement
function loaded(image: Atlas) {
  return 'naturalWidth' in image ? image.naturalWidth : image.width
}

export type FishingArt = { light: HTMLCanvasElement; shore: Atlas; sea: Atlas; fish: Atlas; voxel?: boolean; angler?: HTMLCanvasElement; corgi?: HTMLCanvasElement }
const atlasRows = { minnow: 0, puffer: 1, gold: 2, boot: 3, grouper: 4, balloon: 5, tuna: 6, whale: 7, shark: 8 }

function paintAtlasFish(ctx: CanvasRenderingContext2D, art: FishingArt, kind: Fish['kind'],
  x: number, y: number, unit: number, direction: number, frame: number, tint = 0) {
  if (kind === 'bomb' || kind === 'shield' || kind === 'can' || kind === 'tire') {
    paintItem(ctx, kind, frame)
    return
  }
  if (kind === 'shark' && !art.voxel) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(direction * unit, unit)
    discoShark(ctx, frame)
    ctx.restore()
    return
  }
  const width = (kind === 'shark' ? 82 : kind === 'whale' ? 64 : isGiant(kind) ? 56 : 40) * unit
  const height = width * 0.75
  ctx.save()
  ctx.imageSmoothingEnabled = true
  ctx.translate(x, y)
  ctx.scale(direction, 1)
  ctx.drawImage(art.fish, kind === 'boot' ? 0 : frame * 128, atlasRows[kind] * 96, 128, 96,
    -width / 2, -height / 2, width, height)
  if (tint > 0) {
    ctx.beginPath()
    ctx.rect(-width / 2, -height * .05, width * .7, height * .55)
    ctx.clip()
    ctx.globalAlpha *= Math.min(.14, tint)
    ctx.filter = 'sepia(1) saturate(2) hue-rotate(155deg)'
    ctx.drawImage(art.fish, kind === 'boot' ? 0 : frame * 128, atlasRows[kind] * 96, 128, 96,
      -width / 2, -height / 2, width, height)
  }
  ctx.restore()
}

const shoreSkyColors = ['#674a7b', '#674a7b', '#684b7c', '#684b7c', '#684b7c', '#684b7c', '#694c7d', '#694c7d', '#694c7d', '#6a4c7d', '#6a4d7e', '#6a4d7e', '#6a4d7e', '#6b4e7f', '#6b4e7f', '#6b4e7f', '#6c4e7f', '#6c4f80', '#6c4f80', '#6c4f80', '#6d4f80', '#6d5081', '#6d5081', '#6e5081', '#6e5081', '#6e5182', '#6e5182', '#6f5182', '#6f5283', '#6f5283', '#705283', '#705283', '#705384', '#705384', '#715384', '#715384', '#715485', '#725485', '#725485', '#725586', '#725586', '#735586', '#735586', '#735687', '#745687', '#745687', '#745687', '#745788', '#755788', '#755788', '#755788', '#765889', '#765889', '#765889', '#76598a', '#77598a', '#77598a', '#77598a', '#785a8b', '#785a8b', '#785a8b', '#785a8b', '#795b8c', '#795b8c']

export function paintShoreSky(ctx: CanvasRenderingContext2D, scale: number, lift: number) {
  const gap = waterline * (scale - shoreArtScale(scale))
  const height = lift + gap
  if (height <= 0) return
  // Precomputed twilight shades meet the atlas top edge without replaying scenery.
  for (let i = 0; i < shoreSkyColors.length; i++) {
    ctx.fillStyle = shoreSkyColors[i]
    ctx.fillRect(0, -lift + height * i / shoreSkyColors.length, fishingWidth, height / shoreSkyColors.length + 1)
  }
}

// Keep shore art uniformly scaled and anchored to the projected waterline.
export function shoreArtScale(scale: number) {
  return Math.min(1.95, scale)
}

export function shoreProjectedX(x: number, scale: number) {
  return rodX + (x - rodX) * Math.max(1, shoreArtScale(scale))
}

export function shoreProjectedY(y: number, scale: number) {
  const artScale = shoreArtScale(scale)
  return waterline * scale + (y / scale - waterline) * artScale
}

export function zoomShore(ctx: CanvasRenderingContext2D, scale: number, surface = waterline * scale) {
  ctx.save()
  const artScale = shoreArtScale(scale)
  ctx.transform(Math.max(1, artScale), 0, 0, artScale / scale, rodX * (1 - Math.max(1, artScale)), surface - waterline * artScale)
}

function shoreLayer(ctx: CanvasRenderingContext2D, image: Atlas, row: number, scale: number, x = 0, y = 0) {
  ctx.drawImage(image, 0, row * 272, 1280, 272, x, y, 640, 136 * scale)
}

const farPeakX = [278, 294, 314, 336, 360, 442, 466, 492, 520, 550, 582, 610] as const
const farPeakW = [22, 26, 28, 30, 28, 30, 32, 34, 36, 38, 34, 30] as const
const farPeakH = [24, 34, 42, 36, 26, 22, 32, 44, 48, 38, 30, 24] as const

const midTerraceX = [454, 476, 504, 536, 568, 598] as const
const midTerraceW = [26, 32, 38, 36, 36, 42] as const
const midTerraceH = [12, 18, 24, 28, 22, 30] as const

const shoreTreeX = [24, 486, 556, 612] as const
const shoreTreeY = [102, 108, 102, 100] as const
const shoreTreeW = [34, 30, 38, 32] as const
const shoreTreeH = [22, 20, 26, 24] as const

function paintLayeredShoreDepth(ctx: CanvasRenderingContext2D, scale: number, time: number, reduced: boolean) {
  // Layer 1: pale distant mountain silhouettes with warm sunset rim light.
  ctx.save()
  ctx.globalAlpha = 0.72
  for (let i = 0; i < farPeakX.length; i++) {
    const px = farPeakX[i]
    const pw = farPeakW[i]
    const ph = farPeakH[i]
    const py = 128 - ph
    ctx.fillStyle = i % 2 === 0 ? '#8c6b94' : '#7b5c86'
    ctx.fillRect(px, py * scale, pw, ph * scale)
    ctx.fillStyle = '#d89b82'
    ctx.fillRect(px, py * scale, 3, ph * scale)
    ctx.fillRect(px, py * scale, pw * 0.45, 2 * scale)
  }
  ctx.restore()

  // Layer 2: mid-ground terraced cliffs and flat-topped voxel trees on the far bank.
  for (let i = 0; i < midTerraceX.length; i++) {
    const tx = midTerraceX[i]
    const tw = midTerraceW[i]
    const th = midTerraceH[i]
    const ty = 132 - th
    ctx.fillStyle = '#5e4658'
    ctx.fillRect(tx, ty * scale, tw, th * scale)
    ctx.fillStyle = '#8b6255'
    ctx.fillRect(tx, ty * scale, Math.max(4, tw * 0.25), th * scale)
    ctx.fillStyle = '#758b4e'
    ctx.fillRect(tx, ty * scale, tw, 4 * scale)
    ctx.fillStyle = '#b9bb65'
    ctx.fillRect(tx, ty * scale, tw * 0.55, 1.5 * scale)
  }

  for (let i = 0; i < shoreTreeX.length; i++) {
    const cx = shoreTreeX[i]
    const cy = shoreTreeY[i]
    const cw = shoreTreeW[i]
    const ch = shoreTreeH[i]
    // Trunk
    ctx.fillStyle = '#4a353e'
    ctx.fillRect(cx + cw * 0.42, (cy + 6) * scale, 5, (ch - 2) * scale)
    // Main flat canopy & sunlit upper edge
    ctx.fillStyle = '#496744'
    ctx.fillRect(cx, cy * scale, cw, 9 * scale)
    ctx.fillStyle = '#6f8a4b'
    ctx.fillRect(cx + 3, (cy - 5) * scale, cw - 6, 7 * scale)
    ctx.fillStyle = '#c2bc62'
    ctx.fillRect(cx + 3, (cy - 5) * scale, cw * 0.55, 2 * scale)
    ctx.fillRect(cx, cy * scale, 5, 4 * scale)
  }

  // Layer 3: foreground reeds and sunset water-edge reflection shimmer.
  ctx.fillStyle = '#334d42'
  ctx.fillRect(4, 114 * scale, 5, 20 * scale)
  ctx.fillRect(11, 118 * scale, 4, 16 * scale)
  ctx.fillRect(18, 120 * scale, 4, 14 * scale)
  ctx.fillStyle = '#5c7c4e'
  ctx.fillRect(4, 114 * scale, 2, 10 * scale)
  ctx.fillRect(11, 118 * scale, 2, 8 * scale)

  const shimmer = reduced ? 0 : Math.sin(time * 2.4) * 3
  ctx.save()
  ctx.globalAlpha = 0.34
  ctx.fillStyle = '#ffd588'
  ctx.fillRect(458 + shimmer, 133 * scale, 52, 2 * scale)
  ctx.fillRect(532 - shimmer * 0.7, 133 * scale, 64, 2 * scale)
  ctx.fillStyle = '#fff1b8'
  ctx.fillRect(408 + shimmer * 0.5, 134 * scale, 28, 1.5 * scale)
  ctx.restore()
}

export const catchPoseDurationMs = 1050
export const catchPoseReducedMs = 650

const catchDropTargetX = [182, 190, 198, 206, 212, 224] as const
const catchDropStartX = [193, 196, 200, 205, 209, 215] as const
const catchDropStartY = [78, 80, 79, 81, 82, 81] as const
const catchDropStartMs = [90, 90, 90, 140, 140, 140] as const
const catchDropPeak = [8, 10, 6, 7, 9, 5] as const
const catchDropEndMs = [510, 530, 550, 520, 540, 555] as const
const catchStreakX = [188, 183] as const
const catchStreakY = [76, 79] as const
const catchBoundBottom = [9, 15, 13] as const

function isValidCatchFeedback(run: FishingRun) {
  if (run.feedback === 'practice') return true
  if (run.feedback === null) return false
  return Object.hasOwn(catchTypes, run.feedback) && catchTypes[run.feedback as keyof typeof catchTypes].points > 0
}

export function catchPoseElapsed(run: FishingRun, reduced = false) {
  if (run.phase === 'aim' && run.lastCatchCredited && (run.awarded > 0 || run.feedback === 'practice') && isValidCatchFeedback(run)) {
    const age = run.motion - run.feedbackAt
    const limit = reduced ? catchPoseReducedMs : catchPoseDurationMs
    if (age >= 0 && age < limit) return age
  }
  return -1
}

export function catchFishAngleDeg(ageMs: number, reduced = false) {
  if (reduced || ageMs <= 0 || ageMs >= 640) return 0
  if (ageMs < 100) return (ageMs / 100) * -5
  if (ageMs < 240) return -5 + ((ageMs - 100) / 140) * 7
  if (ageMs < 420) return 2 + ((ageMs - 240) / 180) * -4
  return -2 + ((ageMs - 420) / 220) * 2
}

function drawCatchPoseWater(ctx: CanvasRenderingContext2D, run: FishingRun, scale: number, grip = 264, actors: Lagoon | null = null) {
  const poseAge = catchPoseElapsed(run, false)
  if (poseAge < 0 || poseAge >= 560) return
  const held = actors?.fishRig?.activeReady ? actors.fishRig.heldFish : null
  if (!held || isGiant(held.kind)) return
  const size = grip < 215 ? .77 : grip < 250 ? .9 : 1
  const bob = catchBodyBob(poseAge, false)
  ctx.save()
  ctx.translate(grip - 264 * size, 120 * scale * (1 - size))
  ctx.scale(size, size)
  // Two 3x1 bright step streaks right next to the tail, fading out after 100ms
  if (poseAge >= 90 && poseAge < 190) {
    const sp = (poseAge - 90) / 100
    ctx.globalAlpha = 1 - sp
    ctx.fillStyle = '#F3FFFF'
    for (let i = 0; i < 2; i++) {
      ctx.fillRect(catchStreakX[i] - sp * 4, (catchStreakY[i] + bob - sp * 2) * scale, 3, 1 * scale)
    }
  }
  // Six 3x3 square droplets in 2 staggered clusters (90ms tail, 140ms belly), gone before 560ms
  for (let i = 0; i < 6; i++) {
    const t0 = catchDropStartMs[i]
    const t1 = catchDropEndMs[i]
    if (poseAge < t0 || poseAge >= t1) continue
    const p = (poseAge - t0) / (t1 - t0)
    const sx = catchDropStartX[i]
    const tx = catchDropTargetX[i]
    const sy = catchDropStartY[i] + bob
    const ty = tx < 0 || tx > 296 ? 136 : 120
    const dx = sx + (tx - sx) * p
    const dy = (sy + (ty - sy) * p * p - catchDropPeak[i] * 4 * p * (1 - p)) * scale
    ctx.globalAlpha = p > 0.78 ? (1 - p) / 0.22 : 1
    ctx.fillStyle = '#23657C'
    ctx.fillRect(dx, dy, 3, 3 * scale)
    ctx.fillStyle = '#A8F0FA'
    ctx.fillRect(dx + 0.5, dy + 0.5 * scale, 2, 2 * scale)
    ctx.fillStyle = '#F3FFFF'
    ctx.fillRect(dx + 0.5, dy + 0.5 * scale, 1, 1 * scale)
  }
  ctx.restore()
}

export function catchBodyBob(ageMs: number, reduced = false) {
  if (reduced || ageMs < 0 || ageMs >= 120) return 0
  return Math.sin((ageMs / 120) * Math.PI) * 2
}

export function catchLowerOffset(ageMs: number, reduced = false) {
  if (reduced || ageMs < 900) return 0
  const p = Math.min(1, Math.max(0, (ageMs - 900) / 150))
  return p * p * (3 - 2 * p) * 10
}

export function anglerV7Pose(run: FishingRun, reduced = false) {
  if (catchPoseElapsed(run, reduced) >= 0) return 5
  if (run.feedback === 'miss' && run.motion - run.feedbackAt < 900) return 4
  if ((run.biteEffectMs ?? Infinity) < 150) return 1
  if (run.phase === 'fight') return lineLoad(run) > .55 ? 2 : 3
  if (run.caught) return 3
  return 0
}

export function anglerV7Arm(run: FishingRun, reduced: boolean) {
  return reduced || !run.caught ? 0 : Math.sin(run.motion / 90) * .035 * lineLoad(run)
}
export function anglerV7Reel(run: FishingRun, reduced: boolean) {
  return reduced || !run.caught ? 0 : run.motion / 120
}
export function anglerV7Pivot(ctx: CanvasRenderingContext2D, scale: number, y: number, angle: number) {
  ctx.translate(264, y * scale)
  ctx.scale(1, scale)
  ctx.rotate(angle)
  ctx.scale(1, 1 / scale)
  ctx.translate(-264, -y * scale)
}
function drawAnglerLayer(ctx: CanvasRenderingContext2D, atlas: HTMLCanvasElement, row: number, scale: number) {
  ctx.drawImage(atlas, row % 2 * 320, Math.floor(row / 2) * 240, 320, 240, 160, 20 * scale, 160, 120 * scale)
}

function paintShore(ctx: CanvasRenderingContext2D, image: Atlas, run: FishingRun, scale: number,
  crane: boolean, splash: boolean, slip: number, grip = 264, celebrating = false, jokeAge = 0, pierOnly = false, angler?: HTMLCanvasElement, reduced = false, actors: Lagoon | null = null, lowQuality = false) {
  if (pierOnly) {
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, 86 * scale, 296, 50 * scale)
    ctx.clip()
    shoreLayer(ctx, image, 0, scale)
    ctx.restore()
  } else {
    shoreLayer(ctx, image, 0, scale)
    shoreLayer(ctx, image, 1, scale)
    shoreLayer(ctx, image, 2, scale)
    shoreLayer(ctx, image, 3, scale)
    paintLayeredShoreDepth(ctx, scale, reduced ? 0 : run.motion / 1000, reduced)
  }
  const hop = celebrating ? Math.abs(Math.sin(Math.max(0, jokeAge) / 180)) * 9 * scale : 0
  if (crane) {
    ctx.save()
    if (hop) ctx.translate(0, -hop * 0.55)
    shoreLayer(ctx, image, 7, scale)
    shoreLayer(ctx, image, 8, scale)
    ctx.restore()
  } else if (!splash) {
    // Keep the angler's feet on the boards and the palm on the handle.
    const size = grip < 215 ? .77 : grip < 250 ? .9 : 1
    ctx.save()
    ctx.translate(grip - 264 * size, 120 * scale * (1 - size) - hop)
    ctx.scale(size, size)
    if (angler) {
      const pose = anglerV7Pose(run, reduced)
      const row = pose * 3
      const poseAge = pose === 5 ? catchPoseElapsed(run, reduced) : -1
      const heldCandidate = run.phase === 'aim' && actors?.fishRig?.activeReady ? actors.fishRig.heldFish : null
      const held = heldCandidate && !isGiant(heldCandidate.kind) ? heldCandidate : null
      const bodyBob = pose === 5 ? catchBodyBob(poseAge, reduced) : 0
      if (bodyBob !== 0) {
        ctx.save()
        ctx.translate(0, bodyBob * scale)
      }
      const anglerLayer = !reduced && pose === 0 && run.motion % 3600 < 110 ? 18 : !reduced && pose === 1 ? 19 : held && pose === 5 ? 20 : pose === 5 && run.phase === 'aim' ? 0 : row
      drawAnglerLayer(ctx, angler, anglerLayer, scale)
      if (held && pose === 5 && poseAge >= 0) {
        // Palm pivot (207,81) on the continuous diagonal arm; compensate shore zoom and angler scale.
        const gripX = 207
        const gripY = 81
        const artScale = shoreArtScale(scale)
        const zoomX = Math.max(1, artScale) * size
        const zoomY = artScale * size
        const slotIdx = held.kind === 'puffer' ? 1 : held.kind === 'gold' ? 2 : 0
        const bellyOffset = catchBoundBottom[slotIdx]
        const angleRad = catchFishAngleDeg(poseAge, reduced) * Math.PI / 180
        ctx.save()
        ctx.translate(gripX, gripY * scale)
        ctx.scale(1 / zoomX, scale / zoomY)
        ctx.rotate(angleRad)
        // Rest fish belly squarely on the palm (x=207, y=81) instead of touching only the snout.
        ctx.translate(2, 1 - bellyOffset)
        const savedDir = held.direction
        held.direction = 1
        const drew = drawActor(ctx, actors, run, held, 1, 0, lowQuality)
        held.direction = savedDir
        if (!drew) {
          ctx.fillStyle = '#82e5cf'
          ctx.strokeStyle = '#30243f'
          ctx.lineWidth = 1.2
          ctx.beginPath()
          ctx.moveTo(-22, -6); ctx.lineTo(-12, -1); ctx.lineTo(-1, -5)
          ctx.lineTo(8, 1); ctx.lineTo(-1, 7); ctx.lineTo(-12, 3); ctx.lineTo(-22, 8)
          ctx.closePath(); ctx.fill(); ctx.stroke()
        }
        ctx.restore()
        // 3 warm-gold star glints (180-720ms) for rare fish or combo >= 3; 1 static mark if reduced.
        if (held.rare || run.combo >= 3) {
          if (reduced) {
            ctx.fillStyle = '#ffdf74'
            ctx.fillRect(gripX - 20, (gripY - 14) * scale, 4, 4 * scale)
          } else if (poseAge >= 180 && poseAge < 720) {
            const sp = (poseAge - 180) / 540
            ctx.save()
            ctx.globalAlpha = Math.sin(sp * Math.PI)
            ctx.fillStyle = '#fff2a6'
            for (let i = 0; i < 3; i++) {
              const gx = gripX - 18 - i * 11
              const gy = (gripY - 14 - (i % 2) * 7 - sp * 5) * scale
              ctx.fillRect(gx - 2, gy, 5, 1.5 * scale)
              ctx.fillRect(gx, gy - 2 * scale, 1.5, 5 * scale)
            }
            ctx.restore()
          }
        }
      }
      if (bodyBob !== 0) ctx.restore()
      ctx.save()
      anglerV7Pivot(ctx, scale, 93, anglerV7Arm(run, reduced))
      drawAnglerLayer(ctx, angler, row + 1, scale)
      ctx.restore()
      ctx.save()
      anglerV7Pivot(ctx, scale, 99, anglerV7Reel(run, reduced))
      drawAnglerLayer(ctx, angler, row + 2, scale)
      ctx.restore()
    } else {
    // Shear only above the palm. The lower body and handle stay registered.
    if (slip) {
      const lean = -.14 * slip
      ctx.save()
      ctx.transform(1, 0, lean / scale, 1, -91 * lean, 0)
      ctx.drawImage(image, 0, 4 * 272, 1280, 182, 0, 0, 640, 91 * scale)
      ctx.restore()
      ctx.drawImage(image, 0, 4 * 272 + 182, 1280, 90, 0, 91 * scale, 640, 45 * scale)
    } else shoreLayer(ctx, image, 4, scale)
    }
    if (run.anchor) shoreLayer(ctx, image, 5, scale)
    if (run.rod === 'motor') shoreLayer(ctx, image, 6, scale)
    ctx.restore()
  }
}

const spriteRows = { minnow: 0, puffer: 1, gold: 2, boot: 3 }
const giantColors = { grouper: '#456d7d', balloon: '#feab77', tuna: '#52aab5', whale: '#7d91bb' }
const fishColors = { minnow: '#61d8ce', puffer: '#fa9e77', gold: '#ffd15d', boot: '#8f8583' }

export function projectY(y: number, skyScale: number, waterScale: number) {
  return y <= waterline ? y * skyScale : waterline * skyScale + (y - waterline) * waterScale
}

function paintGiant(ctx: CanvasRenderingContext2D, kind: Giant, frame: number) {
  if (kind === 'shark') return discoShark(ctx, frame)
  const size = catchTypes[kind].radius
  const round = kind === 'balloon'
  const belly = round ? 0.72 : 0.45
  ctx.fillStyle = '#163d50'
  ctx.fillRect(-size * 1.8, -5, size * 1.9, 10)
  ctx.fillRect(-size * 1.8, (frame ? -9 : -16), 8, 25)
  ctx.fillStyle = giantColors[kind]
  ctx.fillRect(-size, -size * belly, size * 2, size * belly * 2)
  ctx.fillRect(-size * 0.7, -size * (belly + 0.15), size * 1.4, size * (belly + 0.15) * 2)
  ctx.fillStyle = '#fff1bd'
  ctx.fillRect(size * 0.58, -8, 7, 7)
  ctx.fillStyle = '#153642'
  ctx.fillRect(size * 0.66, -6, 3, 4)
  ctx.fillStyle = '#95e9df'
  ctx.fillRect(-size, size * 0.65 + 8, size * 0.75, 2)
  ctx.fillRect(-size * 1.7, size * 0.65 + 14, size * 0.92, 2)
}

function paintFish(ctx: CanvasRenderingContext2D, fish: Fish, x: number, y: number, sprites: HTMLImageElement | null, unit: number, frame: number) {
  if (fish.kind === 'bomb' || fish.kind === 'shield' || fish.kind === 'can' || fish.kind === 'tire') {
    paintItem(ctx, fish.kind, frame)
    return
  }
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(fish.direction, 1)
  if (isGiant(fish.kind)) {
    paintGiant(ctx, fish.kind, frame)
    ctx.restore()
    return
  }
  if (sprites) {
    ctx.drawImage(sprites, fish.kind === 'boot' ? 0 : frame * 32, spriteRows[fish.kind] * 24,
      32, 24, -16 * unit, -12 * unit, 32 * unit, 24 * unit)
    ctx.restore()
    return
  }
  ctx.fillStyle = fishColors[fish.kind]
  if (fish.kind === 'boot') {
    ctx.fillRect(-10, -15, 18, 25)
    ctx.fillRect(-10, 1, 30, 12)
    ctx.fillStyle = '#574a54'
    ctx.fillRect(-12, 10, 34, 5)
  } else {
    const round = fish.kind === 'puffer'
    const gold = fish.kind === 'gold'
    const radius = catchTypes[fish.kind].radius
    ctx.beginPath()
    ctx.moveTo(-8, 0)
    ctx.lineTo(gold ? -34 : -25, -11)
    ctx.lineTo(gold ? -28 : -25, 12)
    ctx.closePath()
    ctx.fill()
    ctx.beginPath()
    ctx.ellipse(0, 0, radius, round ? radius : 9, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = round ? '#ffe0a2' : gold ? '#f98b50' : '#247f8e'
    for (let i = 0; i < 3; i++) ctx.fillRect(-10 + i * 5, -6 + i * 2, 3, round ? 6 : 10)
    ctx.fillStyle = '#183340'
    ctx.fillRect(round ? 11 : 9, -4, 4, 4)
  }
  ctx.restore()
}

function paintSpot(ctx: CanvasRenderingContext2D, run: FishingRun, surface: number, height: number, time: number) {
  ctx.fillStyle = '#071c3330'
  ctx.fillRect(0, surface + height * 0.22, fishingWidth, height * 0.48)
  ctx.fillStyle = '#04122446'
  ctx.fillRect(0, surface + height * 0.7, fishingWidth, height * 0.3)
  if (run.spot === 'night') {
    ctx.fillStyle = '#09133c99'
    ctx.fillRect(0, 0, fishingWidth, height + surface)
    ctx.fillStyle = '#fff6bd'
    ctx.beginPath()
    const zoom = Math.max(1, surface / waterline)
    ctx.arc(rodX + (492 - rodX) * zoom, surface * 0.294, 31 * zoom, 0, 2 * Math.PI)
    ctx.fill()
    for (let i = 0; i < 34; i++) {
      const x = (i * 137) % fishingWidth
      const y = surface + ((i * 97) % 100) * height / 100
      ctx.fillStyle = i % 2 ? '#57f8ec99' : '#90edfe77'
      ctx.fillRect(x, y + 7 * Math.sin(i + time), 4, 4)
    }
  } else if (run.spot === 'pond') {
    ctx.fillStyle = '#28784958'
    ctx.fillRect(0, surface, fishingWidth, height)
    for (let i = 0; i < 10; i++) {
      const x = i < 4 ? 35 + i * 45 : 595 - (i - 4) * 41
      const y = surface + 6 + (i % 3) * 6 + 2 * Math.sin(i + time)
      ctx.fillStyle = i % 2 ? '#3b8752' : '#83be59'
      ctx.beginPath()
      ctx.ellipse(x, y, 30, 8, 0, 0, 6)
      ctx.fill()
      if (i % 3 === 0) {
        ctx.fillStyle = '#f585ab'
        ctx.fillRect(x - 14, y - 12, 28, 9)
        ctx.fillStyle = '#ffced0'
        ctx.fillRect(x - 7, y - 20, 14, 14)
      }
    }
    for (let side = 0; side < 2; side++) {
      for (let i = 0; i < 3; i++) {
        const lx = side ? fishingWidth - 28 - i * 16 : 28 + i * 16
        const ly = surface + height * (0.28 + i * 0.24)
        ctx.fillStyle = i % 2 ? '#29634090' : '#3a7a4f88'
        ctx.beginPath()
        ctx.ellipse(lx, ly, 24 - i * 3, 7, 0, 0.3, Math.PI * 1.9)
        ctx.fill()
      }
    }
  }
  if (run.spot === 'river' || run.event === 'current') {
    if (run.spot === 'river') {
      for (let side = -1; side <= 1; side += 2) {
        for (let i = 0; i < 14; i++) {
          const x = side < 0 ? 0 : fishingWidth - 26
          const y = surface + height * i / 14
          ctx.fillStyle = i % 2 ? '#285766' : '#366975'
          ctx.fillRect(x, y, 26, height / 14 + 1)
          ctx.fillStyle = '#97ccb7'
          ctx.fillRect(x, y, 26, 4)
          if (i % 3 === 0) {
            ctx.fillStyle = '#618e5c'
            ctx.fillRect(x + 5, y - 17, 5, 19)
            ctx.fillRect(x + 13, y - 25, 6, 26)
          }
        }
      }
    }
    ctx.fillStyle = '#79ddff28'
    ctx.fillRect(0, surface, fishingWidth, height)
    if (run.stage !== 30) {
      ctx.fillStyle = '#dbffff80'
      for (let i = 0; i < 23; i++) {
        ctx.fillRect((i * 71 + time * 190) % 710 - 70, surface + height * i / 23, 28 + i % 5 * 8, 2)
      }
    }
  }
}

function paintVisitor(ctx: CanvasRenderingContext2D, run: FishingRun, unit: number, crab = false, time = 0) {
  ctx.save()
  ctx.scale(unit, unit)
  if (run.event === 'chest') {
    ctx.fillStyle = '#fff1a5'
    ctx.fillRect(-18, -14, 36, 4)
    ctx.fillRect(-16, -17, 32, 4)
    ctx.fillStyle = '#ffac2c'
    ctx.fillRect(-13, -15, 26, 5)
    ctx.fillStyle = '#fff4ab'
    ctx.fillRect(-11, -21 - 5 * Math.sin(time * 5), 4, 4)
    ctx.fillStyle = '#ffcc4a42'
    ctx.beginPath()
    ctx.arc(0, 0, 26, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#fff19a'
    ctx.fillRect(11, -23, 3, 12)
    ctx.fillRect(7, -19, 11, 3)
    ctx.fillStyle = '#482540'
    ctx.fillRect(-18, -13, 36, 26)
    ctx.fillStyle = '#dc6e28'
    ctx.fillRect(-15, -10, 30, 20)
    ctx.fillStyle = '#ffe07d'
    ctx.fillRect(-16, -3, 32, 3)
    ctx.fillRect(-6, -5, 12, 11)
    ctx.fillStyle = '#62302c'
    ctx.fillRect(-2, -2, 4, 6)
    ctx.fillStyle = '#ffe07d'
    ctx.fillRect(-14, -10, 3, 20)
    ctx.fillRect(11, -10, 3, 20)
  } else if (crab || run.event === 'crab') {
    ctx.fillStyle = '#ff6856'
    ctx.fillRect(-11, -6, 22, 13)
    for (let side = -1; side <= 1; side += 2) {
      ctx.fillRect(side * 14 - 5, -12, 10, 10)
      ctx.fillRect(side * 11 - 3, 5, 6, 5)
      ctx.fillStyle = '#fff7d4'
      ctx.fillRect(side * 5 - 3, -9, 6, 7)
      ctx.fillStyle = '#302044'
      ctx.fillRect(side * 5 - 1, -7, 3, 4)
      ctx.fillStyle = '#ff6856'
    }
  } else {
    ctx.fillStyle = '#201c44'
    ctx.fillRect(-6, -23, 12, 9)
    ctx.beginPath()
    ctx.arc(0, 0, 20, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#fff8d0'
    ctx.strokeStyle = '#41ead5'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(0, 0, 15, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#173654'
    ctx.fillRect(-2, -11, 4, 13)
    ctx.fillRect(0, -2, 9, 4)
    ctx.rotate(time * 3)
    ctx.fillStyle = '#ff4263'
    ctx.fillRect(-1, -13, 2, 16)
  }
  ctx.restore()
}

function drawFightingFish(ctx: CanvasRenderingContext2D, run: FishingRun, fish: Fish, unit: number,
  time: number, frame: number, actors: Lagoon | null, coastAtlas: HTMLCanvasElement | null,
  fishArt: FishingArt | null, sprites: HTMLImageElement | null, reduced = false, phase5a: Phase5aArt | null = null, lowQuality = false) {
  if (drawVoyageActor(ctx, actors, coastAtlas, run, fish, unit, frame, reduced, phase5a) || drawActor(ctx, actors, run, fish, unit, time, lowQuality)) return
  if (run.stage === 8 && fish.kind === 'grouper') ctx.scale(1.35, 1.35)
  if (run.stage === 4 && fish.kind === 'grouper') koi(ctx, fish.direction, time * 2, unit, bossWarning(run) ? 1 : 0)
  else if (run.stage === 12 && fish.kind === 'tuna') riverBeast(ctx, fish.direction, time * 2, unit)
  else if (fish.visitor && (run.event === 'chest' || run.event === 'crab' || run.event === 'clock')) paintVisitor(ctx, run, unit, false, time)
  else if (fishArt) paintAtlasFish(ctx, fishArt, fish.kind, 0, 0, unit, fish.direction, frame)
  else paintFish(ctx, fish, 0, 0, sprites, unit, frame)
}

// Blend only the rendered anchor. Physics and rehook coordinates stay authoritative.
export function hookBlend(run: FishingRun) {
  if (run.phase !== 'fight' || run.settleAt === undefined) return 1
  const t = Math.min(1, (run.motion - run.settleAt) / (run.settleMs ?? 360))
  return t * t * (3 - 2 * t)
}

export function drawFishing(ctx: CanvasRenderingContext2D, backdrop: HTMLCanvasElement, run: FishingRun, reduced: boolean,
  skyScale: number, waterScale: number, sprites: HTMLImageElement | null, unit: number, art: FishingArt, shoreLift: number, pixelUnit: number,
  light: PondLight = null, ink: CanvasRenderingContext2D | null = null, cleared: Path2D | null = null, lagoon: Lagoon | null = null, coastAtlas: HTMLCanvasElement | null = null, gearImage = lagoon?.atlas, langVi = false, phase5a: Phase5aArt | null = null,
  bossLabels: readonly [string, string, string] = langVi ? defaultBossLabelsVi : defaultBossLabels, lowQuality = false, splash: Splash | null = null) {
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
  const rawTipX = rodX + (boom ? craneShiftX(boom) : 0)
  const rawTipY = mountY + (boom ? craneShiftY(boom) * skyScale : 0)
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
  if ((beam || hand) && !reduced && run.caught && run.phase === 'reel') {
    const fish = run.caught
    const start = Math.hypot(fish.x - rodX, fish.y - rodY)
    const progress = 1 - run.distance / Math.max(1, start)
    const lift = catchLift(progress, beam ? .34 : .16)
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
    paintTide(ctx, art.light, surface, waterScale, ambientTime, art.voxel, dashX, dashStrength, reduced || kelpPinStage, lowQuality)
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
      brace, seated ? undefined : rig?.gripX, celebrating, jokeAge, has5aSky || rainSky, art.angler, reduced, actors, lowQuality)
    ctx.restore()
  }
  if (art.voxel && !has5aSky && !rainSky) paintHarbour(ctx, run, time, skyScale, shoreLift, surface, jokeAge, reduced, seated ? 245 : rig?.gripX, art.corgi)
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
  ctx.imageSmoothingEnabled = false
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
    danceFloor(ctx, surface, depth * waterScale, reduced ? 0 : Math.max(0, run.motion - run.beatAt), art.voxel)
  }
  if (run.voyage) drawCoast(ctx, actors, run, surface, depth * waterScale, reduced, phase5a)
  if (kelpPinStage) drawKelpCurrent(ctx, surface, depth * waterScale, kelpCurrent.shift, kelpCurrent.velocity, kelpCurrent.visibility, projectY(pinFishLayerY, skyScale, waterScale) - surface, pinStopped30, run.stage === 86, run.stage === 86 && isPinPeak(run.stage, run.motion), pinStopped30 && (run.voyage?.until ?? 0) - run.motion <= pinWarnMs, run.motion, reduced)
  if (pinStopped30) drawPinPlant(ctx, run, surface, depth, skyScale, waterScale, unit, reduced)
  if (kelpPinStage) {
    drawPinRejectFeedback(ctx, run, skyScale, waterScale, unit, reduced)
    drawPinDeflectBurst(ctx, run, skyScale, waterScale, unit, reduced)
  }
  const target = run.phase === 'aim' ? fishingAimTarget(run) : -1
  if (run.voyage) drawFloat(ctx, run, hookX, hookY, unit, surface)
  for (let i = 0; i < run.fish.length; i++) {
    const fish = run.fish[i]
    if (!fishAvailable(run, fish, i) || fish === run.caught) continue
    const y = projectY(fish.y, skyScale, waterScale)
    if (fish.readyAt !== 0) continue
    const size = fishingRadius(fish, run.phase === 'aim' ? run.elapsed : run.castElapsed)
    const spriteSize = fish.kind === 'minnow' ? 0.8 + size / 32 : fish.kind === 'boot' ? 1 : 1.18
    const beat = reduced ? 0 : time * (5 + fish.speed * 3600) + fish.offset * 5
    const fin = Math.sin(beat)
    const swimming = !isDebris(fish.kind) && fish.kind !== 'shield'
    const kick = !reduced && run.motion - (fish.scatterAt ?? -Infinity) < 400
    const pulse = kick ? Math.sin(beat * 3) : fin
    const swimFrame = pulse < 0 ? 1 : 0
    // Visual-only escape leap from the opened chest mouth for marked fish on key stages (50 & 78).
    let drawX = fish.x
    let drawY = y
    let escapeScale = 1
    const cv = run.voyage
    if (!reduced && cv && cv.tool === 'key' && cv.marked === fish && cv.unlockAt !== undefined && cv.unlockGate !== undefined) {
      const escapeAge = run.motion - cv.unlockAt
      if (escapeAge >= 0 && escapeAge < 500) {
        const p = escapeAge / 500
        const e = 1 - (1 - p) * (1 - p) * (1 - p)
        const sx = chestMouthX(cv.unlockGate)
        const sy = chestMouthY(surface, depth * waterScale)
        const cx = sx + (fish.x - sx) * 0.45
        const cy = Math.min(sy, y) - 52 * unit
        const inv = 1 - e
        drawX = inv * inv * sx + 2 * inv * e * cx + e * e * fish.x
        drawY = inv * inv * sy + 2 * inv * e * cy + e * e * y
        escapeScale = 0.42 + 0.58 * e
        ctx.save()
        ctx.globalAlpha = Math.max(0, (1 - p * 0.85) * 0.88)
        ctx.strokeStyle = '#ffdf74aa'
        ctx.lineWidth = 4.2 * unit
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(sx, sy)
        ctx.quadraticCurveTo(sx + (drawX - sx) * 0.5, Math.min(sy, drawY) - 24 * unit * (1 - p * 0.5), drawX, drawY)
        ctx.stroke()
        ctx.strokeStyle = '#fff9d6'
        ctx.lineWidth = 1.8 * unit
        ctx.stroke()
        ctx.fillStyle = '#fff7d488'
        ctx.strokeStyle = '#fff9d6cc'
        ctx.lineWidth = 1.2 * unit
        for (let b = 1; b <= 5; b++) {
          const bp = e * b / 6
          const binv = 1 - bp
          const bx = binv * binv * sx + 2 * binv * bp * cx + bp * bp * fish.x
          const by = binv * binv * sy + 2 * binv * bp * cy + bp * bp * y
          ctx.beginPath()
          ctx.arc(bx, by, (2 + b * 0.45) * unit, 0, Math.PI * 2)
          ctx.fill()
          ctx.stroke()
        }
        ctx.restore()
      }
    }
    ctx.save()
    ctx.translate(drawX, drawY)
    if (escapeScale !== 1) ctx.scale(escapeScale, escapeScale)
    const hidden = (run.stage === 60 || run.voyage?.coast.habitat === 'abyss') && fish.kind === 'grouper' && !lanternOpen(run.motion, run.stage)
    if (run.stage && !hidden) {
      if (swimming && !fish.visitor && !reduced) {
        swimWake(ctx, fish.direction, unit, beat, isGiant(fish.kind), kick)
      }
      ctx.fillStyle = '#08193a45'
      ctx.beginPath()
      ctx.ellipse(-4 * unit, 13 * unit, (isGiant(fish.kind) ? 29 : 15) * unit, 4 * unit, 0, 0, Math.PI * 2)
      ctx.fill()
    }
    const rareScale = fish.kind === 'puffer' ? size / 20 : 1
    if (fish.rare && !hidden) {
      ctx.fillStyle = '#ff9ff938'
      ctx.beginPath()
      ctx.ellipse(0, 0, 24 * rareScale * unit, 17 * rareScale * unit, 0, 0, Math.PI * 2)
      ctx.fill()
    }
    if (fish.kind === 'gold') {
      ctx.fillStyle = '#ffcf5121'
      ctx.beginPath()
      ctx.ellipse(0, 0, 18 * unit, 13 * unit, 0, 0, Math.PI * 2)
      ctx.fill()
      const shine = (1 + pulse * 0.5) * unit
      ctx.fillStyle = '#fff2a7'
      ctx.fillRect(9 * unit - shine * 3, -10 * unit, 6 * shine, unit)
      ctx.fillRect(8.5 * unit, -9.5 * unit - 3 * shine, unit, 6 * shine)
    }
    const fishRot = fish.direction * pulse * (kick ? 0.21 : swimming ? 0.075 : 0.16)
    ctx.rotate(fishRot)
    if (fish.kind === 'puffer') ctx.scale(size / 20 - pulse * 0.035, size / 20 + pulse * 0.065)
    if (run.stage && swimming && !fish.visitor && !reduced) ctx.scale(1 + 0.045 * fin, 1 - 0.035 * fin)
    if (fish.power) {
      const power = powers[fish.power]
      ctx.scale(unit, unit)
      ctx.fillStyle = '#0c3144de'
      ctx.strokeStyle = '#aaffdc'
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.arc(0, 0, 18, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      if (gearImage) {
        ctx.drawImage(gearImage, power.cell % 4 * 128, Math.floor(power.cell / 4) * 128, 128, 128, -21, -21, 42, 42)
      } else {
        ctx.font = '22px sans-serif'
        ctx.textAlign = 'center'
        ctx.fillStyle = '#ffefbb'
        ctx.fillText(power.icon, 0, 8)
      }
    } else if (!drawVoyageActor(ctx, actors, coastAtlas, run, fish, unit, swimFrame, reduced, phase5a) && !drawActor(ctx, actors, run, fish, unit, time, lowQuality)) {
      if (run.stage === 8 && fish.kind === 'grouper') ctx.scale(1.35, 1.35)
      if (run.stage === 4 && fish.kind === 'grouper') koi(ctx, fish.direction, time, unit, bossWarning(run) ? 1 : 0)
      else if (run.stage === 12 && fish.kind === 'tuna') riverBeast(ctx, fish.direction, time, unit)
      else if (fish.kind === 'bomb' || fish.kind === 'shield' || fish.kind === 'can' || fish.kind === 'tire') {
        ctx.scale(unit * 0.86, unit * 0.86)
        paintItem(ctx, fish.kind, time)
      } else if (fish.visitor && (run.event === 'chest' || run.event === 'crab' || run.event === 'clock')) paintVisitor(ctx, run, unit, false, time)
      else if (fishArt) paintAtlasFish(ctx, fishArt, fish.kind, 0, 0, unit, fish.direction, swimFrame, fishDepthTint(fish.y, lowQuality))
      else paintFish(ctx, fish, 0, 0, sprites, unit * spriteSize, swimFrame)
    }
    if (fish.kind === 'boot' && (run.stage || run.count.boot % 2 === 0)) {
      ctx.save()
      ctx.scale(unit * fish.direction, unit)
      ctx.translate(-4, -13 + pulse * 2)
      if (actors?.loaded) drawThief(ctx, actors, 42)
      else {
        ctx.fillStyle = '#361934'
        ctx.fillRect(-10, -9, 20, 18)
        ctx.fillStyle = '#ff6689'
        for (let arm = -1; arm <= 1; arm++) {
          ctx.fillRect(arm * 7 - 2, 5, 5, 9 + 4 * Math.sin(beat + arm * 2))
        }
        ctx.fillStyle = '#ff83ac'
        ctx.beginPath()
        if (art.voxel) ctx.rect(-8, -7, 16, 14)
        else ctx.arc(0, 0, 7, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#241b46'
        ctx.fillRect(-6, -3, 12, 5)
        ctx.fillStyle = '#fff'
        ctx.fillRect(-5, -2, 3, 3)
        ctx.fillRect(2, -2, 3, 3)
      }
      ctx.restore()
    }
    ctx.restore()
    if (fish.rare && !hidden) {
      const rx = (22 * rareScale + 3) * unit
      const ry = (15 * rareScale + 3) * unit
      const arm = 2.6 * unit
      const core = 3 * unit
      for (let j = 0; j < 6; j++) {
        const orbit = (reduced ? 0 : time * 2) + j * Math.PI / 3
        const sx = fish.x + Math.cos(orbit) * rx
        const sy = y + Math.sin(orbit) * ry
        ctx.fillStyle = j % 2 ? '#ffc6fc' : '#74ffff'
        ctx.fillRect(sx - core * 0.5, sy - core * 0.5, core, core)
        ctx.fillRect(sx - arm, sy - unit * 0.7, arm * 2, unit * 1.4)
        ctx.fillRect(sx - unit * 0.7, sy - arm, unit * 1.4, arm * 2)
      }
    }
    if (swimming && !hidden && run.iceUntil > run.motion) {
      ctx.fillStyle = '#8bf8ff55'
      ctx.strokeStyle = '#dbffff'
      ctx.lineWidth = 2 * unit
      ctx.beginPath()
      ctx.ellipse(fish.x, y, (isGiant(fish.kind) ? 39 : 23) * unit, 17 * unit, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    }
    const hazard = isDebris(fish.kind) || (run.stage === 59 && fish.species === 'Jellyfish') ||
      (run.stage === 31 && !fish.species && fish.kind === 'minnow')
    if (run.stage && fish.power) {
      powerTag(ctx, fish.x, y, unit, powerTagText[fish.power])
    }
    if (kelpPinStage && fish.tool === 'pin' && !pinStopped30) {
      const deflectAge = run.voyage?.pinDeflectAt !== undefined ? run.motion - run.voyage.pinDeflectAt : Infinity
      const warnFlash = deflectAge < 1800 || (!run.lastCatchCredited && run.feedback === 'minnow' && run.motion - run.feedbackAt < 1800)
      const peak = run.stage !== 86 || isPinPeak(run.stage, run.motion)
      drawPinBeacon(ctx, fish.x, y, unit, time, reduced, warnFlash, peak)
    } else if (pearlStage && fish.tool === 'pearl' && !pearlLit) {
      drawPearlBeacon(ctx, fish.x, y, unit, time, reduced)
    } else if (floatStage && fish.tool === 'float' && !floatLit) {
      const warnFlash = run.voyage?.warnToolAt !== undefined && run.motion - run.voyage.warnToolAt < toolWarnMs
      drawToolBeacon(ctx, fish.x, y, unit, time, reduced, warnFlash)
    } else if (keyOrbStage && (fish.tool === 'key' || fish.tool === 'orb') && (run.stage === 82 ? !openGate82 : !run.voyage?.marked)) {
      const warnFlash = run.voyage?.warnToolAt !== undefined && run.motion - run.voyage.warnToolAt < toolWarnMs
      drawToolBeacon(ctx, fish.x, y, unit, time, reduced, warnFlash)
    } else if (bellStage && fish.tool === 'bell' && !bellLit) {
      const warnFlash = run.voyage?.warnToolAt !== undefined && run.motion - run.voyage.warnToolAt < toolWarnMs
      drawToolBeacon(ctx, fish.x, y, unit, time, reduced, warnFlash)
    } else if (lensStage && fish.tool === 'lens' && !toolActive) {
      const warnFlash = run.voyage?.warnToolAt !== undefined && run.motion - run.voyage.warnToolAt < toolWarnMs
      drawToolBeacon(ctx, fish.x, y, unit, time, reduced, warnFlash)
    } else if (knotStage && fish.tool === 'knot' && run.voyage && !run.voyage.charges && !run.voyage.saved) {
      const warnFlash = run.voyage?.warnToolAt !== undefined && run.motion - run.voyage.warnToolAt < toolWarnMs
      drawToolBeacon(ctx, fish.x, y, unit, time, reduced, warnFlash)
    } else if (sinkerStage && fish.tool === 'sinker' && !toolActive) {
      const warnFlash = run.voyage?.warnToolAt !== undefined && run.motion - run.voyage.warnToolAt < toolWarnMs
      drawToolBeacon(ctx, fish.x, y, unit, time, reduced, warnFlash)
    } else if (flagStage && fish.tool === 'flag' && !toolActive) {
      const warnFlash = run.voyage?.warnToolAt !== undefined && run.motion - run.voyage.warnToolAt < toolWarnMs
      drawToolBeacon(ctx, fish.x, y, unit, time, reduced, warnFlash)
    } else if (run.stage && fish.tool && !reduced) {
      toolHalo(ctx, fish.x, y, unit, time)
    }
    if (run.stage && !fish.power && (hazard || fish.visitor)) {
      itemBadge(ctx, fish.x, y, unit, hazard)
    }
    if (run.voyage?.rehookUntil && isGiant(fish.kind) && !hasRehookDecoy(run)) {
      if (run.stage === 100 || run.stage === 92) {
        ctx.strokeStyle = run.stage === 100 ? '#ffde83' : '#ffb692'
        ctx.lineWidth = 2 * unit
        ctx.beginPath()
        ctx.moveTo(fish.x - 48 * unit, y + 16 * unit)
        ctx.quadraticCurveTo(fish.x, y - 10 * unit, fish.x + 48 * unit, y + 16 * unit)
        ctx.stroke()
      }
      ctx.strokeStyle = run.stage === 76 ? '#f4ccff' : '#a0faff'
      ctx.lineWidth = 2 * unit
      const ripple = reduced ? 0 : (run.motion % 800) / 80
      ctx.beginPath()
      ctx.ellipse(fish.x, y + 20 * unit, (28 + ripple) * unit, 6 * unit, 0, 0, Math.PI * 2)
      ctx.stroke()
    }
    if ((run.stage === 11 && fish.kind === 'boot') || ((run.stage === 81 || run.stage === 91) && fish.species)) {
      const edge = fish.x + fish.direction * 23 * unit
      ctx.strokeStyle = fish.kind === 'boot' ? '#ff988e' : '#fff3aa'
      ctx.lineWidth = 2 * unit
      ctx.beginPath()
      ctx.moveTo(edge, y - 4 * unit)
      ctx.lineTo(edge + fish.direction * 5 * unit, y)
      ctx.lineTo(edge, y + 4 * unit)
      ctx.stroke()
    }
    if (!hidden && isGiant(fish.kind)) {
      ctx.fillStyle = '#afe7df'
      ctx.fillRect(fish.x - 8, y - 25, 4, 4)
      ctx.fillRect(fish.x + 5, y - 35, 5, 5)
    }
    const wpKind = bossWeakpointKind(run, fish)
    const has5aAnchor = isGiant(fish.kind) && phase5aBossAnchorX(run.stage) !== 0
    if (wpKind || has5aAnchor) {
      const bossSize = unit * 3.65 * size / 43
      const wx = has5aAnchor ? anchorCanvasX(run.stage, fish.x, fish.direction, bossSize, fishRot) : weakpointX(run, fish)
      const wy = has5aAnchor ? anchorCanvasY(run.stage, y, fish.direction, bossSize, fishRot) : projectY(weakpointY(run, fish), skyScale, waterScale)
      const wr = hookRadius(run, fish, run.elapsed)
      const hitWp = target === i && !run.voyage?.rehookUntil
      if (wpKind) {
        const bx = armorBodyX(run, fish)
        const br = armorBodyRadius(run, fish)
        ctx.save()
        ctx.strokeStyle = '#97dbff88'
        ctx.lineWidth = 2 * pixelUnit
        ctx.beginPath()
        ctx.arc(bx, y, br * 0.72, -0.7, 0.7)
        ctx.stroke()
        ctx.beginPath()
        ctx.arc(bx, y, br * 0.72, Math.PI - 0.7, Math.PI + 0.7)
        ctx.stroke()
        ctx.restore()
      }
      ctx.save()
      ctx.strokeStyle = hitWp ? '#73ffae' : '#ffe99d'
      ctx.lineWidth = (hitWp ? 2.4 : 1.6) * pixelUnit
      if (!hitWp) ctx.setLineDash(dashOpen)
      ctx.beginPath()
      ctx.arc(wx, wy, wr, 0, Math.PI * 2)
      ctx.stroke()
      ctx.setLineDash(dashNone)
      ctx.fillStyle = hitWp ? '#73ffae' : '#ffe99d'
      ctx.beginPath()
      ctx.arc(wx, wy, 3 * pixelUnit, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    } else if (target === i && (!hidden || run.stage === 60 || run.stage === 96) && !run.voyage?.rehookUntil) {
      const pinTarget = kelpPinStage && fish.tool === 'pin'
      const pinPeakOk = !pinTarget || run.stage !== 86 || isPinPeak(run.stage, run.motion)
      const perfect = (pinTarget && pinPeakOk) || (run.stage && !fish.visitor && swimming && !isGiant(fish.kind) && fishingAimTarget(run, 0, true) === i)
      const dangerTarget = isDebris(fish.kind) || (run.stage === 31 && !fish.species && !fish.power) || (run.stage === 59 && fish.species === 'Jellyfish')
      ctx.strokeStyle = dangerTarget ? '#ff8e7a' : pinTarget && !pinPeakOk ? '#8cb6d9' : perfect ? '#73ffae' : '#fff0b6'
      ctx.lineWidth = 1.5 * pixelUnit
      ctx.beginPath()
      const ring = run.stage ? Math.max((fish.species ? 15 : 19) * unit, hookRadius(run, fish, run.elapsed)) : size
      ctx.arc(fish.x, y, ring, 0, Math.PI * 2)
      if (perfect) {
        ctx.lineWidth *= 1.65
        ctx.moveTo(fish.x - 7 * unit, y - ring - unit * 8)
        ctx.lineTo(fish.x, y - ring - unit * 3)
        ctx.lineTo(fish.x + 7 * unit, y - ring - unit * 8)
        for (let k = 0; k < 4; k++) {
          const a = k * Math.PI / 2
          ctx.moveTo(fish.x + Math.cos(a) * (ring - 3 * unit), y + Math.sin(a) * (ring - 3 * unit))
          ctx.lineTo(fish.x + Math.cos(a) * (ring + 4 * unit), y + Math.sin(a) * (ring + 4 * unit))
        }
      } else if (dangerTarget) {
        ctx.moveTo(fish.x, y - ring - unit * 11)
        ctx.lineTo(fish.x, y - ring - unit * 5)
        ctx.moveTo(fish.x, y - ring - unit * 3)
        ctx.lineTo(fish.x, y - ring - unit * 1.5)
      }
      ctx.stroke()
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
  if (!reduced && jokeAge < 540 && run.awarded > 0 && run.lastCatch &&
    (run.feedback === run.lastCatch || run.feedback === 'pearl') && !isGiant(run.lastCatch)) {
    const progress = jokeAge / 540
    ctx.save()
    ctx.globalAlpha = 1 - progress
    ctx.strokeStyle = run.perfect ? '#ffeb89' : '#a6fff5'
    ctx.lineWidth = 2 * pixelUnit
    ctx.beginPath()
    ctx.ellipse(rodX, surface, (8 + progress * 42) * unit, (2 + progress * 9) * unit, 0, 0, Math.PI * 2)
    ctx.stroke()
    for (let i = 0; i < 10; i++) {
      const dx = (i % 2 ? -1 : 1) * (8 + i * 5) * progress
      const dy = progress * (progress * 104 - 89 - i % 3 * 15)
      ctx.fillStyle = i % 3 || !run.perfect ? '#b4fff1' : '#ffdc6e'
      ctx.fillRect(rodX + dx * unit, surface + dy * unit, 3 * unit, 3 * unit)
    }
    ctx.restore()
    if (run.perfect) paintCatchSparkles(ctx, rodX, surface, unit, progress)
  }
  if (run.phase === 'rescue') {
    if (run.feedback === 'crab') {
      ctx.translate(rodX, surface + 26)
      ctx.scale(1.6, 1.6)
      paintVisitor(ctx, run, unit, true)
    } else {
      rodThief(ctx, run, surface, depth * waterScale, reduced, art.voxel, actors, atlas)
    }
    ctx.restore()
    return
  }

  // Render the luminous shaft behind a catch, keeping fish colors readable.
  if (atlas && beam && run.caught) {
    rodLine(ctx, atlas, skin, unit, time, tipX, tipY, hookX, hookY, radius, cue === 'release', tipX, tipY, 0, load)
  }
  const caughtRot = !reduced && run.caught ? run.caught.direction * (-0.35 + sweep * (cue ? .12 + load * .32 : .13) + (cue === 'bite' ? -0.18 * caughtProfile.windup : 0)) : 0
  if (run.caught) {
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
    drawFightingFish(ctx, run, run.caught, unit, time, frame, actors, coastAtlas, fishArt, sprites, reduced, phase5a, lowQuality)
    ctx.restore()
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
          ctx.fillRect(tx - sz * 0.5, ty - sz * 0.5, sz, sz)
        }
      }
    }
    if (fishArt && run.caught.kind === 'whale' && visibleY <= waterline) {
      paintSpout(ctx, hookX + run.caught.direction * 4 * unit, hookY - 12 * unit, (reduced ? 13 : 16) * unit, unit, art.voxel)
    }
    if (cue === 'release' || cue === 'bite' || run.phase === 'land') {
      const spray = reduced ? 0 : (run.motion % 270) / 270
      ctx.fillStyle = '#b2f5eb'
      for (let i = -2; i <= 2; i++) {
        const x = hookX + i * (12 + spray * 10) - sway * spray * 2
        const y = hookY - Math.abs(i) * (5 + spray * 12 + load * 4)
        if (hookY <= surface + 14 * unit) ctx.fillRect(x, y, 5, 4)
        else {
          ctx.strokeStyle = '#b2f5eb'
          ctx.lineWidth = 1.5
          ctx.beginPath()
          if (art.voxel) ctx.rect(x - 3, y - 11, 6, 6)
          else ctx.arc(x, y - 8, 2 + Math.abs(i), 0, Math.PI * 2)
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
        ctx.fillRect(hookX + Math.cos(a) * (10 + biteProgress * 16) * unit, hookY + Math.sin(a) * (10 + biteProgress * 16) * unit, 3 * unit, 3 * unit)
      }
      ctx.restore()
    }
  }

  if (run.phase === 'splash' || (run.phase === 'celebrate' && run.feedback === 'whale')) {
    ctx.restore()
    return
  }
  const animatedAngle = reduced ? 0 : celebrating ? run.angle - 0.14 - 0.08 * Math.sin(time * 9) : run.angle
  const cleanFlick = run.stage === 4 && !reduced && (run.releaseGrade === 'good' || run.releaseGrade === 'perfect') && run.releasedAt !== undefined
    ? Math.max(0, 1 - (run.motion - run.releasedAt) / 220) * 18 : 0
  if (!craneUnlocked(run)) {
    zoomShore(ctx, skyScale)
    const whip = run.phase === 'cast' && !reduced && run.motion - run.castAt < 140 ? -11 * (1 - (run.motion - run.castAt) / 140) : 0
    const weightBend = run.caught ? (run.puffed ? 16 : isGiant(run.caught.kind) ? 14 : 7) : 0
    const bend = (celebrating ? 54 : cue === 'release' ? 126 - cleanFlick : cue === 'bite' ? 106
      : run.phase === 'land' ? 67 : run.caught ? 88 + weightBend + (run.held ? 14 : 0) : 70) + whip
    if (run.gear && atlas) {
      ctx.save()
      ctx.translate(rodX, mountY)
      ctx.scale(1, skyScale)
      rodBody(ctx, atlas, skin, rodLayout[skin].size, time, animatedAngle, !!run.caught, extension, drop, brace, boom, run.caught ? tensionBend(caughtProfile.weight, load, reduced) : 0)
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
      ctx.fillRect(279 + run.slips * (cue ? 6 : 0), 105 * skyScale, 17, 13 * skyScale)
      ctx.fillStyle = '#ffc36c'
      ctx.fillRect(283 + run.slips * (cue ? 6 : 0), 108 * skyScale, 9, 7 * skyScale)
    }
    ctx.restore()
  }

  const emptyReturn = run.phase === 'reel' && !run.caught
  const lineColor = cue === 'release' ? '#ff8c73' : emptyReturn ? '#a9c0d1' : load > .85 ? '#ff725e' : load > .45 ? '#ffc16a' : '#fff0b6'
  ctx.lineCap = 'round'
  if (run.phase === 'celebrate' || (run.phase === 'done' && run.bossLanded)) {
    const x = celebrateX - 4 * unit
    const y = celebrateY
    if (atlas) {
      rodLine(ctx, atlas, skin, unit, time, tipX, tipY, x, y, 33, false)
      rodEnd(ctx, atlas, skin, x, y, unit, time, 0, true, run.perfect, 1)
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
    if (atlas) {
      if (!beam && skin !== 3) {
        rodLine(ctx, atlas, skin, unit, time, tipX, tipY, endX, endY, 0, false)
        rodEnd(ctx, atlas, skin, endX, endY, unit, time, Math.atan2(endX - tipX, endY - tipY), false, false, grip)
      }
    } else {
      ctx.beginPath()
      ctx.moveTo(tipX, tipY)
      const surfaceDistance = (waterline - rodY) / cos
      if (surfaceDistance < 49) ctx.lineTo(rodX + sin * surfaceDistance, surface)
      ctx.lineTo(endX, endY)
      strokeLine(ctx, lineColor, pixelUnit)
    }
    const guideLength = run.stage === 1 ? 216 : run.stage === 2 ? 192 : run.stage === 3 ? 168 : 120
    for (let distance = beam || skin === 3 ? 24 : 60; distance <= guideLength; distance += 12) {
      const x = rodX + distance * sin
      const y = projectY(rodY + distance * cos, skyScale, waterScale)
      ctx.fillStyle = '#493349'
      ctx.fillRect(x - 1.5 * pixelUnit, y - 1.5 * pixelUnit, 3 * pixelUnit, 3 * pixelUnit)
      ctx.fillStyle = lineColor
      ctx.fillRect(x - pixelUnit, y - pixelUnit, 2 * pixelUnit, 2 * pixelUnit)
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
    if (submerged) {
      const wakeX = crosses ? entryX : rodX + (pinX - rodX) * (surface - tipY) / (pinY - tipY)
      paintWake(ctx, wakeX, surface, time, art.voxel)
      const hitAge = run.motion - run.waterHitAt
      if (!reduced && hitAge >= 0 && hitAge < 420) {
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
    if (atlas) {
      const tangent = Math.atan2(pinX - entryX - 2 * slack, pinY - entryY)
      if (skin !== 3 || extension === 1) {
        rodEnd(ctx, atlas, skin, pinX, pinY, unit, time, tangent, !!run.caught, !!run.caught && run.perfect, skin === 5 && cue && !reduced ? grip * (.66 + .34 * load) : grip)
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
        for (let i = -2; i <= 2; i++) ctx.fillRect(run.hookX + i * 9, surface - Math.abs(i) * 5, 4, 4)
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

function strokeLine(ctx: CanvasRenderingContext2D, color: string, unit: number) {
  ctx.lineWidth = 4 * unit
  ctx.strokeStyle = '#493349'
  ctx.stroke()
  ctx.lineWidth = 2 * unit
  ctx.strokeStyle = color
  ctx.stroke()
}

export function drawFestivalPhoto(ctx: CanvasRenderingContext2D, backdrop: HTMLCanvasElement, run: FishingRun, kind: Giant, art?: FishingArt) {
  ctx.setTransform(0.3, 0, 0, 0.3, 0, 0)
  const shore = art && loaded(art.shore) ? art.shore : null
  const fish = art && loaded(art.fish) ? art : null
  if (art && loaded(art.sea)) ctx.drawImage(art.sea, 0, 0, 1280, 208, 0, waterline, 640, 104)
  else ctx.drawImage(backdrop, 0, 0)
  if (shore) paintShore(ctx, shore, run, 1, false, kind === 'whale', 0)
  else if (art && loaded(art.sea)) ctx.drawImage(backdrop, 0, 0, 640, 136, 0, 0, 640, 136)
  if (art?.voxel) {
    paintHarbour(ctx, run, 0, 1, 0, waterline, 430, true)
    if (kind !== 'whale') {
      ctx.fillStyle = '#ffd87a'
      for (let i = 0; i < 10; i++) ctx.fillRect(264 + i * 7, 91 - i * 4, 8, 5)
      ctx.fillStyle = '#fff0b6'
      ctx.fillRect(319, 63, 3, 94)
    }
  }
  drawFestivalReaction(ctx, run, 1, waterline, 430, false, kind, true, shore, fish)
  if (kind !== 'whale') {
    if (fish) paintAtlasFish(ctx, fish, kind, 327, 181, 2.2, 1, 0)
    else {
      ctx.save()
      ctx.translate(327, 181)
      paintGiant(ctx, kind, 0)
      ctx.restore()
    }
  }
}

const craneUnlocked = (run: FishingRun) => !run.stage && (run.festival.album & 7) === 7

// Both poses share the same chassis, driver and boom, anchored at the cable tip.
function paintCrane(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(1, scale)
  ctx.fillStyle = '#49384b'
  ctx.fillRect(-105, 23, 69, 10)
  ctx.fillRect(-100, 29, 16, 10)
  ctx.fillRect(-57, 29, 16, 10)
  ctx.fillStyle = '#89726d'
  ctx.fillRect(-96, 32, 7, 5)
  ctx.fillRect(-53, 32, 7, 5)
  ctx.fillStyle = '#ffc453'
  ctx.fillRect(-108, 15, 74, 11)
  ctx.fillRect(-102, -8, 36, 26)
  ctx.fillRect(-105, -11, 42, 5)
  ctx.fillStyle = '#335765'
  ctx.fillRect(-98, -4, 27, 19)
  ctx.fillStyle = '#6bc9af'
  ctx.fillRect(-92, 7, 15, 8)
  ctx.fillStyle = '#ffc49b'
  ctx.fillRect(-90, 0, 12, 9)
  ctx.fillStyle = '#544059'
  ctx.fillRect(-91, -2, 14, 4)
  ctx.fillRect(-81, 3, 2, 2)
  ctx.fillStyle = '#d18b39'
  ctx.fillRect(-66, 6, 20, 14)
  ctx.fillRect(-54, -20, 12, 31)
  ctx.fillStyle = '#ffda75'
  ctx.fillRect(-52, -22, 15, 10)
  ctx.fillRect(-40, -29, 17, 9)
  ctx.fillRect(-26, -24, 16, 8)
  ctx.fillRect(-13, -17, 12, 9)
  ctx.fillRect(-5, -10, 8, 7)
  ctx.fillStyle = '#7a533e'
  ctx.fillRect(-4, -5, 8, 6)
  ctx.restore()
}

// Crop just the head so limbs can move independently of the seated sprite.
function anglerHead(ctx: CanvasRenderingContext2D, shore: Atlas | null, voxel = false) {
  const v7 = (shore as (Atlas & { angler?: HTMLCanvasElement; corgi?: HTMLCanvasElement }) | null)?.angler
  if (v7) {
    ctx.drawImage(v7, 96, 6 * 240 + 66, 118, 74, -30, -46, 59, 37)
  } else if (shore) {
    if (voxel) ctx.drawImage(shore, 414, 1192, 118, 74, -30, -46, 59, 37)
    else ctx.drawImage(shore, 398, 1156, 92, 88, -23, -53, 46, 44)
  } else {
    ctx.fillStyle = '#ffc49b'
    ctx.fillRect(-14, -36, 28, 27)
    ctx.fillStyle = '#412e4f'
    ctx.fillRect(6, -30, 5, 7)
  }
}

function tumblingAngler(ctx: CanvasRenderingContext2D, shore: Atlas | null, voxel: boolean | undefined, wave: number) {
  ctx.lineCap = 'round'
  for (let side = -1; side <= 1; side += 2) {
    ctx.save()
    ctx.translate(side * 8, 12)
    ctx.rotate(side * (0.45 + wave * 0.93))
    ctx.fillStyle = '#412e4f'
    ctx.fillRect(-5, 0, 11, 21)
    ctx.fillStyle = '#fff2cf'
    ctx.fillRect(-5, 17, 16, 7)
    ctx.restore()
  }
  ctx.fillStyle = '#167078'
  ctx.fillRect(-17, -10, 34, 26)
  ctx.fillStyle = '#40d1b1'
  ctx.fillRect(-12, -9, 27, 21)
  anglerHead(ctx, shore, voxel)
  ctx.save()
  ctx.translate(-13, -4)
  ctx.rotate(0.45 + 1.22 * wave)
  ctx.fillStyle = '#ffbd86'
  ctx.fillRect(-33, -5, 33, 10)
  ctx.fillRect(-39, -8, 13, 15)
  ctx.restore()
  ctx.fillStyle = '#ffbd86'
  ctx.fillRect(6, -10, 27, 10)
}

// Rotate the outlet around the hand or cab. Keep the cable in world space so
// the fish stays attached throughout the stumble, launch and water impact.
function draggedRig(ctx: CanvasRenderingContext2D, atlas: HTMLCanvasElement, id: number, x: number, y: number,
  fishX: number, fishY: number, unit: number, time: number, wave: number, slip: number, flight: number,
  shore: Atlas | null, voxel?: boolean) {
  const rig = rodLayout[id]
  const angle = rig.tilt * (slip + .18 * wave + 1.3 * flight)
  const shrink = 1 - .33 * flight
  const dx = (rodX - rig.gripX) * shrink
  const dy = (rig.originY - 95) * shrink
  const tipX = x + dx * Math.cos(angle) - dy * Math.sin(angle)
  const tipY = y + dx * Math.sin(angle) + dy * Math.cos(angle)
  rodLine(ctx, atlas, id, unit, time, tipX, tipY, fishX, fishY, 32, true)
  if (!rig.seated) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    ctx.scale(shrink, shrink)
    ctx.translate(-24, 4)
    tumblingAngler(ctx, shore, voxel, wave)
    ctx.restore()
  }
  ctx.translate(tipX, tipY)
  ctx.rotate(angle)
  rodBody(ctx, atlas, id, rig.size * shrink, time, 0, true, 1)
}

// The pilot bobs up with the vehicle. Other rigs float beside the hat.
function resurface(ctx: CanvasRenderingContext2D, atlas: HTMLCanvasElement, id: number, time: number,
  shore: Atlas | null, voxel?: boolean) {
  if (rodLayout[id].seated) {
    ctx.translate(id === 1 ? 40 : 8, id === 1 ? -42 : 12)
    ctx.rotate(-.2)
    rodBody(ctx, atlas, id, 112, time, 0, false, 0)
    return
  }
  ctx.translate(-32, 0)
  anglerHead(ctx, shore, voxel)
  ctx.translate(id === 2 ? 95 : 112, id === 5 ? -31 : id === 3 ? -7 : -26)
  ctx.rotate(-.16 + .07 * Math.sin(time * 5))
  rodBody(ctx, atlas, id, 88, time, 0, false, 0)
  if (id === 2) rodEnd(ctx, atlas, id, 2, -12, .66, time, Math.PI, false, false)
}

function drawFestivalReaction(ctx: CanvasRenderingContext2D, run: FishingRun, scale: number, surface: number,
  age: number, reduced: boolean, feedback: FishingRun['feedback'], photo = false, shore: Atlas | null = null, fish: FishingArt | null = null, unit = 2.2, coastAtlas: HTMLCanvasElement | null = null, actors: Lagoon | null = null, sprites: HTMLImageElement | null = null, seated = false, atlas?: HTMLCanvasElement, phase5a: Phase5aArt | null = null) {
  const fighting = run.phase === 'fight'
  const splashing = run.phase === 'splash'
  const landed = (run.phase === 'celebrate' || photo) && isGiant(feedback)
  const whale = landed && feedback === 'whale'
  const y = 117 * scale
  const slip = fighting ? run.slips * 6 : 0
  const airborneCrane = whale
  if (!shore && !splashing && craneUnlocked(run) && !airborneCrane) paintCrane(ctx, rodX, rodY * scale, scale)
  if (!shore && !splashing && !seated && !craneUnlocked(run) && !whale) {
    const cheerHop = !reduced && landed ? Math.abs(Math.sin(Math.max(0, age) / 180)) * 8 * scale : 0
    ctx.save()
    ctx.translate(slip + (atlas && run.gear ? rodLayout[run.gear.rodId].gripX - 264 : 0), -cheerHop)
    ctx.fillStyle = '#473750'
    ctx.fillRect(224, 121 * scale, 14, 15 * scale)
    ctx.fillRect(247, 122 * scale, 14, 14 * scale)
    ctx.fillStyle = '#77c4ab'
    ctx.fillRect(222, 103 * scale, 36, 21 * scale)
    if (run.festival.album) {
      ctx.fillStyle = run.anchor ? '#f9ca73' : '#806977'
      ctx.fillRect(222, 118 * scale, 36, 5 * scale)
      ctx.fillStyle = '#77584e'
      ctx.fillRect(239, 117 * scale, 6, 7 * scale)
    }
    ctx.fillStyle = '#ffc49b'
    ctx.fillRect(227, 81 * scale, 26, 23 * scale)
    ctx.fillRect(250, 107 * scale, 24, 8 * scale)
    ctx.fillStyle = '#533f60'
    ctx.fillRect(225, 77 * scale, 28, 11 * scale)
    ctx.fillRect(247, 92 * scale, 4, 4 * scale)
    ctx.fillStyle = '#ffe2a0'
    ctx.fillRect(220, 82 * scale, 42, 5 * scale)
    ctx.restore()
  }
  if (!shore) {
    // The reader lowers the newspaper during a tug; the cook brings a tiny plate.
    ctx.fillStyle = '#69535c'
    ctx.fillRect(149, y, 53, 8)
    ctx.fillStyle = '#798ca4'
    ctx.fillRect(164, y - 26, 21, 27)
    ctx.fillStyle = '#d1aba1'
    ctx.fillRect(163, y - 43, 24, 19)
    ctx.fillStyle = '#fff0d2'
    ctx.fillRect(174, fighting || splashing || landed ? y - 9 : y - 29, 19, 13)
  }
  if (fighting && run.slips && !craneUnlocked(run)) {
    ctx.fillStyle = '#fc9f64'
    ctx.fillRect(292, y + 7, 16, 6)
    ctx.fillRect(312, y + 10, 16, 6)
  }
  if (age < 1000 && feedback === 'pearl') {
    ctx.fillStyle = '#bd6990'
    ctx.fillRect(310, surface + 15, 34, 12)
    ctx.fillStyle = '#ffe2d5'
    ctx.fillRect(321, surface + 7, 12, 12)
    ctx.fillStyle = '#fff1bd'
    ctx.fillRect(325, surface + 4, 4, 18)
  }
  if (splashing) {
    const impact = age - impactMs
    const slip = Math.min(1, age / stumbleMs)
    const flight = Math.min(1, Math.max(0, (age - stumbleMs) / (impactMs - stumbleMs)))
    const skin = atlas && run.gear ? run.gear.rodId : -1
    const wave = reduced ? 0 : Math.sin(age / 70)
    const pivot = skin < 0 ? 242 : rodLayout[skin].gripX
    const x = pivot + 47 * slip + (380 - pivot - 47) * flight
    const bodyY = (95 + 41 * flight * flight - (seated || skin === 5 ? 16 : 43) * Math.sin(Math.PI * flight)) * scale
    const pullX = 404 + slip * (atlas ? 32 : 52) + 290 * Math.max(0, impact / 840) ** 2
    const pullY = surface + (86 + 10 * Math.sin(age / 80)) * scale
    const time = reduced ? 0 : run.motion / 1000
    const toolUnit = unit / Math.max(1, scale)
    if (!reduced && impact < 0) {
      if (atlas && skin >= 0) {
        ctx.save()
        ctx.scale(1, scale)
        draggedRig(ctx, atlas, skin, x, bodyY / scale, pullX, pullY / scale, toolUnit, time, wave, slip, flight, shore, fish?.voxel)
        ctx.restore()
      } else {
        const lean = slip * .56 + wave * .14 + flight * 1.55
        ctx.beginPath()
        ctx.moveTo(x + 90 * Math.cos(lean), bodyY + 90 * scale * Math.sin(lean))
        ctx.lineTo(pullX, pullY)
        strokeLine(ctx, '#ff947c', unit)
        ctx.save()
        ctx.translate(x, bodyY)
        ctx.scale(1, scale)
        ctx.rotate(lean)
        tumblingAngler(ctx, shore, fish?.voxel, wave)
        ctx.beginPath()
        ctx.moveTo(10, 0)
        ctx.quadraticCurveTo(67, -24 + wave * 7, 90, 0)
        ctx.strokeStyle = '#ffda6f'
        ctx.lineWidth = 6
        ctx.stroke()
        ctx.restore()
      }
      if (age < 900) {
        ctx.fillStyle = '#ff524b'
        ctx.fillRect(x + 38, bodyY - 68 * scale, 9, 21 * scale)
        ctx.fillRect(x + 38, bodyY - 43 * scale, 9, 8 * scale)
      }
    }
    if (!reduced && run.runaway && impact < 840) {
      const runUnit = run.voyage || atlas ? toolUnit : unit
      ctx.save()
      ctx.translate(pullX, pullY)
      if (run.runaway.direction < 0) ctx.scale(-1, 1)
      drawFightingFish(ctx, run, run.runaway, runUnit, time, Math.floor(age / 100) % 2, actors, coastAtlas, fish, sprites, reduced, phase5a)
      ctx.restore()
      if (atlas && skin >= 0 && impact < 0) {
        const has5aRun = isGiant(run.runaway.kind) && phase5aBossAnchorX(run.stage) !== 0
        const runSize = runUnit * 3.65 * fishingRadius(run.runaway, run.elapsed) / 43
        const endX = has5aRun ? anchorCanvasX(run.stage, pullX, run.runaway.direction, runSize, 0) : pullX
        const endY = has5aRun ? anchorCanvasY(run.stage, pullY, run.runaway.direction, runSize, 0) : pullY
        ctx.save()
        ctx.scale(1, scale)
        rodEnd(ctx, atlas, skin, endX, endY / scale, toolUnit, time, 0, true, false, 1)
        ctx.restore()
      }
    }
    const duckX = reduced ? 116 : 218 - Math.min(115, age * 0.14)
    ctx.fillStyle = '#f3c657'
    ctx.fillRect(duckX, y - 13, 30, 12)
    ctx.fillRect(duckX - 5, y - 20, 15, 14)
    ctx.fillStyle = '#e58753'
    ctx.fillRect(duckX - 12, y - 13, 10, 4)
    ctx.fillStyle = '#f98974'
    ctx.fillRect(duckX - 19, y - 9, 16, 5)
    ctx.fillStyle = '#fcdfae'
    ctx.fillRect(duckX - 20, y - 4, 17, 2)
    if (impact >= 430 || reduced) {
      const rise = reduced ? 1 : Math.min(1, (impact - 430) / 360)
      ctx.save()
      ctx.beginPath()
      ctx.rect(270, 0, 220, surface + 9)
      ctx.clip()
      ctx.translate(380, surface + 10 + (atlas ? 72 : 46) * (1 - rise) + (reduced ? 0 : 3 * Math.sin(age / 90)))
      if (atlas && skin >= 0) {
        ctx.scale(1, scale)
        resurface(ctx, atlas, skin, time, shore, fish?.voxel)
      } else anglerHead(ctx, shore, fish?.voxel)
      ctx.restore()
      ctx.fillStyle = '#b9f4e6'
      ctx.fillRect(345, surface + 8, 70, 4)
    }
    if (!reduced) spray(ctx, 380, surface, impact / 890)
  }
  const served = run.motion - run.orderAt < 1200 && !photo
  if ((!shore && (landed || served)) || (age < 1000 && feedback === 'lid')) {
    ctx.fillStyle = '#efe6ca'
    ctx.fillRect(388, y - 47, 28, 21)
    ctx.fillStyle = '#c48162'
    ctx.fillRect(392, y - 25, 22, 17)
    ctx.fillStyle = '#efe6ca'
    ctx.fillRect(389, y - 9, 27, 13)
    ctx.fillRect(367, y - 29, 19, 5)
    if (feedback === 'lid') {
      ctx.fillStyle = '#ffcb68'
      ctx.fillRect(366, y - 41 - (reduced ? 0 : Math.sin(age * Math.PI / 1000) * 14), 22, 5)
    } else {
      ctx.fillStyle = '#c0e5c4'
      ctx.fillRect(198, y - 36, 25, 6)
      ctx.fillRect(426, y - 38, 25, 6)
    }
  }
  if (!shore && landed && feedback === 'grouper') {
    ctx.save()
    ctx.translate(156, y)
    ctx.rotate(reduced ? -0.4 : -0.55 * Math.sin(age * Math.PI / 1050))
    ctx.fillStyle = '#8f694e'
    ctx.fillRect(-17, -5, 35, 8)
    ctx.fillRect(-15, 1, 6, 14)
    ctx.fillRect(11, 1, 6, 14)
    ctx.restore()
  }
  if (!shore && landed && feedback === 'tuna') {
    const spin = reduced ? 0.4 : age * 0.013
    ctx.save()
    ctx.translate(374, y - 45)
    ctx.rotate(spin)
    ctx.fillStyle = '#ffcb68'
    ctx.fillRect(-12, -3, 24, 6)
    ctx.fillRect(-3, -8, 6, 6)
    ctx.restore()
  }
  if (!shore && landed && feedback === 'balloon') {
    ctx.fillStyle = '#f5a476'
    ctx.fillRect(80, surface + 7, 55, 34)
    ctx.fillStyle = '#a16648'
    ctx.fillRect(60, surface + 4, 96, 6)
    ctx.fillRect(74, surface + 10, 5, 10)
    ctx.fillRect(140, surface + 10, 5, 10)
  }
  if (whale) {
    const time = Math.min(1, age / celebrationMs)
    const arc = reduced ? 0.82 : Math.sin(time * Math.PI)
    const lift = arc * 62 * scale
    if (fish) {
      paintAtlasFish(ctx, fish, 'whale', 500, surface + 8 * unit, unit, -1, 0)
      paintSpout(ctx, 500 - 4 * unit, surface - 4 * unit, lift, unit, fish.voxel)
    } else {
      ctx.fillStyle = '#849ec4'
      ctx.fillRect(450, surface - 16, 96, 53)
      ctx.fillRect(535, surface - 20, 30, 22)
      ctx.fillStyle = '#284754'
      ctx.fillRect(465, surface - 3, 6, 6)
      ctx.fillStyle = '#a7ebeb'
      ctx.fillRect(490, surface - lift, 8, lift)
      ctx.fillRect(479, surface - lift + 10, 6, 9)
      ctx.fillRect(505, surface - lift + 10, 6, 9)
    }
    if (airborneCrane && shore) {
      ctx.imageSmoothingEnabled = true
      // The tall voxel boom recedes as the crane flies, keeping the tip in frame.
      const zoom = fish?.voxel ? 1 - arc * 0.45 : 1
      ctx.save()
      ctx.translate(arc * 218 + 255 * (1 - zoom), 121 * scale * (1 - zoom) - lift)
      ctx.scale(zoom, zoom)
      shoreLayer(ctx, shore, 7, scale)
      shoreLayer(ctx, shore, 8, scale)
      ctx.restore()
    } else if (airborneCrane) paintCrane(ctx, rodX + arc * 218, rodY * scale - lift, scale)
  }
}

function paintSpout(ctx: CanvasRenderingContext2D, x: number, y: number, lift: number, unit: number, voxel = false) {
  if (voxel) {
    ctx.fillStyle = '#a2ffef'
    ctx.fillRect(x - 2 * unit, y - lift, 4 * unit, lift)
    for (let side = -1; side <= 1; side += 2) {
      for (let i = 1; i < 5; i++) {
        ctx.fillStyle = i % 2 ? '#f9ffdb' : '#87e5ff'
        ctx.fillRect(x + (side * i * 3 - 1.5) * unit, y - lift * (1 - i * i / 42), 3 * unit, 3 * unit)
      }
    }
    return
  }
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.quadraticCurveTo(x - 2 * unit, y - lift, x - 8 * unit, y - lift * 0.8)
  ctx.moveTo(x, y)
  ctx.quadraticCurveTo(x + 2 * unit, y - lift, x + 8 * unit, y - lift * 0.8)
  ctx.strokeStyle = '#fff2d0'
  ctx.lineWidth = 2.5 * unit
  ctx.stroke()
  ctx.strokeStyle = '#92e9db'
  ctx.lineWidth = unit
  ctx.stroke()
}

function paintCatchSparkles(ctx: CanvasRenderingContext2D, x: number, y: number, unit: number, progress: number) {
  ctx.save()
  ctx.globalAlpha = 1 - progress * 0.75
  ctx.fillStyle = '#ffe0a0'
  for (let i = 0; i < 4; i++) {
    const px = x + (i % 2 ? 1 : -1) * (19 + (i % 3) * 5 + progress * 9) * unit
    const py = y - (13 + i * 5 + progress * 10) * unit
    ctx.fillRect(px - 2 * unit, py - 0.5 * unit, 4 * unit, unit)
    ctx.fillRect(px - 0.5 * unit, py - 2 * unit, unit, 4 * unit)
  }
  ctx.restore()
}


function drawHandIcon(ctx: CanvasRenderingContext2D, x: number, y: number, unit: number, open: boolean) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(unit, unit)
  ctx.fillStyle = '#0c1b2fe6'
  ctx.strokeStyle = open ? '#ff6952' : '#0c1b2f'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.arc(0, 0, 12, 0, Math.PI * 2)
  ctx.fill()
  if (open) ctx.stroke()
  if (open) {
    ctx.fillStyle = '#ffffff'
    ctx.strokeStyle = '#0c1b2f'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.roundRect(-6, -2, 12, 9, 3)
    ctx.fill()
    ctx.stroke()
    for (let f = 0; f < 4; f++) {
      const fx = -5.5 + f * 3.2
      const fh = f === 1 || f === 2 ? 8 : 6.5
      ctx.fillRect(fx, -2 - fh, 2.4, fh)
      ctx.strokeRect(fx, -2 - fh, 2.4, fh)
    }
    ctx.fillRect(-8.5, 0, 3, 5)
    ctx.strokeRect(-8.5, 0, 3, 5)
  } else {
    ctx.fillStyle = '#e7fff3'
    ctx.strokeStyle = '#0c1b2f'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.roundRect(-6, -4, 12, 10, 3)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#b4e8d2'
    for (let k = 0; k < 3; k++) ctx.fillRect(-4.5 + k * 3.5, -2.5, 2, 3)
    ctx.fillStyle = '#e7fff3'
    ctx.fillRect(-7.5, -1, 4, 4)
    ctx.strokeRect(-7.5, -1, 4, 4)
  }
  ctx.restore()
}

function drawFightCueOverlay(ctx: CanvasRenderingContext2D, run: FishingRun, x: number, y: number, unit: number, pixelUnit: number, reduced: boolean, langVi: boolean, bossLabels: readonly [string, string, string]) {
  const cue = fishingFightCue(run)
  const warn = bossWarning(run)
  const req = Math.max(1, requiredStagePull(run))
  const fill = Math.max(0, Math.min(1, run.beatPull / req))
  const r = 28 * unit
  ctx.save()
  if (cue === 'bite') {
    ctx.strokeStyle = '#ffd97888'
    ctx.lineWidth = 2 * pixelUnit
    ctx.setLineDash(dashOpen)
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.stroke()
    ctx.setLineDash(dashNone)
  } else if (cue === 'pull') {
    ctx.strokeStyle = '#0a1c30cc'
    ctx.lineWidth = 5 * unit
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.stroke()
    if ((run.stage === 52 || run.stage === 64 || run.stage === 72) && (run.beatSlip ?? 0) > 0) {
      const slipRatio = Math.min(1 - fill, (run.beatSlip ?? 0) / req)
      const a0 = -Math.PI / 2 + fill * Math.PI * 2
      const a1 = a0 + slipRatio * Math.PI * 2
      ctx.strokeStyle = '#ff8f70'
      ctx.lineWidth = 3.2 * unit
      ctx.setLineDash(dashOpen)
      ctx.beginPath()
      ctx.arc(x, y, r, a0, a1)
      ctx.stroke()
      ctx.setLineDash(dashNone)
    }
    ctx.strokeStyle = warn ? '#ffda65' : '#73ffae'
    ctx.lineWidth = 3.4 * unit
    if (fill > 0) {
      ctx.beginPath()
      ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + fill * Math.PI * 2)
      ctx.stroke()
    }
    if (bossFeint(run)) {
      ctx.strokeStyle = '#c788ff'
      ctx.lineWidth = 2.6 * unit
      ctx.setLineDash(dashOpen)
      ctx.beginPath()
      ctx.arc(x, y, r + 5 * unit, 0, Math.PI * 2)
      ctx.stroke()
      ctx.setLineDash(dashNone)
    }
    if (reduced) {
      for (let s = 1; s <= 4; s++) {
        const a = -Math.PI / 2 + (s / 4) * Math.PI * 2
        ctx.fillStyle = fill >= s / 4 ? (warn ? '#ffda65' : '#73ffae') : '#52657d'
        ctx.fillRect(x + Math.cos(a) * r - 2 * unit, y + Math.sin(a) * r - 2 * unit, 4 * unit, 4 * unit)
      }
    }
    if (warn) {
      ctx.fillStyle = '#ffda65'
      ctx.fillRect(x - 5 * unit, y - r - 8 * unit, 3 * unit, 10 * unit)
      ctx.fillRect(x + 2 * unit, y - r - 8 * unit, 3 * unit, 10 * unit)
    }
    if (!bossFeint(run)) drawHandIcon(ctx, x, y - r - 18 * unit, unit, false)
  } else if (cue === 'release') {
    ctx.strokeStyle = '#0b182be6'
    ctx.lineWidth = 6 * unit
    ctx.beginPath()
    ctx.arc(x, y, r + 2 * unit, 0, Math.PI * 2)
    ctx.stroke()
    ctx.strokeStyle = '#ff5a45'
    ctx.lineWidth = 3.2 * unit
    ctx.beginPath()
    ctx.arc(x, y, r + 2 * unit, 0, Math.PI * 2)
    ctx.stroke()
    drawHandIcon(ctx, x, y - r - 18 * unit, unit, true)
  }
  if ((cue === 'pull' && !bossFeint(run)) || cue === 'release') {
    const pillY = Math.min(fishingHeight - 16 * unit, y + r + 18 * unit)
    const label = cue === 'release' ? bossLabels[1] : bossLabels[0]
    ctx.save()
    ctx.translate(x, pillY)
    ctx.scale(unit, unit)
    ctx.fillStyle = cue === 'release' ? '#631724ee' : warn ? '#573a0dee' : '#082a3ee8'
    ctx.strokeStyle = cue === 'release' ? '#ff947c' : warn ? '#ffda65' : '#73ffae'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.roundRect(-36, -12, 72, 24, 12)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = cue === 'release' ? '#ffe5de' : warn ? '#fff1b8' : '#c6ffe0'
    ctx.font = '800 12px system-ui'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(label, 0, 0.5, 64)
    ctx.restore()
  }
  if ((run.stage === 44 || run.stage === 104) && run.voyage) {
    const heat = Math.max(0, Math.min(100, run.voyage.heat))
    const gx = x + 36 * unit
    const gy = y - 22 * unit
    const gh = 42 * unit
    const gw = 8 * unit
    ctx.fillStyle = '#0a1c30e0'
    ctx.fillRect(gx - 2 * unit, gy - 2 * unit, gw + 4 * unit, gh + 4 * unit)
    ctx.fillStyle = '#293e58'
    ctx.fillRect(gx, gy, gw, gh)
    const hFill = gh * heat / 100
    ctx.fillStyle = heat >= 99.5 ? '#ff543c' : heat >= 60 ? '#ff9d42' : '#73e8ff'
    ctx.fillRect(gx, gy + gh - hFill, gw, hFill)
    // 60% warning notch
    const notchY = gy + gh * 0.4
    ctx.fillStyle = '#fff5bd'
    ctx.fillRect(gx - 3 * unit, notchY - unit, gw + 6 * unit, 2 * unit)
    // Thermometer bulb
    ctx.beginPath()
    ctx.arc(gx + gw * 0.5, gy + gh + 4 * unit, 5.5 * unit, 0, Math.PI * 2)
    ctx.fillStyle = heat >= 99.5 ? '#ff543c' : '#1b3550'
    ctx.fill()
    ctx.strokeStyle = '#fff5bd'
    ctx.lineWidth = 1.4 * unit
    ctx.stroke()
    if (cue === 'release' && !run.held && heat > 0) {
      ctx.strokeStyle = '#8ef8ff'
      ctx.lineWidth = 2.2 * unit
      ctx.beginPath()
      ctx.moveTo(gx + gw + 6 * unit, gy + 10 * unit)
      ctx.lineTo(gx + gw + 6 * unit, gy + 28 * unit)
      ctx.moveTo(gx + gw + 2 * unit, gy + 23 * unit)
      ctx.lineTo(gx + gw + 6 * unit, gy + 28 * unit)
      ctx.lineTo(gx + gw + 10 * unit, gy + 23 * unit)
      ctx.stroke()
    }
  }
  if (run.stage === 108 && run.voyage) {
    const shortBeat = run.beats % 2 === 1
    ctx.save()
    ctx.translate(x, y + r + 13 * unit)
    ctx.scale(unit, unit)
    ctx.fillStyle = '#0c1c30e6'
    ctx.fillRect(-20, -6, 40, 12)
    ctx.fillStyle = shortBeat ? '#ffda65' : '#73ffae'
    if (shortBeat) {
      ctx.fillRect(-7, -2.5, 14, 5)
    } else {
      ctx.fillRect(-15, -2.5, 13, 5)
      ctx.fillRect(2, -2.5, 13, 5)
    }
    ctx.restore()
  }
  if (run.stage === 120 && run.voyage) {
    const left = run.cleanBeats >= 2 ? 0 : run.cleanBeats === 1 ? 1 : 3
    ctx.save()
    ctx.translate(x, y + r + 13 * unit)
    ctx.scale(unit, unit)
    ctx.fillStyle = '#0c1c30e6'
    ctx.fillRect(-18, -6, 36, 12)
    for (let p = 0; p < 3; p++) {
      ctx.fillStyle = p < left ? '#fff6d6' : '#594478'
      ctx.fillRect(-13 + p * 10, -3, 6, 6)
    }
    ctx.restore()
  }
  if (run.stage === 52 && run.clawLostAt !== undefined && run.motion - run.clawLostAt < 900) {
    ctx.save()
    ctx.translate(x, y + r + 13 * unit)
    ctx.scale(unit, unit)
    ctx.fillStyle = '#0c1c30e6'
    ctx.fillRect(-16, -9, 32, 18)
    ctx.fillStyle = '#ff8f70'
    ctx.font = '900 13px system-ui'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('−1', 0, 0)
    ctx.restore()
  }
  if (fastNextWarning(run)) {
    ctx.save()
    ctx.translate(x, y - r - 39 * unit)
    ctx.scale(unit, unit)
    ctx.fillStyle = '#0c1c30e6'
    ctx.fillRect(-42, -9, 84, 18)
    ctx.strokeStyle = '#ffe582'
    ctx.lineWidth = 1.4
    ctx.strokeRect(-42, -9, 84, 18)
    ctx.fillStyle = '#ffe582'
    ctx.font = '900 11px system-ui'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(langVi ? 'SẮP NHANH' : 'FAST NEXT', 0, 0)
    ctx.restore()
  }
  ctx.restore()
}

function drawDiamond(ctx: CanvasRenderingContext2D, x: number, y: number, unit: number, solid: boolean, struck = false) {
  const s = 8 * unit
  ctx.save()
  ctx.translate(x, y)
  ctx.beginPath()
  ctx.moveTo(0, -s)
  ctx.lineTo(s, 0)
  ctx.lineTo(0, s)
  ctx.lineTo(-s, 0)
  ctx.closePath()
  if (solid) {
    ctx.fillStyle = '#9effea'
    ctx.fill()
    ctx.strokeStyle = '#0b1c30'
    ctx.lineWidth = 2.2 * unit
    ctx.stroke()
  } else {
    ctx.strokeStyle = '#0b1c30'
    ctx.lineWidth = 4.2 * unit
    ctx.stroke()
    ctx.strokeStyle = struck ? '#ff8f70' : '#ffffff'
    ctx.lineWidth = 2 * unit
    ctx.stroke()
    if (struck) {
      ctx.strokeStyle = '#ff6b52'
      ctx.lineWidth = 2.4 * unit
      ctx.beginPath()
      ctx.moveTo(-s * 1.1, -s * 1.1)
      ctx.lineTo(s * 1.1, s * 1.1)
      ctx.moveTo(s * 1.1, -s * 1.1)
      ctx.lineTo(-s * 1.1, s * 1.1)
      ctx.stroke()
    }
  }
  ctx.restore()
}

function drawSelectBrackets(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, unit: number) {
  const b = r + 6 * unit
  const corner = 12 * unit
  ctx.save()
  ctx.strokeStyle = '#0b1c30'
  ctx.lineWidth = 5 * unit
  ctx.beginPath()
  ctx.moveTo(x - b + corner, y - b); ctx.lineTo(x - b, y - b); ctx.lineTo(x - b, y - b + corner)
  ctx.moveTo(x + b - corner, y - b); ctx.lineTo(x + b, y - b); ctx.lineTo(x + b, y - b + corner)
  ctx.moveTo(x - b + corner, y + b); ctx.lineTo(x - b, y + b); ctx.lineTo(x - b, y + b - corner)
  ctx.moveTo(x + b - corner, y + b); ctx.lineTo(x + b, y + b); ctx.lineTo(x + b, y + b - corner)
  ctx.stroke()
  ctx.strokeStyle = '#ffe582'
  ctx.lineWidth = 2.5 * unit
  ctx.stroke()
  ctx.restore()
}

// Keep the original model on screen from the taut line through the breakaway.
// The returning fish and the tap target share the same projected centre.
function drawDive(ctx: CanvasRenderingContext2D, run: FishingRun, unit: number, sky: number,
  water: number, reduced: boolean, time: number, frame: number, actors: Lagoon | null,
  coast: HTMLCanvasElement | null, art: FishingArt | null, sprites: HTMLImageElement | null,
  atlas: HTMLCanvasElement | undefined, tipX: number, tip: number, langVi = false, phase5a: Phase5aArt | null = null, tapLabel = langVi ? 'CHẠM BOSS!' : 'TAP THE BOSS!') {
  const v = run.voyage!
  const fish = run.fish[0]
  const age = run.motion - v.landingAt! + diveMs
  const y = projectY(fish.y, sky, water)
  ctx.save()
  if (age >= diveMs - 1200 && age < diveMs) {
    const warn = (age - (diveMs - 1200)) / 1200
    const mud = run.stage === 20
    ctx.save()
    ctx.translate(fish.x, y)
    ctx.strokeStyle = mud ? '#f0bc6e' : '#9af6ff'
    ctx.lineWidth = 2 * unit
    ctx.globalAlpha = 0.45 + 0.55 * warn
    ctx.beginPath()
    ctx.ellipse(0, 12 * unit, (14 + warn * 26) * unit, (5 + warn * 7) * unit, 0, 0, Math.PI * 2)
    ctx.stroke()
    for (let i = 0; i < 6; i++) {
      const rise = (warn * 1.4 + i * 0.17) % 1
      ctx.fillStyle = mud ? (i % 2 ? '#c98e4e' : '#ffe099') : '#b8ffff'
      ctx.fillRect((i - 2.5) * 9 * unit, (14 - rise * 36) * unit, 4 * unit, 4 * unit)
    }
    ctx.restore()
  }
  if (age >= diveMs) {
    const radius = tapRadius(run, unit)
    const left = (v.rehookUntil - run.motion) / (v.rehookUntil - v.landingAt!)
    if (hasRehookTimingRing(run)) {
      const zone = rehookZone(run)
      const scale = rehookRingScale(run)
      const valid = zone === 'valid'
      if (hasRehookDecoy(run)) {
        const decoyX = twinDecoyX(run, fish)
        const decoyStruck = v.decoyHitAt !== undefined && run.motion - v.decoyHitAt < 700
        const diaY = y - radius - 14 * unit
        ctx.save()
        ctx.strokeStyle = '#9effea'
        ctx.lineWidth = 1.8 * unit
        ctx.setLineDash(dashNone)
        ctx.beginPath()
        ctx.moveTo(fish.x, y - 6 * unit)
        ctx.lineTo(fish.x, diaY + 8 * unit)
        ctx.stroke()
        ctx.strokeStyle = decoyStruck ? '#ff8f70' : '#ffffffcc'
        ctx.setLineDash(dashOpen)
        ctx.beginPath()
        ctx.moveTo(decoyX, y - 6 * unit)
        ctx.lineTo(decoyX, diaY + 8 * unit)
        ctx.stroke()
        ctx.setLineDash(dashNone)
        ctx.restore()
        drawDiamond(ctx, fish.x, diaY, unit, true)
        drawDiamond(ctx, decoyX, diaY, unit, false, decoyStruck)
        const pickX = v.rehookPickReal === false ? decoyX : fish.x
        drawSelectBrackets(ctx, pickX, y, radius * 0.72, unit)
      }
      ctx.save()
      ctx.translate(fish.x, y)
      // Fixed valid band [0.78*R .. 1.22*R]
      if (valid) {
        ctx.fillStyle = '#73ffae2e'
        ctx.beginPath()
        ctx.arc(0, 0, radius * 1.12, 0, Math.PI * 2)
        ctx.fill()
      }
      if (run.stage === 116) {
        ctx.strokeStyle = valid ? '#73ffae' : '#9ed4e6'
        ctx.lineWidth = 2.4 * unit
        for (let k = 0; k < 4; k++) {
          const a = k * Math.PI * 0.5
          ctx.beginPath()
          ctx.moveTo(Math.cos(a) * radius * 1.02, Math.sin(a) * radius * 1.02)
          ctx.lineTo(Math.cos(a) * radius * 0.68, Math.sin(a) * radius * 0.68)
          ctx.stroke()
        }
      }
      ctx.strokeStyle = '#062d48cc'
      ctx.lineWidth = 5 * unit
      ctx.beginPath()
      ctx.arc(0, 0, radius, 0, Math.PI * 2)
      ctx.stroke()
      ctx.strokeStyle = valid ? '#73ffae' : '#9ed4e6'
      ctx.lineWidth = 2.6 * unit
      ctx.beginPath()
      ctx.arc(0, 0, radius, 0, Math.PI * 2)
      ctx.stroke()
      if (!reduced) {
        ctx.strokeStyle = zone === 'early' ? '#ffe388' : valid ? '#a6fff2' : '#ff7c66'
        ctx.lineWidth = 3 * unit
        ctx.beginPath()
        ctx.arc(0, 0, radius * scale, 0, Math.PI * 2)
        ctx.stroke()
      } else {
        // Reduced-motion 3-step gauge: outer / match / inner
        for (let step = 0; step < 3; step++) {
          const activeStep = (step === 0 && zone === 'early') || (step === 1 && valid) || (step === 2 && zone === 'late')
          ctx.fillStyle = activeStep ? (step === 1 ? '#73ffae' : step === 0 ? '#ffe388' : '#ff7c66') : '#1c354f'
          ctx.fillRect((-24 + step * 17) * unit, -radius - 26 * unit, 14 * unit, 6 * unit)
        }
      }
      ctx.scale(unit, unit)
      const labelX = Math.max(66, Math.min(fishingWidth / unit - 66, fish.x / unit)) - fish.x / unit
      const labelY = y > radius + 44 * unit ? -radius / unit - 32 : radius / unit + 24
      ctx.fillStyle = '#062d48ee'
      ctx.beginPath()
      ctx.roundRect(labelX - 52, labelY - 14, 104, 28, 14)
      ctx.fill()
      ctx.strokeStyle = valid ? '#73ffae' : zone === 'early' ? '#ffe388' : '#ff7c66'
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.fillStyle = valid ? '#a6fff2' : zone === 'early' ? '#ffe388' : '#ff8c73'
      ctx.font = '800 15px system-ui'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      const text = valid ? (langVi ? 'CHẠM' : 'TAP') : zone === 'early' ? (langVi ? 'CHỜ' : 'WAIT') : (langVi ? 'MUỘN' : 'LATE')
      ctx.fillText(text, labelX, labelY, 94)
      ctx.restore()
      ctx.restore()
      return
    }
    ctx.translate(fish.x, y)
    ctx.lineWidth = 5 * unit
    ctx.strokeStyle = '#062d48ba'
    ctx.beginPath()
    ctx.arc(0, 0, radius, 0, Math.PI * 2)
    ctx.stroke()
    ctx.shadowBlur = reduced ? 0 : 12
    ctx.shadowColor = '#74ffff'
    ctx.strokeStyle = left < .3 ? '#ff895e' : '#a6fff2'
    ctx.lineWidth = 3 * unit
    ctx.beginPath()
    ctx.arc(0, 0, radius, -Math.PI / 2, Math.PI * (2 * left - .5))
    ctx.stroke()
    ctx.shadowBlur = 0
    ctx.scale(unit, unit)
    const labelX = Math.max(76, Math.min(fishingWidth / unit - 76, fish.x / unit)) - fish.x / unit
    const labelY = y > radius + 40 * unit ? -radius / unit - 21 : radius / unit + 21
    ctx.fillStyle = '#062d48'
    ctx.beginPath()
    ctx.roundRect(labelX - 70, labelY - 15, 140, 30, 15)
    ctx.fill()
    ctx.fillStyle = '#a6fff2'
    ctx.font = '800 16px system-ui'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(tapLabel, labelX, labelY, 126)
    ctx.restore()
    return
  }
  const startY = projectY(v.diveY!, sky, water)
  const struggle = age < struggleMs
  const exit = Math.max(0, (age - struggleMs) / escapeMs)
  const enter = Math.max(0, (age - struggleMs - escapeMs) / returnMs)
  const swing = struggle && !reduced ? Math.sin(age / 38) * (5 + age / 260) * unit : 0
  const x0 = v.diveX! + swing
  const y0 = startY + (struggle && !reduced ? Math.sin(age / 58) * 7 * unit : 0)
  const reel = Math.min(1, exit * 2)
  if (reel < 1) {
    const remain = (1 - reel) ** 2
    const hx = tipX + (x0 - tipX) * remain
    const hy = tip + (y0 - tip) * remain
    if (atlas && run.gear) {
      const id = run.gear.rodId
      rodLine(ctx, atlas, id, unit, time, tipX, tip, hx, hy, struggle ? 38 : 0, false)
      rodEnd(ctx, atlas, id, hx, hy, unit, time, Math.atan2(hx - tipX, hy - tip), struggle, false, struggle ? 1 : 0)
    } else {
      ctx.beginPath()
      ctx.moveTo(tipX, tip)
      ctx.quadraticCurveTo((hx + tipX) / 2 + 28 * Math.sin(reel * Math.PI), (hy + tip) / 2, hx, hy)
      ctx.arc(hx + 4, hy, 4, Math.PI, 0, true)
      strokeLine(ctx, '#fff4b0', unit)
    }
  }
  const out = Math.min(1, exit)
  const easing = 1 - (1 - enter) ** 3
  const edge = fish.direction < 0 ? -110 * unit : fishingWidth + 110 * unit
  const x = enter ? fish.x : x0 + (edge - x0) * out * out
  const fy = enter ? y + (1 - easing) * 42 * unit :
    y0 + (y - y0) * out * .72 + 36 * unit * Math.sin(out * Math.PI)
  ctx.translate(reduced ? (enter ? fish.x : x0) : x, reduced ? (enter ? y : startY) : fy)
  if (reduced) ctx.globalAlpha = enter ? easing : 1 - out
  if (!reduced) {
    swimWake(ctx, fish.direction, unit, time * 20, true, true)
    for (let i = 0; i < 14; i++) {
      const f = (age / 520 + i / 14) % 1
      const side = i % 2 ? 1 : -1
      ctx.fillStyle = i % 3 ? '#b9fff5' : '#fff3be'
      ctx.globalAlpha = 1 - f
      ctx.fillRect((side * (16 + f * 38) - fish.direction * out * f * 45) * unit,
        (f * (f * 110 - 130 - i * 2)) * unit, 4 * unit, 4 * unit)
    }
    ctx.globalAlpha = 1
    ctx.rotate(struggle ? Math.sin(age / 40) * .32 : fish.direction * .35 * Math.sin(out * Math.PI))
  }
  if (enter) ctx.scale(.5 + easing * .5, .5 + easing * .5)
  drawFightingFish(ctx, run, fish, unit, time, frame, actors, coast, art, sprites, reduced, phase5a)
  ctx.restore()
}

export function tensionBend(weight: number, load: number, reduced: boolean) { return reduced ? 0 : 24 * Math.min(1, Math.max(0, weight)) * (.4 + .6 * Math.min(1, Math.max(0, load))) }
export function tensionPitch(load: number) { return .85 + .45 * Math.min(1, Math.max(0, load)) }
