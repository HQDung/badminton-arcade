// Pure queue, visibility, and duration rules for cinematic GTA V milestone stingers.
// Zero DOM, React, or Babylon imports.
import type { ShellOverlay } from './shellUi'

export type GtaStingerInput =
  | { kind: 'mission'; title: string; subtitle: string; rewardXu?: number; blocksResult?: boolean }
  | { kind: 'stamp'; title: string; subtitle: string; rewardXu?: number; blocksResult?: boolean }
  | { kind: 'questComplete'; title: string; subtitle: string; rewardXu: number; blocksResult?: boolean }
  | { kind: 'matchWin'; title: string; subtitle: string; rewardXu?: number; blocksResult?: boolean }
  | { kind: 'matchOut'; title: string; subtitle: string; rewardXu?: number; blocksResult?: boolean }
  | { kind: 'raceFinish'; title: string; subtitle: string; rewardXu?: number; blocksResult?: boolean }

export type GtaStinger = GtaStingerInput & { id: number }

export type StingerTone = 'pass' | 'fail' | 'stamp'

export function stingerToneFor(kind: GtaStinger['kind']): StingerTone {
  switch (kind) {
    case 'matchOut': return 'fail'
    case 'stamp': return 'stamp'
    case 'mission':
    case 'questComplete':
    case 'matchWin':
    case 'raceFinish': return 'pass'
    default: {
      const _exhaustive: never = kind
      return _exhaustive
    }
  }
}

export type StingerShellState = {
  phase: 'loading' | 'entering' | 'walking' | 'playing' | 'finished' | 'failed'
  overlay: ShellOverlay | null
  raceRunning: boolean
  studioOpen: boolean
}

export function isFinishStinger(stinger: GtaStinger | undefined): boolean {
  return stinger !== undefined && (
    stinger.kind === 'matchWin' || stinger.kind === 'matchOut' || stinger.kind === 'raceFinish'
  )
}

export function isResultBlockingStinger(stinger: GtaStinger | undefined): boolean {
  return stinger !== undefined && (isFinishStinger(stinger) || stinger.blocksResult === true)
}

export function activeStingerFor(
  queue: readonly GtaStinger[],
  state: StingerShellState,
): GtaStinger | null {
  if (queue.length === 0 || state.raceRunning || state.studioOpen) return null
  if (state.phase === 'loading' || state.phase === 'failed') return null

  const showingResult = (state.phase === 'finished' && state.overlay === null)
    || state.overlay === 'raceResult'
  if (showingResult) {
    return queue.find(isResultBlockingStinger) ?? null
  }

  if (state.phase === 'walking' && state.overlay === null) {
    return queue.find((item) => !isResultBlockingStinger(item)) ?? null
  }

  return null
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

export function removeStinger(queue: readonly GtaStinger[], id: number): GtaStinger[] {
  return queue.filter((item) => item.id !== id)
}

export function clearResultStingers(queue: readonly GtaStinger[]): GtaStinger[] {
  return queue.filter((item) => !isResultBlockingStinger(item))
}
