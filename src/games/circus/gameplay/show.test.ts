import { describe, expect, it } from 'vitest'
import { createShow, fallTime, inputShow, longestStep, starsOf, stepShow, type Act, type Input, type Part, type Told } from './show'

// An act that says what the test tells it to say.
function puppet() {
  const begun: [Part, number, number][] = [], inputs: Input[] = [], steps: number[] = []
  let next: Told[] = []
  const act: Act = {
    begin(part, ease, bulbs) { begun.push([part, ease, bulbs]) },
    input(i) { inputs.push(i) },
    step(seconds, tell) {
      steps.push(seconds)
      const now = next
      next = []
      now.forEach(tell)
    },
  }
  return { act, begun, inputs, steps, say: (...told: Told[]) => { next = told } }
}
function run(show: ReturnType<typeof createShow>, seconds: number) {
  for (let t = 0; t < seconds; t += 0.02) stepShow(show, 0.02)
}

describe('the frame every act shares', () => {
  it('goes from learning to the rush after 3 bulbs and to the breath after 9', () => {
    const p = puppet(), s = createShow(p.act)
    expect(p.begun).toEqual([['learn', 1, 0]])
    p.say('bulb', 'bulb')
    stepShow(s, 0.02)
    expect([s.part, s.bulbs]).toEqual(['learn', 2])
    p.say('bulb')
    stepShow(s, 0.02)
    expect([s.part, s.bulbs]).toEqual(['rush', 3])
    for (let i = 0; i < 6; i++) {
      p.say('bulb')
      stepShow(s, 0.02)
    }
    expect([s.part, s.bulbs, s.beat]).toEqual(['breath', 9, 'hush'])
    expect(p.begun.map(([part]) => part)).toEqual(['learn', 'rush', 'breath'])
  })

  it('lights the tenth bulb only for the breath', () => {
    const p = puppet(), s = createShow(p.act)
    p.say('won')
    stepShow(s, 0.02)
    expect(s.phase).toBe('play')
    for (let i = 0; i < 9; i++) {
      p.say('bulb')
      stepShow(s, 0.02)
    }
    p.say('bulb')
    stepShow(s, 0.02)
    expect(s.bulbs).toBe(9)
    p.say('won')
    stepShow(s, 0.02)
    expect([s.phase, s.bulbs, s.beat]).toEqual(['won', 10, 'won'])
    p.say('miss')
    run(s, 1)
    expect([s.phase, s.falls]).toEqual(['won', 0])
  })

  it('starts the same part again after a fall and keeps the bulbs that are lit', () => {
    const p = puppet(), s = createShow(p.act)
    for (let i = 0; i < 5; i++) {
      p.say('bulb')
      stepShow(s, 0.02)
    }
    p.say('miss', 'bulb')
    stepShow(s, 0.02)
    expect([s.phase, s.falls, s.bulbs, s.beat]).toEqual(['fall', 1, 5, 'fall'])
    inputShow(s, { kind: 'down', x: 1 })
    expect(p.inputs).toEqual([])
    run(s, fallTime + 0.1)
    expect(s.phase).toBe('play')
    expect(p.begun.at(-1)).toEqual(['rush', 1, 5])
    inputShow(s, { kind: 'down', x: 1 })
    expect(p.inputs).toHaveLength(1)
  })

  it('makes a part easier after three falls in it, and only that part', () => {
    const p = puppet(), s = createShow(p.act)
    for (let i = 0; i < 3; i++) {
      p.say('miss')
      stepShow(s, 0.02)
      run(s, fallTime + 0.1)
    }
    expect(p.begun.map(([, ease]) => ease)).toEqual([1, 1, 1, 1.3])
    for (let i = 0; i < 3; i++) {
      p.say('bulb')
      stepShow(s, 0.02)
    }
    expect(p.begun.at(-1)).toEqual(['rush', 1, 3])
  })

  it('cuts a long pause short instead of letting the act run through it', () => {
    const p = puppet(), s = createShow(p.act)
    stepShow(s, 4)
    stepShow(s, NaN)
    stepShow(s, -1)
    expect(p.steps).toEqual([longestStep])
  })

  it('gives three stars for no fall, two for up to two, one beyond', () => {
    expect([0, 1, 2, 3, 9].map(starsOf)).toEqual([3, 2, 2, 1, 1])
  })
})
