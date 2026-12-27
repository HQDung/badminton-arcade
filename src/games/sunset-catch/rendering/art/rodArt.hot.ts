import { glint, mark, oval, pill } from './softPen.hot'
import { rodCells } from '../../gameplay/fishingRods'
import { gearAtlasHasRow, gearFxFishCell, gearFxRow, gearGullRow, gearSplitRow } from '../gearAtlas'

// Ordered like rods. tipX/Z locate the working end in the four-unit Forma
// cell. On the pier it sits at (rodX, originY), with gripX at the hand or cab.
export const rodLayout = [
  { size: 124, head: 36, tipX: 1.54, tipZ: .51, originY: 57, gripX: 233, seated: false, tilt: .52 }, // Bamboo
  { size: 122, head: 33, tipX: 1.56, tipZ: .84, originY: 60, gripX: 260, seated: true, tilt: .26 }, // Crane
  { size: 128, head: 56, tipX: 1.51, tipZ: -.09, originY: 86, gripX: 224, seated: false, tilt: .46 }, // Hand
  { size: 142, head: 29, tipX: 1.47, tipZ: -.36, originY: 77, gripX: 219, seated: false, tilt: .37 }, // Frog
  { size: 146, head: 38, tipX: .32, tipZ: -.9, originY: 102, gripX: 308, seated: true, tilt: .17 }, // UFO
  { size: 143, head: 56, tipX: 1.52, tipZ: .64, originY: 46, gripX: 207, seated: false, tilt: .27 }, // Claw
  { size: 128, head: 46, tipX: 1.625, tipZ: .71875, originY: 51, gripX: 215, seated: false, tilt: 0 }, // Pirate Cannon v4.1
  { size: 128, head: 48, tipX: 1.5, tipZ: .6875, originY: 52, gripX: 253, seated: true, tilt: 0 }, // Seagull Squadron
  { size: 128, head: 46, tipX: -0.75, tipZ: 0.44, originY: 52, gripX: 232, seated: false, tilt: 0 }, // Hover Carpet
] as const
const lines = ['#ffd47e', '#8a91a5', '', '#ff5699', '', '#675374', '#536681', '']
const dash = [3, 4]
const forkHeight = 30
const effectY = gearFxRow * 128
const cannonUpRad = 12 * Math.PI / 180
const cannonDownRad = 8 * Math.PI / 180
const gullTiltMaxRad = 6 * Math.PI / 180
const gullFlapMs = 0.18
const cannonCellBarrel = 36
const cannonCellBack = 37
const cannonCellFront = 38
const cannonPivotX = 63
const cannonPivotY = 41
const cannonMuzzleX = 116
const cannonMuzzleY = 41
const cannonBarrelLen = cannonMuzzleX - cannonPivotX
const cannonPx = rodLayout[6].size / 128
const gullCellSpread = 32
const gullCellDown = 33
const gullCellDive = 34
const gullOrbitOmega = 1.9
const gullTransitionMs = 200
const gullSplashMs = 520
const puffDx = [0.22, 0.56, 0.9]
const puffDy = [-0.14, 0.08, -0.24]
const puffBase = [0.26, 0.34, 0.2]

export function gullOrbitX(cx: number, time: number, rx: number, reduced = false) {
  return reduced ? cx + rx * 0.62 : cx + Math.cos(time * gullOrbitOmega) * rx
}

export function gullOrbitY(cy: number, time: number, ry: number, reduced = false) {
  return reduced ? cy - ry * 0.15 : cy + Math.sin(time * gullOrbitOmega) * ry
}

export function gullOrbitVx(time: number, rx: number) {
  return -Math.sin(time * gullOrbitOmega) * rx * gullOrbitOmega
}

export function gullOrbitVy(time: number, ry: number) {
  return Math.cos(time * gullOrbitOmega) * ry * gullOrbitOmega
}

export function gullOrbitScale(time: number, reduced = false) {
  if (reduced) return 0.96
  const depth = Math.sin(time * gullOrbitOmega)
  return 0.86 + 0.18 * (depth * 0.5 + 0.5)
}

export function gullTransitionDurationMs() {
  return gullTransitionMs
}

export function drawGullActor(
  ctx: CanvasRenderingContext2D,
  atlas: HTMLCanvasElement,
  x: number,
  y: number,
  unit: number,
  time: number,
  vx: number,
  vy: number,
  dive: boolean,
  caught: boolean,
  isBoss: boolean,
  scale = 1,
  reduced = false,
) {
  const hasGulls = gearAtlasHasRow(atlas.height, gearGullRow)
  const size = rodLayout[7].head * unit * scale
  const u = size / 4
  const count = caught && isBoss ? 3 : 1
  const flipX = vx < -0.001
  // Cells 32/33/34 all face right (+X). After optional scale(-1, 1), local +X maps to world (-cos(rot), sin(rot)).
  const rot = dive
    ? Math.atan2(vy, Math.max(0.001, Math.abs(vx)))
    : Math.max(-0.34, Math.min(0.28, Math.atan2(vy, Math.max(24 * unit, Math.abs(vx) * 2.2)) * 0.65))
  for (let i = count - 1; i >= 0; i--) {
    const cellId = !hasGulls ? 15
      : dive ? gullCellDive
      : reduced ? gullCellSpread
      : Math.floor((time + i * 0.06) / gullFlapMs) % 2 === 0 ? gullCellSpread : gullCellDown
    ctx.save()
    ctx.translate(x + (flipX ? i : -i) * size * 0.42, y - i * size * 0.34 - (caught ? .52 * u : 0))
    if (flipX) ctx.scale(-1, 1)
    if (rot) ctx.rotate(rot)
    if (dive && !reduced) ctx.scale(1.13, 0.89)
    model(ctx, atlas, cellId, 0, 0, size * (i === 0 ? 1 : 0.86))
    ctx.restore()
  }
}

export function drawGullFlightTrail(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  vx: number,
  vy: number,
  submerged: boolean,
  time: number,
  unit: number,
  pixelUnit: number,
) {
  const len = Math.hypot(vx, vy)
  if (len < 0.001) return
  const dx = vx / len
  const dy = vy / len
  const px = -dy
  const py = dx
  ctx.save()
  if (submerged) {
    for (let i = 0; i < 4; i++) {
      const dist = (14 + i * 11 + ((time * 42 + i * 7) % 10)) * unit
      const side = (i % 2 === 0 ? 1 : -1) * (2.5 + (i % 3) * 1.8) * unit
      const bx = x - dx * dist + px * side
      const by = y - dy * dist + py * side
      const r = (1.6 + (3 - i) * 0.65) * unit
      ctx.globalAlpha = 0.72 - i * 0.14
      ctx.strokeStyle = '#d4ffff'
      ctx.lineWidth = 1.2 * pixelUnit
      ctx.beginPath()
      ctx.arc(bx, by, r, 0, Math.PI * 2)
      ctx.stroke()
    }
  } else {
    ctx.strokeStyle = '#e8fbff'
    ctx.lineCap = 'round'
    for (let i = -1; i <= 1; i++) {
      const offset = i * 7 * unit
      const lead = (10 + Math.abs(i) * 4) * unit
      const streakLen = (i === 0 ? 28 : 20) * unit
      ctx.globalAlpha = i === 0 ? 0.68 : 0.45
      ctx.lineWidth = (i === 0 ? 2.0 : 1.3) * pixelUnit
      ctx.beginPath()
      ctx.moveTo(x - dx * lead + px * offset, y - dy * lead + py * offset)
      ctx.lineTo(x - dx * (lead + streakLen) + px * offset, y - dy * (lead + streakLen) + py * offset)
      ctx.stroke()
    }
  }
  ctx.restore()
}

export function drawGullSplash(
  ctx: CanvasRenderingContext2D,
  x: number,
  surface: number,
  hitAgeMs: number,
  unit: number,
  pixelUnit: number,
  reduced: boolean,
) {
  if (hitAgeMs < 0 || hitAgeMs >= gullSplashMs) return
  const k = hitAgeMs / gullSplashMs
  ctx.save()
  if (reduced) {
    ctx.globalAlpha = 0.45 * (1 - k)
    ctx.strokeStyle = '#c8fff5'
    ctx.lineWidth = 1.8 * pixelUnit
    ctx.beginPath()
    ctx.ellipse(x, surface, (8 + k * 24) * unit, (2 + k * 5) * unit, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
    return
  }
  for (let r = 0; r < 2; r++) {
    const rk = (hitAgeMs - r * 110) / (gullSplashMs - r * 110)
    if (rk <= 0 || rk >= 1) continue
    ctx.globalAlpha = (1 - rk) * (r === 0 ? 0.92 : 0.72)
    ctx.strokeStyle = r === 0 ? '#eaffff' : '#9ff5ff'
    ctx.lineWidth = (r === 0 ? 2.4 : 1.7) * pixelUnit * (1 - rk * 0.45)
    ctx.beginPath()
    ctx.ellipse(x, surface, (6 + rk * 36) * unit, (2 + rk * 7.5) * unit, 0, 0, Math.PI * 2)
    ctx.stroke()
  }
  const foamAlpha = Math.max(0, 1 - k * 1.45)
  if (foamAlpha > 0) {
    ctx.globalAlpha = foamAlpha * 0.9
    ctx.fillStyle = '#f2ffff'
    const fw = (16 + k * 18) * unit
    const fh = (5 + (1 - k) * 4) * unit
    ctx.beginPath()
    ctx.ellipse(x, surface, fw, fh, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  const jetK = hitAgeMs / 260
  if (jetK < 1) {
    const jetH = (12 + Math.sin(jetK * Math.PI) * 34) * unit
    const spread = (6 + jetK * 22) * unit
    ctx.globalAlpha = (1 - jetK) * 0.92
    ctx.fillStyle = '#e8ffff'
    for (let side = -1; side <= 1; side += 2) {
      ctx.beginPath()
      ctx.moveTo(x + side * 3 * unit, surface + unit)
      ctx.lineTo(x + side * (spread + 6 * unit), surface - jetH)
      ctx.lineTo(x + side * (spread - 3 * unit), surface - jetH * 0.55)
      ctx.lineTo(x + side * unit, surface + unit)
      ctx.closePath()
      ctx.fill()
    }
    ctx.globalAlpha = (1 - jetK) * 0.75
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.moveTo(x - 6 * unit, surface)
    ctx.lineTo(x, surface - jetH * 0.78)
    ctx.lineTo(x + 6 * unit, surface)
    ctx.closePath()
    ctx.fill()
  }
  const tSec = hitAgeMs / 1000
  const grav = 380 * unit
  for (let i = 0; i < 10; i++) {
    const side = i % 2 === 0 ? -1 : 1
    const tier = Math.floor(i / 2)
    const vxDrop = side * (22 + tier * 20) * unit
    const vyDrop = (118 + (tier % 3) * 38) * unit
    const dx = x + vxDrop * tSec
    const dy = surface - vyDrop * tSec + 0.5 * grav * tSec * tSec
    if (dy > surface + 3 * unit) continue
    const size = (tier < 2 ? 4.2 : 3.1) * (1 - k * 0.55) * unit
    ctx.globalAlpha = Math.max(0, 1 - k * 1.1)
    ctx.fillStyle = i % 3 === 0 ? '#ffffff' : '#c8fff5'
    mark(ctx, dx - size * 0.5, dy - size * 0.5, size, size)
  }
  ctx.restore()
}

type SnowAtlas = HTMLCanvasElement & { snowBack?: HTMLCanvasElement; snowFront?: HTMLCanvasElement }

export function gullTiltAngle(aimAngle: number) {
  return Math.max(-gullTiltMaxRad, Math.min(gullTiltMaxRad, aimAngle * 0.25))
}

export function cannonCanvasAngle(aimAngle: number) {
  // Negative canvas rotation elevates barrel (+deg); positive depresses (-deg).
  return Math.max(-cannonUpRad, Math.min(cannonDownRad, -aimAngle * 0.35))
}

export function cannonRecoilPx(recoilAgeSec: number) {
  if (recoilAgeSec < 0 || recoilAgeSec >= 0.24) return 0
  return recoilAgeSec < 0.07 ? 5 * (recoilAgeSec / 0.07) : 5 * (1 - (recoilAgeSec - 0.07) / 0.17)
}

export function cannonShiftX(rotRad: number, recoilAgeSec: number) {
  const len = (cannonBarrelLen - cannonRecoilPx(recoilAgeSec)) * cannonPx
  return len * Math.cos(rotRad) - cannonBarrelLen * cannonPx
}

export function cannonShiftY(rotRad: number, recoilAgeSec: number) {
  const len = (cannonBarrelLen - cannonRecoilPx(recoilAgeSec)) * cannonPx
  return len * Math.sin(rotRad)
}

function model(ctx: CanvasRenderingContext2D, atlas: HTMLCanvasElement, cell: number, x: number, y: number, size: number) {
  ctx.drawImage(atlas, cell % 4 * 128, Math.floor(cell / 4) * 128, 128, 128, x - size / 2, y - size / 2, size, size)
}

function glow(ctx: CanvasRenderingContext2D, atlas: HTMLCanvasElement, x: number, y: number, w: number, h: number) {
  ctx.drawImage(atlas, 128, effectY, 128, 128, x - w / 2, y - h / 2, w, h)
}

function drawCarpetStars(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, time: number, reduced: boolean, burst = false) {
  if (reduced) return
  const count = burst ? 7 : 3
  for (let i = 0; i < count; i++) {
    if (burst) {
      const a = i / count * Math.PI * 2 + time * 2.4
      const r = (18 + (i % 2) * 8 + Math.sin(time * 8 + i) * 3) * s
      glint(ctx, i % 2 === 0 ? '#ffe48b' : '#fff7cf', cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.72, (2.2 + (i % 2) * 0.8) * s, (2.2 + (i % 2) * 0.8) * s)
    } else {
      const phase = (time * 1.4 + i * 0.37) % 1
      const sx = cx + (i - 1) * 26 * s - phase * 10 * s
      const sy = cy + 6 * s + Math.sin(time * 2.6 + i * 2.1) * 8 * s
      ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.88
      glint(ctx, i === 1 ? '#fff7cf' : '#ffe08a', sx, sy, 2.2 * s, 2.2 * s)
    }
  }
  ctx.globalAlpha = 1
}

function drawHoldRing(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, holdMs: number) {
  const left = Math.max(0, 1 - holdMs / 1000)
  const steps = Math.ceil(left * 4)
  ctx.fillStyle = '#ffe08a'
  for (let i = 0; i < steps; i++) {
    const a = -Math.PI * 0.5 + i * Math.PI * 0.5
    const x = cx + Math.cos(a) * 12 * s
    const y = cy + Math.sin(a) * 5.4 * s
    mark(ctx, x - 1.6 * s, y - 1.4 * s, 3.2 * s, 2.8 * s)
  }
  ctx.strokeStyle = '#fff6c8'
  ctx.lineWidth = 1.6 * s
  ctx.beginPath()
  ctx.ellipse(cx, cy, 15 * s, 7 * s, 0, 0, Math.PI * 2)
  ctx.stroke()
}

export const carpetCellIcon = 39
export const carpetCellFlat = 40
export const carpetCellScoop = 41
export const carpetCellRoll = 42
export const carpetCellTassel = 43
export const carpetMissGagMs = 550
export const carpetDiveTransitionMs = 300
export const carpetHoverScale = 0.9

const carpetWaveStrips = 16
const carpetWaveFreq = Math.PI * 2.2
const carpetWaveSpeed = 3.6
// Shared bottom-left tassel knot in cell 40's 4-unit space (1 unit = 32px in 128px cell).
const carpetKnotUnitX = -1.42
const carpetKnotUnitY = 0.44
const carpetKnotNormT = (carpetKnotUnitX + 2) / 4

export function carpetHoverBobY(time: number, scale: number, reduced = false) {
  return reduced ? 0 : Math.sin(time * 2.0) * 3.0 * scale
}

// Shared wring-shake & hop motion reused by BOTH the miss roll (rodBody) and the catch roll wrap.
export function carpetRollShake(k: number, reduced = false) {
  return reduced ? 0 : Math.sin(k * Math.PI * 5) * (1 - k * 0.65) * 0.22
}

export function carpetRollHop(k: number, scale: number, reduced = false) {
  return reduced ? 0 : Math.sin(k * Math.PI) * -9 * scale
}

function drawCarpetWaterDrops(ctx: CanvasRenderingContext2D, k: number, s: number, alphaScale = 1) {
  const a = Math.max(0, (1 - k * 1.15) * alphaScale)
  if (a <= 0.02) return
  ctx.fillStyle = '#c8fff5'
  for (let i = 0; i < 6; i++) {
    const dir = i % 2 === 0 ? -1 : 1
    const tier = Math.floor(i / 2)
    const dx = dir * (16 + tier * 9 + k * 28) * s
    const dy = (-6 - tier * 5 + k * k * 42) * s
    ctx.globalAlpha = a
    mark(ctx, dx - 1.8 * s, dy - 1.8 * s, 3.6 * s, 3.6 * s)
  }
  ctx.globalAlpha = 1
}

export function carpetStateBank(time: number, angle: number, holdMs: number, reduced = false) {
  if (holdMs > 0) return Math.max(-0.52, Math.min(0.52, Math.PI * 0.2 - angle * 0.58))
  return reduced ? 0 : Math.sin(time * 2.0) * 0.025 + angle * 0.04
}

export function carpetStateShrink(holdMs: number) {
  return holdMs > 800 ? 1 - 0.12 * Math.min(1, (holdMs - 800) / 200) : 1
}

export function carpetStateBrakeX(holdMs: number, scale: number) {
  return holdMs > 0 ? Math.min(1, holdMs / 80) * 2.5 * scale : 0
}

// Pure scalar helpers so rodBody and fishingArt compute the EXACT same bottom-left tassel knot.
export function carpetKnotLocalX(size: number, time: number, angle: number, holdMs: number, reduced = false) {
  const s = size / 128
  const u = size / 4
  const bank = carpetStateBank(time, angle, holdMs, reduced)
  const shrink = carpetStateShrink(holdMs)
  const lx = carpetKnotUnitX * u
  const ly = carpetKnotUnitY * u * shrink
  return -carpetStateBrakeX(holdMs, s) + lx * Math.cos(bank) - ly * Math.sin(bank)
}

export function carpetKnotLocalY(size: number, time: number, angle: number, holdMs: number, reduced = false) {
  const s = size / 128
  const u = size / 4
  const bank = carpetStateBank(time, angle, holdMs, reduced)
  const shrink = carpetStateShrink(holdMs)
  const bobY = holdMs > 0 ? 0 : carpetHoverBobY(time, s, reduced)
  const lx = carpetKnotUnitX * u
  const ly = carpetKnotUnitY * u * shrink
  return bobY + lx * Math.sin(bank) + ly * Math.cos(bank)
}

// Legacy exports kept stable; horizontal figure-8 is intentionally disabled.
export function carpetOrbitX(cx: number, _time: number, _rx: number, _reduced = false) {
  return cx
}

export function carpetOrbitY(cy: number, time: number, ry: number, reduced = false) {
  return reduced ? cy : cy + Math.sin(time * 2.0) * Math.min(ry, 3.0)
}

function carpetWaveWeight(t: number) {
  // Smoothly pins wave displacement to 0 at the bottom-left tassel knot, then ramps up across the cloth.
  const d = Math.abs(t - carpetKnotNormT)
  const k = Math.min(1, d / 0.24)
  return k * k * (3 - 2 * k)
}

function drawCarpetWave(
  ctx: CanvasRenderingContext2D,
  atlas: HTMLCanvasElement,
  size: number,
  phase: number,
  amp: number,
  reduced: boolean,
  withTassels: boolean,
  tasselSway: number,
  pinBottomLeft = false,
  leftCurl = 0,
  rightCurl = 0,
) {
  const srcX = carpetCellFlat % 4 * 128
  const srcY = Math.floor(carpetCellFlat / 4) * 128
  const srcW = 128 / carpetWaveStrips
  const dstW = size / carpetWaveStrips
  const half = size * 0.5
  const curling = leftCurl > 0.001 || rightCurl > 0.001

  if (reduced && !curling || (amp <= 0.001 && !curling)) {
    model(ctx, atlas, carpetCellFlat, 0, 0, size)
  } else {
    for (let i = 0; i < carpetWaveStrips; i++) {
      const t0 = i / carpetWaveStrips
      const t1 = (i + 1) / carpetWaveStrips
      const w0 = pinBottomLeft ? carpetWaveWeight(t0) : 1
      const w1 = pinBottomLeft ? carpetWaveWeight(t1) : 1
      const c0 = t0 < 0.5 ? -Math.pow((0.5 - t0) * 2, 1.85) * leftCurl : -Math.pow((t0 - 0.5) * 2, 1.85) * rightCurl
      const c1 = t1 < 0.5 ? -Math.pow((0.5 - t1) * 2, 1.85) * leftCurl : -Math.pow((t1 - 0.5) * 2, 1.85) * rightCurl
      const y0 = (Math.sin(phase + t0 * carpetWaveFreq) * amp * w0) + c0
      const y1 = (Math.sin(phase + t1 * carpetWaveFreq) * amp * w1) + c1
      const slope = (y1 - y0) / dstW
      ctx.save()
      ctx.translate(-half + i * dstW, y0)
      ctx.transform(1, slope, 0, 1, 0, 0)
      ctx.drawImage(atlas, srcX + i * srcW, srcY, srcW, 128, 0, -half, dstW + 0.55, size)
      ctx.restore()
    }
  }
  if (withTassels) {
    const u = size / 4
    const leftAmp = reduced || amp <= 0.001 ? 0 : Math.sin(phase + 0.14 * carpetWaveFreq) * amp
    const rightAmp = reduced || amp <= 0.001 ? 0 : Math.sin(phase + 0.86 * carpetWaveFreq) * amp
    const ts = size * 0.3
    for (let i = 0; i < 4; i++) {
      const isLeft = i % 2 === 0
      const isTop = i < 2
      const fx = (isLeft ? carpetKnotUnitX : 1.38) * u
      const baseFy = isLeft ? (isTop ? -0.34 : carpetKnotUnitY) * u : (isTop ? -0.62 : 0.16) * u
      // Bottom-left knot stays rock-solid when pinned; top-left breathes lightly; right corners ride the full wave.
      const edgeDy = isLeft
        ? (pinBottomLeft ? (isTop ? leftAmp * 0.32 : 0) : leftAmp)
        : rightAmp
      const swayScale = pinBottomLeft && isLeft && !isTop ? 0.35 : 1
      const sway = reduced ? 0 : Math.sin(phase * 1.15 + i * 1.35) * tasselSway * swayScale
      ctx.save()
      ctx.translate(fx, baseFy + edgeDy)
      ctx.rotate(sway)
      model(ctx, atlas, carpetCellTassel, 0, 0, ts)
      ctx.restore()
    }
  }
}

export function drawCarpetAimThread(
  ctx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  dirSin: number,
  dirCos: number,
  pixelUnit: number,
  holdMs: number,
  reduced: boolean,
) {
  ctx.save()
  ctx.lineCap = 'round'
  const tension = holdMs > 0 ? Math.min(1, holdMs / 280) : 0
  const dist = Math.hypot(endX - startX, endY - startY)
  const slack = reduced ? 0 : (1 - tension) * Math.min(20, dist * 0.24)
  // Leave the knot downward with natural slack, arrive at the waterline tangent to the underwater cast ray.
  const c1x = startX + (endX - startX) * 0.12 - slack * 0.5
  const c1y = startY + dist * 0.42 + slack * 0.35
  const c2x = endX - dirSin * Math.min(34, dist * 0.45)
  const c2y = endY - dirCos * Math.min(34, dist * 0.45)

  ctx.beginPath()
  ctx.moveTo(startX, startY)
  ctx.bezierCurveTo(c1x, c1y, c2x, c2y, endX, endY)
  ctx.strokeStyle = '#ffd86b'
  ctx.lineWidth = (2.8 + tension * 1.4) * pixelUnit
  ctx.globalAlpha = 0.32 + tension * 0.28
  ctx.stroke()

  ctx.strokeStyle = '#fff2a6'
  ctx.lineWidth = (1.3 + tension * 0.55) * pixelUnit
  ctx.globalAlpha = 0.84 + tension * 0.14
  ctx.stroke()

  // Crisp warm water-entry shimmer right where the golden thread pierces the surface.
  ctx.globalAlpha = 0.55 + tension * 0.35
  ctx.fillStyle = '#fff6c8'
  ctx.beginPath()
  ctx.ellipse(endX, endY, (6.5 + tension * 2.5) * pixelUnit, 1.8 * pixelUnit, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function carpetTailMouth(width: number, round: boolean) {
  return -width * (round ? 0.23 : 0.19)
}

function carpetHeadMouth(width: number, round: boolean) {
  return width * (round ? 0.015 : -0.045)
}

// Keep only the two ends of the fish visible once the wrap has closed.
export function clipCarpetFish(ctx: CanvasRenderingContext2D, width: number,
  direction: number, progress: number, round = false) {
  if (progress < 0.14 || progress > 0.86) return
  const tail = carpetTailMouth(width, round) * direction
  const head = carpetHeadMouth(width, round) * direction
  const left = Math.min(tail, head)
  const right = Math.max(tail, head)
  const bound = width * 3
  ctx.beginPath()
  ctx.rect(-bound, -bound, left + bound, bound * 2)
  ctx.rect(right, -bound, bound - right, bound * 2)
  ctx.clip()
}

// Both halves use the same fish-local coordinates. The front edge climbs from the
// belly during the coil, then drops to release the fish at the shore.
export function drawCarpetSleeve(ctx: CanvasRenderingContext2D, atlas: HTMLCanvasElement, width: number,
  direction: number, progress: number, front: boolean, round = false) {
  if (progress <= 0 || progress >= 1) return
  const curl = Math.min(1, progress / 0.14, (1 - progress) / 0.16)
  const closed = curl * curl * (3 - 2 * curl)
  const tail = carpetTailMouth(width, round)
  const gill = carpetHeadMouth(width, round)
  const bottom = width * (round ? 0.20 : 0.135)
  const top = -width * (round ? 0.22 : 0.135)
  const edge = bottom + (top - bottom) * closed
  const lip = width * 0.023

  const backTop = bottom - (bottom - top + lip) * Math.min(1, closed * 1.45)
  const rim = front ? edge : backTop

  ctx.save()
  ctx.scale(direction, 1)
  ctx.beginPath()
  if (front) {
    ctx.moveTo(tail, edge)
    ctx.quadraticCurveTo((tail + gill) / 2, edge - lip, gill, edge)
    ctx.bezierCurveTo(gill + lip, edge + lip, gill + lip, bottom - lip, gill, bottom)
  } else {
    ctx.moveTo(tail, backTop)
    ctx.quadraticCurveTo((tail + gill) / 2, backTop - lip, gill, backTop)
    ctx.quadraticCurveTo(gill - lip, (backTop + bottom) / 2, gill, bottom)
  }
  ctx.quadraticCurveTo((tail + gill) / 2, bottom + lip, tail, bottom)
  ctx.quadraticCurveTo(tail - lip, (rim + bottom) / 2, tail, rim)
  ctx.closePath()
  ctx.fillStyle = front ? '#212a68' : '#131b49'
  ctx.fill()
  if (front) {
    ctx.save()
    ctx.clip()
    const cell = carpetCellFlat
    ctx.drawImage(atlas, cell % 4 * 128 + 22, Math.floor(cell / 4) * 128 + 46, 84, 36,
      tail - lip, edge, gill - tail + lip * 2, bottom - edge)
    ctx.restore()
  }
  ctx.lineWidth = Math.max(0.65, width * 0.012)
  ctx.strokeStyle = front ? '#ffd86b' : '#bc8642'
  ctx.stroke()
  if (front && closed > 0.15) {
    const seam = gill - lip * 1.4
    ctx.beginPath()
    ctx.moveTo(seam, edge)
    ctx.quadraticCurveTo(seam + lip, (edge + bottom) / 2, seam, bottom)
    ctx.strokeStyle = '#dfa84d'
    ctx.stroke()
  }
  ctx.restore()
}

export function drawCarpetWrapEffects(ctx: CanvasRenderingContext2D, x: number, y: number,
  s: number, time: number, wrapProgress: number, perfect: boolean, reduced: boolean) {
  if (reduced || wrapProgress < 0 || wrapProgress >= 0.96) return
  if (!reduced && wrapProgress >= 0.06 && wrapProgress < 0.34) {
    ctx.save()
    ctx.translate(x, y)
    drawCarpetWaterDrops(ctx, Math.min(1, (wrapProgress - 0.06) / 0.28), s * 0.85, 0.85)
    ctx.restore()
  }
  if (perfect && !reduced && wrapProgress >= 0.3) {
    drawCarpetStars(ctx, x, y, s * 1.05, time, reduced, true)
  }
}

// Cell 7: the boom lies right of the cab and above the deck.
const cranePixel = rodLayout[1].size / 128
const craneDx = (64 + 32 * rodLayout[1].tipX - 50) * cranePixel
const craneDy = (64 - 32 * rodLayout[1].tipZ - 66) * cranePixel

export function craneShiftX(angle: number) {
  return craneDx * (Math.cos(angle) - 1) - craneDy * Math.sin(angle)
}

export function craneShiftY(angle: number) {
  return craneDx * Math.sin(angle) + craneDy * (Math.cos(angle) - 1)
}

export function rodBody(ctx: CanvasRenderingContext2D, atlas: HTMLCanvasElement, id: number, size: number, time: number,
  angle: number, pulling: boolean, extension: number, drop = 0, brace = 0, boom = 0, flex = 0, angler?: HTMLCanvasElement, binocAngle?: number,
  reduced = false, holdMs = 0, roll = false, missAgeMs = 0) {
  ctx.save()
  const u = size / 4
  const x = -rodLayout[id].tipX * u
  const y = rodLayout[id].tipZ * u
  if (id === 4) ctx.rotate(brace * .09 + angle * .12 + .04 * Math.sin(time * 3))
  // Bend the shaft in contiguous slices, leaving the handle fixed.
  if (id === 0 && (drop || flex)) {
    const left = x - size / 2
    const span = 320 - rodLayout[0].gripX
    // Split at the palm and cable anchor as well as regular atlas strips.
    // Flex is zero outside the shaft, so the grip and both endpoints stay fixed.
    let a = left
    for (let i = 0; i < 35 && a < left + size - .00001; i++) {
      let b = Math.min(left + size, left + (Math.floor((a - left) * 32 / size + .00001) + 1) * size / 32)
      if (a < -span && b > -span) b = -span
      if (a < 0 && b > 0) b = 0
      const t = Math.max(0, 1 + a / span)
      const end = Math.max(0, 1 + b / span)
      ctx.save()
      ctx.translate(a, drop * (t * t - 1) + bambooFlexY(a, -span, flex))
      ctx.transform(1, (drop * (end * end - t * t) + bambooFlexY(b, -span, flex) - bambooFlexY(a, -span, flex)) / (b - a), 0, 1, 0, 0)
      ctx.drawImage(atlas, 256 + (a - left) * 128 / size, 128, (b - a) * 128 / size, 128, 0, y - size / 2, b - a + .35, size)
      ctx.restore()
      a = b
    }
    ctx.restore()
    return
  }
  if (id === 2 && pulling) ctx.rotate(.075 * brace)

  // Hover Carpet (#8): hovers steadily above open water with fabric wave ripple, brakes pitching toward aim while held, rolls itself shaking off water on miss.
  if (id === 8) {
    const hoverSize = size * carpetHoverScale
    const s = hoverSize / 128
    const cx = x, cy = y
    if (roll) {
      const k = Math.max(0, Math.min(1, missAgeMs / carpetMissGagMs))
      const shake = carpetRollShake(k, reduced)
      const hop = carpetRollHop(k, s, reduced)
      ctx.save()
      ctx.translate(cx, cy + hop)
      ctx.rotate(shake)
      model(ctx, atlas, carpetCellRoll, 0, -0.05 * (hoverSize / 4), hoverSize * 0.94)
      if (!reduced) drawCarpetWaterDrops(ctx, k, s)
      ctx.restore()
      ctx.restore()
      return
    }
    if (pulling) {
      // Out on the water; the carpet itself is drawn at the hook by rodEnd.
      ctx.restore()
      return
    }
    const isHolding = holdMs > 0
    const bobY = isHolding ? 0 : carpetHoverBobY(time, s, reduced)
    const bank = carpetStateBank(time, angle, holdMs, reduced)
    const brakeX = carpetStateBrakeX(holdMs, s)
    const shrink = carpetStateShrink(holdMs)
    const waveAmp = reduced ? 0 : (isHolding ? 1.6 : 4.6) * s
    const phase = time * carpetWaveSpeed
    ctx.save()
    ctx.translate(cx - brakeX, cy + bobY)
    ctx.rotate(bank)
    ctx.scale(1, shrink)
    drawCarpetWave(ctx, atlas, hoverSize, phase, waveAmp, reduced, true, isHolding ? 0.07 : 0.19, true)
    drawCarpetStars(ctx, 0, 0, s, time, reduced, false)
    if (isHolding) drawHoldRing(ctx, 0, -0.05 * (hoverSize / 4), s * 1.4, holdMs)
    ctx.restore()
    ctx.restore()
    return
  }

  // Pirate Cannon v4.1 (#6): yokeFar (37) -> articulated barrel (36) -> yokeNear + pin + gears + crank (38)
  if (id === 6) {
    const hasSplit = gearAtlasHasRow(atlas.height, gearSplitRow)
    const px = size / 128
    if (hasSplit) {
      model(ctx, atlas, cannonCellBack, x, y, size)
      // Pivot at trunnion P(63, 41) in cell px; elevate +12°, depress -8°
      const pivotX = x + (cannonPivotX - 64) * px
      const pivotY = y + (cannonPivotY - 64) * px
      const aim = cannonCanvasAngle(angle)
      // Recoil 5 px along barrel axis in 0..70 ms, recover to 240 ms when flex > 0
      const recoilAge = flex > 0 ? flex : 99
      const recoil = cannonRecoilPx(recoilAge) * px
      ctx.save()
      ctx.translate(pivotX, pivotY)
      ctx.rotate(aim)
      ctx.translate(-recoil, 0)
      model(ctx, atlas, cannonCellBarrel, x - pivotX, y - pivotY, size)
      // 3 expanding smoke puffs at muzzle M(116, 41) for 320 ms
      if (recoilAge >= 0 && recoilAge < 0.32) {
        const sp = recoilAge / 0.32
        ctx.fillStyle = '#e7edf5'
        ctx.globalAlpha = (1 - sp) * 0.85
        for (let i = 0; i < 3; i++) {
          ctx.beginPath()
          ctx.arc((cannonMuzzleX - cannonPivotX) * px + puffDx[i] * u * (0.6 + sp * 1.6), (cannonMuzzleY - cannonPivotY) * px + puffDy[i] * u * (0.5 + sp * 1.8), (puffBase[i] + sp * 0.28) * u, 0, 6.29)
          ctx.fill()
        }
      }
      ctx.restore()
      model(ctx, atlas, cannonCellFront, x, y, size)
    } else {
      model(ctx, atlas, rodCells[id], x, y, size)
    }
    ctx.restore()
    return
  }

  // Seagull Squadron (#7): Snowmere Lighthouse v5 layered as
  //   snowBack_* -> art.angler with binoculars (tilt ±6° around eye) -> snowFront_* (full cell, keeps door knob)
  if (id === 7) {
    const px = size / 128
    const ox = x - size / 2
    const oy = y - size / 2
    const snow = atlas as SnowAtlas
    if (snow.snowBack && snow.snowFront) {
      ctx.drawImage(snow.snowBack, ox, oy, size, size)
      // Angler inside lantern room: feet (46,47), hat top y22, eye (49,30), height 25px
      const scale = 25 / 68
      const drawX = ox + 46 * px
      const drawY = oy + 47 * px
      const tilt = binocAngle !== undefined ? binocAngle : gullTiltAngle(angle)
      if (angler) {
        // Crop original angler idle pose 1 (body/head/hat, no rod): SVG (206..268, 52..120), as wide as the hat's brim -> atlas (92..216, 64..200)
        const w = 62 * scale * px
        const h = 68 * scale * px
        ctx.drawImage(angler, 92, 64, 124, 136, drawX - 34.4 * scale * px, drawY - h, w, h)
      } else {
        // Head/hat/shirt fallback aligned to exact v5 lantern room bounds
        ctx.fillStyle = '#40d1b1'
        mark(ctx, ox + 40 * px, oy + 34 * px, 12 * px, 13 * px)
        ctx.fillStyle = '#ffbd86'
        mark(ctx, ox + 42 * px, oy + 26 * px, 10 * px, 9 * px)
        ctx.fillStyle = '#30243f'
        mark(ctx, ox + 48 * px, oy + 29 * px, 2 * px, 2 * px)
        ctx.fillStyle = '#efbd55'
        mark(ctx, ox + 38 * px, oy + 24 * px, 18 * px, 2.5 * px)
        mark(ctx, ox + 41 * px, oy + 21.5 * px, 11 * px, 3 * px)
        ctx.fillStyle = '#ce4039'
        mark(ctx, ox + 41 * px, oy + 23.5 * px, 11 * px, 1.5 * px)
      }
      // Arms + dual-tube black binoculars pivoting around eye (49,30), max ±6° (0 when angle===0)
      const eyeX = ox + 49 * px
      const eyeY = oy + 30 * px
      ctx.save()
      ctx.translate(eyeX, eyeY)
      if (tilt) ctx.rotate(tilt)
      ctx.translate(-eyeX, -eyeY)
      ctx.lineCap = 'round'
      ctx.lineWidth = 3.2 * px
      ctx.strokeStyle = '#ffbd86'
      ctx.beginPath()
      ctx.moveTo(ox + 43 * px, oy + 37 * px)
      ctx.lineTo(ox + 52 * px, oy + 33 * px)
      ctx.moveTo(ox + 52 * px, oy + 37 * px)
      ctx.lineTo(ox + 58 * px, oy + 33 * px)
      ctx.stroke()
      // Back tube (upper, staggered 2px)
      ctx.fillStyle = '#222137'
      mark(ctx, ox + 52 * px, oy + 28 * px, 12 * px, 4 * px)
      ctx.fillStyle = '#d7944c'
      mark(ctx, ox + 55 * px, oy + 28 * px, 2 * px, 4 * px)
      ctx.fillStyle = '#5ce6ff'
      mark(ctx, ox + 62 * px, oy + 28.5 * px, 2 * px, 3 * px)
      // Front tube (lower)
      ctx.fillStyle = '#222137'
      mark(ctx, ox + 50 * px, oy + 30 * px, 12 * px, 4 * px)
      ctx.fillStyle = '#d7944c'
      mark(ctx, ox + 53 * px, oy + 30 * px, 2 * px, 4 * px)
      ctx.fillStyle = '#5ce6ff'
      mark(ctx, ox + 60 * px, oy + 30.5 * px, 2 * px, 3 * px)
      ctx.restore()
      ctx.drawImage(snow.snowFront, ox, oy, size, size)
    } else {
      model(ctx, atlas, rodCells[id], x, y, size)
    }
    ctx.restore()
    return
  }

  const cell = id === 3 && extension < 1 ? (extension === 0 ? 21 : 22) : rodCells[id]
  if (id === 1 && boom) {
    const px = cranePixel
    ctx.save()
    ctx.translate(-craneDx, -craneDy)
    ctx.save()
    ctx.rotate(boom)
    ctx.drawImage(atlas, 434, 128, 78, 66, 0, -66 * px, 78 * px, 66 * px)
    ctx.restore()
    ctx.drawImage(atlas, 384, 128, 50, 66, -50 * px, -66 * px, 50 * px, 66 * px)
    ctx.drawImage(atlas, 384, 194, 128, 62, -50 * px, 0, 128 * px, 62 * px)
    ctx.restore()
  } else model(ctx, atlas, cell, x, y, size)
  if (id === 4) {
    ctx.globalAlpha = extension ? 1 : .65 + Math.sin(time * 4) * .15
    glow(ctx, atlas, 0, 0, u * 2.2, u * .7)
  }
  if (id === 1 && (brace || boom)) {
    ctx.save()
    ctx.translate(-craneDx, -craneDy)
    ctx.rotate(-brace * 3)
    ctx.fillStyle = '#422e45'
    ctx.beginPath()
    ctx.arc(0, 0, 6, 0, 6.29)
    ctx.fill()
    ctx.fillStyle = '#ffd47e'
    mark(ctx, -5, -1, 10, 2)
    ctx.restore()
  }
  if (id === 1 || id === 5) {
    const lamp = id === 1
    ctx.fillStyle = lamp ? '#ffe48b' : '#fff58a'
    ctx.globalAlpha = .55 + .44 * Math.cos(time * (pulling ? 16 : 6))
    if (lamp) {
      ctx.beginPath()
      ctx.arc(x - 1.18 * u, y - .97 * u, .19 * u, 0, 6.29)
      ctx.fill()
    } else {
      for (let i = 0; i < 7; i++) {
        if (i === 3) continue
        if (time && (i + Math.floor(time * 8)) % 3) continue
        mark(ctx, x + (i * .29 - 1.69) * u, y - 1.22 * u, .12 * u, .12 * u)
      }
    }
  }
  ctx.restore()
}

// Project a continuous helix along the arm. The turns spread as it extends.
// Near coils merge when compressed to avoid a solid column of subpixel strokes.
function spring(ctx: CanvasRenderingContext2D, length: number, u: number, time: number, pulling: boolean, release: boolean) {
  if (length <= 0) return
  const turns = Math.min(22, Math.max(2, Math.floor(length / (5 * u))))
  const pitch = length / turns
  const radius = u * (6.5 - Math.min(2, pitch / (12 * u)))
  const ripple = pulling ? 27 : 11
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (let face = 0; face < 2; face++) {
    ctx.beginPath()
    for (let i = 0; i < turns; i++) {
      const step = i / turns
      const next = (i + 1) / turns
      const from = pitch * (i + .29 * Math.sin(time * ripple - step * 7) * Math.sin(Math.PI * step))
      const to = pitch * (i + 1 + .29 * Math.sin(time * ripple - next * 7) * Math.sin(Math.PI * next))
      const mid = (from + to) / 2
      if (face === 0) {
        ctx.moveTo(i ? -radius : 0, from)
        ctx.bezierCurveTo(-radius, mid + u, radius, mid + u, radius, mid)
      } else {
        ctx.moveTo(radius, mid)
        ctx.bezierCurveTo(radius, mid - u, -radius, mid - u, i + 1 === turns ? 0 : -radius, to)
      }
    }
    ctx.lineWidth = (face ? 3.6 : 3) * u
    ctx.strokeStyle = '#272241'
    ctx.stroke()
    ctx.lineWidth = (face ? 2.1 : 1.55) * u
    ctx.strokeStyle = face ? (release ? '#ff947c' : '#fcf6ee') : '#8693ac'
    ctx.stroke()
  }
}

// The light column, pool and motes are behind the fish. Only the rim overlaps it.
function tractorLight(ctx: CanvasRenderingContext2D, atlas: HTMLCanvasElement, length: number, u: number, time: number,
  radius: number, release: boolean) {
  if (length <= 0) return
  const lit = radius > 0
  const width = (lit ? Math.max(84, radius * 3.8) : 48) * u * (1 + .045 * Math.sin(time * 9))
  const foot = length + (lit ? radius * .68 * u : 0)
  ctx.imageSmoothingEnabled = true
  ctx.globalAlpha = lit ? .9 : .58
  ctx.drawImage(atlas, 0, effectY, 128, 128, -width / 2, 0, width, foot)
  glow(ctx, atlas, 0, foot, width * 1.15, width * .29)
  glow(ctx, atlas, 0, 0, width * .68, 17 * u)
  ctx.fillStyle = release ? '#ff8065' : '#ecffc1'
  for (let i = 0; i < 9; i++) {
    const f = 1 - (time * .92 + i * .37) % 1
    const x = width * (.1 + .21 * f) * Math.cos(i * 4.2 + time * 1.8)
    mark(ctx, x, f * foot, 1.8 * u, u * (2 + f * 2))
  }
}

// Draw from the model's outlet to the projected terminal. Only cables use slack.
export function rodLine(ctx: CanvasRenderingContext2D, atlas: HTMLCanvasElement, id: number, u: number, time: number,
  originX: number, originY: number, x: number, y: number, radius: number, release: boolean,
  entryX = originX, entryY = originY, slack = 0, load = 0) {
  // Seagull Squadron (#7) and D/F (#8-#9): no cable in any state.
  if (id >= 7) return
  const pulling = radius > 0
  ctx.save()
  // Pirate Cannon (#6): 2-pass interlocking hollow steel chain links from muzzle to anchor ring.
  if (id === 6) {
    const sag = pulling ? Math.max(0, 6 * (1 - Math.min(1, load + 0.35))) * u : (slack > 0 ? 6 * u : 0)
    const dx = x - originX
    const dy = y - originY
    const len = Math.hypot(dx, dy)
    const count = Math.max(2, Math.min(64, Math.floor(len / (6.5 * u))))
    const nx = len > 0.01 ? -dy / len : 0
    const ny = len > 0.01 ? dx / len : 0
    // Pass 1: wide hollow oval links (i % 2 === 0)
    for (let i = 0; i < count; i += 2) {
      const t = (i + 0.5) / count
      const s = 4 * t * (1 - t) * sag
      const lx = originX + dx * t + nx * s
      const ly = originY + dy * t + ny * s
      const dsd = 4 * (1 - 2 * t) * sag
      const ang = Math.atan2(dy + ny * dsd, dx + nx * dsd)
      ctx.save()
      ctx.translate(lx, ly)
      ctx.rotate(ang)
      ctx.beginPath()
      ctx.ellipse(0, 0, 5.25 * u, 3.3 * u, 0, 0, Math.PI * 2)
      ctx.lineWidth = 3.1 * u
      ctx.strokeStyle = '#1a152e'
      ctx.stroke()
      ctx.lineWidth = 1.65 * u
      ctx.strokeStyle = '#c7e2e8'
      ctx.stroke()
      ctx.beginPath()
      ctx.ellipse(0, -0.6 * u, 4.9 * u, 2.8 * u, 0, Math.PI * 1.1, Math.PI * 1.9)
      ctx.lineWidth = 0.7 * u
      ctx.strokeStyle = '#eef7fa'
      ctx.stroke()
      ctx.restore()
    }
    // Pass 2: edge-on connecting links interlocking between wide links (i % 2 === 1)
    ctx.lineCap = 'round'
    for (let i = 1; i < count; i += 2) {
      const t = (i + 0.5) / count
      const s = 4 * t * (1 - t) * sag
      const lx = originX + dx * t + nx * s
      const ly = originY + dy * t + ny * s
      const dsd = 4 * (1 - 2 * t) * sag
      const ang = Math.atan2(dy + ny * dsd, dx + nx * dsd)
      ctx.save()
      ctx.translate(lx, ly)
      ctx.rotate(ang)
      ctx.beginPath()
      ctx.moveTo(-4.75 * u, 0)
      ctx.lineTo(4.75 * u, 0)
      ctx.lineWidth = 3.2 * u
      ctx.strokeStyle = '#1a152e'
      ctx.stroke()
      ctx.lineWidth = 1.7 * u
      ctx.strokeStyle = '#6f86a3'
      ctx.stroke()
      ctx.lineWidth = 0.65 * u
      ctx.strokeStyle = '#dceef5'
      ctx.stroke()
      ctx.restore()
    }
    ctx.restore()
    return
  }
  if (id === 2 || id === 4) {
    const dy = y - originY - (id === 2 && pulling ? forkHeight * u : 0)
    const length = Math.hypot(x - originX, dy)
    ctx.translate(originX, originY)
    ctx.rotate(-Math.atan2(x - originX, dy))
    if (id === 2) spring(ctx, length - (pulling ? 0 : 17) * u, u, time + load * .08, pulling, release)
    else tractorLight(ctx, atlas, length, u * (1 - .14 * load), time, radius, release)
  } else {
    ctx.beginPath()
    ctx.moveTo(originX, originY)
    ctx.lineTo(entryX, entryY)
    // Attach the cable at the pink motor housing, above the prize.
    const cableEnd = id === 5 ? y - (pulling ? 24 : 20) * u : y
    ctx.quadraticCurveTo((entryX + x) / 2 + slack * (1 - Math.min(1, load)) + (pulling ? Math.sin(time * 150) * (.5 + 2.5 * Math.min(1, load)) * u : 0), (entryY + cableEnd) / 2, x, cableEnd)
    ctx.lineCap = 'round'
    ctx.lineWidth = (id === 3 ? 7 - 2 * load : 4) * u
    ctx.strokeStyle = '#392344'
    ctx.stroke()
    ctx.lineWidth -= 2 * u
    ctx.strokeStyle = load > .85 ? '#ff725e' : load > .45 ? '#ffc16a' : release ? '#ff8c73' : lines[id]
    ctx.stroke()
    if (id === 1 || id === 5) {
      ctx.lineWidth = u
      ctx.strokeStyle = '#251f37'
      ctx.setLineDash(dash)
      ctx.lineDashOffset = time * (pulling ? 48 : 9) - load * 8
      ctx.stroke()
    }
  }
  ctx.restore()
}

// Split the spring just above the fish. The cuffs face outwards and the
// fingertips curl in from either side, leaving the middle of the catch visible.
function grabPair(ctx: CanvasRenderingContext2D, atlas: HTMLCanvasElement, cell: number, unit: number, grip: number, perfect: boolean) {
  ctx.scale(unit, unit)
  const reach = 29 - 10 * grip
  const wrist = reach + 11
  ctx.beginPath()
  for (let side = -1; side <= 1; side += 2) {
    ctx.moveTo(0, -forkHeight)
    ctx.quadraticCurveTo(side * wrist, -forkHeight, side * wrist, -11)
  }
  ctx.lineWidth = 6
  ctx.strokeStyle = '#272241'
  ctx.stroke()
  ctx.lineWidth = 3
  ctx.strokeStyle = perfect ? '#ffdc60' : '#c4e4ff'
  ctx.stroke()
  for (let side = -1; side <= 1; side += 2) {
    ctx.save()
    ctx.translate(side * reach, -3)
    ctx.scale(side, 1)
    ctx.rotate(.88 + grip * .24)
    model(ctx, atlas, cell, 0, 0, 42)
    ctx.restore()
  }
}

const endCells = [12, 13, 14, 15, 16, 17] as const

export function rodEnd(ctx: CanvasRenderingContext2D, atlas: HTMLCanvasElement, id: number, x: number, y: number,
  unit: number, time: number, angle: number, caught: boolean, perfect: boolean, grip = 0, reduced = false, wrapProgress = -1) {
  ctx.save()
  ctx.translate(x, y)
  const size = rodLayout[id].head * unit
  const u = size / 4
  if (!caught && id !== 4 && id !== 5 && id !== 7 && id < 8) ctx.rotate(-angle)
  if (id === 0) ctx.translate(0, .16 * u * Math.sin(time * 6))
  if (id === 4) {
    ctx.globalAlpha = .62
    ctx.translate(0, caught ? 1.16 * u : 0)
    ctx.scale(caught ? 1.38 : .83, .8)
    glow(ctx, atlas, 0, 0, size * 1.55, size * .48)
  }
  if (id === 8) {
    const s = 1.15 * unit
    const carpetSize = 48 * unit
    ctx.save()
    if (caught) {
      // The fish-local sleeve takes over between the flat approach and release.
      const p = wrapProgress >= 0 ? Math.max(0, Math.min(1, wrapProgress)) : 0.5
      if (p < 0.09) {
        const k = p / 0.09
        const ease = k * k * (3 - 2 * k)
        ctx.translate(0, (6 - 4 * ease) * s)
        if (!reduced) ctx.rotate((1 - ease) * Math.max(-0.4, Math.min(0.4, -angle * 0.35)))
        ctx.scale(1 - 0.18 * ease, 1 - 0.08 * ease)
        ctx.globalAlpha = 1 - ease
        drawCarpetWave(ctx, atlas, carpetSize, time * carpetWaveSpeed * 1.1, reduced ? 0 : 2.2 * unit * (1 - ease), reduced, false, 0)
      }
      if (p >= 0.84) {
        const k = (p - 0.84) / 0.16
        const ease = k * k * (3 - 2 * k)
        ctx.save()
        ctx.translate(0, (2 + 4 * ease) * s)
        ctx.scale(0.84 + 0.16 * ease, 0.9 + 0.1 * ease)
        ctx.globalAlpha = ease
        drawCarpetWave(ctx, atlas, carpetSize, time * carpetWaveSpeed, reduced ? 0 : 1.8 * unit * ease, reduced, false, 0)
        ctx.restore()
      }
    } else {
      if (!reduced) ctx.rotate(Math.max(-0.85, Math.min(0.85, -angle * 0.65)))
      drawCarpetWave(ctx, atlas, carpetSize, time * carpetWaveSpeed * 1.35, reduced ? 0 : 2.8 * unit, reduced, false, 0)
      if (!reduced) drawCarpetStars(ctx, 0, 0, s * 0.78, time, reduced, false)
    }
    ctx.restore()
    ctx.restore()
    return
  }
  let cell = id < endCells.length ? endCells[id] : 12 + id
  if (id === 6) {
    // Pirate Anchor (cell 27): align hollow ring / catch point cleanly
    model(ctx, atlas, 27, 0, caught ? -.42 * u : -.1 * u, size)
    ctx.restore()
    return
  }
  if (id === 7) {
    // Seagull Squadron: dive (cell 34), spread (cell 32), down flap (cell 33) on 180 ms cycle
    const dive = !caught && grip > 0.5
    drawGullActor(ctx, atlas, 0, 0, unit, time, dive ? Math.sin(angle) : 1, dive ? Math.cos(angle) : 0, dive, caught, perfect, 1, false)
    ctx.restore()
    return
  }
  if (id === 2 || id === 5) {
    const claw = id === 5
    if (grip > .7) cell = claw ? 18 : 19
    else if (grip > .24) cell = claw ? 24 : 23
    if (!claw && caught) {
      grabPair(ctx, atlas, cell, unit, grip, perfect)
      ctx.restore()
      return
    }
    const flex = Math.sin(grip * Math.PI)
    ctx.scale(1 + .1 * flex, 1 - .1 * flex)
  }
  if (caught && id === 3) ctx.scale(1 + .24 * Math.sin(grip * Math.PI), 1)
  const lift = id === 5 ? .28 : id === 4 ? 0 : .86
  model(ctx, atlas, cell, 0, caught ? -lift * u : 0, size)
  if (id === 1) {
    ctx.save()
    ctx.translate(0, (caught ? -1.8 : -.94) * u)
    ctx.rotate(time * (caught ? -14 : 4))
    ctx.fillStyle = '#392344'
    ctx.beginPath()
    ctx.arc(0, 0, .32 * u, 0, 6.29)
    ctx.fill()
    ctx.fillStyle = '#d3e0ed'
    mark(ctx, -.26 * u, -.075 * u, .52 * u, .15 * u)
    ctx.restore()
  }
  if (caught && id === 3) {
    for (let i = 0; i < 3; i++) model(ctx, atlas, 15, (i - 1) * u * 1.4, -(2 + (time * 3 + i) % 3) * u, 1.15 * u)
  }
  ctx.restore()
}

// Visual easing only. The landing tick and the hit radius are shared by every rod.
export function catchLift(progress: number, hold: number) {
  const t = Math.min(1, Math.max(0, (progress - hold) / (1 - hold)))
  return t * t * (2 - t)
}

function previewNewRod(ctx: CanvasRenderingContext2D, atlas: HTMLCanvasElement, _id: number, time: number) {
  const reduced = time === 0
  const cycle = reduced ? 1.8 : time % 3.6
  const fishSize = 78
  const hoverX = 212
  const hoverY = 66
  const fishX = 212
  const fishY = 152
  const bodySize = 148
  const anchorX = hoverX + rodLayout[8].tipX * (bodySize / 4)
  const anchorY = hoverY - rodLayout[8].tipZ * (bodySize / 4)
  if (reduced) {
    ctx.save()
    ctx.translate(fishX, fishY)
    drawCarpetSleeve(ctx, atlas, fishSize, 1, 0.5, false)
    ctx.save()
    clipCarpetFish(ctx, fishSize, 1, 0.5)
    model(ctx, atlas, gearFxFishCell, 0, 0, fishSize)
    ctx.restore()
    drawCarpetSleeve(ctx, atlas, fishSize, 1, 0.5, true)
    ctx.restore()
    ctx.save()
    ctx.translate(anchorX, anchorY)
    rodBody(ctx, atlas, 8, bodySize, 0, 0, false, 0, 0, 0, 0, 0, undefined, undefined, true, 0, false, 0)
    ctx.restore()
    return
  }
  // Synchronized sequence: pinned knot & thread behind knot -> anticipation -> dive -> under-swim -> two-edge wrap -> lift -> unfurl -> roll
  const diving = cycle >= 1.15 && cycle < 1.9
  const caught = cycle >= 1.9 && cycle < 3.05
  const rolled = cycle >= 3.05
  if (rolled) {
    const rk = Math.min(1, (cycle - 3.05) / 0.55)
    const riseEase = Math.min(1, rk * 2.2)
    const yNow = fishY + (hoverY - fishY) * (riseEase * riseEase * (3 - 2 * riseEase))
    ctx.save()
    ctx.translate(anchorX, yNow - rodLayout[8].tipZ * (bodySize / 4))
    rodBody(ctx, atlas, 8, bodySize, cycle, 0.16, false, 0, 0, 0, 0, 0, undefined, undefined, false, 0, rk > 0.2, Math.max(0, (rk - 0.2) * carpetMissGagMs))
    ctx.restore()
    return
  }
  if (!diving && !caught) {
    const isHold = cycle > 0.55 && cycle < 1.15
    const holdMs = isHold ? (cycle - 0.55) * 1000 : 0
    const hoverDrawSize = bodySize * carpetHoverScale
    const knotX = hoverX + carpetKnotLocalX(hoverDrawSize, cycle, 0.16, holdMs, false)
    const knotY = hoverY + carpetKnotLocalY(hoverDrawSize, cycle, 0.16, holdMs, false)
    // Thread drawn BEFORE rodBody so it tucks cleanly behind the pinned bottom-left tassel knot!
    drawCarpetAimThread(ctx, knotX, knotY, fishX - 24, fishY - 12, 0.16, 0.98, 1.05, holdMs, false)
    ctx.save()
    ctx.translate(anchorX, anchorY)
    rodBody(ctx, atlas, 8, bodySize, cycle, 0.16, false, 0, 0, 0, 0, 0, undefined, undefined, false, holdMs, false, 0)
    ctx.restore()
    return
  }
  if (diving) {
    const k = Math.min(1, (cycle - 1.15) / 0.75)
    let dx = hoverX
    let dy = hoverY
    let rot = 0.15
    if (k < 0.2) {
      const ak = k / 0.2
      const windup = Math.sin(ak * Math.PI * 0.5)
      dy = hoverY - windup * 12
      dx = hoverX + windup * 4
      rot = 0.15 + windup * 0.32
    } else {
      const dk = (k - 0.2) / 0.8
      const ease = dk * dk * (3 - 2 * dk)
      dx = hoverX + 4 * (1 - ease) + (fishX - hoverX) * ease
      dy = (hoverY - 12) + ((fishY + 14) - (hoverY - 12)) * ease
      rot = 0.47 * (1 - ease * 0.75)
    }
    ctx.save()
    ctx.translate(dx, dy)
    ctx.rotate(rot)
    drawCarpetWave(ctx, atlas, 108, cycle * carpetWaveSpeed * 1.35, 3.0, false, false, 0)
    drawCarpetStars(ctx, 0, 0, 0.9, cycle, false, false)
    ctx.restore()
    model(ctx, atlas, gearFxFishCell, fishX, fishY, fishSize * 0.82)
    return
  }
  const wrapProgress = Math.max(0, Math.min(1, (cycle - 1.9) / 1.15))
  // Hold near catch point while rolling up & shaking water (0..0.32), then lift rolled tube up to shore.
  const liftK = Math.max(0, Math.min(1, (wrapProgress - 0.32) / 0.56))
  const liftEase = liftK * liftK * (3 - 2 * liftK)
  const pullY = fishY - liftEase * 32
  const perfect = wrapProgress > 0.45
  rodEnd(ctx, atlas, 8, fishX, pullY, 1.45, cycle, 0, true, perfect, 0, false, wrapProgress)
  ctx.save()
  ctx.translate(fishX, pullY)
  ctx.rotate(carpetRollShake(Math.min(1, wrapProgress / 0.32)) * 0.5)
  drawCarpetSleeve(ctx, atlas, fishSize, 1, wrapProgress, false)
  ctx.save()
  clipCarpetFish(ctx, fishSize, 1, wrapProgress)
  model(ctx, atlas, gearFxFishCell, 0, 0, fishSize)
  ctx.restore()
  drawCarpetSleeve(ctx, atlas, fishSize, 1, wrapProgress, true)
  ctx.restore()
  drawCarpetWrapEffects(ctx, fishX, pullY, 1.45, cycle, wrapProgress, perfect, false)
}

export function previewRod(ctx: CanvasRenderingContext2D, atlas: HTMLCanvasElement, id: number, time: number) {
  ctx.setTransform(2, 0, 0, 2, 0, 0)
  ctx.clearRect(0, 0, 300, 208)
  if (id >= 8) {
    previewNewRod(ctx, atlas, id, time)
    return
  }
  const beam = id === 4
  const frog = id === 3
  const hand = id === 2 || id === 5
  const cannon = id === 6
  const gull = id === 7
  const cycle = time ? time % 3.6 : 1.5
  const caught = cycle >= 1.55 && cycle < 3.18
  const open = Math.max(0, Math.min(1, (cycle - .55) * 6, (3.32 - cycle) * 7))
  const idle = open === 0
  const grip = caught ? Math.min(1, (cycle - 1.55) * 4.4) : hand ? 1 - open : gull ? (open > .3 ? .9 : 0) : 0
  const drop = Math.max(0, Math.min(1, (cycle - .58) / .97))
  const lift = catchLift((cycle - 1.55) / 1.63, beam ? .32 : .14)
  const top = beam ? 119 : frog || id === 2 ? 87 : id === 5 ? 56 : cannon ? 84 : gull ? 58 : 44
  const parked = hand ? 50 : frog || beam || gull ? 0 : 37
  const end = parked + (164 - top - parked) * drop * drop * (1 - lift)
  ctx.translate(beam ? 164 : id === 2 ? 207 : 226, top)
  const showLine = !gull && (parked > 0 || !idle)
  const cannonRecoil = cannon && cycle >= .58 && cycle < .9 ? cycle - .58 : 0
  if (showLine) rodLine(ctx, atlas, id, 1.4, time, 0, 0, 0, end, caught ? 20 : 0, false)
  if (cycle > .2 && cycle < 3.18) {
    ctx.save()
    ctx.translate(caught ? 0 : -55 * (1 - drop), caught ? end : 164 - top)
    if (caught) ctx.rotate(Math.sin(time * (beam ? 36 : 13)) * (beam ? .42 : .2))
    ctx.globalAlpha = Math.min(1, (cycle - .2) * 4, (3.18 - cycle) * 5)
    model(ctx, atlas, gearFxFishCell, 0, 0, 84)
    ctx.restore()
  }
  if ((showLine || gull) && end > 10) rodEnd(ctx, atlas, id, 0, end, 1.45, time, 0, caught, false, grip)
  rodBody(ctx, atlas, id, beam ? 174 : id === 5 ? 184 : id === 1 ? 172 : cannon || gull ? 188 : 208, time, 0, caught, open, 0, 0, 0, cannonRecoil)
}

export function bambooFlexY(x: number, grip: number, flex: number) {
  if (x <= grip || x >= 0) return 0
  return flex * Math.sin(Math.PI * (x - grip) / -grip)
}
