import type { Fish, FishingRun } from './fishing.hot'
import { tools, type Coast, type Tool } from './voyage'

export const pinDuration = 6500
export type Voyage = {
  coast: Coast
  tool?: Tool
  progress: number
  landings: number
  contact: number
  until: number
  charges: number
  powered: boolean
  gates: number[]
  saved: boolean
  pins: number
  errors: number
  rehookUntil: number
  holdMs: number
  restMs: number
  heat: number
  shortPull: boolean
}

export function active(v: Voyage, time: number) {
  return v.until > time || v.charges > 0 || v.powered
}

export function current(stage: number, t: number) {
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
    case 'Cod': return 320 + f.span * Math.asin(Math.sin(phase)) * 2 / Math.PI
    case 'Meteor Fish': phase += Math.sin(u * Math.PI / 1500) * 0.25; break
    case 'Salmon': phase += 0.2 * Math.sin(t / 390); break
  }
  return 320 + f.span * Math.sin(phase)
}

export function swimY(f: Fish, t: number) {
  const base = f.lane ?? f.y
  const u = wave(f, t)
  switch (f.species) {
    case 'Mudskipper': return base - 15 * Math.max(0, Math.sin(Math.min(1, u / 300) * Math.PI))
    case 'Clownfish': return base + 23 * Math.tanh(5 * Math.sin(f.offset + t * f.speed * 0.55))
    case 'Jellyfish': return base + 12 * Math.sin(u * Math.PI / 1500)
    case 'Seahorse': return base + 16 * Math.sin(t / 520 + f.offset)
    case 'Red Shrimp': return base - 30 * Math.max(0, Math.sin(u * Math.PI / 1500))
    case 'Flying Fish': return base - 35 * Math.max(0, Math.sin(u * Math.PI / 1500))
    default: return base
  }
}

export function lanternOpen(t: number) {
  return t % 3600 >= 440 && t % 3600 < 2130
}

export function openTarget(run: FishingRun, f: Fish, t: number, x: number) {
  if (!f.species) return true
  if (f.kind === 'grouper') {
    if (run.stage === 60) return lanternOpen(t)
    if (run.stage === 56 && run.voyage!.rehookUntil) return run.voyage!.rehookUntil - t <= 5500
    return true
  }
  const v = run.voyage!
  const u = wave(f, t)
  switch (f.species) {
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
    case 'Flying Fish': return u >= 1300 && u < 2950
    case 'Lanternfish': return u > 480 || active(v, t)
    default: return true
  }
}

export function useTool(run: FishingRun, item: Fish) {
  const v = run.voyage!
  const tool = v.tool!
  const duration = run.stage === 30 ? pinDuration : tools[tool][2]
  const t = run.motion
  if (duration > 10) v.until = t + duration
  else v.charges = duration
  if (tool === 'knot') v.progress = run.combo
  if (tool === 'orb' || tool === 'key') {
    let gate = item.x < 320 ? 0 : 1
    if (v.gates[gate] > t) gate = 1 - gate
    if (v.gates[gate] <= t) {
      v.gates[gate] = tool === 'key' ? Infinity : t + duration
      v.progress++
    }
  } else if (tool === 'bell') {
    for (let n = 0; n < 2; n++) {
      let nearest: Fish | undefined
      for (const f of run.fish) {
        if (!f.species || f.readyAt > t || (f.luredUntil ?? 0) > t) continue
        if (!nearest || Math.abs(f.x - item.x) < Math.abs(nearest.x - item.x)) nearest = f
      }
      if (nearest) nearest.luredUntil = v.until
    }
  }
  if (run.stage === 30) v.pins--
  item.readyAt = v.pins === 0 ? Infinity : t + (run.stage === 30 ? duration : 2600)
  run.feedback = 'tool'
  run.feedbackAt = t
  run.awarded = 0
  run.phase = 'aim'
}

export function recordCatch(run: FishingRun, f: Fish) {
  const v = run.voyage!
  v.landings++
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
