import { classroomMs, type Classroom } from './classroom'
import { expose, stepDisguise } from './disguise.hot'
import { canSee, stepWatch } from './watch.hot'

// The bubble grows this much a second, and up to twice that in a long sleep.
const growth = 0.03
const deepSleepMs = 2000

export function stepClassroom(state: Classroom, deltaMs: number, held: boolean): void {
  if (state.status !== 'playing') return
  state.dropped = false
  state.timeLeft = Math.max(0, state.timeLeft - deltaMs)
  stepWatch(state.watch, deltaMs, 0.5 * (1 - state.timeLeft / classroomMs))
  stepDisguise(state.disguise, deltaMs)
  state.asleep = held
  if (held) {
    state.streak += deltaMs
    state.bubble = Math.min(1, state.bubble + growth * (1 + Math.min(1, state.streak / deepSleepMs)) * deltaMs / 1000)
    if (canSee(state.watch) && expose(state.disguise)) {
      state.dropped = true
      state.streak = 0
      state.bubble /= 2
      if (state.disguise.layers === 0) {
        state.status = 'caught'
        return
      }
    }
  } else {
    state.streak = 0
  }
  if (state.bubble >= 1) state.status = 'won'
  else if (state.timeLeft === 0) state.status = 'late'
}
