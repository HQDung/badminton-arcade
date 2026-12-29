import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Engine } from '@babylonjs/core/Engines/engine'
import { Color4 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Scene } from '@babylonjs/core/scene'
import { flatWorld } from './flatTone'
import { makeGeometry } from './geometry'
import { createKamehamehaBeam, KAME_DEFAULT_MAX_LENGTH } from './kamehamehaBeam'
import { stepKamehamehaPreview } from './kamehamehaBeam.hot'
import {
  KAME_BEAM_DURATION,
  KAME_PHASE,
  KAME_SAMPLE_COUNT,
  KAME_WIDTH,
  kamePhaseKey,
  sampleKamehamehaInto,
  type KamePhaseKey,
} from './kamehamehaTimeline'

export interface KameTelemetry {
  elapsed: number
  duration: number
  progress: number
  phase: KamePhaseKey
  width: number
  playing: boolean
}

const CROWN_BACK_REACH = 0.48
const BEAM_MIDPOINT_Z = (KAME_DEFAULT_MAX_LENGTH - CROWN_BACK_REACH) * 0.5
const HALF_EXTENT_HORIZONTAL = (KAME_DEFAULT_MAX_LENGTH + CROWN_BACK_REACH) * 0.5 + 0.55
const HALF_EXTENT_VERTICAL = 0.95
const TELEMETRY_INTERVAL_MS = 55
const telemetrySample = new Float64Array(KAME_SAMPLE_COUNT)

export function mountKamehameha(
  canvas: HTMLCanvasElement,
  onTelemetry: (data: KameTelemetry) => void,
) {
  const engine = new Engine(canvas, true, { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true }, false)
  try {
    flatWorld()
    const scene = new Scene(engine)
    scene.useRightHandedSystem = true
    scene.clearColor = new Color4(0, 0, 0, 0)

    const geometry = makeGeometry(scene)
    const beam = createKamehamehaBeam(scene, geometry)
    // Center the full horizontal span (rearward crown + sleek shaft) around z = 0.
    beam.root.position.set(0, 0, -BEAM_MIDPOINT_Z)

    const target = new Vector3(0, 0, 0)
    const camera = new FreeCamera('kamehameha-review', new Vector3(-7.5, 0.25, 0), scene)
    camera.minZ = 0.08

    let angle = 90
    let zoom = 1
    let playing = true
    let loop = true
    let reduced = false
    let elapsed = 0.34 * KAME_BEAM_DURATION
    let lastKey = ''
    let lastEmitAt = -Infinity

    function applyCamera() {
      const aspect = engine.getRenderWidth() / Math.max(1, engine.getRenderHeight())
      // Fit both portrait 390x844 mobile and landscape desktop cleanly with padding.
      const baseDist = 7.4
      const dist = baseDist / zoom
      const halfVerticalNeeded = Math.max(HALF_EXTENT_VERTICAL, HALF_EXTENT_HORIZONTAL / Math.max(0.45, aspect))
      camera.fov = Math.min(1.22, 2 * Math.atan(halfVerticalNeeded / baseDist))
      const rad = angle * Math.PI / 180
      // Negative X at 90 deg keeps muzzle on the LEFT and beam shooting LEFT-TO-RIGHT.
      camera.position.set(-Math.sin(rad) * dist, 0.22 + (1 - Math.abs(Math.sin(rad))) * 0.45, Math.cos(rad) * dist)
      camera.setTarget(target)
    }

    function emit(force = false) {
      sampleKamehamehaInto(elapsed, KAME_BEAM_DURATION, reduced, telemetrySample)
      const phase = kamePhaseKey(telemetrySample[KAME_PHASE])
      const width = telemetrySample[KAME_WIDTH]
      const progress = elapsed / KAME_BEAM_DURATION
      const elapsedText = elapsed.toFixed(2)
      const widthText = width.toFixed(2)
      const percent = Math.round(progress * 100)
      const key = `${phase}|${playing ? 1 : 0}|${elapsedText}|${widthText}|${percent}`
      if (!force && key === lastKey) return
      lastKey = key
      lastEmitAt = performance.now()
      onTelemetry({
        elapsed,
        duration: KAME_BEAM_DURATION,
        progress,
        phase,
        width,
        playing,
      })
    }

    applyCamera()
    elapsed = stepKamehamehaPreview(beam, elapsed, 0, KAME_BEAM_DURATION, false, loop, reduced, KAME_DEFAULT_MAX_LENGTH)
    emit(true)

    const observer = new ResizeObserver(() => {
      engine.resize()
      applyCamera()
    })
    observer.observe(canvas)

    engine.runRenderLoop(() => {
      const dt = Math.min(0.05, engine.getDeltaTime() / 1000)
      const next = stepKamehamehaPreview(
        beam,
        elapsed,
        dt,
        KAME_BEAM_DURATION,
        playing,
        loop,
        reduced,
        KAME_DEFAULT_MAX_LENGTH,
      )
      if (playing && !loop && next >= KAME_BEAM_DURATION) {
        elapsed = KAME_BEAM_DURATION
        playing = false
        emit(true)
        scene.render()
        return
      }
      elapsed = next
      scene.render()
      if (playing && performance.now() - lastEmitAt >= TELEMETRY_INTERVAL_MS) emit(false)
    })

    return {
      setView(degrees: number, magnification: number) {
        angle = degrees
        zoom = magnification
        applyCamera()
      },
      setPlaying(next: boolean) {
        playing = next
        if (next && elapsed >= KAME_BEAM_DURATION) elapsed = 0
        elapsed = stepKamehamehaPreview(beam, elapsed, 0, KAME_BEAM_DURATION, false, loop, reduced, KAME_DEFAULT_MAX_LENGTH)
        emit(true)
      },
      setLoop(next: boolean) {
        loop = next
      },
      setReduced(next: boolean) {
        reduced = next
        elapsed = stepKamehamehaPreview(beam, elapsed, 0, KAME_BEAM_DURATION, false, loop, reduced, KAME_DEFAULT_MAX_LENGTH)
        emit(true)
      },
      seek(progress: number) {
        elapsed = Math.max(0, Math.min(KAME_BEAM_DURATION, progress * KAME_BEAM_DURATION))
        elapsed = stepKamehamehaPreview(beam, elapsed, 0, KAME_BEAM_DURATION, false, loop, reduced, KAME_DEFAULT_MAX_LENGTH)
        emit(true)
      },
      replay() {
        elapsed = 0
        playing = true
        elapsed = stepKamehamehaPreview(beam, elapsed, 0, KAME_BEAM_DURATION, false, loop, reduced, KAME_DEFAULT_MAX_LENGTH)
        emit(true)
      },
      dispose() {
        observer.disconnect()
        engine.stopRenderLoop()
        beam.root.dispose()
        scene.dispose()
        engine.dispose()
      },
    }
  } catch (error) {
    engine.dispose()
    throw error
  }
}
