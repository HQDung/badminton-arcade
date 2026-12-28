// Every act can be won on every one of its levels, by a player who is a tenth of a second late.
import { describe, expect, it } from 'vitest'
import { dt, late, players, type Player } from './players'
import { createShow, inputShow, stepShow, type Act, type Input, type Level } from './show'
import { wanted, type Hoops } from './hoops'
import { swayAt, type Silks } from './silks'

function perform<A extends Act>(act: A, player: Player<A>, level: Level) {
  const s = createShow(act, level), later: ({ at: number } & Input)[] = []
  let time = 0
  while (s.phase !== 'won' && time < 300) {
    if (s.phase === 'play') player(s.act, (x, kind = 'down', y = 0) => later.push({ at: time + late, x, y, kind }), s)
    else later.length = 0
    while (later.length && later[0].at <= time) inputShow(s, later.shift()!)
    stepShow(s, dt)
    time += dt
  }
  return s
}

/** Everything an act holds, but for the name of its level. */
const looks = (act: Act) => JSON.stringify(act, (key, value) => key === 'way' || key === 'mode' ? undefined : value)
/** Where the way of light sways to, and which ring is asked for, is worked out as it is needed. */
const swayed = (act: Act) => 'sight' in act ? swayAt(act as Silks, -0.5) : 'song' in act ? wanted(act as Hoops) : 0
/** Juggling differs only in the path through the air, which the view draws. */
const done = ['plates', 'chairs', 'rope', 'spinning', 'hats', 'silks', 'seesaw', 'chest', 'globe', 'hoops', 'monkey', 'elephant', 'lady', 'wheel', 'cannon', 'penguins', 'seals', 'lion', 'strong']

describe('the three levels', () => {
  for (const [id, { make, player }] of Object.entries(players).filter(([id]) => done.includes(id))) {
    it(`of ${id} are three ways to play, from the first seconds`, () => {
      const seen = ([1, 2, 3] as const).map((level) => {
        const s = createShow(make(), level)
        let all = ''
        // The same hand on each, while all three are as slow and as gentle as one another.
        const hand = player()
        for (let i = 0; i < 60 * 8 && s.phase === 'play'; i++) { hand(s.act, (x, kind = 'down', y = 0) => inputShow(s, { x, y, kind }), s); stepShow(s, dt); if (i % 30 === 0) all += looks(s.act) + swayed(s.act) }
        return all
      })
      expect(new Set(seen).size).toBe(3)
    })
  }
  for (const [id, { make, player }] of Object.entries(players)) {
    it(`of ${id} can all be won`, () => {
      expect(([1, 2, 3] as const).map((level) => { const s = perform(make(), player(), level); return `${level} ${s.phase} ${s.bulbs}${s.falls > 4 ? ` after ${s.falls} falls` : ''}` })).toEqual(['1 won 10', '2 won 10', '3 won 10'])
    })
  }
})
