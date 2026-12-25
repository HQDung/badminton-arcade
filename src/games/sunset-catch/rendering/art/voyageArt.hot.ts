import { bamboo, coral, glint, icicle, kelp, oval, pill, root, mark, markFrame } from './softPen.hot'
import { swimTime } from '../../gameplay/fishingPowers.hot'
import { armored, requiredPull, upcomingPull } from '../../modes/voyage/voyageBoss.hot'
import type { Lagoon } from '../lagoon/lagoon'
import { voyageColumn } from '../lagoon/lagoon.hot'
import type { Phase5aArt, Phase5aRegionKey } from './phase5aArt'
import { fishingRadius, fightCycle, fishingFightCue, hasRehookDecoy, twinDecoyX, type Fish, type FishingRun } from '../../gameplay/fishing.hot'
import { missionSide, lanternCycleMs, lanternOpen, active, current, hasLuredFish, isBellStage, isFlagStage, isLensStage, isPinPeak, isPinStage, openTarget, swimX, wave } from '../../modes/voyage/voyage.hot'

type Context = CanvasRenderingContext2D
const nonPeakDash = [4, 4]
const noDash: number[] = []
// Exact chest geometry from lagoon.glb cell 9 (128, 256, 128, 128) drawn at (58, depth - 108, 112, 112):
// lid spans sy [35.2, 57.1], body/cedar spans sy [63.5, 92.0], brass trim [56.0, 93.8], scale = 112/128 = 0.875.
const chestSpriteScale = 112 / 128
const chestSplitSy = 57
const chestLidDestH = chestSplitSy * chestSpriteScale
const chestBodyDestY = 108 - chestLidDestH
const chestBodyDestH = (128 - chestSplitSy) * chestSpriteScale
const chestCenterX = 114
export const chestMouthOffset = chestBodyDestY

export function chestMouthX(side: number) {
  return side ? 640 - chestCenterX : chestCenterX
}

export function chestMouthY(surface: number, scaledDepth: number) {
  return surface + scaledDepth - chestMouthOffset
}

function isPhase5aHabitat(habitat: string | undefined): habitat is Phase5aRegionKey {
  return habitat === 'volcanic' || habitat === 'clockwork' || habitat === 'mirage' || habitat === 'maelstrom' || habitat === 'starlight'
}

function phase5aRow(species: string | undefined) {
  switch (species) {
    case 'Cinder Goby': return 0
    case 'Magma Coelacanth': return 1
    case 'Brass Boxfish': return 2
    case 'Chrono Nautilus': return 3
    case 'Veil Bannerfish': return 4
    case 'Phantom Manta': return 5
    case 'Scissor Gar': return 6
    case 'Tempest Leviathan': return 7
    case 'Halo Grunt': return 8
    case 'Astral Kraken': return 9
    default: return -1
  }
}

function phase5aComp(row: number) {
  switch (row) {
    case 1: return 1.0155
    case 3: return 1.0495
    case 4: return 1.7824
    case 5: return 1.081
    case 6: return 1.009
    case 9: return 1.1943
    default: return 1
  }
}

export function drawCoast(c: Context, actors: Lagoon | null, run: FishingRun, surface: number, depth: number, reduced: boolean, phase5a: Phase5aArt | null = null) {
  const v = run.voyage!
  const stage = run.stage
  const habitat = v.coast.habitat
  const t = run.motion
  c.save()
  c.translate(0, surface)
  const has5aWater = isPhase5aHabitat(habitat) && Boolean(phase5a && phase5a.regions[habitat].water.naturalWidth)
  if (!has5aWater) {
    c.fillStyle = v.coast.tint
    c.fillRect(0, 0, 640, depth)
  }
  const fighting = run.phase === 'fight'
  const next = fighting ? upcomingPull(run) : 0
  const rest = fighting && fishingFightCue(run) === 'release'
  const flow = stage === 32 && run.phase === 'fight' ? (run.beats % 2 ? -1 : 1) : v.tool === 'pin' && v.until > t ? 0 : current(stage, t)
  if (!isPinStage(stage) && stage !== 87 && (stage >= 29 && stage <= 32 || stage >= 53 && stage <= 56 || stage >= 61 && stage <= 64 || stage === 67 || habitat === 'storm' || habitat === 'sunset' || habitat === 'clockwork')) {
    c.strokeStyle = '#bcfaff88'
    c.lineWidth = 3
    c.lineCap = c.lineJoin = 'round'
    c.beginPath()
    for (let i = 0; i < 12; i++) {
      const x = (i * 131 + (reduced ? 0 : 46 * flow)) % 640
      const y = depth * (i + 1) / 13
      c.moveTo(x, y)
      c.bezierCurveTo(x + flow * 15, y - 4, x + flow * 30, y + 4, x + flow * 45, y)
      c.moveTo(x + flow * 38, y - 6)
      c.lineTo(x + flow * 45, y)
      c.lineTo(x + flow * 38, y + 6)
    }
    c.stroke()
  }
  if (stage === 35 && t % 3000 < 1500 && Math.floor(t / 3000) !== v.lastFlash) {
    const p = reduced ? 0.3 : (t % 3000) / 1500
    c.fillStyle = '#fff3aa26'
    c.fillRect(0, 0, 640, 14 + (reduced ? 0 : Math.sin(p * Math.PI) * 8))
    c.fillStyle = '#fff5b8aa'
    c.fillRect(0, 0, 640, 2.5)
  }
  if (stage === 71 && v.side) {
    // Dim the half caught last so the alternating target half reads immediately.
    const lockedLeft = v.side === 1
    c.fillStyle = 'rgba(4, 12, 28, 0.34)'
    c.fillRect(lockedLeft ? 0 : 320, 0, 320, depth)
    c.strokeStyle = '#fff2a699'
    c.lineWidth = 2
    c.setLineDash(nonPeakDash)
    c.beginPath()
    c.moveTo(320, 0)
    c.lineTo(320, depth)
    c.stroke()
    c.setLineDash(noDash)
    // Small warm-gold arrow pointing toward the valid opposite half.
    const dir = lockedLeft ? 1 : -1
    const ax = 320 + dir * 24
    const ay = 34
    c.fillStyle = '#fff2a6'
    c.strokeStyle = '#14233b'
    c.lineWidth = 1.6
    c.beginPath()
    c.moveTo(ax + dir * 10, ay)
    c.lineTo(ax - dir * 4, ay - 7)
    c.lineTo(ax - dir * 4, ay + 7)
    c.closePath()
    c.fill()
    c.stroke()
  }
  if (stage === 94 && active(v, t)) {
    c.fillStyle = '#a4fbff44'
    c.fillRect(0, depth * 0.49, 640, 3)
  }
  if (stage === 69 || stage === 71 || stage === 39 || stage === 89) {
    const edge = stage === 39 ? 115 : 166
    c.fillStyle = '#baffdc55'
    for (let y = 0; y < depth; y += 26) {
      mark(c, 320 - edge, y, 3, 12)
      mark(c, 320 + edge, y, 3, 12)
    }
  }
  if (stage >= 61 && stage <= 64 || stage >= 25 && stage <= 28) {
    // Two curtains of light hang from the surface, one behind the other.
    for (let layer = 0; layer < 2; layer++) {
      c.fillStyle = stage >= 61 ? (layer ? '#8affe328' : '#9fbaff22') : '#e9aaff1f'
      c.beginPath()
      c.moveTo(0, 0)
      for (let i = 0; i <= 40; i++) {
        const wave = Math.sin(i / 5 + layer * 1.3 + (reduced ? 0 : t / 2600))
        c.lineTo(i * 16, depth * (0.15 + layer * 0.05 + wave * 0.08))
      }
      c.lineTo(640, 0)
      c.fill()
    }
  }
  if (stage >= 65 && stage <= 68 || habitat === 'sunset' || habitat === 'moon') {
    for (let i = 0; i < 16; i++) {
      const x = (i * 133 + (reduced ? 0 : t * 0.025)) % 640
      const y = (i * 173 + (reduced ? 0 : t * 0.035)) % depth
      glint(c, '#fffad4bb', x + 1, y + 1, 6.4)
    }
  }
  if ((stage >= 33 && stage <= 36) || habitat === 'storm') {
    if (stage !== 87) {
      c.fillStyle = '#d5f4ff66'
      for (let i = 0; i < 48; i++) mark(c, i * 173 % 640, (i * 71 + (reduced ? 0 : t * 0.45)) % depth, 2, 14)
    }
    if (habitat === 'storm' && (stage === 85 ? flow * current(stage, t + 500) < 0
      : stage === 88 && fighting ? next >= 3 && next < v.coast.pulls && (rest || t - run.beatAt < 270)
      : t % 3000 < 240)) {
      c.fillStyle = '#fff8c4'
      c.beginPath()
      c.moveTo(55, 11)
      c.lineTo(41, 36)
      c.lineTo(49, 36)
      c.lineTo(43, 55)
      c.lineTo(60, 29)
      c.lineTo(51.5, 29)
      c.closePath()
      c.fill()
    }
  }
  for (let side = 0; side < 2; side++) {
    c.save()
    if (side) { c.translate(640, 0); c.scale(-1, 1) }
    if (stage === 18) {
      // Deep mangrove root bank backing so hiding Mudskippers read clearly behind roots.
      c.fillStyle = 'rgba(22, 38, 24, 0.36)'
      c.fillRect(0, 0, 163, depth)
      for (let i = 0; i < 6; i++) {
        const x = 11 + 27 * i
        const h = depth * (0.94 - (i % 3) * 0.08)
        root(c, i % 2 ? '#4d3623cc' : '#5e432bcc', x, depth, h, 27, i % 2 ? 15 : -12)
        root(c, '#8b6a4659', x + 4, depth, h * 0.9, 7, i % 2 ? 15 : -12)
      }
      c.fillStyle = '#ffe29c44'
      for (let y = 0; y < depth; y += 22) mark(c, 162, y, 2, 11)
    } else if (habitat === 'bamboo' || habitat === 'reef' || (habitat === 'wreck' && v.tool !== 'key')) {
      if (stage === 92 && v.side === side + 1) c.scale(0.42, 1)
      if (stage === 72 && fighting && (run.beats + (rest ? 1 : 0)) % 2) {
        c.translate(45, 0)
        c.transform(1, 0, -45 / depth, 1, 0, 0)
      }
      if (stage === 70) {
        c.fillStyle = 'rgba(18, 42, 24, 0.38)'
        c.fillRect(0, 0, 154, depth)
      }
      for (let i = 0; i < 5; i++) {
        const x = 8 + 29 * i
        const height = depth * (stage === 70 ? (0.95 - i * 0.07) : (0.88 - i * 0.14))
        if (habitat === 'reef') coral(c, '#ff736dae', '#ffb599ad', x + 9, depth, height, 13, i % 2 ? 7 : -5)
        else if (habitat === 'wreck') {
          // Broken masts, leaning, with a spar across each.
          root(c, '#723e3bbe', x + 8, depth, height, 17, i % 2 ? 10 : -8)
          c.lineCap = 'round'
          c.lineWidth = 6
          c.strokeStyle = '#ffe39373'
          c.beginPath()
          for (let k = 1; k < 4; k++) {
            const y = depth - height + height * k / 4
            c.moveTo(x - 4, y + 5)
            c.quadraticCurveTo(x + 12, y + 1, x + 27, y - 3)
          }
          c.stroke()
        } else bamboo(c, stage === 70 ? '#4d7a36cc' : '#7baa52aa', stage === 70 ? '#c8e87888' : '#ffe39373', x, depth, height, stage === 70 ? 18 : 14)
      }
      if (stage === 70) {
        c.fillStyle = '#c8f29c55'
        for (let y = 0; y < depth; y += 22) mark(c, 153, y, 2, 11)
      }
    } else if (stage >= 37 && stage <= 40 || stage === 63 || habitat === 'crystal' && stage % 4 !== 0) {
      const width = stage === 82 ? 224 : habitat === 'crystal' ? 172 : stage === 38 || stage === 39 || stage === 63 ? 205 : 66
      const unlockAge = v.unlockAt !== undefined ? t - v.unlockAt : Infinity
      const justUnlocked = unlockAge >= 0 && unlockAge < 750 && v.unlockGate === side
      if (v.gates[side] <= t) {
        c.fillStyle = stage === 82 && v.side === side + 1 ? 'rgba(4, 12, 28, 0.42)' : '#c3f2ff66'
        c.fillRect(0, 0, width, depth)
        for (let i = 0; i < 6; i++) {
          const y = depth * (i + 0.5) / 6
          icicle(c, '#9fe6f3c0', '#f4ffffd0', width - 34, y, 36, depth / 9.4, 1)
          icicle(c, '#b9f3fbb0', '#ffffffc0', width - 34, y + depth / 14, 22, depth / 18, 1)
        }
      } else if (stage === 82 && v.side !== side + 1) {
        // Highlight the open target zone behind the melted gate
        c.fillStyle = 'rgba(130, 240, 255, 0.14)'
        c.fillRect(0, 0, width, depth)
        c.strokeStyle = '#ffdf74cc'
        c.lineWidth = 2.5
        c.strokeRect(2, 2, width - 4, depth - 4)
      } else if (stage === 82 && v.side === side + 1) {
        c.fillStyle = 'rgba(4, 12, 28, 0.36)'
        c.fillRect(0, 0, width, depth)
      }
      if (justUnlocked) {
        const p = reduced ? 0.35 : unlockAge / 750
        c.globalAlpha = reduced ? 0.65 : 1 - p
        c.fillStyle = '#e6fbff'
        for (let i = 0; i < 6; i++) {
          const sx = width - 22 + (reduced ? 12 : (i % 2 ? 1 : -1) * (12 + p * 54))
          const sy = depth * (i + 0.5) / 6 + (reduced ? 0 : (i - 2.5) * p * 14)
          glint(c, '#e6fbff', sx, sy, 9 - p * 3)
        }
        c.strokeStyle = '#fff2a6'
        c.lineWidth = 3
        c.beginPath()
        c.moveTo(width - 10, 0)
        c.lineTo(width - 10, depth)
        c.stroke()
        c.globalAlpha = 1
      }
    } else if (v.tool === 'key') {
      const open = v.gates[side] > t
      const unlockAge = v.unlockAt !== undefined ? t - v.unlockAt : Infinity
      const justUnlocked = open && unlockAge >= 0 && unlockAge < 750 && v.unlockGate === side
      const seamY = depth - chestMouthOffset
      const bodyBottomY = depth - 26
      // Closed chest rattles periodically (offset per side) with a peeking lid; reduced stays static cracked.
      const cycle = (t + side * 900) % 1800
      const rattling = !open && !reduced && cycle < 420
      const rattleP = rattling ? cycle / 420 : 0
      const shakeX = rattling ? Math.sin(cycle * 0.055) * 2.6 * (1 - rattleP * 0.35) : 0
      const shakeRot = rattling ? Math.sin(cycle * 0.048) * 0.045 * (1 - rattleP * 0.35) : 0
      const crackLift = open ? 0 : reduced ? 7 : rattling ? Math.sin(rattleP * Math.PI) * 11 : 0
      const crackTilt = open ? 0 : reduced ? -0.07 : rattling ? -Math.sin(rattleP * Math.PI) * 0.14 : 0
      const openP = open ? (justUnlocked && !reduced ? Math.min(1, unlockAge / 220) : 1) : 0
      const openOvershoot = justUnlocked && !reduced && unlockAge < 300 ? Math.sin(unlockAge / 300 * Math.PI) * 0.12 : 0
      const openAngle = -(0.82 * openP + openOvershoot)

      if (open) {
        // Warm golden aura around the opened chest
        c.fillStyle = justUnlocked ? '#fff2a666' : '#ffdf7438'
        c.beginPath()
        c.arc(chestCenterX, seamY - 6, justUnlocked ? 54 : 38, 0, Math.PI * 2)
        c.fill()
      }

      c.save()
      if (shakeX || shakeRot) {
        c.translate(chestCenterX + shakeX, bodyBottomY)
        c.rotate(shakeRot)
        c.translate(-chestCenterX, -bodyBottomY)
      }

      // Draw dark interior cavity when cracked (closed) or wide open.
      if (open) {
        pill(c, '#1b1224', 88, seamY - 12, 52, 16, 5)
        pill(c, '#ffdf7444', 90, seamY - 6, 48, 8)
      } else if (crackLift > 0.5) {
        const cavH = crackLift + 4
        pill(c, '#090a16', 88, seamY - crackLift - 1, 52, cavH, 3)
        // Subtle peeking fish silhouette inside the gap.
        c.fillStyle = '#3f627d'
        c.beginPath()
        c.ellipse(chestCenterX + 2, seamY - crackLift * 0.45, 11, Math.min(5, crackLift * 0.42), 0, 0, Math.PI * 2)
        c.fill()
        // Pair of bright glowing eyes inside the crack.
        const blink = !reduced && cycle > 230 && cycle < 285
        const eyeY = seamY - crackLift * 0.48
        const eyeH = blink ? 1.2 : 3.2
        c.fillStyle = '#fff2a6'
        oval(c, '#fff2a6', chestCenterX - 4.2, eyeY, 1.9, eyeH * 0.5)
        oval(c, '#fff2a6', chestCenterX + 4.3, eyeY, 1.9, eyeH * 0.5)
      }

      // Draw chest body & lid separately so the lid can crack or swing wide open.
      if (actors?.loaded) {
        c.drawImage(actors.canvas, 128, 256 + chestSplitSy, 128, 128 - chestSplitSy, 58, seamY, 112, chestBodyDestH)
        c.save()
        if (open) {
          c.translate(86, seamY - 2)
          c.rotate(openAngle)
          c.translate(-86, -seamY)
          c.drawImage(actors.canvas, 128, 256, 128, chestSplitSy, 58, depth - 108, 112, chestLidDestH)
        } else {
          c.translate(86, seamY - crackLift)
          c.rotate(crackTilt)
          c.translate(-86, -seamY)
          c.drawImage(actors.canvas, 128, 256, 128, chestSplitSy, 58, depth - 108, 112, chestLidDestH)
        }
        c.restore()
      } else {
        // Fallback vector chest aligned to the exact same mouth coordinates.
        pill(c, '#692f38', 84, seamY, 60, 32, 8)
        pill(c, '#ffd059', 84, seamY, 60, 5)
        pill(c, '#ffd059', 92, seamY, 6, 32)
        pill(c, '#ffd059', 130, seamY, 6, 32)
        c.save()
        c.translate(84, seamY - (open ? 2 : crackLift))
        c.rotate(open ? openAngle : crackTilt)
        pill(c, '#8b3e36', 0, -19, 60, 19, 9)
        pill(c, '#ffd059', 0, -4, 60, 4)
        pill(c, '#ffd059', 8, -19, 6, 19)
        pill(c, '#ffd059', 46, -19, 6, 19)
        c.restore()
      }

      // Small readable padlock on closed chests; removed once unlocked.
      if (!open) {
        const lx = chestCenterX
        const ly = seamY + 12
        c.strokeStyle = '#1b1224'
        c.lineWidth = 3.2
        c.beginPath()
        c.arc(lx, ly - 6, 4.5, Math.PI, 0)
        c.stroke()
        c.strokeStyle = '#ffe27a'
        c.lineWidth = 1.8
        c.beginPath()
        c.arc(lx, ly - 6, 4.5, Math.PI, 0)
        c.stroke()
        c.fillStyle = '#ffd059'
        c.strokeStyle = '#1b1224'
        c.lineWidth = 1.4
        mark(c, lx - 6.5, ly - 6, 13, 10)
        markFrame(c, lx - 6.5, ly - 6, 13, 10)
        c.fillStyle = '#1b1224'
        c.beginPath()
        c.arc(lx, ly - 1.5, 1.8, 0, Math.PI * 2)
        c.fill()
        mark(c, lx - 0.9, ly - 1, 1.8, 3.2)
      }

      c.restore()

      // Bubbles leaking from the lid crack during periodic rattle.
      if (rattling) {
        c.strokeStyle = '#d8f6ffbb'
        c.fillStyle = '#e8fbff66'
        c.lineWidth = 1.2
        for (let b = 0; b < 4; b++) {
          const bp = Math.max(0, Math.min(1, rattleP * 1.4 - b * 0.18))
          if (bp <= 0 || bp >= 1) continue
          const bx = chestCenterX - 18 + b * 12 + Math.sin(bp * 8 + b) * 3
          const by = seamY - crackLift - 4 - bp * 26
          const br = 2 + (b % 2) * 1.2
          c.beginPath()
          c.arc(bx, by, br, 0, Math.PI * 2)
          c.fill()
          c.stroke()
        }
      }

      if (justUnlocked) {
        const p = reduced ? 0.35 : unlockAge / 750
        c.globalAlpha = reduced ? 0.7 : 1 - p
        c.fillStyle = '#fff2a6'
        for (let r = -2; r <= 2; r++) {
          c.beginPath()
          c.moveTo(chestCenterX, seamY - 4)
          c.lineTo(chestCenterX + r * (22 + p * 18) - 6, seamY - 56 - p * 44)
          c.lineTo(chestCenterX + r * (22 + p * 18) + 6, seamY - 56 - p * 44)
          c.closePath()
          c.fill()
        }
        // Burst of bubbles popping up from the open chest mouth.
        c.strokeStyle = '#fff7d4'
        c.fillStyle = '#fff7d466'
        c.lineWidth = 1.4
        for (let b = 0; b < 6; b++) {
          const bx = chestCenterX + (b - 2.5) * (9 + p * 14)
          const by = seamY - 12 - (reduced ? 16 : p * (48 + (b % 3) * 18))
          const br = 2.6 + (b % 3) * 1.2
          c.beginPath()
          c.arc(bx, by, br, 0, Math.PI * 2)
          c.fill()
          c.stroke()
        }
        c.globalAlpha = 1
      }
      c.restore()
      continue
    } else if (stage === 41 || stage === 42 || stage === 43 || habitat === 'abyss') {
      c.strokeStyle = '#fff3c599'
      for (let i = 0; i < 18; i++) {
        c.beginPath()
        c.arc(24 + 17 * i, depth - (i * 73 + (reduced ? 0 : t * 0.09)) % depth, 4 + i % 6, 0, 2 * Math.PI)
        c.stroke()
      }
    } else if (stage <= 24 || stage >= 29 && stage <= 32) {
      const roots = stage <= 20
      if (roots) { c.translate(0, depth); c.scale(1, -1) }
      for (let i = 0; i < 6; i++) {
        const x = 8 + i * (roots ? 27 : 17)
        const h = depth * (0.25 + (i * 7 % 5) * 0.14)
        const bend = 14 * Math.sin(i * 1.7 + 0.6)
        if (roots) root(c, i % 2 ? '#50313d95' : '#74464988', x, depth, h, 26, bend)
        else if (stage <= 24) coral(c, '#fa8373a8', '#ffc3a8b0', x, depth, h, 11, bend * 0.6)
        else kelp(c, '#3abc89ad', '#8ff0bd70', x, depth, h, 12, bend)
      }
    }
    c.restore()
  }
  c.restore()
}

function drawModel(c: Context, source: HTMLCanvasElement, column: number, row: number, frame: number, offset: number, y: number,
  phase5aFallback: HTMLImageElement | null = null, row5a = -1, comp5a = 1) {
  if (column >= 0) {
    c.imageSmoothingEnabled = true
    c.drawImage(source, column * 128, 512, 128, 128, offset - 19, y - 19, 38, 38)
  } else if (row5a >= 0 && phase5aFallback && phase5aFallback.naturalWidth) {
    const w = 32 * comp5a
    const h = 24 * comp5a
    const wide = phase5aFallback.naturalWidth / 2
    const high = wide * 0.75
    c.imageSmoothingEnabled = true
    c.drawImage(phase5aFallback, frame * wide, row5a * high, wide, high, offset - w * 0.5, y - h * 0.5, w, h)
  } else {
    c.drawImage(source, frame * 128, row * 96, 128, 96, offset - 16, y - 12, 32, 24)
  }
}

export function drawVoyageActor(c: Context, actors: Lagoon | null, atlas: HTMLCanvasElement | null, run: FishingRun, f: Fish, unit: number, frame: number, reduced = false, phase5a: Phase5aArt | null = null) {
  if (!f.species && !f.tool) return false
  const model = actors?.voyage === run ? actors.canvas : null
  const row5a = phase5aRow(f.species)
  const phase5aFallback = !model && row5a >= 0 && phase5a && phase5a.fallback.naturalWidth ? phase5a.fallback : null
  const source = model ?? atlas ?? phase5aFallback
  if (!source) return false
  const column = model ? voyageColumn(f) : -1
  const comp5a = row5a >= 0 ? phase5aComp(row5a) : 1
  const t = run.motion
  const v = run.voyage!
  const boss = f.kind === 'grouper'
  const hooked = f === run.caught
  const cue = hooked && run.phase === 'fight' ? fishingFightCue(run) : null
  const row = f.tool ? 2 : boss ? 1 : f.species === 'Jellyfish' && run.stage === 59 ? 3 : 0
  const ready = hooked || f === run.runaway || openTarget(run, f, t, f.x)
  const swimming = swimTime(run, t, boss)
  const phase = wave(f, swimming)
  const radius = fishingRadius(f, run.elapsed)
  const size = unit * (boss ? 3.65 * radius / 43 : f.tool ? 1.8 : 1.82 * radius / (f.species === 'Jellyfish' ? 33 : 30))
  const flip = f.tool ? 1 : f.direction
  c.save()
  c.scale(flip * size, size)
  if (hasRehookDecoy(run) && boss && v.rehookUntil && !f.readyAt) {
    c.globalAlpha = 0.62
    const offset = (twinDecoyX(run, f) - f.x) * flip / size
    drawModel(c, source as HTMLCanvasElement, column, row, frame, offset, 0, phase5aFallback, row5a, comp5a)
    c.globalAlpha = 1
  } else if (!(boss && v.rehookUntil && f.readyAt) && !f.tool && f !== run.runaway && (run.stage >= 45 && run.stage <= 47 || run.stage === 66 || v.coast.habitat === 'moon' && !boss)) {
    if (v.until <= t && (!hooked || boss)) {
      c.globalAlpha = hooked && run.beats % 2 ? 1 : 0.52
      const offset = hooked ? 30 : (320 - f.x) * 2 * flip / size
      drawModel(c, source as HTMLCanvasElement, column, row, frame, offset, -9, phase5aFallback, row5a, comp5a)
      c.globalAlpha = hooked && run.beats % 2 ? 0.52 : 1
    }
  }
  if (boss && (run.stage === 60 || v.coast.habitat === 'abyss') && !hooked && f !== run.runaway && !lanternOpen(t, run.stage)) {
    const abyssPhase2a = run.stage === 60 || run.stage === 96
    const pulse = t % (abyssPhase2a ? lanternCycleMs : 3600)
    const flash1 = pulse < 140
    const flash2 = abyssPhase2a ? pulse >= 220 && pulse < 380 : pulse >= 260 && pulse < 440
    if (reduced && abyssPhase2a) {
      c.fillStyle = '#0c1c30'
      mark(c, -10, -20, 20, 6)
      c.fillStyle = pulse < 220 ? '#fff7a6' : '#74ffdb'
      mark(c, -8, -19, 6, 4)
      if (pulse >= 220 && pulse < 440) mark(c, 2, -19, 6, 4)
    } else if (flash1 || flash2) {
      c.fillStyle = '#fff7a6'
      if (run.stage === 60) {
        mark(c, 10, -9, 6, 6)
        c.fillStyle = '#74ffdb'
        mark(c, 12, -7, 3, 3)
      } else if (run.stage === 96) {
        mark(c, -2, -13, 6, 6)
        c.strokeStyle = '#93f6e4'
        c.lineWidth = 1.5
        const reach = flash1 ? 9 : 16
        for (let side = -1; side <= 1; side += 2) {
          c.beginPath()
          c.moveTo(0, 5)
          c.quadraticCurveTo(reach * side, 13, reach * side, -4)
          c.stroke()
        }
      } else {
        mark(c, -3, -3, 6, 6)
      }
    }
    c.restore()
    return true
  }
  if (row === 3) {
    c.strokeStyle = '#ffa9b0'
    c.lineWidth = 1
    c.beginPath(); c.arc(0, 0, 13, 0, 2 * Math.PI); c.stroke()
  }
  const ffAirborne = f.species === 'Flying Fish' && !hooked && phase < 1100
  if (ffAirborne) {
    // Ground shadow on the water lane + crisp pale wing arcs while airborne.
    const sy = ((f.lane! - f.y) * run.waterScale + 12) / size
    c.fillStyle = 'rgba(4, 16, 30, 0.34)'
    c.beginPath()
    c.ellipse(0, sy, 12 / size, 3.6 / size, 0, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = '#e8fbffaa'
    c.strokeStyle = '#1d3c5a88'
    c.lineWidth = 0.9 / size
    c.beginPath()
    c.moveTo(2, -2)
    c.quadraticCurveTo(-8, -15, -16, -6)
    c.quadraticCurveTo(-6, -5, 0, -1)
    c.closePath()
    c.fill()
    c.stroke()
  }
  if (f.species === 'Flying Fish' && (v.charges || run.stage === 53 && !run.started || run.stage === 55 && run.combo >= 4) && !hooked) {
    const landing = swimming + (phase < 1500 ? 1500 : 4500) - phase
    const dx = swimX(f, landing) + 42 * current(run.stage, landing) - f.x
    const lx = (dx * flip) / size
    const ly = ((f.lane! - f.y) * run.waterScale + 16) / size
    const pulse = reduced ? 0 : Math.sin(t / 120) * 1.6
    if (ffAirborne) {
      // Dashed warm-gold arc linking the flying fish directly to its landing oval.
      c.save()
      c.strokeStyle = '#fff2a6cc'
      c.lineWidth = 1.6 / size
      c.setLineDash(nonPeakDash)
      c.beginPath()
      c.moveTo(0, 0)
      c.quadraticCurveTo(lx * 0.5, Math.min(0, ly) - 24 / size, lx, ly)
      c.stroke()
      c.setLineDash(noDash)
      c.restore()
    }
    const alphaScale = ffAirborne ? 1 : 0.45
    c.save()
    c.globalAlpha *= alphaScale
    c.fillStyle = '#ffdf7438'
    c.beginPath()
    c.ellipse(lx, ly, (14 + pulse) / size, (6 + pulse * 0.4) / size, 0, 0, Math.PI * 2)
    c.fill()
    c.strokeStyle = '#fff2a6dd'
    c.lineWidth = 1.6 / size
    c.beginPath()
    c.ellipse(lx, ly, (11 + pulse * 0.7) / size, (4.5 + pulse * 0.25) / size, 0, 0, Math.PI * 2)
    c.stroke()
    if (ffAirborne) {
      const ripple = reduced ? 0.4 : (t % 700) / 700
      c.strokeStyle = '#fff2a677'
      c.lineWidth = 1 / size
      c.beginPath()
      c.ellipse(lx, ly, (12 + ripple * 10) / size, (4.8 + ripple * 4) / size, 0, 0, Math.PI * 2)
      c.stroke()
    }
    c.fillStyle = '#fff2a6'
    c.beginPath()
    c.arc(lx, ly, 2.2 / size, 0, Math.PI * 2)
    c.fill()
    c.restore()
  }
  if (run.stage === 114 && isFlagStage(run.stage) && active(v, t) && !hooked && !boss && !f.tool && f.species === 'Scissor Gar') {
    c.fillStyle = '#fff2a6'
    c.strokeStyle = '#14233b'
    c.lineWidth = 1.2
    c.beginPath()
    c.moveTo(27, 0)
    c.lineTo(18, -5.5)
    c.lineTo(18, -2)
    c.lineTo(11, -2)
    c.lineTo(11, 2)
    c.lineTo(18, 2)
    c.lineTo(18, 5.5)
    c.closePath()
    c.fill()
    c.stroke()
  }
  if (f.species === 'Meteor Fish' && (phase < 580 || phase > 2420)) {
    c.fillStyle = '#ffdf79bb'
    mark(c, -26, -2, 19, 2); mark(c, -22, 2, 14, 1)
  }
  if (f.species === 'Clownfish' && Math.abs(f.x - 320) <= 44) {
    c.fillStyle = v.until > t ? '#a5ffeb99' : '#fe846f'
    for (let i = -2; i <= 2; i++) mark(c, i * 5, -5 + i % 2 * 3, 3, 14)
  }
  const isMarkedStage = run.stage === 38 || run.stage === 50 || run.stage === 78
  const bellLuredActive = isBellStage(run.stage) && hasLuredFish(run, t)
  const isLured = bellLuredActive && (f.luredUntil ?? 0) > t
  const moonHolder = run.stage === 75 && missionSide(run, f, t, f.x) === 1
  const waveSide = run.stage === 98 && active(v, t) && !f.tool && !boss ? missionSide(run, f, t, f.x) : 0
  const dimBell = bellLuredActive && !hooked && !f.tool && !boss && !isLured
  const dimSide71 = run.stage === 71 && Boolean(v.side) && !hooked && !f.tool && !boss && missionSide(run, f, t, f.x) === 0
  const dimMoon75 = run.stage === 75 && !hooked && !f.tool && !boss && !moonHolder
  const dimOrder79 = run.stage === 79 && !hooked && !f.tool && !boss && v.marked !== f && v.nextMarked !== f
  const dimWave98 = run.stage === 98 && active(v, t) && !hooked && !f.tool && !boss && waveSide === 0
  const dimUnmarked = (isMarkedStage && Boolean(v.marked) && !hooked && !f.tool && !boss && v.marked !== f) || dimOrder79 || dimWave98
  const dimOther = dimUnmarked || dimBell || dimSide71 || dimMoon75
  if (dimOther) c.globalAlpha = dimBell || dimSide71 || dimMoon75 ? 0.48 : 0.45
  if (run.stage === 86 && f.tool === 'pin' && !isPinPeak(run.stage, t)) c.globalAlpha = 0.68
  const goldHalo = !hooked && !f.tool && !boss && (
    (isMarkedStage && v.marked === f) ||
    (run.stage === 79 && v.marked === f) ||
    isLured ||
    moonHolder ||
    (waveSide > 0) ||
    (isLensStage(run.stage) && active(v, t) && ready)
  )
  if (goldHalo) {
    // Warm gold halo behind the priority target fish (never green #73ffae)
    c.fillStyle = isLensStage(run.stage) ? '#ffdf7430' : '#ffdf7448'
    c.beginPath()
    c.ellipse(0, 0, 22, 16, 0, 0, Math.PI * 2)
    c.fill()
    c.strokeStyle = isLensStage(run.stage) ? '#fff2a699' : '#fff2a6cc'
    c.lineWidth = isLensStage(run.stage) ? 1.2 : 1.6
    c.beginPath()
    c.ellipse(0, 0, 20, 14, 0, 0, Math.PI * 2)
    c.stroke()
    if (isLured) {
      const waveR = reduced ? 0 : (t % 900) / 900 * 6
      c.strokeStyle = '#ffdf7488'
      c.lineWidth = 1.2
      c.beginPath()
      c.ellipse(0, 0, 21 + waveR, 15 + waveR * 0.7, 0, 0, Math.PI * 2)
      c.stroke()
    }
  }
  if (!model && f.species === 'Hermit Crab' && !ready) {
    c.globalAlpha = 1
    c.fillStyle = '#994d42'; mark(c, -7,-4,14,10)
    c.fillStyle = '#ffa875'; mark(c, -4,-7,8,5)
  } else {
    if (run.stage === 28 && cue === 'release') {
      c.strokeStyle = '#fff69a'
      c.lineWidth = 1
      c.beginPath()
      for (let i = 0; i <= 24; i++) {
        const radius = i % 2 ? 14 : 19
        c.lineTo(Math.cos(i * Math.PI / 12) * radius, Math.sin(i * Math.PI / 12) * radius)
      }
      c.stroke()
    }
    if (run.stage === 28 && cue) c.scale(cue === 'pull' ? 1.3 : 0.88, 1)
    if (run.stage === 52 && cue) frame = cue === 'release' ? 1 : 0
    if ((run.stage === 44 || run.stage === 104) && cue === 'release') frame = Math.floor((t - run.beatAt) / 130) % 2
    drawModel(c, source as HTMLCanvasElement, column, row, frame, 0, 0, phase5aFallback, row5a, comp5a)
  }
  if (run.stage === 86 && f.tool === 'pin') c.globalAlpha = 1
  if (dimOther) c.globalAlpha = 1
  // Mark special mission credit only. Ordinary availability uses the blocked badge below.
  if (!hooked && !boss && !f.tool && ready && (
    run.stage === 66 || run.stage === 73 || (run.stage === 75 && moonHolder) || (f.luredUntil ?? 0) > t ||
    (run.stage === 74 || run.stage === 82 || run.stage === 98) && missionSide(run, f, t, f.x))) {
    if (run.stage === 75) {
      // Solid warm-gold crescent moon badge above the moon-holder fish.
      c.fillStyle = '#fff2a6'
      c.strokeStyle = '#14233b'
      c.lineWidth = 1.4
      c.beginPath()
      c.arc(0, -19, 7.2, 0.35, Math.PI * 1.65)
      c.arc(3.4, -20.5, 5.8, Math.PI * 1.48, 0.65, true)
      c.closePath()
      c.fill()
      c.stroke()
    } else if (run.stage === 98) {
      // Clear bold triangle arrow pointing up (rising) or down (falling).
      const dir = waveSide === 1 ? -1 : 1
      c.fillStyle = '#fff2a6'
      c.strokeStyle = '#14233b'
      c.lineWidth = 1.4
      c.beginPath()
      c.moveTo(0, -19 + dir * 6)
      c.lineTo(-6.5, -19 - dir * 5)
      c.lineTo(6.5, -19 - dir * 5)
      c.closePath()
      c.fill()
      c.stroke()
    } else if (isLured) {
      c.fillStyle = '#fff2a6'
      c.strokeStyle = '#14233b'
      c.lineWidth = 1.3
      c.beginPath()
      c.moveTo(0, -23)
      c.lineTo(5, -17)
      c.lineTo(0, -11)
      c.lineTo(-5, -17)
      c.closePath()
      c.fill()
      c.stroke()
    } else {
      c.strokeStyle = run.stage === 66 ? '#9effea' : '#ffdf74'
      c.lineWidth = 1.8
      c.beginPath()
      if (run.stage === 73) {
        c.arc(0, -18, 6, 0.4, Math.PI * 1.6)
        c.arc(3, -21, 5, Math.PI * 1.5, 0.9, true)
      } else {
        c.moveTo(0, -20)
        c.lineTo(4, -16)
        c.lineTo(0, -12)
        c.lineTo(-4, -16)
        c.closePath()
      }
      c.stroke()
    }
  }
  if (f.tool === 'pin' && run.stage === 86) {
    if (isPinPeak(run.stage, t)) {
      const pulse = reduced ? 0 : Math.sin(t / 90) * 2
      c.strokeStyle = '#fff59c'
      c.lineWidth = 2.6
      c.beginPath()
      c.arc(0, 0, 17 + pulse, 0, Math.PI * 2)
      c.stroke()
      c.strokeStyle = '#ffdf5e'
      c.lineWidth = 1.8
      for (let r = 0; r < 4; r++) {
        const a = r * Math.PI / 2 + Math.PI / 4
        c.beginPath()
        c.moveTo(Math.cos(a) * 19, Math.sin(a) * 19)
        c.lineTo(Math.cos(a) * (24 + pulse), Math.sin(a) * (24 + pulse))
        c.stroke()
      }
    } else {
      c.strokeStyle = '#8cb6d9aa'
      c.lineWidth = 1.4
      c.setLineDash(nonPeakDash)
      c.beginPath()
      c.arc(0, 0, 15, 0, Math.PI * 2)
      c.stroke()
      c.setLineDash(noDash)
    }
  }
  if (!hooked && (run.stage === 50 && f.tool || run.stage === 70 && f.tool)) {
    const left = f.x < 320
    const towardLeft = run.stage === 50 && v.gates[left ? 0 : 1] > t ? !left : left
    c.fillStyle = '#fff8ce'
    mark(c, towardLeft ? -21 : 11, -1, 10, 2)
    mark(c, towardLeft ? -21 : 18, -3, 3, 6)
  }
  if (!hooked && run.stage === 75 && t % 4000 >= 3200 && missionSide(run, f, t + 800, f.x)) {
    c.strokeStyle = '#fff5a6'
    c.lineWidth = 1.8
    c.setLineDash(nonPeakDash)
    c.beginPath()
    c.arc(0, -19, 9.5, 0, Math.PI * 2)
    c.stroke()
    c.setLineDash(noDash)
  }
  if (run.stage === 79 && !hooked && (v.marked === f || v.nextMarked === f)) {
    const first = v.marked === f
    c.save()
    c.translate(0, -21)
    c.scale(flip, 1)
    c.fillStyle = first ? '#fff2a6' : '#d9efffcc'
    c.strokeStyle = '#14233b'
    c.lineWidth = 1.5
    c.beginPath()
    c.arc(0, 0, first ? 7.8 : 6.8, 0, Math.PI * 2)
    c.fill()
    c.stroke()
    c.fillStyle = '#14233b'
    c.font = first ? '800 9.5px system-ui' : '800 8.5px system-ui'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(first ? '1' : '2', 0, 0.5)
    c.restore()
  } else if (v.marked === f && !hooked) {
    c.fillStyle = '#fff2a6'
    c.strokeStyle = '#14233b'
    c.lineWidth = 1.4
    c.beginPath()
    c.moveTo(0, -12)
    c.lineTo(-5.5, -20)
    c.lineTo(0, -25)
    c.lineTo(5.5, -20)
    c.closePath()
    c.fill()
    c.stroke()
  }
  if (!ready) {
    // Keep the creature opaque. Reserve translucent copies for mirror puzzles.
    c.fillStyle = '#192448'
    c.beginPath()
    c.arc(10, -8, 3.5, 0, 2 * Math.PI)
    c.fill()
    c.fillStyle = '#ffd58b'
    mark(c, 8, -8.7, 4, 1.4)
  }
  if (cue && run.stage === 48) c.globalAlpha = 1
  if (cue && armored(run)) {
    c.strokeStyle = run.stage === 40 ? '#c7faff' : run.stage === 116 ? '#9de2ff' : run.stage === 120 ? '#e3c8ff' : '#ffe483'
    c.lineWidth = 1.35
    const plates = run.stage === 80 || run.stage === 68 || v.coast.habitat === 'sunset' || run.stage === 116 || run.stage === 120 ? 2 : v.coast.pulls
    const crackRatio = run.stage === 100 || run.stage === 116 || run.stage === 120 ? Math.min(1, run.beatPull / Math.max(1, requiredPull(run))) : 0
    for (let i = run.cleanBeats; i < plates; i++) {
      const a0 = i * 2 * Math.PI / plates
      const a1 = (i + 1) * 2 * Math.PI / plates - 0.16
      c.beginPath()
      c.arc(0, 0, 14, a0, a1)
      c.stroke()
      if ((run.stage === 100 || run.stage === 116 || run.stage === 120) && crackRatio > 0.2) {
        const mid = (a0 + a1) * 0.5
        const cx = Math.cos(mid) * 14
        const cy = Math.sin(mid) * 14
        c.beginPath()
        c.moveTo(cx - 2, cy - 2)
        c.lineTo(cx + 2 * crackRatio, cy + 3 * crackRatio)
        if (crackRatio > 0.65) {
          c.moveTo(cx + 2, cy - 3)
          c.lineTo(cx - 3, cy + 2)
        }
        c.stroke()
      }
    }
  }
  if (cue) {
    c.strokeStyle = cue === 'release' ? '#ff856d' : '#ffec97'
    const upcoming = upcomingPull(run)
    if (run.stage === 80 && run.cleanBeats === 1 && upcoming === 2) {
      c.strokeStyle = '#fff0b3'
      c.beginPath()
      c.moveTo(-5, -14)
      c.lineTo(2, -5)
      c.lineTo(-2, 2)
      c.lineTo(6, 14)
      c.stroke()
    }
    if (run.stage === 100 && upcoming >= 2 && upcoming < 4) {
      c.strokeStyle = '#ffe695'
      c.beginPath()
      c.moveTo(-16, 16)
      c.quadraticCurveTo(-8, 8, 0, 16)
      c.quadraticCurveTo(8, 24, 16, 16)
      c.stroke()
    }
    if ((run.stage === 88 && upcoming >= 3 || (run.stage === 100 || run.stage === 120) && upcoming >= 4 || run.stage === 116 && upcoming >= 3) && upcoming < v.coast.pulls) {
      c.strokeStyle = '#ffec97'
      for (let i = 0; i < 2; i++) {
        c.beginPath()
        c.moveTo(-7 + i * 7, -23)
        c.lineTo(-2 + i * 7, -20)
        c.lineTo(-7 + i * 7, -17)
        c.stroke()
      }
    }
    if (run.stage === 96 && cue === 'release') {
      for (let i = -1; i <= 1; i += 2) {
        c.beginPath()
        c.moveTo(8 * i, 5)
        c.quadraticCurveTo(22 * i, 18, 19 * i, -3)
        c.stroke()
      }
    }
    if (run.stage === 72 && (run.beats + (cue === 'release' ? 1 : 0)) % 2) {
      mark(c, -12, -19, 7, 2)
      mark(c, 5, -19, 7, 2)
    }
    if (run.stage === 84 && upcoming === 2) {
      c.fillStyle = '#baf9ff'
      mark(c, -12, -4, 24 * (cue === 'release' ? 1 : Math.min(1, run.beatPull / requiredPull(run))), 2)
    }
    if (run.stage === 36) { mark(c, 8, 1, 8, 1); mark(c, 9, 3, 6, 1) }
    if (run.stage === 40 || run.stage === 64) mark(c, -8, (cue === 'pull') === (run.stage === 40) ? -9 : -4, 5, 6)
    if (run.stage === 48 || run.stage === 68) mark(c, run.beats % 2 ? 23 : -7, 7, 15, 2)
  }
  if (f.species === 'Lanternfish' || run.stage === 60 || v.coast.habitat === 'abyss' && boss || (run.stage === 68 && run.cleanBeats >= 1 && run.cleanBeats < 4)) {
    const next = run.beatAt - t + (cue && cue !== 'bite' ? fightCycle(run) : 0)
    const double = (next <= 450 && next > 310) || (next <= 190 && next > 50)
    const decoy = run.stage === 60 && next > 720 && next < 860
    const lit = cue ? double || decoy : phase < 140 || (phase >= 260 && phase < 440)
    if (lit) {
      c.globalAlpha = 1
      c.fillStyle = '#fff7a6'; mark(c, 10, -11, 6, 6)
    }
  }
  c.restore()
  return true
}


export function drawBellRootsForeground(c: Context, run: FishingRun, surface: number, depth: number, reduced: boolean) {
  const stage = run.stage
  if (!isBellStage(stage)) return
  const edge = stage === 70 ? 154 : 163
  const sway = reduced ? 0 : Math.sin(run.motion / 900) * 2
  c.save()
  c.translate(0, surface)
  for (let side = 0; side < 2; side++) {
    c.save()
    if (side) { c.translate(640, 0); c.scale(-1, 1) }
    // Light translucent foreground stalks draped over hiding fish inside the root zone.
    for (let i = 0; i < 4; i++) {
      const bx = 22 + i * 38
      if (bx > edge - 8) continue
      const topX = bx + (i % 2 ? sway : -sway)
      c.strokeStyle = stage === 70 ? 'rgba(98, 152, 66, 0.56)' : 'rgba(96, 68, 42, 0.58)'
      c.lineWidth = stage === 70 ? 6 : 5
      c.beginPath()
      c.moveTo(bx, depth)
      c.quadraticCurveTo(bx + (i % 2 ? 12 : -10), depth * 0.45, topX + 4, 8 + i * 10)
      c.stroke()
      c.strokeStyle = stage === 70 ? 'rgba(196, 232, 134, 0.42)' : 'rgba(156, 120, 82, 0.36)'
      c.lineWidth = 2
      c.beginPath()
      c.moveTo(bx + 1, depth)
      c.quadraticCurveTo(bx + (i % 2 ? 13 : -9), depth * 0.45, topX + 5, 8 + i * 10)
      c.stroke()
    }
    c.restore()
  }
  c.restore()
}

export function drawFloat(c: Context, run: FishingRun, x: number, y: number, unit: number, surface = 0) {
  const v = run.voyage!
  if (v.tool !== 'float' || !active(v, run.motion)) return
  c.save()
  const aboveWater = surface > 0 && y < surface
  const outerR = (aboveWater ? 36 : 128) * unit
  if (!aboveWater && surface > 0) {
    c.beginPath()
    c.rect(0, surface, c.canvas.width || 640, Math.max(0, (c.canvas.height || 1200) - surface))
    c.clip()
  }
  const grad = typeof c.createRadialGradient === 'function' ? c.createRadialGradient(x, y, 0, x, y, outerR) : null
  if (grad) {
    if (aboveWater) {
      grad.addColorStop(0, 'rgba(255, 248, 196, 0.45)')
      grad.addColorStop(0.5, 'rgba(255, 228, 128, 0.14)')
      grad.addColorStop(1, 'rgba(255, 228, 128, 0)')
    } else {
      grad.addColorStop(0, 'rgba(255, 250, 206, 0.44)')
      grad.addColorStop(0.42, 'rgba(255, 232, 140, 0.22)')
      grad.addColorStop(0.78, 'rgba(255, 220, 118, 0.07)')
      grad.addColorStop(1, 'rgba(255, 220, 118, 0)')
    }
    c.fillStyle = grad
  } else {
    c.fillStyle = '#fff6b836'
  }
  c.beginPath()
  c.arc(x, y, outerR, 0, Math.PI * 2)
  c.fill()
  c.restore()
}
