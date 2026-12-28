// Where the camera looks when it leaves the walker for a moment: slowly along the way the zombies
// come on the first visit to each map, and after the one that got through when the level is lost.
// The fight waits meanwhile. Runs every frame, so nothing here may allocate.
import { areas, otherGate, ways } from '../../../otherSide'
import type { Point } from '../../../walkmap'
import type { Guard } from '../gameplay/guard'

/** `on` is 0 for none, 1 for the tour of a map and 2 for a lost level; `share` is how much of the view is the look's own.
 *  `beat` says what the tour is showing: 1 where they come from, 2 a place to hold, 3 the gate. */
export type Look = { on: 0 | 1 | 2; beat: 0 | 1 | 2 | 3; t: number; share: number; cut: boolean; eyeX: number; eyeY: number; eyeZ: number; atX: number; atY: number; atZ: number }

/** The tour: a while in the street, a slow way up, a rest at the gate, and back to the walker. */
const street = 3.2, run = 7.6, rest = 3.2, home = 1.4
export const tourFor = street + run + rest + home
/** How far before the end of the way the camera stops, and how far ahead of itself it looks. */
const short = 9.5, ahead = 8
/** The zombies one sees on the tour: they walk at their own pace, first out of the street, later up to the gate. */
const shown = 3, pace = 1.3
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

const spot = { x: 0, z: 0 }
/** The place `far` metres along a way, kept on it at both ends. */
function along(way: readonly Point[], far: number) {
  let left = Math.max(0, far)
  for (let i = 1; i < way.length; i++) {
    const a = way[i - 1], b = way[i], x = b.x - a.x, z = b.z - a.z, long = Math.sqrt(x * x + z * z)
    if (left <= long || i === way.length - 1) {
      const k = long ? Math.min(1, left / long) : 0
      spot.x = a.x + x * k
      spot.z = a.z + z * k
      return
    }
    left -= long
  }
}
function lengthOf(way: readonly Point[]) {
  let all = 0
  for (let i = 1; i < way.length; i++) all += Math.hypot(way[i].x - way[i - 1].x, way[i].z - way[i - 1].z)
  return all
}
// Measured as the tour starts: the length of its way, where on it the camera begins, and the place it turns to.
let long = 0, first = 0, lamp = 0, lampFar = 0
function measure(way: readonly Point[]) {
  long = lengthOf(way)
  first = Math.min(long / 4, Math.hypot(way[1].x - way[0].x, way[1].z - way[0].z))
  let best = Infinity
  for (let far = first + 12; far < long - 8; far += 1) {
    along(way, far)
    for (let i = 0; i < areas.length; i++) {
      const d = Math.hypot(areas[i].lamp.x - spot.x, areas[i].lamp.z - spot.z)
      if (d >= best) continue
      best = d
      lamp = i
      lampFar = far
    }
  }
}

function showFoes(g: Guard, way: readonly Point[], t: number, far: number) {
  const late = far > first + 20
  for (let i = 0; i < shown; i++) {
    const foe = g.foes[i], from = late ? long - 1.4 - i * 1.1 - Math.max(0, street + run + rest - t) * 0.6 : first + 6 + i * 1.9 + t * pace
    along(way, from + 0.5)
    const x = spot.x, z = spot.z
    along(way, from)
    const dx = x - spot.x, dz = z - spot.z, d = Math.sqrt(dx * dx + dz * dz) || 1, side = (i - 1) * (late ? 0.7 : 1.2)
    foe.x = spot.x - dz / d * side
    foe.z = spot.z + dx / d * side
    foe.yaw = Math.atan2(-dx, -dz)
  }
}

export function endLook(l: Look, g: Guard | null) {
  if (l.on === 2 && g && g.through >= 0) g.foes[g.through].on = false
  if (l.on === 1 && g) for (let i = 0; i < shown; i++) g.foes[i].on = false
  l.on = 0
  l.beat = 0
  l.share = 0
}

export function startLook(l: Look, g: Guard, on: 1 | 2) {
  endLook(l, g)
  l.on = on
  l.t = 0
  if (on === 2 && g.through >= 0) g.foes[g.through].on = true
  if (on === 1) {
    measure(ways[g.level.ways[0]])
    for (let i = 0; i < shown; i++) {
      const foe = g.foes[i]
      foe.on = true
      foe.kind = 'thuong'
      foe.hp = 3
      foe.armor = foe.bite = foe.still = foe.linked = foe.dance = foe.hung = foe.glow = foe.sting = 0
      foe.mark = false
      foe.hurt = 9
    }
  }
  stepLook(l, g, 0)
}

export function stepLook(l: Look, g: Guard, dt: number) {
  if (!l.on) return
  l.t += dt
  const { x, z } = otherGate
  if (l.on === 1) {
    if (l.t >= tourFor) return endLook(l, g)
    // Along the way itself, so that it goes round whatever stands on the map; with less motion three still pictures.
    const way = ways[g.level.ways[0]], last = long - short, k = l.cut ? (l.t < street ? 0 : l.t < street + run ? -1 : 1) : part(l.t, street, run)
    const far = k < 0 ? lampFar - ahead : first + (last - first) * k
    l.beat = far > last - 10 ? 3 : l.t < street + 0.8 ? 1 : 2
    showFoes(g, way, l.t, far)
    along(way, far - 2.5)
    let eyeX = spot.x, eyeZ = spot.z
    along(way, far + 2.5)
    eyeX = (eyeX + spot.x) / 2
    eyeZ = (eyeZ + spot.z) / 2
    along(way, far + ahead)
    // Turns to the place to hold while going past it.
    const near = smooth(Math.max(0, 1 - Math.abs(far + ahead - lampFar) / 10)) * 0.8, { x: lampX, z: lampZ } = areas[lamp].lamp
    aim(l, eyeX, 2.75, eyeZ, spot.x + (lampX - spot.x) * near, 1.7, spot.z + (lampZ - spot.z) * near)
    l.share = l.cut ? 1 : 1 - part(l.t, tourFor - home, home)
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
