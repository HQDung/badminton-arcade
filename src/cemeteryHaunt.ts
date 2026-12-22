// The scare director of the cemetery: pure rules, no Babylon and no DOM. The
// visitor walks in, touches things and gets scared; there is no score, no goal
// and no ending. Each touch plays a short coroutine (yield = milliseconds to
// wait) that changes `state` and emits events; the 3D stage draws the state and
// the overlay plays the full-screen frights.
import { cemeteryGateCrossed } from './cemetery'
import { cemeteryLand, cemeteryStopZone } from './walkmap'

export const scareKinds = ['rush', 'drop', 'edge', 'stare', 'wake'] as const
export type ScareKind = (typeof scareKinds)[number]
export const spotIds = ['bridge', 'altar', 'banana', 'mirror', 'stone', 'landing'] as const
export type SpotId = (typeof spotIds)[number]

export const spotThings = {
  bridge: ['keeper', 'lantern-l', 'lantern-r', 'gate-post', 'gate-mist'],
  altar: ['lamp', 'incense', 'bowl-l', 'bowl-r', 'photo', 'peeker'],
  banana: ['bush-l', 'bush-r', 'trunk-l', 'trunk-r', 'doll'],
  mirror: ['cloth', 'glass'],
  stone: ['moss', 'stone-photo', 'seven-incense', 'grass-l', 'grass-r', 'reflection'],
  landing: ['child', 'water-l', 'water-r', 'drift'],
} as const satisfies Record<SpotId, readonly string[]>
export type ThingId = (typeof spotThings)[SpotId][number]

export type HauntSound = 'sting' | 'heart' | 'creak' | 'mumble' | 'giggle' | 'drip' | 'knock' | 'call' | 'rustle'
  | 'snuff' | 'flame' | 'bell' | 'clink' | 'wipe' | 'splash'
export type HauntEvent =
  | { type: 'sound'; name: HauntSound }
  | { type: 'scare'; kind: ScareKind; soft: boolean }
  | { type: 'dark'; on: boolean; eyes: boolean }
  | { type: 'ambience'; level: number }

export const mossCols = 9
export const mossRows = 13
export const mossCells = mossCols * mossRows
// Milliseconds a fright holds the visitor, and the quiet build of the two slow ones.
export const scareHold = 1300
export const scareBuild: Record<ScareKind, number> = { rush: 0, drop: 0, edge: 0, stare: 1200, wake: 1000 }
export const softHold = 1500
const cooldown = 9000
const idleAfter = 14000
// Touches that only answer, before one of them may bring a fright.
const quietTouches = 2
const heatOdds = [0, 0.5, 1]

export type HauntState = {
  inside: boolean
  // Bumped on every discrete change, so the stage only redraws when it must.
  rev: number
  keeperGone: boolean
  lamp: boolean
  incense: boolean
  chopstick: boolean
  photo: 'front' | 'wall' | 'child'
  doll: number
  dollBack: boolean
  cloth: number
  hands: boolean
  moss: boolean[]
  mossLeft: number
  behind: boolean
  child: boolean
  // 0..1 while the lantern floats away on its own, -1 while the child holds it.
  drift: number
  // Which side of the water a hand is rising from, and when it started.
  hand: '' | 'l' | 'r'
  handAt: number
  // Something out there, in metres from the visitor: shown red on the radar.
  blip: boolean
  blipX: number
  blipZ: number
}

const altarRest = { lamp: false, incense: false, chopstick: false, photo: 'front' as const }

export function makeHaunt(emit: (event: HauntEvent) => void, random: () => number = Math.random) {
  const state: HauntState = {
    inside: false, rev: 0, keeperGone: false, ...altarRest, doll: -1, dollBack: false, cloth: 0, hands: false,
    moss: new Array<boolean>(mossCells).fill(true), mossLeft: mossCells, behind: false,
    child: true, drift: -1, hand: '', handAt: 0, blip: false, blipX: 0, blipZ: 0,
  }
  let now = 0
  let script: Generator<number, void> | null = null
  let resumeAt = 0
  let heat = 0
  let touches = 0
  let lastKind: ScareKind | undefined
  let quietUntil = 0
  let idleAt = 0
  let soft = false
  let gateArmed = true
  let prevZ: number | undefined
  let clothHeld = false
  let clothDropAt = 0
  let driftGoal = -1

  const change = (patch: Partial<HauntState>) => { Object.assign(state, patch); state.rev++ }
  const sound = (name: HauntSound) => emit({ type: 'sound', name })
  const ambience = (level: number) => emit({ type: 'ambience', level })
  const between = (low: number, high: number) => low + random() * (high - low)
  const pick = <T,>(items: readonly T[]): T => items[Math.min(items.length - 1, Math.floor(random() * items.length))]
  const blipAt = (x: number, z: number) => change({ blip: true, blipX: x, blipZ: z })
  const start = (next: Generator<number, void>) => { script = next; resumeAt = now }

  // The rhythm of a visit: a few touches that only answer, one gentle fright,
  // then a rest. Every fright goes through here, scripted ones included.
  const ready = () => now >= quietUntil && touches > quietTouches
  function due(): boolean {
    if (!ready()) return false
    heat = Math.min(heatOdds.length - 1, heat + 1)
    return random() < heatOdds[heat]
  }

  function* boo(kinds: readonly ScareKind[] = scareKinds): Generator<number, void> {
    // Too soon: something laughs in the dark, and that is all.
    if (!ready()) { yield 400; sound('giggle'); ambience(0.5); change({ blip: false }); return }
    const fresh = kinds.filter((kind) => kind !== lastKind)
    const kind = pick(fresh.length ? fresh : scareKinds.filter((other) => other !== lastKind))
    lastKind = kind
    heat = 0
    touches = 0
    ambience(0)
    yield between(500, 1300)
    emit({ type: 'scare', kind, soft })
    if (soft) yield softHold
    else {
      yield scareBuild[kind]
      sound('sting')
      yield 700
      sound('heart')
      yield scareHold - 700
    }
    ambience(0.5)
    quietUntil = now + cooldown
    change({ blip: false })
  }

  function* lightsOut(ms: number, meanwhile?: () => void, eyes = false): Generator<number, void> {
    sound('snuff')
    ambience(0.12)
    emit({ type: 'dark', on: true, eyes: false })
    yield ms * 0.45
    meanwhile?.()
    if (eyes) {
      emit({ type: 'dark', on: true, eyes: true })
      yield 420
      emit({ type: 'dark', on: true, eyes: false })
    }
    yield ms * 0.55
    emit({ type: 'dark', on: false, eyes: false })
    ambience(0.5)
  }

  function* maybe(kinds?: readonly ScareKind[]): Generator<number, void> {
    if (due()) yield* boo(kinds)
  }

  function* rustle(): Generator<number, void> {
    sound('rustle')
    yield 500
    if (state.doll < 2) {
      change({ doll: state.doll + 1 })
      sound('call')
    } else if (random() < 0.6) {
      change({ doll: -1 })
      yield 700
      yield* boo(['rush'])
    }
  }

  function* water(side: 'l' | 'r'): Generator<number, void> {
    sound('drip')
    yield 500
    if (random() < 0.55) {
      sound('splash')
      change({ hand: side, handAt: now })
      yield 1500
      change({ hand: '' })
      yield* maybe(['drop'])
    } else yield* maybe(['wake'])
  }

  const scripts: Record<ThingId, () => Generator<number, void>> = {
    *keeper() {
      sound('mumble')
      yield 1000
      if (random() < 0.6) return
      yield* lightsOut(1500, () => change({ keeperGone: true }))
      yield 900
      blipAt(0, 1.5)
      if (random() < 0.7) yield* boo(['edge'])
    },
    *'lantern-l'() { sound('creak'); yield 700; yield* maybe(['drop']) },
    *'lantern-r'() { sound('creak'); yield 700; yield* maybe(['drop']) },
    *'gate-post'() { sound('knock'); yield 700; yield* maybe(['drop']) },
    *'gate-mist'() { sound('call'); blipAt(0, -14); yield 900; yield* maybe(['rush']) },
    *lamp() {
      if (!state.lamp) { change({ lamp: true }); sound('flame'); return }
      change({ lamp: false })
      sound('snuff')
      yield 1000
      yield* maybe(['stare'])
    },
    *incense() {
      change({ lamp: true, incense: true, photo: state.photo === 'child' ? 'front' : state.photo })
      sound('bell')
      blipAt(3, -3)
      yield 700
      if (state.chopstick) yield* maybe(['edge'])
    },
    *'bowl-l'() { sound('clink'); yield 600; yield* maybe(['drop']) },
    *'bowl-r'() { change({ chopstick: true }); sound('clink'); yield 700; sound('knock'); yield 700; yield* maybe() },
    *photo() {
      if (state.photo === 'wall') {
        change({ lamp: true, photo: 'child' })
        sound('creak')
        ambience(0)
        yield 1500
        yield* boo(['stare'])
      } else {
        change({ lamp: true, incense: true, photo: 'wall' })
        sound('creak')
        yield 500
        sound('knock')
      }
    },
    *peeker() { sound('giggle'); change({ incense: false }); yield 1300; yield* boo(['edge']) },
    'bush-l': rustle, 'bush-r': rustle, 'trunk-l': rustle, 'trunk-r': rustle,
    *doll() {
      if (state.dollBack) {
        ambience(0)
        yield 900
        yield* boo(['rush'])
        change({ dollBack: false, doll: -1 })
        return
      }
      sound('giggle')
      change({ doll: -1, blip: false })
      yield 1300
      yield* lightsOut(1300, () => change({ dollBack: true }), true)
    },
    *cloth() { sound('creak'); change({ cloth: Math.max(state.cloth, 0.2) }); clothDropAt = now + 900 },
    *glass() {
      if (state.hands) { sound('knock'); yield 1100; yield* boo(['drop', 'rush', 'edge']) }
      else { ambience(0); sound('heart'); yield 1400; yield* boo(['wake', 'rush', 'stare']) }
      clothDropAt = now + 900
    },
    // Reached by the keyboard and the single action button: one press wipes it all.
    *moss() { sound('wipe'); change({ moss: state.moss.map(() => false), mossLeft: 0 }); yield* unveiled() },
    *'stone-photo'() { sound('knock'); yield 500; yield* maybe(['stare']) },
    *'seven-incense'() {
      sound('snuff')
      yield* lightsOut(1200, () => change({ behind: true }), true)
      blipAt(0, 1.5)
      yield 600
      yield* maybe(['edge'])
    },
    *'grass-l'() { sound('rustle'); yield 800; yield* maybe(['edge']) },
    *'grass-r'() { sound('rustle'); yield 800; yield* maybe(['edge']) },
    *reflection() { change({ behind: false }); ambience(0); yield 1200; yield* boo(['rush']) },
    *child() {
      sound('call')
      yield 900
      yield* lightsOut(1500, () => { change({ child: false, drift: 0 }); driftGoal = 0 }, true)
      for (let step = 1; step < 4; step++) { yield 900; sound('drip'); driftGoal = step / 3 }
      yield 700
      yield* boo(['drop', 'wake'])
      driftGoal = -1
      change({ child: true, drift: -1 })
    },
    'water-l': () => water('l'), 'water-r': () => water('r'), drift: () => water('r'),
  }

  function* unveiled(): Generator<number, void> {
    yield 1500
    change({ behind: true })
    blipAt(0, 1.5)
    sound('heart')
    yield 300
  }

  // Nothing touched for a while: something wanders by, but never frightens.
  function* prowl(): Generator<number, void> {
    const angle = random() * Math.PI * 2
    const dx = Math.sin(angle)
    const dz = Math.cos(angle)
    blipAt(dx * 18, dz * 18)
    sound('heart')
    yield 900
    blipAt(dx * 9, dz * 9)
    sound(pick(['knock', 'call', 'giggle', 'creak'] as const))
    yield 1000
    blipAt(dx * 2, dz * 2)
    if (random() < 0.3) yield* lightsOut(900, undefined, true)
    change({ blip: false })
  }

  // Coming through the gate is a greeting, not a fright: a far-off call.
  function* welcome(): Generator<number, void> {
    blipAt(0, -14)
    yield 600
    sound('call')
    yield 1600
    change({ blip: false })
  }

  function restSpot(spot: SpotId) {
    if (spot === 'bridge') { if (state.keeperGone) change({ keeperGone: false }) }
    else if (spot === 'altar') change(altarRest)
    else if (spot === 'banana') change({ doll: -1, dollBack: false })
    else if (spot === 'mirror') { clothHeld = false; change({ cloth: 0, hands: false }) }
    else if (spot === 'stone') change({ behind: false, moss: state.moss.map(() => true), mossLeft: mossCells })
    else { driftGoal = -1; change({ child: true, drift: -1, hand: '' }) }
  }

  function stop() {
    if (script) emit({ type: 'dark', on: false, eyes: false })
    script = null
  }

  return {
    state,
    get busy() { return script !== null },
    setSoft(value: boolean) { soft = value },
    // What can be touched at a spot right now.
    offers(thing: ThingId): boolean {
      if (thing === 'keeper') return !state.keeperGone
      if (thing === 'gate-mist') return state.keeperGone
      if (thing === 'peeker') return state.incense && state.photo !== 'child'
      if (thing === 'doll') return state.doll >= 0 || state.dollBack
      if (thing === 'cloth') return state.cloth <= 0.5
      if (thing === 'glass') return state.cloth > 0.5
      if (thing === 'moss') return state.mossLeft > mossCells * 0.3
      if (thing === 'stone-photo') return state.mossLeft <= mossCells * 0.3
      if (thing === 'reflection') return state.behind
      if (thing === 'child') return state.child
      if (thing === 'drift') return !state.child
      return true
    },
    touch(thing: ThingId): boolean {
      if (script || !state.inside || !this.offers(thing)) return false
      idleAt = now + idleAfter
      touches++
      start(scripts[thing]())
      return true
    },
    // The cloth follows the finger, and slips back down once it is let go.
    liftCloth(lift: number) {
      if (script) return
      clothHeld = true
      idleAt = now + idleAfter
      change({ cloth: Math.max(0, Math.min(1, lift)) })
    },
    dropCloth() {
      if (!clothHeld) return
      clothHeld = false
      clothDropAt = now + 900
      if (script || state.cloth <= 0.85) return
      touches++
      if (due()) start(scripts.glass())
    },
    wipeMoss(column: number, row: number) {
      if (script || state.mossLeft <= mossCells * 0.3) return
      idleAt = now + idleAfter
      let cleared = 0
      for (let c = column - 1; c <= column + 1; c++) for (let r = row - 1; r <= row + 1; r++) {
        if (c < 0 || r < 0 || c >= mossCols || r >= mossRows || !state.moss[r * mossCols + c]) continue
        state.moss[r * mossCols + c] = false
        cleared++
      }
      if (!cleared) return
      if (random() < 0.4) sound('wipe')
      change({ mossLeft: state.mossLeft - cleared })
      if (state.mossLeft <= mossCells * 0.3) start(unveiled())
    },
    // A place left behind settles back, so coming back is a fresh fright.
    rest: restSpot,
    tick(at: number, x: number, z: number, paused = false) {
      const dt = Math.min(0.1, Math.max(0, (at - now) / 1000))
      // While a menu is open or the tab was away, everything waits.
      const skip = paused ? at - now : Math.max(0, at - now - 1000)
      if (now && skip > 0) { resumeAt += skip; idleAt += skip; quietUntil += skip; clothDropAt += skip; state.handAt += skip }
      now = at
      if (paused) return
      const inside = x >= cemeteryStopZone.x0 && x <= cemeteryStopZone.x1 && z >= cemeteryStopZone.z0 && z <= cemeteryStopZone.z1
      if (inside !== state.inside) {
        stop()
        change({ inside, blip: false })
        for (const spot of spotIds) restSpot(spot)
        heat = 0
        touches = 0
        idleAt = now + idleAfter
        ambience(inside ? 0.5 : 0)
      }
      if (z > cemeteryLand.z1 + 0.5) gateArmed = true
      if (gateArmed && prevZ !== undefined && cemeteryGateCrossed(prevZ, z, x)) {
        gateArmed = false
        stop()
        start(welcome())
      }
      prevZ = z
      // A script may be replaced by nothing but itself, so one loop is enough.
      while (script && now >= resumeAt) {
        const step: IteratorResult<number, void> = script.next()
        if (step.done) { script = null; idleAt = now + idleAfter } else resumeAt = now + step.value
      }
      if (!state.inside) return
      if (!script && now >= idleAt) start(prowl())
      if (!script && !clothHeld && state.cloth > 0 && now >= clothDropAt) {
        const cloth = Math.max(0, state.cloth - dt * 1.4)
        change(cloth === 0 ? { cloth, hands: random() < 0.4 } : { cloth })
      }
      if (state.drift >= 0 && driftGoal > state.drift) state.drift = Math.min(driftGoal, state.drift + dt * 0.45)
    },
  }
}
export type Haunt = ReturnType<typeof makeHaunt>
