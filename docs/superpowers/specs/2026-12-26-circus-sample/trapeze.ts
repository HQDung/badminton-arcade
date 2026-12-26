// The rules of the flying trapeze: hold to swing, let go on the beat to fly, take the partner's hand after the somersault.
// Pure numbers: no Babylon, no DOM, no clock of its own.
export type Section = 'learn' | 'rush' | 'breath'
export type Phase = 'swing' | 'flight' | 'somersault' | 'fall' | 'won'
export type Beat = 'good' | 'near' | 'fall' | 'hush' | 'won'
export type Trapeze = {
  section: Section
  phase: Phase
  /** Seconds since `phase` began. */ at: number
  /** The bar in hand: -1 left, 1 right. */ side: -1 | 1
  held: boolean
  /** How high the swing goes, 0 to 1. */ swing: number
  bulbs: number
  falls: number
  /** Falls in this part only. */ fallsHere: number
  /** What has just happened. `beats` counts them, so that a reader misses none. */ beat: Beat | null
  beats: number
}

export const flightTime = 0.7
export const somersaultTime = 1.3
export const fallTime = 2.4
export const longestStep = 0.05
/** The widest swing in radians: the bars come near each other and never cross. */
const widest = 0.72
const enoughSwing = 0.8
const beatWidth = 0.32
const learnBulbs = 3
const rushBulbs = 9
/** Sums of small steps never land exactly on the edge of the beat. */
const hair = 1e-6

export function createTrapeze(): Trapeze {
  return { section: 'learn', phase: 'swing', at: 0, side: -1, held: false, swing: 0, bulbs: 0, falls: 0, fallsHere: 0, beat: null, beats: 0 }
}

/** Seconds for one swing there and back. */
export function periodOf(t: Trapeze): number {
  return t.section === 'rush' ? 2.4 - 0.12 * (t.bulbs - learnBulbs) : 2.6
}

/** The angle of the ropes in radians; more than 0 leans towards the other bar. */
export function angleOf(t: Trapeze): number {
  return (0.25 + 0.75 * t.swing) * widest * Math.cos(2 * Math.PI * t.at / periodOf(t))
}

/** How wide the beat is in seconds. It grows quietly for someone who has fallen three times in one part. */
export function windowOf(t: Trapeze): number {
  return t.fallsHere >= 3 ? beatWidth * 1.3 : beatWidth
}

/** Seconds away from the nearest best moment to let go; less than 0 is early. */
export function offBeat(t: Trapeze): number {
  const period = periodOf(t)
  return t.at - Math.max(1, Math.round(t.at / period)) * period
}

export function starsOf(falls: number): 1 | 2 | 3 {
  return falls === 0 ? 3 : falls <= 2 ? 2 : 1
}

function enter(t: Trapeze, phase: Phase) {
  t.phase = phase
  t.at = 0
}

function tell(t: Trapeze, beat: Beat) {
  t.beat = beat
  t.beats++
}

function fall(t: Trapeze) {
  t.falls++
  t.fallsHere++
  enter(t, 'fall')
  tell(t, 'fall')
}

export function press(t: Trapeze): void {
  if (t.phase !== 'somersault') {
    t.held = true
    return
  }
  if (Math.abs(t.at - somersaultTime) > windowOf(t) + hair) return fall(t)
  t.bulbs++
  enter(t, 'won')
  tell(t, 'won')
}

export function release(t: Trapeze): void {
  if (!t.held) return
  t.held = false
  if (t.phase !== 'swing' || t.swing < enoughSwing) return
  const off = Math.abs(offBeat(t)), beat = windowOf(t)
  if (off > beat + hair) return fall(t)
  const good = off <= beat / 2 + hair
  if (t.section === 'breath') enter(t, 'somersault')
  else {
    if (good) t.bulbs++
    enter(t, 'flight')
  }
  tell(t, good ? 'good' : 'near')
}

/** The phone took the touch away: that is not letting go. */
export function cancel(t: Trapeze): void {
  t.held = false
}

function land(t: Trapeze) {
  t.side = t.side === 1 ? -1 : 1
  t.swing = 0.35
  enter(t, 'swing')
  const section: Section = t.bulbs >= rushBulbs ? 'breath' : t.bulbs >= learnBulbs ? 'rush' : 'learn'
  if (section === t.section) return
  t.section = section
  t.fallsHere = 0
  if (section === 'breath') tell(t, 'hush')
}

export function step(t: Trapeze, seconds: number): void {
  const time = Math.min(seconds, longestStep)
  t.at += time
  if (t.phase === 'swing') t.swing = Math.max(0, Math.min(1, t.swing + (t.held ? time / 1.5 : -time)))
  else if (t.phase === 'flight' && t.at >= flightTime) land(t)
  else if (t.phase === 'somersault' && t.at > somersaultTime + windowOf(t)) fall(t)
  else if (t.phase === 'fall' && t.at >= fallTime) {
    t.side = -1
    t.swing = 0
    enter(t, 'swing')
  }
}
