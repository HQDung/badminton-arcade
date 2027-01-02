// Who visits, and when: the pure director of the cemetery's ghosts. Ghosts
// appear behind the visitor, tag along, play their trick and vanish. There is
// no score, no goal and no ending. Poses live in ./cemeteryGhosts.hot.
import { cemeteryGateCrossed } from './cemetery.ts'
import { APPEAR, FOLLOW, LEAVE, restPose, restVisitor, type GhostPose, type VisitorPose } from './cemeteryGhosts.hot.ts'
import { cemeteryLand, cemeteryStopZone } from '../../../walkmap.ts'

export type GhostSound = 'sting' | 'heart' | 'creak' | 'mumble' | 'giggle' | 'drip' | 'knock' | 'call' | 'rustle'
  | 'snuff' | 'flame' | 'bell' | 'clink' | 'wipe' | 'splash'
export type GhostEvent =
  | { type: 'sound'; name: GhostSound }
  | { type: 'ambience'; level: number }
  // A ghost has come into sight.
  | { type: 'met'; id: GhostId }

export const ghostIds = ['phong', 'dinh', 'nhai', 'luoi', 'chui', 'den'] as const
export type GhostId = (typeof ghostIds)[number]

type Cue = readonly [seconds: number, sound: GhostSound, loud?: boolean]
// Length of each trick in seconds, and the sounds along it.
export const ghostCast: Record<GhostId, { prank: number; cues: readonly Cue[] }> = {
  phong: { prank: 4.6, cues: [[0.5, 'creak'], [1.85, 'sting', true], [3.4, 'giggle']] },
  dinh: { prank: 4.2, cues: [[0.25, 'rustle'], [1, 'giggle'], [3.35, 'clink']] },
  nhai: { prank: 5.6, cues: [[0.55, 'knock'], [2.2, 'rustle'], [3.3, 'sting', true]] },
  luoi: { prank: 4, cues: [[0.3, 'mumble'], [1.2, 'drip'], [3.05, 'splash']] },
  chui: { prank: 4.6, cues: [[0.3, 'rustle'], [1.08, 'knock'], [3.4, 'giggle']] },
  den: { prank: 4.6, cues: [[1.5, 'snuff'], [2.45, 'sting', true], [2.6, 'flame']] },
}
export const visitLength = (id: GhostId) => APPEAR + FOLLOW + ghostCast[id].prank + LEAVE + 0.4
export const paradeSeconds = 12
const firstGap = 2.5
const gap = [4, 8] as const

export const blankPose = (): GhostPose => {
  const pose = {
    lx: 0, ly: 0, lz: 0, yaw: 0, scale: 1, headY: 0, headZ: 0, headX: 0, tip: 0, headYaw: 0,
    open: 0, eyes: 1, arms: 0, armRaise: 0, disguise: 0, tongue: 0, lamp: 1, pull: 0,
  }
  restPose(pose, 0, 0)
  return pose
}
export const blankVisitor = (): VisitorPose => {
  const visitor = { x: 0, y: 0, roll: 0, spin: 0 }
  restVisitor(visitor)
  return visitor
}

export type GhostState = {
  inside: boolean
  // The ghost visiting now (index into ghostIds), or -1.
  who: number
  // Seconds into that visit.
  t: number
  // Seconds left of a parade of every ghost, or 0.
  parade: number
  // The visiting ghost on the radar, as an offset from the visitor.
  blip: boolean
  blipX: number
  blipZ: number
}

export function makeGhosts(emit: (event: GhostEvent) => void, random: () => number = Math.random) {
  const state: GhostState = { inside: false, who: -1, t: 0, parade: 0, blip: false, blipX: 0, blipZ: 0 }
  const bag: number[] = []
  let seen = 0
  let wait = firstGap
  let last = 0
  let gateArmed = true
  let prevZ: number | undefined
  let soft = false
  let friendly = (_: GhostId) => false
  let deep = false

  const sound = (name: GhostSound) => emit({ type: 'sound', name })
  const draw = () => {
    if (!bag.length) {
      for (let i = 0; i < ghostIds.length; i++) bag.splice(Math.floor(random() * (bag.length + 1)), 0, i)
    }
    // Whoever the visitor can befriend now comes first, so that a first stroll already meets a friend to be.
    const first = bag.findIndex((who) => friendly(ghostIds[who]))
    return first < 0 ? bag.pop()! : bag.splice(first, 1)[0]
  }
  const summon = () => {
    state.who = draw()
    state.t = 0
    sound(random() < 0.5 ? 'call' : 'giggle')
  }
  const leave = () => {
    state.who = -1
    state.parade = 0
    state.t = 0
    wait = gap[0] + random() * (gap[1] - gap[0])
  }
  const advance = (dt: number) => {
    if (state.parade > 0) {
      state.parade = Math.max(0, state.parade - dt)
      state.t += dt
      if (state.parade === 0) leave()
      return
    }
    if (state.who < 0) {
      // The pranksters keep to the front plot; the deep yard is for quiet ones.
      if (deep) return
      wait -= dt
      if (wait > 0) return
      if (seen < ghostIds.length) summon()
      else {
        // Everyone has had a turn: they all fall into line.
        seen = 0
        state.parade = paradeSeconds
        state.t = 0
        sound('giggle')
      }
      return
    }
    const id = ghostIds[state.who]
    const before = state.t - APPEAR - FOLLOW
    const seenBefore = state.t
    state.t += dt
    if (seenBefore < APPEAR && state.t >= APPEAR) emit({ type: 'met', id })
    const after = state.t - APPEAR - FOLLOW
    for (const [at, name, loud] of ghostCast[id].cues) {
      if (before < at && after >= at) sound(loud && soft ? 'giggle' : name)
    }
    if (state.t >= visitLength(id)) {
      seen++
      leave()
    }
  }

  return {
    state,
    setSoft(value: boolean) { soft = value },
    setFriendly(ask: (id: GhostId) => boolean) { friendly = ask },
    // Something to poke: a ghost in sight that has not started its trick.
    offers(): boolean {
      return state.inside && state.who >= 0 && state.t < APPEAR + FOLLOW
    },
    // Poked, it plays its trick at once.
    poke(): boolean {
      if (!this.offers()) return false
      if (state.t < APPEAR) emit({ type: 'met', id: ghostIds[state.who] })
      state.t = APPEAR + FOLLOW
      return true
    },
    // `at` is a monotonic clock in milliseconds.
    tick(at: number, x: number, z: number, paused = false) {
      // A menu or a tab left in the background does not use up the visit.
      const dt = last && !paused ? Math.min(0.1, Math.max(0, (at - last) / 1000)) : 0
      last = at
      if (paused) return
      const inside = x >= cemeteryStopZone.x0 && x <= cemeteryStopZone.x1 && z >= cemeteryStopZone.z0 && z <= cemeteryStopZone.z1
      if (inside !== state.inside) {
        state.inside = inside
        state.who = -1
        state.parade = 0
        seen = 0
        bag.length = 0
        wait = firstGap
        emit({ type: 'ambience', level: inside ? 0.5 : 0 })
      }
      if (z > cemeteryLand.z1 + 0.5) gateArmed = true
      if (gateArmed && prevZ !== undefined && cemeteryGateCrossed(prevZ, z, x)) {
        gateArmed = false
        sound('call')
        if (state.who < 0 && !state.parade) wait = Math.min(wait, 1)
      }
      prevZ = z
      deep = z < cemeteryLand.z0
      if (inside) advance(dt)
    },
  }
}
