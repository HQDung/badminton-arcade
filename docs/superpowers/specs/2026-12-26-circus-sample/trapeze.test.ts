import { expect, it } from 'vitest'
import { angleOf, cancel, createTrapeze, offBeat, periodOf, press, release, starsOf, step, windowOf, type Trapeze } from './trapeze'

const run = (t: Trapeze, seconds: number) => { for (let i = 0; i < Math.round(seconds * 100); i++) step(t, 0.01) }
/** Giữ tới điểm đẹp thứ nhất rồi thả lệch đi `late` giây. */
const jump = (t: Trapeze, late = 0) => { press(t); run(t, periodOf(t) - t.at + late); release(t) }
const land = (t: Trapeze) => run(t, 0.72)
const toBreath = () => { const t = createTrapeze(); while (t.section !== 'breath') { jump(t); land(t) } return t }

it('lights a bulb for a jump on the beat and changes bars', () => {
  const t = createTrapeze(), from = t.side
  jump(t)
  expect(t).toMatchObject({ beat: 'good', bulbs: 1, phase: 'flight' })
  land(t)
  expect(t).toMatchObject({ phase: 'swing', side: -from })
})
it('lets a near jump across without a bulb, and drops a far one', () => {
  const near = createTrapeze(); jump(near, 0.24)
  expect(near).toMatchObject({ beat: 'near', bulbs: 0, phase: 'flight' })
  const far = createTrapeze(); jump(far, 0.5)
  expect(far).toMatchObject({ beat: 'fall', falls: 1, phase: 'fall' })
})
it('hushes at nine bulbs and bursts at the tenth', () => {
  const t = toBreath()
  expect(t).toMatchObject({ bulbs: 9, beat: 'hush' })
  run(t, 1.3); jump(t); run(t, 1.3); press(t)
  expect(t).toMatchObject({ phase: 'won', beat: 'won', bulbs: 10, falls: 0 })
})
it('falls from the somersault when nobody takes the hand, and keeps the nine bulbs', () => {
  const t = toBreath()
  run(t, 1.3); jump(t); run(t, 1.7)
  expect(t).toMatchObject({ phase: 'fall', bulbs: 9 })
  run(t, 2.5)
  expect(t).toMatchObject({ phase: 'swing', section: 'breath' })
})
it('widens the beat after three falls in one part', () => {
  const t = createTrapeze()
  expect(windowOf(t)).toBeCloseTo(0.32)
  for (let i = 0; i < 3; i++) { jump(t, 0.6); run(t, 2.5) }
  expect(windowOf(t)).toBeCloseTo(0.416)
})
it('never falls when nobody touches it, or when it is tapped fast', () => {
  const still = createTrapeze(); run(still, 60)
  expect(still).toMatchObject({ phase: 'swing', falls: 0 })
  const tapped = createTrapeze()
  for (let i = 0; i < 100; i++) { press(tapped); run(tapped, 0.05); release(tapped); run(tapped, 0.05) }
  expect(tapped).toMatchObject({ phase: 'swing', falls: 0, bulbs: 0 })
})
it('does not jump when the touch is taken away by the phone', () => {
  const t = createTrapeze(); press(t); run(t, 2); cancel(t)
  expect(t).toMatchObject({ phase: 'swing', held: false, falls: 0 })
})
it('moves on by a twentieth of a second at most after a long pause', () => {
  const t = createTrapeze(); jump(t); const before = t.at
  step(t, 30)
  expect(t.at - before).toBeCloseTo(0.05)
})
it('can be finished by a hand that is a tenth of a second late', () => {
  const t = createTrapeze(); let seconds = 0
  while (t.phase !== 'won' && seconds < 90) {
    if (t.phase === 'swing') { if (!t.held) press(t); if (t.swing >= 0.8 && t.at > periodOf(t) / 2 && offBeat(t) >= 0.1 && offBeat(t) < 0.12) release(t) }
    if (t.phase === 'somersault' && t.at >= 1.4) press(t)
    step(t, 0.01); seconds += 0.01
  }
  expect(t).toMatchObject({ phase: 'won', falls: 0 })
})
it('counts stars and swings towards the other bar at the beat', () => {
  expect([0, 1, 2, 3, 9].map(starsOf)).toEqual([3, 2, 2, 1, 1])
  const t = createTrapeze(); press(t); run(t, 2.6)
  expect(angleOf(t)).toBeGreaterThan(0.9)
})
