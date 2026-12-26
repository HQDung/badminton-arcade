// The rules of the grand show.
import { describe, expect, it } from 'vitest'
import { actIds, nights } from '../save/circusSave'
import { createGala, galaStars, programme, type Turn } from './gala'
import { createShow, inputShow, stepShow, type Act, type Told } from './show'

const dt = 1 / 60
/** An act that does as it is told, and remembers what it heard. */
const puppet = () => { const heard: string[] = []; let next: Told | null = null; const act: Act = { begin(part, ease, bulbs) { heard.push(`${part} ${ease} ${bulbs}`) }, input({ kind }) { heard.push(kind) }, step(_, tell) { if (next) { const told = next; next = null; tell(told) } } }; return { act, heard, say(told: Told) { next = told } } }
const evening = () => {
  const made: ReturnType<typeof puppet>[][] = programme.map(() => [])
  const turns: Turn[] = programme.map((id, i) => ({ id, make: () => { const one = puppet(); made[i].push(one); return one.act } }))
  const gala = createGala(turns), show = createShow(gala)
  const run = (seconds: number) => { for (let t = 0; t < seconds; t += dt) stepShow(show, dt) }
  return { gala, show, made, run, now: () => made[gala.index].at(-1)! }
}

describe('the grand show', () => {
  it('has ten acts from every night, and asks for a new one each time', () => {
    expect(new Set(programme).size).toBe(10)
    for (const id of programme) expect(actIds).toContain(id)
    expect(nights.slice(0, 7).every((acts) => acts.some((id) => (programme as readonly string[]).includes(id)))).toBe(true)
  })
  it('waits until the things of an act stand in the ring', () => {
    const { gala, now, run } = evening()
    now().say('won'); run(5)
    expect(gala.stage).toBe('change')
    gala.staged = 0; run(0.1)
    expect(gala.stage).toBe('cheer')
  })
  it('plays the held breath of each, lights a bulb for it, and is won after the tenth', () => {
    const { gala, show, now, run } = evening()
    for (let i = 0; i < 10; i++) {
      expect(gala.index).toBe(i)
      expect(now().heard.at(-1)).toBe('breath 1 9')
      gala.staged = i; run(0.1)
      expect(gala.stage).toBe('play')
      now().say('won'); run(0.1)
      expect(show.bulbs).toBe(i + 1)
      if (i < 9) { expect(gala.index).toBe(i); run(2) }
    }
    expect(show.phase).toBe('won')
    expect(show.falls).toBe(0)
  })
  it('does only the act again in which one slipped, a little easier after three times', () => {
    const { gala, show, now, run } = evening()
    for (let i = 0; i < 4; i++) { gala.staged = i; run(0.1); now().say('won'); run(2) }
    gala.staged = 4; run(0.1)
    for (let k = 0; k < 3; k++) { now().say('miss'); run(0.1); expect(show.phase).toBe('fall'); run(3); expect([gala.index, gala.stage, show.bulbs]).toEqual([4, 'play', 4]) }
    expect(now().heard.at(-1)).toBe('breath 1.3 9')
  })
  it('takes no touch between two acts', () => {
    const { gala, show, now, run } = evening()
    inputShow(show, { kind: 'down', x: 0 })
    expect(now().heard).not.toContain('down')
    gala.staged = 0; run(0.1); inputShow(show, { kind: 'down', x: 0 })
    expect(now().heard).toContain('down')
  })
  it('gives three stars for up to two slips, and two for up to six', () => { expect([0, 2, 3, 6, 7].map(galaStars)).toEqual([3, 3, 2, 2, 1]) })
})
