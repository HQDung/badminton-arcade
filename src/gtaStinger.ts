// Pure queue, visibility, and duration rules for cinematic GTA V milestone stingers.
// Zero DOM, React, or Babylon imports.
import type { ShellOverlay } from './shellUi'

export type GtaStingerInput = {
  kind: 'matchWin' | 'matchOut' | 'raceFinish'
  title: string
  subtitle: string
  rewardXu?: number
}

export type GtaStinger = GtaStingerInput & { id: number }

export type StingerTone = 'pass' | 'fail'

export function stingerToneFor(kind: GtaStinger['kind']): StingerTone {
  return kind === 'matchOut' ? 'fail' : 'pass'
}

export type StingerShellState = {
  phase: 'loading' | 'entering' | 'walking' | 'playing' | 'finished' | 'failed'
  overlay: ShellOverlay | null
  raceRunning: boolean
  studioOpen: boolean
}

export function activeStingerFor(
  queue: readonly GtaStinger[],
  state: StingerShellState,
): GtaStinger | null {
  if (queue.length === 0 || state.raceRunning || state.studioOpen) return null
  if (state.phase === 'loading' || state.phase === 'failed') return null

  const showingResult = (state.phase === 'finished' && state.overlay === null)
    || state.overlay === 'raceResult'
  return showingResult ? queue[0] : null
}

export function stingerDurationMs(kind: GtaStinger['kind'], reduced: boolean): number {
  if (kind === 'matchOut') return reduced ? 1500 : 2000
  return reduced ? 1800 : 2400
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
