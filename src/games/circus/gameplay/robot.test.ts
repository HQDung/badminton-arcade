import { describe, expect, it } from 'vitest'
import { createChairs, hangingX, nearWidth, swayOf } from './chairs'
import { createHats, hatX } from './hats'
import { createJuggling, nextBall } from './juggling'
import { createPlates } from './plates'
import { createRope } from './rope'
import { createShow, inputShow, stepShow, type Act, type Input, type Show } from './show'
import { createSpinning, reelFrom, slotX, wobbleAt } from './spinning'

/** Plays a whole act; whatever the player decides reaches the act a tenth of a second later. */
function perform<A extends Act>(act: A, decide: (s: Show<A>, send: (x: number, kind?: Input['kind']) => void) => void) {
  const s = createShow(act), later: { at: number; x: number; kind: Input['kind'] }[] = []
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

  it('passes the rope', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const { s, time } = perform(createRope(seed), ({ act }, send) => send(-act.tilt * 1.2, 'move'))
      expect([seed, s.phase, s.falls <= 2]).toEqual([seed, 'won', true])
      expect(time).toBeGreaterThan(30)
      expect(time).toBeLessThan(90)
    }
  })

  it('passes the plates on their sticks', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      // A stroke takes a hand a third of a second, there and back to the next one.
      let busy = 0, clock = 0
      const { s, time } = perform(createSpinning(seed), ({ act, part }, send) => {
        if (act.clock < clock) busy = 0
        clock = act.clock
        if (act.clock < busy) return
        if (part === 'breath') {
          if (act.clock < reelFrom + 0.3) return
          send(-1.05, 'down')
          for (let x = -1; x <= 1.06; x += 0.05) send(x, 'move')
          busy = 1e9
          return
        }
        const plate = act.plates.reduce((a, b) => b.spin * b.life < a.spin * a.life ? b : a)
        if (plate.spin > wobbleAt) return
        const x = slotX(plate.slot)
        send(x - 0.08, 'down'); send(x + 0.08, 'move'); send(x + 0.08, 'up')
        busy = act.clock + 0.35
      })
      expect([seed, s.phase, s.falls <= 2]).toEqual([seed, 'won', true])
      expect(time).toBeGreaterThan(30)
      expect(time).toBeLessThan(90)
    }
  })

  it('passes the hats', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const { s, time } = perform(createHats(seed), ({ act }, send) => {
        if (act.stage === 'choose' && act.clock - act.since > 0.4 && act.clock - act.since < 0.42) send(hatX(act, act.flower))
      })
      expect([seed, s.phase, s.falls]).toEqual([seed, 'won', 0])
      expect(time).toBeGreaterThan(30)
      expect(time).toBeLessThan(90)
    }
  })
})
