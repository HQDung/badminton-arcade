import { describe, expect, it } from 'vitest'
import { createShow, fallTime, inputShow, longestStep, stepShow, type Act, type Input, type Part, type Told } from './show'

// An act that says what the test tells it to say.
function puppet() {
  const begun: [Part, number, number][] = [], levels: (number | undefined)[] = [], inputs: Input[] = [], steps: number[] = []
  let next: Told[] = []
  const act: Act = {
    begin(part, ease, bulbs, level) { begun.push([part, ease, bulbs]); levels.push(level) },
    input(i) { inputs.push(i) },
    step(seconds, tell) {
      steps.push(seconds)
      const now = next
      next = []
      now.forEach(tell)
    },
  }
  return { act, begun, levels, inputs, steps, say: (...told: Told[]) => { next = told } }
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

})

describe('the three levels of an act', () => {
  it('is told to the act, which teaches its own way on each, and none is only a faster one', () => {
    const seen = ([1, 2, 3] as const).map((level) => {
      const p = puppet(), s = createShow(p.act, level)
      stepShow(s, 0.02)
      return [s.level, p.levels[0], p.begun[0], Math.round(p.steps[0] * 1000)]
    })
    expect(seen).toEqual([[1, 1, ['learn', 1, 0], 20], [2, 2, ['learn', 1, 0], 20], [3, 3, ['learn', 1, 0], 20]])
  })
  it('still counts ten bulbs from the first on a higher level, and still helps after three falls', () => {
    const p = puppet(), s = createShow(p.act, 2)
    for (let i = 0; i < 3; i++) { p.say('miss'); stepShow(s, 0.02); run(s, fallTime + 0.1) }
    expect([s.bulbs, p.begun.at(-1)]).toEqual([0, ['learn', 1.3, 0]])
    p.say('bulb', 'bulb', 'bulb')
    stepShow(s, 0.02)
    expect([s.part, s.bulbs, p.begun.at(-1)]).toEqual(['rush', 3, ['rush', 1, 3]])
  })
})
