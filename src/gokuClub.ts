// Sequencing for Goku's shared-club presence. Snapshots set the current form
// without replaying old actions; a higher sequence starts one live animation.
import type { ClubGoku } from './multiplayer/clubProtocol'

export type GokuPresenceState = {
  transformSeq: number
  kamehamehaSeq: number
  form: 'base' | 'gold'
}

export type GokuPresenceEvent = {
  transform: boolean
  kamehameha: boolean
  applyForm?: 'base' | 'gold'
}

export function initialGokuPresence(goku?: ClubGoku): GokuPresenceState {
  return { transformSeq: goku?.transformSeq ?? 0, kamehamehaSeq: goku?.kamehamehaSeq ?? 0, form: goku?.form ?? 'base' }
}

export function resetGokuPresence(state: GokuPresenceState, goku?: ClubGoku) {
  state.transformSeq = goku?.transformSeq ?? 0
  state.kamehamehaSeq = goku?.kamehamehaSeq ?? 0
  state.form = goku?.form ?? 'base'
}

export function diffGokuPresence(state: GokuPresenceState, goku: ClubGoku | undefined): GokuPresenceEvent {
  if (!goku) return { transform: false, kamehameha: false }
  if (goku.transformSeq < state.transformSeq || goku.kamehamehaSeq < state.kamehamehaSeq)
    return { transform: false, kamehameha: false }
  const transform = goku.transformSeq > state.transformSeq
  const kamehameha = goku.kamehamehaSeq > state.kamehamehaSeq
  const applyForm = !transform && goku.form !== state.form ? goku.form : undefined
  if (transform) state.transformSeq = goku.transformSeq
  if (kamehameha) state.kamehamehaSeq = goku.kamehamehaSeq
  state.form = goku.form
  return { transform, kamehameha, ...(applyForm ? { applyForm } : {}) }
}
