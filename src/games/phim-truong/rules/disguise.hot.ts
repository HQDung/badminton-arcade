import { safeMs, type Disguise } from './disguise'

export function stepDisguise(disguise: Disguise, deltaMs: number): void {
  disguise.safeLeft = Math.max(0, disguise.safeLeft - deltaMs)
}

// True when a piece has just dropped.
export function expose(disguise: Disguise): boolean {
  if (disguise.safeLeft > 0 || disguise.layers === 0) return false
  disguise.layers--
  disguise.safeLeft = safeMs
  return true
}
