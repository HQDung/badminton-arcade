import type { Lagoon } from '../lagoon/lagoon'
import { drawActor } from '../lagoon/lagoon.hot'
import { catchTypes, fishingWidth, isGiant, lineLoad, rodX, waterline, type FishingRun } from '../../gameplay/fishing.hot'

export type Atlas = HTMLImageElement | HTMLCanvasElement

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

export function shoreLayer(ctx: CanvasRenderingContext2D, image: Atlas, row: number, scale: number, x = 0, y = 0) {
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

export function paintLayeredShoreDepth(ctx: CanvasRenderingContext2D, scale: number, time: number, reduced: boolean) {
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

export function drawCatchPoseWater(ctx: CanvasRenderingContext2D, run: FishingRun, scale: number, grip = 264, actors: Lagoon | null = null) {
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

export function paintShore(ctx: CanvasRenderingContext2D, image: Atlas, run: FishingRun, scale: number,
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


export function projectY(y: number, skyScale: number, waterScale: number) {
  return y <= waterline ? y * skyScale : waterline * skyScale + (y - waterline) * waterScale
}

export function strokeLine(ctx: CanvasRenderingContext2D, color: string, unit: number) {
  ctx.lineWidth = 4 * unit
  ctx.strokeStyle = '#493349'
  ctx.stroke()
  ctx.lineWidth = 2 * unit
  ctx.strokeStyle = color
  ctx.stroke()
}

export function tensionBend(weight: number, load: number, reduced: boolean) { return reduced ? 0 : 24 * Math.min(1, Math.max(0, weight)) * (.4 + .6 * Math.min(1, Math.max(0, load))) }
export function tensionPitch(load: number) { return .85 + .45 * Math.min(1, Math.max(0, load)) }
