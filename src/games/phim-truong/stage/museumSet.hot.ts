import { hallLength, museumMs, type Museum } from '../rules/museum'
import { nearestStatue } from '../rules/museum.hot'
import { stepLoose } from './impostor.hot'
import { railLength, statueZ, type MuseumParts } from './museumSet'

const ease = (from: number, to: number, rate: number, delta: number) => to + (from - to) * Math.exp(-rate * delta)

export function drawMuseum(parts: MuseumParts, state: Museum, seconds: number, reduced: boolean): void {
  const delta = Math.min(0.1, Math.max(0, seconds - parts.last))
  parts.last = seconds
  const phase = state.watch.phase
  const playing = state.status === 'playing'
  if (playing) parts.overAt = -1
  else if (parts.overAt < 0) parts.overAt = seconds
  const over = playing ? 0 : seconds - parts.overAt
  const { impostor, guard, arrow, matched } = parts

  // Thrown back by a fright, he slides rather than jumps.
  const before = parts.seen
  parts.seen = state.x < before ? ease(before, state.x, 12, delta) : state.x
  parts.strode += Math.abs(parts.seen - before)
  const x = -parts.seen
  impostor.root.position.x = x
  const walking = playing && state.walking
  impostor.root.rotation.y = ease(impostor.root.rotation.y, walking ? 1.25 : 0, 16, delta)
  const action = walking || !playing || state.pose === null ? '' : state.pose === 'up' ? 'Statue up'
    : state.pose === 'down' ? 'Statue down' : state.pose === 'left' ? 'Statue left' : 'Statue right'
  impostor.athlete.walk(parts.strode, walking, 0, action)
  // On tiptoe, bent double, as thieves walk in pictures.
  impostor.hinge.rotation.x = walking && !reduced ? -0.16 - 0.05 * Math.sin(seconds * 11) : 0
  impostor.root.position.y = state.status === 'won' ? (reduced ? 0 : 0.4 * Math.abs(Math.sin(over * 7)))
    : playing ? 0 : -(reduced ? 1.6 * Math.min(1, over) : 7 * over * over)
  parts.hole.position.x = x
  parts.hole.setEnabled(state.status === 'caught' || state.status === 'late')
  stepLoose(impostor.loose, delta)

  const near = nearestStatue(state)
  const statue = state.statues[near]
  const right = state.pose === statue.pose
  arrow.position.x = matched.position.x = -statue.x
  arrow.position.y = matched.position.y = 0.32
  arrow.position.z = matched.position.z = statueZ - 0.4
  arrow.rotation.z = statue.pose === 'up' ? 0 : statue.pose === 'down' ? Math.PI : statue.pose === 'left' ? -Math.PI / 2 : Math.PI / 2
  arrow.scaling.setAll(phase === 'away' || reduced ? 1.15 : 1.5 + 0.25 * Math.sin(seconds * 18))
  arrow.setEnabled(playing && !right)
  matched.scaling.setAll(1.4)
  matched.setEnabled(playing && right)

  // Away he is off the picture; the warning brings his torch and half his nose.
  const gap = phase === 'look' ? 1.28 : phase === 'warn' ? 1.95 : 3.6
  guard.position.x = ease(guard.position.x, x - gap, phase === 'away' ? 3.5 : 11, delta)
  if (Math.abs(guard.position.x - x) > 6) guard.position.x = x - gap
  guard.position.y = phase === 'away' && !reduced ? 0.05 * Math.abs(Math.sin(seconds * 8)) : 0
  guard.position.z = -0.75
  guard.rotation.y = ease(guard.rotation.y, phase === 'away' ? 1.4 : -2.0, 14, delta)
  parts.guardHead.rotation.y = phase === 'look' && !reduced ? 0.28 * Math.sin(seconds * 5) : 0
  parts.guardHead.rotation.z = ease(parts.guardHead.rotation.z, phase === 'look' ? 0.2 : 0, 10, delta)
  parts.torchArm.rotation.y = phase === 'look' && !reduced ? 0.12 * Math.sin(seconds * 3.4) : 0
  parts.beamPaint.alpha = ease(parts.beamPaint.alpha, phase === 'away' ? 0 : phase === 'warn' ? 0.22 : 0.36, 14, delta)
  parts.beam.setEnabled(parts.beamPaint.alpha > 0.01)
  parts.light.intensity = ease(parts.light.intensity, phase === 'look' ? 0.62 : phase === 'warn' ? 0.8 : 1, 10, delta)

  // On every third look one of the statues cannot hold it in.
  if (phase === 'look') {
    if (parts.lookedFor === 0) parts.looks++
    parts.lookedFor += Math.max(delta, 1e-6)
  } else parts.lookedFor = 0
  const sneezer = Math.min(parts.statues.length - 1, near + 1)
  const sneeze = parts.looks % 3 === 0 && parts.lookedFor > 0.5 && parts.lookedFor < 1.1
  for (let i = 0; i < parts.statues.length; i++) {
    parts.statues[i].rotation.x = sneeze && i === sneezer ? -0.3 * Math.sin((parts.lookedFor - 0.5) / 0.6 * Math.PI) : 0
  }

  parts.camera.position.x = parts.overhead.position.x = ease(parts.camera.position.x, x - 0.25, 7, delta)
  parts.overhead.position.y = 4.35
  parts.overhead.position.z = 0.9
  parts.hand.rotation.z = 2 * Math.PI * (1 - state.timeLeft / museumMs)
  parts.marker.position.x = railLength * (0.5 - state.x / hallLength)
}
