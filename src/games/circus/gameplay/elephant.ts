// The elephant and the fire: the finger leads the water, and a torch goes out when the water stays on it.
// Level 2: the torches hop about, and the water has to stay with them. Level 3: doves sit between
// the torches and must stay dry: the water runs only while the finger is down.
import type { Act, Level, Part } from './show'

export type Fire = { /** Where it stands, -1 to 1. */ x: number; /** 1 burning, 0 out. */ heat: number; /** What is left before it bursts, 1 to 0. */ left: number; /** Level 2: how quickly it hops along, more than 0 to the right. */ speed: number }
export type Elephant = Act & {
  clock: number
  part: Part
  way: Level
  /** The water is running. */ flows: boolean
  /** Level 3: who sits between the torches, and since when each is wet, -1 while dry. */ birds: { x: number; wet: number }[]
  fires: Fire[]
  /** Where the water falls, and where the finger wants it. */ aim: number
  goal: number
  /** The torch the water is on, or -1. */ on: number
  /** Seconds since the last torch of this turn went out, or -1. */ calm: number
  /** The finger has led the water. */ led: boolean
  lost: number | null
}
/** How far from a torch the water still reaches it. */
export const reach = 0.19
/** How near the water may come to a dove. */
const splash = 0.13
const soak = 0.65, rest = 0.7, keySpeed = 1.7
const spots = [-0.92, -0.46, 0, 0.46, 0.92] as const

export function createElephant(seed = 1): Elephant {
  let ease = 1, bulbs = 0, n = 0, turning = 0, scared = false
  const chance = () => { const v = Math.sin((seed * 4.19 + ++n) * 127.1) * 43758.5453; return v - Math.floor(v) }
  const light = () => {
    const many = act.part === 'learn' ? 1 : act.part === 'breath' ? 4 : bulbs < 6 ? 2 : 3
    // Never under the water already.
    const free = spots.filter((x) => many > 2 || Math.abs(x - act.aim) > 0.4)
    act.fires = []
    for (let i = 0; i < many; i++) act.fires.push({ x: free.splice(Math.floor(chance() * free.length), 1)[0], heat: 1, left: 1 - (act.part === 'learn' ? 0 : i * 0.06), speed: act.way === 2 ? (chance() < 0.5 ? -1 : 1) * (act.part === 'learn' ? 0.3 : 0.38 + 0.02 * (bulbs - 3) + chance() * 0.12) : 0 })
    // Whatever place is free beside a torch has a dove on it.
    act.birds = act.way === 3 ? spots.filter((x) => act.fires.every((fire) => fire.x !== x)).filter((x) => act.fires.some((fire) => Math.abs(fire.x - x) < 0.5)).map((x) => ({ x, wet: -1 })) : []
    act.calm = -1
    act.on = -1
    scared = false
  }
  const act: Elephant = {
    clock: 0, part: 'learn', way: 1, flows: true, birds: [], fires: [], aim: 0, goal: 0, on: -1, calm: -1, led: false, lost: null,
    begin(part, easier, lit, level = 1) {
      Object.assign(act, { clock: 0, part, way: level, flows: level !== 3, lost: null, led: false })
      ease = easier
      bulbs = lit
      turning = 0
      light()
    },
    input({ kind, x, y = 0 }) {
      if (kind === 'key') { turning = x; if (act.way === 3) act.flows = y > 0; if (x) act.led = true; return }
      if (act.way === 3 && kind !== 'move') act.flows = kind === 'down'
      if (kind === 'up' || kind === 'cancel') return
      turning = 0
      act.led = true
      act.goal = Math.max(-1, Math.min(1, x))
      // Dry, the trunk is where the finger is before the first drop falls.
      if (act.way === 3 && kind === 'down') act.aim = act.goal
    },
    step(seconds, tell) {
      act.clock += seconds
      if (turning) act.goal = Math.max(-1, Math.min(1, act.goal + turning * keySpeed * seconds))
      act.aim += (act.goal - act.aim) * (1 - Math.exp(-seconds * 11))
      for (const fire of act.fires) if (fire.speed && fire.heat > 0) { fire.x += fire.speed * seconds; if (Math.abs(fire.x) > 0.92) { fire.x = Math.sign(fire.x) * 0.92; fire.speed = -Math.sign(fire.x) * Math.abs(fire.speed) } }
      if (act.calm >= 0) {
        act.calm += seconds
        if (act.calm < rest) return
        if (act.part === 'breath') { tell('won'); return }
        bulbs++
        light()
        tell('bulb')
        return
      }
      if (act.flows) for (const bird of act.birds) if (bird.wet < 0 && Math.abs(bird.x - act.aim) < splash / ease) {
        bird.wet = act.clock
        if (act.part !== 'learn') { act.lost = -1; tell('miss'); return }
        tell('near')
      }
      act.on = !act.flows ? -1 : act.fires.findIndex(({ x, heat }) => heat > 0 && Math.abs(x - act.aim) < reach * ease)
      // How long one has for each torch.
      const time = (act.part === 'breath' ? 2 : 2.7 - 0.1 * (bulbs - 3)) * act.fires.length * ease
      for (let i = 0; i < act.fires.length; i++) {
        const fire = act.fires[i]
        if (fire.heat <= 0) continue
        if (i === act.on) {
          fire.heat = Math.max(0, fire.heat - seconds / soak)
          if (fire.heat === 0) tell('good')
          continue
        }
        fire.heat = Math.min(1, fire.heat + seconds * 0.2)
        if (act.part === 'learn') continue
        fire.left -= seconds / time
        if (fire.left < 0.25 && !scared) { scared = true; tell('near') }
        if (fire.left <= 0) { fire.left = 0; act.lost = i; tell('miss'); return }
      }
      if (act.fires.every(({ heat }) => heat === 0)) { act.calm = 0; act.on = -1 }
    },
  }
  light()
  return act
}
