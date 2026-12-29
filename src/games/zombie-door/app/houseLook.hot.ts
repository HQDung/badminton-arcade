// Where the camera looks when it leaves the walker for a moment: over the whole map from above on
// the first visit to it, and after the one that got through when the level is lost.
// The fight waits meanwhile, but for the crowd at the end of the lesson, which is watched as it runs. Runs every frame, so nothing here may allocate.
import { areas, otherGate } from '../../../otherSide'
import type { Guard } from '../gameplay/guard'

/** `on` is 0 for none, 1 for the tour of a map, 2 for a lost level and 3 for the crowd that ends the lesson; `share` is how much of the view is the look's own.
 *  `beat` says what the tour is showing: 1 the ways they come by, 2 the places to hold, 3 the gate; `drawn` is how much of the
 *  ways is painted, `place` which place it is at, or -1. */
export type Look = { on: 0 | 1 | 2 | 3; beat: 0 | 1 | 2 | 3; t: number; share: number; cut: boolean; eyeX: number; eyeY: number; eyeZ: number; atX: number; atY: number; atZ: number; drawn: number; place: number }

/** The tour is one shot, like a film: up from behind the walker, across the whole map, down past each place to
 *  hold from left to right, round to the gate and home behind the walker. The eye never stops on the way. */
const rise = 2.2, home = 2
const places = 3
/** What the flight goes through: twice the view over the map (it glides between them), each place, and twice the gate. */
const stops = places + 4
/** The second each of them is reached. */
const timeAt = new Float64Array([0, 5.8, 8.8, 11.2, 13.6, 16, 18.4])
export const tourFor = 18.4
/** Over the lost level: to the gate, and after the zombie into the arch. The last picture stays until the film. */
const over = 0.7
export const lostFor = 2.4
const foeFrom = -2.6, foeTo = 0.4
/** The crowd of the lesson, in one shot that goes along with whoever is ahead: before them at first, then round their
 *  side, and behind them at the arch, where the film of a loss takes over. In radians from straight before them,
 *  metres out and up, and how far before the gate the turn begins and ends. */
const lifts = 1.4, sideTo = 2.84, outFrom = 9.5, outTo = 8.8, upFrom = 5, upTo = 2.5, turnFrom = -13, turnTo = -3, firstAt = -17
/** How far they have come, as the eye follows it: never back, however they are shoved. */
let front = firstAt
/** From further off the view cuts to the gate: the house stands in between. */
const nearby = 12

const smooth = (k: number) => k * k * (3 - 2 * k)
const part = (t: number, from: number, long: number) => smooth(Math.max(0, Math.min(1, (t - from) / long)))

// The flight, laid out as a tour starts: six numbers for each stop, where the eye is and what it looks at.
const track = new Float64Array(stops * 6), flown = new Float64Array(6)
/** The places from left to right, as they are flown past. */
const order = new Uint8Array(places)

function aim(l: Look, eyeX: number, eyeY: number, eyeZ: number, atX: number, atY: number, atZ: number) {
  l.eyeX = eyeX
  l.eyeY = eyeY
  l.eyeZ = eyeZ
  l.atX = atX
  l.atY = atY
  l.atZ = atZ
}

function sortPlaces() {
  for (let i = 0; i < places; i++) order[i] = i
  for (let i = 1; i < places; i++) for (let k = i; k > 0 && areas[order[k]].lamp.x < areas[order[k - 1]].lamp.x; k--) {
    const last = order[k]
    order[k] = order[k - 1]
    order[k - 1] = last
  }
}

function put(k: number, eyeX: number, eyeY: number, eyeZ: number, atX: number, atY: number, atZ: number) {
  const i = k * 6
  track[i] = eyeX
  track[i + 1] = eyeY
  track[i + 2] = eyeZ
  track[i + 3] = atX
  track[i + 4] = atY
  track[i + 5] = atZ
}

function layFlight() {
  const { x, z } = otherGate
  sortPlaces()
  // Across the map from right to left, enough to be seen moving, on the way to the first place.
  put(0, x + 13, 36, z + 21, x + 3, 0, z - 27)
  put(1, x - 7, 32, z + 13, x - 3, 0, z - 27)
  for (let i = 0; i < places; i++) {
    const { lamp } = areas[order[i]]
    // Steep enough to look over the roofs that stand before some of them.
    put(i + 2, lamp.x, 13.5, lamp.z + 10.5, lamp.x, 0.8, lamp.z)
  }
  put(places + 2, x, 15, z + 7.5, x, 1.6, z - 1)
  put(places + 3, x, 14, z + 6, x, 1.6, z - 1)
}

/** How fast number `c` changes at stop `k`, per second. Heights settle where they level off, so that the eye never dips below a stop. */
function pace(k: number, c: number) {
  const a = Math.max(0, k - 1), b = Math.min(stops - 1, k + 1)
  const here = track[k * 6 + c], before = here - track[a * 6 + c], after = track[b * 6 + c] - here
  if (c === 1 && a !== k && b !== k && before * after <= 0) return 0
  return (before + after) / (timeAt[b] - timeAt[a])
}

/** Where the flight is after `t` seconds, into `flown`: one curve through every stop that keeps its speed at each of them. */
function fly(t: number) {
  let i = 0
  while (i < stops - 2 && t >= timeAt[i + 1]) i++
  const long = timeAt[i + 1] - timeAt[i], u = Math.min(1, (t - timeAt[i]) / long), u2 = u * u, u3 = u2 * u
  for (let c = 0; c < 6; c++) {
    flown[c] = (2 * u3 - 3 * u2 + 1) * track[i * 6 + c] + (u3 - 2 * u2 + u) * long * pace(i, c)
      + (3 * u2 - 2 * u3) * track[i * 6 + 6 + c] + (u3 - u2) * long * pace(i + 1, c)
  }
}

export function endLook(l: Look, g: Guard | null) {
  if (l.on === 2 && g && g.through >= 0) g.foes[g.through].on = false
  l.on = 0
  l.beat = 0
  l.share = 0
  l.drawn = 0
  l.place = -1
}

/** Where the eye was as a loss began that had been watched already; `watched` is whether it had. */
const last = new Float64Array(6)
let watched = false

export function startLook(l: Look, g: Guard, on: 1 | 2 | 3) {
  watched = on === 2 && l.on === 3
  last[0] = l.eyeX
  last[1] = l.eyeY
  last[2] = l.eyeZ
  last[3] = l.atX
  last[4] = l.atY
  last[5] = l.atZ
  endLook(l, g)
  l.on = on
  l.t = 0
  front = firstAt
  if (on === 2 && g.through >= 0) g.foes[g.through].on = true
  if (on === 1) layFlight()
  stepLook(l, g, 0)
}

export function stepLook(l: Look, g: Guard, dt: number) {
  if (!l.on) return
  l.t += dt
  const { x, z } = otherGate
  if (l.on === 1) {
    if (l.t >= tourFor) return endLook(l, g)
    // Which stop it is at, from halfway there: 1 or less is the whole map, then the places, then the gate.
    let near = 0
    while (near < stops - 1 && l.t >= (timeAt[near] + timeAt[near + 1]) / 2) near++
    l.beat = near < 2 ? 1 : near < places + 2 ? 2 : 3
    l.place = l.beat === 2 ? order[near - 2] : -1
    l.drawn = l.cut ? 1 : part(l.t, rise * 0.6, 3)
    // Only for those who asked for less motion it cuts from one stop to the next.
    fly(l.cut ? timeAt[near] : l.t)
    aim(l, flown[0], flown[1], flown[2], flown[3], flown[4], flown[5])
    l.share = l.cut ? 1 : part(l.t, 0, rise) * (1 - part(l.t, tourFor - home, home))
    return
  }
  if (l.on === 3) {
    let ahead = front
    for (let i = 0; i < g.foes.length; i++) if (g.foes[i].on && g.foes[i].z - z > ahead) ahead = Math.min(0, g.foes[i].z - z)
    // Once one is through, the gate is what it is about.
    if (g.lamps < 3) ahead = 0
    front += (ahead - front) * (1 - Math.exp(-dt * 1.6))
    const k = l.cut ? 1 : part(front, turnFrom, turnTo - turnFrom), turn = sideTo * k, out = outFrom + (outTo - outFrom) * k, at = l.cut ? 0 : front
    aim(l, x + Math.sin(turn) * out, upFrom + (upTo - upFrom) * k, z + at + Math.cos(turn) * out, x, 1.35, z + at)
    l.share = l.cut ? 1 : part(l.t, 0, lifts)
    return
  }
  const k = Math.max(0, Math.min(1, (l.t - over * 0.6) / (lostFor - over)))
  if (g.through >= 0) {
    const foe = g.foes[g.through]
    foe.x = x
    foe.z = z + foeFrom + (foeTo - foeFrom) * k
    foe.yaw = Math.PI
  }
  aim(l, x + 2.6 - k * 1.1, 2.5 - k * 0.3, z - 8.4 + k * 2, x, 1.35, z)
  if (watched) {
    const to = l.cut ? 1 : part(l.t, 0, over)
    aim(l, last[0] + (l.eyeX - last[0]) * to, last[1] + (l.eyeY - last[1]) * to, last[2] + (l.eyeZ - last[2]) * to,
      last[3] + (l.atX - last[3]) * to, last[4] + (l.atY - last[4]) * to, last[5] + (l.atZ - last[5]) * to)
  }
  l.share = watched || l.cut || Math.hypot(g.me.x - x, g.me.z - z) > nearby ? 1 : part(l.t, 0, over)
}
