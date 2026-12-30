import { glint, kelp, oval, pill, mark, markFrame } from './softPen.hot'
import { rodLine, rodEnd } from './rodArt.hot'
import { powers } from '../../gameplay/fishingPowers.hot'
import { isPinPeak, lanternOpen, toolWarnMs } from '../../modes/voyage/voyage.hot'
import { chestMouthX, chestMouthY, drawVoyageActor } from './voyageArt.hot'
import type { Lagoon } from '../lagoon/lagoon'
import { drawActor, drawThief } from '../lagoon/lagoon.hot'
import { swimWake, itemBadge, koi, riverBeast, powerTag, toolHalo } from './pondArt.hot'
import { paintItem, discoShark } from './fishingShow.hot'
import { fishDepthTint } from '../fx/tide.hot'
import { armorBodyRadius, armorBodyX, bossFeint, bossWarning, bossWeakpointKind, diveMs, escapeMs, fastNextWarning, fishAvailable, fishingAimTarget, fishingFightCue, fishingHeight, fishingMeterPercent, fishingRadius, fishingWidth, hasRehookDecoy, hasRehookTimingRing, hookRadius, isDebris, isGiant, phase5aBossAnchorX, rehookRingScale, rehookZone, requiredStagePull, returnMs, rodX, struggleMs, tapRadius, twinDecoyX, waterline, weakpointX, weakpointY, catchTypes, type Fish, type FishingRun, type Giant } from '../../gameplay/fishing.hot'
import type { Phase5aArt } from './phase5aArt'
import { projectY, strokeLine, type Atlas } from './fishingShoreArt.hot'
import { anchorCanvasX, anchorCanvasY, dashNone, dashOpen, drawPearlBeacon, drawPinBeacon, drawToolBeacon, powerTagText } from './fishingToolArt.hot'

export function loaded(image: Atlas) {
  return 'naturalWidth' in image ? image.naturalWidth : image.width
}

export type FishingArt = { light: HTMLCanvasElement; shore: Atlas; sea: Atlas; fish: Atlas; voxel?: boolean; angler?: HTMLCanvasElement; anglerPirate?: HTMLCanvasElement; corgi?: HTMLCanvasElement }
const atlasRows = { minnow: 0, puffer: 1, gold: 2, boot: 3, grouper: 4, balloon: 5, tuna: 6, whale: 7, shark: 8 }

export function paintAtlasFish(ctx: CanvasRenderingContext2D, art: FishingArt, kind: Fish['kind'],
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
  const cell = loaded(art.fish) / 2
  const width = (kind === 'shark' ? 82 : kind === 'whale' ? 64 : isGiant(kind) ? 56 : 40) * unit
  const height = width * 0.75
  ctx.save()
  ctx.imageSmoothingEnabled = true
  ctx.translate(x, y)
  ctx.scale(direction, 1)
  ctx.drawImage(art.fish, kind === 'boot' ? 0 : frame * cell, atlasRows[kind] * cell * 0.75, cell, cell * 0.75,
    -width / 2, -height / 2, width, height)
  if (tint > 0) {
    ctx.beginPath()
    ctx.rect(-width / 2, -height * .05, width * .7, height * .55)
    ctx.clip()
    ctx.globalAlpha *= Math.min(.14, tint)
    ctx.filter = 'sepia(1) saturate(2) hue-rotate(155deg)'
    ctx.drawImage(art.fish, kind === 'boot' ? 0 : frame * cell, atlasRows[kind] * cell * 0.75, cell, cell * 0.75,
      -width / 2, -height / 2, width, height)
  }
  ctx.restore()
}

const spriteRows = { minnow: 0, puffer: 1, gold: 2, boot: 3 }
const giantColors = { grouper: '#456d7d', balloon: '#feab77', tuna: '#52aab5', whale: '#7d91bb' }
const fishColors = { minnow: '#61d8ce', puffer: '#fa9e77', gold: '#ffd15d', boot: '#8f8583' }
export function paintGiant(ctx: CanvasRenderingContext2D, kind: Giant, frame: number) {
  if (kind === 'shark') return discoShark(ctx, frame)
  const size = catchTypes[kind].radius
  const round = kind === 'balloon'
  const belly = round ? 0.72 : 0.45
  const tall = size * (belly + 0.15)
  const swing = frame ? -4 : 4
  ctx.fillStyle = '#163d50'
  ctx.beginPath()
  ctx.moveTo(-size * 0.7, 0)
  ctx.quadraticCurveTo(-size * 1.3, -4, -size * 1.8, -15 + swing)
  ctx.quadraticCurveTo(-size * 1.5, swing, -size * 1.8, 15 + swing)
  ctx.quadraticCurveTo(-size * 1.3, 4, -size * 0.7, 0)
  ctx.moveTo(-size * 0.4, -tall * 0.8)
  ctx.quadraticCurveTo(-size * 0.3, -tall * 1.5, size * 0.1, -tall * 1.42)
  ctx.quadraticCurveTo(size * 0.1, -tall, size * 0.4, -tall * 0.7)
  ctx.fill()
  ctx.fillStyle = giantColors[kind]
  ctx.beginPath()
  ctx.moveTo(-size * 1.05, 0)
  ctx.bezierCurveTo(-size * 0.6, -tall * 1.1, size * 0.5, -tall * 1.35, size * 1.02, -tall * 0.1)
  ctx.bezierCurveTo(size * 0.7, tall * 1.2, -size * 0.5, tall * 1.2, -size * 1.05, 0)
  ctx.fill()
  ctx.save()
  ctx.clip()
  oval(ctx, '#ffffff33', size * 0.1, tall * 0.95, size * 0.95, tall * 0.55)
  ctx.restore()
  oval(ctx, '#fff8e2', size * 0.62, -tall * 0.24, 4.4)
  oval(ctx, '#153642', size * 0.62 + 1.2, -tall * 0.24, 2.4)
  oval(ctx, '#163d5066', 0, tall * 0.28, size * 0.24, tall * 0.2)
}

export function paintFish(ctx: CanvasRenderingContext2D, fish: Pick<Fish, 'kind' | 'direction'>, x: number, y: number, sprites: HTMLImageElement | null, unit: number, frame: number) {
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
    const cell = sprites.naturalWidth / 2
    ctx.drawImage(sprites, fish.kind === 'boot' ? 0 : frame * cell, spriteRows[fish.kind] * cell * 0.75,
      cell, cell * 0.75, -16 * unit, -12 * unit, 32 * unit, 24 * unit)
    ctx.restore()
    return
  }
  ctx.fillStyle = fishColors[fish.kind]
  if (fish.kind === 'boot') {
    ctx.beginPath()
    ctx.moveTo(-10, -13)
    ctx.quadraticCurveTo(-1, -18, 8, -13)
    ctx.quadraticCurveTo(7, -4, 10, 0)
    ctx.bezierCurveTo(20, 1, 22, 6, 20, 12)
    ctx.lineTo(-10, 12)
    ctx.bezierCurveTo(-12, 4, -8, -4, -10, -13)
    ctx.fill()
    pill(ctx, '#574a54', -12, 10, 34, 5)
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
    for (let i = 0; i < 3; i++) mark(ctx, -10 + i * 5, -6 + i * 2, 3, round ? 6 : 10)
    ctx.fillStyle = '#183340'
    mark(ctx, round ? 11 : 9, -4, 4, 4)
  }
  ctx.restore()
}

const petals = [-1, 1, -0.5, 0.5, 0]
export function paintSpot(ctx: CanvasRenderingContext2D, run: Pick<FishingRun, 'spot' | 'event' | 'stage'>, surface: number, height: number, time: number) {
  // The water darkens with depth, too little at each step for an edge to show.
  ctx.fillStyle = '#05162a0b'
  for (let i = 0; i < 24; i++) {
    const y = height * (0.12 + i * 0.03)
    ctx.fillRect(0, surface + y, fishingWidth, height - y)
  }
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
      oval(ctx, i % 2 ? '#57f8ec99' : '#90edfe77', x + 2, y + 2 + 7 * Math.sin(i + time), 2)
    }
  } else if (run.spot === 'pond') {
    ctx.fillStyle = '#28784958'
    ctx.fillRect(0, surface, fishingWidth, height)
    for (let i = 0; i < 10; i++) {
      const x = i < 4 ? 35 + i * 45 : 595 - (i - 4) * 41
      const y = surface + 6 + (i % 3) * 6 + 2 * Math.sin(i + time)
      ctx.fillStyle = i % 2 ? '#3b8752' : '#83be59'
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.ellipse(x, y, 30, 8, 0, -0.25, Math.PI * 2 - 0.62)
      ctx.closePath()
      ctx.fill()
      if (i % 3 === 0) {
        // A lotus: five petals, the outer ones first.
        for (let k = 0; k < 5; k++) {
          const lean = petals[k]
          ctx.fillStyle = k < 2 ? '#e86f9b' : k < 4 ? '#f585ab' : '#ffced0'
          ctx.beginPath()
          ctx.moveTo(x, y - 3)
          ctx.bezierCurveTo(x + lean * 15 - 6, y - 7, x + lean * 14 - 4, y - 16, x + lean * 15, y - 21 + Math.abs(lean) * 8)
          ctx.bezierCurveTo(x + lean * 14 + 4, y - 16, x + lean * 15 + 6, y - 7, x, y - 3)
          ctx.fill()
        }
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
        const edge = side < 0 ? 0 : fishingWidth
        // The bank: round stones lying one on another, reeds between them.
        for (let i = 0; i < 9; i++) {
          const y = surface + height * (i + 0.5) / 9
          if (i % 2 === 0) kelp(ctx, '#4d7a50', '#84b872', edge - side * 24, y, 34 + i % 3 * 7, 7, side * -5)
          oval(ctx, i % 2 ? '#285766' : '#366975', edge - side * 4, y, 25 + i % 3 * 4, height / 15)
          oval(ctx, i % 2 ? '#3f7a83' : '#4f8c90', edge - side * 6, y - height / 42, 17 + i % 3 * 3, height / 38)
        }
      }
    }
    ctx.fillStyle = '#79ddff28'
    ctx.fillRect(0, surface, fishingWidth, height)
    if (run.stage !== 30) {
      ctx.fillStyle = '#dbffff80'
      for (let i = 0; i < 23; i++) {
        mark(ctx, (i * 71 + time * 190) % 710 - 70, surface + height * i / 23, 28 + i % 5 * 8, 2)
      }
    }
  }
}

export function paintVisitor(ctx: CanvasRenderingContext2D, run: FishingRun, unit: number, crab = false, time = 0) {
  ctx.save()
  ctx.scale(unit, unit)
  if (run.event === 'chest') {
    oval(ctx, '#ffcc4a42', 0, 0, 26)
    // A round-lidded chest with gold straps; coins heap under the lid.
    ctx.fillStyle = '#b9552a'
    ctx.beginPath()
    ctx.moveTo(-17, -9)
    ctx.bezierCurveTo(-16, -23, 16, -23, 17, -9)
    ctx.closePath()
    ctx.fill()
    oval(ctx, '#ffd45c', -7, -8, 6, 3.4)
    oval(ctx, '#ffe48d', 1, -9, 6, 3.6)
    oval(ctx, '#ffc23a', 9, -8, 5.4, 3.2)
    pill(ctx, '#dc6e28', -17, -6, 34, 19, 5)
    pill(ctx, '#a94a26', -17, 7, 34, 6, 3)
    pill(ctx, '#ffe07d', -13, -6, 4, 19, 1.6)
    pill(ctx, '#ffe07d', 9, -6, 4, 19, 1.6)
    pill(ctx, '#ffe07d', -17, -7, 34, 4, 2)
    pill(ctx, '#ffe07d', -5, -5, 10, 11, 3.4)
    oval(ctx, '#62302c', 0, -0.6, 1.8)
    pill(ctx, '#62302c', -0.9, 0, 1.8, 4)
    glint(ctx, '#fff4ab', -9, -20 - 5 * Math.sin(time * 5), 4)
    glint(ctx, '#fff19a', 12, -18, 6)
  } else if (crab || run.event === 'crab') {
    ctx.lineCap = 'round'
    ctx.strokeStyle = '#d94a42'
    ctx.lineWidth = 2.6
    ctx.beginPath()
    for (let side = -1; side <= 1; side += 2) {
      for (let k = 0; k < 3; k++) {
        ctx.moveTo(side * 9, 1 + k * 2)
        ctx.quadraticCurveTo(side * (16 + k), 1 + k * 3, side * (17 - k * 3), 9 + k)
      }
      ctx.moveTo(side * 9, -2)
      ctx.quadraticCurveTo(side * 16, -2, side * 16, -9)
    }
    ctx.stroke()
    oval(ctx, '#ff6856', 0, 1, 13, 8.6)
    oval(ctx, '#ff9478', 3, -2.6, 7, 3)
    for (let side = -1; side <= 1; side += 2) {
      // A claw is a circle with a notch.
      ctx.fillStyle = '#ff6856'
      ctx.beginPath()
      ctx.moveTo(side * 16, -11)
      ctx.arc(side * 16, -12, 5.6, -Math.PI / 2 + 0.42, Math.PI * 1.5 - 0.42)
      ctx.closePath()
      ctx.fill()
      oval(ctx, '#fff7d4', side * 4.6, -7, 3)
      oval(ctx, '#302044', side * 4.6 + 0.6, -7, 1.6)
    }
  } else {
    ctx.fillStyle = '#201c44'
    mark(ctx, -6, -23, 12, 9)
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
    mark(ctx, -2, -11, 4, 13)
    mark(ctx, -1, -2, 10, 4)
    ctx.rotate(time * 3)
    ctx.fillStyle = '#ff4263'
    mark(ctx, -1, -13, 2, 16)
  }
  ctx.restore()
}

export function drawFightingFish(ctx: CanvasRenderingContext2D, run: FishingRun, fish: Fish, unit: number,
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


export function paintSpout(ctx: CanvasRenderingContext2D, x: number, y: number, lift: number, unit: number) {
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

export function paintCatchSparkles(ctx: CanvasRenderingContext2D, x: number, y: number, unit: number, progress: number) {
  ctx.save()
  ctx.globalAlpha = 1 - progress * 0.75
  for (let i = 0; i < 4; i++) {
    const px = x + (i % 2 ? 1 : -1) * (19 + (i % 3) * 5 + progress * 9) * unit
    glint(ctx, '#ffe0a0', px, y - (13 + i * 5 + progress * 10) * unit, 3 * unit)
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
      mark(ctx, fx, -2 - fh, 2.4, fh)
      markFrame(ctx, fx, -2 - fh, 2.4, fh)
    }
    mark(ctx, -8.5, 0, 3, 5)
    markFrame(ctx, -8.5, 0, 3, 5)
  } else {
    ctx.fillStyle = '#e7fff3'
    ctx.strokeStyle = '#0c1b2f'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.roundRect(-6, -4, 12, 10, 3)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#b4e8d2'
    for (let k = 0; k < 3; k++) mark(ctx, -4.5 + k * 3.5, -2.5, 2, 3)
    ctx.fillStyle = '#e7fff3'
    mark(ctx, -7.5, -1, 4, 4)
    markFrame(ctx, -7.5, -1, 4, 4)
  }
  ctx.restore()
}

export function drawFightCueOverlay(ctx: CanvasRenderingContext2D, run: FishingRun, x: number, y: number, unit: number, pixelUnit: number, reduced: boolean, langVi: boolean, bossLabels: readonly [string, string, string]) {
  const cue = fishingFightCue(run)
  const warn = bossWarning(run)
  const req = Math.max(1, requiredStagePull(run))
  const fill = run.koiPractice ? fishingMeterPercent(run) / 100 : Math.max(0, Math.min(1, run.beatPull / req))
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
        mark(ctx, x + Math.cos(a) * r - 2 * unit, y + Math.sin(a) * r - 2 * unit, 4 * unit, 4 * unit)
      }
    }
    if (warn) {
      ctx.fillStyle = '#ffda65'
      mark(ctx, x - 5 * unit, y - r - 8 * unit, 3 * unit, 10 * unit)
      mark(ctx, x + 2 * unit, y - r - 8 * unit, 3 * unit, 10 * unit)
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
  // Koi's open/closed hand carries the instruction beside the fish. The HUD has the text.
  if (run.stage !== 4 && ((cue === 'pull' && !bossFeint(run)) || cue === 'release')) {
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
    mark(ctx, gx - 2 * unit, gy - 2 * unit, gw + 4 * unit, gh + 4 * unit)
    ctx.fillStyle = '#293e58'
    mark(ctx, gx, gy, gw, gh)
    const hFill = gh * heat / 100
    ctx.fillStyle = heat >= 99.5 ? '#ff543c' : heat >= 60 ? '#ff9d42' : '#73e8ff'
    mark(ctx, gx, gy + gh - hFill, gw, hFill)
    // 60% warning notch
    const notchY = gy + gh * 0.4
    ctx.fillStyle = '#fff5bd'
    mark(ctx, gx - 3 * unit, notchY - unit, gw + 6 * unit, 2 * unit)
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
    mark(ctx, -20, -6, 40, 12)
    ctx.fillStyle = shortBeat ? '#ffda65' : '#73ffae'
    if (shortBeat) {
      mark(ctx, -7, -2.5, 14, 5)
    } else {
      mark(ctx, -15, -2.5, 13, 5)
      mark(ctx, 2, -2.5, 13, 5)
    }
    ctx.restore()
  }
  if (run.stage === 120 && run.voyage) {
    const left = run.cleanBeats >= 2 ? 0 : run.cleanBeats === 1 ? 1 : 3
    ctx.save()
    ctx.translate(x, y + r + 13 * unit)
    ctx.scale(unit, unit)
    ctx.fillStyle = '#0c1c30e6'
    mark(ctx, -18, -6, 36, 12)
    for (let p = 0; p < 3; p++) {
      ctx.fillStyle = p < left ? '#fff6d6' : '#594478'
      mark(ctx, -13 + p * 10, -3, 6, 6)
    }
    ctx.restore()
  }
  if (run.stage === 52 && run.clawLostAt !== undefined && run.motion - run.clawLostAt < 900) {
    ctx.save()
    ctx.translate(x, y + r + 13 * unit)
    ctx.scale(unit, unit)
    ctx.fillStyle = '#0c1c30e6'
    mark(ctx, -16, -9, 32, 18)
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
    mark(ctx, -42, -9, 84, 18)
    ctx.strokeStyle = '#ffe582'
    ctx.lineWidth = 1.4
    markFrame(ctx, -42, -9, 84, 18)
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
export function drawDive(ctx: CanvasRenderingContext2D, run: FishingRun, unit: number, sky: number,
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
      mark(ctx, (i - 2.5) * 9 * unit, (14 - rise * 36) * unit, 4 * unit, 4 * unit)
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
          mark(ctx, (-24 + step * 17) * unit, -radius - 26 * unit, 14 * unit, 6 * unit)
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
      mark(ctx, (side * (16 + f * 38) - fish.direction * out * f * 45) * unit,
        (f * (f * 110 - 130 - i * 2)) * unit, 4 * unit, 4 * unit)
    }
    ctx.globalAlpha = 1
    ctx.rotate(struggle ? Math.sin(age / 40) * .32 : fish.direction * .35 * Math.sin(out * Math.PI))
  }
  if (enter) ctx.scale(.5 + easing * .5, .5 + easing * .5)
  drawFightingFish(ctx, run, fish, unit, time, frame, actors, coast, art, sprites, reduced, phase5a)
  ctx.restore()
}


export function drawSchoolFishPass(
  ctx: CanvasRenderingContext2D, run: FishingRun, surface: number, depth: number, skyScale: number, waterScale: number,
  unit: number, pixelUnit: number, time: number, reduced: boolean, lowQuality: boolean, frame: number, target: number,
  kelpPinStage: boolean, pinStopped30: boolean, pearlStage: boolean, pearlLit: boolean, floatStage: boolean, floatLit: boolean,
  keyOrbStage: boolean, openGate82: boolean, bellStage: boolean, bellLit: boolean, lensStage: boolean, toolActive: boolean,
  knotStage: boolean, sinkerStage: boolean, flagStage: boolean,
  actors: Lagoon | null, coastAtlas: HTMLCanvasElement | null, fishArt: FishingArt | null, sprites: HTMLImageElement | null,
  gearImage: HTMLCanvasElement | undefined, voxelArt: boolean | undefined, phase5a: Phase5aArt | null,
) {
  const artVoxel = voxelArt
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
      mark(ctx, 9 * unit - shine * 3, -10 * unit, 6 * shine, unit)
      mark(ctx, 8.5 * unit, -9.5 * unit - 3 * shine, unit, 6 * shine)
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
        mark(ctx, -10, -9, 20, 18)
        ctx.fillStyle = '#ff6689'
        for (let arm = -1; arm <= 1; arm++) {
          mark(ctx, arm * 7 - 2, 5, 5, 9 + 4 * Math.sin(beat + arm * 2))
        }
        ctx.fillStyle = '#ff83ac'
        ctx.beginPath()
        if (artVoxel) ctx.rect(-8, -7, 16, 14)
        else ctx.arc(0, 0, 7, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#241b46'
        mark(ctx, -6, -3, 12, 5)
        ctx.fillStyle = '#fff'
        mark(ctx, -5, -2, 3, 3)
        mark(ctx, 2, -2, 3, 3)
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
        mark(ctx, sx - core * 0.5, sy - core * 0.5, core, core)
        mark(ctx, sx - arm, sy - unit * 0.7, arm * 2, unit * 1.4)
        mark(ctx, sx - unit * 0.7, sy - arm, unit * 1.4, arm * 2)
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
      mark(ctx, fish.x - 8, y - 25, 4, 4)
      mark(ctx, fish.x + 5, y - 35, 5, 5)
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
      const baseWidth = (perfect ? 2.6 : 2.1) * pixelUnit
      ctx.beginPath()
      const ring = run.stage ? Math.max((fish.species ? 15 : 19) * unit, hookRadius(run, fish, run.elapsed)) : size
      ctx.arc(fish.x, y, ring, 0, Math.PI * 2)
      if (perfect) {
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
      ctx.strokeStyle = '#071423d9'
      ctx.lineWidth = baseWidth + 2.2 * pixelUnit
      ctx.stroke()
      ctx.strokeStyle = dangerTarget ? '#ff8e7a' : pinTarget && !pinPeakOk ? '#8cb6d9' : perfect ? '#73ffae' : '#fff6c8'
      ctx.lineWidth = baseWidth
      ctx.stroke()
    }
  }
}
