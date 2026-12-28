// Review playback state. Deterministic transitions over injected deltas; the
// studio supplies clamped frame time, while tests supply exact steps.
import {
  GOKU_BASE_IDLE, GOKU_GOLD_IDLE, GOKU_IDLE_LOOP, GOKU_TRANSFORM, GOKU_TOTAL,
} from './gokuPose'

export type GokuPlayback = {
  mode: number
  time: number
  playing: boolean
  reduced: boolean
}

export function createGokuPlayback(reduced = false): GokuPlayback {
  return { mode: GOKU_BASE_IDLE, time: 0, playing: true, reduced }
}

export function advanceGokuPlayback(state: GokuPlayback, deltaSeconds: number) {
  if (!state.playing) return
  const delta = deltaSeconds > 0 ? deltaSeconds : 0
  state.time += delta
  if (state.mode === GOKU_TRANSFORM) {
    if (state.time >= GOKU_TOTAL) {
      state.mode = GOKU_GOLD_IDLE
      state.time %= GOKU_IDLE_LOOP
    }
  } else {
    state.time %= GOKU_IDLE_LOOP
  }
}

export function transformGoku(state: GokuPlayback) {
  state.mode = GOKU_TRANSFORM
  state.time = 0
  state.playing = true
}

export function replayGoku(state: GokuPlayback) {
  transformGoku(state)
}

export function resetGoku(state: GokuPlayback) {
  state.mode = GOKU_BASE_IDLE
  state.time = 0
  state.playing = true
}

export function selectGokuForm(state: GokuPlayback, gold: boolean) {
  state.mode = gold ? GOKU_GOLD_IDLE : GOKU_BASE_IDLE
  state.time = 0
  state.playing = true
}

export function setGokuPlaying(state: GokuPlayback, playing: boolean) {
  state.playing = playing
}

export function setGokuReduced(state: GokuPlayback, reduced: boolean) {
  state.reduced = reduced
}
