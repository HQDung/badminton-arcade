import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { appearanceKey, colorPalettes, readAppearance, wearsClubShirt } from '../../../../characterAppearance'
import { copyFor, loadCopy, localeLoaded, localeStorageKey, readLocale, type Copy, type Locale } from '../../../../i18n'
import { NEON_PALETTE, NEON_VARIANTS, neonAccent, playerNeonColor, type NeonColor, type NeonQuality } from './raceNeon'
import type { CupRaceVariant } from '../../modes/raceModes'
import type { ConceptShot, ConceptView } from './neonConceptScene'
import './neonConcept.css'

const shots: readonly ConceptShot[] = ['chair', 'night', 'boost', 'abyss']
const qualities: readonly NeonQuality[] = ['low', 'medium', 'high']
const motionKey = 'badminton-arcade.reduce-motion'

function readStorage(key: string) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function saveStorage(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Private mode or blocked storage: the setting still applies this session.
  }
}

function savedAccent() {
  const appearance = readAppearance(readStorage(appearanceKey))
  const club = wearsClubShirt(appearance)
  const jersey = club
    ? '#cbe86b'
    : appearance.dress !== 'none' ? appearance.dressColor : appearance.topColor
  return playerNeonColor(jersey, !club)
}

function savedMotion() {
  return readStorage(motionKey) === 'true' || matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function NeonConcept() {
  const [locale] = useState<Locale>(() => readLocale(readStorage(localeStorageKey)))
  const [text, setText] = useState<Copy>(() => copyFor[locale])
  const [shot, setShot] = useState<ConceptShot>('chair')
  const [variant, setVariant] = useState<CupRaceVariant>('lanternNight')
  const [quality, setQuality] = useState<NeonQuality>('high')
  const [accent, setAccent] = useState<string>(() => savedAccent())
  const [reduced, setReduced] = useState(() => savedMotion())
  const [controls, setControls] = useState(true)
  const [state, setState] = useState<'loading' | 'ready' | 'unavailable'>('loading')
  const canvas = useRef<HTMLCanvasElement>(null)
  const view = useRef<ConceptView | null>(null)
  const drag = useRef<{ id: number; x: number } | null>(null)

  useEffect(() => {
    document.documentElement.lang = locale
    if (localeLoaded(locale)) {
      const copy = copyFor[locale]
      setText(copy)
      return
    }
    let live = true
    void loadCopy(locale).then((copy) => { if (live) setText(copy) })
    return () => { live = false }
  }, [locale])

  useEffect(() => {
    let live = true
    import('./neonConceptScene').then(({ mountNeonConcept }) => {
      if (!live) return
      const mounted = mountNeonConcept(canvas.current!, {
        shot: 'chair', variant: 'lanternNight', quality: 'high', accent: savedAccent(),
      })
      view.current = mounted
      mounted.reduceMotion(savedMotion())
      setState('ready')
    }).catch((error) => {
      console.error('Neon concept unavailable', error)
      if (live) setState('unavailable')
    })
    return () => {
      live = false
      view.current?.dispose()
      view.current = null
    }
  }, [])

  useEffect(() => { view.current?.setShot(shot) }, [shot, state])
  useEffect(() => { view.current?.setVariant(variant) }, [variant, state])
  useEffect(() => { view.current?.setQuality(quality) }, [quality, state])
  useEffect(() => { view.current?.setAccent(accent) }, [accent, state])
  useEffect(() => { view.current?.reduceMotion(reduced) }, [reduced, state])

  function toggleMotion() {
    const next = !reduced
    setReduced(next)
    saveStorage(motionKey, String(next))
  }

  function startDrag(event: PointerEvent<HTMLCanvasElement>) {
    drag.current = { id: event.pointerId, x: event.clientX }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function moveDrag(event: PointerEvent<HTMLCanvasElement>) {
    const active = drag.current
    if (!active || active.id !== event.pointerId) return
    const dx = event.clientX - active.x
    active.x = event.clientX
    if (shot === 'chair') view.current?.orbitBy(dx)
  }

  function stopDrag() {
    drag.current = null
  }

  const palette: readonly NeonColor[] = NEON_PALETTE
  const swatch = text.neon.swatches

  return <main className={`neon-concept${controls ? '' : ' neon-concept--bare'}`} aria-label={text.neon.aria}>
    <canvas ref={canvas} className="neon-concept-canvas" tabIndex={0}
      aria-label={text.neon.notes[shot]}
      onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={stopDrag}
      onPointerCancel={stopDrag} onLostPointerCapture={stopDrag}
      onKeyDown={(event) => {
        if (shot !== 'chair' || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return
        event.preventDefault()
        view.current?.orbitBy(event.key === 'ArrowLeft' ? -30 : 30)
      }} />

    {state === 'loading' && <p className="neon-concept-status" role="status">{text.neon.loading}</p>}
    {state === 'unavailable' && <p className="neon-concept-status" role="status">{text.neon.unavailable}</p>}

    <header className="neon-concept-head">
      <div>
        <p>{text.neon.kicker}</p>
        <h1>{text.neon.title}</h1>
      </div>
      <a href="./">{text.neon.back}</a>
    </header>

    {controls && <section className="neon-concept-panel" aria-label={text.neon.shotsLabel}>
      <nav className="neon-concept-shots" aria-label={text.neon.shotsLabel}>
        {shots.map((id) => <button type="button" key={id} aria-pressed={shot === id} onClick={() => setShot(id)}>
          {text.neon.shots[id]}
        </button>)}
      </nav>
      <p className="neon-concept-note">{text.neon.notes[shot]}</p>
      {shot === 'chair' && <p className="neon-concept-hint">{text.neon.orbitHint}</p>}

      <div className="neon-concept-rows">
        <fieldset className="neon-concept-group neon-concept-variants">
          <legend>{text.neon.variantLabel}</legend>
          {NEON_VARIANTS.map((id) => <button type="button" key={id} aria-pressed={variant === id}
            onClick={() => setVariant(id)}>{text.neon.variants[id]}</button>)}
        </fieldset>

        <fieldset className="neon-concept-group">
          <legend>{text.neon.qualityLabel}</legend>
          {qualities.map((id) => <button type="button" key={id} aria-pressed={quality === id}
            onClick={() => setQuality(id)}>{text.neon.qualities[id]}</button>)}
        </fieldset>

        <fieldset className="neon-concept-group neon-concept-accent">
          <legend>{text.neon.accentLabel}</legend>
          <div className="neon-concept-swatches">
            <button type="button" aria-pressed={accent === playerNeonColor('#cbe86b', false)}
              title={text.neon.accentCyan} onClick={() => setAccent(playerNeonColor('#cbe86b', false))}>
              <i style={{ backgroundColor: playerNeonColor('#cbe86b', false) }} aria-hidden="true" />
            </button>
            {colorPalettes.topColor.map(([name, hex]) => {
              const lifted = neonAccent(hex)
              return <button type="button" key={hex} title={`${name} · ${text.neon.accentHint}`}
                aria-label={`${name} · ${text.neon.accentHint}`} aria-pressed={accent === lifted}
                onClick={() => setAccent(lifted)}>
                <i style={{ backgroundColor: lifted }} aria-hidden="true" />
              </button>
            })}
          </div>
        </fieldset>

        <label className="neon-concept-toggle">
          <input type="checkbox" checked={reduced} onChange={toggleMotion} />
          {text.neon.motion}
        </label>
      </div>

      <details className="neon-concept-palette">
        <summary>{text.neon.paletteLabel}</summary>
        <ul>
          {palette.map((color) => <li key={color.id}>
            <i style={{ backgroundColor: color.hex }} aria-hidden="true" />
            <span>{swatch[color.id as keyof typeof swatch].name}</span>
            <code>{color.hex}</code>
            <em>{swatch[color.id as keyof typeof swatch].role}</em>
          </li>)}
        </ul>
        <p className="neon-concept-tier">{text.neon.tierNote}</p>
      </details>
    </section>}

    <button type="button" className="neon-concept-fold" aria-expanded={controls}
      onClick={() => setControls((value) => !value)}>
      {controls ? text.neon.hideControls : text.neon.showControls}
    </button>
  </main>
}
