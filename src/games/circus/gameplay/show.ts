// The frame every act shares: three levels, each learn or rush, held breath, ten bulbs and falls.
// An act knows nothing of it; it only tells what has just happened.
export type Part = 'learn' | 'rush' | 'breath'
export type Told = 'good' | 'near' | 'miss' | 'bulb' | 'won'
/** `x` runs from -1 at the left edge of the screen to 1 at the right, `y` from the bottom to the top. A key is an arrow,
 *  -1 or 1 along `x` or `y`, or the space bar, 0. `cancel` is a touch the phone took away, which is not letting go. */
export type Input = { kind: 'down' | 'up' | 'move' | 'key' | 'cancel'; x: number; y?: number }
export type Act = {
  /** `ease` widens every margin; `bulbs` are lit already, so the act goes on from there. */
  begin(part: Part, ease: number, bulbs: number): void
  input(i: Input): void
  step(seconds: number, tell: (told: Told) => void): void
}
export type Beat = Told | 'fall' | 'hush'
export type Level = 1 | 2 | 3
export type Show<A extends Act = Act> = {
  act: A
  level: Level
  part: Part
  phase: 'play' | 'fall' | 'won'
  /** Seconds since the phase began. */
  at: number
  bulbs: number
  falls: number
  fallsHere: number
  /** The latest thing worth showing, and how many there have been. */
  beat: Beat | null
  beats: number
}

export const allBulbs = 10, breathFrom = 9, rushFrom = 3
export const fallTime = 2.4, longestStep = 0.05
const helpAfter = 3, helped = 1.3
/** How fast an act's own clock runs on each level, and how wide its margins are. */
export const pace = { 1: 1, 2: 1.2, 3: 1.4 } as const, margin = { 1: 1, 2: 0.85, 3: 0.72 } as const

/** Only the first level is learnt: the others start in the rush, with what an act asks of one who knows it. */
function begin(s: Show): void {
  const ease = margin[s.level] * (s.fallsHere >= helpAfter ? helped : 1)
  if (s.level > 1 && s.part === 'learn') s.act.begin('rush', ease, rushFrom)
  else s.act.begin(s.part, ease, s.bulbs)
}

export function createShow<A extends Act>(act: A, level: Level = 1): Show<A> {
  const s: Show<A> = { act, level, part: 'learn', phase: 'play', at: 0, bulbs: 0, falls: 0, fallsHere: 0, beat: null, beats: 0 }
  begin(s)
  return s
}

function mark(s: Show, beat: Beat) {
  s.beat = beat
  s.beats++
}
function enter(s: Show, phase: Show['phase']) {
  s.phase = phase
  s.at = 0
}

export function stepShow(s: Show, seconds: number): void {
  if (!(seconds > 0)) return
  const dt = Math.min(seconds, longestStep)
  s.at += dt
  if (s.phase === 'won') return
  if (s.phase === 'fall') {
    if (s.at < fallTime) return
    enter(s, 'play')
    begin(s)
    return
  }
  // The next part begins once the act has finished its step.
  let turned = false
  s.act.step(dt * pace[s.level], (told) => {
    if (s.phase !== 'play') return
    if (told === 'miss') {
      s.falls++
      s.fallsHere++
      enter(s, 'fall')
      mark(s, 'fall')
    } else if (told === 'won') {
      if (s.part !== 'breath' || turned) return
      s.bulbs = allBulbs
      enter(s, 'won')
      mark(s, 'won')
    } else if (told === 'bulb') {
      if (s.bulbs >= breathFrom) return
      s.bulbs++
      mark(s, 'bulb')
      if (s.bulbs !== rushFrom && s.bulbs !== breathFrom) return
      s.part = s.bulbs === rushFrom ? 'rush' : 'breath'
      s.fallsHere = 0
      turned = true
      if (s.part === 'breath') mark(s, 'hush')
    } else mark(s, told)
  })
  if (turned && s.phase === 'play') begin(s)
}

export function inputShow(s: Show, i: Input): void {
  if (s.phase === 'play') s.act.input(i)
}
