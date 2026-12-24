import { stageNumber } from '../modes/pond/adventure'
import type { Fish, FishingRun } from './fishing.hot'
import { pondStages } from '../modes/pond/pond.hot'

// Cell order matches the first six models in gear.glb.
export const powers = {
  extraTime: { cell: 0, unlock: 1, icon: '➕', name: 'Extra Time', hint: '+5s on catch' },
  shield: { cell: 1, unlock: 3, icon: '🛡️', name: 'Shield', hint: 'Block one hazard or save a streak' },
  magnet: { cell: 2, unlock: 5, icon: '🧲', name: 'Magnet', hint: 'Wider hook for two casts' },
  fishFreeze: { cell: 3, unlock: 8, icon: '❄️', name: 'Fish Freeze', hint: 'Freeze fish or slow a boss for 4s' },
  turbo: { cell: 4, unlock: 11, icon: '⚡', name: 'Turbo Reel', hint: 'Reel 3× faster for 5s' },
  timeFreeze: { cell: 5, unlock: 15, icon: '⏸️', name: 'Time Freeze', hint: 'Stop the clock for 5s' },
} as const
export type Power = keyof typeof powers
export type Slot = Exclude<Power, 'extraTime'> | null

type SlotPower = Exclude<Power, 'extraTime'>
const comboOrder: readonly SlotPower[] = ['shield', 'magnet', 'fishFreeze', 'turbo', 'timeFreeze']
const perfectOrder: readonly SlotPower[] = ['fishFreeze', 'magnet', 'timeFreeze', 'turbo', 'shield']
const bossOrder: readonly SlotPower[] = ['timeFreeze', 'fishFreeze', 'shield', 'magnet', 'turbo']
const defaultOrder: readonly SlotPower[] = ['magnet', 'turbo', 'fishFreeze', 'shield', 'timeFreeze']

export function freezeDuration(run: FishingRun) {
  return run.stage && run.gear?.rodId === 4 ? 5000 : 4000
}

export function turboDuration(run: FishingRun) {
  return run.stage && run.gear?.rodId === 4 ? 6250 : 5000
}

export function timeFreezeDuration(run: FishingRun) {
  return run.stage && run.gear?.rodId === 4 ? 6250 : 5000
}

export function eligibleSlotPower(run: FishingRun, key: SlotPower) {
  const n = stageNumber(run.stage)
  if (!n || (!run.endless && powers[key].unlock > n)) return false
  const level = pondStages[run.stage - 1]
  if (key === 'turbo' && (level.boss || level.coast?.species === 'Jellyfish')) return false
  if (key === 'shield' && !level.hazard && (level.boss || (level.metric !== 'combo' && run.stage < 41))) return false
  return true
}

export function nextStageSlotPower(run: FishingRun, slot0: Slot, slot1: Slot, pending: Slot): Slot {
  const level = pondStages[run.stage - 1]
  const order = level.metric === 'combo' ? comboOrder
    : level.metric === 'perfect' ? perfectOrder
    : level.boss ? bossOrder : defaultOrder
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < order.length; i++) {
      const candidate = order[i]
      if (!eligibleSlotPower(run, candidate)) continue
      if (pass === 0 && (slot0 === candidate || slot1 === candidate || pending === candidate)) continue
      return candidate
    }
  }
  return null
}

export function awardComboPower(run: FishingRun): Slot {
  if (!run.stage) return null
  if (run.slots[0] && run.slots[1] && run.pendingPower) return null
  const chosen = nextStageSlotPower(run, run.slots[0], run.slots[1], run.pendingPower)
  if (!chosen) return null
  if (!run.slots[0]) run.slots[0] = chosen
  else if (!run.slots[1]) run.slots[1] = chosen
  else if (!run.pendingPower) run.pendingPower = chosen
  else return null
  run.powerEarnAt = run.motion
  return chosen
}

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
  if (run.endless && !eligibleSlotPower(run, power)) return false
  switch (power) {
    case 'shield': run.shield = true; break
    case 'magnet': run.magnetCasts = 2; break
    case 'fishFreeze': run.iceUntil = run.motion + freezeDuration(run); break
    case 'turbo': run.turboUntil = run.motion + turboDuration(run); break
    case 'timeFreeze': run.pauseUntil = run.motion + timeFreezeDuration(run); break
  }
  if (run.feedback === 'power' && run.pickup === power) run.feedback = null
  run.slots[slot] = run.pendingPower
  run.pendingPower = null
  return true
}

// Keep the same swimming phase at thaw. Prediction samples future motion too.
export function swimTime(run: FishingRun, motion: number, boss: boolean) {
  const remaining = Math.max(0, run.iceUntil - motion)
  const delayed = run.iceUntil ? Math.max(0, freezeDuration(run) - remaining) : 0
  return motion - delayed * (boss ? .65 : 1)
}

export function secondsLeft(until: number, motion: number) {
  return Math.max(0, Math.ceil((until - motion) / 1000))
}
