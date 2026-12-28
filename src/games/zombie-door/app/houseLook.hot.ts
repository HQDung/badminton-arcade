// Where the camera looks when it leaves the walker for a moment: down the way the zombies come
// on a first visit, and after the one that got through when the level is lost. The fight waits
// meanwhile. Runs every frame, so nothing here may allocate.
import { otherGate, ways } from '../../../otherSide'
import type { Guard } from '../gameplay/guard'

/** `on` is 0 for none, 1 for the first visit and 2 for a lost level; `share` is how much of the view is the look's own. */
export type Look = { on: 0 | 1 | 2; t: number; share: number; cut: boolean; eyeX: number; eyeY: number; eyeZ: number; atX: number; atY: number; atZ: number }

/** First visit: a breath in the street, the run up to the gate, a rest there, and back to the walker. */
const breath = 0.7, run = 2.6, rest = 1.4, home = 0.9
export const firstFor = breath + run + rest + home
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

export function endLook(l: Look, g: Guard | null) {
  if (l.on === 2 && g && g.through >= 0) g.foes[g.through].on = false
  l.on = 0
  l.share = 0
}

export function startLook(l: Look, g: Guard, on: 1 | 2) {
  endLook(l, g)
  l.on = on
  l.t = 0
  if (on === 2 && g.through >= 0) g.foes[g.through].on = true
  stepLook(l, g, 0)
}

export function stepLook(l: Look, g: Guard, dt: number) {
  if (!l.on) return
  l.t += dt
  const { x, z } = otherGate
  if (l.on === 1) {
    if (l.t >= firstFor) return endLook(l, g)
    // Up the middle way as they walk it, a little to the side of what stands in it.
    const way = ways[g.level.ways[0]], from = way[1], k = l.cut ? 1 : part(l.t, breath, run), eyeZ = from.z + (z - 9.5 - from.z) * k
    aim(l, from.x + (x - from.x) * k + 1.2, 3.1, eyeZ, x, 2.2, Math.max(z, eyeZ + 8))
    l.share = l.cut ? 1 : 1 - part(l.t, firstFor - home, home)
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
