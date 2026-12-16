import type { Fish, FishingRun } from './fishing.hot'

// Cell order matches the first six models in gear.glb.
export const powers = {
  extraTime: { cell: 0, unlock: 1, icon: '➕', name: 'Extra Time', hint: '+5s on catch' },
  shield: { cell: 1, unlock: 3, icon: '🛡️', name: 'Shield', hint: 'Block one hazard or save a streak' },
  magnet: { cell: 2, unlock: 5, icon: '🧲', name: 'Magnet', hint: 'Wider hook for two casts' },
  fishFreeze: { cell: 3, unlock: 8, icon: '❄️', name: 'Fish Freeze', hint: 'Freeze fish or slow a boss for 4s' },
  turbo: { cell: 4, unlock: 12, icon: '⚡', name: 'Turbo Reel', hint: 'Reel 3× faster for 5s' },
  timeFreeze: { cell: 5, unlock: 15, icon: '⏸️', name: 'Time Freeze', hint: 'Stop the clock for 5s' },
} as const
export type Power = keyof typeof powers
export type Slot = Exclude<Power, 'extraTime'> | null

// A pickup must be visible when the cast begins, even if its timer expires mid-flight.
export function powerAvailable(run: FishingRun, fish: Fish, elapsed: number) {
  return run.started && !run.practice && !fish.readyAt && elapsed >= (fish.appearsAt ?? 0) &&
    (fish.power === 'extraTime' || !run.slots[0] || !run.slots[1])
}

export function takePower(run: FishingRun, fish: Fish) {
  const power = fish.power
  if (!power || !run.stage || !powerAvailable(run, fish, run.phase === 'cast' ? run.castElapsed : run.elapsed)) return false
  if (power === 'extraTime') run.limit += 5000
  else if (!run.slots[0]) run.slots[0] = power
  else if (!run.slots[1]) run.slots[1] = power
  else return false
  fish.readyAt = Infinity
  run.pickup = power
  run.feedback = 'power'
  run.feedbackAt = run.motion
  run.awarded = 0
  return true
}

export function usePower(run: FishingRun, slot: 0 | 1) {
  const power = run.slots[slot]
  if (!power || !run.stage || !run.started || run.phase === 'done' || run.elapsed >= run.limit) return false
  switch (power) {
    case 'shield': run.shield = true; break
    case 'magnet': run.magnetCasts = 2; break
    case 'fishFreeze': run.iceUntil = run.motion + 4000; break
    case 'turbo': run.turboUntil = run.motion + 5000; break
    case 'timeFreeze': run.pauseUntil = run.motion + 5000; break
  }
  if (run.feedback === 'power' && run.pickup === power) run.feedback = null
  run.slots[slot] = null
  return true
}

// Keep the same swimming phase at thaw. Prediction samples future motion too.
export function swimTime(run: FishingRun, motion: number, boss: boolean) {
  const remaining = Math.max(0, run.iceUntil - motion)
  const delayed = run.iceUntil ? Math.max(0, 4000 - remaining) : 0
  return motion - delayed * (boss ? .65 : 1)
}

export function secondsLeft(until: number, motion: number) {
  return Math.max(0, Math.ceil((until - motion) / 1000))
}
