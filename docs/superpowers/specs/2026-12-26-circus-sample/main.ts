// The playable sample: the evening outside, the hall inside.
import { Engine } from '@babylonjs/core/Engines/engine'
import { flatWorld } from '../../../../src/flatTone'
import { readAppearance } from '../../../../src/characterAppearance'
import { makeAct, type Act } from './act'
import { makeStage, type Mood } from './stage'
import { makeSound } from './sound'
import { cancel, createTrapeze, offBeat, press, release, starsOf, step, windowOf } from './trapeze'

const canvas = document.querySelector('canvas')!
const engine = new Engine(canvas, true, { adaptToDeviceRatio: false, powerPreference: 'high-performance', preserveDrawingBuffer: true })
flatWorld()
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const stage = makeStage(engine, calm)
const resize = () => { engine.setHardwareScalingLevel(1 / Math.min(2, devicePixelRatio)); engine.resize() }
resize()
addEventListener('resize', resize)

// --- The act ---
const back = document.querySelector<HTMLButtonElement>('#back')!, hand = document.querySelector<SVGSVGElement>('#hand')!
let t = createTrapeze(), act: Act | null = null, place: 'tent' | 'door' | 'ring' = 'tent', told = 0, applause = 0, still = 0, belled = 0
const sound = makeSound(), mute = document.querySelector<HTMLButtonElement>('#mute')!, again = document.querySelector<HTMLButtonElement>('#again')!
// The sample has no wardrobe, so `?who=` stands in for the player's own choice.
const who = new URLSearchParams(location.search).get('who')
const ready = makeAct(stage, readAppearance(who)).then((made) => { act = made })

function begin() {
  t = createTrapeze(); told = applause = still = belled = 0
  stage.setMood('watch'); sound.mood('watch'); stage.setBulbs(0); stage.showStars(0); stage.stepBack(0); act?.reset()
}
const opened = () => { void ready.then(() => { place = 'ring'; back.hidden = mute.hidden = false }) }
function enter() {
  if (place !== 'tent') return
  place = 'door'
  begin()
  stage.showRing(opened)
}
function replay() {
  if (place !== 'ring') return
  place = 'door'; again.hidden = back.hidden = mute.hidden = true
  canvas.focus()
  stage.redraw(begin, opened)
}
function leave() {
  cancel(t)
  begin()
  place = 'tent'; back.hidden = mute.hidden = again.hidden = true; hand.classList.remove('on')
  stage.showTent()
}
function listen(seconds: number) {
  applause = Math.max(0, applause - seconds)
  if (told !== t.beats) {
    told = t.beats
    stage.setBulbs(t.bulbs)
    if (t.beat === 'good') { applause = 2.2; sound.good() }
    if (t.beat === 'near') sound.gasp()
    if (t.beat === 'fall') { stage.gasp(); sound.gasp(); sound.tumble(); applause = 0 }
    if (t.beat === 'won') { still = 0.12; return }
  }
  // After a fall they clap to cheer the acrobat on, once the bouncing is over.
  if (t.phase === 'fall' && t.at > 1.4) applause = 1.2
  const mood: Mood = t.phase === 'won' ? 'burst' : t.phase === 'fall' ? applause > 0 ? 'clap' : 'watch' : t.section === 'breath' ? 'hush' : applause > 0 || t.section === 'rush' ? 'clap' : 'watch'
  stage.setMood(mood); sound.mood(mood)
  if (t.phase === 'won') {
    stage.stepBack(0.12)
    if (belled === 0 && t.at >= 2.5) stage.showStars(starsOf(t.falls))
    if (belled < 3 && t.at >= 2.5 + belled * 0.32) { if (belled < starsOf(t.falls)) sound.star(belled); belled++ }
    if (t.at >= 4) again.hidden = false
  }
  // The white hand shows it until the player has done it once: hold, then let go when the bar shines.
  const lesson = place === 'ring' && t.section === 'learn' && t.bulbs === 0 && t.phase === 'swing'
  hand.classList.toggle('on', lesson)
  hand.classList.toggle('down', !(t.swing >= 0.8 && Math.abs(offBeat(t)) < windowOf(t) / 2))
}
function frame(seconds: number) {
  // Hands meet, and for a blink the whole tent stands still.
  if (still > 0) { still -= seconds; return }
  if (place === 'ring') { step(t, seconds); listen(seconds) }
  if (place !== 'tent') act?.update(t, seconds)
  stage.update(seconds)
  if (place !== 'tent') sound.step(seconds, stage.clock)
}

// --- One finger, or the space bar ---
let finger: number | null = null
const down = () => {
  sound.unlock()
  if (place === 'tent') enter(); else if (place === 'ring') press(t) }
canvas.addEventListener('pointerdown', (e) => {
  if (finger !== null || e.button !== 0) return
  finger = e.pointerId
  canvas.setPointerCapture(finger)
  down()
})
canvas.addEventListener('pointerup', (e) => { if (e.pointerId !== finger) return; finger = null; release(t) })
canvas.addEventListener('pointercancel', (e) => { if (e.pointerId !== finger) return; finger = null; cancel(t) })
canvas.addEventListener('contextmenu', (e) => e.preventDefault())
addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && place === 'ring') leave()
  if (e.code !== 'Space' || e.target instanceof HTMLButtonElement) return
  e.preventDefault()
  if (!e.repeat) down()
})
addEventListener('keyup', (e) => { if (e.code === 'Space') release(t) })
addEventListener('blur', () => { finger = null; cancel(t) })
back.addEventListener('click', leave)
again.addEventListener('click', replay)
mute.addEventListener('click', () => {
  const on = mute.getAttribute('aria-pressed') !== 'true'
  mute.setAttribute('aria-pressed', String(on))
  sound.setMuted(on)
})

// --- Pictures: `?look=hush`, and `sample.run(3)` to move three seconds on and draw one frame ---
const look = new URLSearchParams(location.search).get('look')
if (look && look !== 'tent') stage.showRing(() => { stage.setMood(look as Mood); stage.setBulbs(look === 'burst' ? 10 : look === 'hush' ? 9 : 4) })
Object.assign(window, { sample: {
  stage, ready, enter, down, up: () => release(t), get t() { return t }, get place() { return place }, stars: () => starsOf(t.falls),
  run(seconds: number, paint = true) { engine.stopRenderLoop(); for (let i = 0; i < Math.round(seconds * 60); i++) frame(1 / 60); if (paint) stage.render(0) },
} })
let last = performance.now()
function draw() {
  const now = performance.now()
  frame(Math.min(0.05, (now - last) / 1000))
  last = now
  stage.render(0)
}
engine.runRenderLoop(draw)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { finger = null; cancel(t); engine.stopRenderLoop(draw) } else { last = performance.now(); engine.runRenderLoop(draw) }
})
