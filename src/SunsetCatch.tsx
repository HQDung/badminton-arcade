import { bakeCoast } from './voyageArt'
import { coasts, tools } from './voyage'
import type { Lagoon } from './lagoon'
import { createPondLight, reflectShore } from './pondLight'
import { bossPhase, requiredPull } from './voyageBoss.hot'
import { starTime, suggestedStage, pondCount, pondStages, pondStars, recall, tugGoal, regions, regionSize, pullCount } from './pond.hot'
import { fishLanded, finishTrip, localDay, objectives, readJournal, spots, waters, speciesList } from './fishingJournal'
import { loadFestival, loadRecords, fishingStore } from './fishingSave'
import type { FishingSound } from './audio'
import crabUrl from './assets/fishing/voxel/crab.svg'
import shoreUrl from './assets/fishing/v4b/shore.png'
import seaUrl from './assets/fishing/v4b/sea.png'
import fishUrl from './assets/fishing/v4b/fish.png'
import spritesUrl from './assets/fishing/sunset-catch.png'
import { useEffect, useEffectEvent, useId, useRef, useState } from 'react'
import { pondRun, recordsEvent, fishingShoreScale, fishingSpriteScale, festivalProgress, festivalProgressEvent, festivalReturnEvent, fishingPhotosEvent, makeFishingRun, takeFestivalReturn } from './fishing'
import { rescuePercent, rescueMs, dodgeMs, wipeInk, eventSeconds, type Rod, type Spot, orders, fishingStars, starGoals, fishingMultiplier, frenzySeconds, orderBonus, orderProgress, orderTarget, impactMs, stealingRod, biteMs, castFishing, tugRod, catchTypes, lessonHoldMs, fishingFightCue, fishingLandingPercent, fishingPullGoal, giantBits, isGiant, fishingGoal, giantAvailable, fishingHeight, fishingTime, fishingWidth, stepFishing, waterline, type FishingRun } from './fishing.hot'
import { drawFestivalPhoto, drawFishing, type FishingArt } from './fishingArt.hot'
import { makeFishingBackdrop, makeFishingLight } from './fishingArt'
import './fishing.css'

const emptyBadges = pondStages.map(() => 0)
const eventLabels = {
  magnet: 'Magnet · Wider hook',
  rush: 'Fish rush · Build a combo', gold: 'Golden tide · Catch gold',
  current: 'Strong current · Watch your aim', shark: 'Shark attack · Fish scatter',
  chest: 'Treasure chest · +200 pts', clock: 'Time fish · +5s', crab: 'Crab · Avoid the claws',
}
function newRun(festival: ReturnType<typeof loadFestival>, previous?: FishingRun) {
  let spot: Spot = 'sea'
  let rod: Rod = festival.motor ? 'motor' : 'bamboo'
  const saved = fishingStore.read().setup
  if (saved.spot) spot = saved.spot
  if (saved.rod === 'bamboo' || (saved.rod === 'precision' && festival.album)) rod = saved.rod
  const next = makeFishingRun(Math.floor(Math.random() * 2 ** 32), festival, previous?.spot ?? spot,
    previous && (previous.festival.motor || !festival.motor) ? previous.rod : rod)
  if (previous && next.order === previous.order) next.order = orders[(orders.indexOf(previous.order) + 1) % orders.length]
  return next
}
const curios = ['octopus', 'lid', 'pearl'] as const
const curioNames = { octopus: 'Rod thief', lid: 'Flying pot lid', pearl: 'Sunset pearl' }
const loadCurios = () => fishingStore.read().curios
const loadPhotos = () => fishingStore.read().photos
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

const haulKinds = speciesList

const readBest = () => fishingStore.read().best

function hitWater(run: FishingRun) {
  return run.phase === 'splash' && run.motion - run.feedbackAt >= impactMs
}

function toolRemaining(run: FishingRun) {
  const v = run.voyage
  if (!v?.tool) return 0
  return v.charges || Math.max(0, Math.ceil((v.until - run.motion) / 1000))
}

function pullMeter(run: FishingRun) {
  if (run.phase !== 'fight') return 0
  const goal = run.voyage ? requiredPull(run) : lessonHoldMs
  return Math.min(100, Math.floor(100 * run.beatPull / goal))
}

function rehookSeconds(run: FishingRun) {
  return Math.max(0, Math.ceil(((run.voyage?.rehookUntil ?? 0) - run.motion) / 1000))
}

function hud(run: FishingRun) {
  return {
    remaining: toolRemaining(run), shield: run.shield, ink: run.inkLeft > 0, blocked: run.motion - run.blockedAt < 1800,
    deadline: rescuePercent(run), tugs: run.tugs, stealing: stealingRod(run), impact: hitWater(run),
    guide: run.phase === 'fight' && run.guided,
    tension: pullMeter(run), rehook: rehookSeconds(run), heat: Math.round(run.voyage?.heat ?? 0),
    event: run.event, eventTime: eventSeconds(run), frenzy: frenzySeconds(run), started: run.started, combo: run.combo,
    score: run.score, time: Math.ceil((run.limit - run.elapsed) / 1000), phase: run.phase,
    cue: run.phase === 'fight' ? fishingFightCue(run) : null, slips: run.slips, anchor: run.anchor,
    beat: run.beats + 1, cleanBeats: run.cleanBeats, pull: fishingLandingPercent(run), giant: giantAvailable(run),
    feedback: run.motion - run.feedbackAt < (run.feedback === 'escaped' ? 2600 : 1800) ? run.feedback : null,
  }
}

export function Fishing({ onClose, onSound, muted, onToggleAudio, reduced, preview = false }: {
  muted: boolean
  onToggleAudio: () => void
  preview?: boolean
  onClose: () => void
  onSound: (event: FishingSound, count?: number) => void
  reduced: boolean
}) {
  const [resting, setResting] = useState(false)
  const frozen = useRef(false)
  function togglePause() {
    release()
    frozen.current = !frozen.current
    setResting(frozen.current)
  }
  const [voxel, setVoxel] = useState(true)
  const selected = useRef(voxel)
  const [artStatus, setArtStatus] = useState<'loading' | 'ready' | 'failed'>('loading')
  const canvas = useRef<HTMLCanvasElement>(null)
  const castButton = useRef<HTMLButtonElement>(null)
  const retryButton = useRef<HTMLButtonElement>(null)
  const lagoon = useRef<Lagoon | null>(null)
  useEffect(() => {
    let stopped = false
    void import('./lagoon').then(({ createLagoon }) => {
      if (!stopped) {
        lagoon.current = createLagoon()
        selectModels()
      }
    }).catch(() => { /* Canvas remains playable without Babylon or WebGL. */ })
    return () => {
      stopped = true
      lagoon.current?.dispose()
      lagoon.current = null
    }
  }, [])
  const cachedVoxel = useRef<Promise<FishingArt> | null>(null)
  const backdrop = useRef<HTMLCanvasElement | null>(null)
  const [curioAlbum, setCurioAlbum] = useState(loadCurios)
  const curioRef = useRef(curioAlbum)
  function close() {
    const reaction = takeFestivalReturn(run)
    if (reaction) window.dispatchEvent(new CustomEvent(festivalReturnEvent, { detail: reaction }))
    onClose()
  }
  const [book, setBook] = useState(() => readJournal(fishingStore.read().journal))
  const [day, setDay] = useState(() => localDay(new Date()))
  const [reward, setReward] = useState('')
  useEffect(() => {
    const refresh = () => setDay(localDay(new Date()))
    const timer = window.setInterval(refresh, 30000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])
  const [records, setRecords] = useState(loadRecords)
  const recordsRef = useRef(records)
  const [photos, setPhotos] = useState(loadPhotos)
  const photosRef = useRef(photos)
  const [progress, setProgress] = useState(loadFestival)
  const progressRef = useRef(progress)
  const [badges, setBadges] = useState(() => fishingStore.read().pond ?? emptyBadges)
  const [run, setRun] = useState(() => pondRun(Math.floor(Math.random() * 2 ** 32), progress,
    suggestedStage(badges)))
  const selectModels = useEffectEvent(() => lagoon.current?.select(run))
  useEffect(() => { selectModels() }, [run])
  const stage = pondStages[run.stage - 1]
  const [area, setArea] = useState(() => Math.floor((run.stage - 1) / regionSize))
  const regionName = stage?.coast?.name ?? waters[run.spot]
  const pulls = pullCount(run)
  const completed = badges.every(Boolean)
  const mastery = completed && badges.some(n => n < 3)
  const nextIndex = mastery ? suggestedStage(badges) : run.stage + 1
  const nextStage = completed && !mastery ? undefined : pondStages[nextIndex - 1]
  const required = tugGoal(run)
  const cleared = useRef<Path2D | null>(null)
  const wipe = useRef({ id: -1, x: 0, y: 0, moved: false })
  const holding = useRef<number | 'keyboard' | null>(null)

  const switchId = useId()
  const tapSwitch = useRef<HTMLLabelElement>(null)
  const [useSwitch] = useState(() => !navigator.vibrate && 'switch' in HTMLInputElement.prototype &&
    navigator.maxTouchPoints > 0)
  function vibrate(pattern: number | number[]) {
    if (reduced || document.hidden) return
    if (navigator.vibrate) navigator.vibrate(pattern)
    else tapSwitch.current?.click()
  }

  function release() {
    wipe.current.id = -1
    holding.current = null
    run.held = false
  }

  function press(source: number | 'keyboard') {
    if (frozen.current || holding.current !== null || document.hidden) return
    holding.current = source
    if (recall(run)) {
      setView(hud(run))
      return
    }
    if (tugRod(run)) {
      if (!useSwitch) vibrate(12)
      onSound(run.tugs === tugGoal(run) ? 'recover' : 'tug')
      setView(hud(run))
      return
    }
    if (run.phase === 'aim') cast()
    run.held = run.phase === 'cast' || run.phase === 'fight'
    if (run.phase === 'fight' && fishingFightCue(run) === 'pull') onSound('reel')
  }
  const [view, setView] = useState(() => hud(run))
  const [best, setBest] = useState(readBest)
  const [choosing, setChoosing] = useState(false)
  const [collection, setCollection] = useState(false)

  const playing = !muted && view.started && view.phase !== 'done' && !resting && !choosing && !collection
  useEffect(() => {
    if (!playing) return
    function syncMusic() {
      onSound(document.hidden ? 'musicOff' : 'musicOn')
    }
    syncMusic()
    document.addEventListener('visibilitychange', syncMusic)
    return () => {
      document.removeEventListener('visibilitychange', syncMusic)
      onSound('musicOff')
    }
  }, [playing, onSound])

  const menuOpen = useEffectEvent(() => choosing || collection)
  const handleKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.target instanceof HTMLSelectElement) return
    if (event.code === 'Escape') {
      event.preventDefault()
      if (choosing) setChoosing(false)
      else if (resting) togglePause()
      else if (collection) setCollection(false)
      else if (!event.repeat) close()
    } else if (event.code === 'Space' && !event.altKey && !event.ctrlKey && !event.metaKey) {
      if (event.target instanceof HTMLButtonElement && event.target !== castButton.current) return
      event.preventDefault()
      if (!choosing && !collection && !event.repeat) press('keyboard')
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
    const inkLayer = stage?.hazard === 'boot' ? document.createElement('canvas').getContext('2d') : null
    const ctx = context
    const light = run.stage && !reduced ? createPondLight(run.spot) : null
    if (!backdrop.current) {
      backdrop.current = document.createElement('canvas')
      makeFishingBackdrop(backdrop.current)
    }
    const background = backdrop.current
    const sprites = new Image()
    sprites.src = spritesUrl
    const coastAtlas = run.voyage ? bakeCoast(run.voyage) : null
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
    let reflected: FishingArt['shore'] | undefined
    function draw() {
      const shore = activeArt().shore
      if (light && reflected !== shore && ('naturalWidth' in shore ? shore.naturalWidth : shore.width)) {
        reflectShore(light, shore, skyScale)
        reflected = shore
      }
      drawFishing(ctx, background, run, reduced, skyScale, heightScale,
        sprites.naturalWidth ? sprites : null, spriteUnit, activeArt(), shoreLift, pixelUnit, light, inkLayer, cleared.current, selected.current || run.voyage ? lagoon.current : null, coastAtlas)
    }
    function resize() {
      const { clientWidth, clientHeight } = surface!
      if (!clientWidth || !clientHeight) return
      const dpr = Math.min(window.devicePixelRatio, 2)
      surface!.width = Math.round(clientWidth * dpr)
      surface!.height = Math.round(clientHeight * dpr)
      if (inkLayer) {
        inkLayer.canvas.width = clientWidth
        inkLayer.canvas.height = clientHeight
        cleared.current = null
      }
      const scale = surface!.width / fishingWidth
      pixelUnit = fishingWidth / clientWidth
      spriteUnit = pixelUnit * fishingSpriteScale(clientWidth, clientHeight)
      ctx.imageSmoothingEnabled = false
      const viewHeight = surface!.height / scale
      shoreLift = 68 * pixelUnit
      reflected = undefined
      skyScale = fishingShoreScale(viewHeight - shoreLift)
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
    let thunder = -1
    let landed = fishLanded(run)
    let previousFeedback = run.feedbackAt
    function frame(at: number) {
      if (document.hidden) return
      if (frozen.current || menuOpen()) {
        last = undefined
        handle = requestAnimationFrame(frame)
        return
      }
      if (!run.inkLeft) cleared.current = null
      stepFishing(run, last === undefined ? 0 : at - last)
      last = at
      draw()
      const time = Math.ceil((run.limit - run.elapsed) / 1000)
      const feedback = run.motion - run.feedbackAt < (run.feedback === 'escaped' ? 2600 : 1800) ? run.feedback : null
      if (previousFeedback !== run.feedbackAt) {
        previousFeedback = run.feedbackAt
        const caught = run.feedback
        const total = fishLanded(run)
        if (total > landed) {
          landed = total
          if (total >= 2) onSound('cheer', total)
          vibrate(run.perfect || isGiant(caught) ? [18, 40, 32] : 22)
        } else if (caught === 'bomb' && run.blockedAt !== run.feedbackAt) vibrate(70)
        if (run.perfect && run.phase !== 'done') onSound('clean')
        const kind = run.lastCatch
        if (!run.voyage && kind && (caught === kind || caught === 'pearl') && run.lastSize > (recordsRef.current[kind] ?? 0)) {
          const next = { ...recordsRef.current, [kind]: run.lastSize }
          recordsRef.current = next
          setRecords(next)
          fishingStore.update({ records: next })
          window.dispatchEvent(new CustomEvent(recordsEvent, { detail: next }))
        }
        if (!run.voyage && isGiant(caught) && !photosRef.current[caught]) {
          const photo = document.createElement('canvas')
          photo.width = 192
          photo.height = 72
          const photoCtx = photo.getContext('2d')
          if (photoCtx) {
            drawFestivalPhoto(photoCtx, background, run, caught, activeArt())
            const next = { ...photosRef.current, [caught]: photo.toDataURL('image/jpeg', 0.8) }
            photosRef.current = next
            setPhotos(next)
            fishingStore.update({ photos: next })
            window.dispatchEvent(new CustomEvent(fishingPhotosEvent, { detail: next }))
          }
        }
        const curio = curios.findIndex(kind => kind === caught)
        if (curio >= 0 && !(curioRef.current & (1 << curio))) {
          curioRef.current |= 1 << curio
          setCurioAlbum(curioRef.current)
          fishingStore.update({ curios: curioRef.current })
        }
        if (caught === 'sting' || caught === 'decoy') onSound('miss')
        else if (caught === 'bomb') onSound(run.blockedAt === run.feedbackAt ? 'clean' : 'blast')
        else if (!run.perfect && !(run.stage && run.phase === 'done')) {
          if (caught === 'octopus') onSound('steal')
          else if (caught === 'splash') onSound('strain')
          else if (caught === 'can' || caught === 'tire' || caught === 'miss' || caught === 'boot' || caught === 'escaped') onSound('miss')
          else onSound('catch')
        }
        const next = run.voyage ? progressRef.current : festivalProgress(run, progressRef.current)
        if (next.album !== progressRef.current.album || next.motor !== progressRef.current.motor) {
          progressRef.current = next
          setProgress(next)
          fishingStore.update({ festival: next })
          window.dispatchEvent(new Event(festivalProgressEvent))
        }
      }
      const cue = run.phase === 'fight' ? fishingFightCue(run) : null
      if (time < previous.time && time > 0 && time <= (run.stage ? 10 : 5) && run.phase !== 'done') {
        onSound(run.stage && time <= 5 ? 'urgent' : 'tick')
      }
      if (run.stage && run.motion - run.blockedAt < 1800 && !previous.blocked && run.feedbackAt !== run.blockedAt) onSound('clean')
      const frenzy = frenzySeconds(run)
      if (run.voyage?.coast.species === 'Catfish' && !stage.boss && run.started &&
        Math.floor(run.motion / 3000) !== thunder) {
        thunder = Math.floor(run.motion / 3000)
        onSound('kick')
      }
      const beat = run.caught?.kind === 'shark' && cue && cue !== 'bite'
        ? Math.floor((run.motion - run.fightAt - biteMs) / 400) : frenzy && !cue ? Math.floor(run.elapsed / 250) : -1
      if (beat >= 0 && beat !== lastBeat) onSound(beat % 2 ? 'hat' : 'kick')
      lastBeat = beat
      if (previous.phase === 'cast' && run.phase === 'reel' && run.caught) vibrate(12)
      if (previous.cue !== cue) {
        if (run.caught?.kind === 'balloon' && cue === 'release') onSound('pop')
        if (cue === 'bite' && !run.beats) {
          onSound('bite')
          vibrate([14, 35, 18])
        }
        if (cue === 'release') {
          onSound('thrash')
          vibrate(35)
        }
        if (cue === 'pull') onSound('reel')
      }
      if (run.cleanBeats > previous.cleanBeats) onSound('clean')
      if (previous.phase !== run.phase && run.phase === 'land') onSound('lift')
      if (hitWater(run) && !previous.impact) onSound('splash')
      if (run.inkLeft > 0 && !previous.ink) {
        onSound('ink')
        vibrate(50)
      }
      if (previous.rehook !== rehookSeconds(run) || (cue && run.voyage && (previous.tension !== pullMeter(run) || previous.heat !== Math.round(run.voyage.heat))) ||
        previous.remaining !== toolRemaining(run) || previous.deadline !== rescuePercent(run) || previous.shield !== run.shield || previous.ink !== (run.inkLeft > 0) || previous.blocked !== (run.motion - run.blockedAt < 1800) ||
        previous.event !== run.event || previous.eventTime !== eventSeconds(run) || previous.frenzy !== frenzy || previous.impact !== hitWater(run) || previous.stealing !== stealingRod(run) ||
        (cue && (previous.pull !== fishingLandingPercent(run) || previous.beat !== run.beats + 1)) || previous.cleanBeats !== run.cleanBeats || previous.giant !== giantAvailable(run) || previous.cue !== cue || previous.slips !== run.slips || previous.anchor !== run.anchor || previous.phase !== run.phase || previous.score !== run.score || previous.time !== time || previous.feedback !== feedback) {
        previous = hud(run)
        setView(previous)
      }
      if (run.phase === 'done') {
        const today = localDay(new Date())
        const previousBook = readJournal(fishingStore.read().journal)
        const journal = finishTrip(previousBook, run, today)
        if (run.stage) {
          const pond = [...(fishingStore.read().pond ?? emptyBadges)]
          pond[run.stage - 1] = Math.max(pond[run.stage - 1], pondStars(run))
          setBadges(pond)
          fishingStore.update({ journal, pond })
          onSound(pondStars(run) ? 'clear' : 'timeout')
          if (pondStars(run)) vibrate([18, 45, 30])
        } else fishingStore.update({ journal, best: Math.max(readBest(), run.score) })
        setDay(today)
        setBook(journal)
        const before = objectives(previousBook, today, run.spot)
        const after = objectives(journal, today, run.spot)
        const earned = after.filter((task, i) => task.done && !before[i].done).length
        setReward([
          run.rareCaught && 'Prism fish +150 pts',
          run.stage && progressRef.current.motor && !run.festival.motor && 'Motor reel unlocked in Free Fishing',
          run.bossLanded && !badges[run.stage - 1] && stage.name + ' trophy',
          earned && (after.every(task => task.done) ? waters[run.spot] + ' mastered!' : '+' + earned + ' route ★'),
          journal.medals > previousBook.medals && 'Daily medal earned!',
        ].filter(Boolean).join(' · '))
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
      light?.gl.deleteTexture(light.texture)
      light?.gl.deleteProgram(light.program)
      light?.gl.getExtension('WEBGL_lose_context')?.loseContext()
      disposed = true
      observer.disconnect()
      for (const image of images) image.removeEventListener('load', draw)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [run, reduced, onSound, preview])

  useEffect(() => {
    if (view.phase === 'done' && !collection) retryButton.current?.focus({ preventScroll: true })
    else if (!resting && !choosing && !collection) castButton.current?.focus({ preventScroll: true })
  }, [view.phase, resting, choosing, collection])

  function cast() {
    if (frozen.current || choosing || collection || document.hidden || (!recall(run) && !castFishing(run))) return
    setView(hud(run))
    onSound('cast')
    if (!useSwitch) vibrate(8)
  }

  function configure(spot: Spot, rod: Rod) {
    if (run.started) return
    const next = makeFishingRun(run.seed, run.festival, spot, rod)
    next.order = run.order
    fishingStore.update({ setup: { spot, rod } })
    setRun(next)
    setView(hud(next))
  }

  function selectStage(index: number, showMenu = false) {
    setChoosing(showMenu)
    frozen.current = false
    setResting(false)
    cleared.current = null
    if (index) setArea(Math.floor((index - 1) / regionSize))
    release()
    setCollection(false)
    setBest(readBest())
    const next = index ? pondRun(Math.floor(Math.random() * 2 ** 32), progressRef.current, index) : newRun(progressRef.current)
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

  const route = stage ? [] : objectives(book, day, run.spot)
  const daily = objectives(book, day)
  const goal = route.find(task => !task.done)?.text ?? 'Mastered ★★★'
  const stars = stage ? pondStars(run) : fishingStars(view.score)
  const target = starGoals[Math.min(stars, 2)]
  const done = view.phase === 'done'
  const paused = stage ? false : view.cue || view.phase === 'land' || view.phase === 'splash' || view.phase === 'celebrate' || view.phase === 'rescue'
  const orderGoal = orderTarget(run.order)
  const orderCount = Math.min(orderGoal, orderProgress(run))
  const nextHint = !nextStage ? 'All ' + pondStages.length * 3 + ' stars earned!'
    : mastery ? (run.stage === pondStages.length ? 'Adventure complete! ' : '') + 'Star hunt · ' + nextIndex + ' · ' + nextStage.name
    : 'Next · ' + (stage?.boss ? regions[run.stage / regionSize].name + ' · ' : '') + nextStage.name
  const starRow = <span className="catch-stars" aria-label={stars + ' of 3 stars'}>
    {starGoals.map((goal, i) => <span key={goal} data-earned={i < stars}>★</span>)}
  </span>
  const missed = run.missSide ? 'Missed ' + (run.missSide > 0 ? 'right' : 'left') : 'Missed'
  const needsLine = view.cleanBeats >= pulls && run.pulled < fishingPullGoal(run)
  const lesson = view.cue === 'bite' ? (view.beat === 1 ? 'Hold on green. Let go on red.' : 'Clean pull! One more to go.')
    : view.cue === 'release' ? 'Let go now!' : 'Hold to fill the bar'
  const rescue = view.phase === 'rescue'
  const tugHint = stage ? 'Tap fast · ' + (required - view.tugs) + ' left' : view.tugs === 0 ? 'Tap 3 times' : view.tugs === 1 ? 'Tap twice more' : 'Tap once more'
  const action = rescue ? (view.stealing ? 'Get ready!' : view.tugs === required ? 'Rod recovered!' : tugHint)
    : view.cue === 'bite' ? stage ? 'Hold on green' : (view.beat === 1 ? 'Big fish!' : 'Nice pull!')
    : view.cue === 'release' ? 'Release now!'
    : 'Hold'
  const message = view.rehook ? (run.stage === 48 ? 'Rehook the shadowed twin' : run.stage === 56 ? 'Cast at splashdown' : 'Rehook to keep progress') + ' · ' + view.rehook + 's'
    : view.stealing ? stage ? '5 taps in 2.5s or lose 3s. Dodge ink in 1.8s.' : 'Rod thief! Get ready to tap.'
    : view.feedback === 'splash' || view.phase === 'splash' ? (view.impact ? 'The fish caught YOU! Release on red.' : 'Losing balance…')
    : stage && rescue ? (view.tugs === required ? 'Rod recovered!'
      : view.deadline <= 100 * (rescueMs - dodgeMs) / rescueMs ? 'Ink incoming! Finish to save 3s' : 'Tap fast to dodge the ink')
    : rescue ? (view.tugs === required ? 'Rod recovered!' : run.feedback === 'crab' ? 'Tap to shake off the crab' : 'Rod thief! ' + tugHint + ' to recover')
    : view.guide ? lesson : view.cue === 'bite' ? stage ? stage.name + ' on the line!' : `${catchTypes[run.caught!.kind].label} on the line!`
    : view.phase === 'land' ? 'Pull complete · bringing it up!'
    : view.cue === 'release' ? 'Line under strain · let go!'
    : view.cue === 'pull' ? (needsLine ? 'Hold longer · more line needed' : 'Hold through the calm')
    : view.blocked ? 'Shield blocked the hit!'
    : view.ink ? run.tugs < 5 && stage ? 'Too slow! −3s · Swipe to clear ink' : 'Inked! Swipe to clear'
    : view.feedback === 'decoy' ? 'Striped fish · aim for seahorses'
    : view.feedback === 'sting' ? 'Jellyfish sting · −1.5s'
    : view.feedback === 'tool' && run.stage === 30 ? 'Current stopped · catch seahorses!'
    : view.feedback === 'tool' ? tools[stage.tool!][1] + '!'
    : view.feedback === 'minnow' && stage?.coast?.species === 'Jellyfish' ? 'Photo captured!'
    : view.feedback === 'minnow' && stage?.coast ? (run.perfect ? 'Perfect +1s · ' : '') + stage.coast.species
    : view.feedback === 'miss' && run.voyage?.saved && run.combo ? 'Lucky Knot saved your streak!'
    : view.feedback === 'bomb' ? stage ? 'BOOM! −4s' : 'BOOM! −3s'
    : view.feedback === 'shield' ? stage ? 'Shield ready · blocks one bomb or thief' : 'Shield ready · blocks one bomb or ink'
    : view.feedback === 'magnet' ? 'Magnet · wider hook on your next cast'
    : view.feedback && run.perfect && view.phase === 'aim' ? 'Perfect catch! +1s'
    : stage && view.feedback === 'miss' && stage.metric === 'combo' ? 'Chain reset · ' + missed
    : stage && view.frenzy && view.phase === 'aim' ? 'Fast reel · ' + view.frenzy + 's'
    : view.feedback === 'can' ? 'Rusty can · −1s'
    : view.feedback === 'tire' ? 'Old tire · slow pull'
    : view.phase === 'reel' && !run.caught ? stage ? 'Returning…' : missed
    : view.feedback === 'escaped' && run.voyage && !view.cleanBeats ? 'Lost progress · hook again'
    : view.feedback === 'escaped' ? (view.cleanBeats < pulls ? 'Fish escaped · need ' + pulls + ' clean pulls' : 'Fish escaped · reel in more line')
    : view.feedback === 'chest' ? stage ? 'Treasure · +5s' : 'Treasure found · +200 pts'
    : view.feedback === 'clock' ? stage ? 'Clock · +5 seconds' : 'Time fish · +5 seconds'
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
    if (run.inkLeft && run.phase !== 'fight' && run.phase !== 'rescue') {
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
    if (stage && run.inkLeft) {
      const rect = event.currentTarget.getBoundingClientRect()
      const path = cleared.current ??= new Path2D()
      path.moveTo(drag.x - rect.left, drag.y - rect.top)
      path.lineTo(event.clientX - rect.left, event.clientY - rect.top)
    }
    drag.moved = true
    drag.x = event.clientX
    drag.y = event.clientY
    if (!stage) wipeInk(run, distance)
  }

  function pointerRelease(event: React.PointerEvent<HTMLElement>) {
    if (wipe.current.id === event.pointerId) {
      wipe.current.id = -1
      if (event.type === 'pointerup' && !wipe.current.moved && (run.phase === 'aim' || run.phase === 'cast')) cast()
    }
    if (holding.current === event.pointerId) release()
  }

  const beforeCast = !view.started && !collection
  const castLabel = rescue || view.cue ? action : view.phase === 'cast' && stage ? 'Tap to recall'
    : view.phase !== 'aim' ? 'Fishing line in use' : view.started ? 'Tap to cast' : 'Tap to start & cast'
  const showVoxel = voxel && artStatus === 'ready'
  const waterInput = {
    onPointerDown: pointerDown, onPointerMove: pointerMove, onPointerUp: pointerRelease,
    onPointerCancel: pointerRelease, onLostPointerCapture: pointerRelease,
  }
  const disabled = done || collection || resting || choosing
  return <section className="fishing" data-resting={resting} data-voxel={showVoxel} data-reduced={reduced} role="dialog" aria-modal="true" aria-labelledby="fishing-title">
    <header className="fishing-header">
      <h1 id="fishing-title">{choosing ? 'Adventure' : stage && !done && !collection ? regionName : 'Sunset Catch'}</h1>
      {beforeCast && <button className="view-button" aria-expanded={choosing}
        onClick={() => setChoosing(!choosing)}>{choosing ? 'Close' : 'Stages'}</button>}
      {stage && view.started && !done && <button type="button" className="view-button" onClick={togglePause}>{resting ? 'Resume' : 'Pause'}</button>}
      <button type="button" className="view-button" onClick={close} aria-label="Back to Dock"><span className="dock-prefix">Back to&nbsp;</span>Dock</button>
      <button type="button" className="view-button fishing-audio" aria-label="Sound" aria-pressed={!muted}
        title={muted ? 'Unmute sound' : 'Mute sound'} onClick={() => {
          onToggleAudio()
          if (muted) onSound('unlock')
        }}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor" />
          {muted ? <path d="m16 10 5 5m0-5-5 5" /> : <path d="M16 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12" />}
        </svg>
      </button>
    </header>
    <div className="fishing-scene">
      <button ref={castButton} type="button" className="fishing-water" aria-label={castLabel}
        disabled={disabled}
        aria-disabled={view.phase !== 'aim' && !(stage && view.phase === 'cast') && view.phase !== 'fight' && (!rescue || view.stealing || view.tugs === required)}
        {...waterInput}
        onClick={event => {
          // Safari can require a trusted click after touch pointerdown.
          onSound('unlock')
          if (event.detail !== 0) return
          press('keyboard')
          release()
        }}>
        <canvas ref={canvas} aria-hidden="true" />
      </button>
      {/* Let a real tap activate the iOS switch. The button remains the keyboard and VoiceOver control. */}
      {useSwitch && !reduced && !disabled && <>
        <input id={switchId} type="checkbox" tabIndex={-1} aria-hidden="true" className="fishing-haptic" {...{ switch: '' }} />
        <label ref={tapSwitch} htmlFor={switchId} aria-hidden="true" className="fishing-water"
          {...waterInput} onClick={event => { if (event.isTrusted) onSound('unlock') }} />
      </>}
      {choosing && <div className="fishing-result">
        <nav className="pond-menu" aria-label="Fishing stages">
          <div className="pond-regions">
            <button aria-label="Previous area" disabled={!area} onClick={() => setArea(area - 1)}>‹</button>
            <div><small>AREA {area + 1} / {regions.length}</small>
              <select aria-label="Jump to area" value={area} onChange={event => setArea(Number(event.target.value))}>
                {regions.map(({ name }, i) => <option key={name} value={i}>{name}</option>)}
              </select>
            </div>
            <button aria-label="Next area" disabled={area === regions.length - 1} onClick={() => setArea(area + 1)}>›</button>
          </div>
          {pondStages.slice(area * regionSize, (area + 1) * regionSize).map((place, slot) => {
            const i = area * regionSize + slot
            const locked = i > 0 && !badges[i - 1]
            return <button key={place.name} disabled={locked}
              aria-pressed={i + 1 === run.stage} onClick={() => selectStage(i + 1)}>
              {place.boss ? 'Boss' : String(i + 1).padStart(2, '0')} · {place.name}
              <small>{badges[i] ? '★'.repeat(badges[i]) : locked ? 'Locked' : 'Play'}</small>
            </button>
          })}
          <small>{area && !badges[area * regionSize - 1] ? 'Land ' + pondStages[area * regionSize - 1].name + ' to unlock' :
            badges.reduce((sum, n) => sum + n, 0) + ' / ' + pondStages.length * 3 + ' ★ · Adventure'}</small>
          <button onClick={() => { setChoosing(false); setCollection(true) }}>
            Collection <small>Daily {daily.filter(task => task.done).length}/3</small>
          </button>
          <button aria-pressed={!stage} onClick={() => selectStage(0)}>Free Fishing</button>
        </nav>
      </div>}
      {!done && !collection && !choosing && <>
        <div className="catch-hud" data-frenzy={view.frenzy > 0}>
          {stage ? <div className="catch-score pond-score" data-intro={beforeCast}>
            {beforeCast && <small>Stage {run.stage} · {stage.name}</small>}
            <b>{stage.goal} · {pondCount(run)}/{stage.target}{view.shield && ' 🛡'}{run.magnet && ' 🧲'}</b>
            <progress aria-label={stage.goal} value={pondCount(run)} max={stage.target} />
          </div> : <div className="catch-score">
            <div>{starRow} {view.shield && <span aria-label="Shield ready">🛡️</span>} <b>{view.score}</b> {stars < 3 ? '/ ' + target : 'pts'}</div>
            <progress aria-label="Score toward star goal" value={Math.min(view.score, target)} max={target} />
          </div>}
          <strong className="catch-clock" role="timer" data-urgent={view.time <= 15}
            data-low={!paused && view.time <= 10} data-final={!paused && view.time <= 5} key={view.time}>
            {paused && <small aria-label="Paused">Ⅱ </small>}{Math.floor(view.time / 60)}:{String(view.time % 60).padStart(2, '0')}
          </strong>
          {view.cue ? <span className="catch-mission">{run.voyage ? (run.voyage.shortPull ? 'Short pull' : bossPhase(run)) + (run.stage === 44 ? ' ' + view.heat + '%' : '') + ' · ' : ''}{view.cleanBeats}/{pulls} clean pulls · {view.pull}% landed{view.slips > 0 && ' · Last life'}</span>
          : stage ? <span className="catch-mission" role="status">
            {beforeCast ? stage.tip : message || (view.phase === 'cast' ? 'Tap to recall' : stage.tool ? stage.tip : run.stage + '/' + pondStages.length + ' · ' + stage.name)}
          </span>
          : message ? <span className="catch-mission" role="status">{message}</span>
          : <span className="catch-mission" data-kind={run.order} data-complete={orderCount === orderGoal}>
            {orderCount === orderGoal ? '✓ Mission complete' : <>
              {run.order !== 'combo' && <i className="catch-icon" />}
              {missions[run.order]} {orderCount}/{orderGoal}
            </>} · +{orderBonus} pts
          </span>}
        </div>
        {stage?.tool && (view.remaining > 0 || (run.stage === 30 && view.started && !done)) && <strong className="catch-event">
          {run.stage === 30 ? (run.voyage!.pins === 1 ? '1 pin left' : run.voyage!.pins + ' pins left') : tools[stage.tool][0]}
          {view.remaining > 0 && <> · {view.remaining}{tools[stage.tool][2] > 10 ? 's' : stage.tool === 'knot' ? ' save' : view.remaining === 1 ? ' cast' : ' casts'}</>}
        </strong>}
        {beforeCast && stage && <span key={run.stage} className="water-hint">Stage {run.stage} · Tap water to cast</span>}
        {!stage && view.event && view.eventTime > 0 && !paused && <strong className="catch-event" role="status">
          {eventLabels[view.event]} · {view.eventTime}s
        </strong>}
        {!stage && !view.started && <div className="catch-intro">
          <strong>Tap water to cast · {fishingGoal} pts in {fishingTime / 1000}s</strong>
          <ul className="fishing-values" aria-label="Catch values">
            {kinds.map(kind => <li key={kind} data-kind={kind} aria-label={catchTypes[kind].label + ' ' + catchTypes[kind].points}>
              <b>{catchTypes[kind].points}</b>
            </li>)}
          </ul>
          <small>{waters[run.spot]} · {goal}</small>
          <button className="view-button" type="button" onClick={() => setCollection(true)}>Collection · Daily {daily.filter(task => task.done).length}/3</button>
        </div>}
        {!stage && view.started && !view.cue && !rescue && <div className="catch-chain" data-active={view.frenzy > 0}>
          {view.frenzy ? '⚡ Fishing Frenzy · Fast reel · ' + view.frenzy + 's'
            : view.combo >= 5 ? view.combo + ' in a row' : view.combo > 0 ? view.combo + '/5 to Frenzy' : ''}
          {view.combo > 1 && ' · ×' + fishingMultiplier(view.combo) + ' points'}
        </div>}
        {view.feedback && run.awarded > 0 && run.lastCatch && (view.feedback === run.lastCatch || view.feedback === 'pearl') &&
          <b className="catch-gain" key={view.score} aria-hidden="true">+{run.awarded}</b>}
      </>}
      {(view.cue || rescue) && <div className="fishing-coach" data-coast={!!run.voyage} data-cue={rescue ? 'rescue' : view.cue} aria-hidden="true">
        <span key={action}>{view.cue === 'bite' ? stage ? '🎣' : (showVoxel ? <img width="40" height="32" src={crabUrl} alt="" /> : '🦀')
          : run.feedback === 'crab' ? '🦀' : view.stealing ? '🐙' : rescue && view.tugs === required ? '✓' : view.cue === 'release' ? '✋' : '👇'}</span>
        <div>
          <small>{rescue ? (run.feedback === 'crab' ? 'CRAB · ' : 'ROD THIEF · ') + view.tugs + '/' + required : view.cue === 'bite' ? stage ? stage.name.toUpperCase() : 'HOLD ON GREEN'
            : view.cue === 'release' ? 'LIFT YOUR FINGER'
            : run.voyage ? view.tension === 100 ? 'KEEP HOLDING' : 'FILL THE BAR'
            : stage ? view.beat > pulls || needsLine ? 'FINAL CHANCE' : 'PULL ' + (view.cleanBeats + 1) + '/' + pulls
            : 'PULL ' + view.beat + (view.guide ? '/2' : '/' + (pulls + 1))}</small>
          <strong>{action}</strong>
          {stage && rescue && !view.stealing && view.tugs < required && <div className="pond-deadline" style={{ transform: `scaleX(${view.deadline / 100})` }} />}
          {rescue ? <div className="fishing-tugs">{[1, 2, 3, 4, 5].slice(0, required).map(n => <i key={n} data-done={view.tugs >= n} />)}</div>
            : <div className="fishing-meter"><div style={{ width: (view.guide || run.voyage ? view.tension : view.pull) + '%' }} /></div>}
        </div>
      </div>}

      {resting && <div className="fishing-result">
        <h2>Paused</h2>
        <strong>{stage.name} · {view.time}s left</strong>
        <p>{stage.tip}</p>
        <small>★★ {starTime(run, 2)}s left · ★★★ {starTime(run, 3)}s left{run.voyage ? ' with no mistakes' : stage.boss && ' with no slips'}</small>
      </div>}
      {view.impact && <strong className="fishing-splash" aria-hidden="true">The fish caught YOU!</strong>}
      {(done || collection) && <div key={collection ? "book" : "result"} className="fishing-result">
        {collection ? <>
          <h2>Collection</h2>
          <p>Adventure · {badges.reduce((sum, n) => sum + n, 0)}/{pondStages.length * 3} ★</p>
          <small>Free Fishing best · {stage ? best : Math.max(view.score, best)} pts{done && ' · Round combo ' + run.bestCombo}</small>
          <section className="catch-journal">
            <h3>Adventure trophies · {regions.filter((_, i) => badges[(i + 1) * regionSize - 1]).length}/{regions.length}</h3>
            <div>{pondStages.map((level, i) => level.boss &&
              <span key={level.name} data-earned={!!badges[i]}>{badges[i] ? '★ ' : ''}{level.name}</span>)}</div>
            <h3>Coastal species · {coasts.filter((_, i) => badges[(regions.length - coasts.length + i) * regionSize]).length}/{coasts.length}</h3>
            <div>{coasts.map((coast, i) => <span key={coast.name} data-earned={!!badges[(regions.length - coasts.length + i) * regionSize]}>
              {badges[(regions.length - coasts.length + i) * regionSize] ? coast.species : '???'}</span>)}</div>
            <small>Prism fish ×{book.prisms} · Look for pink and blue sparks beyond Lotus Pond.</small>
            <h3>Daily catch · {book.medals} {book.medals === 1 ? 'medal' : 'medals'}</h3>
            <small>Finish all three today for a medal. Trips add up.</small>
            <div>{daily.map(task => <span key={task.metric} data-earned={task.done}>{task.done && '✓ '}{task.text}</span>)}</div>
            <h3>Fishing tour · {spots.flatMap(place => objectives(book, day, place)).filter(task => task.done).length}/12 ★</h3>
            <small>Beat each target in a single trip. Keep every star.</small>
            {spots.map(place => <div key={place}>
              <b>{waters[place]}</b>
              {objectives(book, day, place).map(task => <span key={task.metric} data-earned={task.done}>{task.done && '★ '}{task.text}</span>)}
            </div>)}
          </section>
          <h3>Field guide · {haulKinds.filter(kind => records[kind] || book.counts[kind]).length}/{haulKinds.length}</h3>
          <p>See your fish in the aquarium by the dock photo board.</p>
          <ul className="catch-records">
            {haulKinds.map(kind => <li key={kind} data-kind={kind}>
              <i className="catch-icon" data-hidden={!records[kind] && !book.counts[kind]} />
              <span>{records[kind] || book.counts[kind] ? catchTypes[kind].label : '???'}<small>{book.counts[kind] ? '×' + book.counts[kind] + ' · ' : ''}{isGiant(kind) ? 'Legendary' : kind === 'gold' ? 'Rare' : 'Common'}</small></span>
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
        </> : stage ? <div className="pond-result">
          <small>{regionName.toUpperCase()} · STAGE {run.stage} / {pondStages.length}</small>
          <h2>{stars ? run.bossLanded ? stage.name + ' landed!' : 'Stage clear!' : run.stage === 30 && view.time > 0 ? 'Out of pins!' : 'Time’s up!'}</h2>
          {starRow}
          <strong>{stage.goal} · {pondCount(run)}/{stage.target}</strong>
          <p>{stars ? nextHint : stage.tip}</p>
          {reward && <strong className="catch-reward">{reward}</strong>}
          <small>{stage.boss ? view.cleanBeats + '/' + pulls + ' clean pulls' : run.perfects + ' perfect · ' + run.score + ' pts'}
            {' · ' + Math.floor((run.limit - run.elapsed) / 1000)}s left{run.lostGrip && ' · Slipped'}</small>
          <small>★★ {starTime(run, 2)}s left · ★★★ {starTime(run, 3)}s left{run.voyage ? ' with no mistakes' : stage.boss && ' with no slips'}</small>
          <small>Daily · {daily.find(task => !task.done)?.text ?? 'Complete ✓'}</small>
        </div> : <>
          <h2>{['Time’s up!', 'Goal reached!', 'Great catch!', 'Perfect!'][stars]}</h2>
          {reward && <strong className="catch-reward">{reward}</strong>}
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
          <p>{waters[run.spot]} · {goal}</p>
          <p>Daily · {daily.find(task => !task.done)?.text ?? 'Complete ✓'}</p>
          {unlocked.length > 0 && <p>{unlocked.join(' + ')} unlocked!</p>}
        </>}
      </div>}
    </div>
    {(done || resting || collection || (!stage && beforeCast && !choosing)) && <div className="fishing-controls">
      {!stage && beforeCast && <div className="catch-setup">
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
      {resting ? <>
        <button className="primary" onClick={togglePause}>Continue</button>
        <button className="view-button" onClick={() => selectStage(run.stage, true)}>End run &amp; choose stage</button>
      </> : done && stage ? <>
        <button ref={retryButton} className="primary" onClick={() => selectStage(stars && nextStage ? nextIndex : run.stage)}>
          {stars && nextStage ? mastery ? 'Hunt Stars' : 'Next Stage' : stars ? 'Replay Stage' : 'Try Again'}
        </button>
        <button className="view-button" onClick={() => selectStage(run.stage, true)}>Stage Select</button>
      </> : view.phase === 'done' ?
      <button key="retry" ref={retryButton} className="primary" type="button" onClick={retry}>Play Again</button>
      : null}
      {((!stage && done) || collection) && <button className="view-button" type="button" onClick={() => setCollection(!collection)}>
        {collection ? (done ? 'Show results' : 'Back to fishing') : 'Collection'}
      </button>}
      {!stage && preview && !collection && !done && <div className="catch-style" role="group" aria-label="Art style">
        {artStatus === 'ready' ? ['Classic', 'Voxel'].map(style => (
          <button key={style} type="button"
            aria-pressed={voxel === (style === 'Voxel')} onClick={() => {
              selected.current = style === 'Voxel'
              setVoxel(selected.current)
              castButton.current?.focus({ preventScroll: true })
            }}>{style}</button>
        )) : artStatus === 'failed' ? 'Classic only' : 'Loading…'}
      </div>}
    </div>}
  </section>
}
