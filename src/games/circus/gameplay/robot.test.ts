import { describe, expect, it } from 'vitest'
import { createChairs, hangingX, nearWidth, swayOf } from './chairs'
import { createJuggling, nextBall } from './juggling'
import { createPlates } from './plates'
import { createShow, inputShow, stepShow, type Act, type Show } from './show'

/** Plays a whole act; whatever the player decides reaches the act a tenth of a second later. */
function perform<A extends Act>(act: A, decide: (s: Show<A>, send: (x: number, kind?: 'down' | 'move') => void) => void) {
  const s = createShow(act), later: { at: number; x: number; kind: 'down' | 'move' }[] = []
  let time = 0
  while (s.phase !== 'won' && time < 240) {
    if (s.phase === 'play') decide(s, (x, kind = 'down') => later.push({ at: time + 0.1, x, kind }))
    while (later.length && later[0].at <= time) inputShow(s, later.shift()!)
    stepShow(s, 1 / 60)
    time += 1 / 60
  }
  return { s, time }
}

describe('a player who is a tenth of a second late', () => {
  it('passes the juggling', () => {
    const seen = new Set<unknown>()
    const { s, time } = perform(createJuggling(), (show, send) => {
      const ball = nextBall(show.act), key = ball && `${ball.look} ${ball.down} ${show.beats}`
      if (ball && show.act.clock >= ball.down - 0.06 && !seen.has(key)) {
        seen.add(key)
        send(ball.hand)
      }
    })
    expect([s.phase, s.falls <= 2]).toEqual(['won', true])
    expect(time).toBeGreaterThan(30)
    expect(time).toBeLessThan(90)
  })

  it('passes the plates', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const { s, time } = perform(createPlates(seed), (show, send) => {
        const plate = show.act.falling[0]
        if (plate) send(plate.x / 2.5, 'move')
      })
      expect([s.phase, s.falls <= 2]).toEqual(['won', true])
      expect(time).toBeGreaterThan(30)
      expect(time).toBeLessThan(90)
    }
  })

  it('passes the chairs', () => {
    let sent = 0, before = 0
    const { s, time } = perform(createChairs(), (show, send) => {
      const { act } = show, x = hangingX(act) - act.topX
      if (show.part === 'breath') {
        if (Math.abs(swayOf(act)) < 0.004 && Math.abs(before) < 0.004 && act.clock > 1 && act.clock - sent > 0.5) {
          sent = act.clock
          send(0)
        }
        before = swayOf(act)
        return
      }
      if (sent > act.clock) sent = 0
      // Moving inwards and nearly there.
      if (act.ready && Math.abs(x) < nearWidth * 0.6 && Math.abs(x) < Math.abs(before) && act.clock - sent > 0.5) {
        sent = act.clock
        send(0)
      }
      before = x
    })
    expect([s.phase, s.falls <= 2]).toEqual(['won', true])
    expect(time).toBeGreaterThan(25)
    expect(time).toBeLessThan(90)
  })
})
