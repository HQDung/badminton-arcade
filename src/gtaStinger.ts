// Pure queue and duration rules for cinematic GTA V milestone stingers.
// Zero DOM, React, or Babylon imports.

export type GtaStingerInput =
  | { kind: 'mission'; title: string; subtitle: string; rewardXu?: number }
  | { kind: 'stamp'; title: string; subtitle: string; rewardXu?: number }
  | { kind: 'questComplete'; title: string; subtitle: string; rewardXu: number }
  | { kind: 'matchWin'; title: string; subtitle: string; rewardXu?: number }
  | { kind: 'matchOut'; title: string; subtitle: string; rewardXu?: number }
  | { kind: 'raceFinish'; title: string; subtitle: string; rewardXu?: number }

export type GtaStinger = GtaStingerInput & { id: number }

export function isFinishStinger(stinger: GtaStinger | undefined): boolean {
  return stinger !== undefined && (
    stinger.kind === 'matchWin' || stinger.kind === 'matchOut' || stinger.kind === 'raceFinish'
  )
}

export function stingerDurationMs(kind: GtaStinger['kind'], reduced: boolean): number {
  switch (kind) {
    case 'questComplete': return reduced ? 2400 : 3200
    case 'mission':
    case 'matchWin':
    case 'raceFinish': return reduced ? 1800 : 2400
    case 'stamp': return reduced ? 1800 : 2200
    case 'matchOut': return reduced ? 1500 : 2000
    default: {
      const _exhaustive: never = kind
      return _exhaustive
    }
  }
}

export function enqueueStinger(queue: readonly GtaStinger[], next: GtaStinger): GtaStinger[] {
  const capped = queue.length >= 4 ? queue.slice(queue.length - 3) : queue
  return [...capped, next]
}

export function shiftStinger(queue: readonly GtaStinger[]): GtaStinger[] {
  return queue.length <= 1 ? [] : queue.slice(1)
}
