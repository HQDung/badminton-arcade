// What the impostor wears instead of lives. Each time he is found out one piece
// drops, in this order; with nothing left he is caught. No DOM or Babylon.
export const disguiseLayers = ['moustache', 'wig', 'coat'] as const
export const safeMs = 1500

export type RoundStatus = 'playing' | 'won' | 'caught' | 'late'
export type Disguise = { layers: number; safeLeft: number }

export function makeDisguise(layers: number = disguiseLayers.length): Disguise {
  return { layers, safeLeft: 0 }
}

export const mended = (layers: number) => Math.min(disguiseLayers.length, layers + 1)
