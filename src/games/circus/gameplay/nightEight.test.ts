// The rules of the eighth night: the doves, the wilful mirror, and the ostriches.
import { describe, expect, it } from 'vitest'
import { createDoves, type Doves } from './doves'
import { createMirror, slotAt, slots, type Mirror } from './mirror'
import { createOstrich, laneAt, type Ostrich } from './ostrich'
import { createShow, inputShow, stepShow, type Act, type Input, type Show, type Told } from './show'

const dt = 1 / 60
/** Whatever the player decides reaches the act a tenth of a second later. */
function perform<A extends Act>(act: A, decide: (s: Show<A>, send: (input: Input) => void) => void, most = 170) {
  const s = createShow(act), later: { at: number; input: Input }[] = []
  let time = 0
  while (s.phase !== 'won' && time < most) {
    if (s.phase === 'play') decide(s, (input) => later.push({ at: time + 0.1, input }))
    while (later.length && later[0].at <= time) inputShow(s, later.shift()!.input)
    stepShow(s, dt); time += dt
  }
  return { s, time }
}
const heard = (act: Act, seconds: number) => { const all: Told[] = []; for (let i = 0; i < seconds * 60; i++) act.step(dt, (t) => all.push(t)); return all }
const fine = ({ s, time }: { s: Show; time: number }) => { expect(s.phase).toBe('won'); expect(s.falls).toBe(0); expect(time).toBeGreaterThan(20); expect(time).toBeLessThan(120) }
const until = (act: Act, there: () => boolean) => { for (let i = 0; i < 3000 && !there(); i++) act.step(dt, () => {}); expect(there()).toBe(true) }

describe('the doves', () => {
  /** Draws from dove to dove, a little at a time, and round every raven. */
  const draw = (speed = 2.4) => {
    let on = false, x = 0, y = -0.98, last = -1
    return ({ act }: Show<Doves>, send: (input: Input) => void) => {
      if (act.stage !== 'out' || act.clock < last) { on = false; x = 0; y = -0.98 }
      last = act.clock
      if (act.stage !== 'out') return
      const left = act.birds.filter((b) => !b.dark && !b.got)
      if (!left.length) return
      const to = left.reduce((best, b) => Math.hypot(b.x - x, b.y - y) < Math.hypot(best.x - x, best.y - y) ? b : best)
      // Where a raven stands in the way, first to a point beside it, on the side that is shorter.
      let tx = to.x, ty = to.y
      for (const b of act.birds) if (b.dark) {
        const lx = tx - x, ly = ty - y, t = Math.max(0, Math.min(1, ((b.x - x) * lx + (b.y - y) * ly) / (lx * lx + ly * ly || 1)))
        if (Math.hypot(b.x - x - lx * t, b.y - y - ly * t) >= 0.3 || t <= 0) continue
        const far = Math.hypot(lx, ly) || 1, beside = [-1, 1].map((k) => [b.x - ly / far * 0.42 * k, b.y + lx / far * 0.42 * k]).filter(([px, py]) => Math.abs(px) <= 1 && Math.abs(py) <= 1)
        ;[tx, ty] = beside.sort((a, c) => Math.hypot(a[0] - x, a[1] - y) + Math.hypot(to.x - a[0], to.y - a[1]) - Math.hypot(c[0] - x, c[1] - y) - Math.hypot(to.x - c[0], to.y - c[1]))[0] ?? [tx, ty]
      }
      const far = Math.hypot(tx - x, ty - y) || 1
      let dx = (tx - x) / far, dy = (ty - y) / far
      for (const b of act.birds) if (b.dark) {
        const ax = x - b.x, ay = y - b.y, near = Math.hypot(ax, ay) || 1
        if (near < 0.27) { dx += ax / near * (0.27 - near) * 14; dy += ay / near * (0.27 - near) * 14 }
      }
      const long = Math.hypot(dx, dy) || 1, go = Math.min(far, speed * dt)
      x = Math.max(-1, Math.min(1, x + dx / long * go)); y = Math.max(-1, Math.min(1, y + dy / long * go))
      send({ kind: on ? 'move' : 'down', x, y }); on = true
    }
  }
  const birdsOf = (part: 'learn' | 'rush' | 'breath', bulbs: number, seed = 3) => { const act = createDoves(seed); act.begin(part, 1, bulbs); until(act, () => act.stage === 'out'); return act }
  const through = (act: Doves, which = act.birds.filter((b) => !b.dark)) => { which.forEach((b, i) => act.input({ kind: i ? 'move' : 'down', x: b.x, y: b.y })) }

  it('gathers a whole flock in one stroke, however quick, and lights a bulb once they are in the hat', () => {
    const act = birdsOf('learn', 2)
    const [a, b] = [Math.min(...act.birds.map((d) => d.x)) - 0.2, Math.max(...act.birds.map((d) => d.x)) + 0.2]
    through(act)
    expect(b).toBeGreaterThan(a)
    expect(act.birds.every((d) => d.got)).toBe(true)
    expect(heard(act, 2)).toEqual(['good', 'bulb'])
  })
  it('sets them free again when the finger is lifted too soon', () => {
    const act = birdsOf('rush', 4), doves = act.birds.filter((b) => !b.dark)
    through(act, doves.slice(0, 1))
    expect(doves[0].got).toBe(true)
    act.input({ kind: 'up', x: 0, y: 0 })
    expect(act.birds.some((b) => b.got)).toBe(false)
    expect(heard(act, 0.3)).toEqual([])
    expect(act.stage).toBe('out')
  })
  it('falls when the ribbon meets a raven, also between two moves of the finger', () => {
    const act = birdsOf('rush', 5), raven = act.birds.find((b) => b.dark)!
    act.input({ kind: 'down', x: raven.x - 0.5, y: raven.y })
    act.input({ kind: 'move', x: raven.x + 0.5, y: raven.y })
    expect(heard(act, 0.2)).toEqual(['miss'])
    expect(act.lost).not.toBeNull()
  })
  it('waits as long as it takes while it is learnt, and flies away later on', () => {
    expect(heard(birdsOf('learn', 0), 40)).toEqual([])
    expect(heard(birdsOf('rush', 3), 30)[0]).toBe('miss')
  })
  it('never lets a raven fly where a dove is, and has more of both towards the end', () => {
    for (let seed = 1; seed < 40; seed++) for (const bulbs of [3, 6, 8, 9]) {
      const act = birdsOf(bulbs === 9 ? 'breath' : 'rush', bulbs, seed)
      for (let i = 0; i < 300 && act.stage === 'out'; i++) {
        act.step(dt, () => {})
        for (const a of act.birds) for (const b of act.birds) if (a.dark && !b.dark) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(0.36)
        for (const a of act.birds) { expect(Math.abs(a.x)).toBeLessThan(1); expect(Math.abs(a.y)).toBeLessThan(1) }
      }
    }
    const many = (part: 'learn' | 'rush' | 'breath', bulbs: number) => { const { birds } = birdsOf(part, bulbs); return [birds.filter((b) => !b.dark).length, birds.filter((b) => b.dark).length] }
    expect(many('learn', 0)).toEqual([1, 0]); expect(many('learn', 2)).toEqual([3, 0])
    expect(many('rush', 3)).toEqual([3, 1]); expect(many('rush', 8)).toEqual([4, 2]); expect(many('breath', 9)).toEqual([5, 2])
  })
  it('can be drawn with the arrow keys as well', () => {
    const act = birdsOf('learn', 0), [dove] = act.birds
    for (let i = 0; i < 900 && !dove.got; i++) { act.input({ kind: 'key', x: Math.sign(Math.round((dove.x - act.x) * 8)), y: Math.sign(Math.round((dove.y - act.y) * 8)) }); act.step(dt, () => {}) }
    expect(dove.got).toBe(true)
  })
  it('can be passed by drawing round the ravens, and not by scribbling', () => {
    for (const seed of [1, 2, 3, 4]) fine(perform(createDoves(seed), draw()))
    let n = 0
    expect(perform(createDoves(2), (_, send) => { n++; send({ kind: n === 1 ? 'down' : 'move', x: Math.sin(n * 0.23), y: Math.cos(n * 0.31) }) }).s.phase).not.toBe('won')
  })
})

describe('the wilful mirror', () => {
  const ready = (part: 'learn' | 'rush' | 'breath', bulbs: number, seed = 2) => { const act = createMirror(seed); act.begin(part, 1, bulbs); until(act, () => act.stage === 'dress'); return act }
  const wrong = (act: Mirror) => act.want.map((w, i) => w === act.wear[i] ? -1 : i).filter((i) => i >= 0)
  it('changes what is touched: the hat, the face or the coat', () => {
    slots.forEach((y, i) => {
      const act = ready('rush', 3), before = [...act.wear]
      act.input({ kind: 'down', x: 0.3, y })
      expect(slotAt(y)).toBe(i)
      expect(act.wear.map((w, k) => w !== before[k])).toEqual([0, 1, 2].map((k) => k === i))
    })
    for (const [y, i] of [[1, 0], [0, 1], [-1, 2]] as const) { const act = ready('rush', 3), before = act.wear[i]; act.input({ kind: 'key', x: 0, y }); expect(act.wear[i]).not.toBe(before) }
  })
  it('comes round to every piece, so that one tap too many is never the end', () => {
    const act = ready('rush', 3), seen = new Set<number>()
    for (let i = 0; i < 4; i++) { act.input({ kind: 'down', x: 0, y: slots[0] }); seen.add(act.wear[0]) }
    expect(seen.size).toBe(4)
  })
  it('lights a bulb once both look the same', () => {
    const act = ready('learn', 0)
    expect(wrong(act)).toHaveLength(1)
    while (wrong(act).length) act.input({ kind: 'down', x: 0, y: slots[wrong(act)[0]] })
    expect(heard(act, 1.2)).toEqual(['good', 'bulb'])
    expect(wrong(ready('learn', 1))).toHaveLength(2)
    for (let seed = 1; seed < 30; seed++) expect(wrong(ready('rush', 5, seed))).toHaveLength(3)
  })
  it('waits while it is learnt, and runs out later on, sooner each time', () => {
    expect(heard(ready('learn', 1), 40)).toEqual([])
    expect(heard(ready('rush', 3), 30)[0]).toBe('miss')
    expect(ready('rush', 8).time).toBeLessThan(ready('rush', 3).time)
  })
  it('can be passed by looking, and not by hammering on one place or on all in turn', () => {
    const look = (every: number) => { let wait = 0, clock = 0; return ({ act }: Show<Mirror>, send: (input: Input) => void) => { if (act.clock < clock) wait = 0.4; clock = act.clock; if (act.stage !== 'dress') { wait = 0.45; return } wait -= dt; const [i] = wrong(act); if (wait < 0 && i !== undefined) { wait = every; send({ kind: 'down', x: 0, y: slots[i] }) } } }
    for (const seed of [1, 2, 3]) fine(perform(createMirror(seed), look(0.3)))
    let n = 0
    expect(perform(createMirror(3), (_, send) => { if (n++ % 9 === 0) send({ kind: 'down', x: 0, y: slots[0] }) }).s.phase).not.toBe('won')
  })
})

describe('the ostriches', () => {
  const free = (act: Ostrich) => [0, 1, 2].filter((i) => !act.red.includes(i))
  it('leaps to the ostrich that is touched, and hops where it stands', () => {
    const act = createOstrich(1)
    act.begin('rush', 1, 3)
    act.input({ kind: 'down', x: laneAt(2) }); heard(act, 0.5)
    expect(act.lane).toBe(2); expect(act.x).toBeCloseTo(laneAt(2), 5)
    const hops = act.hops
    act.input({ kind: 'down', x: laneAt(2) })
    expect(act.lane).toBe(2); expect(act.hops).toBe(hops + 1)
    act.input({ kind: 'key', x: -1 }); heard(act, 0.5)
    expect(act.lane).toBe(1)
  })
  it('always warns where the rider stands, long enough to leave, and always leaves a way out', () => {
    for (let seed = 1; seed < 40; seed++) for (const [part, bulbs, red] of [['learn', 0, 1], ['rush', 3, 2], ['rush', 8, 2], ['breath', 9, 2]] as const) {
      const act = createOstrich(seed)
      act.begin(part, 1, bulbs)
      until(act, () => act.red.length > 0)
      expect(act.red).toHaveLength(red); expect(act.red).toContain(act.lane); expect(free(act).length).toBeGreaterThan(0)
      expect(act.lands - act.clock).toBeGreaterThan(0.68)
    }
  })
  it('lets the pie hit whoever stays, and says how close it was for whoever leaves late', () => {
    const stay = createOstrich(2)
    stay.begin('rush', 1, 3)
    expect(heard(stay, 6)[0]).toBe('miss')
    const late = createOstrich(2)
    late.begin('rush', 1, 3)
    until(late, () => late.red.length > 0 && late.lands - late.clock < 0.24)
    late.input({ kind: 'down', x: laneAt(free(late)[0]) })
    expect(heard(late, 0.4)[0]).toBe('near')
  })
  it('does not take a bulb from whoever is hit while it is learnt', () => {
    const act = createOstrich(2)
    act.begin('learn', 1, 0)
    const told = heard(act, 12)
    expect(told).toContain('near'); expect(told).not.toContain('miss'); expect(told).not.toContain('bulb')
  })
  it('can be passed by leaving the red light, and not by hopping about', () => {
    const away = () => { let sent = -1; return ({ act }: Show<Ostrich>, send: (input: Input) => void) => { if (act.red.includes(act.lane) && act.lands !== sent && act.clock > act.lands - act.warned + 0.22) { sent = act.lands; send({ kind: 'down', x: laneAt(free(act)[0]) }) } } }
    for (const seed of [1, 2, 3]) fine(perform(createOstrich(seed), away()))
    let n = 0
    expect(perform(createOstrich(2), (_, send) => { if (n++ % 25 === 0) send({ kind: 'down', x: laneAt(n % 3) }) }).s.phase).not.toBe('won')
  })
})
