import { activeCoasts, areas, coastRarity, nextAdventure, route, stageNumber, visibleStars } from './adventure'
import { fishingCopy, localeStorageKey, readLocale, type FishingCopy, type Locale, type LossReasonKey } from './fishingI18n'
import { nextRod, gear, rodProgress, rodRequirements, rods } from './fishingRods'
import { GearIcon, RodSheet } from './RodSheet'
import { powers, secondsLeft, usePower } from './fishingPowers.hot'
import type { FishingLifecycle } from './fishingPlatform'
import { FishingHome, FishingMap, type JournalPage } from './FishingMenu'
import { actorCell, voyageColumn } from './lagoon.hot'
import { bakeCoast } from './voyageArt'
import { tools } from './voyage'
import type { Lagoon } from './lagoon'
import { createPondLight, reflectShore } from './pondLight'
import { precisionStars, starTime, pondCount, pondStages, pondStars, recall, tugGoal, pullCount } from './pond.hot'
import { fishLanded, finishTrip, localDay, objectives, readJournal, spots, waters, speciesList } from './fishingJournal'
import { loadFestival, loadRecords, fishingStore } from './fishingSave'
import type { FishingSound } from './audio'
import crabUrl from './assets/fishing/voxel/crab.svg'
import shoreUrl from './assets/fishing/v4b/shore.png'
import seaUrl from './assets/fishing/v4b/sea.png'
import fishUrl from './assets/fishing/v4b/fish.png'
import spritesUrl from './assets/fishing/sunset-catch.png'
import { useEffect, useEffectEvent, useId, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { nextWeatherSeed, pondRun, prismConditionMet, prismWeatherBySpot, recordsEvent, spotWeather, weatherNames, fishingShoreScale, fishingSpriteScale, festivalProgress, festivalProgressEvent, festivalReturnEvent, fishingPhotosEvent, makeFishingRun, takeFestivalReturn } from './fishing'
import { lineLoad, tapBoss, bossWarning, releasePercent, rescuePercent, rescueMs, dodgeMs, wipeInk, eventSeconds, type Rod, type Spot, orders, fishingStars, starGoals, fishingMultiplier, frenzySeconds, orderBonus, orderProgress, orderTarget, impactMs, stealingRod, biteMs, castFishing, tugRod, catchTypes, fishingFightCue, fishingMeterPercent, fishingPullGoal, giantBits, isGiant, fishingGoal, giantAvailable, fishingHeight, fishingTime, fishingWidth, stepFishing, waterline, type FishingRun } from './fishing.hot'
import { bossCelebrationText, fishAudio, grantsArcadeProgress, type AudioTimbre } from './fishPersonality'
import { projectY, drawFestivalPhoto, drawFishing, type FishingArt } from './fishingArt.hot'
import { makeFishingBackdrop, makeFishingLight } from './fishingArt'
import './fishing.css'

const emptyBadges = pondStages.map(() => 0)
const practiceStorageKey = 'badminton-arcade.fishing-practice'

function pickLossTip(run: FishingRun, copy: FishingCopy): string | null {
  if (pondStages[run.stage - 1]?.boss) {
    const bossCounts: [Exclude<LossReasonKey, 'fallback'>, number][] = [
      ['bossRehook', run.statBossRehook],
      ['bossLate', run.statBossLate],
      ['bossShort', run.statBossShort],
      ['hazards', run.statHazards],
    ]
    bossCounts.sort((a, b) => b[1] - a[1])
    if (bossCounts[0][1] > 0) return copy.result.lossTips[bossCounts[0][0]]
  }
  const counts: [Exclude<LossReasonKey, 'fallback'>, number][] = [
    ['wrongTarget', run.statWrongTarget],
    ['hazards', run.statHazards],
    ['early', run.statEarly],
    ['late', run.statLate],
    ['wide', Math.max(0, run.statMisses - run.statEarly - run.statLate)],
    ['recalled', run.statRecalls],
  ]
  counts.sort((a, b) => b[1] - a[1])
  return counts[0][1] > 0 ? copy.result.lossTips[counts[0][0]] : null
}
function newRun(festival: ReturnType<typeof loadFestival>, previous?: FishingRun, forceNewWeather = false) {
  let spot: Spot = 'sea'
  let rod: Rod = festival.motor ? 'motor' : 'bamboo'
  const saved = fishingStore.read().setup
  if (saved.spot) spot = saved.spot
  if (saved.rod === 'bamboo' || (saved.rod === 'precision' && festival.album)) rod = saved.rod
  const targetSpot = previous?.spot ?? spot
  const seed = forceNewWeather && previous
    ? nextWeatherSeed(targetSpot, previous.weather)
    : Math.floor(Math.random() * 2 ** 32)
  const next = makeFishingRun(seed, festival, targetSpot,
    previous && (previous.festival.motor || !festival.motor) ? previous.rod : rod)
  if (previous && next.order === previous.order) next.order = orders[(orders.indexOf(previous.order) + 1) % orders.length]
  return next
}
const curios = ['octopus', 'lid', 'pearl'] as const
const loadCurios = () => fishingStore.read().curios
const loadPhotos = () => fishingStore.read().photos
const kinds = ['minnow', 'puffer', 'gold'] as const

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

function CoastPortrait({ id }: { id: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const image = bakeCoast({ coast: pondStages[id - 1].coast! })
    if (image) ref.current?.getContext('2d')?.drawImage(image, 0, 0, 128, 96, 0, 0, 64, 48)
  }, [id])
  return <canvas ref={ref} width="64" height="48" aria-hidden="true" />
}

const haulKinds = speciesList

const readBest = () => fishingStore.read().best

// A missing WebGL frame must never interrupt the stage reward or save.
function trophyPortrait(pass: Lagoon | null, run: FishingRun) {
  if (!pass?.ready || pass.lost || (run.voyage ? pass.voyage !== run : !pass.loaded)) return ''
  const boss = run.fish.find(fish => isGiant(fish.kind))
  if (!boss) return ''
  const slot = run.voyage ? 16 + voyageColumn(boss) : actorCell(run, boss)
  if (slot < 0) return ''
  try {
    const photo = document.createElement('canvas')
    photo.width = photo.height = 128
    const ctx = photo.getContext('2d')
    if (!ctx) return ''
    ctx.drawImage(pass.canvas, slot % 4 * 128, Math.floor(slot / 4) * 128, 128, 128, 0, 0, 128, 128)
    return photo.toDataURL()
  } catch { return '' }
}

function hitWater(run: FishingRun) {
  return run.phase === 'splash' && run.motion - run.feedbackAt >= impactMs
}

function toolRemaining(run: FishingRun) {
  const v = run.voyage
  if (!v?.tool) return 0
  return v.charges || Math.max(0, Math.ceil((v.until - run.motion) / 1000))
}

function rehookSeconds(run: FishingRun) {
  const v = run.voyage
  if (!v?.rehookUntil) return 0
  return run.motion < v.landingAt! ? -1 : Math.ceil((v.rehookUntil - run.motion) / 1000)
}

function hud(run: FishingRun) {
  return {
    practice: run.practice, credited: run.lastCatchCredited, missReason: run.missReason,
    left: run.slots[0], right: run.slots[1], magnet: run.magnetCasts,
    ice: secondsLeft(run.iceUntil, run.motion), turbo: secondsLeft(run.turboUntil, run.motion),
    freeze: secondsLeft(run.pauseUntil, run.motion),
    remaining: toolRemaining(run), shield: run.shield, ink: run.inkLeft > 0, blocked: run.motion - run.blockedAt < 1800,
    deadline: rescuePercent(run), tugs: run.tugs, stealing: stealingRod(run), impact: hitWater(run),
    guide: run.phase === 'fight' && run.guided,
    warning: bossWarning(run), redLeft: releasePercent(run), grade: run.releaseGrade, strained: run.strained,
    rehook: rehookSeconds(run), heat: Math.round(run.voyage?.heat ?? 0),
    event: run.event, eventTime: eventSeconds(run), frenzy: frenzySeconds(run), started: run.started, combo: run.combo,
    score: run.score, time: Math.ceil((run.limit - run.elapsed) / 1000), phase: run.phase,
    cue: run.phase === 'fight' ? fishingFightCue(run) : null, slips: run.slips, anchor: run.anchor,
    beat: run.beats + 1, cleanBeats: run.cleanBeats, pull: fishingMeterPercent(run), giant: giantAvailable(run),
    feedback: run.motion - run.feedbackAt < (run.feedback === 'escaped' ? 2600 : 1800) ? run.feedback : null,
  }
}

export function Fishing({ lifecycle = document, onClose, onSound, muted, onToggleAudio, reduced, preview = false, locale, onToggleLocale }: {
  lifecycle?: FishingLifecycle
  muted: boolean
  onToggleAudio: () => void
  preview?: boolean
  onClose?: () => void
  onSound: (event: FishingSound, count?: number, weight?: number, pitch?: number, timbre?: AudioTimbre) => void
  reduced: boolean
  locale?: Locale
  onToggleLocale?: () => void
}) {
  const [domLocale, setDomLocale] = useState<Locale>(() => {
    let stored: string | null = null
    try { stored = localStorage.getItem(localeStorageKey) } catch { /* ignore */ }
    return readLocale(document.documentElement.lang || stored)
  })
  useEffect(() => {
    const sync = () => {
      let stored: string | null = null
      try { stored = localStorage.getItem(localeStorageKey) } catch { /* ignore */ }
      setDomLocale(readLocale(document.documentElement.lang || stored))
    }
    sync()
    const observer = new MutationObserver(sync)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] })
    return () => observer.disconnect()
  }, [])
  const activeLocale = locale ?? domLocale
  const copy = useMemo(() => fishingCopy(activeLocale), [activeLocale])
  const bossLabels = useMemo(() => [copy.boss.canvasHold, copy.boss.canvasRelease, copy.boss.canvasTap] as const, [copy])
  const bossLabelsRef = useRef(bossLabels)
  bossLabelsRef.current = bossLabels
  const soundTimes = useRef<Record<string, number>>({})
  const playSound = useEffectEvent((event: FishingSound, count?: number) => {
    if (event === 'unlock' || event === 'musicOn' || event === 'musicOff') {
      onSound(event, count)
      return
    }
    const now = performance.now()
    const prev = soundTimes.current[event] ?? -Infinity
    const cooldown = event === 'tug' ? 25 : 65
    if (now - prev < cooldown) return
    if (event === 'catch' && now - Math.max(soundTimes.current.clean ?? -Infinity, soundTimes.current.clear ?? -Infinity) < 55) return
    soundTimes.current[event] = now
    onSound(event, count)
  })
  const practiceDone = useRef((() => {
    try { return localStorage.getItem(practiceStorageKey) === '1' } catch { return false }
  })())
  const [discovered, setDiscovered] = useState<{ name: string; region: string; cue: string } | null>(null)
  const [suspended, setSuspended] = useState(lifecycle.hidden)
  useEffect(() => {
    const update = () => setSuspended(lifecycle.hidden)
    lifecycle.addEventListener('visibilitychange', update)
    update()
    return () => lifecycle.removeEventListener('visibilitychange', update)
  }, [lifecycle])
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
  const pending = useSyncExternalStore(fishingStore.subscribe, fishingStore.pending)
  const [editing, edit] = useState(false)
  const [atlas, setAtlas] = useState('')
  const settled = useRef<FishingRun | null>(null)
  const lagoon = useRef<Lagoon | null>(null)
  const [renderer, setRenderer] = useState<Lagoon | null>(null)
  useEffect(() => {
    let stopped = false
    void import('./lagoon').then(({ createLagoon }) => {
      if (!stopped) {
        lagoon.current = createLagoon()
        selectModels()
        setRenderer(lagoon.current)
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
  const dockReaction = useRef<FishingRun['dockReaction']>(null)
  function close() {
    if (!onClose) return
    const reaction = takeFestivalReturn(run) ?? dockReaction.current
    if (reaction) window.dispatchEvent(new CustomEvent(festivalReturnEvent, { detail: reaction }))
    onClose()
  }
  const [book, setBook] = useState(() => readJournal(fishingStore.read().journal))
  const [day, setDay] = useState(() => localDay(new Date()))
  const [reward, setReward] = useState('')
  const [trophy, setTrophy] = useState('')
  useEffect(() => {
    if (suspended) return
    const refresh = () => setDay(localDay(new Date()))
    refresh()
    const timer = window.setInterval(refresh, 30000)
    return () => window.clearInterval(timer)
  }, [suspended])
  const [records, setRecords] = useState(loadRecords)
  const recordsRef = useRef(records)
  const [photos, setPhotos] = useState(loadPhotos)
  const photosRef = useRef(photos)
  const [progress, setProgress] = useState(loadFestival)
  const progressRef = useRef(progress)
  const [badges, setBadges] = useState(() => fishingStore.read().pond ?? emptyBadges)
  const [skin, setSkin] = useState(() => fishingStore.read().rodSkin ?? 0)
  const equipped = useMemo(() => gear(rodProgress(badges, fishingStore.read().rodProgress), skin), [badges, skin])
  const [run, setRun] = useState(() => {
    const initial = pondRun(Math.floor(Math.random() * 2 ** 32), progress, nextAdventure(badges), equipped)
    if (initial.stage === 1 && !practiceDone.current) initial.practice = true
    return initial
  })
  const [screen, setScreen] = useState<'home' | 'map' | 'play'>('home')
  const [journalPage, setJournalPage] = useState<JournalPage | null>(null)
  const collection = journalPage !== null
  const choosing = screen === 'map'
  const home = screen === 'home'
  const inGame = !home && !choosing && !collection
  const needsGear = !!run.stage && (!home || editing)
  useEffect(() => {
    if (!needsGear || !renderer || renderer.atlas) return
    const abort = new AbortController()
    void import('./lagoon').then(({ gearAtlas }) => gearAtlas(renderer, abort.signal)).then(image => {
      if (image && !abort.signal.aborted) {
        renderer.atlas = image
        setAtlas(image.toDataURL())
      }
    }).catch(() => { /* Keep the original rod and text icons. */ })
    return () => abort.abort()
  }, [needsGear, renderer])
  const selectModels = useEffectEvent(() => lagoon.current?.select(run))
  useEffect(() => { selectModels() }, [run])
  const stage = pondStages[run.stage - 1]
  const regionName = stage?.coast?.name ?? waters[run.spot]
  const pulls = pullCount(run)
  const visible = useMemo(() => visibleStars(badges), [badges])
  const completed = visible.every(Boolean)
  const mastery = completed && visible.some(n => n < 3)
  // A migrated player may already own the next boss trophy.
  const nextIndex = useMemo(() => {
    const after = stageNumber(run.stage)
    return route.find((id, i) => i >= after && !badges[id - 1]) ?? nextAdventure(badges)
  }, [badges, run.stage])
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
    if (reduced || lifecycle.hidden) return
    if (navigator.vibrate) navigator.vibrate(pattern)
    else tapSwitch.current?.click()
  }

  function release() {
    wipe.current.id = -1
    holding.current = null
    if (run.held && run.phase === 'fight') run.releasedAt = run.motion
    run.held = false
  }

  function press(source: number | 'keyboard') {
    if (frozen.current || holding.current !== null || lifecycle.hidden) return
    holding.current = source
    if (run.stage > 1 && recall(run)) {
      setView(hud(run))
      return
    }
    if (run.phase === 'rescue') {
      if (tugRod(run)) {
        if (!useSwitch) vibrate(12)
        playSound(run.tugs === tugGoal(run) ? 'recover' : 'tug')
        setView(hud(run))
      }
      run.held = true
      return
    }
    if (run.phase === 'aim') cast()
    run.held = run.phase === 'cast' || run.phase === 'fight'
    if (run.phase === 'fight' && fishingFightCue(run) === 'pull') playSound('reel')
  }
  const [view, setView] = useState(() => hud(run))
  const [best, setBest] = useState(readBest)
  const menu = useRef<HTMLElement>(null)

  const playing = !muted && view.started && view.phase !== 'done' && !resting && inGame
  useEffect(() => {
    if (!playing) return
    function syncMusic() {
      onSound(lifecycle.hidden ? 'musicOff' : 'musicOn')
    }
    syncMusic()
    lifecycle.addEventListener('visibilitychange', syncMusic)
    return () => {
      lifecycle.removeEventListener('visibilitychange', syncMusic)
      onSound('musicOff')
    }
  }, [playing, onSound, lifecycle])

  const menuOpen = useEffectEvent(() => choosing || collection || editing)
  const handleKey = useEffectEvent((event: KeyboardEvent) => {
    if (editing || lifecycle.hidden || event.target instanceof HTMLSelectElement) return
    if (event.code === 'Escape') {
      event.preventDefault()
      if (event.repeat) return
      if (collection) setJournalPage(null)
      else if (choosing) setScreen('home')
      else if (home) close()
      else if (resting || (view.started && view.phase !== 'done')) togglePause()
      else goHome()
    } else if (event.code === 'Space' && !event.altKey && !event.ctrlKey && !event.metaKey) {
      if (event.target instanceof HTMLButtonElement && event.target !== castButton.current) return
      event.preventDefault()
      if (inGame && !event.repeat) press('keyboard')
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
    lifecycle.addEventListener('visibilitychange', clear)
    return () => {
      window.removeEventListener('keydown', keyDown)
      window.removeEventListener('keyup', clear)
      window.removeEventListener('blur', clear)
      lifecycle.removeEventListener('visibilitychange', clear)
    }
  }, [lifecycle])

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
      if (lifecycle.hidden) return
      const shore = activeArt().shore
      if (light && reflected !== shore && ('naturalWidth' in shore ? shore.naturalWidth : shore.width)) {
        reflectShore(light, shore, skyScale)
        reflected = shore
      }
      drawFishing(ctx, background, run, reduced, skyScale, heightScale,
        sprites.naturalWidth ? sprites : null, spriteUnit, activeArt(), shoreLift, pixelUnit, light, inkLayer, cleared.current, selected.current || run.voyage ? lagoon.current : null, coastAtlas, lagoon.current?.atlas, bossLabelsRef.current)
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
    let nextClick = 0
    let lastBeat = -1
    let thunder = -1
    let landed = fishLanded(run)
    let previousFeedback = run.feedbackAt
    function frame(at: number) {
      if (lifecycle.hidden) return
      if (frozen.current || menuOpen()) {
        last = undefined
        handle = requestAnimationFrame(frame)
        return
      }
      if (!run.inkLeft) cleared.current = null
      // Slow the entire boss rhythm together, preserving stage budgets and grading.
      const pace = stage?.boss && run.phase === 'fight' ? 0.65 : 1
      stepFishing(run, last === undefined ? 0 : (at - last) * pace)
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
          if (total >= 2) playSound('cheer', total)
          vibrate(run.perfect || isGiant(caught) ? [18, 40, 32] : 22)
        } else if (caught === 'bomb' && run.blockedAt !== run.feedbackAt) vibrate(70)
        const arcadeReward = grantsArcadeProgress(run)
        if (caught === 'practice') {
          practiceDone.current = true
          try { localStorage.setItem(practiceStorageKey, '1') } catch { /* ignore */ }
          onSound('clean')
          vibrate([12, 30, 18])
        } else {
          if (run.perfect && run.phase !== 'done') onSound('clean')
          const kind = run.lastCatch
          if (arcadeReward && kind && (caught === kind || caught === 'pearl') && run.lastSize > (recordsRef.current[kind] ?? 0)) {
            const next = { ...recordsRef.current, [kind]: run.lastSize }
            recordsRef.current = next
            setRecords(next)
            fishingStore.update({ records: next })
            window.dispatchEvent(new CustomEvent(recordsEvent, { detail: next }))
          }
          if (arcadeReward && isGiant(caught) && !photosRef.current[caught]) {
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
            else if (caught === 'splash') {
              const voice = fishAudio(run)
              onSound('strain', 0, voice.weight, voice.pitch, voice.timbre)
            } else if (caught === 'can' || caught === 'tire' || caught === 'miss' || caught === 'boot' || caught === 'escaped') onSound('miss')
            else if (isGiant(caught)) {
              const voice = fishAudio(run, run.stage ? run.fish[0] : { kind: caught })
              onSound('bossClear', 0, voice.weight, voice.pitch, voice.timbre)
            } else {
              const voice = fishAudio(run, run.lastCatch ? { kind: run.lastCatch } : null)
              onSound('catch', 0, voice.weight, voice.pitch, voice.timbre)
            }
          }
        }
        const next = arcadeReward ? festivalProgress(run, progressRef.current) : progressRef.current
        if (next.album !== progressRef.current.album || next.motor !== progressRef.current.motor) {
          progressRef.current = next
          setProgress(next)
          fishingStore.update({ festival: next })
          window.dispatchEvent(new Event(festivalProgressEvent))
        }
      }
      const cue = run.phase === 'fight' ? fishingFightCue(run) : null
      if (time < previous.time && time > 0 && time <= (run.stage ? 10 : 5) && run.phase !== 'done') {
        playSound(run.stage && time <= 5 ? 'urgent' : 'tick')
      }
      if (run.stage && run.motion - run.blockedAt < 1800 && !previous.blocked && run.feedbackAt !== run.blockedAt) playSound('clean')
      const frenzy = frenzySeconds(run)
      if (run.voyage?.coast.species === 'Catfish' && !stage.boss && run.started &&
        Math.floor(run.motion / 3000) !== thunder) {
        thunder = Math.floor(run.motion / 3000)
        playSound('kick')
      }
      const beat = run.caught?.kind === 'shark' && cue && cue !== 'bite'
        ? Math.floor((run.motion - run.fightAt - biteMs) / 400) : frenzy && !cue ? Math.floor(run.elapsed / 250) : -1
      if (beat >= 0 && beat !== lastBeat) playSound(beat % 2 ? 'hat' : 'kick')
      lastBeat = beat
      if (previous.phase === 'cast' && run.phase === 'reel' && run.caught) vibrate(12)
      if (!previous.warning && bossWarning(run)) {
        vibrate(12)
        onSound('strain')
      }
      if (cue === 'pull' && run.held && !bossWarning(run) && run.motion >= nextClick) {
        const load = lineLoad(run)
        onSound(load > .74 ? 'ratchet' : 'spool')
        nextClick = run.motion + 205 - 135 * load
      }
      if ((!previous.strained && run.strained) || (previous.grade !== 'short' && run.releaseGrade === 'short')) onSound('slip')
      else if (!previous.grade && run.releaseGrade === 'perfect') onSound('clean')
      if (previous.cue !== cue) {
        if (run.caught?.kind === 'balloon' && cue === 'release') onSound('pop')
        if (cue === 'bite' && !run.beats) {
          const voice = fishAudio(run)
          onSound('bite', 0, voice.weight, voice.pitch, voice.timbre)
          vibrate([14, 35, 18])
        }
        if (cue === 'release') {
          const voice = fishAudio(run)
          onSound('thrash', 0, voice.weight, voice.pitch, voice.timbre)
          vibrate(35)
        }
        if (cue === 'pull') nextClick = run.motion + 130
      }
      if (run.cleanBeats > previous.cleanBeats && previous.grade !== 'perfect') onSound('clean')
      if (previous.rehook < 0 && rehookSeconds(run) > 0) {
        const voice = fishAudio(run, run.fish[0])
        onSound('splash', 0, voice.weight, voice.pitch, voice.timbre)
      }
      if (previous.phase !== run.phase && run.phase === 'land') {
        const voice = fishAudio(run)
        onSound('lift', 0, voice.weight, voice.pitch, voice.timbre)
      }
      if (hitWater(run) && !previous.impact) {
        const voice = fishAudio(run)
        onSound('splash', 0, voice.weight, voice.pitch, voice.timbre)
      }
      if (run.inkLeft > 0 && !previous.ink) {
        playSound('ink')
        vibrate(50)
      }
      if (previous.practice !== run.practice || previous.credited !== run.lastCatchCredited || previous.missReason !== run.missReason ||
        previous.warning !== bossWarning(run) || previous.redLeft !== releasePercent(run) || previous.grade !== run.releaseGrade || previous.strained !== run.strained ||
        previous.left !== run.slots[0] || previous.right !== run.slots[1] || previous.magnet !== run.magnetCasts ||
        previous.ice !== secondsLeft(run.iceUntil, run.motion) || previous.turbo !== secondsLeft(run.turboUntil, run.motion) ||
        previous.freeze !== secondsLeft(run.pauseUntil, run.motion) || previous.rehook !== rehookSeconds(run) || (cue && run.voyage && previous.heat !== Math.round(run.voyage.heat)) ||
        previous.remaining !== toolRemaining(run) || previous.deadline !== rescuePercent(run) || previous.shield !== run.shield || previous.ink !== (run.inkLeft > 0) || previous.blocked !== (run.motion - run.blockedAt < 1800) ||
        previous.event !== run.event || previous.eventTime !== eventSeconds(run) || previous.frenzy !== frenzy || previous.impact !== hitWater(run) || previous.stealing !== stealingRod(run) ||
        (cue && (previous.pull !== fishingMeterPercent(run) || previous.beat !== run.beats + 1)) || previous.cleanBeats !== run.cleanBeats || previous.giant !== giantAvailable(run) || previous.cue !== cue || previous.slips !== run.slips || previous.anchor !== run.anchor || previous.phase !== run.phase || previous.score !== run.score || previous.time !== time || previous.feedback !== feedback) {
        previous = hud(run)
        setView(previous)
      }
      if (run.phase === 'done') {
        if (settled.current === run) return
        settled.current = run
        const today = localDay(new Date())
        const previousBook = readJournal(fishingStore.read().journal)
        const journal = finishTrip(previousBook, run, today)
        if (run.stage) {
          const saved = fishingStore.read()
          const pond = (saved.pond ?? emptyBadges).slice()
          pond[run.stage - 1] = Math.max(pond[run.stage - 1], pondStars(run))
          setBadges(pond)
          fishingStore.update({ journal, pond, rodProgress: rodProgress(pond, saved.rodProgress) })
          if (!run.bossLanded) onSound(pondStars(run) ? 'clear' : 'timeout')
          if (pondStars(run)) vibrate([18, 45, 30])
        } else fishingStore.update({ journal, best: Math.max(readBest(), run.score) })
        if (run.stage && pondStars(run) > 0 && !badges[run.stage - 1] && stage?.coast) {
          const g = copy.coastalGuide[stage.coast.species]
          if (g) setDiscovered({ name: stage.coast.species, region: g.region, cue: g.cue })
        } else {
          const freshSpecies = speciesList.find(kind => !(previousBook.counts[kind] ?? 0) && (journal.counts[kind] ?? 0) > 0)
          if (freshSpecies) {
            const g = copy.speciesGuide[freshSpecies]
            const name = copy.speciesNames[freshSpecies]
            if (g && name) setDiscovered({ name, region: g.region, cue: g.cue })
          }
        }
        setTrophy(run.bossLanded ? trophyPortrait(lagoon.current, run) : '')
        setDay(today)
        setBook(journal)
        const before = objectives(previousBook, today, run.spot)
        const after = objectives(journal, today, run.spot)
        const earned = after.filter((task, i) => task.done && !before[i].done).length
        setReward([
          stageNumber(run.stage) === route.length && run.bossLanded && !badges[run.stage - 1] && 'All ' + areas.length + ' areas cleared!',
          run.rareCaught && 'Prism fish +150 pts',
          run.stage && progressRef.current.motor && !run.festival.motor && 'Motor reel unlocked in Arcade',
          run.bossLanded && !badges[run.stage - 1] && stage.name + ' trophy',
          earned && (after.every(task => task.done) ? waters[run.spot] + ' mastered!' : '+' + earned + ' route ★'),
          journal.medals > previousBook.medals && 'Daily medal earned!',
        ].filter(Boolean).join(' · '))
      } else handle = requestAnimationFrame(frame)
    }
    function visibility() {
      cancelAnimationFrame(handle)
      last = undefined
      if (!lifecycle.hidden && run.phase !== 'done') handle = requestAnimationFrame(frame)
    }
    const observer = new ResizeObserver(resize)
    const images = [sprites, art.shore, art.sea, art.fish]
    for (const image of images) image.addEventListener('load', draw)
    observer.observe(surface)
    resize()
    visibility()
    lifecycle.addEventListener('visibilitychange', visibility)
    return () => {
      cancelAnimationFrame(handle)
      light?.gl.deleteTexture(light.texture)
      light?.gl.deleteProgram(light.program)
      light?.gl.getExtension('WEBGL_lose_context')?.loseContext()
      disposed = true
      observer.disconnect()
      for (const image of images) image.removeEventListener('load', draw)
      lifecycle.removeEventListener('visibilitychange', visibility)
    }
  }, [run, reduced, onSound, preview, lifecycle])

  useEffect(() => {
    if (!inGame || resting) menu.current?.querySelector<HTMLButtonElement>('.catch-home .primary, .pond-regions button:enabled, .journal-nav [aria-pressed=true], .fishing-controls .primary')?.focus({ preventScroll: true })
    else if (view.phase === 'done') retryButton.current?.focus({ preventScroll: true })
    else castButton.current?.focus({ preventScroll: true })
  }, [view.phase, resting, screen, collection])

  function cast() {
    if (frozen.current || !inGame || lifecycle.hidden || (!((run.stage > 1) && recall(run)) && !castFishing(run))) return
    setView(hud(run))
    playSound('cast')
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

  function equip(rodSkin: number) {
    fishingStore.update({ rodSkin })
    setSkin(rodSkin)
    playSound('clean')
    edit(false)
    if (!run.started && run.stage) {
      const next = pondRun(run.seed, progressRef.current, run.stage, gear(equipped.count, rodSkin))
      next.practice = run.practice
      setRun(next)
      setView(hud(next))
    }
  }

  function selectStage(index: number, showMenu = false) {
    settled.current = null
    setDiscovered(null)
    dockReaction.current = takeFestivalReturn(run) ?? dockReaction.current
    setScreen(showMenu ? 'map' : 'play')
    frozen.current = false
    setResting(false)
    cleared.current = null
    release()
    setJournalPage(null)
    setBest(readBest())
    const next = index ? pondRun(Math.floor(Math.random() * 2 ** 32), progressRef.current, index, equipped) : newRun(progressRef.current)
    if (index === 1 && !practiceDone.current) next.practice = true
    setRun(next)
    setView(hud(next))
  }

  function skipPractice() {
    practiceDone.current = true
    try { localStorage.setItem(practiceStorageKey, '1') } catch { /* ignore */ }
    run.practice = false
    run.started = false
    run.elapsed = 0
    run.feedback = null
    setView(hud(run))
  }

  function startPractice() {
    settled.current = null
    setDiscovered(null)
    frozen.current = false
    setResting(false)
    cleared.current = null
    release()
    const next = pondRun(Math.floor(Math.random() * 2 ** 32), progressRef.current, 1, equipped)
    next.practice = true
    setRun(next)
    setView(hud(next))
  }

  function goHome() {
    selectStage(nextAdventure(badges))
    setScreen('home')
  }

  function retry(forceNewWeather = false) {
    dockReaction.current = takeFestivalReturn(run) ?? dockReaction.current
    setDiscovered(null)
    release()
    setBest(Math.max(best, run.score))
    setJournalPage(null)
    const next = newRun(progressRef.current, run, forceNewWeather)
    setRun(next)
    setView(hud(next))
  }

  const tasks = stage ? [] : objectives(book, day, run.spot)
  const daily = objectives(book, day)
  const goal = tasks.find(task => !task.done)?.text ?? copy.arcade.mastered
  const prismReady = !stage && prismConditionMet(run)
  const prismSpot = !stage && !prismReady ? spots.find(place => spotWeather(run.seed, place) === prismWeatherBySpot[place]) : undefined
  const weatherHint = stage ? '' : prismReady
    ? `✦ ${weatherNames[run.weather]} · Prism fish active here!`
    : `${weatherNames[run.weather]} · Prism needs ${weatherNames[prismWeatherBySpot[run.spot]]}${prismSpot ? ` (active in ${waters[prismSpot]})` : ''}`
  const stars = stage ? pondStars(run) : fishingStars(view.score)
  const target = starGoals[Math.min(stars, 2)]
  const done = view.phase === 'done'
  const paused = stage ? false : view.cue || view.phase === 'land' || view.phase === 'splash' || view.phase === 'celebrate' || view.phase === 'rescue'
  const orderGoal = orderTarget(run.order)
  const orderCount = Math.min(orderGoal, orderProgress(run))
  const stageProgress = stage && (stage.boss ? copy.hud.cleanPulls(view.cleanBeats, pulls)
    : stage.goal + ' · ' + pondCount(run) + '/' + stage.target)
  const bossWin = stars > 0 && run.bossLanded
  const starRow = <span className="catch-stars" aria-label={stars + ' of 3 stars'}>
    {starGoals.map((goal, i) => <span key={goal} data-earned={i < stars}>★</span>)}
  </span>
  const missed = view.missReason === 'recalled' ? copy.feedback.recalled
    : view.missReason === 'early' ? copy.feedback.early
    : view.missReason === 'late' ? copy.feedback.late
    : view.missReason === 'wide' ? copy.feedback.wide
    : run.missSide ? (run.missSide > 0 ? copy.feedback.missedRight : copy.feedback.missedLeft)
    : copy.feedback.wide
  const precisionGoal = precisionStars(run.stage)
  const starHint = stage && <small>★★ {starTime(run, 2)}s left · ★★★ {starTime(run, 3)}s left{run.voyage ? ' with no mistakes' : stage.boss && ' with no slips'}
    {!!precisionGoal && <> or ★★ + {run.perfects}/{precisionGoal} Perfect</>}</small>
  const needsLine = view.cleanBeats >= pulls && run.pulled < fishingPullGoal(run)
  const lesson = view.cue === 'bite' ? (view.beat === 1 ? copy.boss.coachLessonFirst : copy.boss.coachLessonNext)
    : view.cue === 'release' ? copy.boss.coachLetGoNow : copy.boss.coachHoldToFill
  const rescue = view.phase === 'rescue'
  const tugHint = copy.rescue.tapCount(required - view.tugs)
  const bossRetry = view.beat - 1 > view.cleanBeats || view.slips || view.strained
  const result = stage && view.cue === 'release' ? view.strained ? copy.boss.coachReleaseEarlier : view.grade === 'short' ? copy.boss.coachHoldLonger
    : view.grade === 'perfect' ? copy.boss.coachPerfect : view.grade === 'good' ? copy.boss.coachGood : '' : ''
  const action = result || (view.warning ? (stage?.boss ? copy.boss.coachKeepHolding : copy.boss.coachGetReady) : rescue ? (view.stealing ? copy.rescue.getReady : view.tugs === required ? copy.rescue.recovered : tugHint)
    : view.cue === 'bite' ? stage ? (view.cleanBeats === 2 && run.voyage?.coast.rehook ? copy.boss.coachHoldOnGreenHooked : copy.boss.coachHoldOnGreen) : (view.beat === 1 ? copy.boss.coachBigFish : copy.boss.coachNicePull)
    : view.cue === 'release' ? copy.boss.coachRelease
    : stage ? copy.boss.coachHold : copy.boss.coachHoldLower)
  const v = run.voyage
  const rehookHint = view.rehook < 0 ? copy.boss.rehookDiving : copy.boss.rehookTap(view.rehook)
  const bossMistake = v?.mistake === 'rehook' ? copy.boss.mistakeRehook
    : v?.mistake === 'short' ? copy.boss.mistakeShort
    : v?.mistake === 'claw' ? copy.boss.mistakeClaw
    : v?.mistake === 'late' || run.slips ? copy.boss.mistakeLate : ''
  const missionHint = !v ? ''
    : run.stage === 66 && view.remaining > 0 && view.remaining <= 2 ? copy.hud.caughtNeedPearlPerfect
    : run.stage === 62 && view.remaining ? copy.hud.pinProgress(v.progress - (v.pinStart ?? 0))
    : run.stage === 71 && v.side ? (v.side === 1 ? copy.hud.nextBankRight : copy.hud.nextBankLeft)
    : run.stage === 74 ? (view.remaining ? (v.firstCatch ? copy.hud.moonNeedOneMore : copy.hud.moonNeedTwo) : copy.hud.moonNeedPearl)
    : run.stage === 75 ? copy.hud.crescentPrompt
    : run.stage === 78 ? (v.marked ? copy.hud.chestOpen : copy.hud.chestNeedKey)
    : run.stage === 79 ? v.progress % 2 ? copy.hud.orderTwo : copy.hud.orderOne
    : run.stage === 82 ? (view.remaining ? (v.gates[0] > run.motion ? copy.hud.gateLeft : copy.hud.gateRight) : copy.hud.gateNeedOrb)
    : run.stage === 86 ? (view.remaining ? copy.hud.peakPinned : copy.hud.peakWait)
    : run.stage === 87 ? copy.hud.sidesCount(v.side, v.progress - v.side)
    : run.stage === 98 ? copy.hud.waveCount(!!view.remaining, v.side, v.progress - v.side)
    : run.stage === 67 && v.progress ? copy.hud.firstStreakSaved(run.combo) : ''
  const wrongTargetMsg = stage && !view.credited && (view.feedback === 'minnow' || view.feedback === 'puffer' || view.feedback === 'gold')
    ? (stage.metric === 'perfect' ? copy.hud.caughtNeedPerfect
      : run.stage === 35 ? copy.hud.caughtNeedLit
      : run.stage === 78 || run.stage === 79 ? copy.hud.caughtNeedMarked
      : stage.tool ? (stage.tool === 'pearl' && run.stage !== 46 ? copy.hud.caughtNeedPearlPerfect : copy.hud.caughtNeedTool(tools[stage.tool][0]))
      : copy.hud.caughtWrongTarget(stage.goal))
    : ''
  const message = view.rehook ? rehookHint
    : view.stealing ? stage ? copy.rescue.stealingStage : copy.rescue.stealingArcade
    : stage?.boss && (view.phase === 'splash' || view.feedback === 'splash') ? copy.boss.bossEscapedRelease
    : view.feedback === 'splash' || view.phase === 'splash' ? (view.impact ? copy.boss.fishCaughtYouMsg : copy.boss.losingBalance)
    : stage && rescue ? (view.tugs === required ? copy.rescue.recovered
      : view.deadline <= 100 * (rescueMs - dodgeMs) / rescueMs ? copy.rescue.inkIncoming : copy.rescue.tapFast)
    : rescue ? (view.tugs === required ? copy.rescue.recovered : run.feedback === 'crab' ? copy.rescue.shakeCrab : copy.rescue.thiefRecover(tugHint))
    : view.guide ? lesson : view.cue === 'bite' ? stage ? copy.boss.coachOnLine(stage.name) : copy.boss.coachOnLine(copy.speciesNames[run.caught!.kind] ?? catchTypes[run.caught!.kind].label)
    : view.phase === 'land' ? copy.boss.coachPullComplete
    : result ? copy.boss.coachWaitGreenLower : view.warning ? copy.boss.coachHoldUntilRedLower
    : view.cue === 'release' ? copy.boss.coachLineStrain
    : view.cue === 'pull' ? (needsLine ? copy.boss.coachMoreLine : copy.boss.coachHoldCalm)
    : view.feedback === 'practice' ? copy.practice.done
    : view.feedback === 'power' ? !run.pickup || run.pickup === 'extraTime' ? copy.feedback.extraTime
      : copy.feedback.tapPower(powers[run.pickup].name, powers[run.pickup].hint)
    : view.blocked ? (run.feedback === 'bomb' ? copy.feedback.shieldBlockedBomb : copy.feedback.shieldSavedYou)
    : view.ink ? run.tugs < 5 && stage ? copy.rescue.tooSlowInk : copy.rescue.inkedSwipe
    : view.feedback === 'decoy' ? copy.feedback.decoy
    : view.feedback === 'sting' ? copy.feedback.sting
    : wrongTargetMsg ? wrongTargetMsg
    : missionHint && view.phase === 'aim' && view.feedback !== 'bomb' && view.feedback !== 'can' && view.feedback !== 'tire' ? missionHint
    : view.feedback === 'tool' && run.stage === 30 ? copy.feedback.currentStopped
    : view.feedback === 'tool' ? tools[stage.tool!][1] + '!'
    : view.feedback === 'minnow' && stage?.coast?.species === 'Jellyfish' ? copy.feedback.photoCaptured
    : view.feedback === 'minnow' && stage?.coast ? (run.perfect ? copy.feedback.perfectSpecies(stage.coast.species) : stage.coast.species)
    : view.feedback === 'miss' && run.voyage?.saved && run.combo ? copy.feedback.luckyKnotSaved
    : view.feedback === 'bomb' ? stage ? copy.feedback.bombStage : copy.feedback.bombArcade
    : view.feedback === 'shield' ? stage ? copy.feedback.shieldArmedStage : copy.feedback.shieldArmedArcade
    : view.feedback && run.perfect && view.phase === 'aim' ? copy.hud.perfectCatch
    : stage && view.feedback === 'miss' && stage.metric === 'combo' ? copy.feedback.chainReset(missed)
    : stage && view.frenzy && view.phase === 'aim' ? copy.hud.fastReel(view.frenzy)
    : view.feedback === 'can' ? copy.feedback.can
    : view.feedback === 'tire' ? copy.feedback.tire
    : view.phase === 'reel' && !run.caught ? stage ? (view.missReason === 'recalled' ? copy.feedback.recalled : copy.hud.returning) : missed
    : stage?.boss && view.feedback === 'escaped' ? (v?.mistake === 'rehook' ? bossMistake : (bossMistake || copy.boss.bossEscapedHoldLonger))
    : view.feedback === 'escaped' ? (view.cleanBeats < pulls ? copy.feedback.fishEscapedPulls(pulls) : copy.feedback.fishEscapedLine)
    : view.feedback === 'chest' ? copy.feedback.chest
    : view.feedback === 'clock' ? copy.feedback.clock
    : view.feedback === 'crab' ? copy.feedback.crabReleased
    : view.phase === 'reel' && run.puffed ? copy.feedback.pufferSlow
    : view.feedback === 'octopus' ? ''
    : view.feedback === 'lid' ? copy.feedback.lid
    : view.feedback === 'pearl' ? copy.feedback.pearl(run.lastSize)
    : view.feedback === 'miss' ? (view.phase === 'cast' ? '' : missed)
    : view.feedback === 'boot' ? copy.feedback.boot
    : stage?.boss && (view.phase === 'celebrate' || (view.phase === 'done' && run.bossLanded) || (view.feedback && isGiant(view.feedback))) ? bossCelebrationText(stage.name)
    : view.feedback === 'whale' ? copy.feedback.whale
    : view.feedback ? copy.feedback.caughtCm(copy.speciesNames[view.feedback as keyof typeof copy.speciesNames] ?? catchTypes[view.feedback].label, run.lastSize)
    : view.phase === 'reel' && run.caught ? copy.hud.reelingIn : ''
  const lossTip = done && stage && !stars ? pickLossTip(run, copy) : null
  const stageToolStep = stage?.tool && !stage.boss && view.phase === 'aim'
    ? copy.hud.stepToolThenTarget(view.remaining > 0 ? 2 : 1, tools[stage.tool][0], stage.goal)
    : ''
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
    if (run.voyage?.rehookUntil && canvas.current) {
      if (frozen.current || lifecycle.hidden || !inGame) return
      const rect = canvas.current.getBoundingClientRect()
      const pixel = fishingWidth / rect.width
      const sky = fishingShoreScale((rect.height - 68) * pixel)
      const fish = run.fish[0]
      if (tapBoss(run, (event.clientX - rect.left) * pixel - fish.x,
        (event.clientY - rect.top - 68) * pixel - projectY(fish.y, sky, run.waterScale),
        pixel * fishingSpriteScale(rect.width, rect.height))) {
        setView(hud(run))
        playSound('cast')
        if (!useSwitch) vibrate(16)
      }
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
      if (event.type === 'pointerup' && !wipe.current.moved && (run.phase === 'aim' || (run.stage > 1 && run.phase === 'cast'))) cast()
    }
    if (holding.current === event.pointerId) release()
  }

  const beforeCast = inGame && !view.started
  const castLabel = view.rehook ? rehookHint : rescue || view.cue ? action : view.phase === 'cast' && stage && !view.practice && run.stage > 1 ? copy.hud.tapToRecall
    : view.phase !== 'aim' ? copy.hud.lineInUse : view.started ? copy.hud.tapToCast : copy.hud.tapToStartCast
  const showVoxel = voxel && artStatus === 'ready'
  const waterInput = {
    onPointerDown: pointerDown, onPointerMove: pointerMove, onPointerUp: pointerRelease,
    onPointerCancel: pointerRelease, onLostPointerCapture: pointerRelease,
  }
  const dailyHint = done && <small>{copy.result.dailyLine(daily.find(task => !task.done)?.text ?? copy.result.dailyComplete)}</small>
  const disabled = done || resting || !inGame
  return <section inert={suspended} ref={menu} className="fishing" data-screen={collection ? 'journal' : screen} data-resting={resting} data-voxel={showVoxel} data-reduced={reduced} role="dialog" aria-modal="true" aria-labelledby="fishing-title">
    <header className="fishing-header">
      <h1 id="fishing-title">{collection ? copy.journal.title : choosing ? copy.map.title : home ? 'Sunset Catch' : stage ? regionName : copy.arcade.title}</h1>
      {collection ? <button className="view-button" onClick={() => setJournalPage(null)}>{copy.buttons.back}</button>
        : home ? onClose && <button className="view-button" onClick={close} aria-label={copy.buttons.backToDock}>{copy.buttons.dock}</button>
        : inGame && view.started && !done && !resting ? <button className="view-button" onClick={togglePause}>{copy.buttons.pause}</button>
        : <button className="view-button" onClick={goHome}>{copy.buttons.home}</button>}
      {(home || choosing) && !collection && <button className="view-button rod-summary" onClick={() => edit(true)}>
        <GearIcon cell={equipped.rodCell} atlas={atlas} fallback="🎣"/> {copy.buttons.rods}
      </button>}
      {beforeCast && stage && !view.practice && <button className="view-button" onClick={() => setScreen('map')}>{copy.buttons.map}</button>}
      {beforeCast && run.stage === 1 && !view.practice && <button className="view-button" onClick={startPractice}>{copy.buttons.practice}</button>}
      {inGame && !done && !resting && view.practice && <button className="view-button" onClick={skipPractice}>{copy.buttons.skip}</button>}
      {home && !collection && onToggleLocale && <button type="button" className="view-button" onClick={onToggleLocale} aria-label="Language">
        {activeLocale === 'vi' ? 'VI' : 'EN'}
      </button>}
      <button type="button" className="view-button fishing-audio" aria-label={copy.buttons.sound} aria-pressed={!muted}
        title={muted ? copy.buttons.unmuteSound : copy.buttons.muteSound} onClick={() => {
          onToggleAudio()
          if (muted) playSound('unlock')
        }}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor" />
          {muted ? <path d="m16 10 5 5m0-5-5 5" /> : <path d="M16 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12" />}
        </svg>
      </button>
    </header>
    <div className="fishing-scene">
      <button ref={castButton} aria-hidden={disabled} type="button" className="fishing-water" aria-label={castLabel}
        disabled={disabled}
        aria-disabled={view.phase !== 'aim' && !(stage && !view.practice && run.stage > 1 && view.phase === 'cast') && view.phase !== 'fight' && (!rescue || view.stealing || view.tugs === required)}
        {...waterInput}
        onClick={event => {
          // Safari can require a trusted click after touch pointerdown.
          playSound('unlock')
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
          {...waterInput} onClick={event => { if (event.isTrusted) playSound('unlock') }} />
      </>}
      {home && !collection && <FishingHome badges={badges} play={selectStage} openMap={() => setScreen('map')}
        journal={setJournalPage} daily={daily.filter(task => task.done).length} locale={activeLocale} standalone={!onClose} />}
      {choosing && <FishingMap badges={badges} play={selectStage} stage={run.stage} locale={activeLocale} />}
      {!done && inGame && !resting && <>
        <div className="catch-hud" data-frenzy={view.frenzy > 0} data-practice={view.practice}>
          {stage ? <div className="catch-score pond-score" data-kind={stage.metric}>
            {!stage.coast && kinds.some(kind => kind === stage.metric) && <i className="catch-icon" />}
            {view.practice ? <b><span className="practice-pill">{copy.practice.badge}</span></b>
              : stage.boss ? <b>{copy.hud.pullsHeader(view.cleanBeats, pulls, !!bossRetry)}</b> : <>
              <b>{stageProgress}</b>
              <progress aria-label={stage.goal} value={pondCount(run)} max={stage.target} />
            </>}
          </div> : <div className="catch-score">
            <div>{starRow} {view.shield && <span aria-label={copy.hud.shieldReady}>🛡️</span>} <b>{view.score}</b> {stars < 3 ? '/ ' + target : 'pts'}</div>
            <progress aria-label="Score toward star goal" value={Math.min(view.score, target)} max={target} />
          </div>}
          {view.practice ? <strong className="catch-clock" data-frozen="true" role="timer" aria-label={copy.practice.noTimerAria}>∞</strong>
            : <strong className="catch-clock" data-frozen={view.freeze > 0} role="timer" data-urgent={view.time <= 15}
              data-low={!paused && view.time <= 10} data-final={!paused && view.time <= 5} key={view.time}>
              {paused && <small aria-label="Paused">Ⅱ </small>}{Math.floor(view.time / 60)}:{String(view.time % 60).padStart(2, '0')}
            </strong>}
          {rescue ? <span className="visually-hidden" role="status">{message}</span> : view.cue ? <span className="visually-hidden" role="status">{action}</span>
          : stage ? <span className="catch-mission" data-dive={!!view.rehook} role="status">
            {view.practice ? (view.phase === 'cast' ? copy.practice.waiting : view.feedback === 'miss' ? copy.practice.waterMiss : copy.practice.prompt)
              : view.feedback === 'practice' ? copy.practice.done
              : beforeCast ? stage.tip
              : message || (view.phase === 'cast' ? (run.stage > 1 ? copy.hud.tapToRecall : copy.hud.reelingIn) : stageToolStep || (run.stage === 1 && !pondCount(run) ? copy.hud.waitForRing : stageNumber(run.stage) + '/' + route.length + ' · ' + stage.name))}
          </span>
          : message ? <span className="catch-mission" data-dive={!!view.rehook} role="status">{message}</span>
          : <span className="catch-mission" data-kind={run.order} data-complete={orderCount === orderGoal}>
            {orderCount === orderGoal ? copy.arcade.missionComplete : <>
              {run.order !== 'combo' && <i className="catch-icon" />}
              {copy.arcade.missions[run.order]} {orderCount}/{orderGoal}
            </>} · +{orderBonus} pts
          </span>}
        </div>
        {stage?.tool && (view.remaining > 0 || (run.stage === 30 && view.started && !done)) && <strong className="catch-event">
          {run.stage === 30 ? copy.hud.pinsLeft(run.voyage!.pins) : tools[stage.tool][0]}
          {view.remaining > 0 && <> · {view.remaining}{tools[stage.tool][2] > 10 ? 's' : stage.tool === 'knot' ? ' save' : view.remaining === 1 ? ' cast' : ' casts'}</>}
        </strong>}
        {stage && view.started && !view.practice && <>
          {(view.left || view.right) && <div className="power-tray" role="group" aria-label="Stage power-ups">
            {([0, 1] as const).map(index => {
              const key = index ? view.right : view.left
              const item = key && powers[key]
              return <button key={index} type="button" disabled={!item}
                aria-label={item ? 'Use ' + item.name + ' · ' + item.hint : 'Empty slot ' + (index + 1)}
                onClick={() => {
                  if (frozen.current || lifecycle.hidden || !usePower(run, index)) return
                  setView(hud(run))
                  playSound('clean')
                  vibrate(15)
                  castButton.current?.focus({ preventScroll: true })
                }}>
                {item ? <><GearIcon cell={item.cell} atlas={atlas} fallback={item.icon}/>{item.name}</> : '◇'}
              </button>
            })}
          </div>}
          <div className="power-active" role="status">
            {view.shield && <span>🛡️ {copy.hud.shieldReady}</span>}
            {view.magnet > 0 && <span>🧲 ×{view.magnet}</span>}
            {view.ice > 0 && <span>❄️ {view.ice}s</span>}
            {view.turbo > 0 && <span>⚡ {view.turbo}s</span>}
            {view.freeze > 0 && <span>⏸️ {view.freeze}s</span>}
          </div>
        </>}
        {beforeCast && stage && !view.practice && <button className="gear-open" onClick={() => edit(true)}>
          {equipped.rod} ›
        </button>}
        {inGame && !done && !resting && stage && (view.practice
          ? <span className="water-hint" data-practice="true">{view.phase === 'cast' ? copy.practice.waterCast : view.feedback === 'miss' ? copy.practice.waterMiss : copy.practice.waterAim}</span>
          : beforeCast && <span key={run.stage} className="water-hint" data-practice={view.feedback === 'practice'}>{view.feedback === 'practice' ? copy.practice.done : copy.hud.tapToCast}</span>)}
        {!stage && view.event && view.eventTime > 0 && !paused && <strong className="catch-event" role="status">
          {copy.arcade.events[view.event]} · {view.eventTime}s
        </strong>}
        {!stage && !view.started && <div className="catch-intro">
          <strong>{copy.arcade.introTitle(fishingGoal, fishingTime / 1000)}</strong>
          <ul className="fishing-values" aria-label="Catch values">
            {kinds.map(kind => <li key={kind} data-kind={kind} aria-label={(copy.speciesNames[kind] ?? catchTypes[kind].label) + ' ' + catchTypes[kind].points}>
              <b>{catchTypes[kind].points}</b>
            </li>)}
          </ul>
          <small>{waters[run.spot]} · {goal}</small>
          <div className="catch-weather" data-prism={prismReady}>
            <span>{weatherHint}</span>
            <button className="view-button" type="button" onClick={() => retry(true)}>New weather</button>
          </div>
          <button className="view-button" type="button" onClick={() => setJournalPage('Daily')}>{copy.arcade.dailyTasks(daily.filter(task => task.done).length)}</button>
        </div>}
        {!stage && view.started && !view.cue && !rescue && <div className="catch-chain" data-active={view.frenzy > 0}>
          {view.frenzy ? copy.arcade.frenzy(view.frenzy)
            : view.combo >= 5 ? copy.arcade.comboRow(view.combo) : view.combo > 0 ? copy.arcade.comboToFrenzy(view.combo) : ''}
          {view.combo > 1 && copy.arcade.multiplier(fishingMultiplier(view.combo))}
        </div>}
        {view.feedback && run.awarded > 0 && run.lastCatch && (view.feedback === run.lastCatch || view.feedback === 'pearl') &&
          <b className="catch-gain" data-perfect={run.perfect} key={view.score} aria-hidden="true">{run.perfect && '✦ '}+{run.awarded}</b>}
        {stage && view.feedback && view.credited && (view.feedback === 'minnow' || view.feedback === 'puffer' || view.feedback === 'gold') &&
          <b className="catch-gain adventure-pop" data-perfect={run.perfect} key={run.feedbackAt} aria-hidden="true">
            {run.perfect ? copy.hud.perfectBadge(1) : stage.metric === 'combo' ? `${run.combo}×` : `${pondCount(run)}/${stage.target}`}
          </b>}
      </>}
      {!resting && (view.cue || rescue) && <div className="fishing-coach" data-boss={!!stage?.boss} data-coast={!!run.voyage} data-cue={result ? (view.strained || view.grade === 'short' ? 'miss' : 'success') : view.warning ? 'ready' : rescue ? 'rescue' : view.cue} aria-hidden="true">
        <span key={action}>{result ? (view.strained || view.grade === 'short' ? '×' : '✓') : view.cue === 'bite' ? stage ? '🎣' : (showVoxel ? <img width="40" height="32" src={crabUrl} alt="" /> : '🦀')
          : run.feedback === 'crab' ? '🦀' : view.stealing ? '🐙' : rescue && view.tugs === required ? '✓' : view.cue === 'release' ? '✋' : '👇'}</span>
        <div>
          <small>{stage?.boss && view.cue === 'pull' && view.cleanBeats === pulls - 1 && !view.warning ? copy.boss.coachFinalPull : result ? copy.boss.coachWaitGreen : view.warning ? (stage?.boss ? copy.boss.coachReleaseOnRed : copy.boss.coachHoldUntilRed) : rescue ? (run.feedback === 'crab' ? copy.rescue.crabPrefix : copy.rescue.thiefPrefix) + view.tugs + '/' + required : view.cue === 'bite' ? stage ? stage.name.toUpperCase() : copy.boss.coachHoldOnGreenUpper
            : view.cue === 'release' ? copy.boss.coachLiftFinger
            : stage?.boss ? copy.boss.coachHoldUntilRed
            : run.voyage ? view.pull === 100 ? copy.boss.coachKeepHoldingBar : copy.boss.coachFillBar
            : stage ? view.beat > pulls || needsLine ? copy.boss.coachFinalChance : 'PULL ' + (view.cleanBeats + 1) + '/' + pulls
            : 'PULL ' + view.beat + (view.guide ? '/2' : '/' + (pulls + 1))}</small>
          <strong>{action}</strong>
          {stage?.boss && <div className="pull-steps">
            {Array.from({ length: pulls }, (_, i) => <i key={i} data-done={i < view.cleanBeats} />)}
          </div>}
          {stage && rescue && !view.stealing && view.tugs < required && <div className="pond-deadline" style={{ transform: `scaleX(${view.deadline / 100})` }} />}
          {rescue ? <div className="fishing-tugs">{[1, 2, 3, 4, 5].slice(0, required).map(n => <i key={n} data-done={view.tugs >= n} />)}</div>
            : <div className="fishing-meter"><div style={{ width: (result ? 0 : stage && view.cue === 'release' ? view.redLeft : view.pull) + '%' }} /></div>}
        </div>
      </div>}

      {resting && <div className="fishing-result">
        <div className="pond-result">
          <small>{stage ? copy.hud.stageLeft(stageNumber(run.stage), view.time) : copy.hud.spotLeft(waters[run.spot], view.time)}</small>
          <h2>{copy.hud.paused}</h2>
          <strong>{stage ? stageProgress : view.score + ' pts'}</strong>
          {stage && <details className="catch-details">
            <summary>{copy.hud.tipsAndRods}</summary>
            <p>{stage.tip}</p>
            {run.slots.map(key => key && <small key={key}>{powers[key].name} · {powers[key].hint}</small>)}
            {starHint}
            {run.gear && <button className="view-button" onClick={() => {
              if (window.confirm(copy.rods.confirmRestart)) {
                selectStage(run.stage)
                edit(true)
              }
            }}>{copy.buttons.changeRod}</button>}
          </details>}
        </div>
      </div>}
      {!resting && view.impact && <strong className="fishing-splash" aria-hidden="true">{stage?.boss ? copy.boss.bossEscapedOverlay : copy.boss.fishCaughtYouOverlay}</strong>}
      {(done || collection) && <div key={collection ? "book" : "result"} className="fishing-result">
        {collection ? <>
          <nav className="journal-nav" aria-label="Journal pages">
            {(['Fish', 'Trophies', 'Album', 'Daily'] as const).map(page =>
              <button key={page} aria-pressed={journalPage === page} onClick={() => setJournalPage(page)}>{copy.journal.pages[page]}</button>)}
          </nav>
          <div key={journalPage} className="journal-body">
          {journalPage === 'Trophies' && <>
          <p>{copy.journal.adventureProgress(visible.reduce((sum, n) => sum + n, 0), route.length * 3)}</p>
          <small>{copy.journal.arcadeBest(stage ? best : Math.max(view.score, best), done ? run.bestCombo : undefined)}</small>
          <section className="catch-journal">
            <h3>{copy.journal.trophiesHeading(route.filter(id => pondStages[id-1].boss && badges[id-1]).length, areas.length)}</h3>
            <div>{route.map(id => pondStages[id-1].boss &&
              <span key={id} data-earned={!!badges[id-1]}>{badges[id-1] ? '★ ' : ''}{pondStages[id-1].name}</span>)}</div>
            <h3>{copy.journal.coastalHeading(activeCoasts.filter(id => badges[id-1]).length, activeCoasts.length)}</h3>
            <div>{activeCoasts.map(id => {
              const species = pondStages[id-1].coast?.species
              const guide = species ? copy.coastalGuide[species] : undefined
              return <span key={id} data-earned={!!badges[id-1]} title={guide ? `${guide.region} · ${guide.cue}` : undefined}>
                {badges[id-1] && species ? `${species} · ${guide?.region ?? ''}` : '???'}</span>
            })}</div>
            <small>{copy.journal.prismHint(book.prisms)}</small>
          </section></>}
          {journalPage === 'Daily' && <section className="catch-journal">
            <h3>{copy.journal.dailyCatch(book.medals)}</h3>
            <small>{copy.journal.dailyHint}</small>
            {daily.map(task => <label key={task.metric} className="daily-goal">
              {task.done && '✓ '}{task.text}
              <progress value={task.value} max={task.target} />
            </label>)}
            <h3>{copy.journal.fishingTour(spots.flatMap(place => objectives(book, day, place)).filter(task => task.done).length, 12)}</h3>
            <small>{copy.journal.tourHint}</small>
            {spots.map(place => <div key={place}>
              <b>{waters[place]}</b>
              {objectives(book, day, place).map(task => <span key={task.metric} data-earned={task.done}>{task.done && '★ '}{task.text}</span>)}
            </div>)}
          </section>}
          {journalPage === 'Fish' && <>
          <h3>{copy.journal.fieldGuide(haulKinds.filter(kind => records[kind] || book.counts[kind]).length, haulKinds.length)}</h3>
          {onClose && <p>{copy.journal.visitAquarium}</p>}
          <ul className="catch-records">
            {haulKinds.map(kind => {
              const known = Boolean(records[kind] || book.counts[kind])
              const guide = copy.speciesGuide[kind]
              return <li key={kind} data-kind={kind}>
                <i className="catch-icon" data-hidden={!known} />
                <span>
                  {known ? (copy.speciesNames[kind] ?? catchTypes[kind].label) : '???'}
                  <small>{book.counts[kind] ? '×' + book.counts[kind] + ' · ' : ''}{isGiant(kind) ? copy.journal.rarityLegendary : kind === 'gold' ? copy.journal.rarityRare : copy.journal.rarityCommon}</small>
                  {known && guide && <small className="species-cue">{guide.region} · {guide.cue}</small>}
                </span>
                <b>{records[kind] ? records[kind] + ' cm' : '—'}</b>
              </li>
            })}
          </ul>
          <h3>Coastal guide · {activeCoasts.filter(id => badges[id - 1]).length}/{activeCoasts.length}</h3>
          {activeCoasts.map(id => {
            const coast = pondStages[id - 1].coast!
            const unlocked = Boolean(badges[id - 1])
            const rarity = coastRarity(id)
            return <details className="coast-entry" key={id}>
              <summary>Stage {stageNumber(id)} · {unlocked ? `${coast.species} · ${rarity}` : '???'}</summary>
              {unlocked && <CoastPortrait id={id} />}
              {unlocked && <small className="coast-rarity" data-rarity={rarity.toLowerCase()}>{rarity}</small>}
              <b>{unlocked ? coast.name : 'Undiscovered coast'}</b>
              <p>{unlocked ? coast.lesson : 'Clear this stage to reveal the species.'}</p>
            </details>
          })}
          </>}
          {journalPage === 'Album' && <>
          <p>{progress.motor ? copy.journal.motorUnlocked : copy.journal.motorGoal}</p>
          <p>{species === 3 ? copy.journal.craneUnlocked : copy.journal.craneGoal(species)}</p>
          <div className="fishing-album" aria-label="Festival photo album">
            {(Object.keys(giantBits) as (keyof typeof giantBits)[]).map(kind => (
              <figure key={kind} data-kind={kind} data-unlocked={Boolean(progress.album & giantBits[kind])}>
                <span aria-hidden="true">
                  {photos[kind] ? <img src={photos[kind]} alt="" />
                    : !(progress.album & giantBits[kind]) ? '?'
                    : showVoxel ? <i className="catch-icon" />
                    : kind === 'shark' ? '🦈' : kind === 'whale' ? '🐋' : kind === 'balloon' ? '🐡' : '🐟'}
                </span>
                <figcaption>{progress.album & giantBits[kind] ? (copy.speciesNames[kind] ?? catchTypes[kind].label) : copy.journal.undiscovered}</figcaption>
              </figure>
            ))}
          </div>
          <p aria-label="Curio collection">{copy.journal.curiosLabel(curios.map((kind, i) => curioAlbum & (1 << i) ? copy.arcade.curioNames[kind] : '???').join(' · '))}</p>
          </>}
          </div>
        </> : stage ? <div className="pond-result" data-boss-win={bossWin}>
          <small>{copy.result.stageHeader(stageNumber(run.stage), bossWin)}</small>
          {bossWin && trophy && <img className="boss-trophy" src={trophy} alt="" />}
          <h2>{bossWin ? stage.name : stars ? copy.result.stageClear : run.stage === 30 && view.time > 0 ? copy.result.outOfPins : copy.result.timesUp}</h2>
          {stars ? starRow : <strong>{stageProgress}</strong>}
          {!stars && stage.boss && bossMistake && <p>{bossMistake}</p>}
          {!stars && lossTip && <p className="loss-tip"><strong>{copy.result.tipLabel}:</strong> {lossTip}</p>}
          {stars > 0 && discovered && <div className="species-discovery">
            <small>{copy.result.newSpeciesTitle}</small>
            <strong>{discovered.name} · {discovered.region}</strong>
            <span>{discovered.cue}</span>
          </div>}
          {stars > 0 && !nextStage && <strong>{copy.result.allStarsEarned(route.length * 3)}</strong>}
          {stars > 0 && run.gear && rodRequirements.map((needed, i) => needed > run.gear!.count && needed <= equipped.count &&
            <strong className="catch-reward" role="status" key={rods[i]}>{copy.rods.unlockedBanner(rods[i])}</strong>)}
          <small>{nextRod(badges, equipped.count)}</small>
          <details className="catch-details">
            <summary>{copy.result.details}</summary>
            {!!stars && <strong>{stageProgress}</strong>}
            {!stars && <p>{stage.tip}</p>}
            {bossWin && v && !v.errors && !run.lostGrip && <strong>{copy.result.flawless}</strong>}
            {reward && <strong className="catch-reward">{reward}</strong>}
            <small>{copy.result.statsLine(run.score, run.perfects, Math.floor((run.limit - run.elapsed) / 1000), run.lostGrip)}</small>
            {!!badges[run.stage-1] && <small>{copy.result.bestStars(badges[run.stage-1])}</small>}
            {stars < 3 && starHint}
            {dailyHint}
          </details>
        </div> : <>
          <h2>{view.score > best ? copy.result.newBest : [copy.result.timesUp, copy.result.goalReached, copy.result.greatCatch, copy.result.perfect][stars]}</h2>
          {stars > 0 && starRow}
          <ResultPoints score={view.score} reduced={reduced || suspended} />
          <div className="catch-haul">
            {haulKinds.filter(kind => run.count[kind]).map(kind =>
              <span key={kind} data-kind={kind} aria-label={(copy.speciesNames[kind] ?? catchTypes[kind].label) + ' × ' + run.count[kind]}>
                <i className="catch-icon" />×{run.count[kind]}
              </span>)}
          </div>
          {discovered && <div className="species-discovery">
            <small>{copy.result.newSpeciesTitle}</small>
            <strong>{discovered.name} · {discovered.region}</strong>
            <span>{discovered.cue}</span>
          </div>}
          {unlocked.length > 0 && <strong className="catch-reward">{unlocked.join(' + ')} unlocked!</strong>}
          <details className="catch-details">
            <summary>{copy.result.details}</summary>
            {reward && <strong className="catch-reward">{reward}</strong>}
            {stars < 3 && <small>{copy.result.ptsToNextStar(target - view.score)}</small>}
            <small>{waters[run.spot]} · {goal}</small>
            {dailyHint}
          </details>
        </>}
      </div>}
    </div>
    {inGame && (done || resting || (!stage && beforeCast)) && <div className="fishing-controls">
      {!stage && beforeCast && <div className="catch-side-intro">
        <strong>Tap water to cast · {fishingGoal} pts in {fishingTime / 1000}s</strong>
        <small>{waters[run.spot]} · {goal}</small>
        <div className="catch-weather" data-prism={prismReady}>
          <span>{weatherHint}</span>
          <button className="view-button" type="button" onClick={() => retry(true)}>New weather</button>
        </div>
        <button className="view-button" type="button" onClick={() => setJournalPage('Daily')}>Daily tasks · {daily.filter(task => task.done).length}/3</button>
      </div>}
      {!stage && beforeCast && <div className="catch-setup">
        <select aria-label={copy.arcade.spotAria} value={run.spot} onChange={e => configure(e.target.value as Spot, run.rod)}>
          <option value="sea">{copy.arcade.spots.sea}</option>
          <option value="pond">{copy.arcade.spots.pond}</option>
          <option value="river">{copy.arcade.spots.river}</option>
          <option value="night">{copy.arcade.spots.night}</option>
        </select>
        <select aria-label={copy.arcade.rodAria} value={run.rod} onChange={e => configure(run.spot, e.target.value as Rod)}>
          <option value="bamboo">{copy.arcade.rods.bamboo}</option>
          <option value="motor" disabled={!progress.motor}>{progress.motor ? copy.arcade.rods.motor : copy.arcade.rods.motorLocked}</option>
          <option value="precision" disabled={!progress.album}>{progress.album ? copy.arcade.rods.precision : copy.arcade.rods.precisionLocked}</option>
        </select>
      </div>}
      {resting ? <>
        <button className="primary" onClick={togglePause}>{copy.buttons.continue}</button>
        <button className="view-button" onClick={() => selectStage(run.stage)}>{copy.buttons.restart}</button>
      </> : done && stage ? <>
        <button ref={retryButton} className="primary" onClick={() => selectStage(stars && nextStage ? nextIndex : run.stage)}>
          {stars && nextStage ? mastery ? copy.buttons.huntStars : copy.buttons.nextStage : stars ? copy.buttons.replayStage : copy.buttons.tryAgain}
        </button>
        <div className="result-actions">
          {!!stars && nextStage && <button className="view-button" onClick={() => selectStage(run.stage)}>{copy.buttons.retry}</button>}
          <button className="view-button" onClick={() => selectStage(run.stage, true)}>{copy.buttons.map}</button>
        </div>
      </> : view.phase === 'done' ?
      <button key="retry" ref={retryButton} className="primary" type="button" onClick={() => retry(false)}>{copy.buttons.playAgain}</button>
      : null}
      {!stage && done && <button className="view-button" onClick={() => setJournalPage('Fish')}>{copy.buttons.journal}</button>}
      {!stage && preview && beforeCast && <div className="catch-style" role="group" aria-label="Art style">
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
    {pending && <button className="view-button save-pending" onClick={() => void fishingStore.flush()}>{copy.buttons.saveRetry}</button>}
    {editing && <RodSheet badges={badges} reduced={reduced} image={renderer?.atlas} equipped={equipped} atlas={atlas}
      stage={home || choosing ? nextAdventure(badges) : run.stage}
      apply={equip} close={() => edit(false)} locale={activeLocale} />}
  </section>
}
