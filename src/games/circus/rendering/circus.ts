// The whole circus on one canvas: the room behind the ring, the acts, the crowd and the sound.
import { Engine } from '@babylonjs/core/Engines/engine'
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine'
import type { Scene } from '@babylonjs/core/scene'
import type { Appearance } from '../../../characterAppearance'
import { flatWorld } from '../../../flatTone'
import { createBubble, type Bubble } from '../gameplay/bubble'
import { createChairs, overTower, type Chairs } from '../gameplay/chairs'
import { createBeams } from '../gameplay/beams'
import { createCannon, fireNow, type Cannon } from '../gameplay/cannon'
import { createChest } from '../gameplay/chest'
import { createDoves } from '../gameplay/doves'
import { createDrums, type Drums } from '../gameplay/drums'
import { createElephant } from '../gameplay/elephant'
import { createGala, galaStars, programme, type Gala } from '../gameplay/gala'
import { createGiraffe } from '../gameplay/giraffe'
import { createGlobe } from '../gameplay/globe'
import { createHats, type Hats } from '../gameplay/hats'
import { createHoops, type Hoops } from '../gameplay/hoops'
import { createJuggling, nextBall, type Juggling } from '../gameplay/juggling'
import { createLady, nextRing, type Lady } from '../gameplay/lady'
import { createLion, walkNow, type Lion } from '../gameplay/lion'
import { createMirror } from '../gameplay/mirror'
import { createMonkey, jumpNow, type Monkey } from '../gameplay/monkey'
import { createOstrich } from '../gameplay/ostrich'
import { createPairs } from '../gameplay/pairs'
import { createPenguins } from '../gameplay/penguins'
import { createPlates } from '../gameplay/plates'
import { recallOf, type Recall } from '../gameplay/recall'
import { createRabbits } from '../gameplay/rabbits'
import { createRope } from '../gameplay/rope'
import { createSeals, type Seals } from '../gameplay/seals'
import { calling, createSeesaw, pointing, type Seesaw } from '../gameplay/seesaw'
import { createShow, inputShow, stepShow, type Act, type Input, type Level, type Show } from '../gameplay/show'
import { createSilks } from '../gameplay/silks'
import { createSpinning } from '../gameplay/spinning'
import { createStrong, pushNow, type Strong } from '../gameplay/strong'
import { createWheel, throwNow, type Wheel } from '../gameplay/wheel'
import { createTrapeze, grabNow, ready as inTheLight, type Trapeze } from '../gameplay/trapeze'
import { actIds, isOpen, nextLevel, nextNight, nightsOpen, nights, type ActId, type CircusSave, type Stars } from '../save/circusSave'
import { makeBeams } from './acts/beams'
import { makeBubble } from './acts/bubble'
import { makeChairs } from './acts/chairs'
import { makeCannon } from './acts/cannon'
import { makeChest } from './acts/chest'
import { makeDoves } from './acts/doves'
import { makeDrums } from './acts/drums'
import { makeElephant } from './acts/elephant'
import { makeGala } from './acts/gala'
import { makeGiraffe } from './acts/giraffe'
import { makeGlobe } from './acts/globe'
import { makeHats } from './acts/hats'
import { makeHoops } from './acts/hoops'
import { makeJuggling } from './acts/juggling'
import { makeLady } from './acts/lady'
import { makeLion } from './acts/lion'
import { makeMirror } from './acts/mirror'
import { makeMonkey } from './acts/monkey'
import { makeOstrich } from './acts/ostrich'
import { makePairs } from './acts/pairs'
import { makePenguins } from './acts/penguins'
import { makePlates } from './acts/plates'
import { makeRabbits } from './acts/rabbits'
import { makeRope } from './acts/rope'
import { makeSeals } from './acts/seals'
import { makeSeesaw } from './acts/seesaw'
import { makeSilks } from './acts/silks'
import { makeSpinning } from './acts/spinning'
import { makeStrong } from './acts/strong'
import { makeWheel } from './acts/wheel'
import { makeTrapeze } from './acts/trapeze'
import type { ActView, Backstage } from './acts/view'
import { loadProps } from './models'
import { makeSound, type Sound } from './sound'
import { makeStage } from './stage'
import type { Mood } from './stage.hot'
import { makeWings, type Spot } from './wings'

const swipes = ['swipe-right', 'swipe-up', 'swipe-left', 'swipe-down'] as const
/** What the screen shows over the canvas. */
export type Seen = {
  place: 'wings' | 'ring' | 'between'
  act: ActId | null
  /** The level that is on, or none for the grand show. */ level: Level | null
  /** Its card stands before the act, which waits. */ card: boolean
  /** Set once the stars are out and one may go on. */ over: boolean
  /** Once the act has been passed, and a next act is open: a button leaves this act for it, and until it is tapped the levels go on. */ next: boolean
  /** What to do, shown by a hand until it has been done, and once more to whoever has just fallen. `wait` is the hand before its tap, `hold` presses and stays, `follow` runs along what is to be followed. */ lesson: 'left' | 'right' | 'drag' | 'wait' | 'tap' | 'here' | 'pick' | 'hold' | 'release' | 'follow' | typeof swipes[number] | null
  /** Where the hand lies on the screen, 0 to 1 from the left and the top, for a thing that is touched where it is seen. */ spot: { x: number; y: number } | null
  /** Drum beats left before the act goes on after a break. */ count: number
  /** For an act to remember: whose turn it is, and how far along the pattern. */ recall: Recall | null
  /** The rack they stand before, from 0, and how many racks are open. */ night: number
  open: number
}
export type CircusOptions = {
  look: Appearance
  calm: boolean
  muted: boolean
  save: CircusSave
  onSeen(seen: Seen): void
  /** Told once for every act that is passed, the moment it is. */ onPassed(id: ActId, stars: Stars): void
  makeEngine?: (canvas: HTMLCanvasElement) => AbstractEngine
  sound?: Sound
}
export type CircusView = {
  ready: Promise<void>
  spots(): Spot[]
  choose(id: ActId): void
  /** Along the racks: -1 to the one before, 1 to the next. */ turn(way: -1 | 1): void
  /** The whole act once more, from its first level. */ again(): void
  /** Leaves this act for the next one, once it is offered. */ next(): void
  /** Back to the room behind the ring. */ home(): void
  input(i: Input): void
  /** Everything stands still until `resume`, which counts the player in. */ pause(): void
  resume(): void
  setMuted(on: boolean): void
  setSave(save: CircusSave): void
  resize(): void
  /** Moves on by this much; the page's own frames do it otherwise. */ step(seconds: number): void
  render(): void
  readonly show: Show | null
  readonly scene: Scene
  dispose(): void
}

const chance = () => 1 + Math.floor(Math.random() * 1e6)
const rules: Record<ActId, () => Act> = { juggling: createJuggling, plates: () => createPlates(chance()), chairs: createChairs, rope: () => createRope(chance()), spinning: () => createSpinning(chance()), hats: () => createHats(chance()), trapeze: createTrapeze, silks: () => createSilks(chance()), seesaw: () => createSeesaw(chance()), chest: () => createChest(chance()), globe: () => createGlobe(chance()), hoops: () => createHoops(chance()), monkey: () => createMonkey(chance()), elephant: () => createElephant(chance()), lady: () => createLady(chance()), wheel: () => createWheel(chance()), cannon: () => createCannon(chance()), penguins: () => createPenguins(chance()), seals: () => createSeals(chance()), lion: () => createLion(chance()), strong: createStrong, doves: () => createDoves(chance()), mirror: () => createMirror(chance()), ostrich: () => createOstrich(chance()), bubble: () => createBubble(chance()), rabbits: () => createRabbits(chance()), giraffe: () => createGiraffe(chance()), pairs: () => createPairs(chance()), drums: () => createDrums(chance()), beams: () => createBeams(chance()), gala: () => createGala(programme.map((id) => ({ id, make: () => rules[id]() }))) }
const views: Record<ActId, (back: Backstage) => Promise<ActView>> = { juggling: makeJuggling, plates: makePlates, chairs: makeChairs, rope: makeRope, spinning: makeSpinning, hats: makeHats, trapeze: makeTrapeze, silks: makeSilks, seesaw: makeSeesaw, chest: makeChest, globe: makeGlobe, hoops: makeHoops, monkey: makeMonkey, elephant: makeElephant, lady: makeLady, wheel: makeWheel, cannon: makeCannon, penguins: makePenguins, seals: makeSeals, lion: makeLion, strong: makeStrong, doves: makeDoves, mirror: makeMirror, ostrich: makeOstrich, bubble: makeBubble, rabbits: makeRabbits, giraffe: makeGiraffe, pairs: makePairs, drums: makeDrums, beams: makeBeams, gala: (back) => makeGala(back, (id, on) => views[id](on)) }
/** Shown through the whole first part: the right moment, or the thing that calls, takes more than one to learn. */
const longLesson: ReadonlySet<ActId> = new Set(['chairs', 'spinning', 'trapeze', 'seesaw', 'chest', 'globe', 'hoops', 'monkey', 'elephant', 'lady', 'wheel', 'cannon', 'penguins', 'seals', 'lion', 'strong', 'doves', 'mirror', 'ostrich', 'bubble', 'rabbits', 'giraffe', 'pairs', 'drums', 'beams'])
const listening: ReadonlySet<ActId> = new Set(['hoops', 'seals', 'drums'])
const beatOfCount = 0.5
/** How long the card of a level stands, and how long a passed level is cheered before the next one. */
const cardTime = 1.6, cheerTime = 3.8
const openEngine = (canvas: HTMLCanvasElement): AbstractEngine => new Engine(canvas, true, { adaptToDeviceRatio: false, powerPreference: 'high-performance', doNotHandleContextLost: true })

export function mountCircus(canvas: HTMLCanvasElement, options: CircusOptions): CircusView {
  flatWorld()
  const engine = (options.makeEngine ?? openEngine)(canvas), stage = makeStage(engine as Engine, options.calm), sound = options.sound ?? makeSound()
  sound.setMuted(options.muted)
  let save = options.save, gone = false, paused = false
  let wings: Awaited<ReturnType<typeof makeWings>> | null = null, back: Backstage | null = null
  let act: { id: ActId; view: ActView; level: Level; show: Show } | null = null
  /** When each sea lion was last heard. */
  const played = [-9, -9, -9]
  let place: Seen['place'] = 'between', replaying = false, told = 0, applause = 0, still = 0, belled = 0, over = false, count = 0, sinceBeat = 0, knocks = 0, stuck = -1, overAt = 0, noted = -9, card = 0
  const hit = [-9, -9]
  let seen: Seen | null = null, leaving = false, goTo: ActId | null = null

  const ready = (async () => {
    const white = stage.geometry.paint('circus things', '#ffffff'), props = await loadProps(stage.scene)
    if (gone) return
    back = { stage, props, look: options.look, white }
    wings = await makeWings(back)
    if (gone) return
    wings.setStars(save)
    wings.go(nextNight(save), true)
    stage.through('wings', () => {}, () => { place = 'wings'; tell() })
  })()

  /** The act that is on: in the grand show the one of the moment. */
  const on = () => act!.view.inside?.(act!.show) ?? act!
  /** What a passed act is worth: the level that was on, or the stars of the grand show. */
  const score = (falls: number): Stars => act!.id === 'gala' ? galaStars(falls) : act!.level
  /** The act after this one, once this one has been passed and that one is open. */
  const nextAct = (): ActId | null => {
    if (!act || act.id === 'gala' || !save.levels[act.id]) return null
    const id = actIds[actIds.indexOf(act.id) + 1]
    return id && isOpen(save, id) && nights.findIndex((acts) => (acts as readonly ActId[]).includes(id)) < nightsOpen(save) ? id : null
  }
  /** The level that comes after the one just passed, if any. */
  const further = (): Level | null => !act || act.id === 'gala' || act.level === 3 ? null : act.level + 1 as Level
  function lessonOf(): Seen['lesson'] {
    if (place !== 'ring' || !act || act.show.phase !== 'play' || count || card > 0) return null
    const { part, bulbs } = act.show
    if (stuck !== bulbs && !(part === 'learn' && (bulbs === 0 || longLesson.has(act.id)))) return null
    const now = on()
    if (now.id === 'chairs') return overTower(now.show.act as Chairs) ? 'tap' : 'wait'
    if (now.id === 'plates' || now.id === 'rope') return 'drag'
    if (now.id === 'spinning') return now.view.points?.(now.show) ? 'here' : null
    if (now.id === 'hats') return (now.show.act as Hats).stage === 'choose' ? 'pick' : null
    if (now.id === 'trapeze') { const fly = now.show.act as Trapeze; return fly.phase !== 'swing' ? grabNow(fly) ? 'hold' : null : inTheLight(fly) ? 'release' : 'hold' }
    if (now.id === 'hoops') return now.view.points?.(now.show) ? 'here' : null
    if (now.id === 'wheel') return throwNow(now.show.act as Wheel) ? 'tap' : 'wait'
    if (now.id === 'cannon') { const gun = now.show.act as Cannon; return gun.way !== 3 ? fireNow(gun) ? 'tap' : 'wait' : gun.flown >= 0 ? null : fireNow(gun) ? 'release' : 'hold' }
    if (now.id === 'bubble') { const b = now.show.act as Bubble; return b.away >= 0 ? null : b.way === 3 ? b.size < b.target - b.gap * 0.25 ? b.clock * 3 % 1 < 0.5 ? 'tap' : 'wait' : 'wait' : b.way === 2 ? Math.abs(b.size - b.target) < b.gap ? 'release' : 'hold' : b.size < b.target - b.gap * 0.5 ? 'hold' : 'release' }
    if (now.id === 'seals' || now.id === 'mirror' || now.id === 'ostrich' || now.id === 'rabbits' || now.id === 'giraffe' || now.id === 'pairs' || now.id === 'drums' || now.id === 'beams') return now.view.points?.(now.show) ? 'here' : null
    if (now.id === 'lion') { const lion = now.show.act as Lion; return lion.stage !== 'walk' ? null : walkNow(lion) ? 'hold' : 'release' }
    // The hand hammers: again and again, quickly.
    if (now.id === 'strong' && act.level === 2) return pushNow(now.show.act as Strong) ? 'tap' : 'wait'
    if (now.id === 'strong' && act.level === 3) return now.view.points?.(now.show) ? 'here' : null
    if (now.id === 'strong') { const { upAt, clock } = now.show.act as Strong; return upAt >= 0 ? null : clock * 4 % 1 < 0.5 ? 'tap' : 'wait' }
    if (now.id === 'monkey') return jumpNow(now.show.act as Monkey) ? 'tap' : 'wait'
    if (now.id === 'lady') { const lady = now.show.act as Lady, ring = nextRing(lady); return !ring ? null : lady.y + lady.speed * 0.2 < ring.y ? 'hold' : 'release' }
    // On level 3 of the elephant the hand presses where the water is to fall.
    if (now.id === 'elephant' && act.level === 3) return now.view.points?.(now.show) ? 'here' : null
    if (now.id === 'silks' || now.id === 'globe' || now.id === 'chest' || now.id === 'elephant' || now.id === 'penguins' || now.id === 'doves') return now.view.points?.(now.show) ? 'follow' : null
    // On level 2 the way is done by heart: the hand helps only whoever has waited too long.
    if (now.id === 'seesaw' && act.level === 2) { const board = now.show.act as Seesaw; return board.phase === 'flight' ? swipes[pointing(board)] ?? null : null }
    if (now.id === 'seesaw') return swipes[calling(now.show.act as Seesaw)] ?? null
    const next = nextBall(now.show.act as Juggling)
    return next && next.hand < 0 ? 'left' : 'right'
  }
  /** Tells the page only what is new. */
  function tell() {
    const offered = (place === 'ring' || replaying) && nextAct() !== null, lesson = lessonOf(), now = act && on(), there = lesson === 'here' || lesson === 'follow' ? now!.view.points!(now!.show)! : null, at = there && stage.screenAt(there[0], there[1], there[2])
    const x = at ? Math.round(at[0] * 200) / 200 : -1, y = at ? Math.round(at[1] * 200) / 200 : -1, id = now?.id ?? null, night = wings?.night ?? 0, open = wings?.open ?? 1, level = act && act.id !== 'gala' ? act.level : null, standing = card > 0
    const recall = place === 'ring' && now && act!.show.phase === 'play' && !standing && !count ? recallOf(now.id, now.show.act) : null
    if (seen && seen.place === place && seen.act === id && seen.level === level && seen.card === standing && seen.over === over && seen.next === offered && seen.lesson === lesson && (seen.spot?.x ?? -1) === x && (seen.spot?.y ?? -1) === y && seen.count === count && seen.night === night && seen.open === open && seen.recall?.doing === recall?.doing && seen.recall?.total === recall?.total && seen.recall?.done === recall?.done && seen.recall?.back === recall?.back) return
    seen = { place, act: id, level, card: standing, over, next: offered, lesson, spot: at && { x, y }, count, night, open, recall }
    options.onSeen(seen)
  }

  function begin() {
    if (!act) return
    act.show = createShow(rules[act.id](), act.level)
    told = applause = still = belled = knocks = 0
    hit[0] = hit[1] = -9
    sound.greet()
    over = false
    stuck = -1
    card = act.id === 'gala' ? 0 : cardTime
    stage.setMood('watch'); sound.mood('watch'); stage.setBulbs(0); stage.showStars(0); stage.stepBack(0)
  }

  function listen(seconds: number) {
    const { show } = act!, now = on(), { id } = now
    applause = Math.max(0, applause - seconds)
    // Every ring has a note of its own, in the song and under the finger.
    if (id === 'hoops') { const { lit, litAt } = now.show.act as Hoops; if (lit >= 0 && litAt !== noted) sound.knock(lit * 2 + 1); noted = litAt }
    if (id === 'seals') { const { tossed, clock } = now.show.act as Seals; for (let who = 0; who < 3; who++) if (tossed[who] !== played[who]) { if (clock - tossed[who] < 0.2) sound.knock(who * 2 + 1); played[who] = tossed[who] } }
    if (id === 'drums') { const { struck } = now.show.act as Drums; for (let side = 0; side < 2; side++) if (struck[side] !== hit[side]) { if (struck[side] > hit[side]) sound.strike(side); hit[side] = struck[side] } }
    if (told !== show.beats) {
      const beat = show.beat
      told = show.beats
      stage.setBulbs(show.bulbs)
      if ((beat === 'good' && id !== 'hoops' && id !== 'seals') || beat === 'near' || beat === 'bulb' || beat === 'hush') sound.knock(knocks++)
      if (beat === 'bulb') { applause = 2.2; sound.cheer() }
      if (beat === 'near') { stage.gasp(); sound.gasp() }
      if (beat === 'fall') { stage.gasp(); sound.gasp(); sound.tumble(id); applause = knocks = 0; stuck = show.bulbs }
      if (beat === 'won') {
        still = 0.12
        options.onPassed(act!.id, score(show.falls))
        return
      }
    }
    // After a fall they clap to cheer the artist on.
    if (show.phase === 'fall' && show.at > 1.4) applause = 1.2
    const mood: Mood = show.phase === 'won' ? 'burst' : show.phase === 'fall' ? applause > 0 ? 'clap' : 'watch' : act!.id === 'gala' ? (show.act as Gala).stage === 'cheer' ? 'burst' : (show.act as Gala).stage === 'change' ? 'watch' : 'hush' : show.part === 'breath' ? 'hush' : applause > 0 || show.part === 'rush' ? 'clap' : 'watch'
    stage.setMood(mood); sound.mood(mood)
    if (show.phase !== 'won') return
    stage.stepBack(0.12)
    const earned = score(show.falls)
    if (belled === 0 && show.at >= 2.5) stage.showStars(earned)
    if (belled < 3 && show.at >= 2.5 + belled * 0.32) { if (belled < earned) sound.star(belled); belled++ }
    // A level passed leads straight into the next one; only the last waits for a tap.
    const level = further()
    if (level) { if (show.at >= cheerTime) play(level) }
    else if (show.at >= 4) finish()
  }
  function finish() {
    if (over || !act) return
    const earned = score(act.show.falls)
    if (belled === 0) { stage.showStars(earned); sound.star(earned - 1) }
    belled = 3
    over = true
    overAt = act.show.at
  }
  /** A tap once all is done: it brings the stars out, and the next one leads back to the costumes. Neither takes the hurried last tap of the act. */
  function goOn() {
    if (further()) return
    if (!over && act!.show.at > 1.2) finish()
    else if (over && act!.show.at > overAt + 0.7) home()
  }

  /** The same act, on this level, behind the velvet. */
  function play(level: Level) {
    replaying = true
    between()
    const go = () => { if (!gone) stage.through('ring', () => { act!.level = level; begin(); act!.view.draw(act!.show, 0) }, () => { replaying = false; place = 'ring'; tell() }) }
    const early = act?.view.rewind?.()
    if (early) void early.then(go)
    else go()
  }

  function step(seconds: number) {
    if (paused || gone) return
    if (leaving && !stage.passing) home()
    if (count > 0) {
      sinceBeat += seconds
      if (sinceBeat >= beatOfCount) { sinceBeat = 0; count--; if (count) sound.count() }
      tell()
      return
    }
    // Everything is caught, and for a blink the whole tent stands still.
    if (still > 0) { still -= seconds; return }
    // The act waits behind the card of its level.
    if (place === 'ring' && act) { if (card > 0) card -= seconds; else { stepShow(act.show, seconds); listen(seconds) } }
    if (stage.view === 'wings') wings?.draw(seconds)
    else if (act && still <= 0) act.view.draw(act.show, seconds)
    stage.update(seconds)
    music()
    sound.step(seconds, stage.clock)
    tell()
  }
  const between = () => { place = 'between'; tell() }
  /** The night of the act that is on, or of the rack one is looking at. In the grand show it is the last. */
  function music() {
    const inRing = stage.view !== 'wings' && act
    const index = inRing ? nights.findIndex((acts) => (acts as readonly ActId[]).includes(act!.id)) : wings?.night
    // Where a player listens for notes or for the beat, no tune plays over them.
    if (index !== undefined) sound.night(index, !inRing || !listening.has(on().id))
  }
  function home() {
    if (place !== 'ring') return
    // Between two acts of the grand show the velvet has to open first.
    if (stage.passing) { leaving = true; return }
    leaving = false
    count = 0
    between()
    sound.mood('watch')
    const open = wings!.open
    stage.through('wings', () => { act?.view.dispose(); act = null; over = false; stage.setMood('watch'); wings?.setStars(save) }, () => {
      place = 'wings'
      // A rack that has just lit up is the place to go.
      if (wings!.open > open) wings!.go(wings!.open - 1)
      tell()
      // The next act was asked for: it is chosen as soon as the costumes are there.
      if (goTo) { const id = goTo; goTo = null; api.choose(id) }
    })
  }

  let last = performance.now()
  function frame() {
    const now = performance.now()
    step(Math.min(0.05, (now - last) / 1000))
    last = now
    stage.scene.render()
  }
  function resize() {
    engine.setHardwareScalingLevel(1 / Math.min(2, globalThis.devicePixelRatio || 1))
    engine.resize()
  }
  resize()
  engine.runRenderLoop(frame)

  const api: CircusView = {
    ready, resize, step,
    render() { stage.scene.render() },
    scene: stage.scene,
    get show() { return act?.show ?? null },
    spots() { return wings?.spots(canvas.clientWidth || 1, canvas.clientHeight || 1) ?? [] },
    choose(id) {
      if (place !== 'wings' || !back || !wings || nights.findIndex((acts) => (acts as readonly ActId[]).includes(id)) >= wings.open || !isOpen(save, id)) return
      sound.unlock()
      between()
      const room = wings
      void views[id](back).then((view) => {
        if (gone) { view.dispose(); return }
        act?.view.dispose()
        const level = nextLevel(save, id)
        act = { id, view, level, show: createShow(rules[id](), level) }
        stage.setHues(view.hues)
        stage.setTint(view.tint ?? [1, 1, 1])
        stage.setWidth(view.width, view.lower)
        sound.knock(4)
        room.change(id, view, () => stage.through('ring', () => { room.rest(); begin(); act!.view.draw(act!.show, 0.001) }, () => { place = 'ring'; tell() }))
      }, (error) => {
        console.warn(`Circus act ${id} could not be put on.`, error)
        if (!gone) { place = 'wings'; tell() }
      })
    },
    turn(way) {
      const next = (wings?.night ?? 0) + way
      if (place !== 'wings' || !wings || !nights[next] || next >= wings.open) return
      wings.go(next)
      sound.knock(2)
      tell()
    },
    again() { if (place === 'ring' && act && over) play(1) },
    next() { const id = nextAct(); if ((place === 'ring' || replaying) && id) { goTo = id; leaving = true; home() } },
    home,
    input(i) {
      if (i.kind === 'down') sound.unlock()
      if (place !== 'ring' || !act || paused || count || card > 0) return
      if (act.show.phase === 'won') { if (i.kind === 'down') goOn(); return }
      // Things that are touched where they are seen take the finger in the act's own measure.
      const { half, middle } = on().view
      if (half && middle !== undefined && i.kind !== 'key') {
        const [x, y] = stage.placeAt(i.x, i.y ?? 0)
        inputShow(act.show, { kind: i.kind, x: x / half, y: (y - middle) / half })
        return
      }
      inputShow(act.show, half && i.kind !== 'key' ? { kind: i.kind, x: stage.metresAt(i.x) / half } : i)
    },
    pause() { paused = true },
    resume() {
      if (!paused) return
      paused = false
      last = performance.now()
      if (place !== 'ring' || !act || act.show.phase === 'won') return
      count = 3
      sinceBeat = 0
      sound.count()
      tell()
    },
    setMuted(on) { sound.setMuted(on) },
    setSave(next) { save = next },
    dispose() {
      if (gone) return
      gone = true
      sound.setMuted(true)
      sound.dispose()
      engine.stopRenderLoop(frame)
      stage.scene.dispose()
      engine.dispose()
    },
  }
  return api
}
