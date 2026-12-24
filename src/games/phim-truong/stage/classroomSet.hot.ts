import { classroomMs, type Classroom } from '../rules/classroom'
import { seatX, type ClassroomParts } from './classroomSet'
import { stepLoose } from './impostor.hot'

const ease = (from: number, to: number, rate: number, delta: number) => to + (from - to) * Math.exp(-rate * delta)

export function drawClassroom(parts: ClassroomParts, state: Classroom, seconds: number, reduced: boolean): void {
  const delta = Math.min(0.1, Math.max(0, seconds - parts.last))
  parts.last = seconds
  const phase = state.watch.phase
  const playing = state.status === 'playing'
  if (playing) parts.overAt = -1
  else if (parts.overAt < 0) parts.overAt = seconds
  const over = playing ? 0 : seconds - parts.overAt

  // The teacher writes, stops dead with an ear out, then whips round.
  const facing = phase === 'look' ? Math.PI : phase === 'warn' ? 0.3 : 0
  parts.teacher.rotation.y = ease(parts.teacher.rotation.y, facing, phase === 'look' ? 22 : 9, delta)
  const writing = phase === 'away'
  parts.teacherHead.rotation.z = ease(parts.teacherHead.rotation.z, phase === 'warn' ? 0.3 : 0, 16, delta)
  parts.teacherHead.rotation.y = writing && !reduced ? 0.12 * Math.sin(seconds * 2.1) : 0
  parts.chalkArm.rotation.z = 0.22 + (writing && !reduced ? 0.16 * Math.sin(seconds * 9) : 0)
  parts.chalkArm.rotation.x = ease(parts.chalkArm.rotation.x, phase === 'look' ? 2.6 : 0, 14, delta)
  parts.alarm.setEnabled(phase === 'warn')
  parts.alarm.scaling.setAll(reduced ? 1 : 1 + 0.16 * Math.sin(seconds * 24))
  const written = Math.floor(seconds * 2.2) % (parts.scribble.length + 4)
  for (let i = 0; i < parts.scribble.length; i++) parts.scribble[i].setEnabled(writing && i <= written)
  // The room itself holds its breath.
  const calm = phase === 'look' ? 0 : phase === 'warn' ? 0.6 : 1
  parts.light.diffuse.g = ease(parts.light.diffuse.g, 0.62 + 0.38 * calm, 12, delta)
  parts.light.diffuse.b = ease(parts.light.diffuse.b, 0.5 + 0.42 * calm, 12, delta)

  for (let i = 0; i < parts.pupils.length; i++) {
    const pupil = parts.pupils[i]
    const down = pupil.deep || (writing && state.watch.left > 260 * i)
    pupil.lean = ease(pupil.lean, down ? 1 : 0, down ? 2.4 + pupil.lag * 3 : 24, delta)
    pupil.hinge.rotation.x = -1.05 * pupil.lean + (down && !reduced ? 0.035 * Math.sin(seconds * 2.4 + i) : 0)
    pupil.hinge.rotation.z = 0.2 * pupil.lean * (i % 2 ? 1 : -1)
  }

  const { impostor, bubble } = parts
  const asleep = playing && state.asleep
  parts.lean = ease(parts.lean, asleep ? 1 : 0, asleep ? 13 : 24, delta)
  impostor.hinge.rotation.x = -0.95 * parts.lean + (asleep && !reduced ? 0.03 * Math.sin(seconds * 3) : 0)
  impostor.hinge.rotation.z = -0.16 * parts.lean
  impostor.athlete.lobbyExpression(seconds, false, reduced || phase === 'look')
  if (state.status === 'won') {
    impostor.root.position.y = -0.5 + (reduced ? 0.25 : 0.55 * Math.abs(Math.sin(over * 7)))
  } else if (!playing) {
    // Down the trapdoor, desk or no desk.
    impostor.root.position.y = -0.5 - (reduced ? 1.6 * Math.min(1, over) : 7 * over * over)
  } else {
    impostor.root.position.y = -0.5
  }
  parts.hole.setEnabled(state.status === 'caught' || state.status === 'late')
  stepLoose(impostor.loose, delta)

  // Awake again he is all attention, with the book the wrong way up.
  if (asleep) parts.slept += delta
  const groggy = !asleep && parts.slept > 0.5
  parts.book.setEnabled(groggy && playing)
  parts.page.setEnabled(groggy)

  // Awake, he hides the bubble: it shrinks behind his ear until he nods off again.
  const size = (0.14 + 0.72 * state.bubble) * (asleep ? 1 : 0.5)
  parts.puff = ease(parts.puff, size, 12, delta)
  bubble.setEnabled(playing && (asleep || state.bubble > 0))
  bubble.scaling.setAll(parts.puff * (asleep && !reduced ? 1 + 0.05 * Math.sin(seconds * 3) : 1))
  bubble.position.x = seatX - 0.28 - parts.puff * 0.16
  bubble.position.y = 1.1 + parts.puff * 0.62
  bubble.position.z = -0.45
  for (let i = 0; i < parts.snores.length; i++) {
    const snore = parts.snores[i]
    const rise = reduced ? (i + 1) / 3 : (seconds * 0.55 + i / 3) % 1
    snore.setEnabled(asleep)
    snore.position.x = seatX + 0.1 + 0.25 * rise
    snore.position.y = 1.1 + 0.75 * rise
    snore.position.z = -0.6
    snore.scaling.setAll(0.45 + 0.75 * rise)
  }
  parts.hand.rotation.z = 2 * Math.PI * (1 - state.timeLeft / classroomMs)
}
