// Pure queue and duration rules for cinematic GTA V milestone stingers.
// Zero DOM, React, or Babylon imports.

export type GtaStingerInput =
  | { kind: 'mission'; title: string; subtitle: string; rewardXu?: number }
  | { kind: 'stamp'; title: string; subtitle: string; rewardXu?: number }
  | { kind: 'questComplete'; title: string; subtitle: string; rewardXu: number }

export type GtaStinger = GtaStingerInput & { id: number }

export function stingerDurationMs(kind: GtaStinger['kind'], reduced: boolean): number {
  if (reduced) return kind === 'questComplete' ? 2400 : 1800
  switch (kind) {
    case 'questComplete': return 3200
    case 'mission': return 2400
    case 'stamp': return 2200
  }
}

export function enqueueStinger(queue: readonly GtaStinger[], next: GtaStinger): GtaStinger[] {
  const capped = queue.length >= 4 ? queue.slice(queue.length - 3) : queue
  return [...capped, next]
}

export function shiftStinger(queue: readonly GtaStinger[]): GtaStinger[] {
  return queue.length <= 1 ? [] : queue.slice(1)
}
