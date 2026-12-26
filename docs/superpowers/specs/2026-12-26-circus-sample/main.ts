// The playable sample: the evening outside, the hall inside.
import { Engine } from '@babylonjs/core/Engines/engine'
import { flatWorld } from '../../../../src/flatTone'
import { readAppearance } from '../../../../src/characterAppearance'
import { makeAct, type Act } from './act'
import { makeStage, type Mood } from './stage'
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
let t = createTrapeze(), act: Act | null = null, place: 'tent' | 'door' | 'ring' = 'tent', told = 0, applause = 0
// The sample has no wardrobe, so `?who=` stands in for the player's own choice.
const who = new URLSearchParams(location.search).get('who')
const ready = makeAct(stage, readAppearance(who)).then((made) => { act = made })

function enter() {
  if (place !== 'tent') return
  place = 'door'
  t = createTrapeze(); told = 0; applause = 0
  stage.setMood('watch'); stage.setBulbs(0)
  stage.showRing(() => { void ready.then(() => { place = 'ring'; back.hidden = false }) })
}
function leave() {
  cancel(t)
  place = 'tent'; back.hidden = true; hand.classList.remove('on')
  stage.stepBack(0)
  stage.showTent()
}
function listen(seconds: number) {
  applause = Math.max(0, applause - seconds)
  if (told !== t.beats) {
    told = t.beats
    stage.setBulbs(t.bulbs)
    if (t.beat === 'good') applause = 2.2
    if (t.beat === 'fall') { stage.gasp(); applause = 0 }
    if (t.beat === 'won') stage.stepBack(0.12)
  }
  // After a fall they clap to cheer the acrobat on, once the bouncing is over.
  if (t.phase === 'fall' && t.at > 1.4) applause = 1.2
  const mood: Mood = t.phase === 'won' ? 'burst' : t.phase === 'fall' ? applause > 0 ? 'clap' : 'watch' : t.section === 'breath' ? 'hush' : applause > 0 || t.section === 'rush' ? 'clap' : 'watch'
  stage.setMood(mood)
  // The white hand shows it until the player has done it once: hold, then let go when the bar shines.
  const lesson = place === 'ring' && t.section === 'learn' && t.bulbs === 0 && t.phase === 'swing'
  hand.classList.toggle('on', lesson)
  hand.classList.toggle('down', !(t.swing >= 0.8 && Math.abs(offBeat(t)) < windowOf(t) / 2))
}
function frame(seconds: number) {
  if (place === 'ring') { step(t, seconds); listen(seconds) }
  if (place !== 'tent') act?.update(t, seconds)
  stage.update(seconds)
}

// --- One finger, or the space bar ---
let finger: number | null = null
const down = () => { if (place === 'tent') enter(); else if (place === 'ring') press(t) }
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
