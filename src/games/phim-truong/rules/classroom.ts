// The classroom: sleep while the teacher writes, sit up when he turns. Won once
// the sleep bubble is full, before the bell. No DOM or Babylon.
import { makeDisguise, type Disguise, type RoundStatus } from './disguise'
import { makeWatch, type Watch } from './watch'

export const classroomMs = 40_000

export type Classroom = {
  watch: Watch
  disguise: Disguise
  status: RoundStatus
  timeLeft: number
  // How full the sleep bubble is, 0 to 1, and how long this sleep has lasted.
  bubble: number
  streak: number
  asleep: boolean
  // True for the one step in which a piece of the disguise dropped.
  dropped: boolean
}

export function makeClassroom(seed: number, layers?: number): Classroom {
  return {
    watch: makeWatch(seed), disguise: makeDisguise(layers), status: 'playing',
    timeLeft: classroomMs, bubble: 0, streak: 0, asleep: false, dropped: false,
  }
}
