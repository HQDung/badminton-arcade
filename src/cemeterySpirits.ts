// The quiet spirits: six in the deep yard and six in the front plot. Each has
// a place of its own. It comes out when the visitor walks near, goes after
// them, does its trick, and is gone once they are far enough from its place.
// Pure rules, no Babylon or DOM.
import type { GhostSound } from './cemeteryGhosts'
import {
  cemeteryBanyan, cemeteryChild, cemeteryGateX, cemeteryGraveLamp, cemeteryPond, cemeterySpots, cemeteryUrn, cemeteryZone, type Point,
} from './walkmap'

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
  trang: { home: cemeteryPond, near: 8.5, far: 16, gait: 'beside', speed: 3, apart: 2, emerge: 2, trick: 2.4, startle: true, sounds: ['call', 'sting'] },
  bong: { home: cemeteryGraveLamp, near: 5, far: 14, gait: 'beside', speed: 5, apart: 1.3, emerge: 1, trick: 2.6, startle: true, sounds: ['creak', 'sting'] },
  em: { home: cemeteryChild, near: 5, far: 15, gait: 'circle', speed: 4.4, apart: 2, emerge: 0.9, trick: 2, startle: false, sounds: ['giggle', 'giggle'] },
  nhang: { home: { x: cemeteryUrn.x1 + 2, z: cemeteryUrn.z1 + 0.9 }, near: 5, far: 13, gait: 'beside', speed: 2.5, apart: 2.2, emerge: 1.6, trick: 2.6, startle: false, sounds: ['mumble', 'flame'] },
  thay: { home: cemeteryBanyan, near: 5.5, far: 13, gait: 'beside', speed: 2.4, apart: 2.2, emerge: 1.4, trick: 2.8, startle: false, sounds: ['mumble', 'rustle'] },
  ruoc: { home: { x: cemeteryGateX + 12.5, z: -33.5 }, near: 5, far: 16, gait: 'circle', speed: 2.6, apart: 2.8, emerge: 1.6, trick: 2.4, startle: false, sounds: ['clink', 'giggle'] },
}

export type SpiritEvent =
  | { type: 'sound'; name: GhostSound }
  | { type: 'met'; id: SpiritId }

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

export function makeSpirits(emit: (event: SpiritEvent) => void) {
  const state = {
    who: -1,
    // Where it is in its visit, and seconds into that part and into the whole.
    phase: EMERGE,
    p: 0,
    t: 0,
    // Where it stands and which way it faces.
    x: 0,
    z: 0,
    yaw: 0,
    // Tricks played this visit.
    tricks: 0,
    // It would come, but for a prankster still about.
    waiting: false,
    // Which have just been and are away for a while.
    resting: spiritIds.map(() => false),
  }
  const cooling = spiritIds.map(() => 0)
  // A spirit comes again only to someone who has gone from its place and returned.
  const armed = spiritIds.map(() => true)
  let soft = false
  let side = 1
  let turn = 0

  const sound = (name: GhostSound) => emit({ type: 'sound', name: name === 'sting' && soft ? 'call' : name })
  const enter = (phase: number) => { state.phase = phase; state.p = 0 }
  const forget = () => {
    state.who = -1
    state.waiting = false
    for (let i = 0; i < armed.length; i++) armed[i] = true
  }
  const arrive = (who: number, x: number, z: number) => {
    const { home, gait, sounds } = cast[who]
    state.who = who
    state.t = 0
    state.tricks = 0
    enter(EMERGE)
    state.x = home.x
    state.z = home.z
    // The scholar sits at the foot of the tree, on the visitor's side of it.
    if (home === cemeteryBanyan) {
      const d = Math.hypot(x - home.x, z - home.z) || 1
      state.x += ((x - home.x) / d) * 2.6
      state.z += ((z - home.z) / d) * 2.6
    }
    if (gait === 'water') { state.x += water.half; state.z -= water.back }
    state.yaw = Math.atan2(x - state.x, z - state.z)
    armed[who] = false
    sound(sounds[0])
    emit({ type: 'met', id: spiritIds[who] })
  }
  const step = (toX: number, toZ: number, long: number) => {
    const [dx, dz] = [toX - state.x, toZ - state.z]
    const left = Math.hypot(dx, dz)
    if (left <= long) { state.x = toX; state.z = toZ }
    else { state.x += (dx / left) * long; state.z += (dz / left) * long }
  }
  const trick = (x: number, z: number, viewX: number, viewZ: number) => {
    const { startle, gait, apart, sounds } = cast[state.who]
    enter(TRICK)
    state.tricks++
    sound(sounds[1])
    // A sudden one is all at once in front, a little aside so it can be seen.
    if (startle && !soft && gait !== 'water') {
      state.x = x + viewX * 1.7 - viewZ * side * Math.min(apart, 1)
      state.z = z + viewZ * 1.7 + viewX * side * Math.min(apart, 1)
    }
  }
  const follow = (dt: number, x: number, z: number, viewX: number, viewZ: number) => {
    const { home, gait, speed, apart } = cast[state.who]
    if (gait === 'water') {
      step(Math.max(home.x - water.half, Math.min(home.x + water.half, x + 1.2)), home.z - water.back, speed * dt)
    } else if (gait === 'circle') {
      turn += (speed / apart) * dt
      step(x + Math.sin(turn) * apart, z + Math.cos(turn) * apart, speed * 1.7 * dt)
    } else {
      // Beside the visitor and a touch ahead, on whichever hand it already is.
      const across = (state.x - x) * -viewZ + (state.z - z) * viewX
      if (Math.abs(across) > 0.5) side = Math.sign(across)
      const seen = ((state.x - x) * viewX + (state.z - z) * viewZ) / (Math.hypot(state.x - x, state.z - z) || 1) > 0.3
      // Looked at, the paper one is still, but for a jolt now and then.
      const pace = gait === 'beside' ? speed : !seen ? speed : state.p % 1.2 < 0.12 ? 7 : 0
      step(x + viewX * 0.5 - viewZ * side * apart, z + viewZ * 0.5 + viewX * side * apart, pace * dt)
    }
  }

  return {
    state,
    setSoft(value: boolean) { soft = value },
    // Something to poke: a spirit keeping the visitor company.
    offers: () => state.who >= 0 && state.phase === FOLLOWING,
    poke(): boolean {
      if (state.who < 0 || state.phase !== FOLLOWING) return false
      state.p = company
      return true
    },
    // `view` is the direction the camera looks in, on the ground; `crowded`
    // while a prankster is about.
    tick(dt: number, x: number, z: number, viewX: number, viewZ: number, paused = false, crowded = false) {
      if (paused) return
      if (x < cemeteryZone.x0 || x > cemeteryZone.x1 || z < cemeteryZone.z0 || z > cemeteryZone.z1) {
        forget()
        return
      }
      const sight = Math.hypot(viewX, viewZ)
      const [vx, vz] = sight > 0.01 ? [viewX / sight, viewZ / sight] : [0, -1]
      let next = -1
      let closest = Infinity
      for (let i = 0; i < cast.length; i++) {
        cooling[i] = Math.max(0, cooling[i] - dt)
        state.resting[i] = cooling[i] > 0
        const d = Math.hypot(cast[i].home.x - x, cast[i].home.z - z)
        if (d > cast[i].near + 1) armed[i] = true
        else if (armed[i] && !cooling[i] && d < cast[i].near && d < closest) { closest = d; next = i }
      }
      if (state.who < 0) {
        state.waiting = next >= 0
        if (next >= 0 && !crowded) { state.waiting = false; arrive(next, x, z) }
        return
      }

      const { home, far, emerge, trick: long, gait } = cast[state.who]
      state.t += dt
      state.p += dt
      if (state.phase !== LEAVING && Math.hypot(home.x - x, home.z - z) > far) enter(LEAVING)
      if (state.phase === EMERGE) {
        if (gait === 'water') follow(dt, x, z, vx, vz)
        if (state.p >= emerge) {
          turn = Math.atan2(state.x - x, state.z - z)
          enter(FOLLOWING)
        }
      } else if (state.phase === FOLLOWING) {
        follow(dt, x, z, vx, vz)
        if (state.p >= company) trick(x, z, vx, vz)
      } else if (state.phase === TRICK) {
        if (state.p >= long) enter(state.tricks < spiritTricks ? FOLLOWING : LEAVING)
      } else if (state.p >= spiritFade) {
        cooling[state.who] = rest
        state.resting[state.who] = true
        state.who = -1
        return
      }
      state.yaw = Math.atan2(x - state.x, z - state.z)
    },
  }
}
export type Spirits = ReturnType<typeof makeSpirits>
