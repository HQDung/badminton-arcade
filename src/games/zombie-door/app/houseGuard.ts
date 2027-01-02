// Guarding the house while one walks about in it: takes the walker's place each frame,
// says what the one button does there, and tells the HUD only when something has changed.
import type { FighterId } from '../../../friends'
import { change, heroOf, plain, wear, type Blow, type Hero, type Side } from '../gameplay/heroes'
import { type HouseDeed, type HouseLaid, type HouseState } from '../gameplay/houseProtocol'
import { forMany } from '../gameplay/forMany'
import { stepMirror } from './houseMirror.hot'
import { hearState, makeMirror, type HouseLink } from './houseMirror'
import { allWays, areas, floodNow, layouts, otherGate, settleOver } from '../../../otherSide'
import { aim, armsLength, blowOf, charged, rests as restsNow, canPick, canStand, createGuard, drop, floatPad, goodSpot, kindle, lift, needsFriend, nextBlow, openingHole, risesIn, join, news, pick, placeOpen, placesLeft, pour, rushesBegun, pull, putDown, ring, stars, swing, landsAt, wayOpen, type Guard, type Level, type Mate, type Phase, storming } from '../gameplay/guard'
import { fell } from '../gameplay/culms'
import { setLantern, takeLantern } from '../gameplay/jungle'
import { overPlot } from '../rendering/guardArt.hot'
import type { Lit } from '../rendering/lessonLight.hot'
import { stepDemo, toStep, type Demo, type DemoStep } from '../gameplay/demo.hot'
import { stepGuard } from '../gameplay/guard.hot'
import { demoLevel, demoMates, levels } from '../gameplay/levels'
import { actAt, hitNow, leftOf, nearestPost, stamp, standing, struckNow } from './houseGuard.hot'
import { endLook, leavePlace, lostFor, startLook, stepLook, type Look } from './houseLook.hot'
import { film } from './keyFilm.hot'

export type GuardAct = 'put' | 'lift' | 'swing' | 'table' | 'book' | 'pour' | 'pad' | 'kindle' | 'fell' | 'takeLamp' | 'setLamp'
export type GuardView = {
  /** What the big button does: the blow, or down with what is in one's hands. */
  act: 'swing' | 'put' | 'setLamp'; /** What the small button beside it does, for whatever one stands at. */ here: GuardAct | null; /** The beam is not whole again yet. */ resting: boolean
  /** What the big button does for the skin one wears, and the small one at the top of the arc. */ blow: Blow; side: Side | null; /** Goes up whenever the pistol begins to charge anew. */ charging: number; level: number; /** Rushes that have begun. */ rush: number; phase: Phase; /** Places that still stand. */ standing: number; light: number; power: number; down: boolean
  /** Whom one carries, and whether there is room for them in front. */
  carrying: FighterId | null; room: boolean; pullable: boolean
  /** The places that have been taken, by their order in `areas` of otherSide.ts. */
  dark: readonly number[]
  /** All of the round, where more than usual come because several play. */
  crowd?: number
  /** In a room with others. */
  together?: boolean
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
export type HouseSpots = { phase: Phase; ways?: readonly number[]; places?: readonly number[]; dark: number[]; holes?: true; friends: { id: FighterId; x: number; z: number; asleep: boolean }[]; foes: { index: number; x: number; z: number }[]; /** The others of a room, with their seat. */ people?: { seat: number; x: number; z: number }[] }
export type Walker = { x: number; z: number; yaw: number }
export type HouseEvents = {
  view(view: GuardView | null): void
  /** The `news` flags of guard.ts, whenever there are any. */
  happened(flags: number): void
}
export const acts: readonly GuardAct[] = ['swing', 'put', 'lift', 'table', 'book', 'pour', 'pad', 'kindle', 'fell', 'takeLamp', 'setLamp']

/** Metres in from the gate where the lesson begins: the camera, five and a half behind, is through the arch by then as well. */
const yardFrom = 5.8

const openWays = (g: Guard) => allWays(g.level.map).flatMap((_, i) => wayOpen(g, i) ? [i] : [])
const openPlaces = (g: Guard) => g.areas.flatMap((_, i) => placeOpen(g, i) ? [i] : [])
/** Seconds between two words of where one is: while one moves, and at the least. */
const poseEvery = 0.1, beatEvery = 1

export function makeHouseGuard(on: HouseEvents) {
  // In a room the server runs the fight: which seat is one's own, the last deed sent, how often one has been put somewhere, and what was last said of one's place.
  let link: HouseLink | null = null, self = 0, round = -1, seq = 0, at = -1, placed = false, said = 0
  const mirror = makeMirror(), pose = { x: 0, z: 0, yaw: 0 }
  let guard: Guard | null = null, inside = false, paused = false, book = false, hero: Hero = plain
  // What the HUD was last told, as numbers, so that a quiet frame makes nothing.
  let act = 0, room = false, told = -1, stood = 0, pullable = false, resting = false, blow: Blow = 'racket', charge = 0, charging = 0, rung = 0, hit = -1, looked = 0, beat = 0, over = false, toured = false, spot = false, lesson = 0, yard = false, shut = false, opens = 0, rises = 0, risen = -1, washed = 0
  /** Seconds the word about the shut gate still stands. */
  let turned = 0
  let demo: Demo | null = null
  const look: Look = { on: 0, beat: 0, t: 0, share: 0, cut: false, eyeX: 0, eyeY: 0, eyeZ: 0, atX: 0, atY: 0, atZ: 0, drawn: 0, place: -1 }
  const place = { x: 0, z: 0 }
  let sown = 0
  const mainOf = (act: number): GuardView['act'] => act === 1 ? 'put' : act === 10 ? 'setLamp' : 'swing'
  const hereOf = (act: number): GuardAct | null => act === 1 || act === 10 ? null : act ? acts[act] : null
  const able = (g: Guard) => inside && !(paused && !link) && !look.on && !g.me.down
  /** What there is to do here, or 0. The table and the shelf are one's own house's: in a room levels are picked before. */
  function actNow(g: Guard) {
    const act = actAt(g, book && !link)
    return link && act === 3 ? nearestPost(g) >= 0 ? 2 : 0 : act
  }
  function sayPlace(g: Guard) {
    pose.x = g.me.x
    pose.z = g.me.z
    pose.yaw = g.me.yaw
    said = 0
    // Nothing to say before the room has put one somewhere.
    if (at >= 0) link?.send({ type: 'house_pose', round, at, ...pose })
  }
  /** The room is told; what it makes of it comes back with its next word. */
  function deed(g: Guard, what: HouseDeed, id?: FighterId) {
    // From where one stands now, not from where one was a tenth of a second ago.
    if (what !== 'pick' && what !== 'drop' && !g.me.down) sayPlace(g)
    link?.send({ type: 'house_do', round, seq: ++seq, what, id })
  }
  /** Until a blow lands one turns along with whoever it is meant for: the rules at once, the body within a few frames. */
  function follow(g: Guard, walker: Walker, dt: number) {
    if (g.me.swing >= landsAt(g.me)) return
    aim(g, g.me)
    const turn = Math.atan2(Math.sin(g.me.yaw - walker.yaw), Math.cos(g.me.yaw - walker.yaw)), most = dt * 30
    walker.yaw += Math.max(-most, Math.min(most, turn))
  }
  /** The film of a loss is heard as well: the pieces as they meet, and the lock. */
  function stepFilm(g: Guard, dt: number) {
    const was = look.t
    stepLook(look, g, dt)
    if (look.on !== 2) return
    if (was < film.merge && look.t >= film.merge) on.happened(news.relit)
    if (was < film.open && look.t >= film.open) on.happened(news.placed)
  }
  function stepRoom(g: Guard, dt: number, walker: Walker) {
    const { me } = g
    said += dt
    if (look.on) {
      const tour = look.on === 1
      stepFilm(g, dt)
      // Nobody waits for whoever still looks at the map.
      if (tour && look.on && g.phase !== 'calm') endLook(look, g)
      if (tour && !look.on) toured = true
      if (look.on === 2) {
        if (said >= beatEvery) sayPlace(g)
        return tell()
      }
    }
    if (placed) {
      placed = false
      walker.x = me.x
      walker.z = me.z
      walker.yaw = me.yaw
    } else if (!me.down) {
      me.x = walker.x
      me.z = walker.z
      me.yaw = walker.yaw
      follow(g, walker, dt)
    }
    stepMirror(mirror, g, self, dt)
    if (Math.abs(me.pushX) + Math.abs(me.pushZ) > 0.05 && !me.down) {
      place.x = me.x + me.pushX * Math.min(dt, 0.05)
      place.z = me.z + me.pushZ * Math.min(dt, 0.05)
      settleOver(place)
      walker.x = me.x = place.x
      walker.z = me.z = place.z
    }
    me.pushX *= Math.exp(-dt * 7)
    me.pushZ *= Math.exp(-dt * 7)
    if (said >= beatEvery || said >= poseEvery && !me.down && (Math.abs(me.x - pose.x) + Math.abs(me.z - pose.z) > 0.01 || Math.abs(me.yaw - pose.yaw) > 0.02)) sayPlace(g)
    if (g.phase === 'lost') startLook(look, g, 2)
    hear(g)
    tell()
  }
  function tell(force = false) {
    const g = guard
    if (!g || !inside) return
    act = actNow(g)
    room = !!g.carrying && canStand(g, g.me.x - Math.sin(g.me.yaw) * armsLength, g.me.z - Math.cos(g.me.yaw) * armsLength)
    if (g.me.charge < charge) charging++
    charge = g.me.charge
    const now = stamp(g, act, room)
    const count = standing(g)
    const could = !g.carrying && !g.me.down && (g.phase === 'calm' || g.phase === 'wave') && nearestPost(g) >= 0
    const bitten = hitNow(g), rests = !demo && restsNow(g.me)
    const deep = g.me.z < otherGate.z - yardFrom
    // Within reach of the racket, in the step of the lesson that is about it.
    const beside = demo?.step === 6 && !!g.hint && Math.hypot(g.me.x - g.hint.x, g.me.z - g.hint.z) < 1.55
    const there = beside || !!g.carrying && !!g.hint && Math.hypot(g.me.x - Math.sin(g.me.yaw) * armsLength - g.hint.x, g.me.z - Math.cos(g.me.yaw) * armsLength - g.hint.z) < overPlot
    const opening = openingHole(g), opensIn = opening < 0 ? 0 : Math.ceil(g.wait), soon = Math.ceil(risesIn(g)), high = floodNow(), gone = g.sinceWashed < 3 ? g.washed : 0
    // The loss is told once the last one has been followed into the arch, however slow the frames are.
    const ended = g.phase === 'lost' && look.t >= lostFor
    if (now === told && count === stood && could === pullable && rests === resting && blowOf(g.me) === blow && rung === charging && bitten === hit && look.on === looked && look.beat === beat && there === spot && (demo?.step ?? 0) === lesson && deep === yard && turned > 0 === shut && ended === over && opensIn === opens && soon === rises && high === risen && gone === washed && !force) return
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
    resting = rests
    blow = blowOf(g.me)
    rung = charging
    told = now
    stood = count
    on.view({
      act: mainOf(act), here: demo ? null : hereOf(act), resting, blow, side: g.me.hero.gun && !demo ? 'shot' : null, charging, level: g.level.id, rush: rushesBegun(g), phase: g.phase === 'lost' && !ended ? 'wave' : g.phase, standing: placesLeft(g), light: g.light, power: g.me.power, down: g.me.down > 0,
      crowd: g.kinds.length, together: !!link, left: leftOf(g), struck: struckNow(g), hit, needs, spot, demo: demo?.step ?? 0, yard, shut, look: look.on, beat: look.beat, toured, holes: !!g.level.holes, opening, opensIn, risesIn: soon, risen: high, washed: gone, storm: storming(g), ways: openWays(g), places: openPlaces(g),
      dark: g.areas.flatMap(({ hold }, i) => hold > 0 ? [] : [i]), carrying: g.carrying, room, pullable, placed: g.posts.filter((p) => p.on).map(({ id }) => id), mates: g.mates, stars: stars(g),
    })
  }
  function hear(g: Guard) {
    // In a room what happens to one alone is told apart.
    const flags = g.news | g.me.news
    if (!flags) return
    g.news = g.me.news = 0
    on.happened(flags)
  }
  return {
    get guard() { return guard },
    /** Whether the fight is one of a room. */
    together: () => link !== null,
    /** A level the room has laid out, or null: back to one's own house, which is laid out anew from what was kept. */
    room(laid: HouseLaid | null, seat = '', to: HouseLink | null = null) {
      if (laid && link && laid.round === round) {
        // The line was cut and is back: the room counts deeds from the start again.
        link = to
        seq = 0
        return
      }
      endLook(look, guard)
      toured = false
      demo = null
      turned = 0
      guard = null
      link = laid && to
      if (!laid || !link) {
        link = null
        round = -1
        return
      }
      const [first, ...others] = laid.people
      const g = guard = createGuard(forMany(levels[laid.level - 1], laid.people.length), first.mates, laid.seed)
      for (const { mates } of others) join(g, mates)
      laid.people.forEach(({ look }, i) => { wear(g.people[i], heroOf(look)) })
      self = Math.max(0, laid.people.findIndex((one) => one.seat === seat))
      g.me = g.people[self]
      round = laid.round
      seq = 0
      at = -1
      said = 0
      placed = true
      tell(true)
    },
    onward() { link?.send({ type: 'house_next', round }) },
    /** What the room says of the fight. */
    hear(state: HouseState) {
      const g = guard
      // Once all is lost, the crowd at the gate is this phone's own film.
      if (!g || !link || state.round !== round || g.phase === 'lost') return
      const row = state.people[self], put = Number(row[15]) !== at
      hearState(mirror, g, state, self)
      const { me } = g
      // Whom one has just taken up stays in the hand until the room has heard of it.
      if (Number(row[16]) >= seq) me.carrying = (row[10] || null) as FighterId | null
      if (!put) return
      at = Number(row[15])
      me.x = Number(row[0])
      me.z = Number(row[1])
      me.yaw = Number(row[2])
      me.pushX = me.pushZ = 0
      placed = true
    },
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
    /** Gives the view back at once from a tour; over a lost level it goes to the end of the film at the gate, which is told as lost then. */
    skip() {
      if (look.on === 2) {
        look.t = lostFor
        return tell()
      }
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
      wear(guard.me, hero)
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
    closed: () => inside && (!!demo || !!link),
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
    /** Lays a level out from its very start: quiet, with all its light and nobody standing, and oneself right inside the gate. */
    start(level: Level, mates: readonly Mate[], seed: number) {
      endLook(look, guard)
      toured = false
      demo = null
      turned = 0
      guard = createGuard(level, mates, sown = seed)
      wear(guard.me, hero)
      tell(true)
    },
    /** The level that was left, which has begun anew since, and is not toured again. Whoever has grown a heart meanwhile has it here too. */
    resume(level: number, mates: readonly Mate[]) {
      if (guard?.level.id !== level || guard.phase !== 'calm') return false
      guard.mates = mates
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
      // Walking out is starting over: nobody is left standing, and all the light is back.
      if (guard && !link && (guard.phase === 'calm' || guard.phase === 'wave')) {
        guard = createGuard(guard.level, guard.mates, ++sown)
        wear(guard.me, hero)
      }
      on.view(null)
    },
    setPaused(on: boolean) { paused = on },
    /** Whether the shelf has its book: only once hearts are known. */
    setBook(on: boolean) { book = on },
    spots: (): HouseSpots => ({
      people: link && guard ? guard.people.flatMap(({ x, z, gone }, seat) => seat === self || gone ? [] : [{ seat, x, z }]) : undefined,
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
      // Menus stop one's own fight, never that of others.
      if (!g || !inside || paused && !link) return
      turned = Math.max(0, turned - dt)
      if (link) return stepRoom(g, Math.min(dt, 0.1), walker)
      if (look.on === 3) {
        // Watched, not fought: they run on, and nobody touches whoever looks on.
        stepLook(look, g, dt)
        g.me.safe = 1
      } else if (look.on) {
        const tour = look.on === 1
        stepFilm(g, dt)
        if (tour && !look.on) toured = true
        return tell()
      }
      const { me } = g
      if (!me.down) {
        me.x = walker.x
        me.z = walker.z
        me.yaw = walker.yaw
        follow(g, walker, dt)
        // The first blow of all never goes past the one it is meant for.
        if (demo?.step === 6 && g.hint && spot && me.swing < landsAt(me)) walker.yaw = me.yaw = Math.atan2(me.x - g.hint.x, me.z - g.hint.z)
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
    /** What one's skin brings. In a room it stays what one came in with, for the room counts by that. */
    setHero(now: Hero) {
      if (hero === now) return
      hero = now
      if (link || !guard) return
      wear(guard.me, hero, guard.phase === 'calm')
      tell(true)
    },
    /** One has transformed: asked again whenever it is so, for every level begins untransformed. */
    change() {
      if (guard && inside && change(guard.me) && link) deed(guard, 'change')
    },
    /** The beam by its own button, whatever the other button would do now. */
    strike(): boolean {
      const g = guard
      if (!g || !inside || paused && !link || look.on || !g.me.hero.beam || demo && demo.step < 6 || !swing(g)) return false
      if (link) deed(g, 'swing')
      tell()
      return true
    },
    /** One bullet by its own small button. */
    shoot(): boolean {
      const g = guard
      if (!g || !able(g) || demo || !swing(g, true)) return false
      if (link) deed(g, 'shoot')
      tell()
      return true
    },
    /** The big button: the blow, whatever one stands beside (owner, 2027-01-02), or down with what is in one's hands. */
    act(): GuardAct | null {
      const g = guard
      if (!g || !able(g)) return null
      // In the lesson the keys do no more than the button that is lit.
      if (demo && (g.carrying ? !spot : demo.step < 6)) return null
      const what = mainOf(actNow(g))
      if (link) {
        // The blow and the empty hand show at once; who was hit and where a friend stands is for the room to say.
        if (what === 'swing') { if (swing(g)) deed(g, what) }
        else if (what === 'put') {
          if (canStand(g, g.me.x - Math.sin(g.me.yaw) * armsLength, g.me.z - Math.cos(g.me.yaw) * armsLength)) {
            deed(g, what)
            g.carrying = null
          }
        } else deed(g, 'setLamp')
        tell()
        return what
      }
      // The lesson has no small button, so there the big one never has to wait.
      if (what === 'swing') swing(g, !!demo && !!g.me.hero.gun && !charged(g.me))
      else if (what === 'setLamp') setLantern(g)
      else putDown(g, g.me.x - Math.sin(g.me.yaw) * armsLength, g.me.z - Math.cos(g.me.yaw) * armsLength, g.me.yaw)
      hear(g)
      tell()
      return what
    },
    /** The small button for what one stands beside. The table and the shelf open in the HUD. */
    use(): GuardAct | null {
      const g = guard
      if (!g || !able(g) || demo) return null
      const what = hereOf(actNow(g))
      if (!what) return null
      if (link) { if (what !== 'table' && what !== 'book') deed(g, what as HouseDeed) }
      else {
        if (what === 'pour') pour(g)
        else if (what === 'pad') floatPad(g)
        else if (what === 'kindle') kindle(g)
        else if (what === 'fell') fell(g)
        else if (what === 'takeLamp') takeLantern(g)
        else if (what === 'lift') lift(g, nearestPost(g))
        hear(g)
      }
      tell()
      return what
    },
    /** Begins the round now, from wherever one stands, once somebody stands guard. */
    begin() {
      const g = guard
      if (!g || !inside || paused && !link || look.on || demo || needsFriend(g)) return
      if (link) return link.send({ type: 'house_start', round })
      ring(g)
      hear(g)
      tell()
    },
    pick(id: FighterId) {
      const picked = !!guard && inside && pick(guard, id)
      if (picked && link) deed(guard!, 'pick', id)
      tell()
      return picked
    },
    canPick: (id: FighterId) => !!guard && canPick(guard, id),
    /** Takes away whoever stands beside one, and gives its light back. */
    pull() {
      if (guard && link) deed(guard, 'pull')
      else if (guard && inside && !paused) pull(guard, nearestPost(guard))
      tell()
    },
    drop() {
      if (guard) drop(guard)
      if (guard && link) deed(guard, 'drop')
      tell()
    },
  }
}
export type HouseGuard = ReturnType<typeof makeHouseGuard>
