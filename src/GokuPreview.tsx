import { useEffect, useRef, useState } from 'react'
import type { Copy } from './i18n'
import { OrbitIcon } from './icons'
import { revision, type GokuForm } from './gokuModel'
import { mountGoku, type PreviewStatus } from './gokuStudio'
import './gokuPreview.css'

const angles = [0, 45, 90, 180]

export function GokuPreview({ text }: { text: Copy }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const studio = useRef<ReturnType<typeof mountGoku> | null>(null)
  const drag = useRef<{ id: number; x: number } | null>(null)
  const [angle, setAngle] = useState(0)
  const [zoom, setZoom] = useState(10)
  const [form, setForm] = useState<GokuForm>('base')
  const [playing, setPlaying] = useState(true)
  const [reduced, setReduced] = useState(() => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [status, setStatus] = useState<PreviewStatus>('loading')
  const { studio: ui, goku: copy } = text
  const labels = [ui.front, copy.quarter, copy.side, ui.back]
  const message = { loading: ui.loading, glb: copy.glb, fallback: copy.fallback, unavailable: ui.unavailable }

  useEffect(() => {
    try { studio.current = mountGoku(canvas.current!, setStatus, setForm) }
    catch { setStatus('unavailable') }
    return () => { studio.current?.dispose(); studio.current = null }
  }, [])
  useEffect(() => {
    studio.current?.setView(angle, zoom / 10)
    studio.current?.setReduced(reduced)
  }, [angle, zoom, reduced])

  function turn(dx: number) { setAngle(value => ((value + dx) % 360 + 360) % 360) }
  function changeZoom(amount: number) { setZoom(value => Math.min(18, Math.max(6, value + amount))) }
  function pickForm(key: GokuForm) {
    setForm(key)
    setPlaying(true)
    studio.current?.selectForm(key)
  }
  function transform() {
    setForm('base')
    setPlaying(true)
    studio.current?.startTransform()
  }
  function replay() {
    setForm('base')
    setPlaying(true)
    studio.current?.replay()
  }
  function resetClip() {
    setForm('base')
    setPlaying(true)
    studio.current?.reset()
  }
  function togglePlaying() {
    const next = !playing
    setPlaying(next)
    studio.current?.setPlaying(next)
  }
  function toggleReduced() {
    const next = !reduced
    setReduced(next)
    studio.current?.setReduced(next)
  }
  return <main className="goku-review" aria-label={copy.label} data-form={form} data-playing={playing} data-reduced={reduced}>
    <header>
      <div><small>{text.brand.name} {text.brand.subtitle}</small><h1>{copy.title} <span>{revision}</span></h1></div>
      <div className="goku-state"><small>{copy.approved}</small><strong role="status" data-source={status}>{message[status]}</strong></div>
    </header>
    <div className="goku-forms">
      {(['base', 'gold'] as const).map(key => <button key={key} aria-pressed={form === key} onClick={() => pickForm(key)}>{copy[key]}</button>)}
    </div>
    <section className="goku-stage" aria-label={ui.previewAria}>
      <canvas ref={canvas} tabIndex={0} aria-label={ui.previewInstructions}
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
        onLostPointerCapture={e => { if (drag.current?.id === e.pointerId) drag.current = null }}
        onKeyDown={e => {
          if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') turn(e.key === 'ArrowLeft' ? -15 : 15)
          else if (e.key === '+' || e.key === '-') changeZoom(e.key === '+' ? 1 : -1)
          else return
          e.preventDefault()
        }} />
      <div className="goku-hint"><OrbitIcon kind="left" /> {copy.turn} <b>{Math.round(angle) % 360}°</b></div>
    </section>
    <footer>
      <div className="goku-animation" role="group" aria-label={copy.controlsAria}>
        <button className="goku-transform" onClick={transform}>{copy.transform}</button>
        <button onClick={togglePlaying}>{playing ? copy.pause : copy.play}</button>
        <button onClick={replay}>{copy.replay}</button>
        <button onClick={resetClip}>{copy.resetPose}</button>
      </div>
      <div className="goku-angles">
        {angles.map((degrees, i) => <button key={degrees} aria-pressed={angle === degrees} onClick={() => setAngle(degrees)}>{labels[i]}</button>)}
      </div>
      <div className="goku-tools">
        <button onClick={() => { setAngle(0); setZoom(10) }}><OrbitIcon kind="reset" /> {copy.reset}</button>
        <button aria-pressed={reduced} onClick={toggleReduced}>{copy.reduced}</button>
        <button disabled={zoom === 6} aria-label={ui.zoomOut} onClick={() => changeZoom(-1)}>−</button>
        <output>{zoom * 10}%</output>
        <button disabled={zoom === 18} aria-label={ui.zoomIn} onClick={() => changeZoom(1)}>+</button>
      </div>
    </footer>
  </main>
}
