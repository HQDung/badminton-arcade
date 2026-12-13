import { incoming } from './game'
import type { Feed } from './game'

export type Smash = 'standing' | 'jump' | 'cross'

export const smashLabel: Record<Smash, string> = {
  standing: 'Standing smash',
  jump: 'Jump smash',
  cross: 'Crosscourt smash',
}

export const highlightDuration = 680
export const highlightContactAge = 260
export const highlightsPerRound = 2

export function chooseSmash(feed: Feed): Smash {
  const approach = incoming(feed, feed.contact - 100)
  const contact = incoming(feed, feed.contact)
  if (Math.abs(contact.x - approach.x) > 0.15) return 'cross'
  return approach.y > 2.14 ? 'jump' : 'standing'
}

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
