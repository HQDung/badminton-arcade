import { swimTime } from '../../gameplay/fishingPowers.hot'
import type { Fish, FishingRun } from '../../gameplay/fishing.hot'
import { tools, type Coast, type Tool } from './voyage'

export const pinDuration = 6500
export const pinWarnMs = 1000
export const pearlWarnMs = 2000
export const unlockGuideMs = 850
export const toolWarnMs = 1800
export const toolBarWarnMs = 1500
export const bellPulseMs = 550
export const floatDepthY = 320
export const pinPeakThreshold = 0.7
export const pinFishLayerY = 233

export function isPinStage(stage: number) {
  return stage === 30 || stage === 62 || stage === 86 || stage === 106
}

export function isPearlStage(stage: number) {
  return stage === 46 || stage === 66 || stage === 74 || stage === 110
}

export function isFloatStage(stage: number) {
  return stage === 26 || stage === 58 || stage === 94 || stage === 102
}

export function isKeyOrbStage(stage: number) {
  return stage === 38 || stage === 50 || stage === 78 || stage === 82
}

export function isBellStage(stage: number) {
  return stage === 18 || stage === 70
}

export function isLensStage(stage: number) {
  return stage === 22 || stage === 90 || stage === 118
}

export function isKnotStage(stage: number) {
  return stage === 34
}

export function isSinkerStage(stage: number) {
  return stage === 42 || stage === 98
}

export function isFlagStage(stage: number) {
  return stage === 54 || stage === 114
}

export function hasLuredFish(run: FishingRun, time = run.motion) {
  for (let i = 0; i < run.fish.length; i++) {
    const f = run.fish[i]
    if (f.species && (f.luredUntil ?? 0) > time) return true
  }
  return false
}

export type Voyage = {
  coast: Coast
  tool?: Tool
  marked?: Fish
  nextMarked?: Fish
  firstCatch?: Fish
  pinStart?: number
  side: number // Last bank or gate on 71/82, first quota count on 87/98.
  lastFlash: number
  pending: number // Frozen at contact, consumed on landing.
  progress: number
  landings: number
  contact: number
  until: number
  charges: number
  powered: boolean
  gates: number[]
  saved: boolean
  pins: number
  pinX?: number
  pinY?: number
  pinStartMs?: number
  pinTotalMs?: number
  pinRejectAt?: number
  pinRejectX?: number
  pinRejectY?: number
  pinDeflectAt?: number
  pinDeflectX?: number
  pinDeflectY?: number
  pinDeflectDir?: number
  pinDeflected?: boolean
  pearlStartMs?: number
  pearlTotalMs?: number
  pearlX?: number
  pearlY?: number
  unlockAt?: number
  unlockGate?: number
  unlockX?: number
  unlockY?: number
  bellPulseAt?: number
  bellPulseX?: number
  bellPulseY?: number
  warnToolAt?: number
  errors: number
  rehookUntil: number
  landingAt?: number
  rehookPickReal?: boolean
  decoyHitAt?: number
  decoyX?: number
  diveX?: number
  diveY?: number
  resumePull?: boolean
  holdMs: number
  restMs: number
  heat: number
  shortPull: boolean
  mistake?: 'late' | 'short' | 'claw' | 'rehook'
}

export function active(v: Voyage, time: number) {
  return v.until > time || v.charges > 0 || v.powered
}

export function isPinActive(run: FishingRun, time = run.motion) {
  return run.voyage?.tool === 'pin' && run.voyage.until > time
}

export function isPinPeak(stage: number, time: number) {
  return Math.abs(current(stage, time)) >= pinPeakThreshold
}

export function isPearlLit(run: FishingRun, time = run.motion) {
  return run.voyage?.tool === 'pearl' && run.voyage.until > time
}

export function isFloatLit(run: FishingRun, time = run.motion) {
  return run.voyage?.tool === 'float' && active(run.voyage, time)
}

export function bellStageX(stage: number, f: Fish, baseX: number, now: number, duration: number) {
  const bank = Math.sin(f.offset) < 0 ? -1 : 1
  const minOff = stage === 70 ? 176 : 168
  const maxOff = 264
  const norm = Math.max(-1, Math.min(1, (baseX - 320) / Math.max(1, f.span)))
  const rootX = 320 + bank * (minOff + (0.5 + 0.5 * norm) * (maxOff - minOff))
  const openX = 320 + Math.max(-112, Math.min(112, (baseX - 320) * 0.42))
  const until = f.luredUntil
  if (until !== undefined && until > now) {
    const p = Math.max(0, Math.min(1, (now - (until - duration)) / 420))
    const s = p * p * (3 - 2 * p)
    return rootX + (openX - rootX) * s
  }
  if (until !== undefined && now >= until && now < until + 520) {
    const p = (now - until) / 520
    const s = p * p * (3 - 2 * p)
    return openX + (rootX - openX) * s
  }
  return rootX
}

export function current(stage: number, t: number) {
  if (stage === 87) return Math.sin(t / 2400)
  if (stage === 67) return Math.sin(t / 1700) * (1 + Math.floor(t / 4500) % 3) / 3
  if (stage >= 53 && stage <= 55) return Math.sin(t / (stage === 55 ? 1650 : 1150))
  if (stage >= 61 && stage <= 63) return -0.65 + 0.35 * Math.sin(t / 800)
  return Math.sin(t / 1600)
}

export function wave(f: Fish, t: number) {
  return (t + f.offset * 373) % 3000
}

export function swimX(f: Fish, t: number) {
  const u = wave(f, t)
  let phase = f.offset + t * f.speed * 0.55
  switch (f.species) {
    case 'Mudskipper': phase += (Math.min(300, u) * 10 - u) * f.speed * 0.55; break
    case 'Catfish': phase += Math.sin(t * Math.PI / 1500) * 0.24; break
    case 'Prism Dart':
    case 'Cod': return 320 + f.span * Math.asin(Math.sin(phase)) * 2 / Math.PI
    case 'Sun Skipper':
    case 'Meteor Fish': phase += Math.sin(u * Math.PI / 1500) * 0.25; break
    case 'Brass Boxfish': return 320 + f.span * Math.asin(Math.sin(phase)) * 2 / Math.PI
    case 'Scissor Gar': phase += Math.sin(u * Math.PI / 1500) * 0.2; break
    case 'Salmon': phase += 0.2 * Math.sin(t / 390); break
  }
  return 320 + f.span * Math.sin(phase)
}

// During a rehook the reef shelters the original bank. The other bank
// stays reachable throughout the sweep, even when the fish turns.
export function bossSwimX(run: FishingRun, f: Fish, t: number) {
  const x = swimX(f, t)
  if ((run.stage === 48 || run.stage === 68 || run.stage === 112 || run.stage === 120) && run.voyage?.rehookUntil) {
    const side = run.voyage.side || (f.x < 320 ? -1 : 1)
    return 320 + side * (88 + Math.abs(x - 320) * 0.62)
  }
  if (run.stage !== 92 || !run.voyage!.side) return x
  return 320 + (run.voyage!.side === 1 ? -1 : 1) * (24 + Math.abs(x - 320) * 0.72)
}

export function swimY(f: Fish, t: number) {
  const base = f.lane ?? f.y
  const u = wave(f, t)
  switch (f.species) {
    case 'Moondrop': return base + 14 * Math.sin(t / 690 + f.offset)
    case 'Reed Barb': return base + 8 * Math.sin(t / 300)
    case 'Rust Snapper': return base + 24 * Math.max(0, Math.sin(u * Math.PI / 950))
    case 'Fan Butterfly': return base + 16 * Math.sin(t / 630)
    case 'Glow Squid': return base - 17 * Math.sin(u * Math.PI / 1500)
    case 'Sun Skipper': return base - 27 * Math.max(0, Math.sin(u * Math.PI / 1500))
    case 'Cinder Goby': return base - 14 * Math.max(0, Math.sin(u * Math.PI / 1500))
    case 'Brass Boxfish': return base + 10 * Math.sin(t / 700)
    case 'Veil Bannerfish': return base + 16 * Math.sin(t / 580 + f.offset)
    case 'Halo Grunt': return base + 12 * Math.sin(t / 720 + f.offset)
    case 'Mudskipper': return base - 15 * Math.max(0, Math.sin(Math.min(1, u / 300) * Math.PI))
    case 'Clownfish': return base + 23 * Math.tanh(5 * Math.sin(f.offset + t * f.speed * 0.55))
    case 'Jellyfish': return base + 12 * Math.sin(u * Math.PI / 1500)
    case 'Seahorse': return base + 16 * Math.sin(t / 520 + f.offset)
    case 'Red Shrimp': return base - 30 * Math.max(0, Math.sin(u * Math.PI / 1500))
    case 'Flying Fish': return base - 35 * Math.max(0, Math.sin(u * Math.PI / 1500))
    default: return base
  }
}

export const lanternCycleMs = 3200
export function lanternOpen(t: number, stage = 0) {
  if (stage === 60 || stage === 96) {
    const phase = t % lanternCycleMs
    return phase >= 440 && phase < 2360
  }
  return t % 3600 >= 440 && t % 3600 < 2130
}

// 0 means no mission credit. 1 and 2 also identify the two sides of a split goal.
export function missionSide(run: FishingRun, f: Fish, t: number, x: number) {
  const v = run.voyage!
  const side = x < 320 ? 1 : 2
  switch (run.stage) {
    case 35: return t % 3000 < 1500 && Math.floor(t / 3000) !== v.lastFlash ? 1 : 0
    case 71: return side !== v.side ? side : 0
    case 74: return v.until > t && v.firstCatch !== f ? 1 : 0
    case 75: return run.fish[Math.floor(t / 4000) % 4] === f ? 1 : 0
    case 38:
    case 50:
    case 78:
    case 79: return v.marked === f ? 1 : 0
    case 82: return Math.abs(x - 320) >= 96 && v.gates[side - 1] > t && v.side !== side ? side : 0
    case 86: return v.until > t ? 1 : 0
    case 87: {
      const flow = current(run.stage, t)
      if (flow < -0.12 && v.side < 2) return 1
      return flow > 0.12 && v.progress - v.side < 2 ? 2 : 0
    }
    case 98: {
      if (!active(v, t)) return 0
      const u = wave(f, swimTime(run, t, false))
      if (u < 750 && v.side < 2) return 1
      return u >= 750 && u < 1500 && v.progress - v.side < 2 ? 2 : 0
    }
    default: return 1
  }
}

export function openTarget(run: FishingRun, f: Fish, t: number, x: number) {
  if (!f.species) return true
  if (f.kind === 'grouper') {
    if (run.stage === 60 || run.voyage?.coast.habitat === 'abyss') return lanternOpen(t, run.stage)
    if (run.stage === 56 && run.voyage!.rehookUntil) return t >= (run.voyage!.landingAt ?? run.voyage!.rehookUntil - 5500)
    return true
  }
  const v = run.voyage!
  if ((!v.tool || active(v, t) || v.marked) &&
    !missionSide(run, f, t, x)) return false
  const u = wave(f, swimTime(run, t, false))
  switch (f.species) {
    case 'Reed Barb': return Math.abs(x - 320) < 166 || (f.luredUntil ?? 0) > t
    case 'Rust Snapper': return u > 750
    case 'Fan Butterfly': return Math.abs(x - 320) < 166 || v.until > t
    case 'Glow Squid': return u > 650 || active(v, t)
    case 'Prism Dart': return Math.abs(x - 320) < 148 || v.gates[x < 320 ? 0 : 1] > t
    case 'Mudskipper': return u >= 300 && (Math.abs(x - 320) < 157 || (f.luredUntil ?? 0) > t)
    case 'Seahorse': return Math.abs(x - 320) < 224 || active(v, t)
    case 'Clownfish': return Math.abs(x - 320) > 44 || v.until > t
    case 'Jellyfish': return run.stage === 59 || u > 670 || active(v, t)
    case 'Red Shrimp': return run.stage !== 43 || u >= 240 && u <= 1260
    case 'Cod':
    case 'Salmon': {
      if (run.stage !== 38 && run.stage !== 39 && run.stage !== 63) return true
      const gate = x < 320 ? 0 : 1
      return Math.abs(x - 320) < 115 || v.gates[gate] > t
    }
    case 'Hermit Crab': return u > 600
    case 'Flying Fish': return u >= 1100 && u < 2950
    case 'Lanternfish': return u > 480 || active(v, t)
    default: return true
  }
}

export function toolDuration(run: FishingRun, tool: Tool) {
  const base = run.stage === 66 ? 7000 : run.stage === 74 ? 9500 : run.stage === 82 ? 12000 : run.stage === 30 ? pinDuration : tools[tool][2]
  if (base <= 10) return base
  return run.stage && run.gear?.rodId === 4 ? Math.round(base * 1.25) : base
}

export function useTool(run: FishingRun, item: Fish) {
  const v = run.voyage!
  const tool = v.tool!
  const duration = toolDuration(run, tool)
  const t = run.motion
  const previousExpiry = v.until
  if (duration > 10) v.until = t + duration
  else v.charges = tool === 'knot' && run.gear?.rodId === 5 && v.saved ? 0 : duration
  if (run.stage === 74) {
    if (t >= previousExpiry) v.firstCatch = undefined
    else v.until = previousExpiry
  }
  const pinActivated = run.stage !== 86 || Math.abs(current(run.stage, t)) >= pinPeakThreshold
  if (run.stage === 86 && !pinActivated) {
    v.until = previousExpiry
    v.pinRejectAt = t
    v.pinRejectX = item.x
    v.pinRejectY = item.y
  }
  if (tool === 'knot') v.progress = run.combo
  if (tool === 'orb' || tool === 'key') {
    let gate = item.x < 320 ? 0 : 1
    if (run.stage === 82) {
      if (v.side) gate = 2 - v.side
      v.gates[0] = v.gates[1] = 0
    } else if (v.gates[gate] > t) gate = 1 - gate
    if (v.gates[gate] <= t) {
      v.gates[gate] = tool === 'key' || run.stage === 38 ? Infinity : t + duration
      v.unlockAt = t
      v.unlockGate = gate
      v.unlockX = tool === 'key' ? (gate ? 526 : 114) : (gate ? 520 : 120)
      v.unlockY = tool === 'key' ? 360 : 280
      v.warnToolAt = undefined
      if (run.stage === 38 || run.stage === 50 || run.stage === 78) {
        // Reserve this gate/chest until its marked fish is landed, even after a miss.
        let best = Infinity
        for (const fish of run.fish) {
          if (!fish.species) continue
          const distance = Math.abs(fish.x - (gate ? 520 : 120)) + Math.max(0, fish.readyAt - t)
          if (distance < best) {
            v.marked = fish
            best = distance
          }
        }
      } else if (run.stage !== 82) v.progress++
    }
  } else if (tool === 'bell') {
    v.bellPulseAt = t
    v.bellPulseX = item.x
    v.bellPulseY = item.y
    v.warnToolAt = undefined
    for (let n = 0; n < 2; n++) {
      let nearest: Fish | undefined
      for (const f of run.fish) {
        if (!f.species || f.readyAt > t || (f.luredUntil ?? 0) > t) continue
        if (!nearest || Math.abs(f.x - item.x) < Math.abs(nearest.x - item.x)) nearest = f
      }
      if (nearest) nearest.luredUntil = v.until
    }
  }
  if (run.stage === 62) v.pinStart = v.progress
  if (run.stage === 30) v.pins--
  if (isPinStage(run.stage) && pinActivated) {
    v.pinX = Math.max(48, Math.min(592, item.x))
    v.pinY = item.y
    v.pinStartMs = t
    v.pinTotalMs = duration
    v.pinRejectAt = undefined
  }
  if (isFloatStage(run.stage) || isLensStage(run.stage) || isKnotStage(run.stage) || isSinkerStage(run.stage) || isFlagStage(run.stage)) {
    v.warnToolAt = undefined
  }
  if (isPearlStage(run.stage) && (run.stage !== 74 || t >= previousExpiry)) {
    v.pearlStartMs = t
    v.pearlTotalMs = duration
    v.pearlX = Math.max(48, Math.min(592, item.x))
    v.pearlY = item.y
  }
  item.readyAt = v.pins === 0 || v.marked ? Infinity : t + (run.stage === 30 ? duration : 2600)
  if (run.stage === 74 || run.stage === 86) item.readyAt = Math.max(item.readyAt, v.until)
  run.feedback = 'tool'
  run.feedbackAt = t
  run.awarded = 0
  run.phase = 'aim'
}

export function markSurfacing(run: FishingRun, previous?: Fish) {
  const v = run.voyage!
  if (v.nextMarked) {
    v.marked = v.nextMarked
    v.nextMarked = undefined
    return
  }
  let soonest = Infinity
  let second = Infinity
  for (const fish of run.fish) {
    if (!fish.species || fish === previous || fish.readyAt > run.motion) continue
    const wait = (3750 - wave(fish, swimTime(run, run.motion, false))) % 3000
    if (wait < soonest) {
      v.nextMarked = v.marked
      second = soonest
      v.marked = fish
      soonest = wait
    } else if (wait < second) {
      v.nextMarked = fish
      second = wait
    }
  }
}

export function recordCatch(run: FishingRun, f: Fish) {
  const v = run.voyage!
  v.landings++
  switch (run.stage) {
    case 35:
      if (v.pending) {
        v.lastFlash = Math.floor(v.contact / 3000)
        v.progress++
      }
      return
    case 71:
    case 82:
      if (v.pending) {
        v.side = v.pending
        v.progress++
        if (run.stage === 82) {
          v.gates[v.side - 1] = 0
          v.until = 0
        }
      }
      return
    case 74:
      if (!v.pending) return
      if (!v.firstCatch) {
        v.firstCatch = f
        f.readyAt = Math.max(f.readyAt, v.until)
      } else {
        const first = v.firstCatch
        first.readyAt = Math.min(first.readyAt, run.motion + 1200)
        v.progress++
        v.firstCatch = undefined
        v.until = 0
        for (const item of run.fish) if (item.tool) item.readyAt = run.motion + 250
      }
      return
    case 75:
    case 86:
      if (v.pending) v.progress++
      if (run.stage === 86 && v.pending) {
        v.until = 0
        for (const item of run.fish) if (item.tool) item.readyAt = run.motion + 250
      }
      return
    case 87:
    case 98:
      if (v.pending === 1) v.side++
      if (v.pending) v.progress++
      return
  }
  if (run.stage === 38 || run.stage === 50 || run.stage === 78 || run.stage === 79) {
    if (v.marked !== f) return
    v.progress++
    v.marked = undefined
    if (run.stage === 38 || run.stage === 50 || run.stage === 78) {
      for (const item of run.fish) if (item.tool) item.readyAt = run.motion + 250
    } else markSurfacing(run, f)
    return
  }
  if (!v.tool) return
  if (v.tool === 'knot') {
    if (v.charges || v.saved) v.progress = run.combo
  } else if (v.tool === 'bell') {
    if ((f.luredUntil ?? 0) > v.contact) v.progress++
  } else if (v.tool === 'pearl') {
    if ((run.stage === 46 || run.perfect) && v.until > v.contact) v.progress++
  } else if (v.tool !== 'orb' && v.tool !== 'key' && active(v, v.contact)) {
    if (run.stage !== 58 || f.y >= 320) v.progress++
  }
}
