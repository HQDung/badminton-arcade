import { describe, expect, it } from 'vitest'
import { createChairs, hangingX, nearWidth } from './chairs'
import { createHats, hatX } from './hats'
import { createJuggling, nextBall } from './juggling'
import { createPlates } from './plates'
import { createRope } from './rope'
import { calling, createSeesaw, ways } from './seesaw'
import { createShow, inputShow, stepShow, type Act, type Input, type Show } from './show'
import { createSilks, onWay } from './silks'
import { createSpinning, slotX } from './spinning'
import { createTrapeze, offBeat, ready } from './trapeze'

/** Plays a whole act; whatever the player decides reaches the act a tenth of a second later. */
function perform<A extends Act>(act: A, decide: (s: Show<A>, send: (x: number, kind?: Input['kind'], y?: number) => void) => void) {
  const s = createShow(act), later: ({ at: number } & Input)[] = []
  let time = 0
  while (s.phase !== 'won' && time < 240) {
    if (s.phase === 'play') decide(s, (x, kind = 'down', y = 0) => later.push({ at: time + 0.1, x, y, kind }))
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
      if (sent > act.clock) sent = 0
      // Moving inwards and nearly there.
      if (act.ready && Math.abs(x) < nearWidth * 0.6 && Math.abs(x) < Math.abs(before) && act.clock - sent > 0.5) {
        sent = act.clock
        send(0)
      }
      before = x
    })
    expect([s.phase, s.falls <= 2]).toEqual(['won', true])
    expect(time).toBeGreaterThan(20)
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
      // Seen, and touched half a second later; a hand needs a moment from one plate to the next.
      let busy = 0, clock = 0
      const { s, time } = perform(createSpinning(seed), ({ act }, send) => {
        if (act.clock < clock) busy = 0
        clock = act.clock
        const plate = act.plates.filter(({ asks }) => asks).sort((a, b) => a.left - b.left)[0]
        if (!plate || act.clock < busy || plate.left > 0.85) return
        send(slotX(plate.slot))
        busy = act.clock + 0.35
      })
      expect([seed, s.phase, s.falls <= 2]).toEqual([seed, 'won', true])
      expect(time).toBeGreaterThan(22)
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

  it('passes the trapeze', () => {
    let held = false
    const { s, time } = perform(createTrapeze(), ({ act }, send) => {
      if (act.phase !== 'swing' || act.at < 0.05) { held = false; return }
      if (!held) { held = true; send(0) }
      else if (ready(act) && offBeat(act) > -0.1 && offBeat(act) < -0.08) send(0, 'up')
    })
    expect([s.phase, s.falls <= 2]).toEqual(['won', true])
    expect(time).toBeGreaterThan(25)
    expect(time).toBeLessThan(90)
  })

  it('passes the silks', () => {
    for (const seed of [1, 2, 3]) {
      let figure = -1, at = 0
      const spot: [number, number] = [0, 0]
      const { s, time } = perform(createSilks(seed), ({ act }, send) => {
        if (act.figure !== figure || act.gone === 0) { if (act.figure !== figure) at = -0.35; figure = act.figure; onWay(act, 0, spot); send(spot[0], 'down', spot[1]) }
        at = Math.min(act.long, act.gone + 0.3, at + 0.95 / 60)
        onWay(act, Math.max(0, at), spot)
        // No hand draws quite on the line.
        send(spot[0] + Math.sin(act.clock * 5) * 0.06, 'move', spot[1] + Math.cos(act.clock * 4) * 0.06)
      })
      expect([seed, s.phase, s.falls <= 2]).toEqual([seed, 'won', true])
      expect(time).toBeGreaterThan(20)
      expect(time).toBeLessThan(90)
    }
  })

  it('passes the seesaw', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      let since = 0, before = -1
      const { s, time } = perform(createSeesaw(seed), ({ act }, send) => {
        const way = calling(act)
        if (way !== before) { before = way; since = act.clock }
        // Seen, understood and swiped a good third of a second later.
        if (way < 0 || Math.abs(act.clock - since - 0.35) > 1 / 119) return
        send(0, 'down'); send(ways[way][0] * 0.2, 'move', ways[way][1] * 0.2); send(0, 'up')
      })
      expect([seed, s.phase, s.falls <= 2]).toEqual([seed, 'won', true])
      expect(time).toBeGreaterThan(25)
      expect(time).toBeLessThan(90)
    }
  })
})
