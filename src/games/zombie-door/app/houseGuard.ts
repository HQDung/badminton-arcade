// Guarding the house while one walks about in it: takes the walker's place each frame,
// says what the one button does there, and tells the HUD only when something has changed.
import type { FighterId } from '../../../friends'
import { areas, floodNow, layouts, otherGate, settleOver } from '../../../otherSide'
import { armsLength, callOff, canPick, canStand, createGuard, drop, floatPad, goodSpot, keep, kindle, lift, needsFriend, openingHole, risesIn, news, pick, placeOpen, placesLeft, pour, rushesBegun, pull, putDown, ring, stars, swing, swingHits, wayOpen, type Guard, type Kept, type Level, type Mate, type Phase, storming } from '../gameplay/guard'
import { fell } from '../gameplay/culms'
import { setLantern, takeLantern } from '../gameplay/jungle'
import { overPlot } from '../rendering/guardArt.hot'
import type { Lit } from '../rendering/lessonLight.hot'
import { stepDemo, toStep, type Demo, type DemoStep } from '../gameplay/demo.hot'
import { stepGuard } from '../gameplay/guard.hot'
import { demoLevel, demoMates } from '../gameplay/levels'
import { actAt, hitNow, leftOf, nearestPost, stamp, standing, struckNow } from './houseGuard.hot'
import { endLook, leavePlace, lostFor, startLook, stepLook, type Look } from './houseLook.hot'

export type GuardAct = 'put' | 'lift' | 'swing' | 'table' | 'book' | 'pour' | 'pad' | 'kindle' | 'fell' | 'takeLamp' | 'setLamp'
export type GuardView = {
  act: GuardAct; level: number; /** Rushes that have begun. */ rush: number; phase: Phase; /** Places that still stand. */ standing: number; light: number; power: number; down: boolean
  /** Whom one carries, and whether there is room for them in front. */
  carrying: FighterId | null; room: boolean; pullable: boolean
  /** The places that have been taken, by their order in `areas` of otherSide.ts. */
  dark: readonly number[]
  /** Zombies still to fall, and whether a place has just fallen. */
  left: number; struck: boolean
  /** The place being bitten, by its order in `areas`, or -1. */
  hit: number
  /** Nobody who fights stands yet, so a level cannot start. */
  needs: boolean
  /** In the lesson: whoever is carried would land on the plot, or the zombie is within reach. */
  spot: boolean
  /** The step of the lesson, or 0 in a level. */
  demo: 0 | DemoStep
  /** Some steps in from the gate: where the lesson begins, for whoever has just come in should look around first. */
  yard: boolean
  /** A moment ago one ran at the gate, which stays shut during the lesson. */
  shut: boolean
  /** The camera is away from the walker: 1 on the tour of a map, 2 as the level is lost, 3 over the crowd that ends the lesson, 4 at the place it tells of. */
  look: Look['on']
  /** What the tour shows now (houseLook.hot.ts), and whether it has been seen to its end or skipped. */
  beat: Look['beat']; toured: boolean
  /** The ground is full of holes; the one that is lit, or -1, and the seconds until they climb out of it. */
  holes: boolean; opening: number; opensIn: number
  /** Seconds until the water rises, or 0, how often it has, or -1 where no dam has burst, and how many friends it has just sent home. */
  risesIn: number; risen: number; washed: number
  placed: readonly FighterId[]; mates: readonly Mate[]; stars: 0 | 1 | 2 | 3; storm: boolean
  /** The ways they come by and the places to hold, by their order in otherSide.ts: the maps show these and no others. All of them where it is missing. */
  ways?: readonly number[]; places?: readonly number[]
}
/** Where everything is at one moment, for the map. */
export type HouseSpots = { phase: Phase; ways?: readonly number[]; places?: readonly number[]; dark: number[]; holes?: true; friends: { id: FighterId; x: number; z: number; asleep: boolean }[]; foes: { index: number; x: number; z: number }[] }
export type Walker = { x: number; z: number; yaw: number }
export type HouseEvents = {
  view(view: GuardView | null): void
  /** Who stands where, whenever that changes. */
  kept(kept: Kept[]): void
  /** The `news` flags of guard.ts, whenever there are any. */
  happened(flags: number): void
}
export const acts: readonly GuardAct[] = ['swing', 'put', 'lift', 'table', 'book', 'pour', 'pad', 'kindle', 'fell', 'takeLamp', 'setLamp']

/** Metres in from the gate where the lesson begins: the camera, five and a half behind, is through the arch by then as well. */
const yardFrom = 5.8

const openWays = (g: Guard) => layouts[g.level.map].ways.flatMap((_, i) => wayOpen(g, i) ? [i] : [])
const openPlaces = (g: Guard) => g.areas.flatMap((_, i) => placeOpen(g, i) ? [i] : [])
export function makeHouseGuard(on: HouseEvents) {
  let guard: Guard | null = null, inside = false, paused = false, book = false
  // What the HUD was last told, as numbers, so that a quiet frame makes nothing.
  let act = 0, room = false, told = -1, stood = 0, pullable = false, hit = -1, looked = 0, beat = 0, over = false, toured = false, spot = false, lesson = 0, yard = false, shut = false, opens = 0, rises = 0, risen = -1, washed = 0
  /** Seconds the word about the shut gate still stands. */
  let turned = 0
  let demo: Demo | null = null
  const look: Look = { on: 0, beat: 0, t: 0, share: 0, cut: false, eyeX: 0, eyeY: 0, eyeZ: 0, atX: 0, atY: 0, atZ: 0, drawn: 0, place: -1 }
  const place = { x: 0, z: 0 }
  function tell(force = false) {
    const g = guard
    if (!g || !inside) return
    act = actAt(g, book)
    room = !!g.carrying && canStand(g, g.me.x - Math.sin(g.me.yaw) * armsLength, g.me.z - Math.cos(g.me.yaw) * armsLength)
    const now = stamp(g, act, room)
    const count = standing(g)
    const could = !g.carrying && !g.me.down && (g.phase === 'calm' || g.phase === 'wave') && nearestPost(g) >= 0
    const bitten = hitNow(g)
    const deep = g.me.z < otherGate.z - yardFrom
    // Within reach of the racket, in the step of the lesson that is about it.
    const beside = demo?.step === 6 && !!g.hint && Math.hypot(g.me.x - g.hint.x, g.me.z - g.hint.z) < 1.55
    const there = beside || !!g.carrying && !!g.hint && Math.hypot(g.me.x - Math.sin(g.me.yaw) * armsLength - g.hint.x, g.me.z - Math.cos(g.me.yaw) * armsLength - g.hint.z) < overPlot
    const opening = openingHole(g), opensIn = opening < 0 ? 0 : Math.ceil(g.wait), soon = Math.ceil(risesIn(g)), high = floodNow(), gone = g.sinceWashed < 3 ? g.washed : 0
    // The loss is told once the last one has been followed into the arch, however slow the frames are.
    const ended = g.phase === 'lost' && look.t >= lostFor
    if (now === told && count === stood && could === pullable && bitten === hit && look.on === looked && look.beat === beat && there === spot && (demo?.step ?? 0) === lesson && deep === yard && turned > 0 === shut && ended === over && opensIn === opens && soon === rises && high === risen && gone === washed && !force) return
    opens = opensIn
    rises = soon
    risen = high
    washed = gone
    hit = bitten
    spot = there
    yard = deep
    shut = turned > 0
    lesson = demo?.step ?? 0
    looked = look.on
    beat = look.beat
    over = ended
    const needs = needsFriend(g)
    // Only the lesson shows where to put a friend, and whom to beat by hand: in the game every place is the player's choice.
    g.hint = demo && demo.step < 5 && g.carrying ? goodSpot(g) : demo?.step === 6 ? g.foes[demo.foe] ?? null : null
    pullable = could
    told = now
    stood = count
    on.view({
      act: acts[act], level: g.level.id, rush: rushesBegun(g), phase: g.phase === 'lost' && !ended ? 'wave' : g.phase, standing: placesLeft(g), light: g.light, power: g.me.power, down: g.me.down > 0,
      left: leftOf(g), struck: struckNow(g), hit, needs, spot, demo: demo?.step ?? 0, yard, shut, look: look.on, beat: look.beat, toured, holes: !!g.level.holes, opening, opensIn, risesIn: soon, risen: high, washed: gone, storm: storming(g), ways: openWays(g), places: openPlaces(g),
      dark: g.areas.flatMap(({ hold }, i) => hold > 0 ? [] : [i]), carrying: g.carrying, room, pullable, placed: g.posts.filter((p) => p.on).map(({ id }) => id), mates: g.mates, stars: stars(g),
    })
  }
  /** What is put down in the lesson is gone with it. */
  function saved(g: Guard) { if (!demo) on.kept(keep(g)) }
  function hear(g: Guard) {
    if (!g.news) return
    const flags = g.news
    g.news = 0
    on.happened(flags)
  }
  return {
    get guard() { return guard },
    /** Where the camera goes while it leaves the walker; `on` is 0 when it does not. */
    look: look as Readonly<Look>,
    /** With less motion the look cuts instead of flying. */
    setCut(on: boolean) { look.cut = on },
    /** The first visit to a map: shows the way they come, a place and the gate to hold. */
    welcome() {
      if (!guard || !inside || guard.phase !== 'calm' || demo) return
      startLook(look, guard, 1)
      tell()
    },
    /** Gives the view back at once. Only the tour can be skipped, never a loss. */
    skip() {
      if (look.on !== 1) return
      endLook(look, guard)
      toured = true
      tell()
    },
    /** The lesson, with friends of its own. Nothing of it is kept. */
    demo(seed: number) {
      endLook(look, guard)
      toured = false
      const me = guard?.level.map === demoLevel.map ? guard.me : undefined
      guard = createGuard(demoLevel, demoMates, seed)
      if (me && !me.down) Object.assign(guard.me, { x: me.x, z: me.z, yaw: me.yaw })
      turned = 0
      demo = { step: 1, t: 0, wait: 0, sent: 0, from: 0, stood: 0, foe: -1 }
      tell(true)
    },
    /** What the lamp of the lesson falls on out there, always one thing at a time: `at` is where. Asked every frame. */
    sight(at: { x: number; z: number }): Lit {
      if (!guard || !inside || !demo || look.on && look.on < 3) return 'none'
      const { step } = demo, { posts, foes, hint, carrying } = guard
      let on: { x: number; z: number } | null = null, lit: Lit = 'night'
      if (carrying !== null) {
        // Over the ring it only grows softer beside the button, and goes out when the friend is put down.
        on = hint
        lit = spot && room ? 'set' : 'ring'
      } else if (step === 3) {
        for (const post of posts) if (post.on) on = post
        lit = 'friend'
      } else if (step === 5 && look.on === 4) {
        on = areas[0].lamp
        lit = 'place'
      } else if (step === 6) {
        on = hint
        lit = 'foe'
      } else if (step === 7) {
        // Whoever is ahead of the crowd.
        for (const foe of foes) if (foe.on && (!on || foe.z > on.z)) on = foe
        lit = 'crowd'
      }
      if (!on) return 'night'
      at.x = on.x
      at.z = on.z
      return lit
    },
    /** Whether the gate lets nobody out: running home to hold it must not end the lesson. */
    closed: () => inside && !!demo,
    /** Somebody ran at the shut gate. */
    bump() {
      turned = 2.6
      tell()
    },
    /** On from the step that is only read. */
    next() {
      if (!guard || demo?.step !== 5) return
      // The place itself is shown before one is told to hold it: it may well lie behind whoever reads.
      if (look.on !== 4) {
        startLook(look, guard, 4)
        return tell()
      }
      leavePlace(look)
      toStep(guard, demo, 6)
      tell()
    },
    /** Lays a level out, quiet, with the friends where they were. */
    start(level: Level, mates: readonly Mate[], kept: readonly Kept[], seed: number) {
      // On another map one starts from its own first place.
      endLook(look, guard)
      toured = false
      demo = null
      turned = 0
      const me = guard?.level.map === level.map ? guard.me : undefined
      guard = createGuard(level, mates, seed, kept)
      if (me && !me.down) Object.assign(guard.me, { x: me.x, z: me.z, yaw: me.yaw })
      tell(true)
    },
    /** Goes on with the level that was left, if it is still being held. Whoever has grown a heart meanwhile has it here too. */
    resume(level: number, mates: readonly Mate[]) {
      if (guard?.level.id !== level || guard.phase !== 'calm') return false
      guard.mates = mates
      for (const post of guard.posts) post.hearts = mates.find(({ id }) => id === post.id)?.hearts ?? post.hearts
      return true
    },
    /** `at` is where one comes in, known before anything is told. */
    enter(at?: { x: number; z: number }) {
      inside = true
      if (guard && at && !guard.me.down) Object.assign(guard.me, { x: at.x, z: at.z })
      tell(true)
    },
    leave() {
      if (!inside) return
      // Walking off does not undo a loss.
      if (guard?.phase === 'lost' && !over && !demo) {
        look.t = lostFor
        tell()
      }
      inside = false
      endLook(look, guard)
      if (guard) {
        const stood = guard.posts.filter((p) => p.on).length
        callOff(guard)
        if (guard.posts.filter((p) => p.on).length !== stood) saved(guard)
      }
      on.view(null)
    },
    setPaused(on: boolean) { paused = on },
    /** Whether the shelf has its book: only once hearts are known. */
    setBook(on: boolean) { book = on },
    spots: (): HouseSpots => ({
      phase: guard?.phase ?? 'calm',
      ways: guard ? openWays(guard) : undefined, places: guard ? openPlaces(guard) : undefined, holes: guard?.level.holes,
      dark: guard ? guard.areas.flatMap(({ hold }, i) => hold > 0 ? [] : [i]) : [],
      friends: guard ? guard.posts.filter((p) => p.on).map(({ id, x, z, asleep }) => ({ id, x, z, asleep })) : [],
      foes: guard ? guard.foes.flatMap(({ on, hp, x, z }, index) => on && hp > 0 ? [{ index, x, z }] : []) : [],
    }),
    /** Where a zombie that is being run after is now, or nothing once it has fallen. */
    foe: (index: number) => { const f = guard?.foes[index]; return inside && f && f.on && f.hp > 0 ? f : null },
    /** How much faster the walker goes while an ostrich carries them. */
    boost: () => inside && guard && guard.me.fast > 0 ? 2 : 1,
    down: () => inside && !!guard && guard.me.down > 0,
    /** One frame. Writes the walker's place back when a bite shoves them or they wake in bed. */
    step(dt: number, walker: Walker) {
      const g = guard
      if (!g || !inside || paused) return
      turned = Math.max(0, turned - dt)
      if (look.on === 3) {
        // Watched, not fought: they run on, and nobody touches whoever looks on.
        stepLook(look, g, dt)
        g.me.safe = 1
      } else if (look.on) {
        const tour = look.on === 1
        stepLook(look, g, dt)
        if (tour && !look.on) toured = true
        return tell()
      }
      const { me } = g
      if (!me.down) {
        me.x = walker.x
        me.z = walker.z
        me.yaw = walker.yaw
        // The first blow of all never goes past the one it is meant for.
        if (demo?.step === 6 && g.hint && spot && me.swing < swingHits) walker.yaw = me.yaw = Math.atan2(me.x - g.hint.x, me.z - g.hint.z)
      }
      const down = me.down > 0
      if (demo) stepDemo(g, demo, Math.min(dt, 0.1))
      if (demo?.step === 7 && !look.on) startLook(look, g, 3)
      stepGuard(g, dt)
      if (down && !me.down) {
        walker.x = me.x
        walker.z = me.z
        walker.yaw = me.yaw
      } else if (Math.abs(me.pushX) + Math.abs(me.pushZ) > 0.05) {
        place.x = me.x + me.pushX * Math.min(dt, 0.05)
        place.z = me.z + me.pushZ * Math.min(dt, 0.05)
        settleOver(place)
        walker.x = me.x = place.x
        walker.z = me.z = place.z
      }
      if (g.phase === 'lost') startLook(look, g, 2)
      hear(g)
      tell()
    },
    /** What the button does now. The table and the shelf open in the HUD. */
    act(): GuardAct | null {
      const g = guard
      if (!g || !inside || paused || look.on || g.me.down) return null
      // In the lesson the keys do no more than the button that is lit.
      if (demo && (g.carrying ? !spot : demo.step < 6)) return null
      const what = acts[actAt(g, book)]
      if (what === 'swing') swing(g)
      else if (what === 'pour') pour(g)
      else if (what === 'pad') floatPad(g)
      else if (what === 'kindle') kindle(g)
      else if (what === 'fell') fell(g)
      else if (what === 'takeLamp') takeLantern(g)
      else if (what === 'setLamp') setLantern(g)
      else if (what === 'lift') { if (lift(g, nearestPost(g))) saved(g) }
      else if (what === 'put' && putDown(g, g.me.x - Math.sin(g.me.yaw) * armsLength, g.me.z - Math.cos(g.me.yaw) * armsLength, g.me.yaw)) saved(g)
      hear(g)
      tell()
      return what
    },
    /** Begins the round now, from wherever one stands, once somebody stands guard. */
    begin() {
      const g = guard
      if (!g || !inside || paused || look.on || demo || needsFriend(g)) return
      ring(g)
      hear(g)
      tell()
    },
    pick(id: FighterId) {
      const picked = !!guard && inside && pick(guard, id)
      tell()
      return picked
    },
    canPick: (id: FighterId) => !!guard && canPick(guard, id),
    /** Takes away whoever stands beside one, and gives its light back. */
    pull() {
      if (guard && inside && !paused && pull(guard, nearestPost(guard))) saved(guard)
      tell()
    },
    drop() {
      if (guard) drop(guard)
      tell()
    },
  }
}
export type HouseGuard = ReturnType<typeof makeHouseGuard>
