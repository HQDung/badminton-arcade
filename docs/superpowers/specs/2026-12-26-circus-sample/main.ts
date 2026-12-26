// The playable sample: the evening outside, the hall inside.
import { Engine } from '@babylonjs/core/Engines/engine'
import { flatWorld } from '../../../../src/flatTone'
import { makeStage, type Mood } from './stage'

const canvas = document.querySelector('canvas')!
const engine = new Engine(canvas, true, { adaptToDeviceRatio: false, powerPreference: 'high-performance', preserveDrawingBuffer: true })
flatWorld()
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const stage = makeStage(engine, calm)
const resize = () => { engine.setHardwareScalingLevel(1 / Math.min(2, devicePixelRatio)); engine.resize() }
resize()
addEventListener('resize', resize)

const look = new URLSearchParams(location.search).get('look')
if (look && look !== 'tent') stage.showRing(() => { stage.setMood(look as Mood); stage.setBulbs(look === 'burst' ? 10 : look === 'hush' ? 9 : 4) })
// For taking pictures: `sample.run(3)` moves three seconds on and draws one frame.
Object.assign(window, { sample: { stage, run(seconds: number) { engine.stopRenderLoop(); for (let i = 0; i < seconds * 20; i++) stage.update(0.05); stage.render(0) } } })
let last = performance.now()
engine.runRenderLoop(() => {
  const now = performance.now()
  stage.render(Math.min(0.05, (now - last) / 1000))
  last = now
})
