import { useEffect, useRef, useState } from 'react'
import type { Copy } from './i18n'
import { OrbitIcon } from './icons'
import { mountKamehameha, type KameTelemetry } from './kamehamehaStudio'
import { KAME_BEAM_DURATION } from './kamehamehaTimeline'
import './kamehamehaPreview.css'

const angles = [90, 45, 0] as const
type Backdrop = 'night' | 'sky'

export function KamehamehaPreview({ text }: { text: Copy }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const studio = useRef<ReturnType<typeof mountKamehameha> | null>(null)
  const drag = useRef<{ id: number; x: number } | null>(null)
  const [angle, setAngle] = useState(90)
  const [loop, setLoop] = useState(true)
  const [backdrop, setBackdrop] = useState<Backdrop>('night')
  const [reduced, setReduced] = useState(() => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [failed, setFailed] = useState(false)
  const [telemetry, setTelemetry] = useState<KameTelemetry>({
    elapsed: 0.34 * KAME_BEAM_DURATION,
    duration: KAME_BEAM_DURATION,
    progress: 0.34,
    phase: 'hold',
    width: 1,
    playing: true,
  })
  const { studio: ui, kamehameha: copy } = text
  const angleLabels = [copy.side, copy.quarter, ui.front]

  useEffect(() => {
    try {
      studio.current = mountKamehameha(canvas.current!, setTelemetry)
    } catch {
      setFailed(true)
    }
    return () => {
      studio.current?.dispose()
      studio.current = null
    }
  }, [])

  useEffect(() => {
    studio.current?.setView(angle, 1)
  }, [angle])

  useEffect(() => {
    studio.current?.setLoop(loop)
  }, [loop])

  useEffect(() => {
    studio.current?.setReduced(reduced)
  }, [reduced])

  function turn(dx: number) {
    setAngle(value => ((value + dx) % 360 + 360) % 360)
  }

  function togglePlaying() {
    studio.current?.setPlaying(!telemetry.playing)
  }

  function replay() {
    studio.current?.replay()
  }

  function toggleLoop() {
    setLoop(prev => !prev)
  }

  function toggleReduced() {
    setReduced(prev => !prev)
  }

  function onScrub(value: number) {
    studio.current?.setPlaying(false)
    studio.current?.seek(value / 1000)
  }

  const percent = Math.round(telemetry.progress * 100)
  const widthText = `${telemetry.width.toFixed(2)}x`
  const timeText = `${telemetry.elapsed.toFixed(2)}s / ${telemetry.duration.toFixed(2)}s`
  const phaseLabel = copy.phases[telemetry.phase]

  return (
    <main
      className="kame-review"
      aria-label={copy.label}
      data-backdrop={backdrop}
      data-playing={telemetry.playing}
      data-reduced={reduced}
    >
      <header>
        <div>
          <small>{text.brand.name} {text.brand.subtitle}</small>
          <h1>{copy.title}</h1>
        </div>
        <div className="kame-state">
          <small>{copy.stepLabel}</small>
          <strong role="status" data-phase={telemetry.phase}>
            {failed ? ui.unavailable : phaseLabel}
          </strong>
        </div>
      </header>

      <div className="kame-readout" aria-live="off">
        <span>{copy.widthLabel} <b>{widthText}</b></span>
        <span>{copy.timeLabel} <b>{timeText}</b></span>
        <span><b>{percent}%</b></span>
      </div>

      <section className="kame-stage" aria-label={copy.stageAria}>
        <canvas
          ref={canvas}
          tabIndex={0}
          aria-label={copy.canvasAria}
          onPointerDown={e => {
            if (e.button !== 0 || drag.current) return
            e.currentTarget.setPointerCapture(e.pointerId)
            drag.current = { id: e.pointerId, x: e.clientX }
          }}
          onPointerMove={e => {
            const point = drag.current
            if (point?.id !== e.pointerId) return
            turn((point.x - e.clientX) * 270 / e.currentTarget.clientWidth)
            point.x = e.clientX
          }}
          onLostPointerCapture={e => {
            if (drag.current?.id === e.pointerId) drag.current = null
          }}
          onKeyDown={e => {
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') turn(e.key === 'ArrowLeft' ? -15 : 15)
            else return
            e.preventDefault()
          }}
        />
        <div className="kame-hint">
          <OrbitIcon kind="left" /> {copy.turn} <b>{Math.round(angle) % 360}°</b>
        </div>
      </section>

      <footer>
        <label className="kame-scrubber">
          <span>{copy.timeline}</span>
          <input
            type="range"
            min={0}
            max={1000}
            step={1}
            value={Math.round(telemetry.progress * 1000)}
            aria-label={copy.timeline}
            onChange={e => onScrub(Number(e.target.value))}
          />
        </label>

        <div className="kame-playback" role="group" aria-label={copy.controlsAria}>
          <button className="kame-primary" onClick={togglePlaying}>{telemetry.playing ? copy.pause : copy.play}</button>
          <button onClick={replay}>{copy.replay}</button>
          <button aria-pressed={loop} onClick={toggleLoop}>{copy.loop}</button>
        </div>

        <div className="kame-angles" role="group" aria-label={copy.viewAria}>
          {angles.map((degrees, i) => (
            <button key={degrees} aria-pressed={Math.round(angle) === degrees} onClick={() => setAngle(degrees)}>
              {angleLabels[i]} ({degrees}°)
            </button>
          ))}
        </div>

        <div className="kame-tools">
          <button aria-pressed={backdrop === 'night'} onClick={() => setBackdrop('night')}>{copy.night}</button>
          <button aria-pressed={backdrop === 'sky'} onClick={() => setBackdrop('sky')}>{copy.sky}</button>
          <button aria-pressed={reduced} onClick={toggleReduced}>{copy.reduced}</button>
          <button onClick={() => setAngle(90)} aria-label={copy.reset}>
            <OrbitIcon kind="reset" />
          </button>
        </div>
      </footer>
    </main>
  )
}
