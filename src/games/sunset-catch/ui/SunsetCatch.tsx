import { cancelFishingHold } from '../gameplay/fishingInput'
import { preparationComplete } from '../gameplay/fishingPreparation'
import lagoonAssetUrl from '../../../assets/fishing/lagoon.glb?url'
import voyageAssetUrl from '../../../assets/fishing/voyage.glb?url'
import { sunsetText, sunsetPower } from '../i18n/sunsetLocale'
import { fishingLayoutTop } from './fishingLayout'
import { catchPopupActive, finalCatchPopupFor, type FinalCatchPopup } from '../rendering/fx/catchPopup'
import { createSplash } from '../rendering/fx/splash'
import { createCatchPopupPool, addCatchPopup, choosePopupPosition } from '../rendering/fx/catchPopup'
import { drawCatchPopups } from '../rendering/fx/catchPopup.hot'
import { activeCoasts, areas, bonusStages, coastRarity, nextAdventure, route, stageNumber, totalBosses, visibleStars } from '../modes/pond/adventure'
import { catchPopupCopy, endlessCopy, fishingCopy, landscapePanelCopy, localeStorageKey, readLocale, type FishingCopy, type Locale, type LossReasonKey } from '../i18n/fishingI18n'
import { isoWeekInfo, isEndlessUnlocked } from '../modes/endless/endlessSchedule'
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
} from '../modes/endless/endless'
import { EndlessPrepSheet, EndlessResultView } from './EndlessSheets'
import { nextRod, gear, rodIndex, rodPassiveInfo, rodProgress, rodRequirements, rods } from '../gameplay/fishingRods'
import { GearIcon, RodSheet } from './RodSheet'
import { eligibleSlotPower, powers, secondsLeft, usePower } from '../gameplay/fishingPowers.hot'
import type { FishingLifecycle } from '../app/fishingPlatform'
import { FishingHome, FishingMap, type JournalPage } from './FishingMenu'
import { actorCell, voyageColumn } from '../rendering/lagoon/lagoon.hot'
import { bakeCoast, paintCoastAtlas } from '../rendering/art/voyageArt'
import { bindCanvasRecovery, createRecoveryController, ensureSurfaceTransform, type CanvasRecoveryHandle } from '../gameplay/fishingRecovery'
import { tools } from '../modes/voyage/voyage'
import type { Lagoon } from '../rendering/lagoon/lagoon'
import { createPondLight, reflectShore } from '../rendering/lagoon/pondLight'
import { precisionStars, starTime, pondCount, pondStages, pondStars, recall, tugGoal, pullCount } from '../modes/pond/pond.hot'
import { fishLanded, finishTrip, localDay, objectives, readJournal, spots, waters, speciesList } from '../gameplay/fishingJournal'
import { loadFestival, loadRecords, fishingStore, recordEndlessRunBest, weeklyBestForCode } from '../save/fishingSave'
import type { FishingSound } from '../audio/fishingAudio'
import crabUrl from '../../../assets/fishing/voxel/crab.svg'
import shoreUrl from '../../../assets/fishing/v4b/shore.png'
import seaUrl from '../../../assets/fishing/v4b/sea.png'
import fishUrl from '../../../assets/fishing/v4b/fish.png'
import spritesUrl from '../../../assets/fishing/sunset-catch.png'
import { useEffect, useEffectEvent, useId, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { ASSIST_FAIL_THRESHOLD, clearFailStreakForStageChange, isAssistEligible, nearMissCoach, readRetentionState, resolveAdventureOutcome, setRunAssist } from '../gameplay/fishingRetention'
import { nextWeatherSeed, pondRun, prismConditionMet, prismWeatherBySpot, recordsEvent, spotWeather, weatherNames, fishingShoreScale, fishingSpriteScale, festivalProgress, festivalProgressEvent, festivalReturnEvent, fishingPhotosEvent, makeFishingRun, takeFestivalReturn } from '../gameplay/fishing'
import { lineLoad, tapBoss, bossWarning, releasePercent, rescuePercent, rescueMs, dodgeMs, wipeInk, eventSeconds, type Rod, type Spot, orders, fishingStars, starGoals, fishingMultiplier, frenzySeconds, orderBonus, orderProgress, orderTarget, impactMs, stealingRod, biteMs, castFishing, tugRod, catchTypes, fishingFightCue, fishingMeterPercent, fishingPullGoal, giantBits, hasRehookDecoy, isGiant, fishingGoal, giantAvailable, fishingHeight, fishingTime, fishingWidth, rodX, stepFishingFrame, twinDecoyX, waterline, type FishingRun } from '../gameplay/fishing.hot'
import { adventureHudSnapshot, adventureRodLabel, adventureSwitchTargetLabel, adventureUiLabels, canCommandBarAct, clampFrameDelta, currentFishingLang, formatStage30CatchMessage, formatStagePinBadge, formatWrongTargetMessage, resolveAdventureMissionDisplay, syncAdventureCommandDom, type AdventureHudSnapshot } from '../gameplay/fishingPrompt'
import { bossCelebrationText, fishAudio, grantsArcadeProgress, type AudioTimbre } from '../gameplay/fishPersonality'
import { tensionPitch, projectY, drawFestivalPhoto, drawFishing, type FishingArt } from '../rendering/art/fishingArt.hot'
import { makeFishingBackdrop, makeFishingLight } from '../rendering/art/fishingArt'
import { createPhase5aArt, disposePhase5aArt } from '../rendering/art/phase5aArt'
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

function ResultPoints({ score, reduced, locale = 'en' }: { score: number; reduced: boolean; locale?: 'en' | 'vi' }) {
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
  return <strong className="catch-total" aria-label={score + (locale === 'vi' ? ' điểm' : ' points')}>{points} {locale === 'vi' ? 'điểm' : 'pts'}</strong>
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

type DiscoveredFish = {
  name: string
  frames: readonly string[]
  kind?: string
}

function speciesFrames(pass: Lagoon | null, coastAtlas: HTMLCanvasElement | null, run: FishingRun, boss: boolean): readonly string[] {
  if (!run.voyage) return []
  const fish = run.fish.find(item => (boss ? isGiant(item.kind) : Boolean(item.species) && !item.tool))
  if (pass?.ready && !pass.lost && pass.voyage === run && fish) {
    const slot = 16 + voyageColumn(fish)
    if (slot >= 16) {
      try {
        const photo = document.createElement('canvas')
        photo.width = photo.height = 128
        const ctx = photo.getContext('2d')
        if (ctx) {
          ctx.drawImage(pass.canvas, slot % 4 * 128, Math.floor(slot / 4) * 128, 128, 128, 0, 0, 128, 128)
          return [photo.toDataURL()]
        }
      } catch { /* fall back to coast atlas */ }
    }
  }
  if (coastAtlas && coastAtlas.width >= 256 && coastAtlas.height >= 384) {
    const row = boss ? 1 : 0
    const out: string[] = []
    try {
      for (let frame = 0; frame < 2; frame++) {
        const photo = document.createElement('canvas')
        photo.width = 128
        photo.height = 96
        const ctx = photo.getContext('2d')
        if (!ctx) break
        ctx.drawImage(coastAtlas, frame * 128, row * 96, 128, 96, 0, 0, 128, 96)
        out.push(photo.toDataURL())
      }
      if (out.length) return out
    } catch { /* ignore */ }
  }
  return []
}

function SpeciesDiscovery({ discovered, title, reduced }: { discovered: DiscoveredFish; title: string; reduced: boolean }) {
  const [frame, setFrame] = useState(0)
  useEffect(() => {
    if (reduced || discovered.frames.length < 2) return
    const id = window.setInterval(() => setFrame(current => (current + 1) % discovered.frames.length), 320)
    return () => window.clearInterval(id)
  }, [reduced, discovered.frames])
  const src = discovered.frames[frame % Math.max(1, discovered.frames.length)]
  return (
    <div className="species-discovery" data-kind={discovered.kind} role="status">
      <small>{title}</small>
      <div className="species-discovery-row">
        {src ? <img className="species-sprite" src={src} alt="" />
          : discovered.kind ? <i className="catch-icon species-sprite-icon" aria-hidden="true" />
          : null}
        <strong>{discovered.name}</strong>
      </div>
    </div>
  )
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

export function Fishing({ lifecycle = document, onClose, onSound, muted, onToggleAudio, reduced, preview = false, initialStage, initialSeed, fallback2d = false, locale, onToggleLocale }: {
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
  const reelSound = useEffectEvent((load: number) => {
    if (!muted) onSound(load > .74 ? 'ratchet' : 'spool', 0, 1, tensionPitch(load))
  })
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
  const [discovered, setDiscovered] = useState<DiscoveredFish | null>(null)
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
    cancelInput()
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
  const [wideLandscape, setWideLandscape] = useState(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
    return window.matchMedia('(orientation: landscape) and (min-width: 620px)').matches
  })
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(orientation: landscape) and (min-width: 620px)')
    const onChange = () => setWideLandscape(mq.matches)
    onChange()
    mq.addEventListener?.('change', onChange)
    return () => mq.removeEventListener?.('change', onChange)
  }, [])
  const [voxel, setVoxel] = useState(true)
  const selected = useRef(voxel)
  const readyRunRef = useRef<FishingRun | null>(null)
  const [preparedRun, setPreparedRun] = useState<FishingRun | null>(null)
  const assetFailureRef = useRef(false)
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
  const [gearEpoch, setGearEpoch] = useState(0)
  const rebuildGearRef = useRef<(() => void) | null>(null)
  const restoreLagoonRef = useRef<(() => void) | null>(null)
  const assetLostRef = useRef<((rebuildCaches: boolean) => void) | null>(null)
  const assetRestoredRef = useRef<((rebuildCaches: boolean) => void) | null>(null)
  useEffect(() => {
    if (fallback2d) return
    let stopped = false
    void import('../rendering/lagoon/lagoon').then(({ createLagoon }) => {
      if (!stopped) {
        lagoon.current = createLagoon(() => restoreLagoonRef.current?.())
        selectModels()
        setRenderer(lagoon.current)
      }
    }).catch(() => { assetFailureRef.current = true })
    return () => {
      stopped = true
      lagoon.current?.dispose()
      lagoon.current = null
      setRenderer(null)
    }
  }, [fallback2d])
  const cachedVoxel = useRef<Promise<FishingArt> | null>(null)
  useEffect(() => {
    // Populate the HTTP cache while the menu is visible; loading never blocks play.
    const abort = new AbortController()
    for (const url of [lagoonAssetUrl, voyageAssetUrl]) {
      void fetch(url, { signal: abort.signal, cache: 'force-cache' }).catch(() => undefined)
    }
    return () => abort.abort()
  }, [])
  useEffect(() => {
    if (!cachedVoxel.current) {
      const pending = import('../rendering/fx/voxelCatch').then(module => module.voxelCatch())
      cachedVoxel.current = pending
      void pending.catch(() => { if (cachedVoxel.current === pending) cachedVoxel.current = null })
    }
  }, [])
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
  const finalPopupRef = useRef<FinalCatchPopup | null>(null)
  const popupStartedRef = useRef(-Infinity)
  const popupEventRef = useRef(-1)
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
    const initial = initialStage === 0
      ? makeFishingRun(seed, progress)
      : pondRun(seed, progress, startStage, equipped, {
          winStreak: startRet.winStreak,
          assist: isAssistEligible(startRet, startStage),
        })
    if (initial.stage === 1 && !practiceDone.current) initial.practice = true
    return initial
  })
  const needsGear = !!run.stage
  useEffect(() => {
    if (!needsGear || !renderer || renderer.atlas || renderer.lost) return
    const abort = new AbortController()
    let atlasRec: CanvasRecoveryHandle | null = null
    void import('../rendering/lagoon/lagoon').then(({ gearAtlas }) => gearAtlas(renderer, abort.signal)).then(image => {
      if (!image || abort.signal.aborted) return
      renderer.atlas = image
      atlasRec = bindCanvasRecovery(image, {
        onLost: () => {
          if (renderer.atlas === image) renderer.atlas = undefined
          assetLostRef.current?.(true)
        },
        onRestored: () => {
          if (renderer.atlas === image) renderer.atlas = undefined
          if (assetRestoredRef.current) assetRestoredRef.current(true)
          else rebuildGearRef.current?.()
        },
      })
      setAtlas(image.toDataURL())
      drawNowRef.current?.()
    }).catch(() => { assetFailureRef.current = true })
    return () => {
      abort.abort()
      atlasRec?.dispose()
    }
  }, [needsGear, renderer, gearEpoch])
  useEffect(() => {
    rebuildGearRef.current = () => {
      const currentLagoon = lagoon.current
      if (!currentLagoon || currentLagoon.lost) return
      if (currentLagoon.atlas) currentLagoon.atlas = undefined
      setGearEpoch(epoch => epoch + 1)
    }
    return () => { rebuildGearRef.current = null }
  }, [])
  const selectModels = useEffectEvent(() => lagoon.current?.select(run))
  useEffect(() => { selectModels() }, [run])
  const stage = pondStages[run.stage - 1]
  const regionName = sunsetText(stage?.coast?.name ?? waters[run.spot], activeLocale)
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

  function cancelInput() {
    wipe.current.id = -1
    holding.current = null
    cancelFishingHold(run)
    awaitFingerLiftRef.current = false
    syncHudDom()
  }

  function release() {
    wipe.current.id = -1
    holding.current = null
    if (run.held && run.phase === 'fight') run.releasedAt = run.motion
    run.held = false
    syncHudDom()
  }

  function press(source: number | 'keyboard') {
    if (readyRunRef.current !== run || frozen.current || holding.current !== null || lifecycle.hidden || awaitFingerLiftRef.current) return
    const es = endlessRef.current
    if (es && (es.transitionMs > 0 || es.resumeDelayMs > 0 || es.phase === 'rest' || es.stopReason)) return
    holding.current = source
    if (run.stage > 1 && recall(run)) {
      setView(hud(run))
      syncHudDom()
      return
    }
    if (run.phase === 'rescue') {
      if (tugRod(run)) {
        if (!useSwitch) vibrate(12)
        playSound(run.tugs === tugGoal(run) ? 'recover' : 'tug')
        setView(hud(run))
        syncHudDom()
      }
      run.held = true
      return
    }
    if (run.phase === 'aim') cast()
    run.held = run.phase === 'cast' || run.phase === 'fight'
    if (run.phase === 'fight' && fishingFightCue(run) === 'pull') playSound('reel')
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
    if (editing || endlessPrep || lifecycle.hidden || (event.target instanceof HTMLElement && (event.target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName)))) return
    if (event.code === 'Escape') {
      event.preventDefault()
      if (event.repeat) return
      if (collection) setJournalPage(null)
      else if (choosing) setScreen('home')
      else if (home) close()
      else if (resting || (endlessRef.current && !endlessRef.current.stopReason) || (view.started && view.phase !== 'done')) togglePause()
      else goHome()
    } else if ((event.code === 'Digit1' || event.code === 'Digit2') && inGame && !resting) {
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return
      event.preventDefault()
      const index = event.code === 'Digit1' ? 0 : 1
      if (readyRunRef.current !== run || frozen.current || !usePower(run, index)) return
      setView(hud(run)); syncHudDom(); onSound('clean'); vibrate(15)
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
      cancelInput()
      if (event.type === 'blur' && inGame && view.started && run.phase !== 'done' && !frozen.current) togglePause()
      return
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
    const splash = createSplash()
    let splashEvent = 0
    let waterPulling = false
    const popups = createCatchPopupPool()
    let slowFrames = 0
    let lowWaterQuality = false
    let popupScore = run.score
    let wasTense = false
    const ctx = context
    let lightReflected: FishingArt['shore'] | undefined
    const light = run.stage && !reduced && !fallback2d
      ? createPondLight(run.spot, () => {
          lightReflected = undefined
          recovery.onAssetRestored(false)
        })
      : null
    if (!backdrop.current) {
      backdrop.current = document.createElement('canvas')
      makeFishingBackdrop(backdrop.current)
    }
    const background = backdrop.current
    const sprites = new Image()
    sprites.src = spritesUrl
    const coastAtlas = run.voyage ? document.createElement('canvas') : null
    if (coastAtlas && run.voyage) paintCoastAtlas(coastAtlas, run.voyage)
    const art = { light: makeFishingLight(), shore: new Image(), sea: new Image(), fish: new Image() }
    const phase5a = run.voyage ? createPhase5aArt(() => draw()) : null
    let classicLoaded = false
    function loadClassic() {
      if (classicLoaded) return
      classicLoaded = true
      art.shore.src = shoreUrl
      art.sea.src = seaUrl
      art.fish.src = fishUrl
    }
    if (preview) loadClassic()
    let voxelArt: FishingArt | undefined
    let voxelBroken = false
    let voxelRebuilding = false
    let voxelRecs: CanvasRecoveryHandle[] = []
    let disposed = false
    assetFailureRef.current = false
    function clearVoxelRecs() {
      for (const rec of voxelRecs) rec.dispose()
      voxelRecs = []
    }
    function bindVoxelRecs(result: FishingArt) {
      clearVoxelRecs()
      const candidates = [result.shore, result.fish, result.light, result.sea]
      for (const item of candidates) {
        if (!(item instanceof HTMLCanvasElement)) continue
        voxelRecs.push(bindCanvasRecovery(item, {
          onLost: () => {
            voxelBroken = true
            loadClassic()
            recovery.onAssetLost(true)
          },
          onRestored: () => {
            voxelBroken = true
            recovery.onAssetRestored(true)
          },
        }))
      }
    }
    function installVoxel(result: FishingArt) {
      if (disposed) return
      voxelArt = result
      voxelBroken = false
      lightReflected = undefined
      bindVoxelRecs(result)
      setArtStatus('ready')
      draw()
    }
    function rebuildVoxel() {
      if (disposed || voxelRebuilding) return
      voxelRebuilding = true
      voxelBroken = true
      loadClassic()
      clearVoxelRecs()
      const nextPromise = import('../rendering/fx/voxelCatch').then(module => module.voxelCatch())
      cachedVoxel.current = nextPromise
      nextPromise.then(result => {
        voxelRebuilding = false
        if (disposed) return
        installVoxel(result)
      }).catch(() => {
        voxelRebuilding = false
        if (disposed) return
        cachedVoxel.current = null
        loadClassic()
        assetFailureRef.current = true
        setArtStatus('failed')
        draw()
      })
    }
    setArtStatus('loading')
    if (cachedVoxel.current) {
      cachedVoxel.current.then(result => {
        if (disposed || voxelRebuilding) return
        installVoxel(result)
      }).catch(() => {
        if (disposed || voxelRebuilding) return
        cachedVoxel.current = null
        loadClassic()
        assetFailureRef.current = true
        setArtStatus('failed')
      })
    } else {
      rebuildVoxel()
    }
    function activeArt() {
      return selected.current && voxelArt && !voxelBroken ? voxelArt : art
    }
    let pixelUnit = 1
    let spriteUnit = 1
    let heightScale = 1
    let lastScale = 0
    let skyScale = 1
    let shoreLift = 0
    let last: number | undefined
    let previous: HudState = hud(run)
    let surfaceRec: CanvasRecoveryHandle
    let backdropRec: CanvasRecoveryHandle
    let lightArtRec: CanvasRecoveryHandle
    let coastRec: CanvasRecoveryHandle | null = null
    let inkRec: CanvasRecoveryHandle | null = null

    function ensureLightArt() {
      lightArtRec?.dispose()
      art.light = makeFishingLight()
      lightArtRec = bindCanvasRecovery(art.light, {
        onLost: () => recovery.onAssetLost(false),
        onRestored: () => {
          makeFishingBackdrop(background)
          recovery.onAssetRestored(true)
        },
      })
    }
    function rebuild2dCaches() {
      makeFishingBackdrop(background)
      backdropRec.markRestored()
      ensureLightArt()
      if (coastAtlas && run.voyage) {
        paintCoastAtlas(coastAtlas, run.voyage)
        coastRec?.markRestored()
      }
      if (inkLayer) {
        cleared.current = null
        inkRec?.markRestored()
      }
    }
    function reloadBrokenImage(img: HTMLImageElement, url: string) {
      if (img.src && img.complete && img.naturalWidth === 0) {
        img.src = ''
        img.src = url
      }
    }
    function restoreVisuals(rebuildCaches: boolean) {
      if (disposed || lifecycle.hidden) return
      surfaceRec.markRestored()
      if (rebuildCaches || backdropRec.isLost() || lightArtRec.isLost() || Boolean(coastRec?.isLost()) || Boolean(inkRec?.isLost())) {
        rebuild2dCaches()
      }
      if (rebuildCaches) {
        reloadBrokenImage(sprites, spritesUrl)
        reloadBrokenImage(art.shore, shoreUrl)
        reloadBrokenImage(art.sea, seaUrl)
        reloadBrokenImage(art.fish, fishUrl)
        if (voxelArt || cachedVoxel.current) rebuildVoxel()
        if (lagoon.current) {
          lagoon.current.updated = -Infinity
          lagoon.current.poseKey = -1
          lagoon.current.ready = false
          if (!lagoon.current.lost) rebuildGearRef.current?.()
        }
        if (light) {
          light.updated = -Infinity
        }
      }
      lightReflected = undefined
      resize()
    }
    function draw() {
      if (disposed || lifecycle.hidden || surfaceRec.isLost()) return
      if (lastScale > 0) ensureSurfaceTransform(ctx, lastScale)
      const lang = currentFishingLang()
      if (run.stage) syncHudDom(adventureHudSnapshot(run, lang))
      const curArt = activeArt()
      const shore = curArt.shore
      if (light && !light.lost && lightReflected !== shore && ('naturalWidth' in shore ? shore.naturalWidth : shore.width)) {
        reflectShore(light, shore, skyScale)
        lightReflected = shore
      }
      const safeCoast = coastAtlas && !coastRec?.isLost() ? coastAtlas : null
      const safeBackdrop = !backdropRec.isLost() ? background : art.light
      drawFishing(ctx, safeBackdrop, run, reduced, skyScale, heightScale,
        sprites.naturalWidth ? sprites : null, spriteUnit, curArt, shoreLift, pixelUnit, light,
        inkLayer && !inkRec?.isLost() ? inkLayer : null, cleared.current,
        selected.current || run.voyage ? lagoon.current : null, safeCoast, lagoon.current?.atlas,
        activeLocale === 'vi', phase5a, bossLabelsRef.current, lowWaterQuality, splash)
      if (splash.event && splash.event !== splashEvent) {
        splashEvent = splash.event
        const voice = fishAudio(run)
        onSound('waterExit', 0, voice.weight, voice.pitch, voice.timbre)
      }
      const underwaterPull = !!run.caught && !splash.crossed && (run.phase === 'reel' || run.phase === 'fight' || run.phase === 'land')
      if (underwaterPull !== waterPulling) {
        if (underwaterPull || !run.caught) onSound(underwaterPull ? 'waterPull' : 'waterReset')
        waterPulling = underwaterPull
      }
      drawCatchPopups(ctx, popups, run.motion, reduced)
    }
    function resize() {
      splash.previousY = undefined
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
      lastScale = scale
      pixelUnit = fishingWidth / clientWidth
      spriteUnit = pixelUnit * fishingSpriteScale(clientWidth, clientHeight)
      ctx.imageSmoothingEnabled = false
      const viewHeight = surface!.height / scale
      shoreLift = 68 * pixelUnit
      lightReflected = undefined
      const rect = surface!.getBoundingClientRect()
      const viewportW = window.innerWidth || clientWidth
      const layoutTop=fishingLayoutTop(surface!)
      const viewportH = window.innerHeight || clientHeight + layoutTop
      const viewportTop = Math.max(0, layoutTop) * pixelUnit
      skyScale = fishingShoreScale(viewHeight - shoreLift, shoreLift, viewportH > viewportW, viewportTop, viewportH * pixelUnit)
      heightScale = (viewHeight - shoreLift - waterline * skyScale) / (fishingHeight - waterline)
      run.waterScale = heightScale
      ctx.setTransform(scale, 0, 0, scale, 0, 0)
      draw()
    }
    const recovery = createRecoveryController({
      isHidden: () => Boolean(lifecycle.hidden),
      isDone: () => run.phase === 'done',
      resetClock: () => { last = undefined },
      onRestore: restoreVisuals,
      onDraw: draw,
      scheduleFrame: () => requestAnimationFrame(frame),
      cancelFrame: id => cancelAnimationFrame(id),
    })
    surfaceRec = bindCanvasRecovery(surface, {
      onLost: () => recovery.onAssetLost(false),
      onRestored: () => recovery.onAssetRestored(true),
    })
    backdropRec = bindCanvasRecovery(background, {
      onLost: () => recovery.onAssetLost(false),
      onRestored: () => {
        makeFishingBackdrop(background)
        backdropRec.markRestored()
        recovery.onAssetRestored(false)
      },
    })
    lightArtRec = bindCanvasRecovery(art.light, {
      onLost: () => recovery.onAssetLost(false),
      onRestored: () => recovery.onAssetRestored(true),
    })
    if (coastAtlas) {
      coastRec = bindCanvasRecovery(coastAtlas, {
        onLost: () => recovery.onAssetLost(false),
        onRestored: () => {
          if (run.voyage) paintCoastAtlas(coastAtlas, run.voyage)
          coastRec?.markRestored()
          recovery.onAssetRestored(false)
        },
      })
    }
    if (inkLayer) {
      inkRec = bindCanvasRecovery(inkLayer.canvas, {
        onLost: () => recovery.onAssetLost(false),
        onRestored: () => {
          cleared.current = null
          recovery.onAssetRestored(false)
        },
      })
    }
    restoreLagoonRef.current = () => {
      recovery.onAssetRestored(true)
    }
    assetLostRef.current = recovery.onAssetLost
    assetRestoredRef.current = recovery.onAssetRestored
    drawNowRef.current = draw
    resetClockRef.current = () => { last = undefined }
    let nextClick = 0
    let lastBeat = -1
    let thunder = -1
    let landed = fishLanded(run)
    let previousFeedback = run.feedbackAt
    const prepareStarted = performance.now()
    function frame(at: number) {
      recovery.clearFrameHandle()
      if (disposed || lifecycle.hidden) return
      if (readyRunRef.current !== run) {
        draw()
        const pass = lagoon.current
        const imagesReady = selected.current ? Boolean(voxelArt && !voxelBroken) : Boolean(art.shore.complete && art.shore.naturalWidth && art.fish.complete && art.fish.naturalWidth)
        const layers = phase5a && run.voyage ? phase5a.regions[run.voyage.coast.habitat as keyof typeof phase5a.regions] : undefined
        const regionReady = !layers || Object.values(layers).every(image => image.complete && image.naturalWidth > 0)
        const modelsReady = fallback2d || Boolean(pass && !pass.lost && pass.ready && pass.loaded && (!run.voyage || pass.voyage === run) && (!run.stage || pass.atlas))
        if (!preparationComplete(prepareStarted, at, imagesReady && modelsReady && regionReady, assetFailureRef.current || Boolean(pass?.assetFailed || pass?.lost))) {
          last = undefined
          recovery.setFrameHandle(requestAnimationFrame(frame))
          return
        }
        if (!imagesReady || !modelsReady) loadClassic()
        readyRunRef.current = run
        setPreparedRun(run)
        last = undefined
      }
      if (frozen.current || menuOpen() || (run.endless && endlessRef.current && (
        endlessRef.current.transitionMs > 0 ||
        endlessRef.current.resumeDelayMs > 0 ||
        endlessRef.current.phase === 'rest' ||
        Boolean(endlessRef.current.stopReason)
      ))) {
        last = undefined
        recovery.setFrameHandle(requestAnimationFrame(frame))
        return
      }
      if (!run.inkLeft) cleared.current = null
      // Slow the entire boss rhythm together, preserving stage budgets and grading.
      if (last !== undefined && at - last > 33) slowFrames++
      else slowFrames = Math.max(0, slowFrames - 1)
      if (slowFrames >= 30) lowWaterQuality = true
      stepFishingFrame(run, clampFrameDelta(last === undefined ? 0 : at - last), reduced)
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
          if (kind && run.lastSize > 0 && run.score > popupScore && (caught === kind || caught === 'pearl')) {
            const fishBounds = run.fish.filter(f => f.readyAt === 0).map(f => ({ left: f.x - 48 * spriteUnit, right: f.x + 48 * spriteUnit,
              top: shoreLift + projectY(f.y, skyScale, heightScale) - 40 * spriteUnit, bottom: shoreLift + projectY(f.y, skyScale, heightScale) + 40 * spriteUnit }))
            const canvasRect = surface!.getBoundingClientRect()
            const hudBounds = Array.from(surface!.parentElement?.querySelectorAll<HTMLElement>('.catch-command, .fishing-header, .catch-mission') ?? [])
              .filter(node => node.getClientRects().length > 0).map(node => {
                const rect = node.getBoundingClientRect()
                return { left: (rect.left - canvasRect.left) * pixelUnit, right: (rect.right - canvasRect.left) * pixelUnit,
                  top: (rect.top - canvasRect.top) * pixelUnit, bottom: (rect.bottom - canvasRect.top) * pixelUnit }
              })
            const popupPosition = choosePopupPosition(popups, run.motion, 640, shoreLift + 136 * skyScale + 12, surface!.clientHeight * pixelUnit - 12,
              [...fishBounds, ...hudBounds, { left: Math.min(320, run.hookX) - 28, right: Math.max(320, run.hookX) + 28, top: shoreLift + 93 * skyScale, bottom: shoreLift + projectY(run.hookY, skyScale, heightScale) + 48 }])
            popupEventRef.current = run.feedbackAt
            popupStartedRef.current = run.motion
            addCatchPopup(popups, { kind, cm: run.lastSize, points: run.score - popupScore, previousRecordCm: recordsRef.current[kind] ?? 0,
              rarity: kind === 'gold' || isGiant(kind) ? 'rare' : 'common', locale: activeLocale,
              labels: catchPopupCopy(activeLocale), now: run.motion,
              x: popupPosition.x, y: popupPosition.y })
            const finalSlot = popups.find(p => p.active && p.started === run.motion)
            if (run.phase === 'done' && finalSlot) finalPopupRef.current = { run, feedbackAt: run.feedbackAt,
              text: finalSlot.text, points: finalSlot.points, recordLabel: finalSlot.recordLabel }
          }
          popupScore = run.score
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
          if (!run.endless) {
            const curio = curios.findIndex(kind => kind === caught)
            if (curio >= 0 && !(curioRef.current & (1 << curio))) {
              curioRef.current |= 1 << curio
              setCurioAlbum(curioRef.current)
              fishingStore.update({ curios: curioRef.current })
            }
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
      const tense = !reduced && lineLoad(run) > .85
      if (tense && !wasTense) vibrate(10)
      wasTense = tense
      if (cue === 'pull' && run.held && !bossWarning(run) && run.motion >= nextClick) {
        const load = lineLoad(run)
        reelSound(load)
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
      if (previous.rehook < 0 && rehookSeconds(run) > 0 && (!splash.event || splash.started !== run.motion)) {
        const voice = fishAudio(run, run.fish[0])
        onSound('splash', 0, voice.weight, voice.pitch, voice.timbre)
      }
      if (previous.phase !== run.phase && run.phase === 'land') {
        const voice = fishAudio(run)
        onSound('lift', 0, voice.weight, voice.pitch, voice.timbre)
      }
      if (hitWater(run) && !previous.impact && !run.caught) {
        const voice = fishAudio(run)
        onSound('splash', 0, voice.weight, voice.pitch, voice.timbre)
      }
      if (run.inkLeft > 0 && !previous.ink) {
        playSound('ink')
        vibrate(50)
      }
      const nextHud = hud(run)
      if (previous.practice !== run.practice || previous.credited !== run.lastCatchCredited || previous.missReason !== run.missReason ||
        previous.warning !== bossWarning(run) || previous.redLeft !== releasePercent(run) || previous.grade !== run.releaseGrade || previous.strained !== run.strained ||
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
          const te = endlessCopy(curLang)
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
        if (run.stage && pondStars(run) > 0 && !badges[run.stage - 1] && stage?.coast) {
          setDiscovered({
            name: sunsetText(stage.coast.species, activeLocale),
            frames: speciesFrames(lagoon.current, coastAtlas && !coastRec?.isLost() ? coastAtlas : null, run, Boolean(stage.boss)),
          })
        } else {
          const freshSpecies = speciesList.find(kind => !(previousBook.counts[kind] ?? 0) && (journal.counts[kind] ?? 0) > 0)
          if (freshSpecies) {
            const name = copy.speciesNames[freshSpecies]
            if (name) setDiscovered({ name, frames: [], kind: freshSpecies })
          }
        }
        setTrophy(run.bossLanded ? trophyPortrait(lagoon.current, run) : '')
        setDay(today)
        setBook(journal)
        const before = objectives(previousBook, today, run.spot)
        const after = objectives(journal, today, run.spot)
        const earned = after.filter((task, i) => task.done && !before[i].done).length
        setReward([
          stageNumber(run.stage) === route.length && run.bossLanded && !badges[run.stage - 1] && 'All ' + areas.length + ' chapters cleared!',
          run.rareCaught && (activeLocale === 'vi' ? 'Cá lăng kính +150 điểm' : 'Prism fish +150 pts'),
          run.stage && progressRef.current.motor && !run.festival.motor && 'Motor reel unlocked in Arcade',
          run.bossLanded && !badges[run.stage - 1] && (activeLocale === 'vi' ? 'Cúp ' + sunsetText(stage.name, activeLocale) : sunsetText(stage.name, activeLocale) + ' trophy'),
          earned && (after.every(task => task.done) ? sunsetText(waters[run.spot], activeLocale) + (activeLocale === 'vi' ? ' hoàn tất!' : ' mastered!') : '+' + earned + (activeLocale === 'vi' ? ' ★ hành trình' : ' route ★')),
          journal.medals > previousBook.medals && (activeLocale === 'vi' ? 'Đã nhận huy chương ngày!' : 'Daily medal earned!'),
        ].filter(Boolean).join(' · '))
      } else recovery.setFrameHandle(requestAnimationFrame(frame))
    }
    const observer = new ResizeObserver(resize)
    const images = [sprites, art.shore, art.sea, art.fish]
    const regionImages = phase5a && run.voyage ? phase5a.regions[run.voyage.coast.habitat as keyof typeof phase5a.regions] : undefined
    if (regionImages) images.push(...Object.values(regionImages))
    function imageError() { assetFailureRef.current = true }
    for (const image of images) { image.addEventListener('load', draw); image.addEventListener('error', imageError) }
    observer.observe(surface)
    resize()
    recovery.onVisibilityChange()
    lifecycle.addEventListener('visibilitychange', recovery.onVisibilityChange)
    window.addEventListener('pageshow', recovery.onPageShow)
    return () => {
      disposed = true
      onSound('waterReset')
      recovery.dispose()
      surfaceRec.dispose()
      backdropRec.dispose()
      lightArtRec.dispose()
      coastRec?.dispose()
      inkRec?.dispose()
      clearVoxelRecs()
      restoreLagoonRef.current = null
      assetLostRef.current = null
      assetRestoredRef.current = null
      drawNowRef.current = null
      resetClockRef.current = null
      light?.dispose()
      observer.disconnect()
      for (const image of images) { image.removeEventListener('load', draw); image.removeEventListener('error', imageError) }
      if (phase5a) disposePhase5aArt(phase5a, draw)
      lifecycle.removeEventListener('visibilitychange', recovery.onVisibilityChange)
      window.removeEventListener('pageshow', recovery.onPageShow)
    }
  }, [run, reduced, onSound, preview, lifecycle, fallback2d])

  useEffect(() => {
    if (!inGame || resting) menu.current?.querySelector<HTMLButtonElement>('.catch-home .primary, .pond-regions button:enabled, .journal-nav [aria-pressed=true], .fishing-controls .primary')?.focus({ preventScroll: true })
    else if (view.phase === 'done') retryButton.current?.focus({ preventScroll: true })
    else castButton.current?.focus({ preventScroll: true })
  }, [view.phase, resting, screen, collection])

  function cast() {
    if (readyRunRef.current !== run || frozen.current || !inGame || lifecycle.hidden || awaitFingerLiftRef.current) return
    const es = endlessRef.current
    if (es && (es.transitionMs > 0 || es.resumeDelayMs > 0 || es.phase === 'rest' || es.stopReason)) return
    if (!((run.stage > 1) && recall(run)) && !castFishing(run)) return
    setView(hud(run))
    syncHudDom()
    playSound('cast')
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
      const te = endlessCopy(currentFishingLang())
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
    playSound('clean')
    setCoachRod(undefined)
    edit(false)
    if (!run.started && run.stage && !run.endless) {
      const next = pondRun(run.seed, progressRef.current, run.stage, gear(equipped.count, rodSkin), {
        winStreak: retention.winStreak,
        assist: run.assistActive,
      })
      next.practice = run.practice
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
    setDiscovered(null)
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
    selectStage(nextAdventure(badges, legacyBadges))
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

  const tasks = stage ? [] : objectives(book, day, run.spot, activeLocale)
  const daily = objectives(book, day, undefined, activeLocale)
  const goal = tasks.find(task => !task.done)?.text ?? copy.arcade.mastered
  const prismReady = !stage && prismConditionMet(run)
  const prismSpot = !stage && !prismReady ? spots.find(place => spotWeather(run.seed, place) === prismWeatherBySpot[place]) : undefined
  const activeWeatherName = sunsetText(weatherNames[run.weather], activeLocale)
  const neededWeatherName = sunsetText(weatherNames[prismWeatherBySpot[run.spot]], activeLocale)
  const weatherHint = stage ? '' : prismReady
    ? (activeLocale === 'vi' ? `✦ ${activeWeatherName} · Cá lăng kính đang xuất hiện!` : `✦ ${activeWeatherName} · Prism fish active here!`)
    : (activeLocale === 'vi'
      ? `${activeWeatherName} · Cá lăng kính cần ${neededWeatherName}${prismSpot ? ` (đang có ở ${sunsetText(waters[prismSpot], activeLocale)})` : ''}`
      : `${activeWeatherName} · Prism needs ${neededWeatherName}${prismSpot ? ` (active in ${waters[prismSpot]})` : ''}`)
  const stars = stage ? pondStars(run) : fishingStars(view.score)
  const popupActive = catchPopupActive(run.feedbackAt, popupEventRef.current, run.motion, popupStartedRef.current)
  const finalPopup = finalCatchPopupFor(finalPopupRef.current, run, run.feedbackAt, run.phase === 'done' && !!stage && stars > 0, !!stage?.boss)
  const target = starGoals[Math.min(stars, 2)]
  const done = view.phase === 'done'
  const paused = stage ? false : view.cue || view.phase === 'land' || view.phase === 'splash' || view.phase === 'celebrate' || view.phase === 'rescue'
  const orderGoal = orderTarget(run.order)
  const orderCount = Math.min(orderGoal, orderProgress(run))
  const uiLang = activeLocale
  const ui = adventureUiLabels(uiLang)
  const stageGoalText = stage ? (run.stage === 30 ? copy.hud.stage30Goal : sunsetText(stage.goal, activeLocale)) : ''
  const stageTipText = stage ? (run.stage === 30 ? copy.hud.stage30Rule : sunsetText(stage.tip, activeLocale)) : ''
  const stageProgress = stage && (stage.boss ? copy.hud.cleanPulls(view.cleanBeats, pulls)
    : stageGoalText + ' · ' + pondCount(run) + '/' + stage.target)
  const bossWin = stars > 0 && run.bossLanded
  const starRow = <span className="catch-stars" aria-label={uiLang === 'vi' ? stars + ' trên 3 sao' : stars + ' of 3 stars'}>
    {starGoals.map((goal, i) => <span key={goal} data-earned={i < stars}>★</span>)}
  </span>
  const missed = view.missReason === 'recalled' ? copy.feedback.recalled
    : view.missReason === 'early' ? copy.feedback.early
    : view.missReason === 'late' ? copy.feedback.late
    : view.missReason === 'wide' ? copy.feedback.wide
    : run.missSide ? (run.missSide > 0 ? copy.feedback.missedRight : copy.feedback.missedLeft)
    : copy.feedback.wide
  const precisionGoal = precisionStars(run.stage)
  const starHint = stage && <small>★★ {starTime(run, 2)}s {uiLang === 'vi' ? 'còn lại' : 'left'} · ★★★ {starTime(run, 3)}s {uiLang === 'vi' ? 'còn lại' : 'left'}{run.voyage ? (uiLang === 'vi' ? ' không mắc lỗi' : ' with no mistakes') : stage.boss && (uiLang === 'vi' ? ' không tuột dây' : ' with no slips')}
    {!!precisionGoal && <> {uiLang === 'vi' ? 'hoặc' : 'or'} ★★ + {run.perfects}/{precisionGoal} {uiLang === 'vi' ? 'Chuẩn' : 'Perfect'}</>}</small>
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
    : run.stage === 38 ? (v.marked ? (uiLang === 'vi' ? 'Cổng băng mở · Bắt cá được đánh dấu' : 'Ice gate open · Catch the marked fish') : (uiLang === 'vi' ? 'Móc cầu tan băng để mở cổng' : 'Hook an orb to melt a gate'))
    : run.stage === 50 ? (v.marked ? (uiLang === 'vi' ? 'Rương mở · Bắt cá được đánh dấu' : 'Chest open · Catch the marked fish') : (uiLang === 'vi' ? 'Móc chìa khóa để mở rương' : 'Hook a key to open a chest'))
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
    ? formatWrongTargetMessage({
        stageNum: run.stage,
        metric: stage.metric,
        tool: stage.tool,
        goalText: sunsetText(stage.goal, activeLocale),
        toolName: stage.tool ? sunsetText(tools[stage.tool][0], activeLocale) : '',
        pearlLit: view.remaining > 0,
        hasFirstCatch: Boolean(v?.firstCatch),
        hud: copy.hud,
      })
    : ''
  const message = view.rehook ? rehookHint
    : view.stealing ? stage ? copy.rescue.stealingStage : copy.rescue.stealingArcade
    : stage?.boss && (view.phase === 'splash' || view.feedback === 'splash') ? copy.boss.bossEscapedRelease
    : view.feedback === 'splash' || view.phase === 'splash' ? (view.impact ? copy.boss.fishCaughtYouMsg : copy.boss.losingBalance)
    : stage && rescue ? (view.tugs === required ? copy.rescue.recovered
      : view.deadline <= 100 * (rescueMs - dodgeMs) / rescueMs ? copy.rescue.inkIncoming : copy.rescue.tapFast)
    : rescue ? (view.tugs === required ? copy.rescue.recovered : run.feedback === 'crab' ? copy.rescue.shakeCrab : copy.rescue.thiefRecover(tugHint))
    : view.guide ? lesson : view.cue === 'bite' ? stage ? copy.boss.coachOnLine(sunsetText(stage.name, activeLocale)) : copy.boss.coachOnLine(copy.speciesNames[run.caught!.kind] ?? catchTypes[run.caught!.kind].label)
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
    : view.feedback === 'tool' && run.stage === 30 ? (run.voyage?.pins === 0
        ? copy.hud.lastPinActivated(Math.max(0, stage.target - pondCount(run)))
        : copy.feedback.currentStopped)
    : view.feedback === 'tool' && run.stage === 74 ? copy.hud.moonLit
    : view.feedback === 'tool' ? sunsetText(tools[stage.tool!][1], activeLocale) + '!'
    : view.feedback === 'minnow' && stage?.coast?.species === 'Jellyfish' ? copy.feedback.photoCaptured
    : view.feedback === 'minnow' && run.stage === 30 && view.credited && stage ? formatStage30CatchMessage(
        run.voyage?.pins ?? 0,
        stage.target - pondCount(run),
        Boolean(run.perfect),
        copy.hud.lastPinRemaining,
        copy.feedback.perfectSpecies,
        copy.hud.stage30Species,
      )
    : view.feedback === 'minnow' && stage?.coast ? (run.perfect ? copy.feedback.perfectSpecies(sunsetText(stage.coast.species, activeLocale)) : sunsetText(stage.coast.species, activeLocale))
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
    : stage?.boss && (view.phase === 'celebrate' || (view.phase === 'done' && run.bossLanded) || (view.feedback && isGiant(view.feedback))) ? bossCelebrationText(sunsetText(stage.name, activeLocale))
    : view.feedback === 'whale' ? copy.feedback.whale
    : view.feedback === 'armor' ? (uiLang === 'vi' ? 'Giáp đỡ được!' : 'Armor deflected!')
    : view.feedback ? (popupActive ? copy.speciesNames[view.feedback as keyof typeof copy.speciesNames] ?? catchTypes[view.feedback].label
      : copy.feedback.caughtCm(copy.speciesNames[view.feedback as keyof typeof copy.speciesNames] ?? catchTypes[view.feedback].label, run.lastSize))
    : view.phase === 'reel' && run.caught ? copy.hud.reelingIn : ''
  const lossTip = done && stage && !stars ? pickLossTip(run, copy) : null
  const stageToolStep = stage?.tool && !stage.boss && view.phase === 'aim'
    ? (run.stage === 30
        ? (view.remaining > 0
            ? (run.voyage?.pins === 0
                ? copy.hud.lastPinRemaining(Math.max(0, stage.target - pondCount(run)))
                : copy.feedback.currentStoppedShort)
            : copy.hud.hookPinToStop)
        : copy.hud.stepToolThenTarget(view.remaining > 0 ? 2 : 1, sunsetText(tools[stage.tool][0], activeLocale), sunsetText(stage.goal, activeLocale)))
    : ''
  const species = Number(Boolean(progress.album & 1)) + Number(Boolean(progress.album & 2)) + Number(Boolean(progress.album & 4))
  const unlocked = [
    progress.motor && !run.festival.motor && 'Motor reel',
    progress.album && !run.festival.album && 'Anchor belt + Precision rod + Disco shark',
    species === 3 && (run.festival.album & 7) !== 7 && 'Crane',
  ].filter(Boolean)
  function pointerDown(event: React.PointerEvent<HTMLElement>) {
    if (readyRunRef.current !== run) return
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
      if (readyRunRef.current !== run || frozen.current || lifecycle.hidden || !inGame) return
      const rect = canvas.current.getBoundingClientRect()
      const pixel = fishingWidth / canvas.current.clientWidth
      const layoutTop=fishingLayoutTop(canvas.current)
      const viewportW = window.innerWidth || rect.width
      const viewportH = window.innerHeight || canvas.current.clientHeight + layoutTop
      const sky = fishingShoreScale((canvas.current.clientHeight - 68) * pixel, 68 * pixel, viewportH > viewportW, Math.max(0, layoutTop) * pixel, viewportH * pixel)
      const fish = run.fish[0]
      const hooked = tapBoss(run, (event.clientX - rect.left) * canvas.current.clientWidth / rect.width * pixel - fish.x,
        ((event.clientY - rect.top) * canvas.current.clientHeight / rect.height - 68) * pixel - projectY(fish.y, sky, run.waterScale),
        pixel * fishingSpriteScale(rect.width, rect.height))
      if (hooked) {
        setView(hud(run))
        drawNowRef.current?.()
        playSound('cast')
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
    if (readyRunRef.current !== run || frozen.current || lifecycle.hidden || !inGame || !canCommandBarAct(run) || awaitFingerLiftRef.current) return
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
    if (event.type !== 'pointerup') {
      if (holding.current === event.pointerId || wipe.current.id === event.pointerId) cancelInput()
      return
    }
    awaitFingerLiftRef.current = false
    if (wipe.current.id === event.pointerId) {
      wipe.current.id = -1
      if (event.type === 'pointerup' && !wipe.current.moved && (run.phase === 'aim' || (run.stage > 1 && run.phase === 'cast'))) cast()
    }
    if (holding.current === event.pointerId) {
      release()
      drawNowRef.current?.()
    }
  }

  const preparing = inGame && preparedRun !== run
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
  const rodShortName = adventureRodLabel(activeGear.rodId, uiLang)
  const hasRodEffects = Boolean(adv?.assistActive || view.shield || view.magnet > 0 || view.ice > 0 || view.turbo > 0 || view.freeze > 0 ||
    (stage?.tool && (view.remaining > 0 || run.stage === 30)))
  const pinToolBadge = run.stage === 30 && stage?.tool && run.voyage
    ? formatStagePinBadge(run.voyage.pins, view.remaining, copy.hud.pinsLeft)
    : null
  const adventureMission = stage && adv
    ? resolveAdventureMissionDisplay({
        practice: Boolean(view.practice),
        practiceText: view.phase === 'cast' ? copy.practice.waiting : view.feedback === 'miss' ? copy.practice.waterMiss : copy.practice.prompt,
        practiceDone: view.feedback === 'practice',
        practiceDoneText: copy.practice.done,
        beforeCast,
        tip: run.stage === 30 ? copy.hud.hookPinToStop : sunsetText(stage.tip, activeLocale),
        isBoss: Boolean(stage.boss),
        wrongTargetMsg,
        message,
        phase: view.phase,
        stage: run.stage,
        tapToRecallText: copy.hud.tapToRecall,
        reelingInText: copy.hud.reelingIn,
        stageToolStep: stageToolStep && view.phase === 'aim' ? stageToolStep : '',
        stageOneEmpty: run.stage === 1 && !pondCount(run),
        waitForRingText: copy.hud.waitForRing,
        stripPhase: adv.stripPhase,
      })
    : null
  const castLabel = adv ? adv.ariaLabel
    : view.rehook ? rehookHint : rescue || view.cue ? action : view.phase === 'cast' && stage && !view.practice && run.stage > 1 ? copy.hud.tapToRecall
    : view.phase !== 'aim' ? copy.hud.lineInUse : view.started ? copy.hud.tapToCast : copy.hud.tapToStartCast
  const showVoxel = voxel && artStatus === 'ready'
  const waterInput = {
    onPointerDown: pointerDown, onPointerMove: pointerMove, onPointerUp: pointerRelease,
    onPointerCancel: pointerRelease, onLostPointerCapture: pointerRelease,
  }
  const dailyHint = done && !isEndless && <small>{copy.result.dailyLine(daily.find(task => !task.done)?.text ?? copy.result.dailyComplete)}</small>
  const disabled = preparing || (done && !isEndless) || resting || !inGame || endlessBusy
  const te = endlessCopy(uiLang)
  const currentWeek = isoWeekInfo(Date.now()).weekCode
  const currentWeeklyScore = weeklyBestForCode(endlessBest, currentWeek)?.score ?? null
  const endlessPhaseNum = !endlessState ? 1 : endlessState.phase === 'build' ? 1 : endlessState.phase === 'peak' ? 2 : endlessState.phase === 'ease' ? 3 : 4
  const endlessRecoverOpen = Boolean(endlessState && canRecoverHeart(endlessState))
  const endlessRefillPower = endlessState ? refillPowerForNextBuild(endlessState, progressRef.current, equipped.count, endlessState.slots) : null
  const endlessRefillOpen = Boolean(endlessState && canRefillSlot(endlessState, progressRef.current, equipped.count))
  const panelCopy = landscapePanelCopy(uiLang)
  const rodMeta = rodPassiveInfo(activeGear.rodId, uiLang)
  const useSidePanel = Boolean(adventurePlay && wideLandscape)
  useEffect(() => {
    if (!useSidePanel) return
    syncHudDom()
  }, [useSidePanel])
  const rodSlotNode = adventurePlay && <div className="catch-rod-slot" data-rod-id={activeGear.rodId} data-claw-guard={Boolean(adv?.clawGuard)} data-has-effects={(!beforeCast || isEndless) && hasRodEffects ? 'true' : undefined}>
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
        {stage?.tool && (view.remaining > 0 || run.stage === 30) && (pinToolBadge
          ? <span data-tool-pin="true" aria-label={pinToolBadge.label}>{pinToolBadge.text}</span>
          : <span>{view.remaining}{tools[stage.tool][2] > 10 ? 's' : '×'}</span>)}
      </span>
    </div>}
    {useSidePanel && <small className="catch-rod-summary">{rodMeta.summary}</small>}
  </div>
  const headerNode = <header className="fishing-header">
      <h1 id="fishing-title">{collection ? copy.journal.title : choosing ? copy.map.title : home ? 'Sunset Catch' : isEndless ? te.title : stage ? regionName : copy.arcade.title}</h1>
      {(home || choosing) && !collection && <button className="view-button rod-summary" onClick={() => edit(true)}>
        <GearIcon cell={equipped.rodCell} atlas={atlas} fallback="🎣"/> {copy.buttons.rods}
      </button>}
      {beforeCast && run.stage === 1 && !isEndless && !view.practice && <button className="view-button" onClick={startPractice}>{copy.buttons.practice}</button>}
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
      {collection ? <button className="view-button" onClick={() => setJournalPage(null)}>{copy.buttons.back}</button>
        : home ? onClose && <button className="view-button" onClick={close} aria-label={copy.buttons.backToDock}>{copy.buttons.dock}</button>
        : inGame && !done && !resting && view.practice ? <button className="view-button" onClick={skipPractice}>{copy.buttons.skip}</button>
        : beforeCast && stage && !isEndless ? <button className="view-button catch-map-btn" onClick={() => setScreen('map')}>{copy.buttons.map}</button>
        : inGame && !resting && ((isEndless && !endlessEnded) || (view.started && !done)) ? <button className="view-button catch-pause-btn" aria-label={copy.buttons.pause} onClick={togglePause}>{adventurePlay ? 'Ⅱ' : copy.buttons.pause}</button>
        : <button className="view-button" onClick={goHome}>{copy.buttons.home}</button>}
    </header>
  const hudNode = (((!done && inGame && !resting) || (isEndless && !endlessEnded && inGame && !resting))) && (
    <div className="catch-hud-wrap" data-side={useSidePanel || undefined}>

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
              <span className="catch-mission endless-goal-text" role="status">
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
        <div className="catch-hud" data-frenzy={view.frenzy > 0} data-practice={view.practice}>
          {useSidePanel && <div className="catch-side-goal-head">
            <span className="catch-side-goal-label">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.5" fill="currentColor" />
              </svg>
              {panelCopy.goalLabel}
            </span>
          </div>}
          {stage && adv ? <div className="catch-score pond-score" data-kind={stage.metric}>
            {!stage.coast && kinds.some(kind => kind === stage.metric) && <i className="catch-icon" />}
            {view.practice ? <b><span className="practice-pill">{copy.practice.badge}</span></b>
              : stage.boss ? <div className="catch-boss-head">
              <b ref={stripGoalRef}>{adv.stripGoal}</b>
              {(run.stage === 100 || run.stage === 116 || run.stage === 120) && <div className="catch-milestones" aria-hidden="true">
                {([1, 2, 3] as const).map(step => <span key={step} data-reached={adv.phaseIndex >= step}>{step}</span>)}
              </div>}
            </div> : <>
              <b ref={stripGoalRef}>{adv.stripGoal}</b>
              <progress aria-label={stageGoalText} value={pondCount(run)} max={stage.target} />
            </>}
          </div> : <div className="catch-score">
            <div>{starRow} {view.shield && <span aria-label={copy.hud.shieldReady}>🛡️</span>} <b>{view.score}</b> {stars < 3 ? '/ ' + target : (uiLang === 'vi' ? 'điểm' : 'pts')}</div>
            <progress aria-label="Score toward star goal" value={Math.min(view.score, target)} max={target} />
          </div>}
          {view.practice ? <strong className="catch-clock" data-frozen="true" role="timer" aria-label={copy.practice.noTimerAria}>∞</strong>
            : <strong className="catch-clock" data-frozen={view.freeze > 0} role="timer" data-urgent={view.time <= 15}
              data-low={!paused && view.time <= 10} data-final={!paused && view.time <= 5} key={view.time}>
              {paused && <small aria-label="Paused">Ⅱ </small>}{Math.floor(view.time / 60)}:{String(view.time % 60).padStart(2, '0')}
            </strong>}
          {stage && adv && adventureMission ? <span ref={adventureMission.live ? stripPhaseRef : null} className="catch-mission" data-dive={!!(adventureMission.live ? adv.rehook : view.rehook)} data-has-icon={useSidePanel || undefined} role="status">
            {useSidePanel && <span className="catch-rule-icon" aria-hidden="true">{run.stage === 35 ? "⚡" : "ℹ"}</span>}{adventureMission.text}
          </span>
          : rescue ? <span className="visually-hidden" role="status">{message}</span> : view.cue ? <span className="visually-hidden" role="status">{action}</span>
          : message ? <span className="catch-mission" data-dive={!!view.rehook} role="status">{message}</span>
          : <span className="catch-mission" data-kind={run.order} data-complete={orderCount === orderGoal}>
            {orderCount === orderGoal ? copy.arcade.missionComplete : <>
              {run.order !== 'combo' && <i className="catch-icon" />}
              {copy.arcade.missions[run.order]} {orderCount}/{orderGoal}
            </>} · +{orderBonus} {uiLang === 'vi' ? 'điểm' : 'pts'}
          </span>}
        </div>
        )}
    </div>
  )
  const assistNode = showPreCastAssist && <div className="catch-assist-banner" data-active={run.assistActive} role="region"
      aria-label={uiLang === 'vi' ? 'Trợ lực Nước Êm' : 'Calm Water Assist'}>
      <span>{run.assistActive
        ? (uiLang === 'vi' ? '💧 Trợ lực Nước Êm · Tối đa 2★' : '💧 Calm Water Assist · Max 2★')
        : (uiLang === 'vi' ? 'Trợ lực đã tắt · Mở 3★' : 'Assist Off · 3★ OK')}</span>
      <button type="button" className="view-button catch-assist-btn" onClick={toggleAssist}>
        {run.assistActive ? (uiLang === 'vi' ? 'Tắt' : 'Turn off') : (uiLang === 'vi' ? 'Bật' : 'Turn on')}
      </button>
    </div>
  const endlessRestNode = endlessInRest && endlessState && (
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
    )
  const portraitDockNode = adventurePlay && !endlessInRest && adv && <div className="catch-dock" data-pending-power={view.pendingPower ?? ''}>
      {view.pendingPower && <span className="catch-pending-badge"
        aria-label={uiLang === 'vi' ? '1 vật phẩm chờ nạp vào ô trống' : '1 power-up queued for next empty slot'}
        title={uiLang === 'vi' ? '1 vật phẩm chờ nạp vào ô trống' : '1 power-up queued for next empty slot'}>+1</span>}
      {([0, 1] as const).map(index => {
        const key = index ? view.right : view.left
        const item = key && { ...powers[key], ...sunsetPower(key, activeLocale) }
        const phaseEligible = !key || !run.endless || eligibleSlotPower(run, key)
        const slotDisabled = !item || !phaseEligible || Boolean(isEndless && endlessState && (endlessState.transitionMs > 0 || endlessState.resumeDelayMs > 0))
        return <button key={index} type="button" className="catch-item-slot" data-slot={index} data-locked-phase={Boolean(item && !phaseEligible) || undefined} disabled={slotDisabled}
          aria-label={item ? (uiLang === 'vi' ? 'Dùng ' + item.name : 'Use ' + item.name + ' · ' + item.hint) : (uiLang === 'vi' ? 'Ô trống ' + (index + 1) : 'Empty slot ' + (index + 1))}
          onClick={() => {
            if (readyRunRef.current !== run || frozen.current || lifecycle.hidden || !usePower(run, index)) return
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
    </div>
  const sideItemsNode = adventurePlay && !endlessInRest && adv && (
    <div className="catch-items-group" data-pending-power={view.pendingPower ?? ''}>
      {view.pendingPower && <span className="catch-pending-badge"
        aria-label={panelCopy.pendingHint}
        title={panelCopy.pendingHint}>+1</span>}
      <div className="catch-items-grid">
        {([0, 1] as const).map(index => {
          const key = index ? view.right : view.left
          const item = key && { ...powers[key], ...sunsetPower(key, activeLocale) }
          const phaseEligible = !key || !run.endless || eligibleSlotPower(run, key)
          const slotDisabled = !item || !phaseEligible || Boolean(isEndless && endlessState && (endlessState.transitionMs > 0 || endlessState.resumeDelayMs > 0))
          const statusText = !item ? panelCopy.slotItem : !phaseEligible ? panelCopy.slotLocked : panelCopy.slotReady
          return <button key={index} type="button" className="catch-item-slot catch-item-slot-wide" data-slot={index} data-locked-phase={Boolean(item && !phaseEligible) || undefined} disabled={slotDisabled}
            aria-label={item ? (uiLang === 'vi' ? 'Dùng ' + item.name : 'Use ' + item.name + ' · ' + item.hint) : (uiLang === 'vi' ? 'Ô trống ' + (index + 1) : 'Empty slot ' + (index + 1))}
            onClick={() => {
              if (readyRunRef.current !== run || frozen.current || lifecycle.hidden || !usePower(run, index)) return
              setView(hud(run))
              syncHudDom()
              onSound('clean')
              vibrate(15)
              castButton.current?.focus({ preventScroll: true })
            }}>
            <span className="catch-item-key" aria-hidden="true">[{index + 1}]</span>
            {item ? <GearIcon cell={item.cell} atlas={atlas} fallback={item.icon} /> : (
              <svg className="catch-empty-bag" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M6 8h12l1.2 12H4.8L6 8z" />
                <path d="M9 8V6a3 3 0 0 1 6 0v2" />
              </svg>
            )}
            <span className="catch-item-copy">
              <strong>{item ? item.name : panelCopy.emptySlot}</strong>
              <small>{statusText}</small>
            </span>
          </button>
        })}
      </div>
      <div className="catch-key-strip" aria-hidden="true">
        <span><kbd>Space</kbd> {panelCopy.shortcutCast}</span>
        <span><kbd>1</kbd> <kbd>2</kbd> {panelCopy.shortcutUse}</span>
      </div>
    </div>
  )
  const sideCommandNode = adventurePlay && !endlessInRest && adv && (
    <div className="catch-side-footer">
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

    </div>
  )
  const sceneNode = (
    <div className="fishing-scene">
      {preparing && <div role="status" className="catch-preparing" style={{ position: 'absolute', inset: 0, zIndex: 30, display: 'grid', placeItems: 'center', background: '#30283f', color: '#fff4d0', pointerEvents: 'none' }}>
        {copy.preparing}
      </div>}
      <button ref={castButton} aria-hidden={disabled} type="button" className="fishing-water" aria-label={castLabel}
        disabled={disabled}
        aria-disabled={adv ? !adv.canAct : (view.phase !== 'aim' && !(stage && !view.practice && run.stage > 1 && view.phase === 'cast') && view.phase !== 'fight' && (!rescue || view.stealing || view.tugs === required))}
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
      {home && !collection && <FishingHome badges={badges} legacyBadges={legacyBadges} play={selectStage} openMap={() => setScreen('map')}
        journal={setJournalPage} daily={daily.filter(task => task.done).length} winStreak={retention.winStreak}
        endlessWeeklyScore={currentWeeklyScore} onOpenEndless={() => setEndlessPrep({})} locale={activeLocale} standalone={!onClose} />}
      {choosing && <FishingMap legacyRodCount={equipped.count} badges={badges} legacyBadges={legacyBadges} play={selectStage} stage={run.stage}
        winStreak={retention.winStreak} assistEnabled={retention.assistEnabled} onToggleAssist={toggleAssist}
        endlessWeeklyScore={currentWeeklyScore} onOpenEndless={() => setEndlessPrep({})} locale={activeLocale} />}
      {!useSidePanel && hudNode}
      {((!done && inGame && !resting) || (isEndless && !endlessEnded && inGame && !resting)) && <>
        {inGame && !done && !resting && stage && !isEndless && (view.practice
          ? <span className="water-hint" data-practice="true">{view.phase === 'cast' ? copy.practice.waterCast : view.feedback === 'miss' ? copy.practice.waterMiss : copy.practice.waterAim}</span>
          : beforeCast && view.feedback === 'practice' && <span key="practice-done" className="water-hint" data-practice="true">{copy.practice.done}</span>)}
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
          <small>{sunsetText(waters[run.spot], activeLocale)} · {goal}</small>
          <div className="catch-weather" data-prism={prismReady}>
            <span>{weatherHint}</span>
            <button className="view-button" type="button" onClick={() => retry(true)}>{uiLang === 'vi' ? 'Đổi thời tiết' : 'New weather'}</button>
          </div>
          <button className="view-button" type="button" onClick={() => setJournalPage('Daily')}>{copy.arcade.dailyTasks(daily.filter(task => task.done).length)}</button>
        </div>}
        {!stage && view.started && !view.cue && !rescue && <div className="catch-chain" data-active={view.frenzy > 0}>
          {view.frenzy ? copy.arcade.frenzy(view.frenzy)
            : view.combo >= 5 ? copy.arcade.comboRow(view.combo) : view.combo > 0 ? copy.arcade.comboToFrenzy(view.combo) : ''}
          {view.combo > 1 && copy.arcade.multiplier(fishingMultiplier(view.combo))}
        </div>}
        {!popupActive && view.feedback && run.awarded > 0 && run.lastCatch && (view.feedback === run.lastCatch || view.feedback === 'pearl') &&
          <b className="catch-gain" data-perfect={run.perfect} key={view.score} aria-hidden="true">{run.perfect && '✦ '}+{run.awarded}</b>}
        {stage && view.feedback && view.credited && (view.feedback === 'minnow' || view.feedback === 'puffer' || view.feedback === 'gold') &&
          <b className="catch-gain adventure-pop" data-perfect={run.perfect} key={run.feedbackAt} aria-hidden="true">
            {run.perfect ? copy.hud.perfectBadge(1) : stage.metric === 'combo' ? `${run.combo}×` : `${pondCount(run)}/${stage.target}`}
          </b>}
      </>}
      {!stage && !resting && (view.cue || rescue) && <div className="fishing-coach" data-boss={false} data-coast={false} data-cue={result ? (view.strained || view.grade === 'short' ? 'miss' : 'success') : view.warning ? 'ready' : rescue ? 'rescue' : view.cue} aria-hidden="true">
        <span key={action}>{result ? (view.strained || view.grade === 'short' ? '×' : '✓') : view.cue === 'bite' ? (showVoxel ? <img width="40" height="32" src={crabUrl} alt="" /> : '🦀')
          : run.feedback === 'crab' ? '🦀' : view.stealing ? '🐙' : rescue && view.tugs === required ? '✓' : view.cue === 'release' ? '✋' : '👇'}</span>
        <div>
          <small>{result ? copy.boss.coachWaitGreen : view.warning ? copy.boss.coachHoldUntilRed : rescue ? (run.feedback === 'crab' ? copy.rescue.crabPrefix : copy.rescue.thiefPrefix) + view.tugs + '/' + required : view.cue === 'bite' ? copy.boss.coachHoldOnGreenUpper
            : view.cue === 'release' ? copy.boss.coachLiftFinger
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
          <small>{stage ? copy.hud.stageLeft(stageNumber(run.stage), view.time) : copy.hud.spotLeft(sunsetText(waters[run.spot], activeLocale), view.time)}</small>
          <h2>{copy.hud.paused}</h2>
          <strong>{stage ? stageProgress : view.score + (uiLang === 'vi' ? ' điểm' : ' pts')}</strong>
          {stage && run.stage === 30 && <p className="pin-stage-rule">{stageTipText}</p>}
          {stage && <details className="catch-details">
            <summary>{copy.hud.tipsAndRods}</summary>
            {run.stage !== 30 && <p>{stageTipText}</p>}
            <small>{equipped.rod} · {rodPassiveInfo(equipped.rodId, uiLang).summary}</small>
            {run.slots.map(key => key && <small key={key}>{sunsetPower(key, activeLocale).name} · {sunsetPower(key, activeLocale).hint}</small>)}
            {starHint}
            {run.gear && <button className="view-button" onClick={() => {
              if (window.confirm(copy.rods.confirmRestart)) {
                selectStage(run.stage)
                setCoachRod(undefined)
                edit(true)
              }
            }}>{copy.buttons.changeRod}</button>}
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
      {!resting && view.impact && <strong className="fishing-splash" aria-hidden="true">{stage?.boss ? copy.boss.bossEscapedOverlay : copy.boss.fishCaughtYouOverlay}</strong>}
      {(((done && !isEndless) || endlessEnded) || collection) && <div key={collection ? "book" : "result"} className="fishing-result">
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
            <h3>{copy.journal.trophiesHeading(route.filter(id => pondStages[id-1].boss && badges[id-1]).length, totalBosses)}</h3>
            <div>{route.map(id => pondStages[id-1].boss &&
              <span key={id} data-earned={!!badges[id-1]}>{badges[id-1] ? '★ ' : ''}{sunsetText(pondStages[id-1].name, activeLocale)}</span>)}</div>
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
              <b>{sunsetText(waters[place], activeLocale)}</b>
              {objectives(book, day, place, activeLocale).map(task => <span key={task.metric} data-earned={task.done}>{task.done && '★ '}{task.text}</span>)}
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
          <h3>{activeLocale === 'vi' ? 'Cẩm nang ven biển' : 'Coastal guide'} · {activeCoasts.filter(id => badges[id - 1]).length}/{activeCoasts.length}</h3>
          {activeCoasts.map(id => {
            const coast = pondStages[id - 1].coast!
            const unlocked = Boolean(badges[id - 1])
            const rarity = coastRarity(id)
            const rarityLabel = activeLocale === 'vi' ? ({ Common: 'Thường', Uncommon: 'Ít gặp', Rare: 'Hiếm', Epic: 'Sử thi', Legendary: 'Huyền thoại' } as Record<string,string>)[rarity] ?? rarity : rarity
            return <details className="coast-entry" key={id}>
              <summary>{activeLocale === 'vi' ? 'Màn' : 'Stage'} {stageNumber(id)} · {unlocked ? `${sunsetText(coast.species, activeLocale)} · ${rarityLabel}` : '???'}</summary>
              {unlocked && <CoastPortrait id={id} />}
              {unlocked && <small className="coast-rarity" data-rarity={rarity.toLowerCase()}>{rarityLabel}</small>}
              <b>{unlocked ? sunsetText(coast.name, activeLocale) : copy.undiscoveredCoast}</b>
              <p>{unlocked ? sunsetText(coast.lesson, activeLocale) : copy.revealCoastStage}</p>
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
          <small>{copy.result.stageHeader(stageNumber(run.stage), bossWin)}</small>
          {bossWin && trophy && <img className="boss-trophy" src={trophy} alt="" />}
          <h2>{bossWin ? sunsetText(stage.name, activeLocale) : stars ? copy.result.stageClear : run.stage === 30 && view.time > 0 ? copy.result.outOfPins : copy.result.timesUp}</h2>
          {stars ? starRow : <strong>{stageProgress}</strong>}
          {(run.assistCommitted || run.assistActive) && <small className="catch-assist-tag">
            {uiLang === 'vi' ? 'Trợ lực Nước Êm · Tối đa 2★' : 'Calm Water Assist · Max 2★'}
            {badges[run.stage - 1] === 3 ? (uiLang === 'vi' ? ' · Kỷ lục 3★ giữ nguyên' : ' · 3★ best preserved') : ''}
          </small>}
          {!stars && assistEligibleHere && retention.assistEnabled && <small className="catch-assist-ready">
            {uiLang === 'vi' ? '💧 Trợ lực Nước Êm sẵn sàng cho lượt sau (Tối đa 2★)' : '💧 Calm Water Assist ready next try (Max 2★)'}
          </small>}
          {!stars && stage.boss && bossMistake && <p>{bossMistake}</p>}
          {!stars && run.stage === 30 && <p className="pin-stage-rule">{stageTipText}</p>}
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
          {!stars && lossTip && <p className="loss-tip"><strong>{copy.result.tipLabel}:</strong> {lossTip}</p>}
          {stars > 0 && discovered && <SpeciesDiscovery discovered={discovered} title={copy.result.newSpeciesTitle} reduced={reduced || suspended} />}
          {stars > 0 && !nextStage && <strong>{copy.result.allStarsEarned(route.length * 3)}</strong>}
          {stars > 0 && run.gear && rodRequirements.map((needed, i) => needed > run.gear!.count && needed <= equipped.count &&
            <strong className="catch-reward" role="status" key={rods[i]}>{copy.rods.unlockedBanner(rods[i])}</strong>)}
          <small>{nextRod(badges, equipped.count, activeLocale)}</small>
          <details className="catch-details">
            <summary>{copy.result.details}</summary>
            {!!stars && <strong>{stageProgress}</strong>}
            {!stars && run.stage !== 30 && <p>{stageTipText}</p>}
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
          <ResultPoints score={view.score} reduced={reduced || suspended} locale={activeLocale} />
          <div className="catch-haul">
            {haulKinds.filter(kind => run.count[kind]).map(kind =>
              <span key={kind} data-kind={kind} aria-label={(copy.speciesNames[kind] ?? catchTypes[kind].label) + ' × ' + run.count[kind]}>
                <i className="catch-icon" />×{run.count[kind]}
              </span>)}
          </div>
          {discovered && <SpeciesDiscovery discovered={discovered} title={copy.result.newSpeciesTitle} reduced={reduced || suspended} />}
          {unlocked.length > 0 && <strong className="catch-reward">{unlocked.join(' + ')} unlocked!</strong>}
          <details className="catch-details">
            <summary>{copy.result.details}</summary>
            {reward && <strong className="catch-reward">{reward}</strong>}
            {stars < 3 && <small>{copy.result.ptsToNextStar(target - view.score)}</small>}
            <small>{sunsetText(waters[run.spot], activeLocale)} · {goal}</small>
            {dailyHint}
          </details>
        </>}
      </div>}
    </div>
  )
  return <section inert={suspended} ref={menu} className="fishing" data-screen={collection ? 'journal' : screen} data-adventure={Boolean(stage && inGame)} data-adventure-play={adventurePlay} data-side-panel={useSidePanel || undefined} data-endless={isEndless || undefined} data-assist-banner={showPreCastAssist || undefined} data-resting={resting} data-voxel={showVoxel} data-reduced={reduced} role="dialog" aria-modal="true" aria-labelledby="fishing-title">
    {sceneNode}
    {useSidePanel ? (
      <aside className="catch-side-panel" aria-label={panelCopy.goalLabel}>
        {headerNode}
        <div className="catch-side-scroll">
          <div className="catch-side-scroll-inner">
            {hudNode}
            {assistNode}
            {rodSlotNode}
            {endlessInRest ? endlessRestNode : sideItemsNode}
          </div>
        </div>
        {sideCommandNode}
      </aside>
    ) : <>
      {rodSlotNode}
      {headerNode}
      {assistNode}
      {endlessRestNode}
      {portraitDockNode}
    </>}
    {((inGame && (endlessEnded || (done && !isEndless) || resting || (!stage && beforeCast))) || (!inGame && home && !collection && !editing && !endlessPrep)) && <div className="fishing-controls" data-home-panel={!inGame || undefined}>
      {!inGame && <div className="catch-home-side-panel">
        <p className="catch-home-side-lead">{uiLang === 'vi' ? 'Tiến độ & Phím tắt' : 'Progress & Shortcuts'}</p>
        <div className="catch-home-side-stats">
          <span>{uiLang === 'vi' ? 'Nhiệm vụ ngày' : 'Daily tasks'}: <b>{daily.filter(task => task.done).length}/3</b></span>
          <span>{uiLang === 'vi' ? 'Ngôi sao hành trình' : 'Route stars'}: <b>{visible.reduce((sum, n) => sum + n, 0)}/{route.length * 3}</b></span>
        </div>
        <div className="catch-key-strip" aria-hidden="true">
          <span><kbd>Space</kbd> {panelCopy.shortcutCast}</span>
          <span><kbd>1</kbd> <kbd>2</kbd> {panelCopy.shortcutUse}</span>
        </div>
      </div>}
      {finalPopup && <p className="catch-final-popup" role="status">{finalPopup.text} · +{finalPopup.points}{finalPopup.recordLabel && ' · ' + finalPopup.recordLabel}</p>}
      {!stage && beforeCast && <div className="catch-side-intro">
        <strong>{copy.arcade.introTitle(fishingGoal, fishingTime / 1000)}</strong>
        <small>{sunsetText(waters[run.spot], activeLocale)} · {goal}</small>
        <div className="catch-weather" data-prism={prismReady}>
          <span>{weatherHint}</span>
          <button className="view-button" type="button" onClick={() => retry(true)}>{uiLang === 'vi' ? 'Đổi thời tiết' : 'New weather'}</button>
        </div>
        <button className="view-button" type="button" onClick={() => setJournalPage('Daily')}>{copy.arcade.dailyTasks(daily.filter(task => task.done).length)}</button>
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
        <button className="primary" onClick={togglePause}>{copy.buttons.continue}</button>
        <button className="view-button" onClick={() => selectStage(run.stage)}>{copy.buttons.restart}</button>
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
          {stars && nextStage && nextIndex !== run.stage ? mastery ? copy.buttons.huntStars : copy.buttons.nextStage : stars ? copy.buttons.replayStage : copy.buttons.tryAgain}
        </button>
        {stars > 0 && run.stage === route.length && unplayedBonus.length > 0 && (
          <button type="button" className="view-button" onClick={() => selectStage(unplayedBonus[0])}>
            {uiLang === 'vi' ? `Màn bổ sung (${unplayedBonus.length})` : `Bonus stages (${unplayedBonus.length})`}
          </button>
        )}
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
    {pending && !endlessEnded && <button className="view-button save-pending" onClick={() => void fishingStore.flush()}>{copy.buttons.saveRetry}</button>}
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
      apply={equip} close={() => { setCoachRod(undefined); edit(false) }} locale={activeLocale} />}
  </section>
}
