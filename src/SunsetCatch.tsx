import spritesUrl from './assets/fishing/sunset-catch.png'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { festivalKey, festivalProgress, festivalProgressEvent, loadFestival, makeFishingRun } from './fishing'
import { castFishing, catchTypes, fishingFightCue, giantBits, isGiant, fishingGoal, fishingHeight, fishingTime, fishingWidth, stepFishing, waterline, type FishingRun } from './fishing.hot'
import { drawFestivalPhoto, drawFishing } from './fishingArt.hot'
import { makeFishingBackdrop } from './fishingArt'
import './fishing.css'

const bestKey = 'badminton-arcade.fishing-best'
const newRun = (festival: ReturnType<typeof loadFestival>) =>
  makeFishingRun(Math.floor(Math.random() * 2 ** 32), festival)
const photoKey = 'badminton-arcade.fishing-photos'
function loadPhotos(): Record<string, string> {
  try { return JSON.parse(localStorage.getItem(photoKey) ?? '{}') ?? {} }
  catch { return {} }
}
const kinds = ['minnow', 'puffer', 'gold', 'boot'] as const

function readBest() {
  try {
    const best = Number(localStorage.getItem(bestKey))
    return Number.isSafeInteger(best) && best > 0 ? best : 0
  } catch {
    return 0
  }
}

function hud(run: FishingRun) {
  return {
    score: run.score, time: Math.ceil((fishingTime - run.elapsed) / 1000), phase: run.phase,
    cue: run.phase === 'fight' ? fishingFightCue(run) : null, slips: run.slips, anchor: run.anchor,
    feedback: run.motion - run.feedbackAt < 1050 ? run.feedback : null,
  }
}

export function Fishing({ onClose, onSound, reduced }: {
  onClose: () => void
  onSound: (event: 'cast' | 'catch' | 'miss') => void
  reduced: boolean
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const castButton = useRef<HTMLButtonElement>(null)
  const retryButton = useRef<HTMLButtonElement>(null)
  const backdrop = useRef<HTMLCanvasElement | null>(null)
  const [photos, setPhotos] = useState(loadPhotos)
  const photosRef = useRef(photos)
  const [progress, setProgress] = useState(loadFestival)
  const progressRef = useRef(progress)
  const [run, setRun] = useState(() => newRun(progress))
  const holding = useRef<number | 'keyboard' | null>(null)

  function release() {
    holding.current = null
    run.held = false
  }

  function press(source: number | 'keyboard') {
    if (holding.current !== null || document.hidden) return
    holding.current = source
    if (run.phase === 'fight') run.held = true
    else cast()
  }
  const [view, setView] = useState(() => hud(run))
  const [best, setBest] = useState(readBest)

  const handleKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.code === 'Escape') {
      event.preventDefault()
      if (!event.repeat) onClose()
    } else if (event.code === 'Space' && !event.altKey && !event.ctrlKey && !event.metaKey) {
      event.preventDefault()
      const otherButton = event.target instanceof HTMLButtonElement && event.target !== castButton.current
      if (!event.repeat && !otherButton) press('keyboard')
    }
  })

  const releaseInput = useEffectEvent((event: Event) => {
    if (event instanceof KeyboardEvent && (event.code !== 'Space' || holding.current !== 'keyboard')) return
    release()
  })
  useEffect(() => {
    function keyDown(event: KeyboardEvent) { handleKey(event) }
    window.addEventListener('keydown', keyDown)
    function clear(event: Event) { releaseInput(event) }
    window.addEventListener('keyup', clear)
    window.addEventListener('blur', clear)
    document.addEventListener('visibilitychange', clear)
    return () => {
      window.removeEventListener('keydown', keyDown)
      window.removeEventListener('keyup', clear)
      window.removeEventListener('blur', clear)
      document.removeEventListener('visibilitychange', clear)
    }
  }, [])

  useEffect(() => {
    castButton.current?.focus({ preventScroll: true })
    const surface = canvas.current
    const context = surface?.getContext('2d')
    if (!surface || !context) return
    const ctx = context
    if (!backdrop.current) {
      backdrop.current = document.createElement('canvas')
      makeFishingBackdrop(backdrop.current)
    }
    const background = backdrop.current
    const sprites = new Image()
    sprites.src = spritesUrl
    let spriteUnit = 1
    let heightScale = 1
    function draw() {
      drawFishing(ctx, background, run, reduced, skyScale, heightScale,
        sprites.naturalWidth ? sprites : null, spriteUnit)
    }
    function resize() {
      const { clientWidth, clientHeight } = surface!
      if (!clientWidth || !clientHeight) return
      const dpr = Math.min(window.devicePixelRatio, 2)
      surface!.width = Math.round(clientWidth * dpr)
      surface!.height = Math.round(clientHeight * dpr)
      const scale = surface!.width / fishingWidth
      spriteUnit = fishingWidth / clientWidth
      ctx.imageSmoothingEnabled = false
      const viewHeight = surface!.height / scale
      skyScale = Math.min(1, viewHeight / fishingHeight)
      heightScale = (viewHeight - waterline * skyScale) / (fishingHeight - waterline)
      ctx.setTransform(scale, 0, 0, scale, 0, 0)
      draw()
    }
    let skyScale = 1
    let handle = 0
    let last: number | undefined
    let previous = hud(run)
    let previousFeedback = run.feedbackAt
    function frame(at: number) {
      if (document.hidden) return
      stepFishing(run, last === undefined ? 0 : at - last)
      last = at
      draw()
      const time = Math.ceil((fishingTime - run.elapsed) / 1000)
      const feedback = run.motion - run.feedbackAt < 1050 ? run.feedback : null
      if (previousFeedback !== run.feedbackAt) {
        previousFeedback = run.feedbackAt
        const caught = run.feedback
        if (isGiant(caught) && !photosRef.current[caught]) {
          const photo = document.createElement('canvas')
          photo.width = 192
          photo.height = 72
          const photoCtx = photo.getContext('2d')
          if (photoCtx) {
            drawFestivalPhoto(photoCtx, background, run, caught)
            const next = { ...photosRef.current, [caught]: photo.toDataURL('image/jpeg', 0.8) }
            photosRef.current = next
            setPhotos(next)
            try { localStorage.setItem(photoKey, JSON.stringify(next)) } catch { /* Session photo remains available. */ }
          }
        }
        onSound(run.feedback === 'miss' || run.feedback === 'boot' || run.feedback === 'splash' || run.feedback === 'escaped' ? 'miss' : 'catch')
        const next = festivalProgress(run, progressRef.current)
        if (next.album !== progressRef.current.album || next.motor !== progressRef.current.motor) {
          progressRef.current = next
          setProgress(next)
          try {
            localStorage.setItem(festivalKey, JSON.stringify(next))
            window.dispatchEvent(new Event(festivalProgressEvent))
          } catch { /* Keep unlocks for retries in this session. */ }
        }
      }
      const cue = run.phase === 'fight' ? fishingFightCue(run) : null
      if (previous.cue !== cue || previous.slips !== run.slips || previous.anchor !== run.anchor || previous.phase !== run.phase || previous.score !== run.score || previous.time !== time || previous.feedback !== feedback) {
        previous = hud(run)
        setView(previous)
      }
      if (run.phase === 'done') {
        setBest(value => Math.max(value, run.score))
        try {
          if (run.score > readBest()) localStorage.setItem(bestKey, String(run.score))
        } catch {
          // Keep the session record even without storage.
        }
      } else handle = requestAnimationFrame(frame)
    }
    function visibility() {
      cancelAnimationFrame(handle)
      last = undefined
      if (!document.hidden && run.phase !== 'done') handle = requestAnimationFrame(frame)
    }
    const observer = new ResizeObserver(resize)
    sprites.addEventListener('load', draw)
    observer.observe(surface)
    resize()
    visibility()
    document.addEventListener('visibilitychange', visibility)
    return () => {
      cancelAnimationFrame(handle)
      observer.disconnect()
      sprites.removeEventListener('load', draw)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [run, reduced, onSound])

  useEffect(() => {
    if (view.phase === 'done') retryButton.current?.focus({ preventScroll: true })
  }, [view.phase])

  function cast() {
    if (document.hidden || !castFishing(run)) return
    setView(hud(run))
    onSound('cast')
  }

  function retry() {
    release()
    const next = newRun(progressRef.current)
    setRun(next)
    setView(hud(next))
  }

  const message = view.cue === 'release' ? '✋ Release!'
    : view.cue === 'warning' ? 'Tail shaking · get ready to release'
    : view.cue === 'pull' ? '✊ Hold to reel'
    : view.feedback === 'splash' ? 'Splash! The fish kept your slipper.'
    : view.feedback === 'escaped' ? 'The giant slipped away'
    : view.feedback === 'octopus' ? 'An octopus found your slippers!'
    : view.feedback === 'lid' ? 'The chef caught the pot lid!'
    : view.feedback === 'miss' ? 'Missed'
    : view.feedback === 'boot' ? 'Old boot · slow pull'
    : view.feedback === 'whale' ? 'The whale returned the crane · photo saved!'
    : view.feedback ? `+${catchTypes[view.feedback].points} · ${catchTypes[view.feedback].label}`
    : view.phase === 'reel' && run.caught ? 'Reeling in' : ''
  const gear = (run.festival.album & 7) === 7 ? 'Crane'
    : run.festival.motor ? 'Motor reel' : 'Bamboo rod'

  function pointerDown(event: React.PointerEvent<HTMLElement>) {
    if (!event.isPrimary || event.button !== 0) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    castButton.current?.focus({ preventScroll: true })
    press(event.pointerId)
  }

  function pointerRelease(event: React.PointerEvent<HTMLElement>) {
    if (holding.current === event.pointerId) release()
  }

  return <section className="fishing" role="dialog" aria-modal="true" aria-labelledby="fishing-title">
    <header className="fishing-header">
      <h1 id="fishing-title">Sunset Catch Festival</h1>
      <button type="button" className="view-button" onClick={onClose}>Back to Dock</button>
    </header>
    <div className="fishing-stats">
      <span><b>{view.score}</b> / {fishingGoal} pts</span>
      <span data-urgent={view.time <= 15}><b>{view.time}</b>s</span>
      <span>Best <b>{Math.max(view.score, best)}</b></span>
    </div>
    <p className="fishing-catch" role="status">{message}</p>
    <div className="fishing-scene">
      <canvas ref={canvas} aria-hidden="true" onPointerDown={pointerDown} onPointerUp={pointerRelease}
        onPointerCancel={pointerRelease} onLostPointerCapture={pointerRelease} />
      {view.phase === 'done' && <div className="fishing-result">
        <h2>{view.score >= fishingGoal ? 'Goal reached!' : `${fishingGoal - view.score} pts short`}</h2>
        <p>{view.score} points · Best {Math.max(best, view.score)}</p>
        <ul>{kinds.map(kind => <li key={kind}>{catchTypes[kind].label} <b>×{run.count[kind]}</b></li>)}</ul>
        <div className="fishing-album" aria-label="Festival photo album">
          {(Object.keys(giantBits) as (keyof typeof giantBits)[]).map(kind => (
            <figure key={kind} data-kind={kind} data-unlocked={Boolean(progress.album & giantBits[kind])}>
              <span aria-hidden="true">{photos[kind] ? <img src={photos[kind]} alt="" /> : progress.album & giantBits[kind] ? (kind === 'whale' ? '🐋' : kind === 'balloon' ? '🐡' : '🐟') : '?'}</span>
              <figcaption>{progress.album & giantBits[kind] ? catchTypes[kind].label : 'Undiscovered'}</figcaption>
            </figure>
          ))}
        </div>
        <p>{progress.motor ? 'Motor reel unlocked' : 'Reach 500 to unlock the motor reel'} · {(progress.album & 7) === 7 ? 'Crane unlocked' : 'Land 3 giant species to unlock the crane'}</p>
        <button ref={retryButton} className="primary" type="button" onClick={retry}>Play Again</button>
      </div>}
    </div>
    <div className="fishing-controls"><button ref={castButton} className="primary fishing-cast" type="button" onPointerDown={pointerDown} onPointerUp={pointerRelease}
      onPointerCancel={pointerRelease} onLostPointerCapture={pointerRelease}
      onClick={event => { if (event.detail === 0) cast() }}
      aria-disabled={view.phase !== 'aim' && view.phase !== 'fight'} data-cue={view.cue} hidden={view.phase === 'done'}>
      {view.cue === 'release' ? '✋ Release!' : view.cue ? '✊ Hold to reel' : view.phase === 'aim' ? 'Tap to cast'
        : view.phase === 'cast' ? 'Casting…' : view.phase === 'splash' ? 'Climbing back…' : 'Reeling…'}
    </button>
    <p className="fishing-instructions">{view.cue ? (view.slips ? 'One more slip and you fall!' : view.anchor ? 'Anchor belt ready' : 'Hold while calm · release when it thrashes')
      : !run.started ? `${gear} · ${fishingGoal} points in 45 seconds`
      : run.count.minnow && !run.fightAt ? 'A giant is cruising in deep water'
      : `${gear}${view.anchor ? ' · Anchor belt ready' : ''}`}</p>
    <ul className="fishing-values" aria-label="Catch values">
      {kinds.map(kind => <li key={kind} data-kind={kind}>
        {catchTypes[kind].label} <b>{catchTypes[kind].points}</b>
      </li>)}
    </ul></div>
  </section>
}
