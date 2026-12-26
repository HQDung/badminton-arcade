import { describe, expect, it } from 'vitest'
import { createJuggling, early, late, nextBall } from './juggling'
import type { Told } from './show'

function playUntil(act: ReturnType<typeof createJuggling>, bulbs: number, offset = 0) {
  const told: Told[] = []
  for (let i = 0; i < 6000 && told.filter((t) => t === 'bulb').length < bulbs && !told.includes('miss'); i++) {
    const ball = nextBall(act)
    if (ball && act.clock >= ball.down + offset) act.input({ kind: 'down', x: ball.hand * 0.5 })
    act.step(0.01, (t) => told.push(t))
  }
  return told
}
/** Taps once at this distance from the first landing. */
function tapAt(offset: number, ease = 1) {
  const act = createJuggling(), told: Told[] = []
  act.begin('learn', ease, 0)
  const ball = nextBall(act)!
  while (act.clock < ball.down + offset - 1e-9) act.step(0.005, (t) => told.push(t))
  act.input({ kind: 'down', x: ball.hand })
  for (let i = 0; i < 110; i++) act.step(0.005, (t) => told.push(t))
  return told
}

describe('juggling', () => {
  it('lights three bulbs with two balls when every ball is caught', () => {
    const act = createJuggling()
    act.begin('learn', 1, 0)
    expect(act.balls).toHaveLength(2)
    expect(playUntil(act, 3)).not.toContain('miss')
  })

  it('goes from three things to five, a shoe and a rubber chicken last', () => {
    const act = createJuggling()
    act.begin('rush', 1, 3)
    expect(act.balls).toHaveLength(3)
    expect(playUntil(act, 5)).not.toContain('miss')
    expect(act.balls.map((b) => b.look).sort()).toEqual([0, 1, 2, 3, 4])
    act.begin('rush', 1, 5)
    expect(act.balls).toHaveLength(4)
  })

  it('catches within the beat, 0.45 seconds wide, and not outside it', () => {
    expect(early + late).toBeCloseTo(0.45)
    expect(tapAt(-early + 0.02)).not.toContain('miss')
    expect(tapAt(late - 0.02)).not.toContain('miss')
    expect(tapAt(-early - 0.02)).toContain('miss')
    expect(tapAt(late + 0.02)).toContain('miss')
    expect(tapAt(-early - 0.02, 1.3)).not.toContain('miss')
  })

  it('says near at the edge of the beat and good in the middle', () => {
    expect(tapAt(0)).toContain('good')
    expect(tapAt(late - 0.02)).toContain('near')
  })

  it('takes no ball with the other hand', () => {
    const act = createJuggling(), told: Told[] = []
    act.begin('learn', 1, 0)
    const ball = nextBall(act)!
    while (act.clock < ball.down) act.step(0.01, (t) => told.push(t))
    act.input({ kind: 'down', x: -ball.hand })
    for (let i = 0; i < 40; i++) act.step(0.01, (t) => told.push(t))
    expect(told).toEqual(['miss'])
  })

  it('cannot be passed by drumming on both sides', () => {
    const act = createJuggling(), told: Told[] = []
    act.begin('learn', 1, 0)
    for (let i = 0; i < 600; i++) {
      if (i % 8 === 0) act.input({ kind: 'down', x: i % 16 ? 1 : -1 })
      act.step(0.01, (t) => told.push(t))
    }
    expect(told).toContain('miss')
    expect(told).not.toContain('bulb')
  })

  it('throws all five high for the breath and is won when the last one is back', () => {
    const act = createJuggling(), told: Told[] = []
    act.begin('breath', 1, 9)
    expect(act.balls).toHaveLength(5)
    const downs = act.balls.map((b) => b.down)
    expect(downs[0]).toBeGreaterThan(1.5)
    for (let i = 1; i < 5; i++) expect(downs[i] - downs[i - 1]).toBeGreaterThanOrEqual(0.6)
    for (let i = 0; i < 1000 && !told.includes('won'); i++) {
      const ball = nextBall(act)
      if (ball && act.clock >= ball.down) act.input({ kind: 'down', x: ball.hand })
      act.step(0.01, (t) => told.push(t))
    }
    expect(told).toEqual(['good', 'good', 'good', 'good', 'good', 'won'])
    expect(act.balls.every((b) => b.state === 'held')).toBe(true)
  })
})
