import { expose, stepDisguise } from './disguise.hot'
import { hallLength, museumMs, startledBack, walkSpeed, type Museum } from './museum'
import { canSee, stepWatch } from './watch.hot'

export function nearestStatue(state: Museum): number {
  let best = 0
  for (let i = 1; i < state.statues.length; i++) {
    if (Math.abs(state.statues[i].x - state.x) < Math.abs(state.statues[best].x - state.x)) best = i
  }
  return best
}

export function stepMuseum(state: Museum, deltaMs: number, held: boolean): void {
  if (state.status !== 'playing') return
  state.dropped = false
  state.timeLeft = Math.max(0, state.timeLeft - deltaMs)
  stepWatch(state.watch, deltaMs, 1 - 0.5 * state.timeLeft / museumMs)
  stepDisguise(state.disguise, deltaMs)
  state.walking = held
  if (held) {
    state.pose = null
    state.x = Math.min(hallLength, state.x + walkSpeed * deltaMs / 1000)
  }
  if (canSee(state.watch) && state.pose !== state.statues[nearestStatue(state)].pose && expose(state.disguise)) {
    state.dropped = true
    state.x = Math.max(0, state.x - startledBack)
    if (state.disguise.layers === 0) {
      state.status = 'caught'
      return
    }
  }
  if (state.x >= hallLength) state.status = 'won'
  else if (state.timeLeft === 0) state.status = 'late'
}
