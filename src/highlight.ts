export type Smash = 'standing' | 'jump' | 'cross'

export const highlightDuration = 680
export const highlightContactAge = 260

export function smoothStep(value: number) {
  const t = Math.min(1, Math.max(0, value))
  return t * t * (3 - 2 * t)
}

// Return the camera to its normal view before releasing the next serve.
export function cameraBlend(elapsed: number) {
  return smoothStep(elapsed / 105) * (1 - smoothStep((elapsed - 420) / 225))
}

export function presentationAge(elapsed: number, reduced: boolean) {
  if (reduced) return elapsed
  const progress = Math.min(1, elapsed / highlightDuration)
  // Keep the racket contact readable, then accelerate into recovery.
  return highlightContactAge * (0.1 * progress + 0.9 * progress * progress)
}
