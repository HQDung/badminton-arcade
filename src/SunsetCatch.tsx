import type { FishingSound } from './audio'
import crabUrl from './assets/fishing/voxel/crab.svg'
import shoreUrl from './assets/fishing/v4b/shore.png'
import seaUrl from './assets/fishing/v4b/sea.png'
import fishUrl from './assets/fishing/v4b/fish.png'
import spritesUrl from './assets/fishing/sunset-catch.png'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { loadRecords, recordsKey, recordsEvent, fishingSpriteScale, festivalKey, festivalProgress, festivalProgressEvent, festivalReturnEvent, fishingCuriosKey, fishingPhotoKey, fishingPhotosEvent, loadFestival, makeFishingRun, takeFestivalReturn } from './fishing'
import { wipeInk, eventSeconds, type Rod, type Spot, orders, fishingStars, starGoals, fishingMultiplier, frenzySeconds, orderBonus, orderProgress, orderTarget, impactMs, stealingRod, biteMs, castFishing, tugRod, catchTypes, lessonHoldMs, fishingFightCue, fishingLandingPercent, fishingPullGoal, giantBits, isGiant, fishingGoal, giantAvailable, fishingHeight, fishingTime, fishingWidth, stepFishing, waterline, type FishingRun } from './fishing.hot'
import { drawFestivalPhoto, drawFishing, type FishingArt } from './fishingArt.hot'
import { makeFishingBackdrop, makeFishingLight } from './fishingArt'
import './fishing.css'

const bestKey = 'badminton-arcade.fishing-best'
const eventLabels = {
  rush: 'Fish rush · Build a combo', gold: 'Golden tide · Catch gold',
  current: 'Strong current · Watch your aim', shark: 'Shark attack · Fish scatter',
  chest: 'Treasure chest · +200 pts', clock: 'Time fish · +5s', crab: 'Crab · Avoid the claws',
}
const setupKey = 'badminton-arcade.fishing-setup'
function newRun(festival: ReturnType<typeof loadFestival>, previous?: FishingRun) {
  let spot: Spot = 'sea'
  let rod: Rod = festival.motor ? 'motor' : 'bamboo'
  try {
    const saved = JSON.parse(localStorage.getItem(setupKey) ?? '{}')
    if (saved.spot === 'river' || saved.spot === 'pond' || saved.spot === 'night') spot = saved.spot
    if (saved.rod === 'bamboo' || (saved.rod === 'precision' && festival.album)) rod = saved.rod
  } catch { /* Defaults also work without storage. */ }
  const next = makeFishingRun(Math.floor(Math.random() * 2 ** 32), festival, previous?.spot ?? spot,
    previous && (previous.festival.motor || !festival.motor) ? previous.rod : rod)
  if (previous && next.order === previous.order) next.order = orders[(orders.indexOf(previous.order) + 1) % orders.length]
  return next
}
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
const kinds = ['minnow', 'puffer', 'gold'] as const
const missions = { minnow: 'Striped fish', puffer: 'Pufferfish', gold: 'Golden fish', giant: 'Land a giant', combo: 'Fish in a row' }

function ResultPoints({ score, reduced }: { score: number; reduced: boolean }) {
  const [points, setPoints] = useState(reduced ? score : 0)
  useEffect(() => {
    if (reduced || !score) return
    const start = performance.now()
    const timer = window.setInterval(() => {
      const fraction = Math.min(1, (performance.now() - start) / 500)
      setPoints(Math.round(score * fraction))
      if (fraction === 1) clearInterval(timer)
    }, 30)
    return () => clearInterval(timer)
  }, [score, reduced])
  return <strong className="catch-total" aria-label={score + ' points'}>{points} pts</strong>
}

const haulKinds = [...kinds, ...Object.keys(giantBits).filter(isGiant)]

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
    shield: run.shield, ink: run.inkLeft > 0, blocked: run.motion - run.blockedAt < 1800,
    tugs: run.tugs, stealing: stealingRod(run), impact: hitWater(run),
    guide: run.phase === 'fight' && run.guided,
    tension: Math.floor(100 * run.beatPull / lessonHoldMs),
    event: run.event, eventTime: eventSeconds(run), frenzy: frenzySeconds(run), started: run.started, combo: run.combo,
    score: run.score, time: Math.ceil((run.limit - run.elapsed) / 1000), phase: run.phase,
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
  const [records, setRecords] = useState(loadRecords)
  const recordsRef = useRef(records)
  const [photos, setPhotos] = useState(loadPhotos)
  const photosRef = useRef(photos)
  const [progress, setProgress] = useState(loadFestival)
  const progressRef = useRef(progress)
  const [run, setRun] = useState(() => newRun(progress))
  const wipe = useRef({ id: -1, x: 0, y: 0, moved: false })
  const holding = useRef<number | 'keyboard' | null>(null)

  function release() {
    wipe.current.id = -1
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
  const [collection, setCollection] = useState(false)

  const handleKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.target instanceof HTMLSelectElement) return
    if (event.code === 'Escape') {
      event.preventDefault()
      if (collection) setCollection(false)
      else if (!event.repeat) close()
    } else if (event.code === 'Space' && !event.altKey && !event.ctrlKey && !event.metaKey) {
      if (event.target instanceof HTMLButtonElement && event.target !== castButton.current) return
      event.preventDefault()
      if (!collection && !event.repeat) press('keyboard')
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
      shoreLift = 68 * pixelUnit
      skyScale = Math.min(1, (viewHeight - shoreLift) / fishingHeight)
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
      const time = Math.ceil((run.limit - run.elapsed) / 1000)
      const feedback = run.motion - run.feedbackAt < (run.feedback === 'escaped' ? 2600 : 1800) ? run.feedback : null
      if (previousFeedback !== run.feedbackAt) {
        previousFeedback = run.feedbackAt
        const caught = run.feedback
        const kind = run.lastCatch
        if (kind && (caught === kind || caught === 'pearl') && run.lastSize > (recordsRef.current[kind] ?? 0)) {
          const next = { ...recordsRef.current, [kind]: run.lastSize }
          recordsRef.current = next
          setRecords(next)
          try { localStorage.setItem(recordsKey, JSON.stringify(next)) } catch { /* Session records remain available. */ }
          window.dispatchEvent(new CustomEvent(recordsEvent, { detail: next }))
        }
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
        onSound(caught === 'bomb' ? run.blockedAt === run.feedbackAt ? 'clean' : 'splash'
          : caught === 'can' || caught === 'tire' ? 'miss' : caught === 'octopus' ? 'steal' : caught === 'splash' ? 'strain' : caught === 'miss' || caught === 'boot' || caught === 'escaped' ? 'miss' : 'catch')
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
      if (time !== previous.time && time > 0 && time <= 5) onSound('tick')
      const frenzy = frenzySeconds(run)
      const beat = run.caught?.kind === 'shark' && cue && cue !== 'bite'
        ? Math.floor((run.motion - run.fightAt - biteMs) / 400) : frenzy && !cue ? Math.floor(run.elapsed / 250) : -1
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
      if (run.inkLeft > 0 && !previous.ink) onSound('splash')
      if (previous.shield !== run.shield || previous.ink !== (run.inkLeft > 0) || previous.blocked !== (run.motion - run.blockedAt < 1800) ||
        previous.event !== run.event || previous.eventTime !== eventSeconds(run) || previous.frenzy !== frenzy || previous.impact !== hitWater(run) || previous.stealing !== stealingRod(run) ||
        (cue && (previous.pull !== fishingLandingPercent(run) || previous.beat !== run.beats + 1)) || previous.cleanBeats !== run.cleanBeats || previous.giant !== giantAvailable(run) || previous.cue !== cue || previous.slips !== run.slips || previous.anchor !== run.anchor || previous.phase !== run.phase || previous.score !== run.score || previous.time !== time || previous.feedback !== feedback) {
        previous = hud(run)
        setView(previous)
      }
      if (run.phase === 'done') {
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
    if (collection || document.hidden || !castFishing(run)) return
    setView(hud(run))
    onSound('cast')
  }

  function configure(spot: Spot, rod: Rod) {
    if (run.started) return
    const next = makeFishingRun(run.seed, run.festival, spot, rod)
    next.order = run.order
    try { localStorage.setItem(setupKey, JSON.stringify({ spot, rod })) } catch { /* Keep session choices. */ }
    setRun(next)
    setView(hud(next))
  }

  function retry() {
    release()
    setBest(Math.max(best, run.score))
    setCollection(false)
    const next = newRun(progressRef.current, run)
    setRun(next)
    setView(hud(next))
  }

  const stars = fishingStars(view.score)
  const target = starGoals[Math.min(stars, 2)]
  const done = view.phase === 'done'
  const paused = view.cue || view.phase === 'land' || view.phase === 'splash' || view.phase === 'celebrate' || view.phase === 'rescue'
  const orderGoal = orderTarget(run.order)
  const orderCount = Math.min(orderGoal, orderProgress(run))
  const starRow = <span className="catch-stars" aria-label={stars + ' of 3 stars'}>
    {starGoals.map(goal => <span key={goal} data-earned={view.score >= goal}>★</span>)}
  </span>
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
    : rescue ? (view.tugs === 3 ? 'Rod recovered!' : run.feedback === 'crab' ? 'Tap to shake off the crab' : 'Rod thief! ' + tugHint + ' to recover')
    : view.guide ? lesson : view.cue === 'bite' ? `${catchTypes[run.caught!.kind].label} on the line!`
    : view.phase === 'land' ? 'Pull complete · bringing it up!'
    : view.cue === 'release' ? 'Line under strain · let go!'
    : view.cue === 'warning' ? warning + ' · get ready to release'
    : view.cue === 'pull' ? (needsLine ? 'Hold longer · more line needed' : 'Hold through the calm')
    : view.blocked ? 'Shield blocked the hit!'
    : view.ink ? 'Inked! Swipe to clear'
    : view.feedback === 'bomb' ? 'BOOM! −3s'
    : view.feedback === 'shield' ? 'Shield ready · blocks one bomb or ink'
    : view.feedback === 'can' ? 'Rusty can · −1s'
    : view.feedback === 'tire' ? 'Old tire · slow pull'
    : view.phase === 'reel' && !run.caught ? missed
    : view.feedback === 'escaped' ? (view.cleanBeats < 2 ? 'Fish escaped · needed 2 clean pulls' : 'Fish escaped · reel in more line')
    : view.feedback === 'chest' ? 'Treasure found · +200 pts'
    : view.feedback === 'clock' ? 'Time fish · +5 seconds'
    : view.feedback === 'crab' ? 'Crab released!'
    : view.phase === 'reel' && run.puffed ? 'Inflated puffer · Slow reel'
    : view.feedback === 'octopus' ? 'Rod recovered!'
    : view.feedback === 'lid' ? 'The chef caught the pot lid!'
    : view.feedback === 'pearl' ? `Sunset pearl · +${run.awarded} · ${run.lastSize} cm`
    : view.feedback === 'miss' ? (view.phase === 'cast' ? '' : missed)
    : view.feedback === 'boot' ? 'Old boot · slow pull'
    : view.feedback === 'whale' ? 'The whale returned the crane · photo saved!'
    : view.feedback ? `+${run.awarded} · ${catchTypes[view.feedback].label} · ${run.lastSize} cm`
    : view.phase === 'reel' && run.caught ? 'Reeling in' : ''
  const species = Number(Boolean(progress.album & 1)) + Number(Boolean(progress.album & 2)) + Number(Boolean(progress.album & 4))
  const unlocked = [
    progress.motor && !run.festival.motor && 'Motor reel',
    progress.album && !run.festival.album && 'Anchor belt + Precision rod + Disco shark',
    species === 3 && (run.festival.album & 7) !== 7 && 'Crane',
  ].filter(Boolean)
  function pointerDown(event: React.PointerEvent<HTMLElement>) {
    if (!event.isPrimary || event.button !== 0) return
    event.preventDefault()
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'NotFoundError')) throw error
    }
    castButton.current?.focus({ preventScroll: true })
    if (event.currentTarget === canvas.current && run.inkLeft && run.phase !== 'fight' && run.phase !== 'rescue') {
      wipe.current = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false }
      return
    }
    press(event.pointerId)
  }

  function pointerMove(event: React.PointerEvent<HTMLElement>) {
    const drag = wipe.current
    if (drag.id !== event.pointerId) return
    const distance = Math.hypot(event.clientX - drag.x, event.clientY - drag.y)
    if (!drag.moved && distance < 8) return
    drag.moved = true
    drag.x = event.clientX
    drag.y = event.clientY
    wipeInk(run, distance)
  }

  function pointerRelease(event: React.PointerEvent<HTMLElement>) {
    if (wipe.current.id === event.pointerId) {
      wipe.current.id = -1
      if (event.type === 'pointerup' && !wipe.current.moved && run.phase === 'aim') cast()
    }
    if (holding.current === event.pointerId) release()
  }

  const showVoxel = voxel && artStatus === 'ready'
  return <section className="fishing" data-voxel={showVoxel} data-reduced={reduced} role="dialog" aria-modal="true" aria-labelledby="fishing-title">
    <header className="fishing-header">
      <h1 id="fishing-title">Sunset Catch</h1>
      <button type="button" className="view-button" onClick={close}>Back to Dock</button>
    </header>
    <div className="fishing-scene">
      <canvas ref={canvas} onPointerMove={pointerMove} aria-hidden="true" onPointerDown={pointerDown} onPointerUp={pointerRelease}
        onPointerCancel={pointerRelease} onLostPointerCapture={pointerRelease} />
      {!done && !collection && <>
        <div className="catch-hud" data-frenzy={view.frenzy > 0}>
          <div className="catch-score">
            <div>{starRow} {view.shield && <span aria-label="Shield ready">🛡️</span>} <b>{view.score}</b> {stars < 3 ? '/ ' + target : 'pts'}</div>
            <progress aria-label="Score toward star goal" value={Math.min(view.score, target)} max={target} />
          </div>
          <strong className="catch-clock" role="timer" data-urgent={view.time <= 15}
            data-final={!paused && view.time <= 5} key={view.time}>
            {paused && <small aria-label="Paused">Ⅱ </small>}0:{String(view.time).padStart(2, '0')}
          </strong>
          {view.cue ? <span className="catch-mission">{view.cleanBeats}/2 clean pulls · {view.pull}% landed</span>
          : <span className="catch-mission" data-kind={run.order} data-complete={orderCount === orderGoal}>
            {orderCount === orderGoal ? '✓ Mission complete' : <>
              {run.order !== 'combo' && <i className="catch-icon" />}
              {missions[run.order]} {orderCount}/{orderGoal}
            </>} · +{orderBonus} pts
          </span>}
        </div>
        {view.event && view.eventTime > 0 && !paused && <strong className="catch-event" role="status">
          {eventLabels[view.event]} · {view.eventTime}s
        </strong>}
        {!view.started && <div className="catch-intro">
          <strong>Score {fishingGoal} pts in {fishingTime / 1000}s</strong>
          <ul className="fishing-values" aria-label="Catch values">
            {kinds.map(kind => <li key={kind} data-kind={kind} aria-label={catchTypes[kind].label + ' ' + catchTypes[kind].points}>
              <b>{catchTypes[kind].points}</b>
            </li>)}
          </ul>
          <small>Catch 5 regular fish in a row for Frenzy!</small>
          <button className="view-button" type="button" onClick={() => setCollection(true)}>Collection</button>
        </div>}
        {view.started && !view.cue && !rescue && <div className="catch-chain" data-active={view.frenzy > 0}>
          {view.frenzy ? '⚡ Fishing Frenzy · Fast reel · ' + view.frenzy + 's'
            : view.combo >= 5 ? view.combo + ' in a row' : view.combo > 0 ? view.combo + '/5 to Frenzy' : ''}
          {view.combo > 1 && ' · ×' + fishingMultiplier(view.combo) + ' points'}
        </div>}
        {view.feedback && run.awarded > 0 && run.lastCatch && (view.feedback === run.lastCatch || view.feedback === 'pearl') &&
          <b className="catch-gain" key={view.score} aria-hidden="true">+{run.awarded}</b>}
      </>}
      {(view.cue || rescue) && <div className="fishing-coach" data-cue={rescue ? 'rescue' : view.cue} aria-hidden="true">
        <span key={action}>{view.cue === 'bite' ? (showVoxel ? <img width="40" height="32" src={crabUrl} alt="" /> : '🦀')
          : run.feedback === 'crab' ? '🦀' : view.stealing ? '🐙' : rescue && view.tugs === 3 ? '✓' : view.cue === 'release' ? '✋' : '👇'}</span>
        <div>
          <small>{rescue ? (run.feedback === 'crab' ? 'CRAB · ' : 'ROD THIEF · ') + view.tugs + '/3' : view.cue === 'bite' ? 'HOLD ON GREEN'
            : view.cue === 'warning' ? 'LET GO ON RED' : view.cue === 'release' ? 'LIFT YOUR FINGER'
            : 'PULL ' + view.beat + (view.guide ? '/2' : '/3')}</small>
          <strong>{action}</strong>
          {rescue ? <div className="fishing-tugs">{[1, 2, 3].map(n => <i key={n} data-done={view.tugs >= n} />)}</div>
            : <div className="fishing-meter"><div style={{ width: (view.guide ? view.tension : view.pull) + '%' }} /></div>}
        </div>
      </div>}
      {view.impact && <strong className="fishing-splash" aria-hidden="true">The fish caught YOU!</strong>}
      {(done || collection) && <div className="fishing-result">
        {collection ? <>
          <h2>Collection</h2>
          <p>Best {Math.max(view.score, best)} pts{done && ' · Round combo ' + run.bestCombo}</p>
          <p>See your fish in the aquarium by the dock photo board.</p>
          <ul className="catch-records">
            {haulKinds.map(kind => <li key={kind} data-kind={kind}>
              <i className="catch-icon" />
              <span>{catchTypes[kind].label}<small>{isGiant(kind) ? 'Legendary' : kind === 'gold' ? 'Rare' : 'Common'}</small></span>
              <b>{records[kind] ? records[kind] + ' cm' : '—'}</b>
            </li>)}
          </ul>
          <p>{progress.motor ? 'Motor reel unlocked' : 'Motor reel · Score 500 pts'}</p>
          <p>{species === 3 ? 'Crane unlocked' : 'Crane · ' + species + '/3 giant species'}</p>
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
        </> : <>
          <h2>{['Time’s up!', 'Goal reached!', 'Great catch!', 'Perfect!'][stars]}</h2>
          {starRow}
          <ResultPoints score={view.score} reduced={reduced} />
          {stars < 3 && <p>{target - view.score} pts to {stars ? 'the next star' : 'go'}</p>}
          {view.score > best && <strong>New personal best!</strong>}
          <div className="catch-haul">
            {haulKinds.filter(kind => run.count[kind]).map(kind =>
              <span key={kind} data-kind={kind} aria-label={catchTypes[kind].label + ' × ' + run.count[kind]}>
                <i className="catch-icon" />×{run.count[kind]}
              </span>)}
          </div>
          {unlocked.length > 0 && <p>{unlocked.join(' + ')} unlocked!</p>}
        </>}
      </div>}
    </div>
    <div className="fishing-controls">
      {!view.started && !collection && <div className="catch-setup">
        <select aria-label="Fishing spot" value={run.spot} onChange={e => configure(e.target.value as Spot, run.rod)}>
          <option value="sea">Sunset Sea</option>
          <option value="pond">Lotus Pond · Slow fish</option>
          <option value="river">River · Strong drift</option>
          <option value="night">Night Bay · More gold</option>
        </select>
        <select aria-label="Fishing rod" value={run.rod} onChange={e => configure(run.spot, e.target.value as Rod)}>
          <option value="bamboo">Bamboo · Balanced</option>
          <option value="motor" disabled={!progress.motor}>Motor · {progress.motor ? 'Fast reel' : 'Score 500'}</option>
          <option value="precision" disabled={!progress.album}>Precision · {progress.album ? 'Slow aim' : 'Land a giant'}</option>
        </select>
      </div>}
      {view.started && !done && <p className="fishing-catch" role="status">{message}</p>}
      {view.phase === 'done' ?
      <button key="retry" ref={retryButton} className="primary" type="button" onClick={retry}>Play Again</button>
      : !collection && <button key="cast" ref={castButton} className="primary fishing-cast" type="button" onPointerDown={pointerDown} onPointerUp={pointerRelease}
      onPointerCancel={pointerRelease} onLostPointerCapture={pointerRelease}
      onClick={event => { if (event.detail === 0) cast() }}
      aria-disabled={view.phase !== 'aim' && view.phase !== 'fight' && (!rescue || view.stealing || view.tugs === 3)} data-cue={view.cue}>
      {rescue ? (view.stealing ? 'Get ready' : view.tugs === 3 ? 'Got it!' : 'Tug! · ' + view.tugs + '/3') : view.guide && view.cue === 'warning' ? 'Keep holding' : view.cue === 'bite' ? 'Get ready' : view.cue === 'release' ? 'Release now' : view.cue === 'warning' ? 'Release soon' : view.cue ? 'Hold to reel'
        : view.phase === 'aim' ? (view.started ? 'Tap to cast' : 'Tap to start & cast') : view.phase === 'cast' ? 'Casting…'
        : view.phase === 'splash' ? (view.impact ? 'Climbing back…' : 'Whoa!') : view.phase === 'celebrate' ? 'Catch landed' : 'Reeling…'}
    </button>}
      {(done || collection) && <button className="view-button" type="button" onClick={() => setCollection(!collection)}>
        {collection ? (done ? 'Show results' : 'Back to fishing') : 'Collection'}
      </button>}
      {preview && !collection && !done && <div className="catch-style" role="group" aria-label="Art style">
        {artStatus === 'ready' ? ['Classic', 'Voxel'].map(style => (
          <button key={style} type="button"
            aria-pressed={voxel === (style === 'Voxel')} onClick={() => {
              selected.current = style === 'Voxel'
              setVoxel(selected.current)
              castButton.current?.focus({ preventScroll: true })
            }}>{style}</button>
        )) : artStatus === 'failed' ? 'Classic only' : 'Loading…'}
      </div>}
    </div>
  </section>
}
