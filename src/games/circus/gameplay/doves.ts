// The doves: a flock flies out of the hat, and one stroke through all of them brings it back. A raven tears the ribbon.
// Level 2: the whole flock wheels round and round. Level 3: the raven comes after the ribbon as soon
// as it is drawn.
import type { Act, Level, Part } from './show'

export type Bird = { x: number; y: number; dark: boolean; got: boolean; /** Where it circles, how far, and how quickly. */ home: [number, number]; turn: number; at: number }
export type Doves = Act & {
  clock: number
  part: Part
  way: Level
  /** They come out of the hat, fly about, and go back in. */ stage: 'rise' | 'out' | 'back'
  since: number
  birds: Bird[]
  /** How long they stay, or Infinity. */ time: number
  drawing: boolean
  x: number
  y: number
  /** The way of the ribbon, newest last. */ trail: number[]
  /** Which raven was met; -1 when they flew away. */ lost: number | null
}
/** How near the ribbon has to come to a dove, and how near it must not come to a raven. */
export const reach = 0.2, tear = 0.15
const wheelY = 0.24, riseTime = 0.75, backTime = 0.8, circle = 0.07, keySpeed = 1.15, longest = 96
export const start = [0, -0.98] as const

const passes = (b: Bird, x0: number, y0: number, x1: number, y1: number, r: number) => {
  const dx = x1 - x0, dy = y1 - y0, t = Math.max(0, Math.min(1, ((b.x - x0) * dx + (b.y - y0) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(b.x - x0 - dx * t, b.y - y0 - dy * t) < r
}

export function createDoves(seed = 1): Doves {
  let ease = 1, bulbs = 0, n = 0, wayX = 0, wayY = 0, met = -1, turned = 0, wheel = 1
  const chance = () => { const v = Math.sin((seed * 7.13 + ++n) * 127.1) * 43758.5453; return v - Math.floor(v) }
  const loose = () => { act.drawing = false; act.trail = []; for (const b of act.birds) b.got = false }
  function fly() {
    const doves = act.part === 'learn' ? bulbs + 1 : act.part === 'breath' ? 5 : bulbs < 6 ? 3 : 4, ravens = act.way === 3 ? act.part === 'breath' ? 2 : 1 : act.part === 'learn' ? 0 : act.part === 'rush' && bulbs < 6 ? 1 : 2
    const homes: [number, number][] = []
    // Homes lie so far apart that a raven never crosses a dove; a crowded draw is drawn again.
    while (homes.length < doves + ravens) {
      homes.length = 0
      for (let tries = 0; tries < 60 && homes.length < doves + ravens; tries++) {
        const at = [(chance() * 2 - 1) * 0.82, chance() * 1.15 - 0.33] as [number, number]
        // A flock that wheels has to fit into the round it flies.
        if (act.way === 2 && Math.hypot(at[0], at[1] - wheelY) > 0.72) continue
        if (homes.every(([x, y]) => Math.hypot(x - at[0], y - at[1]) > (act.way === 2 ? 0.44 : 0.52))) homes.push(at)
      }
    }
    act.birds = homes.map((home, i) => ({ x: home[0], y: home[1], dark: i >= doves, got: false, home, turn: (i % 2 ? 1 : -1) * (1.1 + chance() * 0.7), at: chance() * 6 }))
    act.time = act.part === 'learn' ? Infinity : (act.part === 'breath' ? 6.5 : 7.5 - 0.35 * (bulbs - 3)) * ease
    act.stage = 'rise'
    act.since = act.clock
    loose()
    wayX = wayY = 0
    met = -1
    turned = 0
    wheel = -wheel
  }
  function place() {
    if (act.way === 2) {
      const a = turned, cos = Math.cos(a), sin = Math.sin(a)
      for (const b of act.birds) { const x = b.home[0], y = b.home[1] - wheelY, own = b.at + act.clock * b.turn; b.x = x * cos - y * sin + Math.cos(own) * 0.03; b.y = wheelY + x * sin + y * cos + Math.sin(own) * 0.03 }
      return
    }
    for (const b of act.birds) { const a = b.at + act.clock * b.turn; b.x = b.home[0] + Math.cos(a) * circle; b.y = b.home[1] + Math.sin(a) * circle }
  }
  /** The ribbon goes on from where it is to here. */
  function lead(x: number, y: number) {
    act.birds.forEach((b, i) => {
      if (met >= 0 || b.got) return
      if (b.dark) { if (passes(b, act.x, act.y, x, y, tear / ease)) met = i } else if (passes(b, act.x, act.y, x, y, reach * ease)) b.got = true
    })
    act.x = x
    act.y = y
    act.trail.push(x, y)
    if (act.trail.length > longest) act.trail.splice(0, act.trail.length - longest)
  }
  const act: Doves = {
    clock: 0, part: 'learn', way: 1, stage: 'rise', since: 0, birds: [], time: Infinity, drawing: false, x: start[0], y: start[1], trail: [], lost: null,
    begin(part, easier, lit, level = 1) {
      Object.assign(act, { clock: 0, part, way: level, x: start[0], y: start[1], lost: null })
      ease = easier
      bulbs = lit
      fly()
      place()
    },
    input({ kind, x, y = 0 }) {
      if (act.stage !== 'out' || met >= 0) return
      if (kind === 'key') {
        // The keys draw one ribbon that begins at the hat.
        wayX = x; wayY = y
        if ((x || y) && !act.drawing) { act.drawing = true; act.x = start[0]; act.y = start[1] }
      } else if (kind === 'down') {
        loose()
        act.drawing = true; act.x = x; act.y = y
        lead(x, y)
      } else if (kind === 'move') { if (act.drawing) lead(x, y) } else if (act.birds.some((b) => !b.dark && !b.got)) loose()
    },
    step(seconds, tell) {
      act.clock += seconds
      if (act.way === 2) turned += wheel * (act.part === 'learn' ? 0.5 : act.part === 'breath' ? 0.95 : 0.65 + 0.03 * (bulbs - 3)) * seconds
      if (act.way === 3 && act.stage === 'out' && act.drawing) act.birds.forEach((b, i) => {
        if (!b.dark || met >= 0) return
        // Straight for the end of the ribbon; the second one a little slower, so that they do not fly as one.
        const dx = act.x - b.x, dy = act.y - b.y, far = Math.hypot(dx, dy) || 1, go = Math.min(far, (act.part === 'learn' ? 0.2 : act.part === 'breath' ? 0.42 : 0.32 + 0.015 * (bulbs - 3)) * (i % 2 ? 1 : 0.8) / ease * seconds)
        b.home[0] += dx / far * go
        b.home[1] += dy / far * go
        if (far < tear / ease && act.trail.length > 6) { if (act.part === 'learn') { loose(); tell('near') } else met = i }
      })
      place()
      const spent = act.clock - act.since
      if (act.stage === 'rise') { if (spent >= riseTime) { act.stage = 'out'; act.since = act.clock } return }
      if (act.stage === 'back') {
        if (spent < backTime) return
        if (act.part === 'breath') { act.since = Infinity; tell('won'); return }
        bulbs++
        fly()
        tell('bulb')
        return
      }
      if (act.drawing && (wayX || wayY)) { const k = keySpeed * seconds / Math.hypot(wayX, wayY); lead(Math.max(-1, Math.min(1, act.x + wayX * k)), Math.max(-1, Math.min(1, act.y + wayY * k))) }
      if (met >= 0) { act.lost = met; met = -1; tell('miss'); return }
      if (act.birds.every((b) => b.dark || b.got)) { act.stage = 'back'; act.since = act.clock; tell('good'); return }
      if (spent >= act.time) { act.lost = -1; tell('miss') }
    },
  }
  fly()
  place()
  return act
}
