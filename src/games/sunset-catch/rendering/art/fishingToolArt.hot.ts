import { mark, markFrame } from './softPen.hot'
import { bellPulseMs, current, floatDepthY, isBellStage, isFlagStage, isFloatLit, isFloatStage, isKeyOrbStage, isKnotStage, isLensStage, isPearlLit, isPearlStage, isPinStage, isSinkerStage, pearlWarnMs, pinFishLayerY, pinWarnMs, toolBarWarnMs, unlockGuideMs } from '../../modes/voyage/voyage.hot'
import { fishingWidth, phase5aBossAnchorX, phase5aBossAnchorY, rodX, type FishingRun } from '../../gameplay/fishing.hot'
import { chestMouthX, chestMouthY } from './voyageArt.hot'
import type { Phase5aArt, Phase5aRegionLayers } from './phase5aArt'
import { projectY } from './fishingShoreArt.hot'
export function phase5aLayers(run: FishingRun, phase5a: Phase5aArt | null): Phase5aRegionLayers | null {
  if (!phase5a || !run.voyage) return null
  const h = run.voyage.coast.habitat
  if (h === 'volcanic') return phase5a.regions.volcanic
  if (h === 'clockwork') return phase5a.regions.clockwork
  if (h === 'mirage') return phase5a.regions.mirage
  if (h === 'maelstrom') return phase5a.regions.maelstrom
  if (h === 'starlight') return phase5a.regions.starlight
  return null
}

export function anchorCanvasX(stage: number, cx: number, direction: number, size: number, rot: number) {
  const lx = direction * size * phase5aBossAnchorX(stage)
  const ly = size * phase5aBossAnchorY(stage)
  return cx + lx * Math.cos(rot) - ly * Math.sin(rot)
}

export function anchorCanvasY(stage: number, cy: number, direction: number, size: number, rot: number) {
  const lx = direction * size * phase5aBossAnchorX(stage)
  const ly = size * phase5aBossAnchorY(stage)
  return cy + lx * Math.sin(rot) + ly * Math.cos(rot)
}

export const dashOpen = [6, 5]
export const dashNone: number[] = []
export const powerTagText = { extraTime: '+5s', shield: '1×', magnet: '×2', fishFreeze: '4s', turbo: '3×', timeFreeze: '5s' } as const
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
export const defaultBossLabels = ['HOLD', 'LET GO!', 'TAP THE BOSS!'] as const
export const defaultBossLabelsVi = ['GIỮ', 'NHẢ!', 'CHẠM BOSS!'] as const

const pinLayerDash = [10, 8]
const pearlTimerFonts = [
  '800 13px system-ui',
  '800 14px system-ui',
  '800 15px system-ui',
] as const

export function drawToolBeacon(ctx: CanvasRenderingContext2D, x: number, y: number, unit: number, time: number, reduced: boolean, warnFlash: boolean) {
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

export function drawFloatVeil(ctx: CanvasRenderingContext2D, run: FishingRun, surface: number, depth: number, skyScale: number, waterScale: number, unit: number) {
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

export function drawFloatCharges(ctx: CanvasRenderingContext2D, run: FishingRun, surface: number, unit: number) {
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

export function drawUnlockGuide(ctx: CanvasRenderingContext2D, run: FishingRun, surface: number, depth: number, skyScale: number, waterScale: number, unit: number, reduced: boolean) {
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

export function drawBellPulse(ctx: CanvasRenderingContext2D, run: FishingRun, skyScale: number, waterScale: number, unit: number, reduced: boolean) {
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

export function drawBellTimer(ctx: CanvasRenderingContext2D, run: FishingRun, surface: number, unit: number) {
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
  mark(ctx, x, y, barW, barH)
  ctx.fillStyle = urgent ? '#ff9a3c' : '#fff2a6'
  mark(ctx, x, y, barW * ratio, barH)
  const sec = Math.min(4, Math.max(0, Math.ceil(left / 1000)))
  const fi = unit >= 1.8 ? 2 : unit >= 1.45 ? 1 : 0
  ctx.font = pearlTimerFonts[fi]
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = urgent ? '#ffd0a1' : '#fff8d4'
  ctx.fillText(bellSecLabels[sec], x + barW + 6 * unit, y + barH * 0.5 + 0.5)
  ctx.restore()
}

export function drawLensOverlay(ctx: CanvasRenderingContext2D, run: FishingRun, surface: number, depth: number, waterScale: number, unit: number) {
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
  mark(ctx, x, y, barW, barH)
  ctx.fillStyle = urgent ? '#ff9a3c' : '#9cf2ff'
  mark(ctx, x, y, barW * ratio, barH)
  const sec = Math.min(5, Math.max(0, Math.ceil(left / 1000)))
  const fi = unit >= 1.8 ? 2 : unit >= 1.45 ? 1 : 0
  ctx.font = pearlTimerFonts[fi]
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = urgent ? '#ffd0a1' : '#e6fbff'
  ctx.fillText(lensSecLabels[sec], x + barW + 6 * unit, y + barH * 0.5 + 0.5)
  ctx.restore()
}

export function drawKnotBadge(ctx: CanvasRenderingContext2D, run: FishingRun, surface: number, unit: number) {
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

export function drawSinkerIndicator(ctx: CanvasRenderingContext2D, run: FishingRun, hookX: number, hookY: number, surface: number, unit: number, reduced: boolean) {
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

export function drawFlagCharges(ctx: CanvasRenderingContext2D, run: FishingRun, surface: number, unit: number) {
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

export function drawFlashTimer(ctx: CanvasRenderingContext2D, run: FishingRun, surface: number, unit: number) {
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
  mark(ctx, x, y, barW, barH)
  ctx.fillStyle = open ? (ratio < 0.3 ? '#ff9a3c' : '#fff2a6') : '#5d7388'
  mark(ctx, x, y, open ? barW * ratio : barW * 0.16, barH)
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

export function drawMoonTimer(ctx: CanvasRenderingContext2D, run: FishingRun, surface: number, unit: number) {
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
  mark(ctx, x, y, barW, barH)
  ctx.fillStyle = urgent ? '#ff9a3c' : '#fff2a6'
  mark(ctx, x, y, barW * ratio, barH)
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

export function drawTideCurrent(ctx: CanvasRenderingContext2D, surface: number, depth: number, flow: number, time: number, reduced: boolean) {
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

export function isRainChannelStage(stage: number) {
  return stage >= 33 && stage <= 36
}

export function rainChannelLightningActive(run: FishingRun) {
  const v = run.voyage
  if (!v || !isRainChannelStage(run.stage)) return false
  const t = run.motion
  if (run.stage === 35) return t % 3000 < 1500 && Math.floor(t / 3000) !== v.lastFlash
  if (run.stage === 36 && run.phase === 'fight') return run.cleanBeats >= 2 && t - run.beatAt < 280
  return t % 3000 < 280
}

export function drawRainChannelSky(ctx: CanvasRenderingContext2D, run: FishingRun, surface: number, shoreLift: number, reduced: boolean) {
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

export function drawRainChannelLightning(ctx: CanvasRenderingContext2D, run: FishingRun, surface: number, shoreLift: number, reduced: boolean) {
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

export function drawSplitQuotaBadge(ctx: CanvasRenderingContext2D, run: FishingRun, surface: number, unit: number) {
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

export function drawGateTimer(ctx: CanvasRenderingContext2D, run: FishingRun, surface: number, unit: number) {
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
  mark(ctx, x, y, barW, barH)
  ctx.fillStyle = left <= 2000 ? '#ff9a3c' : '#8ef0ff'
  mark(ctx, x, y, barW * ratio, barH)
  const sec = Math.min(12, Math.max(0, Math.ceil(left / 1000)))
  const fi = unit >= 1.8 ? 2 : unit >= 1.45 ? 1 : 0
  ctx.font = pearlTimerFonts[fi]
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = left <= 2000 ? '#ffd0a1' : '#e6fbff'
  ctx.fillText(gateSecLabels[sec], x + barW + 6 * unit, y + barH * 0.5 + 0.5)
  ctx.restore()
}

export function drawPearlBeacon(ctx: CanvasRenderingContext2D, x: number, y: number, unit: number, time: number, reduced: boolean) {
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

export function drawPearlVeil(ctx: CanvasRenderingContext2D, run: FishingRun, surface: number, depth: number, skyScale: number, waterScale: number, reduced: boolean) {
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

export function drawPearlTimer(ctx: CanvasRenderingContext2D, run: FishingRun, surface: number, unit: number, reduced: boolean) {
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
  mark(ctx, x, y, barW, barH)
  ctx.globalAlpha = pulse
  ctx.fillStyle = urgent ? '#ff9a3c' : '#fff09c'
  mark(ctx, x, y, barW * ratio, barH)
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

export function drawPinBeacon(ctx: CanvasRenderingContext2D, x: number, y: number, unit: number, time: number, reduced: boolean, warnFlash: boolean, peak = true) {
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

export function drawPinRejectFeedback(ctx: CanvasRenderingContext2D, run: FishingRun, skyScale: number, waterScale: number, unit: number, reduced: boolean) {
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

export function drawPinDeflectBurst(ctx: CanvasRenderingContext2D, run: FishingRun, skyScale: number, waterScale: number, unit: number, reduced: boolean) {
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

export function drawKelpCurrent(ctx: CanvasRenderingContext2D, surface: number, depth: number, shift: number, velocity: number, visibility: number, fishLayerOffset = 0, pinActive = false, stormStage = false, stormPeak = false, warning = false, time = 0, reduced = false) {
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

export function drawPinPlant(ctx: CanvasRenderingContext2D, run: FishingRun, surface: number, depth: number, skyScale: number, waterScale: number, unit: number, reduced: boolean) {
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
  mark(ctx, x - 3, y + r - 3, 6, layout.shaftBelow + 3)
  markFrame(ctx, x - 3, y + r - 3, 6, layout.shaftBelow + 3)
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
