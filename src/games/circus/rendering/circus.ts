// The whole circus on one canvas: the room behind the ring, the acts, the crowd and the sound.
import { Engine } from '@babylonjs/core/Engines/engine'
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine'
import type { Scene } from '@babylonjs/core/scene'
import type { Appearance } from '../../../characterAppearance'
import { flatWorld } from '../../../flatTone'
import { createChairs } from '../gameplay/chairs'
import { createHats, type Hats } from '../gameplay/hats'
import { createJuggling, nextBall, type Juggling } from '../gameplay/juggling'
import { createPlates } from '../gameplay/plates'
import { createRope } from '../gameplay/rope'
import { createShow, inputShow, starsOf, stepShow, type Act, type Input, type Show } from '../gameplay/show'
import { createSpinning } from '../gameplay/spinning'
import { nextNight, nights, type ActId, type CircusSave, type Stars } from '../save/circusSave'
import { makeChairs } from './acts/chairs'
import { makeHats } from './acts/hats'
import { makeJuggling } from './acts/juggling'
import { makePlates } from './acts/plates'
import { makeRope } from './acts/rope'
import { makeSpinning } from './acts/spinning'
import type { ActView, Backstage } from './acts/view'
import { loadProps } from './models'
import { makeSound, type Sound } from './sound'
import { makeStage } from './stage'
import type { Mood } from './stage.hot'
import { makeWings, type Spot } from './wings'

/** What the screen shows over the canvas. */
export type Seen = {
  place: 'wings' | 'ring' | 'between'
  act: ActId | null
  /** Set once the stars are out and one may go on. */ over: boolean
  /** The first thing to do, shown by a hand until it has been done. */ lesson: 'left' | 'right' | 'drag' | 'tap' | 'swipe' | 'pick' | null
  /** Drum beats left before the act goes on after a break. */ count: number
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
  again(): void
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
const rules: Record<ActId, () => Act> = { juggling: createJuggling, plates: () => createPlates(chance()), chairs: createChairs, rope: () => createRope(chance()), spinning: () => createSpinning(chance()), hats: () => createHats(chance()) }
const views: Record<ActId, (back: Backstage) => Promise<ActView>> = { juggling: makeJuggling, plates: makePlates, chairs: makeChairs, rope: makeRope, spinning: makeSpinning, hats: makeHats }
const beatOfCount = 0.5
const openEngine = (canvas: HTMLCanvasElement): AbstractEngine => new Engine(canvas, true, { adaptToDeviceRatio: false, powerPreference: 'high-performance', doNotHandleContextLost: true })

export function mountCircus(canvas: HTMLCanvasElement, options: CircusOptions): CircusView {
  flatWorld()
  const engine = (options.makeEngine ?? openEngine)(canvas), stage = makeStage(engine as Engine, options.calm), sound = options.sound ?? makeSound()
  sound.setMuted(options.muted)
  let save = options.save, gone = false, paused = false
  let wings: Awaited<ReturnType<typeof makeWings>> | null = null, back: Backstage | null = null
  let act: { id: ActId; view: ActView; show: Show } | null = null
  let place: Seen['place'] = 'between', told = 0, applause = 0, still = 0, belled = 0, over = false, count = 0, sinceBeat = 0, knocks = 0
  let seen: Seen | null = null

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

  function lessonOf(): Seen['lesson'] {
    if (place !== 'ring' || !act || act.show.phase !== 'play' || act.show.part !== 'learn' || act.show.bulbs > 0 || count) return null
    if (act.id === 'chairs') return 'tap'
    if (act.id === 'plates' || act.id === 'rope') return 'drag'
    if (act.id === 'spinning') return 'swipe'
    if (act.id === 'hats') return (act.show.act as Hats).stage === 'choose' ? 'pick' : null
    const next = nextBall(act.show.act as Juggling)
    return next && next.hand < 0 ? 'left' : 'right'
  }
  /** Tells the page only what is new. */
  function tell() {
    const lesson = lessonOf(), id = act?.id ?? null, night = wings?.night ?? 0, open = wings?.open ?? 1
    if (seen && seen.place === place && seen.act === id && seen.over === over && seen.lesson === lesson && seen.count === count && seen.night === night && seen.open === open) return
    seen = { place, act: id, over, lesson, count, night, open }
    options.onSeen(seen)
  }

  function begin() {
    if (!act) return
    act.show = createShow(rules[act.id]())
    told = applause = still = belled = knocks = 0
    over = false
    stage.setMood('watch'); sound.mood('watch'); stage.setBulbs(0); stage.showStars(0); stage.stepBack(0)
  }

  function listen(seconds: number) {
    const { show, id } = act!
    applause = Math.max(0, applause - seconds)
    if (told !== show.beats) {
      const beat = show.beat
      told = show.beats
      stage.setBulbs(show.bulbs)
      if (beat === 'good' || beat === 'near' || beat === 'bulb' || beat === 'hush') sound.knock(knocks++)
      if (beat === 'bulb') { applause = 2.2; sound.cheer() }
      if (beat === 'near') { stage.gasp(); sound.gasp() }
      if (beat === 'fall') { stage.gasp(); sound.gasp(); sound.tumble(id); applause = knocks = 0 }
      if (beat === 'won') {
        still = 0.12
        options.onPassed(id, starsOf(show.falls))
        return
      }
    }
    // After a fall they clap to cheer the artist on.
    if (show.phase === 'fall' && show.at > 1.4) applause = 1.2
    const mood: Mood = show.phase === 'won' ? 'burst' : show.phase === 'fall' ? applause > 0 ? 'clap' : 'watch' : show.part === 'breath' ? 'hush' : applause > 0 || show.part === 'rush' ? 'clap' : 'watch'
    stage.setMood(mood); sound.mood(mood)
    if (show.phase !== 'won') return
    stage.stepBack(0.12)
    const earned = starsOf(show.falls)
    if (belled === 0 && show.at >= 2.5) stage.showStars(earned)
    if (belled < 3 && show.at >= 2.5 + belled * 0.32) { if (belled < earned) sound.star(belled); belled++ }
    if (show.at >= 4) over = true
  }

  function step(seconds: number) {
    if (paused || gone) return
    if (count > 0) {
      sinceBeat += seconds
      if (sinceBeat >= beatOfCount) { sinceBeat = 0; count--; if (count) sound.count() }
      tell()
      return
    }
    // Everything is caught, and for a blink the whole tent stands still.
    if (still > 0) { still -= seconds; return }
    if (place === 'ring' && act) { stepShow(act.show, seconds); listen(seconds) }
    if (stage.view === 'wings') wings?.draw(seconds)
    else if (act && still <= 0) act.view.draw(act.show, seconds)
    stage.update(seconds)
    sound.step(seconds, stage.clock)
    tell()
  }
  const between = () => { place = 'between'; tell() }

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

  return {
    ready, resize, step,
    render() { stage.scene.render() },
    scene: stage.scene,
    get show() { return act?.show ?? null },
    spots() { return wings?.spots(canvas.clientWidth || 1, canvas.clientHeight || 1) ?? [] },
    choose(id) {
      if (place !== 'wings' || !back || !wings || nights.findIndex((acts) => (acts as readonly ActId[]).includes(id)) >= wings.open) return
      sound.unlock()
      between()
      const room = wings
      void views[id](back).then((view) => {
        if (gone) { view.dispose(); return }
        act?.view.dispose()
        act = { id, view, show: createShow(rules[id]()) }
        stage.setHues(view.hues)
        stage.setTint(view.tint ?? [1, 1, 1])
        stage.setWidth(view.width)
        sound.knock(4)
        room.change(id, view, () => stage.through('ring', () => { room.rest(); begin(); act!.view.draw(act!.show, 0.001) }, () => { place = 'ring'; tell() }))
      }, (error) => {
        console.warn(`Circus act ${id} could not be put on.`, error)
        if (!gone) { place = 'wings'; tell() }
      })
    },
    turn(way) {
      const next = (wings?.night ?? 0) + way
      if (place !== 'wings' || !wings || !nights[next]) return
      wings.go(next)
      sound.knock(2)
      tell()
    },
    again() {
      if (place !== 'ring' || !over) return
      between()
      stage.through('ring', begin, () => { place = 'ring'; tell() })
    },
    home() {
      if (place !== 'ring') return
      count = 0
      between()
      sound.mood('watch')
      const open = wings!.open
      stage.through('wings', () => { act?.view.dispose(); act = null; over = false; stage.setMood('watch'); wings?.setStars(save) }, () => {
        place = 'wings'
        // A rack that has just lit up is the place to go.
        if (wings!.open > open) wings!.go(wings!.open - 1)
        tell()
      })
    },
    input(i) {
      if (i.kind === 'down') sound.unlock()
      if (place !== 'ring' || !act || paused || count) return
      // Things that are touched where they are seen take the finger in the act's own measure.
      const { half } = act.view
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
}
