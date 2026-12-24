// The museum: walk the hall while the guard is away, and stand like the nearest
// statue when his torch comes round. Won at the far door. No DOM or Babylon.
import { makeDisguise, type Disguise, type RoundStatus } from './disguise'
import type { Pose } from './touch'
import { makeWatch, type Watch } from './watch'

export const museumMs = 45_000
export const hallLength = 24
export const statueGap = 2.4
export const walkSpeed = 1.4
// Found out, he jumps back this far.
export const startledBack = 2
export const poses: readonly Pose[] = ['up', 'down', 'left', 'right']

export type Museum = {
  watch: Watch
  disguise: Disguise
  status: RoundStatus
  timeLeft: number
  x: number
  pose: Pose | null
  walking: boolean
  dropped: boolean
  statues: readonly { x: number; pose: Pose }[]
}

export function makeMuseum(seed: number, layers?: number): Museum {
  // Any four in a row show all four poses, in an order of the seed's own.
  const order = [...poses]
  let dice = seed >>> 0
  for (let i = order.length - 1; i > 0; i--) {
    dice = (Math.imul(dice ^ (dice >>> 13), 0x5bd1e995) + 0x2545f491) >>> 0
    const j = dice % (i + 1)
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return {
    watch: makeWatch(seed), disguise: makeDisguise(layers), status: 'playing', timeLeft: museumMs,
    x: 0, pose: null, walking: false, dropped: false,
    statues: Array.from({ length: hallLength / statueGap }, (_, i) => ({ x: (i + 0.5) * statueGap, pose: order[i % order.length] })),
  }
}

// Posing stops him in his tracks.
export function strikePose(state: Museum, pose: Pose): void {
  if (state.status !== 'playing') return
  state.walking = false
  state.pose = pose
}
