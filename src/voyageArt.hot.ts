import { swimTime } from './fishingPowers.hot'
import { armored, requiredPull, upcomingPull } from './voyageBoss.hot'
import type { Lagoon } from './lagoon'
import { voyageColumn } from './lagoon.hot'
import type { Phase5aArt, Phase5aRegionKey } from './phase5aArt'
import { fishingRadius, fightCycle, fishingFightCue, hasRehookDecoy, twinDecoyX, type Fish, type FishingRun } from './fishing.hot'
import { missionSide, lanternCycleMs, lanternOpen, active, current, isPinPeak, isPinStage, openTarget, swimX, wave } from './voyage.hot'

type Context = CanvasRenderingContext2D
const nonPeakDash = [4, 4]
const noDash: number[] = []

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
  if (!isPinStage(stage) && (stage >= 29 && stage <= 32 || stage >= 53 && stage <= 56 || stage >= 61 && stage <= 64 || stage === 67 || habitat === 'storm' || habitat === 'sunset' || habitat === 'clockwork')) {
    c.fillStyle = '#bcfaff88'
    for (let i = 0; i < 12; i++) {
      const x = (i * 131 + (reduced ? 0 : 46 * flow)) % 640
      const y = depth * (i + 1) / 13
      c.fillRect(x, y, flow * 45, 3)
      c.fillRect(x + flow * 37, y - 4, 4, 11)
    }
  }
  if (stage === 94 && active(v, t)) {
    c.fillStyle = '#a4fbff44'
    c.fillRect(0, depth * 0.49, 640, 3)
  }
  if (stage === 69 || stage === 71 || stage === 39 || stage === 89) {
    const edge = stage === 39 ? 115 : 166
    c.fillStyle = '#baffdc55'
    for (let y = 0; y < depth; y += 26) {
      c.fillRect(320 - edge, y, 3, 12)
      c.fillRect(320 + edge, y, 3, 12)
    }
  }
  if (stage >= 61 && stage <= 64 || stage >= 25 && stage <= 28) {
    for (let i = 0; i < 40; i++) {
      const offset = Math.sin(i / 5 + (reduced ? 0 : t / 2600))
      c.fillStyle = stage >= 61 ? (i % 2 ? '#8affe328' : '#9fbaff22') : '#e9aaff1f'
      c.fillRect(i * 16, 0, 16, depth * (0.14 + offset * 0.09))
    }
  }
  if (stage >= 65 && stage <= 68 || habitat === 'sunset' || habitat === 'moon') {
    c.fillStyle = '#fffad4bb'
    for (let i = 0; i < 16; i++) {
      const x = (i * 133 + (reduced ? 0 : t * 0.025)) % 640
      const y = (i * 173 + (reduced ? 0 : t * 0.035)) % depth
      c.fillRect(x - 4, y, 10, 2)
      c.fillRect(x, y - 4, 2, 10)
    }
  }
  if (stage >= 33 && stage <= 36 || habitat === 'storm') {
    c.fillStyle = '#d5f4ff66'
    for (let i = 0; i < 48; i++) c.fillRect(i * 173 % 640, (i * 71 + (reduced ? 0 : t * 0.45)) % depth, 2, 14)
    if (stage === 85 ? flow * current(stage, t + 500) < 0
      : stage === 88 && fighting ? next >= 3 && next < v.coast.pulls && (rest || t - run.beatAt < 270)
      : stage === 36 && run.phase === 'fight' ? run.cleanBeats >= 2 && t - run.beatAt < 240 : t % 3000 < 240) {
      c.fillStyle = '#fff8c4'
      c.fillRect(48, 12, 6, 20); c.fillRect(42, 32, 12, 5); c.fillRect(42, 37, 6, 16)
    }
  }
  for (let side = 0; side < 2; side++) {
    c.save()
    if (side) { c.translate(640, 0); c.scale(-1, 1) }
    if (habitat === 'bamboo' || habitat === 'reef' || (habitat === 'wreck' && v.tool !== 'key')) {
      if (stage === 92 && v.side === side + 1) c.scale(0.42, 1)
      if (stage === 72 && fighting && (run.beats + (rest ? 1 : 0)) % 2) {
        c.translate(45, 0)
        c.transform(1, 0, -45 / depth, 1, 0, 0)
      }
      for (let i = 0; i < 5; i++) {
        const x = 8 + 29 * i
        const height = depth * (0.88 - i * 0.14)
        c.fillStyle = habitat === 'bamboo' ? '#7baa52aa' : habitat === 'reef' ? '#ff736dae' : '#723e3bbe'
        c.fillRect(x, depth - height, 14, height)
        c.fillStyle = habitat === 'reef' ? '#ffb599ad' : '#ffe39373'
        for (let k = 0; k < 4; k++) {
          const y = depth - height + height * k / 4
          c.fillRect(x - 3, y, 20, 4)
          if (habitat === 'reef') c.fillRect(x + 12, y - 13, 6, 16)
          if (habitat === 'wreck') c.fillRect(x, y + 9, 29, 7)
        }
      }
    } else if (stage >= 37 && stage <= 40 || stage === 63 || habitat === 'crystal' && stage % 4 !== 0) {
      const width = stage === 82 ? 224 : habitat === 'crystal' ? 172 : stage === 38 || stage === 39 || stage === 63 ? 205 : 66
      if (v.gates[side] <= t) {
        c.fillStyle = '#c3f2ff66'
        c.fillRect(0, 0, width, depth)
        for (let i = 0; i < 6; i++) {
          c.fillStyle = '#c6faffb0'
          c.fillRect(width - 30, depth * i / 6, 30, depth / 9)
          c.fillStyle = '#ffffffb0'
          c.fillRect(width - 30, depth * i / 6, 30, 5)
        }
      }
    } else if (v.tool === 'key') {
      if (actors?.loaded) {
        c.drawImage(actors.canvas, 128, 256, 128, 128, 58, depth - 108, 112, 112)
        if (v.gates[side] > t) {
          c.fillStyle = '#a1ffb4'
          c.fillRect(89, depth - 85, 52, 5)
        }
        c.restore()
        continue
      }
      c.fillStyle = '#692f38'
      c.fillRect(82, depth - 68, 67, 46)
      c.fillStyle = '#ffd059'
      c.fillRect(82, depth - 51, 67, 6)
      if (v.gates[side] > t) c.fillRect(82, depth - 85, 67, 12)
      else c.fillRect(108, depth - 56, 15, 18)
    } else if (stage === 41 || stage === 42 || stage === 43 || habitat === 'abyss') {
      c.strokeStyle = '#fff3c599'
      for (let i = 0; i < 18; i++) {
        c.beginPath()
        c.arc(24 + 17 * i, depth - (i * 73 + (reduced ? 0 : t * 0.09)) % depth, 4 + i % 6, 0, 2 * Math.PI)
        c.stroke()
      }
    } else if (stage <= 24 || stage >= 29 && stage <= 32) {
      const roots = stage <= 20
      c.fillStyle = roots ? '#50313dab' : stage <= 24 ? '#fa8373a8' : '#3abc89ad'
      if (roots) { c.translate(0, depth); c.scale(1, -1) }
      for (let i = 0; i < 6; i++) {
        const x = i * (roots ? 27 : 14)
        const h = depth * (0.25 + (i * 7 % 5) * 0.14)
        if (roots) {
          c.fillStyle = i % 2 ? '#50313d95' : '#74464988'
          for (let k = 0; k < 8; k++) {
            const branch = x + 12 * Math.sin(i + k * 0.5)
            c.fillRect(branch, depth - k * h / 8 - h / 8, 16 - k, h / 8 + 2)
            if (k === 5) c.fillRect(branch - 14, depth - k * h / 8, 22, 7)
          }
          continue
        }
        c.fillRect(x, depth - h, 12, h)
        c.fillRect(x, depth - h + 55, 29, 10)
        c.fillRect(x + 20, depth - h + 38, 9, 26)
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
    c.imageSmoothingEnabled = false
    c.drawImage(phase5aFallback, frame * 32, row5a * 24, 32, 24, offset - w * 0.5, y - h * 0.5, w, h)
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
      c.fillRect(-10, -20, 20, 6)
      c.fillStyle = pulse < 220 ? '#fff7a6' : '#74ffdb'
      c.fillRect(-8, -19, 6, 4)
      if (pulse >= 220 && pulse < 440) c.fillRect(2, -19, 6, 4)
    } else if (flash1 || flash2) {
      c.fillStyle = '#fff7a6'
      if (run.stage === 60) {
        c.fillRect(10, -9, 6, 6)
        c.fillStyle = '#74ffdb'
        c.fillRect(12, -7, 3, 3)
      } else if (run.stage === 96) {
        c.fillRect(-2, -13, 6, 6)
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
        c.fillRect(-3, -3, 6, 6)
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
  if (f.species === 'Flying Fish' && (v.charges || run.stage === 53 && !run.started || run.stage === 55 && run.combo >= 4) && !hooked) {
    const landing = swimming + (phase < 1500 ? 1500 : 4500) - phase
    const dx = swimX(f, landing) + 42 * current(run.stage, landing) - f.x
    c.fillStyle = '#ffdc85'
    c.fillRect((dx * flip - 16) / size, ((f.lane! - f.y) * run.waterScale + 16) / size, 32 / size, 2)
  }
  if (f.species === 'Meteor Fish' && (phase < 580 || phase > 2420)) {
    c.fillStyle = '#ffdf79bb'
    c.fillRect(-26, -2, 19, 2); c.fillRect(-22, 2, 14, 1)
  }
  if (f.species === 'Clownfish' && Math.abs(f.x - 320) <= 44) {
    c.fillStyle = v.until > t ? '#a5ffeb99' : '#fe846f'
    for (let i = -2; i <= 2; i++) c.fillRect(i * 5, -5 + i % 2 * 3, 3, 14)
  }
  if (run.stage === 74 && v.firstCatch === f && !hooked) c.globalAlpha = 0.42
  if (run.stage === 86 && f.tool === 'pin' && !isPinPeak(run.stage, t)) c.globalAlpha = 0.68
  if (!model && f.species === 'Hermit Crab' && !ready) {
    c.globalAlpha = 1
    c.fillStyle = '#994d42'; c.fillRect(-7,-4,14,10)
    c.fillStyle = '#ffa875'; c.fillRect(-4,-7,8,5)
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
  if (run.stage === 74 && v.firstCatch === f && !hooked) {
    c.globalAlpha = 1
    c.fillStyle = '#153a4d'
    c.strokeStyle = '#9ee8d8'
    c.lineWidth = 1.5
    c.beginPath()
    c.arc(0, -17, 7, 0, Math.PI * 2)
    c.fill()
    c.stroke()
    c.strokeStyle = '#a4ffcf'
    c.lineWidth = 2
    c.beginPath()
    c.moveTo(-3.5, -17)
    c.lineTo(-1, -14.5)
    c.lineTo(4, -19.5)
    c.stroke()
  }
  if (run.stage === 86 && f.tool === 'pin') c.globalAlpha = 1
  // Mark special mission credit only. Ordinary availability uses the blocked badge below.
  if (!hooked && !boss && !f.tool && ready && (
    run.stage === 66 || run.stage === 73 || run.stage === 75 || (f.luredUntil ?? 0) > t ||
    (run.stage === 74 || run.stage === 82 || run.stage === 98) && missionSide(run, f, t, f.x))) {
    c.strokeStyle = run.stage === 66 ? '#9effea' : '#ffdf74'
    c.lineWidth = 1.8
    c.beginPath()
    if (run.stage === 75 || run.stage === 73) {
      c.arc(0, -18, 6, 0.4, Math.PI * 1.6)
      c.arc(3, -21, 5, Math.PI * 1.5, 0.9, true)
    } else if (run.stage === 98) {
      const dir = phase < 750 ? -1 : 1
      c.moveTo(-5, -17)
      c.lineTo(0, -17 + dir * 5)
      c.lineTo(5, -17)
    } else {
      c.moveTo(0, -20)
      c.lineTo(4, -16)
      c.lineTo(0, -12)
      c.lineTo(-4, -16)
      c.closePath()
    }
    c.stroke()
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
    c.fillRect(towardLeft ? -21 : 11, -1, 10, 2)
    c.fillRect(towardLeft ? -21 : 18, -3, 3, 6)
  }
  if (!hooked && run.stage === 75 && t % 4000 >= 3200 && missionSide(run, f, t + 800, f.x)) {
    c.strokeStyle = '#fff5cf'
    c.lineWidth = 1.4
    c.beginPath()
    c.arc(0, -18, 5, 0, Math.PI * 2)
    c.stroke()
  }
  if (run.stage === 79 && !hooked && (v.marked === f || v.nextMarked === f)) {
    const second = f === v.nextMarked || v.progress % 2 === 1
    c.fillStyle = f === v.nextMarked ? '#d9efff' : '#ffe373'
    c.fillRect(second ? -4 : -1, -29, 2, 7)
    if (second) c.fillRect(2, -29, 2, 7)
  }
  if (v.marked === f && !hooked) {
    c.strokeStyle = ready ? '#ffe373' : '#fff5c2'
    c.fillStyle = c.strokeStyle
    c.fillRect(-4, -21, 8, 3)
    c.fillRect(-2, -18, 4, 3)
  }
  if (!ready) {
    // Keep the creature opaque. Reserve translucent copies for mirror puzzles.
    c.fillStyle = '#192448'
    c.beginPath()
    c.arc(10, -8, 3.5, 0, 2 * Math.PI)
    c.fill()
    c.fillStyle = '#ffd58b'
    c.fillRect(8, -8.7, 4, 1.4)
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
      c.fillRect(-12, -19, 7, 2)
      c.fillRect(5, -19, 7, 2)
    }
    if (run.stage === 84 && upcoming === 2) {
      c.fillStyle = '#baf9ff'
      c.fillRect(-12, -4, 24 * (cue === 'release' ? 1 : Math.min(1, run.beatPull / requiredPull(run))), 2)
    }
    if (run.stage === 36) { c.fillRect(8, 1, 8, 1); c.fillRect(9, 3, 6, 1) }
    if (run.stage === 40 || run.stage === 64) c.fillRect(-8, (cue === 'pull') === (run.stage === 40) ? -9 : -4, 5, 6)
    if (run.stage === 48 || run.stage === 68) c.fillRect(run.beats % 2 ? 23 : -7, 7, 15, 2)
  }
  if (f.species === 'Lanternfish' || run.stage === 60 || v.coast.habitat === 'abyss' && boss || (run.stage === 68 && run.cleanBeats >= 1 && run.cleanBeats < 4)) {
    const next = run.beatAt - t + (cue && cue !== 'bite' ? fightCycle(run) : 0)
    const double = (next <= 450 && next > 310) || (next <= 190 && next > 50)
    const decoy = run.stage === 60 && next > 720 && next < 860
    const lit = cue ? double || decoy : phase < 140 || (phase >= 260 && phase < 440)
    if (lit) {
      c.globalAlpha = 1
      c.fillStyle = '#fff7a6'; c.fillRect(10, -11, 6, 6)
    }
  }
  c.restore()
  return true
}

export function drawFloat(c: Context, run: FishingRun, x: number, y: number, unit: number) {
  const v = run.voyage!
  if (v.tool !== 'float' || !active(v, run.motion)) return
  c.fillStyle = '#fffbac44'
  c.beginPath()
  c.arc(x, y, 65 * unit, 0, Math.PI * 2)
  c.fill()
}
