// Where the camera looks when it leaves the walker for a moment: over the whole map from above on
// the first visit to it, and after the one that got through when the level is lost.
// The fight waits meanwhile. Runs every frame, so nothing here may allocate.
import { areas, otherGate } from '../../../otherSide'
import type { Guard } from '../gameplay/guard'

/** `on` is 0 for none, 1 for the tour of a map and 2 for a lost level; `share` is how much of the view is the look's own.
 *  `beat` says what the tour is showing: 1 the ways they come by, 2 the places to hold, 3 the gate; `drawn` is how much of the
 *  ways is painted, `place` which place it is at, or -1. */
export type Look = { on: 0 | 1 | 2; beat: 0 | 1 | 2 | 3; t: number; share: number; cut: boolean; eyeX: number; eyeY: number; eyeZ: number; atX: number; atY: number; atZ: number; drawn: number; place: number }

/** The tour, one shot from above: up from behind the walker, a while over the whole map as the ways are drawn, down past each
 *  place to hold, to the gate, and home. The view never turns round, so that left stays left. */
const rise = 2.2, watch = 4, first = 2.4, each = 2, gate = 2.3, home = 1.5
const places = 3
export const tourFor = rise + watch + first + each * (places - 1) + gate + home
/** Seconds of each leg that are flown; the rest of it one looks. */
const glide = 1.5
/** Lost: over to the gate, and after the zombie into the arch. The last picture stays until the film. */
const over = 0.7
export const lostFor = 2.4
const foeFrom = -2.6, foeTo = 0.4
/** From further off the view cuts to the gate: the house stands in between. */
const nearby = 12

const smooth = (k: number) => k * k * (3 - 2 * k)
const part = (t: number, from: number, long: number) => smooth(Math.max(0, Math.min(1, (t - from) / long)))

function aim(l: Look, eyeX: number, eyeY: number, eyeZ: number, atX: number, atY: number, atZ: number) {
  l.eyeX = eyeX
  l.eyeY = eyeY
  l.eyeZ = eyeZ
  l.atX = atX
  l.atY = atY
  l.atZ = atZ
}

/** The places from left to right, as they are flown past. */
const order = new Uint8Array(places)
function sortPlaces() {
  for (let i = 0; i < places; i++) order[i] = i
  for (let i = 1; i < places; i++) for (let k = i; k > 0 && areas[order[k]].lamp.x < areas[order[k - 1]].lamp.x; k--) {
    const last = order[k]
    order[k] = order[k - 1]
    order[k - 1] = last
  }
}

/** Where the view stands at each stop: 0 over the whole map, then the places, and last the gate. */
const from = new Float64Array(6), to = new Float64Array(6)
function stop(at: Float64Array, i: number) {
  const { x, z } = otherGate
  at[0] = at[3] = x
  if (i === 0) {
    at[1] = 36
    at[2] = z + 21
    at[4] = 0
    at[5] = z - 27
  } else if (i <= places) {
    const { lamp } = areas[order[i - 1]]
    at[0] = at[3] = lamp.x
    // Steep enough to look over the roofs that stand before some of them.
    at[1] = 13.5
    at[2] = lamp.z + 10.5
    at[4] = 0.8
    at[5] = lamp.z
  } else {
    at[1] = 15
    at[2] = z + 7.5
    at[4] = 1.6
    at[5] = z - 1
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

export function startLook(l: Look, g: Guard, on: 1 | 2) {
  endLook(l, g)
  l.on = on
  l.t = 0
  if (on === 2 && g.through >= 0) g.foes[g.through].on = true
  if (on === 1) sortPlaces()
  stepLook(l, g, 0)
}

export function stepLook(l: Look, g: Guard, dt: number) {
  if (!l.on) return
  l.t += dt
  const { x, z } = otherGate
  if (l.on === 1) {
    if (l.t >= tourFor) return endLook(l, g)
    const past = l.t - rise - watch, leg = past < 0 ? 0 : past < first ? 1 : Math.min(places + 1, 2 + Math.floor((past - first) / each)), began = leg < 2 ? 0 : first + (leg - 2) * each
    l.beat = leg === 0 ? 1 : leg <= places ? 2 : 3
    l.place = leg > 0 && leg <= places ? order[leg - 1] : -1
    // With less motion it cuts from one still picture to the next.
    l.drawn = l.cut ? 1 : part(l.t, rise * 0.6, watch * 0.75)
    const k = l.cut ? 1 : part(past, began, glide)
    stop(from, Math.max(0, leg - 1))
    stop(to, leg)
    for (let i = 0; i < 6; i++) to[i] = from[i] + (to[i] - from[i]) * k
    aim(l, to[0], to[1], to[2], to[3], to[4], to[5])
    l.share = l.cut ? 1 : part(l.t, 0, rise) * (1 - part(l.t, tourFor - home, home))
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
  l.share = l.cut || Math.hypot(g.me.x - x, g.me.z - z) > nearby ? 1 : part(l.t, 0, over)
}
