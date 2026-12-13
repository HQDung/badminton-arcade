import type { FishingSound } from './audio'
import crabUrl from './assets/fishing/voxel/crab.svg'
import shoreUrl from './assets/fishing/v4b/shore.png'
import seaUrl from './assets/fishing/v4b/sea.png'
import fishUrl from './assets/fishing/v4b/fish.png'
import spritesUrl from './assets/fishing/sunset-catch.png'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { fishingSpriteScale, festivalKey, festivalProgress, festivalProgressEvent, festivalReturnEvent, fishingCuriosKey, fishingPhotoKey, fishingPhotosEvent, loadFestival, makeFishingRun, takeFestivalReturn } from './fishing'
import { impactMs, stealingRod, biteMs, castFishing, tugRod, catchTypes, lessonHoldMs, fishingFightCue, fishingLandingPercent, fishingPullGoal, giantBits, isGiant, fishingGoal, giantAvailable, fishingHeight, fishingTime, fishingWidth, stepFishing, waterline, type FishingRun } from './fishing.hot'
import { drawFestivalPhoto, drawFishing, type FishingArt } from './fishingArt.hot'
import { makeFishingBackdrop, makeFishingLight } from './fishingArt'
import './fishing.css'

const bestKey = 'badminton-arcade.fishing-best'
const newRun = (festival: ReturnType<typeof loadFestival>) =>
  makeFishingRun(Math.floor(Math.random() * 2 ** 32), festival)
const curios = ['octopus', 'lid', 'pearl'] as const
const curioNames = { octopus: 'Rod thief', lid: 'Flying pot lid', pearl: 'Sunset pearl' }
function loadCurios() {
  try { return Number(localStorage.getItem(fishingCuriosKey)) & 7 }
  catch { return 0 }
}
function loadPhotos(): Record<string, string> {
  try { return JSON.parse(localStorage.getItem(fishingPhotoKey) ?? '{}') ?? {} }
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

function hitWater(run: FishingRun) {
  return run.phase === 'splash' && run.motion - run.feedbackAt >= impactMs
}

function hud(run: FishingRun) {
  return {
    tugs: run.tugs, stealing: stealingRod(run), impact: hitWater(run),
    guide: run.phase === 'fight' && run.guided,
    tension: Math.floor(100 * run.beatPull / lessonHoldMs),
    score: run.score, time: Math.ceil((fishingTime - run.elapsed) / 1000), phase: run.phase,
    cue: run.phase === 'fight' ? fishingFightCue(run) : null, slips: run.slips, anchor: run.anchor,
    beat: run.beats + 1, cleanBeats: run.cleanBeats, pull: fishingLandingPercent(run), giant: giantAvailable(run),
    feedback: run.motion - run.feedbackAt < (run.feedback === 'escaped' ? 2600 : 1800) ? run.feedback : null,
  }
}

export function Fishing({ onClose, onSound, reduced, preview = false }: {
  preview?: boolean
  onClose: () => void
  onSound: (event: FishingSound) => void
  reduced: boolean
}) {
  const [voxel, setVoxel] = useState(true)
  const selected = useRef(voxel)
  const [artStatus, setArtStatus] = useState<'loading' | 'ready' | 'failed'>('loading')
  const canvas = useRef<HTMLCanvasElement>(null)
  const castButton = useRef<HTMLButtonElement>(null)
  const retryButton = useRef<HTMLButtonElement>(null)
  const cachedVoxel = useRef<Promise<FishingArt> | null>(null)
  const backdrop = useRef<HTMLCanvasElement | null>(null)
  const [curioAlbum, setCurioAlbum] = useState(loadCurios)
  const curioRef = useRef(curioAlbum)
  function close() {
    const reaction = takeFestivalReturn(run)
    if (reaction) window.dispatchEvent(new CustomEvent(festivalReturnEvent, { detail: reaction }))
    onClose()
  }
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
    if (tugRod(run)) {
      onSound(run.tugs === 3 ? 'recover' : 'tug')
      setView(hud(run))
      return
    }
    if (run.phase === 'aim') cast()
    run.held = run.phase === 'cast' || run.phase === 'fight'
    if (run.phase === 'fight' && fishingFightCue(run) === 'pull') onSound('reel')
  }
  const [view, setView] = useState(() => hud(run))
  const [best, setBest] = useState(readBest)

  const handleKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.code === 'Escape') {
      event.preventDefault()
      if (!event.repeat) close()
    } else if (event.code === 'Space' && !event.altKey && !event.ctrlKey && !event.metaKey) {
      if (event.target instanceof HTMLButtonElement && event.target.closest('.catch-style')) return
      if (event.target === retryButton.current && !event.repeat) return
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
    const art = { light: makeFishingLight(), shore: new Image(), sea: new Image(), fish: new Image() }
    function loadClassic() {
      art.shore.src = shoreUrl
      art.sea.src = seaUrl
      art.fish.src = fishUrl
    }
    if (preview) loadClassic()
    let voxelArt: FishingArt | undefined
    let disposed = false
    setArtStatus('loading')
    cachedVoxel.current ??= import('./voxelCatch').then(module => module.voxelCatch())
    cachedVoxel.current.then(result => {
      if (disposed) return
      voxelArt = result
      setArtStatus('ready')
      draw()
    }).catch(() => {
      if (disposed) return
      cachedVoxel.current = null
      if (!preview) loadClassic()
      setArtStatus('failed')
    })
    function activeArt() {
      return selected.current && voxelArt ? voxelArt : art
    }
    let pixelUnit = 1
    let spriteUnit = 1
    let heightScale = 1
    function draw() {
      drawFishing(ctx, background, run, reduced, skyScale, heightScale,
        sprites.naturalWidth ? sprites : null, spriteUnit, activeArt(), shoreLift, pixelUnit)
    }
    function resize() {
      const { clientWidth, clientHeight } = surface!
      if (!clientWidth || !clientHeight) return
      const dpr = Math.min(window.devicePixelRatio, 2)
      surface!.width = Math.round(clientWidth * dpr)
      surface!.height = Math.round(clientHeight * dpr)
      const scale = surface!.width / fishingWidth
      pixelUnit = fishingWidth / clientWidth
      spriteUnit = pixelUnit * fishingSpriteScale(clientWidth, clientHeight)
      ctx.imageSmoothingEnabled = false
      const viewHeight = surface!.height / scale
      skyScale = Math.min(1, viewHeight / fishingHeight)
      shoreLift = viewHeight / fishingWidth > 1 ? 48 : 0
      heightScale = (viewHeight - shoreLift - waterline * skyScale) / (fishingHeight - waterline)
      run.waterScale = heightScale
      ctx.setTransform(scale, 0, 0, scale, 0, 0)
      draw()
    }
    let skyScale = 1
    let shoreLift = 0
    let handle = 0
    let last: number | undefined
    let previous = hud(run)
    let lastBeat = -1
    let previousFeedback = run.feedbackAt
    function frame(at: number) {
      if (document.hidden) return
      stepFishing(run, last === undefined ? 0 : at - last)
      last = at
      draw()
      const time = Math.ceil((fishingTime - run.elapsed) / 1000)
      const feedback = run.motion - run.feedbackAt < (run.feedback === 'escaped' ? 2600 : 1800) ? run.feedback : null
      if (previousFeedback !== run.feedbackAt) {
        previousFeedback = run.feedbackAt
        const caught = run.feedback
        if (isGiant(caught) && !photosRef.current[caught]) {
          const photo = document.createElement('canvas')
          photo.width = 192
          photo.height = 72
          const photoCtx = photo.getContext('2d')
          if (photoCtx) {
            drawFestivalPhoto(photoCtx, background, run, caught, activeArt())
            const next = { ...photosRef.current, [caught]: photo.toDataURL('image/jpeg', 0.8) }
            photosRef.current = next
            setPhotos(next)
            try { localStorage.setItem(fishingPhotoKey, JSON.stringify(next)) } catch { /* Session photo remains available. */ }
            window.dispatchEvent(new CustomEvent(fishingPhotosEvent, { detail: next }))
          }
        }
        const curio = curios.findIndex(kind => kind === caught)
        if (curio >= 0 && !(curioRef.current & (1 << curio))) {
          curioRef.current |= 1 << curio
          setCurioAlbum(curioRef.current)
          try { localStorage.setItem(fishingCuriosKey, String(curioRef.current)) } catch { /* Session collection remains available. */ }
        }
        onSound(caught === 'octopus' ? 'steal' : caught === 'splash' ? 'strain' : caught === 'miss' || caught === 'boot' || caught === 'escaped' ? 'miss' : 'catch')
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
      const beat = run.caught?.kind === 'shark' && cue && cue !== 'bite'
        ? Math.floor((run.motion - run.fightAt - biteMs) / 400) : -1
      if (beat >= 0 && beat !== lastBeat) onSound(beat % 2 ? 'hat' : 'kick')
      lastBeat = beat
      if (previous.cue !== cue) {
        if (run.caught?.kind === 'balloon' && cue === 'warning') onSound('inflate')
        if (run.caught?.kind === 'balloon' && cue === 'release') onSound('pop')
        if (cue === 'bite' && !run.beats) onSound('bite')
        if (cue === 'warning') onSound('strain')
        if (cue === 'release') onSound('thrash')
        if (cue === 'pull') onSound('reel')
      }
      if (run.cleanBeats > previous.cleanBeats) onSound('clean')
      if (previous.phase !== run.phase && run.phase === 'land') onSound('lift')
      if (hitWater(run) && !previous.impact) onSound('splash')
      if (previous.impact !== hitWater(run) || previous.stealing !== stealingRod(run) ||
        (cue && (previous.pull !== fishingLandingPercent(run) || previous.beat !== run.beats + 1)) || previous.cleanBeats !== run.cleanBeats || previous.giant !== giantAvailable(run) || previous.cue !== cue || previous.slips !== run.slips || previous.anchor !== run.anchor || previous.phase !== run.phase || previous.score !== run.score || previous.time !== time || previous.feedback !== feedback) {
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
    const images = [sprites, art.shore, art.sea, art.fish]
    for (const image of images) image.addEventListener('load', draw)
    observer.observe(surface)
    resize()
    visibility()
    document.addEventListener('visibilitychange', visibility)
    return () => {
      cancelAnimationFrame(handle)
      disposed = true
      observer.disconnect()
      for (const image of images) image.removeEventListener('load', draw)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [run, reduced, onSound, preview])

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

  const giant = run.fish.find(fish => isGiant(fish.kind))?.kind
  const landed = run.count.shark ? 'shark' : giant && run.count[giant] > 0 ? giant : null
  const goalResult = view.score >= fishingGoal ? 'Goal reached!' : `${fishingGoal - view.score} pts short`
  const nextGiant = (Object.keys(giantBits) as (keyof typeof giantBits)[]).find(kind => !(progress.album & giantBits[kind]))
  const orderCount = Math.min(3, run.count[run.order])
  const warning = run.caught?.kind === 'balloon' ? 'Inflating' : run.caught?.kind === 'tuna' ? 'Turning fast'
    : run.caught?.kind === 'whale' ? 'Spout rising' : 'Tail shaking'
  const missed = run.missSide ? 'Missed ' + (run.missSide > 0 ? 'right' : 'left') : 'Missed'
  const needsLine = view.cleanBeats >= 2 && run.pulled < fishingPullGoal(run)
  const lesson = view.cue === 'bite' ? (view.beat === 1 ? 'Hold on green. Let go on red.' : 'Clean pull! One more to go.')
    : view.cue === 'release' ? 'Let go now!' : view.cue === 'warning' ? 'Keep holding until red' : 'Hold to fill the bar'
  const rescue = view.phase === 'rescue'
  const tugHint = view.tugs === 0 ? 'Tap 3 times' : view.tugs === 1 ? 'Tap twice more' : 'Tap once more'
  const action = rescue ? (view.stealing ? 'Get ready!' : view.tugs === 3 ? 'Rod recovered!' : tugHint)
    : view.cue === 'bite' ? (view.beat === 1 ? 'Big fish!' : 'Nice pull!')
    : view.cue === 'release' ? 'Release now!'
    : view.cue === 'warning' ? (view.guide ? 'Keep holding' : 'Release soon') : 'Hold to reel'
  const message = view.stealing ? 'Rod thief! Get ready to tap.'
    : view.feedback === 'splash' || view.phase === 'splash' ? (view.impact ? 'The fish caught YOU! Release on red.' : 'Losing balance…')
    : rescue ? (view.tugs === 3 ? 'Rod recovered!' : 'Rod thief! ' + tugHint + ' to recover')
    : view.guide ? lesson : view.cue === 'bite' ? `${catchTypes[run.caught!.kind].label} on the line!`
    : view.phase === 'land' ? 'Pull complete · bringing it up!'
    : view.cue === 'release' ? 'Line under strain · let go!'
    : view.cue === 'warning' ? warning + ' · get ready to release'
    : view.cue === 'pull' ? (needsLine ? 'Hold longer · more line needed' : 'Hold through the calm')
    : view.phase === 'reel' && !run.caught ? missed
    : view.feedback === 'escaped' ? (view.cleanBeats < 2 ? 'Fish escaped · needed 2 clean pulls' : 'Fish escaped · reel in more line')
    : view.feedback === 'octopus' ? 'Rod recovered!'
    : view.feedback === 'lid' ? 'The chef caught the pot lid!'
    : view.feedback === 'pearl' ? 'Sunset pearl · added to curios · +250'
    : view.feedback === 'miss' ? (view.phase === 'cast' ? '' : missed)
    : view.feedback === 'boot' ? 'Old boot · slow pull'
    : view.feedback === 'whale' ? 'The whale returned the crane · photo saved!'
    : view.feedback ? `+${catchTypes[view.feedback].points} · ${catchTypes[view.feedback].label}`
    : view.phase === 'reel' && run.caught ? 'Reeling in' : ''
  const gear = (run.festival.album & 7) === 7 ? 'Crane'
    : run.festival.motor ? 'Motor reel' : 'Bamboo rod'
  const species = Number(Boolean(progress.album & 1)) + Number(Boolean(progress.album & 2)) + Number(Boolean(progress.album & 4))
  const unlocked = [
    progress.motor && !run.festival.motor && 'Motor reel',
    progress.album && !run.festival.album && 'Anchor belt + Disco shark',
    species === 3 && (run.festival.album & 7) !== 7 && 'Crane',
  ].filter(Boolean)
  const milestone = !progress.motor ? `Motor reel · ${fishingGoal - view.score} pts left this round`
    : !progress.album ? 'Anchor belt · land your first giant'
    : species < 3 ? `Crane · ${species}/3 giant species · ${3 - species} left`
    : 'All gear unlocked'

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

  const showVoxel = voxel && artStatus === 'ready'
  return <section className="fishing" data-voxel={showVoxel} data-reduced={reduced} role="dialog" aria-modal="true" aria-labelledby="fishing-title">
    <header className="fishing-header">
      <h1 id="fishing-title">Sunset Catch Festival</h1>
      <button type="button" className="view-button" onClick={close}>Back to Dock</button>
    </header>
    <div className="fishing-stats">
      <span><b>{view.score}</b> / {fishingGoal} pts</span>
      {preview && <div className="catch-style" role="group" aria-label="Art style">
        {artStatus === 'ready' ? ['Classic', 'Voxel'].map(style => (
          <button key={style} type="button" disabled={view.phase === 'done'}
            aria-pressed={voxel === (style === 'Voxel')} onClick={() => {
              selected.current = style === 'Voxel'
              setVoxel(selected.current)
              castButton.current?.focus({ preventScroll: true })
            }}>{style}</button>
        )) : artStatus === 'failed' ? 'Classic only' : 'Loading…'}
      </div>}
      <span data-urgent={view.time <= 15}><b>{view.time}</b>s</span>
      <span>Best <b>{Math.max(view.score, best)}</b></span>
    </div>
    <p className="fishing-catch" role="status">{message}</p>
    <div className="fishing-scene">
      <canvas ref={canvas} aria-hidden="true" onPointerDown={pointerDown} onPointerUp={pointerRelease}
        onPointerCancel={pointerRelease} onLostPointerCapture={pointerRelease} />
      {(view.cue || rescue) && <div className="fishing-coach" data-cue={rescue ? 'rescue' : view.cue} aria-hidden="true">
        <span key={action}>{view.cue === 'bite' ? (showVoxel ? <img width="40" height="32" src={crabUrl} alt="" /> : '🦀')
          : view.stealing ? '🐙' : rescue && view.tugs === 3 ? '✓' : view.cue === 'release' ? '✋' : '👇'}</span>
        <div>
          <small>{rescue ? 'ROD THIEF · ' + view.tugs + '/3' : view.cue === 'bite' ? 'HOLD ON GREEN'
            : view.cue === 'warning' ? 'LET GO ON RED' : view.cue === 'release' ? 'LIFT YOUR FINGER'
            : 'PULL ' + view.beat + (view.guide ? '/2' : '/3')}</small>
          <strong>{action}</strong>
          {rescue ? <div className="fishing-tugs">{[1, 2, 3].map(n => <i key={n} data-done={view.tugs >= n} />)}</div>
            : <div className="fishing-meter"><div style={{ width: (view.guide ? view.tension : view.pull) + '%' }} /></div>}
        </div>
      </div>}
      {view.impact && <strong className="fishing-splash" aria-hidden="true">The fish caught YOU!</strong>}
      {view.phase === 'done' && <div className="fishing-result">
        <h2>{landed === 'whale' ? 'Whale photo captured!' : goalResult}</h2>
        <p>{view.score} points · Best {Math.max(best, view.score)}</p>
        {landed === 'whale' ? <p>{fishingGoal}-point goal · {goalResult}</p>
          : landed && <p>Big catch · {catchTypes[landed].label}</p>}
        {view.feedback === 'escaped' && <p>{message}</p>}
        <p>{nextGiant ? 'Next · ' + catchTypes[nextGiant].label : 'Next · Beat your fishing record'}</p>
        <p>Chef’s order · {orderCount}/3 {catchTypes[run.order].label} · Best combo ×{run.bestCombo}</p>
        <ul>{kinds.map(kind => <li key={kind}>{catchTypes[kind].label} <b>×{run.count[kind]}</b></li>)}</ul>
        <div className="fishing-album" aria-label="Festival photo album">
          {(Object.keys(giantBits) as (keyof typeof giantBits)[]).map(kind => (
            <figure key={kind} data-kind={kind} data-unlocked={Boolean(progress.album & giantBits[kind])}>
              <span aria-hidden="true">
                {photos[kind] ? <img src={photos[kind]} alt="" />
                  : !(progress.album & giantBits[kind]) ? '?'
                  : showVoxel ? <i className="catch-icon" />
                  : kind === 'shark' ? '🦈' : kind === 'whale' ? '🐋' : kind === 'balloon' ? '🐡' : '🐟'}
              </span>
              <figcaption>{progress.album & giantBits[kind] ? catchTypes[kind].label : 'Undiscovered'}</figcaption>
            </figure>
          ))}
        </div>
        <p aria-label="Curio collection">Curios · {curios.map((kind, i) => curioAlbum & (1 << i) ? curioNames[kind] : '???').join(' · ')}</p>
        {unlocked.length > 0 && <p>{unlocked.join(' + ')} ready next round</p>}
      </div>}
    </div>
    <div className="fishing-controls">{view.phase === 'done' ?
      <button key="retry" ref={retryButton} className="primary" type="button" onClick={retry}>Play Again</button>
      : <button key="cast" ref={castButton} className="primary fishing-cast" type="button" onPointerDown={pointerDown} onPointerUp={pointerRelease}
      onPointerCancel={pointerRelease} onLostPointerCapture={pointerRelease}
      onClick={event => { if (event.detail === 0) cast() }}
      aria-disabled={view.phase !== 'aim' && view.phase !== 'fight' && (!rescue || view.stealing || view.tugs === 3)} data-cue={view.cue}>
      {rescue ? (view.stealing ? 'Get ready' : view.tugs === 3 ? 'Got it!' : 'Tug! · ' + view.tugs + '/3') : view.guide && view.cue === 'warning' ? 'Keep holding' : view.cue === 'bite' ? 'Get ready' : view.cue === 'release' ? 'Release now' : view.cue === 'warning' ? 'Release soon' : view.cue ? 'Hold to reel'
        : view.phase === 'aim' ? 'Tap to cast' : view.phase === 'cast' ? 'Casting…'
        : view.phase === 'splash' ? (view.impact ? 'Climbing back…' : 'Whoa!') : view.phase === 'celebrate' ? 'Catch landed' : 'Reeling…'}
    </button>}
    <p className="fishing-instructions">{gear}{run.festival.album ? (view.anchor ? ' · Anchor belt ready' : ' · Anchor belt spent') : ''}
      {view.cue || rescue ? ' · Timer paused' : ''}</p>
    {view.phase !== 'done' && <p className="fishing-milestone">{unlocked.length > 0 && <strong>{unlocked.join(' + ')} unlocked · next round</strong>}
      {milestone}</p>}
    {view.cue
      ? <p className="fishing-order fishing-fight-progress">
        {run.caught?.kind === 'shark' && <b>♫ Disco · 400</b>}
        <span>Pull {view.beat}/{view.guide ? 2 : 3}</span>
        <b>{Math.min(2, view.cleanBeats)}/2 clean</b>
        <span>{view.pull}% to land</span>
      </p>
      : <p className="fishing-order">{orderCount === 3 ? 'Chef’s order served!' : 'Chef’s order · ' + orderCount + '/3 ' + catchTypes[run.order].label}{run.combo > 1 ? ' · Combo ×' + run.combo : ''}</p>}
    <ul className="fishing-values" aria-label="Catch values">
      {kinds.map(kind => <li key={kind} data-kind={kind}>
        {catchTypes[kind].label} <b>{catchTypes[kind].points}</b>
      </li>)}
    </ul></div>
  </section>
}
