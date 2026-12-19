import { activeCoasts, areas, bonusStages, coastRarity, nextAdventure, route, stageNumber, totalBosses, visibleStars } from './adventure'
import { copyFor } from './i18n'
import { isoWeekInfo, isEndlessUnlocked } from './endlessSchedule'
import {
  ENDLESS_MAX_HEARTS,
  ENDLESS_PAUSE_RESUME_MS,
  buildEndlessPhaseRun,
  canRecoverHeart,
  canRefillSlot,
  createEndlessSession,
  endEndlessRun,
  endlessStageLabel,
  formatEndlessScoreCompact,
  refillPowerForNextBuild,
  resolveEndlessRest,
  settleEndlessPhase,
  type EndlessRestChoice,
  type EndlessSession,
  type EndlessStopReason,
} from './endless'
import { EndlessPrepSheet, EndlessResultView } from './EndlessSheets'
import { nextRod, gear, rodIndex, rodPassiveInfo, rodProgress, rodRequirements, rods } from './fishingRods'
import { GearIcon, RodSheet } from './RodSheet'
import { eligibleSlotPower, powers, secondsLeft, usePower } from './fishingPowers.hot'
import type { FishingLifecycle } from './fishingPlatform'
import { FishingHome, FishingMap, type JournalPage } from './FishingMenu'
import { actorCell, voyageColumn } from './lagoon.hot'
import { bakeCoast } from './voyageArt'
import { tools } from './voyage'
import type { Lagoon } from './lagoon'
import { createPondLight, reflectShore } from './pondLight'
import { precisionStars, starTime, pondCount, pondStages, pondStars, recall, tugGoal, pullCount } from './pond.hot'
import { fishLanded, finishTrip, localDay, objectives, readJournal, spots, waters, speciesList } from './fishingJournal'
import { loadFestival, loadRecords, fishingStore, recordEndlessRunBest, weeklyBestForCode } from './fishingSave'
import type { FishingSound } from './audio'
import crabUrl from './assets/fishing/voxel/crab.svg'
import shoreUrl from './assets/fishing/v4b/shore.png'
import seaUrl from './assets/fishing/v4b/sea.png'
import fishUrl from './assets/fishing/v4b/fish.png'
import spritesUrl from './assets/fishing/sunset-catch.png'
import { useEffect, useEffectEvent, useId, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { ASSIST_FAIL_THRESHOLD, clearFailStreakForStageChange, isAssistEligible, nearMissCoach, readRetentionState, resolveAdventureOutcome, setRunAssist, tideStreakInfo } from './fishingRetention'
import { nextWeatherSeed, pondRun, prismConditionMet, prismWeatherBySpot, recordsEvent, spotWeather, weatherNames, fishingShoreScale, fishingSpriteScale, festivalProgress, festivalProgressEvent, festivalReturnEvent, fishingPhotosEvent, makeFishingRun, takeFestivalReturn } from './fishing'
import { lineLoad, tapBoss, bossWarning, releasePercent, rescuePercent, rescueMs, dodgeMs, wipeInk, eventSeconds, type Rod, type Spot, orders, fishingStars, starGoals, fishingMultiplier, frenzySeconds, orderBonus, orderProgress, orderTarget, impactMs, stealingRod, biteMs, castFishing, tugRod, catchTypes, fishingFightCue, fishingMeterPercent, fishingPullGoal, giantBits, hasRehookDecoy, isGiant, fishingGoal, giantAvailable, fishingHeight, fishingTime, fishingWidth, rodX, stepFishingFrame, twinDecoyX, waterline, type FishingRun } from './fishing.hot'
import { adventureHudSnapshot, adventureRodLabel, adventureSwitchTargetLabel, adventureUiLabels, canCommandBarAct, clampFrameDelta, currentFishingLang, syncAdventureCommandDom, type AdventureHudSnapshot } from './fishingPrompt'
import { bossCelebrationText, fishAudio, grantsArcadeProgress, type AudioTimbre } from './fishPersonality'
import { projectY, drawFestivalPhoto, drawFishing, type FishingArt } from './fishingArt.hot'
import { makeFishingBackdrop, makeFishingLight } from './fishingArt'
import { createPhase5aArt, disposePhase5aArt } from './phase5aArt'
import './fishing.css'

const emptyBadges = pondStages.map(() => 0)
const eventLabels = {
  rush: 'Fish rush · Build a combo', gold: 'Golden tide · Catch gold',
  current: 'Strong current · Watch your aim', shark: 'Shark attack · Fish scatter',
  chest: 'Treasure chest · +200 pts', clock: 'Time fish · +5s', crab: 'Crab · Avoid the claws',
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
    left: run.slots[0], right: run.slots[1], pendingPower: run.pendingPower, clawGuard: run.clawGuard, magnet: run.magnetCasts,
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
    adv: run.stage ? adventureHudSnapshot(run, currentFishingLang()) : null,
  }
}

type HudState = ReturnType<typeof hud>

function advChanged(a: AdventureHudSnapshot | null, b: AdventureHudSnapshot | null) {
  if (a === b) return false
  if (!a || !b) return true
  return a.tone !== b.tone || a.action !== b.action || a.secondary !== b.secondary || a.secondaryTone !== b.secondaryTone ||
    a.meterPercent !== b.meterPercent || a.slippedPercent !== b.slippedPercent || a.warning !== b.warning ||
    a.fastNext !== b.fastNext || a.hot !== b.hot || a.rehook !== b.rehook || a.rehookZone !== b.rehookZone ||
    a.rehookPickReal !== b.rehookPickReal || a.clawLost !== b.clawLost || a.phaseIndex !== b.phaseIndex ||
    a.stripGoal !== b.stripGoal || a.stripPhase !== b.stripPhase || a.time !== b.time || a.inValidZone !== b.inValidZone ||
    a.rodId !== b.rodId || a.clawGuard !== b.clawGuard || a.pendingPower !== b.pendingPower ||
    a.assistActive !== b.assistActive || a.assistCommitted !== b.assistCommitted
}

export function Fishing({ lifecycle = document, onClose, onSound, muted, onToggleAudio, reduced, preview = false, initialStage, initialSeed, fallback2d = false }: {
  lifecycle?: FishingLifecycle
  muted: boolean
  onToggleAudio: () => void
  preview?: boolean
  onClose?: () => void
  onSound: (event: FishingSound, count?: number, weight?: number, pitch?: number, timbre?: AudioTimbre) => void
  reduced: boolean
  initialStage?: number
  initialSeed?: number
  fallback2d?: boolean
}) {
  const [suspended, setSuspended] = useState(lifecycle.hidden)
  useEffect(() => {
    const update = () => setSuspended(lifecycle.hidden)
    lifecycle.addEventListener('visibilitychange', update)
    update()
    return () => lifecycle.removeEventListener('visibilitychange', update)
  }, [lifecycle])
  const [resting, setResting] = useState(false)
  const frozen = useRef(false)
  const drawNowRef = useRef<(() => void) | null>(null)
  const resetClockRef = useRef<(() => void) | null>(null)
  const keyBlockedRef = useRef(false)
  const awaitFingerLiftRef = useRef(false)
  const [endlessPrep, setEndlessPrep] = useState<{ notice?: string } | null>(null)
  const [endlessState, setEndlessState] = useState<EndlessSession | null>(null)
  const endlessRef = useRef<EndlessSession | null>(null)
  const [endlessResultMeta, setEndlessResultMeta] = useState<{
    isNewPersonal: boolean
    isNewWeekly: boolean
    stopReason: EndlessStopReason
  } | null>(null)
  const [endlessPauseConfirm, setEndlessPauseConfirm] = useState(false)
  const [endlessBanner, setEndlessBanner] = useState('')
  const [endlessBest, setEndlessBest] = useState(() => fishingStore.read().endlessBest)
  const [lastEndlessRod, setLastEndlessRod] = useState(() => {
    const saved = fishingStore.read()
    const count = rodProgress(saved.pond ?? emptyBadges, saved.rodProgress)
    if (saved.endlessBest?.personal) return rodIndex(saved.endlessBest.personal.rodId, count)
    return rodIndex(saved.rodSkin, count)
  })
  function togglePause() {
    const resuming = frozen.current
    if (!resuming && holding.current === 'keyboard') keyBlockedRef.current = true
    release()
    run.held = false
    setEndlessPauseConfirm(false)
    if (resuming) {
      if (endlessRef.current && !endlessRef.current.stopReason) {
        const nextSess = { ...endlessRef.current, resumeDelayMs: ENDLESS_PAUSE_RESUME_MS }
        endlessRef.current = nextSess
        setEndlessState(nextSess)
      }
      resetClockRef.current?.()
      setView(hud(run))
      drawNowRef.current?.()
    }
    frozen.current = !resuming
    setResting(frozen.current)
  }
  const [voxel, setVoxel] = useState(true)
  const selected = useRef(voxel)
  const [artStatus, setArtStatus] = useState<'loading' | 'ready' | 'failed'>('loading')
  const canvas = useRef<HTMLCanvasElement>(null)
  const castButton = useRef<HTMLButtonElement>(null)
  const retryButton = useRef<HTMLButtonElement>(null)
  const cmdBoxRef = useRef<HTMLDivElement>(null)
  const cmdSubRef = useRef<HTMLDivElement>(null)
  const cmdHotRef = useRef<HTMLSpanElement>(null)
  const cmdSubTextRef = useRef<HTMLSpanElement>(null)
  const cmdMainRef = useRef<HTMLDivElement>(null)
  const cmdIconRef = useRef<HTMLSpanElement>(null)
  const cmdActionRef = useRef<HTMLElement>(null)
  const cmdFillRef = useRef<HTMLDivElement>(null)
  const cmdSlipRef = useRef<HTMLDivElement>(null)
  const cmdNotchRef = useRef<HTMLSpanElement>(null)
  const stripGoalRef = useRef<HTMLElement>(null)
  const stripPhaseRef = useRef<HTMLSpanElement>(null)
  const pending = useSyncExternalStore(fishingStore.subscribe, fishingStore.pending)
  const [editing, edit] = useState(false)
  const [coachRod, setCoachRod] = useState<number | undefined>(undefined)
  const [atlas, setAtlas] = useState('')
  const settled = useRef<FishingRun | null>(null)
  const lagoon = useRef<Lagoon | null>(null)
  const [renderer, setRenderer] = useState<Lagoon | null>(null)
  useEffect(() => {
    if (fallback2d) return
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
  }, [fallback2d])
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
  const legacyBadges = fishingStore.read().legacyAdventure?.pond
  const [retention, setRetention] = useState(() => readRetentionState(fishingStore.read()))
  const [skin, setSkin] = useState(() => fishingStore.read().rodSkin ?? 0)
  const equipped = useMemo(() => gear(rodProgress(badges, fishingStore.read().rodProgress), skin), [badges, skin])
  const [run, setRun] = useState(() => {
    const seed = initialSeed ?? Math.floor(Math.random() * 2 ** 32)
    const startStage = initialStage ?? nextAdventure(badges, legacyBadges)
    const startRet = readRetentionState(fishingStore.read())
    return initialStage === 0
      ? makeFishingRun(seed, progress)
      : pondRun(seed, progress, startStage, equipped, {
          winStreak: startRet.winStreak,
          assist: isAssistEligible(startRet, startStage),
        })
  })
  const needsGear = !!run.stage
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
    return route.find((id, i) => i >= after && !badges[id - 1]) ?? nextAdventure(badges, legacyBadges)
  }, [badges, legacyBadges, run.stage])
  const unplayedBonus = useMemo(() => bonusStages(badges, legacyBadges), [badges, legacyBadges])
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

  function syncHudDom(snap?: AdventureHudSnapshot) {
    if (!run.stage) return
    syncAdventureCommandDom({
      commandBox: cmdBoxRef.current,
      commandSub: cmdSubRef.current,
      commandHot: cmdHotRef.current,
      commandSubText: cmdSubTextRef.current,
      commandMain: cmdMainRef.current,
      commandIcon: cmdIconRef.current,
      commandAction: cmdActionRef.current,
      commandFill: cmdFillRef.current,
      commandSlip: cmdSlipRef.current,
      commandNotch: cmdNotchRef.current,
      stripGoal: stripGoalRef.current,
      stripPhase: stripPhaseRef.current,
      castButton: castButton.current,
    }, snap ?? adventureHudSnapshot(run, currentFishingLang()))
  }

  function release() {
    wipe.current.id = -1
    holding.current = null
    if (run.held && run.phase === 'fight') run.releasedAt = run.motion
    run.held = false
    syncHudDom()
  }

  function press(source: number | 'keyboard') {
    if (frozen.current || holding.current !== null || lifecycle.hidden || awaitFingerLiftRef.current) return
    const es = endlessRef.current
    if (es && (es.transitionMs > 0 || es.resumeDelayMs > 0 || es.phase === 'rest' || es.stopReason)) return
    holding.current = source
    if (recall(run)) {
      setView(hud(run))
      syncHudDom()
      return
    }
    if (tugRod(run)) {
      if (!useSwitch) vibrate(12)
      onSound(run.tugs === tugGoal(run) ? 'recover' : 'tug')
      setView(hud(run))
      syncHudDom()
      return
    }
    if (run.phase === 'aim') cast()
    run.held = run.phase === 'cast' || run.phase === 'fight'
    if (run.phase === 'fight' && fishingFightCue(run) === 'pull') onSound('reel')
    syncHudDom()
  }
  const [view, setView] = useState(() => hud(run))
  const [best, setBest] = useState(readBest)
  const [screen, setScreen] = useState<'home' | 'map' | 'play'>(() => initialStage !== undefined ? 'play' : 'home')
  const [journalPage, setJournalPage] = useState<JournalPage | null>(null)
  const collection = journalPage !== null
  const choosing = screen === 'map'
  const home = screen === 'home'
  const inGame = !home && !choosing && !collection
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

  const menuOpen = useEffectEvent(() => choosing || collection || editing || Boolean(endlessPrep))
  const handleKey = useEffectEvent((event: KeyboardEvent) => {
    if (editing || endlessPrep || lifecycle.hidden || event.target instanceof HTMLSelectElement) return
    if (event.code === 'Escape') {
      event.preventDefault()
      if (event.repeat) return
      if (collection) setJournalPage(null)
      else if (choosing) setScreen('home')
      else if (home) close()
      else if (resting || (endlessRef.current && !endlessRef.current.stopReason) || (view.started && view.phase !== 'done')) togglePause()
      else goHome()
    } else if ((event.code === 'ArrowLeft' || event.code === 'ArrowRight') && inGame && !resting && hasRehookDecoy(run) && run.voyage?.rehookUntil && run.motion >= run.voyage.landingAt!) {
      event.preventDefault()
      if (event.repeat) return
      const boss = run.fish[0]
      run.voyage.rehookPickReal = event.code === 'ArrowLeft' ? boss.x < rodX : boss.x >= rodX
      setView(hud(run))
      drawNowRef.current?.()
    } else if (event.code === 'Space' && !event.altKey && !event.ctrlKey && !event.metaKey) {
      if (event.target instanceof HTMLButtonElement && event.target !== castButton.current) return
      event.preventDefault()
      if (keyBlockedRef.current || awaitFingerLiftRef.current) return
      const es = endlessRef.current
      if (es && (es.transitionMs > 0 || es.resumeDelayMs > 0 || es.phase === 'rest' || es.stopReason)) return
      if (inGame && !resting && !event.repeat) {
        if (run.voyage?.rehookUntil) {
          if (run.motion >= run.voyage.landingAt!) {
            const fish = run.fish[0]
            const dx = hasRehookDecoy(run) && run.voyage.rehookPickReal === false ? twinDecoyX(run, fish) - fish.x : 0
            const rect = canvas.current?.getBoundingClientRect()
            const unit = rect && rect.width > 0 ? (fishingWidth / rect.width) * fishingSpriteScale(rect.width, rect.height) : 1.75
            const hooked = tapBoss(run, dx, 0, unit)
            if (hooked) {
              onSound('cast')
              if (!useSwitch) vibrate(16)
            } else if (run.lastOutcomeAt === run.motion) {
              onSound('miss')
            }
            setView(hud(run))
            drawNowRef.current?.()
          }
          return
        }
        press('keyboard')
      }
    }
  })

  const releaseInput = useEffectEvent((event: Event) => {
    if (event instanceof KeyboardEvent) {
      if (event.code !== 'Space') return
      keyBlockedRef.current = false
      awaitFingerLiftRef.current = false
      if (holding.current !== 'keyboard') return
    } else {
      awaitFingerLiftRef.current = false
    }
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
    const light = run.stage && !reduced && !fallback2d ? createPondLight(run.spot) : null
    if (!backdrop.current) {
      backdrop.current = document.createElement('canvas')
      makeFishingBackdrop(backdrop.current)
    }
    const background = backdrop.current
    const sprites = new Image()
    sprites.src = spritesUrl
    const coastAtlas = run.voyage ? bakeCoast(run.voyage) : null
    const art = { light: makeFishingLight(), shore: new Image(), sea: new Image(), fish: new Image() }
    const phase5a = run.voyage ? createPhase5aArt(() => draw()) : null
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
      const lang = currentFishingLang()
      if (run.stage) syncHudDom(adventureHudSnapshot(run, lang))
      const shore = activeArt().shore
      if (light && reflected !== shore && ('naturalWidth' in shore ? shore.naturalWidth : shore.width)) {
        reflectShore(light, shore, skyScale)
        reflected = shore
      }
      drawFishing(ctx, background, run, reduced, skyScale, heightScale,
        sprites.naturalWidth ? sprites : null, spriteUnit, activeArt(), shoreLift, pixelUnit, light, inkLayer, cleared.current, selected.current || run.voyage ? lagoon.current : null, coastAtlas, lagoon.current?.atlas, lang === 'vi', phase5a)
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
    let previous: HudState = hud(run)
    drawNowRef.current = draw
    resetClockRef.current = () => { last = undefined }
    let nextClick = 0
    let lastBeat = -1
    let thunder = -1
    let landed = fishLanded(run)
    let previousFeedback = run.feedbackAt
    function frame(at: number) {
      if (lifecycle.hidden) return
      if (frozen.current || menuOpen() || (run.endless && endlessRef.current && (
        endlessRef.current.transitionMs > 0 ||
        endlessRef.current.resumeDelayMs > 0 ||
        endlessRef.current.phase === 'rest' ||
        Boolean(endlessRef.current.stopReason)
      ))) {
        last = undefined
        handle = requestAnimationFrame(frame)
        return
      }
      if (!run.inkLeft) cleared.current = null
      // Slow the entire boss rhythm together, preserving stage budgets and grading.
      stepFishingFrame(run, clampFrameDelta(last === undefined ? 0 : at - last))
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
        const arcadeReward = grantsArcadeProgress(run)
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
        else if (caught === 'armor') onSound('armor')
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
        onSound('ink')
        vibrate(50)
      }
      const nextHud = hud(run)
      if (previous.warning !== bossWarning(run) || previous.redLeft !== releasePercent(run) || previous.grade !== run.releaseGrade || previous.strained !== run.strained ||
        previous.left !== run.slots[0] || previous.right !== run.slots[1] || previous.magnet !== run.magnetCasts ||
        previous.ice !== secondsLeft(run.iceUntil, run.motion) || previous.turbo !== secondsLeft(run.turboUntil, run.motion) ||
        previous.freeze !== secondsLeft(run.pauseUntil, run.motion) || previous.rehook !== rehookSeconds(run) || (cue && run.voyage && previous.heat !== Math.round(run.voyage.heat)) ||
        previous.remaining !== toolRemaining(run) || previous.deadline !== rescuePercent(run) || previous.shield !== run.shield || previous.ink !== (run.inkLeft > 0) || previous.blocked !== (run.motion - run.blockedAt < 1800) ||
        previous.event !== run.event || previous.eventTime !== eventSeconds(run) || previous.frenzy !== frenzy || previous.impact !== hitWater(run) || previous.stealing !== stealingRod(run) ||
        (cue && (previous.pull !== fishingMeterPercent(run) || previous.beat !== run.beats + 1)) || previous.cleanBeats !== run.cleanBeats || previous.giant !== giantAvailable(run) || previous.cue !== cue || previous.slips !== run.slips || previous.anchor !== run.anchor || previous.phase !== run.phase || previous.score !== run.score || previous.time !== time || previous.feedback !== feedback ||
        advChanged(previous.adv, nextHud.adv)) {
        previous = nextHud
        setView(previous)
      }
      if (run.phase === 'done') {
        if (settled.current === run) return
        settled.current = run
        if (run.endless && endlessRef.current) {
          const curLang = currentFishingLang()
          const te = copyFor[curLang].endless
          const { next, pointsAdded, lostHeart } = settleEndlessPhase(
            endlessRef.current,
            run,
            progressRef.current,
            equipped.count,
          )
          if (holding.current !== null || keyBlockedRef.current) {
            awaitFingerLiftRef.current = true
          }
          release()
          run.held = false
          endlessRef.current = next
          setEndlessState(next)
          setEndlessBanner(pointsAdded > 0 ? te.phaseCleared(pointsAdded) : lostHeart ? te.phaseFailedHeart : '')
          if (next.stopReason) {
            finalizeEndlessRun(next)
          } else {
            onSound(pointsAdded > 0 ? 'clear' : 'miss')
            if (pointsAdded > 0) vibrate([18, 45, 30])
          }
          return
        }
        const today = localDay(new Date())
        const previousBook = readJournal(fishingStore.read().journal)
        const journal = finishTrip(previousBook, run, today)
        if (run.stage) {
          const saved = fishingStore.read()
          const pond = (saved.pond ?? emptyBadges).slice()
          const prevStars = pond[run.stage - 1] ?? 0
          const earnedStars = pondStars(run)
          const nextOutcome = resolveAdventureOutcome(saved, { stage: run.stage, stars: earnedStars, prevStars })
          pond[run.stage - 1] = Math.max(prevStars, earnedStars)
          setBadges(pond)
          setRetention(prev => ({
            ...prev,
            winStreak: nextOutcome.winStreak,
            failStage: nextOutcome.failStage,
            failStreak: nextOutcome.failStreak,
          }))
          fishingStore.update({
            journal,
            pond,
            rodProgress: rodProgress(pond, saved.rodProgress),
            route100: true,
            winStreak: nextOutcome.winStreak,
            failStage: nextOutcome.failStage,
            failStreak: nextOutcome.failStreak,
          })
          if (!run.bossLanded) onSound(earnedStars ? 'clear' : 'timeout')
          if (earnedStars) vibrate([18, 45, 30])
        } else fishingStore.update({ journal, best: Math.max(readBest(), run.score) })
        setTrophy(run.bossLanded ? trophyPortrait(lagoon.current, run) : '')
        setDay(today)
        setBook(journal)
        const before = objectives(previousBook, today, run.spot)
        const after = objectives(journal, today, run.spot)
        const earned = after.filter((task, i) => task.done && !before[i].done).length
        setReward([
          stageNumber(run.stage) === route.length && run.bossLanded && !badges[run.stage - 1] && 'All ' + areas.length + ' chapters cleared!',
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
      drawNowRef.current = null
      resetClockRef.current = null
      light?.gl.deleteTexture(light.texture)
      light?.gl.deleteProgram(light.program)
      light?.gl.getExtension('WEBGL_lose_context')?.loseContext()
      disposed = true
      observer.disconnect()
      for (const image of images) image.removeEventListener('load', draw)
      if (phase5a) disposePhase5aArt(phase5a, draw)
      lifecycle.removeEventListener('visibilitychange', visibility)
    }
  }, [run, reduced, onSound, preview, lifecycle, fallback2d])

  useEffect(() => {
    if (!inGame || resting) menu.current?.querySelector<HTMLButtonElement>('.catch-home .primary, .pond-regions button:enabled, .journal-nav [aria-pressed=true], .fishing-controls .primary')?.focus({ preventScroll: true })
    else if (view.phase === 'done') retryButton.current?.focus({ preventScroll: true })
    else castButton.current?.focus({ preventScroll: true })
  }, [view.phase, resting, screen, collection])

  function cast() {
    if (frozen.current || !inGame || lifecycle.hidden || awaitFingerLiftRef.current) return
    const es = endlessRef.current
    if (es && (es.transitionMs > 0 || es.resumeDelayMs > 0 || es.phase === 'rest' || es.stopReason)) return
    if (!recall(run) && !castFishing(run)) return
    setView(hud(run))
    syncHudDom()
    onSound('cast')
    if (!useSwitch) vibrate(8)
  }

  const finalizeEndlessRun = useEffectEvent((sess: EndlessSession) => {
    const savedBest = fishingStore.read().endlessBest
    const { nextBest, isNewPersonal, isNewWeekly } = recordEndlessRunBest(savedBest, {
      score: sess.score,
      wave: sess.wave,
      bosses: sess.bossesDefeated,
      weekCode: sess.weekCode,
      rodId: sess.rodId,
    })
    setEndlessBest(nextBest)
    fishingStore.update({ endlessBest: nextBest })
    setEndlessResultMeta({
      isNewPersonal,
      isNewWeekly,
      stopReason: sess.stopReason ?? 'ended',
    })
    onSound(sess.score > 0 ? 'clear' : 'timeout')
  })

  function startEndlessRun(weekCode: string, rodId: number) {
    if (!isEndlessUnlocked(badges)) return
    const safeRod = rodIndex(rodId, equipped.count)
    setLastEndlessRod(safeRod)
    const savedBest = fishingStore.read().endlessBest
    const sess = createEndlessSession(
      weekCode,
      safeRod,
      savedBest?.personal,
      weeklyBestForCode(savedBest, weekCode),
    )
    const firstRun = buildEndlessPhaseRun(sess, progressRef.current, equipped.count, run.waterScale)
    settled.current = null
    awaitFingerLiftRef.current = false
    endlessRef.current = sess
    setEndlessState(sess)
    setEndlessResultMeta(null)
    setEndlessPauseConfirm(false)
    setEndlessBanner('')
    setEndlessPrep(null)
    frozen.current = false
    setResting(false)
    cleared.current = null
    release()
    setJournalPage(null)
    setScreen('play')
    setRun(firstRun)
    setView(hud(firstRun))
  }

  const handleEndlessRestChoice = useEffectEvent((choice: EndlessRestChoice) => {
    const cur = endlessRef.current
    if (!cur || cur.phase !== 'rest' || cur.restChoiceMade || cur.stopReason || cur.hearts <= 0) return
    const nextSess = resolveEndlessRest(cur, choice, progressRef.current, equipped.count)
    if (nextSess === cur) return
    if (holding.current !== null || keyBlockedRef.current) {
      awaitFingerLiftRef.current = true
    }
    release()
    endlessRef.current = nextSess
    setEndlessState(nextSess)
    setEndlessBanner('')
    if (choice !== 'timeout') onSound('clean')
  })

  function handleEndEndlessConfirm() {
    const cur = endlessRef.current
    if (!cur || cur.stopReason) return
    const finished = endEndlessRun(cur)
    endlessRef.current = finished
    setEndlessState(finished)
    setEndlessPauseConfirm(false)
    frozen.current = false
    setResting(false)
    release()
    run.held = false
    run.phase = 'done'
    settled.current = run
    finalizeEndlessRun(finished)
    setView(hud(run))
  }

  function retryEndless() {
    const cur = endlessRef.current
    if (!cur) return
    const nowWeek = isoWeekInfo(Date.now()).weekCode
    if (nowWeek !== cur.weekCode) {
      const te = copyFor[currentFishingLang()].endless
      setEndlessPrep({ notice: te.weekRolledOver })
      return
    }
    startEndlessRun(nowWeek, cur.rodId)
  }

  const endlessTimerActive = Boolean(
    inGame &&
    !resting &&
    !suspended &&
    !endlessPrep &&
    endlessState &&
    !endlessState.stopReason &&
    (endlessState.transitionMs > 0 || endlessState.resumeDelayMs > 0 || endlessState.phase === 'rest'),
  )

  useEffect(() => {
    if (!endlessTimerActive) return
    let raf = 0
    let lastAt: number | undefined
    function tick(now: number) {
      const dt = lastAt === undefined ? 0 : Math.min(50, Math.max(0, now - lastAt))
      lastAt = now
      const cur = endlessRef.current
      if (!cur || cur.stopReason) return

      if (cur.resumeDelayMs > 0) {
        const nextDelay = Math.max(0, cur.resumeDelayMs - dt)
        const prevSec = Math.ceil(cur.resumeDelayMs / 1000)
        const nextSec = Math.ceil(nextDelay / 1000)
        const nextSess = { ...cur, resumeDelayMs: nextDelay }
        endlessRef.current = nextSess
        if (nextDelay === 0) {
          setEndlessState(nextSess)
          resetClockRef.current?.()
        } else if (nextSec !== prevSec) {
          setEndlessState(nextSess)
        }
        raf = requestAnimationFrame(tick)
        return
      }

      if (cur.transitionMs > 0) {
        const nextTrans = Math.max(0, cur.transitionMs - dt)
        const nextSess = { ...cur, transitionMs: nextTrans }
        endlessRef.current = nextSess
        if (nextTrans === 0) {
          const nextRun = buildEndlessPhaseRun(nextSess, progressRef.current, equipped.count, run.waterScale)
          settled.current = null
          setEndlessBanner('')
          setEndlessState(nextSess)
          setRun(nextRun)
          setView(hud(nextRun))
          return
        }
        raf = requestAnimationFrame(tick)
        return
      }

      if (cur.phase === 'rest') {
        const nextLeft = Math.max(0, cur.restLeftMs - dt)
        if (nextLeft <= 0) {
          handleEndlessRestChoice('timeout')
          return
        }
        const prevBucket = Math.floor(cur.restLeftMs / 100)
        const nextBucket = Math.floor(nextLeft / 100)
        const nextSess = { ...cur, restLeftMs: nextLeft }
        endlessRef.current = nextSess
        if (nextBucket !== prevBucket) {
          setEndlessState(nextSess)
        }
        raf = requestAnimationFrame(tick)
      }
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [endlessTimerActive, equipped.count, run.waterScale])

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
    onSound('clean')
    setCoachRod(undefined)
    edit(false)
    if (!run.started && run.stage && !run.endless) {
      const next = pondRun(run.seed, progressRef.current, run.stage, gear(equipped.count, rodSkin), {
        winStreak: retention.winStreak,
        assist: run.assistActive,
      })
      setRun(next)
      setView(hud(next))
    }
  }

  function toggleAssist() {
    const nextEnabled = !retention.assistEnabled
    const nextRet = { ...retention, assistEnabled: nextEnabled }
    setRetention(nextRet)
    fishingStore.update({ assistEnabled: nextEnabled })
    if (run.stage && ((retention.failStage === run.stage && retention.failStreak >= ASSIST_FAIL_THRESHOLD) || run.assistActive)) {
      setRunAssist(run, nextEnabled)
      setView(hud(run))
      syncHudDom()
      drawNowRef.current?.()
    }
    if (!resting) castButton.current?.focus({ preventScroll: true })
  }

  function selectStage(index: number, showMenu = false) {
    settled.current = null
    awaitFingerLiftRef.current = false
    endlessRef.current = null
    setEndlessState(null)
    setEndlessResultMeta(null)
    setEndlessPauseConfirm(false)
    setEndlessBanner('')
    dockReaction.current = takeFestivalReturn(run) ?? dockReaction.current
    setScreen(showMenu ? 'map' : 'play')
    frozen.current = false
    setResting(false)
    cleared.current = null
    release()
    setJournalPage(null)
    setBest(readBest())
    let nextRet = readRetentionState(fishingStore.read())
    if (!showMenu && index > 0) {
      const reset = clearFailStreakForStageChange(nextRet, index)
      if (reset) {
        nextRet = { ...nextRet, ...reset }
        setRetention(nextRet)
        fishingStore.update(reset)
      }
    }
    const next = index
      ? pondRun(Math.floor(Math.random() * 2 ** 32), progressRef.current, index, equipped, {
          winStreak: nextRet.winStreak,
          assist: !showMenu && isAssistEligible(nextRet, index),
        })
      : newRun(progressRef.current)
    setRun(next)
    setView(hud(next))
  }

  function goHome() {
    selectStage(nextAdventure(badges, legacyBadges))
    setScreen('home')
  }

  function retry(forceNewWeather = false) {
    dockReaction.current = takeFestivalReturn(run) ?? dockReaction.current
    release()
    setBest(Math.max(best, run.score))
    setJournalPage(null)
    const next = newRun(progressRef.current, run, forceNewWeather)
    setRun(next)
    setView(hud(next))
  }

  const tasks = stage ? [] : objectives(book, day, run.spot)
  const daily = objectives(book, day)
  const goal = tasks.find(task => !task.done)?.text ?? 'Mastered ★★★'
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
  const uiLang = stage ? currentFishingLang() : 'en'
  const ui = adventureUiLabels(uiLang)
  const stageProgress = stage && (stage.boss ? view.cleanBeats + '/' + pulls + (uiLang === 'vi' ? ' nhịp sạch' : ' clean pulls')
    : stage.goal + ' · ' + pondCount(run) + '/' + stage.target)
  const bossWin = stars > 0 && run.bossLanded
  const starRow = <span className="catch-stars" aria-label={stars + ' of 3 stars'}>
    {starGoals.map((goal, i) => <span key={goal} data-earned={i < stars}>★</span>)}
  </span>
  const missed = run.missSide ? 'Missed ' + (run.missSide > 0 ? 'right' : 'left') : 'Missed'
  const precisionGoal = precisionStars(run.stage)
  const starHint = stage && <small>★★ {starTime(run, 2)}s {uiLang === 'vi' ? 'còn lại' : 'left'} · ★★★ {starTime(run, 3)}s {uiLang === 'vi' ? 'còn lại' : 'left'}{run.voyage ? (uiLang === 'vi' ? ' không mắc lỗi' : ' with no mistakes') : stage.boss && (uiLang === 'vi' ? ' không tuột dây' : ' with no slips')}
    {!!precisionGoal && <> {uiLang === 'vi' ? 'hoặc' : 'or'} ★★ + {run.perfects}/{precisionGoal} {uiLang === 'vi' ? 'Chuẩn' : 'Perfect'}</>}</small>
  const needsLine = view.cleanBeats >= pulls && run.pulled < fishingPullGoal(run)
  const lesson = view.cue === 'bite' ? (view.beat === 1 ? 'Hold on green. Let go on red.' : 'Clean pull! One more to go.')
    : view.cue === 'release' ? 'Let go now!' : 'Hold to fill the bar'
  const rescue = view.phase === 'rescue'
  const tugHint = 'Tap ×' + (required - view.tugs)
  const bossRetry = view.beat - 1 > view.cleanBeats || view.slips || view.strained
  const result = stage && view.cue === 'release' ? view.strained ? 'Release earlier!' : view.grade === 'short' ? 'Hold longer!'
    : view.grade === 'perfect' ? 'Perfect!' : view.grade === 'good' ? 'Good!' : '' : ''
  const action = result || (view.warning ? (stage?.boss ? 'KEEP HOLDING' : 'Get ready') : rescue ? (view.stealing ? 'Get ready!' : view.tugs === required ? 'Rod recovered!' : tugHint)
    : view.cue === 'bite' ? stage ? (view.cleanBeats === 2 && run.voyage?.coast.rehook ? 'Hooked! Hold on green' : 'Hold on green') : (view.beat === 1 ? 'Big fish!' : 'Nice pull!')
    : view.cue === 'release' ? 'RELEASE'
    : stage ? 'HOLD' : 'Hold')
  const v = run.voyage
  const rehookHint = view.rehook < 0 ? 'DIVING!' : 'TAP THE BOSS! · ' + view.rehook + 's'
  const bossMistake = v?.mistake === 'rehook' ? (uiLang === 'vi' ? 'Quá chậm! −1 nhịp · Thả lại' : 'Too slow! −1 pull · Cast again')
    : v?.mistake === 'short' ? (uiLang === 'vi' ? 'Nhịp ngắn · Kéo đầy vòng xanh' : 'Short pull · Fill the green ring')
    : v?.mistake === 'claw' ? (uiLang === 'vi' ? 'Càng kẹp mất 1 nhịp · Nhả khi đỏ' : 'Claw took a pull · Lift on red')
    : v?.mistake === 'late' || run.slips ? (uiLang === 'vi' ? 'Nhả trễ · Nhả khi đỏ' : 'Late release · Lift on red') : ''
  const missionHint = !v ? ''
    : run.stage === 38 ? (v.marked ? (uiLang === 'vi' ? 'Cổng băng mở · Bắt cá được đánh dấu' : 'Ice gate open · Catch the marked fish') : (uiLang === 'vi' ? 'Móc cầu tan băng để mở cổng' : 'Hook an orb to melt a gate'))
    : run.stage === 50 ? (v.marked ? (uiLang === 'vi' ? 'Rương mở · Bắt cá được đánh dấu' : 'Chest open · Catch the marked fish') : (uiLang === 'vi' ? 'Móc chìa khóa để mở rương' : 'Hook a key to open a chest'))
    : run.stage === 66 && view.remaining > 0 && view.remaining <= 2 ? 'Pearl fading · Aim for green'
    : run.stage === 62 && view.remaining ? 'This pin · ' + (v.progress - (v.pinStart ?? 0)) + ' caught'
    : run.stage === 71 && v.side ? (v.side === 1 ? 'Next · Right bank' : 'Next · Left bank')
    : run.stage === 74 ? (view.remaining ? (v.firstCatch ? 'One more · Catch a different fish' : 'Catch two fish in the light') : 'Hook a pearl to light the water')
    : run.stage === 75 ? 'Follow the crescent · Circle marks next'
    : run.stage === 78 ? (v.marked ? 'Chest open · Catch the marked fish' : 'Hook a key to open a chest')
    : run.stage === 79 ? v.progress % 2 ? 'Catch II · First fish saved' : 'Catch I first, then II'
    : run.stage === 82 ? (view.remaining ? (v.gates[0] > run.motion ? 'Catch beyond the left gate' : 'Catch beyond the right gate') : 'Hook an orb to open a gate')
    : run.stage === 86 ? (view.remaining ? 'Peak pinned · Catch a fish' : 'Wait for the gold ring on the pin')
    : run.stage === 87 ? 'Left ' + v.side + '/2 · Right ' + (v.progress - v.side) + '/2'
    : run.stage === 98 ? (view.remaining ? 'Cast' : 'Get Sinker') + ' · Rise ' + v.side + '/2 · Fall ' + (v.progress - v.side) + '/2'
    : run.stage === 67 && v.progress ? 'First streak saved · ' + run.combo + '/3' : ''
  const message = view.rehook ? rehookHint
    : view.stealing ? stage ? '5 taps in 2.5s or lose 3s. Dodge ink in 1.8s.' : 'Rod thief! Get ready to tap.'
    : stage?.boss && (view.phase === 'splash' || view.feedback === 'splash') ? 'Boss escaped! · Release earlier'
    : view.feedback === 'splash' || view.phase === 'splash' ? (view.impact ? 'The fish caught YOU! Release on red.' : 'Losing balance…')
    : stage && rescue ? (view.tugs === required ? 'Rod recovered!'
      : view.deadline <= 100 * (rescueMs - dodgeMs) / rescueMs ? 'Ink incoming! Finish to save 3s' : 'Tap fast to dodge the ink')
    : rescue ? (view.tugs === required ? 'Rod recovered!' : run.feedback === 'crab' ? 'Tap to shake off the crab' : 'Rod thief! ' + tugHint + ' to recover')
    : view.guide ? lesson : view.cue === 'bite' ? stage ? stage.name + ' on the line!' : `${catchTypes[run.caught!.kind].label} on the line!`
    : view.phase === 'land' ? 'Pull complete · bringing it up!'
    : result ? 'Wait for green' : view.warning ? 'Keep holding until red'
    : view.cue === 'release' ? 'Line under strain · let go!'
    : view.cue === 'pull' ? (needsLine ? 'Hold longer · more line needed' : 'Hold through the calm')
    : view.feedback === 'power' ? !run.pickup || run.pickup === 'extraTime' ? 'Extra Time · +5s'
      : 'Tap ' + powers[run.pickup].name + ' · ' + powers[run.pickup].hint
    : view.blocked ? 'Shield saved you!'
    : view.ink ? run.tugs < 5 && stage ? 'Too slow! −3s · Swipe to clear ink' : 'Inked! Swipe to clear'
    : view.feedback === 'decoy' ? 'Striped fish · aim for seahorses'
    : view.feedback === 'sting' ? 'Jellyfish sting · −1.5s'
    : missionHint && view.phase === 'aim' && view.feedback !== 'bomb' && view.feedback !== 'can' && view.feedback !== 'tire' ? missionHint
    : view.feedback === 'tool' && run.stage === 30 ? 'Current stopped · catch seahorses!'
    : view.feedback === 'tool' ? tools[stage.tool!][1] + '!'
    : view.feedback === 'minnow' && stage?.coast?.species === 'Jellyfish' ? 'Photo captured!'
    : view.feedback === 'minnow' && stage?.coast ? (run.perfect ? 'Perfect +1s · ' : '') + stage.coast.species
    : view.feedback === 'miss' && run.voyage?.saved && run.combo ? 'Lucky Knot saved your streak!'
    : view.feedback === 'bomb' ? stage ? 'BOOM! −4s' : 'BOOM! −3s'
    : view.feedback === 'shield' ? stage ? 'Shield ready · blocks one bomb or thief' : 'Shield ready · blocks one bomb or ink'
    : view.feedback && run.perfect && view.phase === 'aim' ? 'Perfect catch! +1s'
    : stage && view.feedback === 'miss' && stage.metric === 'combo' ? 'Chain reset · ' + missed
    : stage && view.frenzy && view.phase === 'aim' ? 'Fast reel · ' + view.frenzy + 's'
    : view.feedback === 'can' ? 'Rusty can · −1s'
    : view.feedback === 'tire' ? 'Old tire · slow pull'
    : view.phase === 'reel' && !run.caught ? stage ? 'Returning…' : missed
    : stage?.boss && view.feedback === 'escaped' ? (v?.mistake === 'rehook' ? bossMistake : 'Boss escaped! · ' + (bossMistake || 'Hold longer'))
    : view.feedback === 'escaped' ? (view.cleanBeats < pulls ? 'Fish escaped · need ' + pulls + ' clean pulls' : 'Fish escaped · reel in more line')
    : view.feedback === 'chest' ? 'Treasure found · +200 pts'
    : view.feedback === 'clock' ? 'Time fish · +5 seconds'
    : view.feedback === 'crab' ? 'Crab released!'
    : view.phase === 'reel' && run.puffed ? 'Inflated puffer · Slow reel'
    : view.feedback === 'octopus' ? ''
    : view.feedback === 'lid' ? 'The chef caught the pot lid!'
    : view.feedback === 'pearl' ? `Sunset pearl · ${run.lastSize} cm`
    : view.feedback === 'miss' ? (view.phase === 'cast' ? '' : missed)
    : view.feedback === 'boot' ? 'Old boot · slow pull'
    : stage?.boss && (view.phase === 'celebrate' || (view.phase === 'done' && run.bossLanded) || (view.feedback && isGiant(view.feedback))) ? bossCelebrationText(stage.name)
    : view.feedback === 'whale' ? 'The whale returned the crane · photo saved!'
    : view.feedback === 'armor' ? 'Armor deflected!'
    : view.feedback ? `${catchTypes[view.feedback].label} · ${run.lastSize} cm`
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
    if (awaitFingerLiftRef.current) return
    const es = endlessRef.current
    if (es && (es.transitionMs > 0 || es.resumeDelayMs > 0 || es.phase === 'rest' || es.stopReason)) return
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
      const hooked = tapBoss(run, (event.clientX - rect.left) * pixel - fish.x,
        (event.clientY - rect.top - 68) * pixel - projectY(fish.y, sky, run.waterScale),
        pixel * fishingSpriteScale(rect.width, rect.height))
      if (hooked) {
        setView(hud(run))
        drawNowRef.current?.()
        onSound('cast')
        if (!useSwitch) vibrate(16)
      } else if (run.lastOutcomeAt === run.motion) {
        setView(hud(run))
        drawNowRef.current?.()
        onSound('miss')
      }
      return
    }
    press(event.pointerId)
    drawNowRef.current?.()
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

  function commandPointerDown(event: React.PointerEvent<HTMLElement>) {
    if (!event.isPrimary || event.button !== 0) return
    if (frozen.current || lifecycle.hidden || !inGame || !canCommandBarAct(run) || awaitFingerLiftRef.current) return
    const es = endlessRef.current
    if (es && (es.transitionMs > 0 || es.resumeDelayMs > 0 || es.phase === 'rest' || es.stopReason)) return
    event.preventDefault()
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'NotFoundError')) throw error
    }
    onSound('unlock')
    castButton.current?.focus({ preventScroll: true })
    press(event.pointerId)
    drawNowRef.current?.()
  }

  function pointerRelease(event: React.PointerEvent<HTMLElement>) {
    awaitFingerLiftRef.current = false
    if (wipe.current.id === event.pointerId) {
      wipe.current.id = -1
      if (event.type === 'pointerup' && !wipe.current.moved && (run.phase === 'aim' || run.phase === 'cast')) cast()
    }
    if (holding.current === event.pointerId) {
      release()
      drawNowRef.current?.()
    }
  }

  const beforeCast = inGame && !view.started
  const isEndless = Boolean(run.endless && endlessState)
  const endlessEnded = Boolean(isEndless && endlessState?.stopReason)
  const endlessInRest = Boolean(isEndless && endlessState?.phase === 'rest' && !endlessEnded && endlessState.transitionMs === 0)
  const endlessBusy = Boolean(isEndless && endlessState && (endlessState.transitionMs > 0 || endlessState.resumeDelayMs > 0 || endlessInRest || endlessEnded))
  const activeGear = isEndless && endlessState ? gear(equipped.count, endlessState.rodId) : equipped
  const adv = stage ? view.adv : null
  const adventurePlay = Boolean(stage && inGame && (!done || (isEndless && !endlessEnded)) && !resting && !endlessEnded)
  const assistEligibleHere = Boolean(stage && !isEndless && retention.failStage === run.stage && retention.failStreak >= ASSIST_FAIL_THRESHOLD)
  const showPreCastAssist = Boolean(adventurePlay && beforeCast && !isEndless && (assistEligibleHere || run.assistActive))
  const coach = done && stage && !isEndless && !stars ? nearMissCoach(run, equipped.count, equipped.rodId, uiLang) : null
  const tideInfo = stage && !isEndless && retention.winStreak > 0 ? tideStreakInfo(retention.winStreak, uiLang) : null
  const rodShortName = adventureRodLabel(activeGear.rodId, uiLang)
  const hasRodEffects = Boolean(view.shield || view.magnet > 0 || view.ice > 0 || view.turbo > 0 || view.freeze > 0 ||
    (stage?.tool && (view.remaining > 0 || run.stage === 30)))
  const castLabel = adv ? adv.ariaLabel
    : view.rehook ? rehookHint : rescue || view.cue ? action : view.phase === 'cast' && stage ? 'Tap to recall'
    : view.phase !== 'aim' ? 'Fishing line in use' : view.started ? 'Tap to cast' : 'Tap to start & cast'
  const showVoxel = voxel && artStatus === 'ready'
  const waterInput = {
    onPointerDown: pointerDown, onPointerMove: pointerMove, onPointerUp: pointerRelease,
    onPointerCancel: pointerRelease, onLostPointerCapture: pointerRelease,
  }
  const dailyHint = done && !isEndless && <small>Daily · {daily.find(task => !task.done)?.text ?? 'Complete ✓'}</small>
  const disabled = (done && !isEndless) || resting || !inGame || endlessBusy
  const te = copyFor[uiLang].endless
  const currentWeek = isoWeekInfo(Date.now()).weekCode
  const currentWeeklyScore = weeklyBestForCode(endlessBest, currentWeek)?.score ?? null
  const endlessPhaseNum = !endlessState ? 1 : endlessState.phase === 'build' ? 1 : endlessState.phase === 'peak' ? 2 : endlessState.phase === 'ease' ? 3 : 4
  const endlessRecoverOpen = Boolean(endlessState && canRecoverHeart(endlessState))
  const endlessRefillPower = endlessState ? refillPowerForNextBuild(endlessState, progressRef.current, equipped.count, endlessState.slots) : null
  const endlessRefillOpen = Boolean(endlessState && canRefillSlot(endlessState, progressRef.current, equipped.count))
  const rodSlotNode = adventurePlay && <div className="catch-rod-slot" data-rod-id={activeGear.rodId} data-claw-guard={Boolean(adv?.clawGuard)}>
    {adv?.clawGuard && <span className="catch-claw-guard"
      aria-label={uiLang === 'vi' ? 'Bảo hiểm Claw Machine đang bật' : 'Claw Machine guard active'}
      title={uiLang === 'vi' ? 'Bảo hiểm Claw Machine đang bật' : 'Claw Machine guard active'}>🛡️</span>}
    {beforeCast && !isEndless ? <button type="button" className="view-button catch-rod-btn" aria-label={activeGear.rod} onClick={() => edit(true)}>
      <GearIcon cell={activeGear.rodCell} atlas={atlas} fallback="🎣" />
      <span className="catch-rod-name">{rodShortName}</span>
    </button> : hasRehookDecoy(run) && adv && adv.rehook > 0 ? <button type="button" className="view-button catch-rod-btn catch-target-switch"
      aria-label={adventureSwitchTargetLabel(adv.lang)}
      onClick={() => {
        if (!run.voyage) return
        run.voyage.rehookPickReal = !(run.voyage.rehookPickReal ?? true)
        setView(hud(run))
        drawNowRef.current?.()
        castButton.current?.focus({ preventScroll: true })
      }}>
      <span>{adv.rehookPickReal ? '◆' : '◇'}</span>
      <span className="catch-rod-name">{adventureSwitchTargetLabel(adv.lang)}</span>
    </button> : <div className="catch-rod-locked" aria-label={activeGear.rod}>
      <GearIcon cell={activeGear.rodCell} atlas={atlas} fallback="🎣" />
      {!hasRodEffects && <span className="catch-rod-name">{rodShortName}</span>}
      <span className="catch-rod-effects">
        {adv?.assistActive && <span className="catch-assist-chip" aria-label={uiLang === 'vi' ? 'Trợ lực tối đa 2 sao' : 'Assist max 2 stars'}>2★</span>}
        {view.shield && <span aria-label={ui.shieldReady}>🛡️</span>}
        {view.magnet > 0 && <span>🧲×{view.magnet}</span>}
        {view.ice > 0 && <span>❄️{view.ice}s</span>}
        {view.turbo > 0 && <span>⚡{view.turbo}s</span>}
        {view.freeze > 0 && <span>⏸️{view.freeze}s</span>}
        {stage?.tool && (view.remaining > 0 || run.stage === 30) && <span>{run.stage === 30 ? `${run.voyage!.pins}📌` : `${view.remaining}${tools[stage.tool][2] > 10 ? 's' : '×'}`}</span>}
      </span>
    </div>}
  </div>
  return <section inert={suspended} ref={menu} className="fishing" data-screen={collection ? 'journal' : screen} data-adventure={Boolean(stage && inGame)} data-adventure-play={adventurePlay} data-endless={isEndless || undefined} data-assist-banner={showPreCastAssist || undefined} data-resting={resting} data-voxel={showVoxel} data-reduced={reduced} role="dialog" aria-modal="true" aria-labelledby="fishing-title">
    {rodSlotNode}
    <header className="fishing-header">
      <h1 id="fishing-title">{collection ? 'Fishing Journal' : choosing ? 'Adventure' : home ? 'Sunset Catch' : isEndless ? te.title : stage ? regionName : 'Arcade'}</h1>
      {(home || choosing) && !collection && <button className="view-button rod-summary" onClick={() => edit(true)}>
        <GearIcon cell={equipped.rodCell} atlas={atlas} fallback="🎣"/> Rods
      </button>}
      <button type="button" className="view-button fishing-audio" aria-label={stage ? ui.sound : 'Sound'} aria-pressed={!muted}
        title={stage ? (muted ? ui.unmute : ui.mute) : (muted ? 'Unmute sound' : 'Mute sound')} onClick={() => {
          onToggleAudio()
          if (muted) onSound('unlock')
        }}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor" />
          {muted ? <path d="m16 10 5 5m0-5-5 5" /> : <path d="M16 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12" />}
        </svg>
      </button>
      {collection ? <button className="view-button" onClick={() => setJournalPage(null)}>Back</button>
        : home ? onClose && <button className="view-button" onClick={close} aria-label="Back to Dock">Dock</button>
        : beforeCast && stage && !isEndless ? <button className="view-button catch-map-btn" onClick={() => setScreen('map')}>{ui.map}</button>
        : inGame && !resting && ((isEndless && !endlessEnded) || (view.started && !done)) ? <button className="view-button catch-pause-btn" aria-label={stage ? ui.pause : 'Pause'} onClick={togglePause}>{adventurePlay ? 'Ⅱ' : 'Pause'}</button>
        : <button className="view-button" onClick={goHome}>Home</button>}
    </header>
    <div className="fishing-scene">
      <button ref={castButton} aria-hidden={disabled} type="button" className="fishing-water" aria-label={castLabel}
        disabled={disabled}
        aria-disabled={adv ? !adv.canAct : (view.phase !== 'aim' && !(stage && view.phase === 'cast') && view.phase !== 'fight' && (!rescue || view.stealing || view.tugs === required))}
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
      {home && !collection && <FishingHome badges={badges} legacyBadges={legacyBadges} play={selectStage} openMap={() => setScreen('map')}
        journal={setJournalPage} daily={daily.filter(task => task.done).length} winStreak={retention.winStreak}
        endlessWeeklyScore={currentWeeklyScore} onOpenEndless={() => setEndlessPrep({})} />}
      {choosing && <FishingMap badges={badges} legacyBadges={legacyBadges} play={selectStage} stage={run.stage}
        winStreak={retention.winStreak} assistEnabled={retention.assistEnabled} onToggleAssist={toggleAssist}
        endlessWeeklyScore={currentWeeklyScore} onOpenEndless={() => setEndlessPrep({})} />}
      {((!done && inGame && !resting) || (isEndless && !endlessEnded && inGame && !resting)) && <>
        {isEndless && endlessState ? (
          <div className="catch-hud endless-hud" data-endless="true" data-phase={endlessState.phase}>
            <div className="endless-hud-row1">
              <span className="endless-wave" aria-label={te.wave(endlessState.wave)}>
                <span className="endless-full-label">{te.wave(endlessState.wave)}</span>
                <span className="endless-compact-label">{te.waveCompact(endlessState.wave)}</span>
              </span>
              <span className="endless-score" aria-label={te.scoreAria(endlessState.score)}>
                <span className="endless-full-label">{te.score(endlessState.score)}</span>
                <span className="endless-compact-label">★ {formatEndlessScoreCompact(endlessState.score)}</span>
                {(endlessState.beatPersonal || endlessState.beatWeekly) && <em className="endless-hud-new">{te.newRecordBadge}</em>}
              </span>
              <span className="endless-hearts" aria-label={te.heartsAria(endlessState.hearts, ENDLESS_MAX_HEARTS)}>
                {'♥'.repeat(endlessState.hearts)}{'♡'.repeat(ENDLESS_MAX_HEARTS - endlessState.hearts)}
              </span>
              <strong className="catch-clock" data-frozen={view.freeze > 0 || endlessState.resumeDelayMs > 0 || endlessState.transitionMs > 0} role="timer"
                data-urgent={!endlessInRest && view.time <= 15}
                data-low={!endlessInRest && view.time <= 10}
                data-final={endlessInRest ? endlessState.restLeftMs <= 1500 : view.time <= 5}>
                {endlessInRest ? `${(endlessState.restLeftMs / 1000).toFixed(1)}s` : `${Math.floor(view.time / 60)}:${String(view.time % 60).padStart(2, '0')}`}
              </strong>
            </div>
            <div className="endless-hud-row2">
              <span ref={stripPhaseRef} className="catch-mission endless-goal-text" role="status">
                {endlessState.resumeDelayMs > 0
                  ? te.resumingIn(Math.ceil(endlessState.resumeDelayMs / 1000))
                  : endlessState.transitionMs > 0
                    ? (endlessBanner || te.transitioning)
                    : endlessInRest
                      ? te.restNext(endlessState.nextPlan.regionName, endlessStageLabel(endlessState.nextPlan.peakBossId))
                      : `${adv?.stripGoal ?? ''} · ${adv?.stripPhase ?? ''}`}
              </span>
              <div className="endless-phase-strip" aria-label={te.phaseNames[endlessState.phase]}>
                <span className="endless-phase-name">{te.phaseNames[endlessState.phase]}</span>
                <span className="endless-phase-short">{te.phaseShort(endlessPhaseNum, 4)}</span>
                <div className="endless-phase-bar" role="list">
                  {(['build', 'peak', 'ease', 'rest'] as const).map((p, idx) => {
                    const active = endlessState.phase === p
                    const passed = idx + 1 < endlessPhaseNum
                    return (
                      <span key={p} role="listitem" className="endless-phase-seg"
                        data-phase={p} data-active={active} data-done={passed}
                        aria-current={active ? 'step' : undefined}>
                        {idx + 1}
                      </span>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>
        ) : (
        <div className="catch-hud" data-frenzy={view.frenzy > 0}>
          {stage && adv ? <div className="catch-score pond-score" data-kind={stage.metric}>
            {!stage.coast && kinds.some(kind => kind === stage.metric) && <i className="catch-icon" />}
            {stage.boss ? <div className="catch-boss-head">
              <b ref={stripGoalRef}>{adv.stripGoal}</b>
              {(run.stage === 100 || run.stage === 116 || run.stage === 120) && <div className="catch-milestones" aria-hidden="true">
                {([1, 2, 3] as const).map(step => <span key={step} data-reached={adv.phaseIndex >= step}>{step}</span>)}
              </div>}
            </div> : <>
              <b ref={stripGoalRef}>{adv.stripGoal}</b>
              <progress aria-label={stage.goal} value={pondCount(run)} max={stage.target} />
            </>}
          </div> : <div className="catch-score">
            <div>{starRow} {view.shield && <span aria-label="Shield ready">🛡️</span>} <b>{view.score}</b> {stars < 3 ? '/ ' + target : 'pts'}</div>
            <progress aria-label="Score toward star goal" value={Math.min(view.score, target)} max={target} />
          </div>}
          <strong className="catch-clock" data-frozen={view.freeze > 0} role="timer" data-urgent={view.time <= 15}
            data-low={!paused && view.time <= 10} data-final={!paused && view.time <= 5} key={view.time}>
            {paused && <small aria-label="Paused">Ⅱ </small>}{Math.floor(view.time / 60)}:{String(view.time % 60).padStart(2, '0')}
          </strong>
          {stage && adv ? <span ref={stripPhaseRef} className="catch-mission" data-dive={!!adv.rehook} role="status">{adv.stripPhase}</span>
          : rescue ? <span className="visually-hidden" role="status">{message}</span> : view.cue ? <span className="visually-hidden" role="status">{action}</span>
          : message ? <span className="catch-mission" data-dive={!!view.rehook} role="status">{message}</span>
          : <span className="catch-mission" data-kind={run.order} data-complete={orderCount === orderGoal}>
            {orderCount === orderGoal ? '✓ Mission complete' : <>
              {run.order !== 'combo' && <i className="catch-icon" />}
              {missions[run.order]} {orderCount}/{orderGoal}
            </>} · +{orderBonus} pts
          </span>}
        </div>
        )}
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
          <div className="catch-weather" data-prism={prismReady}>
            <span>{weatherHint}</span>
            <button className="view-button" type="button" onClick={() => retry(true)}>New weather</button>
          </div>
          <button className="view-button" type="button" onClick={() => setJournalPage('Daily')}>Daily tasks · {daily.filter(task => task.done).length}/3</button>
        </div>}
        {!stage && view.started && !view.cue && !rescue && <div className="catch-chain" data-active={view.frenzy > 0}>
          {view.frenzy ? '⚡ Fishing Frenzy · Fast reel · ' + view.frenzy + 's'
            : view.combo >= 5 ? view.combo + ' in a row' : view.combo > 0 ? view.combo + '/5 to Frenzy' : ''}
          {view.combo > 1 && ' · ×' + fishingMultiplier(view.combo) + ' points'}
        </div>}
        {view.feedback && run.awarded > 0 && run.lastCatch && (view.feedback === run.lastCatch || view.feedback === 'pearl') &&
          <b className="catch-gain" data-perfect={run.perfect} key={view.score} aria-hidden="true">{run.perfect && '✦ '}+{run.awarded}</b>}
      </>}
      {!stage && !resting && (view.cue || rescue) && <div className="fishing-coach" data-boss={false} data-coast={false} data-cue={result ? (view.strained || view.grade === 'short' ? 'miss' : 'success') : view.warning ? 'ready' : rescue ? 'rescue' : view.cue} aria-hidden="true">
        <span key={action}>{result ? (view.strained || view.grade === 'short' ? '×' : '✓') : view.cue === 'bite' ? (showVoxel ? <img width="40" height="32" src={crabUrl} alt="" /> : '🦀')
          : run.feedback === 'crab' ? '🦀' : view.stealing ? '🐙' : rescue && view.tugs === required ? '✓' : view.cue === 'release' ? '✋' : '👇'}</span>
        <div>
          <small>{result ? 'WAIT FOR GREEN' : view.warning ? 'HOLD UNTIL RED' : rescue ? (run.feedback === 'crab' ? 'CRAB · ' : 'ROD THIEF · ') + view.tugs + '/' + required : view.cue === 'bite' ? 'HOLD ON GREEN'
            : view.cue === 'release' ? 'LIFT YOUR FINGER'
            : 'PULL ' + view.beat + (view.guide ? '/2' : '/' + (pulls + 1))}</small>
          <strong>{action}</strong>
          <div className="fishing-meter"><div style={{ width: (result ? 0 : view.pull) + '%' }} /></div>
        </div>
      </div>}

      {resting && <div className="fishing-result">
        {isEndless && endlessState ? (
          <div className="pond-result endless-pause-card">
            <small>{te.wave(endlessState.wave)} · {te.phaseNames[endlessState.phase]} · <code>{endlessState.weekCode}</code></small>
            <h2>{te.pause}</h2>
            <strong>{te.score(endlessState.score)} · {'♥'.repeat(endlessState.hearts)}{'♡'.repeat(ENDLESS_MAX_HEARTS - endlessState.hearts)}</strong>
            <small>
              {endlessState.phase === 'rest'
                ? te.restCountdown((endlessState.restLeftMs / 1000).toFixed(1))
                : `${view.time}s`}
              {' · '}
              {rods[endlessState.rodId]}
            </small>
            <div className="endless-pause-records">
              <span>{te.personalBest}: {endlessBest?.personal ? te.bestLine(endlessBest.personal.score, endlessBest.personal.wave) : te.noRecord}</span>
              <span>{te.weeklyBest}: {weeklyBestForCode(endlessBest, endlessState.weekCode) ? te.bestLine(weeklyBestForCode(endlessBest, endlessState.weekCode)!.score, weeklyBestForCode(endlessBest, endlessState.weekCode)!.wave) : te.noRecord}</span>
            </div>
          </div>
        ) : (
        <div className="pond-result">
          <small>{stage ? (uiLang === 'vi' ? 'Màn ' : 'Stage ') + stageNumber(run.stage) : waters[run.spot]} · {view.time}{uiLang === 'vi' ? 's còn lại' : 's left'}</small>
          <h2>{stage && uiLang === 'vi' ? 'Tạm dừng' : 'Paused'}</h2>
          <strong>{stage ? stageProgress : view.score + ' pts'}</strong>
          {stage && <details className="catch-details">
            <summary>{uiLang === 'vi' ? 'Mẹo & cần' : 'Tips & rods'}</summary>
            <p>{stage.tip}</p>
            <small>{equipped.rod} · {rodPassiveInfo(equipped.rodId, uiLang).summary}</small>
            {run.slots.map(key => key && <small key={key}>{powers[key].name} · {powers[key].hint}</small>)}
            {starHint}
            {run.gear && <button className="view-button" onClick={() => {
              if (window.confirm(uiLang === 'vi' ? 'Chơi lại để đổi cần?' : 'Restart to change rods?')) {
                selectStage(run.stage)
                setCoachRod(undefined)
                edit(true)
              }
            }}>{uiLang === 'vi' ? 'Đổi cần' : 'Change rod'}</button>}
          </details>}
          {stage && <button type="button" className="view-button catch-assist-pause-btn"
            aria-pressed={retention.assistEnabled} onClick={toggleAssist}>
            {run.assistCommitted && !run.assistActive
              ? (uiLang === 'vi' ? '💧 Trợ lực: Tắt · Vẫn khóa tối đa 2★' : '💧 Assist: Off · Max 2★ locked')
              : run.assistActive
                ? (uiLang === 'vi' ? '💧 Trợ lực Nước Êm: Bật · Tối đa 2★' : '💧 Calm Water Assist: On · Max 2★')
                : assistEligibleHere
                  ? (uiLang === 'vi' ? '💧 Trợ lực Nước Êm: Tắt' : '💧 Calm Water Assist: Off')
                  : (uiLang === 'vi' ? `💧 Tự bật trợ lực (3 thua): ${retention.assistEnabled ? 'Bật' : 'Tắt'}` : `💧 Auto-Assist (3 fails): ${retention.assistEnabled ? 'On' : 'Off'}`)}
          </button>}
        </div>
        )}
      </div>}
      {!stage && !resting && view.impact && <strong className="fishing-splash" aria-hidden="true">The fish caught YOU!</strong>}
      {(((done && !isEndless) || endlessEnded) || collection) && <div key={collection ? "book" : "result"} className="fishing-result">
        {collection ? <>
          <nav className="journal-nav" aria-label="Journal pages">
            {(['Fish', 'Trophies', 'Album', 'Daily'] as const).map(page =>
              <button key={page} aria-pressed={journalPage === page} onClick={() => setJournalPage(page)}>{page}</button>)}
          </nav>
          <div key={journalPage} className="journal-body">
          {journalPage === 'Trophies' && <>
          <p>Adventure · {visible.reduce((sum, n) => sum + n, 0)}/{route.length * 3} ★</p>
          <small>Arcade best · {stage ? best : Math.max(view.score, best)} pts{done && ' · Round combo ' + run.bestCombo}</small>
          <section className="catch-journal">
            <h3>Adventure trophies · {route.filter(id => pondStages[id-1].boss && badges[id-1]).length}/{totalBosses}</h3>
            <div>{route.map(id => pondStages[id-1].boss &&
              <span key={id} data-earned={!!badges[id-1]}>{badges[id-1] ? '★ ' : ''}{pondStages[id-1].name}</span>)}</div>
            <h3>Coastal species · {activeCoasts.filter(id => badges[id-1]).length}/{activeCoasts.length}</h3>
            <div>{activeCoasts.map(id => <span key={id} data-earned={!!badges[id-1]}>
              {badges[id-1] ? pondStages[id-1].coast?.species : '???'}</span>)}</div>
            <small>Prism fish ×{book.prisms} · Look for pink and blue sparks in matching Arcade weather or later Adventure waters.</small>
          </section></>}
          {journalPage === 'Daily' && <section className="catch-journal">
            <h3>Daily catch · {book.medals} {book.medals === 1 ? 'medal' : 'medals'}</h3>
            <small>Finish all three today for a medal. Trips add up.</small>
            {daily.map(task => <label key={task.metric} className="daily-goal">
              {task.done && '✓ '}{task.text}
              <progress value={task.value} max={task.target} />
            </label>)}
            <h3>Fishing tour · {spots.flatMap(place => objectives(book, day, place)).filter(task => task.done).length}/12 ★</h3>
            <small>Beat each target in a single trip. Keep every star.</small>
            {spots.map(place => <div key={place}>
              <b>{waters[place]}</b>
              {objectives(book, day, place).map(task => <span key={task.metric} data-earned={task.done}>{task.done && '★ '}{task.text}</span>)}
            </div>)}
          </section>}
          {journalPage === 'Fish' && <>
          <h3>Arcade records · {haulKinds.filter(kind => records[kind] || book.counts[kind]).length}/{haulKinds.length}</h3>
          {onClose && <p>Visit the aquarium by the dock photo board.</p>}
          <ul className="catch-records">
            {haulKinds.map(kind => <li key={kind} data-kind={kind}>
              <i className="catch-icon" data-hidden={!records[kind] && !book.counts[kind]} />
              <span>{records[kind] || book.counts[kind] ? catchTypes[kind].label : '???'}<small>{book.counts[kind] ? '×' + book.counts[kind] + ' · ' : ''}{isGiant(kind) ? 'Legendary' : kind === 'gold' ? 'Rare' : 'Common'}</small></span>
              <b>{records[kind] ? records[kind] + ' cm' : '—'}</b>
            </li>)}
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
          </>}
          </div>
        </> : endlessEnded && endlessState && endlessResultMeta ? (
          <EndlessResultView
            session={endlessState}
            stopReason={endlessResultMeta.stopReason}
            endlessBest={endlessBest}
            isNewPersonal={endlessResultMeta.isNewPersonal}
            isNewWeekly={endlessResultMeta.isNewWeekly}
            savePending={pending}
            onRetrySave={() => void fishingStore.flush()}
          />
        ) : stage ? <div className="pond-result" data-boss-win={bossWin}>
          <small>{uiLang === 'vi' ? 'Màn ' : 'Stage '}{stageNumber(run.stage)}{bossWin && (uiLang === 'vi' ? ' · Bắt được Boss' : ' · Boss caught')}</small>
          {bossWin && trophy && <img className="boss-trophy" src={trophy} alt="" />}
          <h2>{bossWin ? stage.name : stars ? (uiLang === 'vi' ? 'Qua màn!' : 'Stage clear!') : run.stage === 30 && view.time > 0 ? (uiLang === 'vi' ? 'Hết ghim!' : 'Out of pins!') : (uiLang === 'vi' ? 'Hết giờ!' : 'Time’s up!')}</h2>
          {stars ? starRow : <strong>{stageProgress}</strong>}
          {(run.assistCommitted || run.assistActive) && <small className="catch-assist-tag">
            {uiLang === 'vi' ? 'Trợ lực Nước Êm · Tối đa 2★' : 'Calm Water Assist · Max 2★'}
            {badges[run.stage - 1] === 3 ? (uiLang === 'vi' ? ' · Kỷ lục 3★ giữ nguyên' : ' · 3★ best preserved') : ''}
          </small>}
          {tideInfo && <small className="catch-tide-tag">{tideInfo.label} · {tideInfo.nextLabel}</small>}
          {!stars && assistEligibleHere && retention.assistEnabled && <small className="catch-assist-ready">
            {uiLang === 'vi' ? '💧 Trợ lực Nước Êm sẵn sàng cho lượt sau (Tối đa 2★)' : '💧 Calm Water Assist ready next try (Max 2★)'}
          </small>}
          {!stars && stage.boss && bossMistake && <p>{bossMistake}</p>}
          {coach && <div className="catch-coach-card" role="note">
            <b>{coach.progressPct}% · {coach.cause}</b>
            <small>{coach.tip}</small>
            {coach.suggestedRodId !== null && <button type="button" className="view-button catch-coach-rod-btn" onClick={() => {
              setCoachRod(coach.suggestedRodId!)
              edit(true)
            }}>
              {uiLang === 'vi' ? `Gợi ý: ${coach.suggestedRodName} · Đổi cần` : `Try ${coach.suggestedRodName} · Switch rod`}
            </button>}
          </div>}
          {stars > 0 && !nextStage && <strong>{uiLang === 'vi' ? `Đã đủ ${route.length * 3} sao!` : `All ${route.length * 3} stars earned!`}</strong>}
          {stars > 0 && run.gear && rodRequirements.map((needed, i) => needed > run.gear!.count && needed <= equipped.count &&
            <strong className="catch-reward" role="status" key={rods[i]}>{rods[i]} unlocked!</strong>)}
          <small>{nextRod(badges, equipped.count)}</small>
          <details className="catch-details">
            <summary>{uiLang === 'vi' ? 'Chi tiết' : 'Details'}</summary>
            {!!stars && <strong>{stageProgress}</strong>}
            {!stars && <p>{stage.tip}</p>}
            {bossWin && v && !v.errors && !run.lostGrip && <strong>{uiLang === 'vi' ? 'Không sai nhịp' : 'Flawless fight'}</strong>}
            {reward && <strong className="catch-reward">{reward}</strong>}
            <small>{!stage.boss && <>{run.score} pts · {run.perfects} perfect · </>}{Math.floor((run.limit - run.elapsed) / 1000)}s {uiLang === 'vi' ? 'còn lại' : 'left'}{run.lostGrip && (uiLang === 'vi' ? ' · Tuột dây' : ' · Slipped')}</small>
            {!!badges[run.stage-1] && <small>{uiLang === 'vi' ? 'Tốt nhất' : 'Best'} · {badges[run.stage-1]}/3 ★</small>}
            {stars < 3 && starHint}
            {dailyHint}
          </details>
        </div> : <>
          <h2>{view.score > best ? 'New best!' : ['Time’s up!', 'Goal reached!', 'Great catch!', 'Perfect!'][stars]}</h2>
          {stars > 0 && starRow}
          <ResultPoints score={view.score} reduced={reduced || suspended} />
          <div className="catch-haul">
            {haulKinds.filter(kind => run.count[kind]).map(kind =>
              <span key={kind} data-kind={kind} aria-label={catchTypes[kind].label + ' × ' + run.count[kind]}>
                <i className="catch-icon" />×{run.count[kind]}
              </span>)}
          </div>
          {unlocked.length > 0 && <strong className="catch-reward">{unlocked.join(' + ')} unlocked!</strong>}
          <details className="catch-details">
            <summary>Details</summary>
            {reward && <strong className="catch-reward">{reward}</strong>}
            {stars < 3 && <small>{target - view.score} pts to the next star</small>}
            <small>{waters[run.spot]} · {goal}</small>
            {dailyHint}
          </details>
        </>}
      </div>}
    </div>
    {showPreCastAssist && <div className="catch-assist-banner" data-active={run.assistActive} role="region"
      aria-label={uiLang === 'vi' ? 'Trợ lực Nước Êm' : 'Calm Water Assist'}>
      <span>{run.assistActive
        ? (uiLang === 'vi' ? '💧 Trợ lực Nước Êm · Tối đa 2★' : '💧 Calm Water Assist · Max 2★')
        : (uiLang === 'vi' ? 'Trợ lực đã tắt · Mở 3★' : 'Assist Off · 3★ OK')}</span>
      <button type="button" className="view-button catch-assist-btn" onClick={toggleAssist}>
        {run.assistActive ? (uiLang === 'vi' ? 'Tắt' : 'Turn off') : (uiLang === 'vi' ? 'Bật' : 'Turn on')}
      </button>
    </div>}
    {endlessInRest && endlessState && (
      <div className="endless-rest-dock" role="region" aria-label={te.phaseNames.rest}>
        <div className="endless-rest-timer">
          <span>{te.restCountdown((endlessState.restLeftMs / 1000).toFixed(1))}</span>
          <progress value={endlessState.restLeftMs} max={endlessState.restDurationMs} aria-label={te.phaseNames.rest} />
        </div>
        <div className="endless-rest-actions">
          <button
            type="button"
            className="primary endless-rest-btn"
            disabled={!endlessRecoverOpen || endlessState.restChoiceMade}
            onClick={() => handleEndlessRestChoice('recover')}
          >
            ♥ {te.recoverChoice} {!endlessRecoverOpen && <small>({te.fullChoice})</small>}
          </button>
          <button
            type="button"
            className="view-button endless-rest-btn"
            disabled={!endlessRefillOpen || endlessState.restChoiceMade}
            onClick={() => handleEndlessRestChoice('refill')}
          >
            {endlessRefillPower ? powers[endlessRefillPower].icon : '◇'} {te.refillChoice} {!endlessRefillOpen && <small>({te.fullChoice})</small>}
          </button>
        </div>
      </div>
    )}
    {adventurePlay && !endlessInRest && adv && <div className="catch-dock" data-pending-power={view.pendingPower ?? ''}>
      {view.pendingPower && <span className="catch-pending-badge"
        aria-label={uiLang === 'vi' ? '1 vật phẩm chờ nạp vào ô trống' : '1 power-up queued for next empty slot'}
        title={uiLang === 'vi' ? '1 vật phẩm chờ nạp vào ô trống' : '1 power-up queued for next empty slot'}>+1</span>}
      {([0, 1] as const).map(index => {
        const key = index ? view.right : view.left
        const item = key && powers[key]
        const phaseEligible = !key || !run.endless || eligibleSlotPower(run, key)
        const slotDisabled = !item || !phaseEligible || Boolean(isEndless && endlessState && (endlessState.transitionMs > 0 || endlessState.resumeDelayMs > 0))
        return <button key={index} type="button" className="catch-item-slot" data-slot={index} data-locked-phase={Boolean(item && !phaseEligible) || undefined} disabled={slotDisabled}
          aria-label={item ? (uiLang === 'vi' ? 'Dùng ' + item.name : 'Use ' + item.name + ' · ' + item.hint) : (uiLang === 'vi' ? 'Ô trống ' + (index + 1) : 'Empty slot ' + (index + 1))}
          onClick={() => {
            if (frozen.current || lifecycle.hidden || !usePower(run, index)) return
            setView(hud(run))
            syncHudDom()
            onSound('clean')
            vibrate(15)
            castButton.current?.focus({ preventScroll: true })
          }}>
          {item ? <GearIcon cell={item.cell} atlas={atlas} fallback={item.icon} /> : <span aria-hidden="true">◇</span>}
        </button>
      })}
      <div ref={cmdBoxRef} className="catch-command" data-tone={adv.tone} data-valid={adv.inValidZone} role="status" aria-live="polite">
        <div ref={cmdSubRef} className="catch-command-sub" data-subtone={adv.secondaryTone}>
          <span ref={cmdHotRef} className="catch-hot-icon" aria-hidden="true" hidden={!adv.hot}>{adv.hot ? '🌡️' : ''}</span>
          <span ref={cmdSubTextRef}>{adv.subText}</span>
        </div>
        <div ref={cmdMainRef} className="catch-command-main" data-tone={adv.tone}
          data-rehook={adv.rehook !== 0} data-can-act={adv.canAct}
          onPointerDown={commandPointerDown}
          onPointerUp={pointerRelease}
          onPointerCancel={pointerRelease}
          onLostPointerCapture={pointerRelease}>
          <span ref={cmdIconRef} className="catch-cmd-icon" aria-hidden="true">{adv.icon}</span>
          <strong ref={cmdActionRef}>{adv.action}</strong>
          <div className="catch-command-bar" aria-hidden="true">
            <div ref={cmdFillRef} className="catch-command-fill" style={{ width: adv.meterPercent + '%' }} />
            <div ref={cmdSlipRef} className="catch-command-slip" hidden={adv.slippedPercent <= 0}
              style={{ left: adv.meterPercent + '%', width: adv.slippedPercent + '%' }} />
            <span ref={cmdNotchRef} className="catch-command-notch" hidden={adv.meterMarkerPercent <= 0}
              style={{ left: adv.meterMarkerPercent + '%' }} />
          </div>
        </div>
      </div>
    </div>}
    {inGame && (endlessEnded || (done && !isEndless) || resting || (!stage && beforeCast)) && <div className="fishing-controls">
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
      {resting && isEndless && endlessState ? (
        <>
          <button className="primary" onClick={togglePause}>{te.continueBtn}</button>
          <div className="result-actions">
            <button className="view-button" onClick={retryEndless}>{te.retry}</button>
            {!endlessPauseConfirm ? (
              <button className="view-button" onClick={() => setEndlessPauseConfirm(true)}>{te.endRun}</button>
            ) : (
              <>
                <button className="view-button catch-end-confirm" onClick={handleEndEndlessConfirm}>{te.endRunConfirm}</button>
                <button className="view-button" onClick={() => setEndlessPauseConfirm(false)}>{te.endRunCancel}</button>
              </>
            )}
          </div>
        </>
      ) : resting ? <>
        <button className="primary" onClick={togglePause}>{stage && uiLang === 'vi' ? 'Tiếp tục' : 'Continue'}</button>
        <button className="view-button" onClick={() => selectStage(run.stage)}>{stage && uiLang === 'vi' ? 'Chơi lại' : 'Restart'}</button>
      </> : endlessEnded && endlessState ? (
        <>
          <button ref={retryButton} className="primary" onClick={retryEndless}>{te.retry}</button>
          <div className="result-actions">
            <button className="view-button" onClick={() => setEndlessPrep({})}>{te.changeRod}</button>
            <button className="view-button" onClick={goHome}>{te.home}</button>
          </div>
        </>
      ) : done && stage ? <>
        <button ref={retryButton} className="primary" onClick={() => selectStage(stars && nextStage ? nextIndex : run.stage)}>
          {stars && nextStage && nextIndex !== run.stage ? mastery ? (uiLang === 'vi' ? 'Săn sao' : 'Hunt Stars') : (uiLang === 'vi' ? 'Màn tiếp' : 'Next Stage') : stars ? (uiLang === 'vi' ? 'Chơi lại' : 'Replay Stage') : (uiLang === 'vi' ? 'Thử lại' : 'Try Again')}
        </button>
        {stars > 0 && run.stage === route.length && unplayedBonus.length > 0 && (
          <button type="button" className="view-button" onClick={() => selectStage(unplayedBonus[0])}>
            {uiLang === 'vi' ? `Màn bổ sung (${unplayedBonus.length})` : `Bonus stages (${unplayedBonus.length})`}
          </button>
        )}
        <div className="result-actions">
          {!!stars && nextStage && <button className="view-button" onClick={() => selectStage(run.stage)}>{uiLang === 'vi' ? 'Chơi lại' : 'Retry'}</button>}
          <button className="view-button" onClick={() => selectStage(run.stage, true)}>{ui.map}</button>
        </div>
      </> : view.phase === 'done' ?
      <button key="retry" ref={retryButton} className="primary" type="button" onClick={() => retry(false)}>Play Again</button>
      : null}
      {!stage && done && <button className="view-button" onClick={() => setJournalPage('Fish')}>Journal</button>}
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
    {pending && !endlessEnded && <button className="view-button save-pending" onClick={() => void fishingStore.flush()}>Save pending · Retry</button>}
    {endlessPrep && <EndlessPrepSheet
      badges={badges}
      equipped={equipped}
      atlas={atlas}
      endlessBest={endlessBest}
      initialRodId={lastEndlessRod}
      notice={endlessPrep.notice}
      close={() => setEndlessPrep(null)}
      start={startEndlessRun}
    />}
    {editing && <RodSheet badges={badges} reduced={reduced} image={renderer?.atlas} equipped={equipped} atlas={atlas}
      stage={home || choosing ? nextAdventure(badges, legacyBadges) : run.stage}
      initialSkin={coachRod}
      apply={equip} close={() => { setCoachRod(undefined); edit(false) }} />}
  </section>
}
