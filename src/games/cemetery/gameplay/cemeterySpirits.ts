// The quiet spirits: six in the deep yard and six in the front plot. Each has
// a place of its own. It comes out when the visitor walks near, goes after
// them, does its trick, and is gone once they are far enough from its place.
// Any number may be out at once: none waits for another, they only take turns
// at their tricks and each keeps a spot of its own by the visitor.
// Pure rules, no Babylon or DOM.
import type { GhostSound } from './cemeteryGhosts'
import {
  cemeteryBanyan, cemeteryChild, cemeteryGateX, cemeteryGraveLamp, cemeteryPond, cemeterySpots, cemeteryUrn, cemeteryZone, type Point,
} from '../../../walkmap'

// Ferryman, bell keeper, paper people, the tall hat, the one in the well, the
// fireflies; then the white dress on the pond, the visitor's own shadow, the
// hiding child, the incense seller, the old scholar and the lantern walk.
export const spiritIds = ['do', 'chuong', 'giay', 'non', 'gieng', 'domdom', 'trang', 'bong', 'em', 'nhang', 'thay', 'ruoc'] as const
export type SpiritId = (typeof spiritIds)[number]

// How it keeps after the visitor: walking alongside, circling them, poling
// along the water, or creeping up only while it is not being looked at.
type Gait = 'beside' | 'circle' | 'water' | 'unseen'
export type SpiritCast = {
  home: Point
  // Walk this near its place and it comes; get this far from it and it goes.
  near: number
  far: number
  gait: Gait
  speed: number
  // How far from the visitor it keeps, in metres.
  apart: number
  // Seconds to come out, and seconds its trick takes.
  emerge: number
  trick: number
  startle: boolean
  // Seconds of peace after its visit, where not the usual.
  rest?: number
  // Heard as it comes and as it plays its trick.
  sounds: readonly [GhostSound, GhostSound]
}
export const spiritCast: Record<SpiritId, SpiritCast> = {
  do: { home: cemeterySpots.ferry, near: 6, far: 13, gait: 'water', speed: 2.2, apart: 0, emerge: 2.4, trick: 2.6, startle: false, sounds: ['splash', 'mumble'] },
  chuong: { home: cemeterySpots.bell, near: 5.5, far: 15, gait: 'beside', speed: 2.6, apart: 2.1, emerge: 1.4, trick: 2.2, startle: false, sounds: ['bell', 'bell'] },
  giay: { home: { x: cemeterySpots.pavilion.x, z: cemeterySpots.pavilion.z - 1.6 }, near: 5.5, far: 15, gait: 'unseen', speed: 5, apart: 1.7, emerge: 1, trick: 2, startle: true, sounds: ['rustle', 'sting'] },
  non: { home: cemeterySpots.grove, near: 5.5, far: 14, gait: 'beside', speed: 3, apart: 2, emerge: 1.8, trick: 2.6, startle: true, sounds: ['snuff', 'sting'] },
  gieng: { home: cemeterySpots.well, near: 5, far: 15, gait: 'beside', speed: 4.6, apart: 1.8, emerge: 2, trick: 2, startle: true, sounds: ['drip', 'sting'] },
  domdom: { home: cemeterySpots.fireflies, near: 5.5, far: 17, gait: 'beside', speed: 3.4, apart: 1.9, emerge: 1.8, trick: 2.6, startle: false, sounds: ['rustle', 'call'] },
  // Its reach is a ring about 3.5 m wide round the whole pond.
  trang: { home: cemeteryPond, near: 9.3, far: 16, gait: 'beside', speed: 3, apart: 2, emerge: 2, trick: 2.4, startle: true, rest: 3, sounds: ['splash', 'sting'] },
  bong: { home: cemeteryGraveLamp, near: 5, far: 14, gait: 'beside', speed: 5, apart: 1.3, emerge: 1, trick: 2.6, startle: true, sounds: ['creak', 'sting'] },
  em: { home: cemeteryChild, near: 5, far: 15, gait: 'circle', speed: 4.4, apart: 2, emerge: 0.9, trick: 2, startle: false, sounds: ['giggle', 'giggle'] },
  nhang: { home: { x: cemeteryUrn.x1 + 2, z: cemeteryUrn.z1 + 0.9 }, near: 5, far: 13, gait: 'beside', speed: 2.5, apart: 2.2, emerge: 1.6, trick: 2.6, startle: false, sounds: ['mumble', 'flame'] },
  thay: { home: cemeteryBanyan, near: 5.5, far: 13, gait: 'beside', speed: 2.4, apart: 2.2, emerge: 1.4, trick: 2.8, startle: false, sounds: ['mumble', 'rustle'] },
  ruoc: { home: { x: cemeteryGateX + 12.5, z: -33.5 }, near: 5, far: 16, gait: 'circle', speed: 2.6, apart: 2.8, emerge: 1.6, trick: 2.4, startle: false, sounds: ['clink', 'giggle'] },
}

export type SpiritEvent =
  | { type: 'sound'; name: GhostSound }
  | { type: 'met'; id: SpiritId }
  | { type: 'tricked'; id: SpiritId; n: number }

export const EMERGE = 0
export const FOLLOWING = 1
export const TRICK = 2
export const LEAVING = 3
export const spiritFade = 1
export const spiritTricks = 3
// Seconds of company before each trick, and of peace after a visit.
const company = 2.4
const rest = 15
// The strip of water the ferry keeps to, about its landing.
const water = { half: 4.6, back: 3 }

const cast = spiritIds.map((id) => spiritCast[id])

const newVisit = (who: number) => ({
  who,
  on: false,
  // Where it is in its visit, and seconds into that part and into the whole.
  phase: EMERGE,
  p: 0,
  t: 0,
  // Where it stands and which way it faces.
  x: 0,
  z: 0,
  yaw: 0,
  // Tricks played this visit, and whether the next was asked for.
  tricks: 0,
  asked: false,
  // Its spot by the visitor: on which hand, and how many rows back.
  hand: 1,
  row: 0,
  // How far round the visitor it is, for those that circle.
  turn: 0,
  // Away for a while after a visit.
  resting: false,
})
export type SpiritVisit = ReturnType<typeof newVisit>

export function makeSpirits(emit: (event: SpiritEvent) => void) {
  // One each, in the order of spiritIds.
  const visits = spiritIds.map((_, i) => newVisit(i))
  const cooling = spiritIds.map(() => 0)
  // A spirit comes again only to someone who has gone from its place and returned.
  const armed = spiritIds.map(() => true)
  let soft = false

  const sound = (name: GhostSound) => emit({ type: 'sound', name: name === 'sting' && soft ? 'call' : name })
  const enter = (visit: SpiritVisit, phase: number) => { visit.phase = phase; visit.p = 0 }
  const keepsBeside = (visit: SpiritVisit) => cast[visit.who].gait === 'beside' || cast[visit.who].gait === 'unseen'
  const taken = (hand: number, row: number) => visits.some((v) => v.on && keepsBeside(v) && v.hand === hand && v.row === row)
  const arrive = (visit: SpiritVisit, x: number, z: number, viewX: number, viewZ: number) => {
    const { home, gait, sounds } = cast[visit.who]
    visit.t = 0
    visit.tricks = 0
    visit.asked = false
    enter(visit, EMERGE)
    visit.x = home.x
    visit.z = home.z
    const d = Math.hypot(x - home.x, z - home.z) || 1
    // The scholar sits at the foot of the tree, on the visitor's side of it; the
    // white dress comes up out of the water on their side of the pond.
    const out = home === cemeteryBanyan ? 2.6 : home === cemeteryPond ? Math.min(3, d / 2) : 0
    visit.x += ((x - home.x) / d) * out
    visit.z += ((z - home.z) / d) * out
    if (gait === 'water') { visit.x += water.half; visit.z -= water.back }
    visit.yaw = Math.atan2(x - visit.x, z - visit.z)
    // The nearest free spot, on the hand it comes from if it can.
    const hand = (visit.x - x) * -viewZ + (visit.z - z) * viewX < 0 ? -1 : 1
    let row = 0
    while (taken(hand, row) && taken(-hand, row)) row++
    visit.hand = taken(hand, row) ? -hand : hand
    visit.row = row
    visit.on = true
    armed[visit.who] = false
    sound(sounds[0])
    emit({ type: 'met', id: spiritIds[visit.who] })
  }
  const step = (visit: SpiritVisit, toX: number, toZ: number, long: number) => {
    const [dx, dz] = [toX - visit.x, toZ - visit.z]
    const left = Math.hypot(dx, dz)
    if (left <= long) { visit.x = toX; visit.z = toZ }
    else { visit.x += (dx / left) * long; visit.z += (dz / left) * long }
  }
  const trick = (visit: SpiritVisit, x: number, z: number, viewX: number, viewZ: number) => {
    const { startle, gait, apart, sounds } = cast[visit.who]
    enter(visit, TRICK)
    visit.asked = false
    visit.tricks++
    sound(sounds[1])
    // A sudden one is all at once in front, a little aside so it can be seen.
    if (startle && !soft && gait !== 'water') {
      visit.x = x + viewX * 1.7 - viewZ * visit.hand * Math.min(apart, 1)
      visit.z = z + viewZ * 1.7 + viewX * visit.hand * Math.min(apart, 1)
    }
  }
  // When the visitor turns about, everyone beside them changes hands together
  // sooner than walk through them.
  const changeHands = (x: number, z: number, viewX: number, viewZ: number) => {
    let sum = 0
    let count = 0
    for (const v of visits) {
      if (!v.on || !keepsBeside(v) || v.phase !== FOLLOWING) continue
      sum += ((v.x - x) * -viewZ + (v.z - z) * viewX) * v.hand
      count++
    }
    if (count && sum < -0.5 * count) for (const v of visits) if (v.on) v.hand = -v.hand
  }
  const follow = (visit: SpiritVisit, dt: number, x: number, z: number, viewX: number, viewZ: number) => {
    const { home, gait, speed, apart } = cast[visit.who]
    if (gait === 'water') {
      step(visit, Math.max(home.x - water.half, Math.min(home.x + water.half, x + 1.2)), home.z - water.back, speed * dt)
    } else if (gait === 'circle') {
      // Wide of those who walk beside the visitor.
      const wide = apart + (visits.some((v) => v.on && keepsBeside(v)) ? 1.2 : 0)
      visit.turn += (speed / wide) * dt
      step(visit, x + Math.sin(visit.turn) * wide, z + Math.cos(visit.turn) * wide, speed * 1.7 * dt)
    } else {
      const seen = ((visit.x - x) * viewX + (visit.z - z) * viewZ) / (Math.hypot(visit.x - x, visit.z - z) || 1) > 0.3
      // Looked at, the paper one is still, but for a jolt now and then.
      const pace = gait === 'beside' ? speed : !seen ? speed : visit.p % 1.2 < 0.12 ? 7 : 0
      // Beside the visitor: the first a touch ahead, later ones in rows behind.
      const [ahead, aside] = [0.5 - visit.row * 1.5, visit.hand * (apart + visit.row * 0.4)]
      step(visit, x + viewX * ahead - viewZ * aside, z + viewZ * ahead + viewX * aside, pace * dt)
    }
  }

  return {
    visits,
    setSoft(value: boolean) { soft = value },
    // Whether there is one to poke: keeping the visitor company, not at its trick.
    offers: () => visits.some((v) => v.on && v.phase === FOLLOWING),
    // Pokes the given one, or whichever has been about the longest.
    poke(which?: SpiritVisit): boolean {
      let visit = which
      if (!visit) for (const v of visits) if (v.on && v.phase === FOLLOWING && (!visit || v.t > visit.t)) visit = v
      if (!visit || !visit.on || visit.phase !== FOLLOWING) return false
      visit.asked = true
      return true
    },
    // `view` is the direction the camera looks in, on the ground.
    tick(dt: number, x: number, z: number, viewX: number, viewZ: number, paused = false) {
      if (paused) return
      if (x < cemeteryZone.x0 || x > cemeteryZone.x1 || z < cemeteryZone.z0 || z > cemeteryZone.z1) {
        for (let i = 0; i < visits.length; i++) { visits[i].on = false; armed[i] = true }
        return
      }
      const sight = Math.hypot(viewX, viewZ)
      const vx = sight > 0.01 ? viewX / sight : 0
      const vz = sight > 0.01 ? viewZ / sight : -1
      changeHands(x, z, vx, vz)
      for (let i = 0; i < visits.length; i++) {
        const visit = visits[i]
        const { home, near, far, emerge, trick: long, gait } = cast[i]
        const d = Math.hypot(home.x - x, home.z - z)
        cooling[i] = Math.max(0, cooling[i] - dt)
        visit.resting = cooling[i] > 0
        if (d > near + 1) armed[i] = true
        if (!visit.on) {
          if (armed[i] && !cooling[i] && d < near) arrive(visit, x, z, vx, vz)
          continue
        }
        visit.t += dt
        visit.p += dt
        if (visit.phase !== LEAVING && d > far) enter(visit, LEAVING)
        if (visit.phase === EMERGE) {
          if (gait === 'water') follow(visit, dt, x, z, vx, vz)
          if (visit.p >= emerge) {
            visit.turn = Math.atan2(visit.x - x, visit.z - z)
            enter(visit, FOLLOWING)
          }
        } else if (visit.phase === FOLLOWING) {
          follow(visit, dt, x, z, vx, vz)
          // One trick at a time, so that each can be seen; a poke does not wait.
          if (visit.asked || (visit.p >= company && !visits.some((v) => v.on && v.phase === TRICK))) trick(visit, x, z, vx, vz)
        } else if (visit.phase === TRICK) {
          if (visit.p >= long) {
            emit({ type: 'tricked', id: spiritIds[i], n: visit.tricks })
            enter(visit, visit.tricks < spiritTricks ? FOLLOWING : LEAVING)
          }
        } else if (visit.p >= spiritFade) {
          cooling[i] = cast[i].rest ?? rest
          visit.resting = true
          visit.on = false
          continue
        }
        visit.yaw = Math.atan2(x - visit.x, z - visit.z)
      }
    },
  }
}
