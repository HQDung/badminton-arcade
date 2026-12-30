import { fishingPersonalGoals } from './personalGoals'
import { ChallengeCard } from './ChallengeCard'
import { replayCopy } from '../i18n/replayCopy'
import { readPin, writePin, type PinnedCatch } from '../modes/challenge/catchCard'
import { todayChallenge, type Challenge } from '../modes/challenge/dailyChallenge'
import { tellPlayed } from '../../../plays'
import { useEffect, useEffectEvent, useId, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { cancelFishingHold } from '../gameplay/fishingInput'
import lagoonAssetUrl from '../../../assets/fishing/soft/lagoon.glb?url'
import voyageAssetUrl from '../../../assets/fishing/soft/voyage.glb?url'
import { sunsetText, sunsetPower } from '../i18n/sunsetLocale'
import { fishingLayoutTop } from './fishingLayout'
import { catchPopupActive, finalCatchPopupFor, type FinalCatchPopup } from '../rendering/fx/catchPopup'
import { bonusStages, nextAdventure, route, stageNumber, visibleStars } from '../modes/pond/adventure'
import { sweepTrialCopy, endlessCopy, fishingCopy, landscapePanelCopy, localeStorageKey, readLocale, rodGuideCopy, type Locale } from '../i18n/fishingI18n'
import { isoWeekInfo, isEndlessUnlocked } from '../modes/endless/endlessSchedule'
import {
  ENDLESS_PAUSE_RESUME_MS,
  buildEndlessPhaseRun,
  canRecoverHeart,
  canRefillSlot,
  createEndlessSession,
  endEndlessRun,
  refillPowerForNextBuild,
  resolveEndlessRest,
  type EndlessRestChoice,
  type EndlessSession,
  type EndlessStopReason,
} from '../modes/endless/endless'
import { EndlessPrepSheet, EndlessResultView } from './EndlessSheets'
import { nextRod, gear, rodIndex, rodPassiveInfo, rodProgress, rodRequirements, rods } from '../gameplay/fishingRods'
import { GearIcon, RodSheet } from './RodSheet'
import { usePower } from '../gameplay/fishingPowers.hot'
import type { FishingLifecycle } from '../app/fishingPlatform'
import { FishingHome, FishingMap, type JournalPage } from './FishingMenu'
import { bindCanvasRecovery, type CanvasRecoveryHandle } from '../gameplay/fishingRecovery'
import { tools } from '../modes/voyage/voyage'
import type { Lagoon } from '../rendering/lagoon/lagoon'
import { canRecall, starTime, pondCount, pondStages, recall, tugGoal } from '../modes/pond/pond.hot'
import { localDay, readJournal, waters } from '../gameplay/fishingJournal'
import { loadFestival, fishingStore, recordEndlessRunBest, weeklyBestForCode } from '../save/fishingSave'
import type { FishingSound } from '../audio/fishingAudio'
import { ASSIST_FAIL_THRESHOLD, clearFailStreakForStageChange, isAssistEligible, nearMissCoach, readRetentionState, setRunAssist } from '../gameplay/fishingRetention'
import { pondRun, fishingShoreScale, fishingSpriteScale, makeFishingRun, takeFestivalReturn, festivalReturnEvent } from '../gameplay/fishing'
import { beginAimHold, releaseAimHold, skipKoiPractice, tapBoss, wipeInk, type Rod, type Spot, fishingMultiplier, orderBonus, castFishing, tugRod, catchTypes, fishingFightCue, hasRehookDecoy, fishingGoal, fishingTime, fishingWidth, rodX, twinDecoyX, type FishingRun } from '../gameplay/fishing.hot'
import { adventureHudSnapshot, adventureRodLabel, adventureSwitchTargetLabel, adventureUiLabels, canCommandBarAct, currentFishingLang, formatStagePinBadge, resolveAdventureMissionDisplay, syncAdventureCommandDom, type AdventureHudSnapshot } from '../gameplay/fishingPrompt'
import type { AudioTimbre } from '../gameplay/fishPersonality'
import { tensionPitch, projectY, type FishingArt } from '../rendering/art/fishingArt.hot'
import { SpeciesDiscovery, StarRow } from './FishingViews'
import { FishingJournal } from './FishingJournal'
import { FishingAssistBanner, FishingHeader, FishingHud } from './FishingHud'
import { EndlessRestDock, PortraitCommandDock, SideCommandFooter, SideItemsGroup } from './FishingCommandDock'
import { ArcadeResultCard, EndlessPauseCard, FishingCoachOverlay, FishingControlsActions } from './FishingResultCards'
import { useEndlessTimer } from './useEndlessTimer'
import { useFishingCanvas } from './useFishingCanvas'
import {
  emptyBadges,
  hud,
  kinds,
  loadCurios,
  loadPhotos,
  loadRecords,
  newRun,
  practiceStorageKey,
  readBest,
  resolveHudPromptState,
  type DiscoveredFish,
} from './fishingHudState'
import { SweepTrial } from './SweepTrial'
import './fishing.css'

export function Fishing({ lifecycle = document, onClose, onSound, muted, onToggleAudio, reduced, preview = false, initialStage, initialSeed, fallback2d = false, locale, onToggleLocale, onHomeChange, sweepEnabled = false, sweepPreview = false, replayEnabled = false, initialChallenge, startOnPlay = false, onPlayed, onCast }: {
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
  onHomeChange?: (onHome: boolean) => void
  sweepEnabled?: boolean
  sweepPreview?: boolean
  replayEnabled?: boolean
  initialChallenge?: Challenge
  startOnPlay?: boolean
  onPlayed?: () => void
  onCast?: () => void
}) {
  const [sweepOpen, setSweepOpen] = useState(sweepPreview)
  const [challenge, setChallenge] = useState(initialChallenge)
  const [pin, setPin] = useState(() => replayEnabled ? readPin() : null)
  const [pinError, setPinError] = useState(false)
  const trialOpen = sweepOpen || Boolean(challenge)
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
  const [largeLayout, setLargeLayout] = useState(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
    return window.matchMedia('(orientation: landscape) and (min-width: 1024px)').matches
  })
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const wide = window.matchMedia('(orientation: landscape) and (min-width: 620px)')
    const large = window.matchMedia('(orientation: landscape) and (min-width: 1024px)')
    const onChange = () => {
      setWideLandscape(wide.matches)
      setLargeLayout(large.matches)
    }
    onChange()
    wide.addEventListener?.('change', onChange)
    large.addEventListener?.('change', onChange)
    return () => {
      wide.removeEventListener?.('change', onChange)
      large.removeEventListener?.('change', onChange)
    }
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
  const recordCandidateRef = useRef<{ run: FishingRun; pin: PinnedCatch } | null>(null)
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
    run.holdAt = undefined
    run.holdAngle = undefined
    syncHudDom()
  }

  // A person lifting their finger or the Space key, not an internal state reset.
  function humanRelease() {
    const es = endlessRef.current
    if (es && (es.transitionMs > 0 || es.resumeDelayMs > 0 || es.phase === 'rest' || es.stopReason)) {
      release()
      return
    }
    if (run.phase === 'aim' && run.holdAt !== undefined) {
      const castNow = releaseAimHold(run)
      release()
      if (castNow) {
        if (!preview) { onPlayed?.(); onCast?.() }
        setView(hud(run))
        playSound(run.gear?.rodId === 8 ? 'carpet' : 'cast')
        if (!useSwitch) vibrate(8)
      }
      return
    }
    release()
  }

  function press(source: number | 'keyboard', allowHold = true) {
    if (readyRunRef.current !== run || frozen.current || holding.current !== null || lifecycle.hidden || awaitFingerLiftRef.current) return
    const es = endlessRef.current
    if (es && (es.transitionMs > 0 || es.resumeDelayMs > 0 || es.phase === 'rest' || es.stopReason)) return
    holding.current = source
    if (recall(run)) {
      setView(hud(run))
      syncHudDom()
      return
    }
    if (run.phase === 'aim' && allowHold && !useSwitch && beginAimHold(run)) {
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
  const [screen, setScreen] = useState<'home' | 'map' | 'play'>(() => initialStage !== undefined || startOnPlay ? 'play' : 'home')
  const [journalPage, setJournalPage] = useState<JournalPage | null>(null)
  const collection = journalPage !== null
  const choosing = screen === 'map'
  const home = screen === 'home'
  useEffect(() => {
    onHomeChange?.(home && !collection && !trialOpen)
  }, [home, collection, trialOpen, onHomeChange])
  const inGame = !home && !choosing && !collection
  const menu = useRef<HTMLElement>(null)

  const playing = !trialOpen && !muted && view.started && view.phase !== 'done' && !resting && inGame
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

  const menuOpen = useEffectEvent(() => trialOpen || choosing || collection || editing || Boolean(endlessPrep))
  const handleKey = useEffectEvent((event: KeyboardEvent) => {
    if (trialOpen || editing || endlessPrep || lifecycle.hidden || (event.target instanceof HTMLElement && (event.target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName)))) return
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
    if (trialOpen) return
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
    humanRelease()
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



  function cast() {
    if (readyRunRef.current !== run || frozen.current || !inGame || lifecycle.hidden || awaitFingerLiftRef.current) return
    const es = endlessRef.current
    if (es && (es.transitionMs > 0 || es.resumeDelayMs > 0 || es.phase === 'rest' || es.stopReason)) return
    const recalled = recall(run)
    if (!recalled && !castFishing(run)) return
    if (run.started && !preview) { onPlayed?.(); if (!recalled) onCast?.() }
    setView(hud(run))
    syncHudDom()
    playSound(run.gear?.rodId === 8 ? 'carpet' : 'cast')
    if (!useSwitch) vibrate(8)
  }

  const finalizeEndlessRun = useEffectEvent((sess: EndlessSession) => {
    tellPlayed()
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

  useFishingCanvas({
    run, stage, reduced, preview, lifecycle, fallback2d, activeLocale, copy, badges, equippedCount: equipped.count,
    canvas, backdrop, cachedVoxel, selected, readyRunRef, assetFailureRef, lagoon, cleared,
    frozen, holding, keyBlockedRef, awaitFingerLiftRef, settled, endlessRef, practiceDone, recordsRef,
    photosRef, curioRef, progressRef, popupEventRef, popupStartedRef, finalPopupRef, recordCandidateRef: replayEnabled ? recordCandidateRef : undefined, bossLabelsRef,
    restoreLagoonRef, assetLostRef, assetRestoredRef, drawNowRef, resetClockRef,
    onResetLagoonForRestore: () => {
      if (lagoon.current) {
        lagoon.current.updated = -Infinity
        lagoon.current.poseKey = -1
        lagoon.current.ready = false
        if (!lagoon.current.lost) rebuildGearRef.current?.()
      }
    },
    menuOpen, syncHudDom, release, finalizeEndlessRun, reelSound, playSound, onSound, vibrate,
    setArtStatus, setPreparedRun, setView, setEndlessState, setEndlessBanner, setRecords, setPhotos,
    setCurioAlbum, setProgress, setBadges, setRetention, setDiscovered, setTrophy, setDay, setBook, setReward,
  })

  useEndlessTimer({
    active: endlessTimerActive,
    equippedCount: equipped.count,
    waterScale: run.waterScale,
    endlessRef, progressRef, settled, resetClockRef,
    setEndlessState, setEndlessBanner, setRun, setView,
    onRestChoice: handleEndlessRestChoice,
  })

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
    selectStage(1)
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

  const popupActive = catchPopupActive(run.feedbackAt, popupEventRef.current, run.motion, popupStartedRef.current)
  const uiLang = activeLocale
  const {
    pulls, required, daily, goal, prismReady, weatherHint, stars, target, done, paused,
    orderGoal, orderCount, stageGoalText, stageTipText, stageProgress, bossWin,
    precisionGoal, rescue, result, action, v, rehookHint, bossMistake,
    wrongTargetMsg, message, lossTip, stageToolStep,
  } = resolveHudPromptState({ run, view, stage, copy, activeLocale, day, book, popupActive })
  const finalPopup = finalCatchPopupFor(finalPopupRef.current, run, run.feedbackAt, run.phase === 'done' && !!stage && stars > 0, !!stage?.boss)
  const ui = adventureUiLabels(uiLang)
  const starRow = <StarRow stars={stars} uiLang={uiLang} />
  const starHint = stage && <small>★★ {starTime(run, 2)}s {uiLang === 'vi' ? 'còn lại' : 'left'} · ★★★ {starTime(run, 3)}s {uiLang === 'vi' ? 'còn lại' : 'left'}{run.voyage ? (uiLang === 'vi' ? ' không mắc lỗi' : ' with no mistakes') : stage.boss && (uiLang === 'vi' ? ' không tuột dây' : ' with no slips')}
    {!!precisionGoal && <> {uiLang === 'vi' ? 'hoặc' : 'or'} ★★ + {run.perfects}/{precisionGoal} {uiLang === 'vi' ? 'Chuẩn' : 'Perfect'}</>}</small>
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
      const layoutTop = fishingLayoutTop(canvas.current)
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
      if (event.type === 'pointerup' && !wipe.current.moved && (run.phase === 'aim' || canRecall(run))) cast()
    }
    if (holding.current === event.pointerId) {
      humanRelease()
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
  const rodGuide = rodGuideCopy(activeLocale)
  const [rodTip, setRodTip] = useState('')
  const rodTipTimer = useRef<number | undefined>(undefined)
  useEffect(() => {
    if (!inGame || resting || !stage) return
    const id = activeGear.rodId
    if (id !== 8) return
    let seen = false
    try {
      seen = localStorage.getItem('badminton-arcade.rodGuide.' + id) === '1'
      if (!seen) localStorage.setItem('badminton-arcade.rodGuide.' + id, '1')
    } catch { /* ignore */ }
    if (seen) return
    setRodTip(rodGuide.carpet)
    window.clearTimeout(rodTipTimer.current)
    rodTipTimer.current = window.setTimeout(() => setRodTip(''), 1500)
  }, [inGame, resting, stage, activeGear.rodId, activeLocale])
  useEffect(() => () => window.clearTimeout(rodTipTimer.current), [])
  const hasRodEffects = Boolean(adv?.assistActive || view.shield || view.magnet > 0 || view.ice > 0 || view.turbo > 0 || view.freeze > 0 ||
    (stage?.tool && (view.remaining > 0 || run.stage === 30)))
  const pinToolBadge = run.stage === 30 && stage?.tool && run.voyage
    ? formatStagePinBadge(run.voyage.pins, view.remaining, copy.hud.pinsLeft)
    : null
  const adventureMission = stage && adv
    ? resolveAdventureMissionDisplay({
        practice: Boolean(view.practice),
        practiceText: copy.practice.prompt,
        practiceDone: view.feedback === 'practice',
        practiceDoneText: copy.practice.done,
        beforeCast,
        tip: run.stage === 30 ? copy.hud.hookPinToStop : run.stage === 2 && !isEndless ? sunsetText(stage.goal, activeLocale) : sunsetText(stage.tip, activeLocale),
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
    : view.rehook ? rehookHint : rescue || view.cue ? action : canRecall(run) ? copy.hud.tapToRecall
    : view.phase !== 'aim' ? copy.hud.lineInUse : view.started ? copy.hud.tapToCast : copy.hud.tapToStartCast
  const showVoxel = voxel && artStatus === 'ready'
  const waterInput = {
    onPointerDown: pointerDown, onPointerMove: pointerMove, onPointerUp: pointerRelease,
    onPointerCancel: pointerRelease, onLostPointerCapture: pointerRelease,
  }
  const replay = replayCopy(activeLocale)
  const caughtRecord = done && recordCandidateRef.current?.run === run ? recordCandidateRef.current.pin : null
  const canPin = caughtRecord && (pin?.kind !== caughtRecord.kind || caughtRecord.cm > pin.cm)
  const cardHeadline = caughtRecord ? caughtRecord.cm + ' cm' : stage && stars > 0 && run.limit - run.elapsed <= 3_000
    ? Math.max(0, (run.limit - run.elapsed) / 1000).toFixed(1) + ' s' : ''
  const resultReplay = replayEnabled && done && !isEndless && cardHeadline && <div className="catch-replay-actions">
    {canPin && <button className="view-button" type="button" onClick={() => {
      const saved = writePin(caughtRecord)
      setPinError(!saved)
      if (saved) setPin(caughtRecord)
    }}>{replay.pin}</button>}
    {pinError && <small role="status">{replay.saveError}</small>}
    <ChallengeCard locale={activeLocale} headline={cardHeadline} challenge={todayChallenge()} />
  </div>
  const personalGoals = done && !isEndless && stage ? fishingPersonalGoals(run, stars) : null
  const dailyHint = done && !isEndless && <small>{copy.result.dailyLine(daily.find(task => !task.done)?.text ?? copy.result.dailyComplete)}</small>
  const disabled = preparing || (done && !isEndless) || resting || !inGame || endlessBusy
  const waterHidden = (done && !isEndless) || endlessEnded || collection
  useEffect(() => {
    if (trialOpen || suspended) return
    if (!inGame || resting) menu.current?.querySelector<HTMLButtonElement>('.catch-home .primary, .pond-regions button:enabled, .journal-nav [aria-pressed=true], .fishing-controls .primary')?.focus({ preventScroll: true })
    else if (view.phase === 'done' || endlessEnded) retryButton.current?.focus({ preventScroll: true })
    else if (!disabled) castButton.current?.focus({ preventScroll: true })
  }, [view.phase, view.practice, view.koiPractice, resting, screen, collection, disabled, trialOpen, suspended, endlessEnded])
  const te = endlessCopy(uiLang)
  const currentWeek = isoWeekInfo(Date.now()).weekCode
  const currentWeeklyScore = weeklyBestForCode(endlessBest, currentWeek)?.score ?? null
  const endlessPhaseNum = !endlessState ? 1 : endlessState.phase === 'build' ? 1 : endlessState.phase === 'peak' ? 2 : endlessState.phase === 'ease' ? 3 : 4
  const endlessRecoverOpen = Boolean(endlessState && canRecoverHeart(endlessState))
  const endlessRefillPower = endlessState ? refillPowerForNextBuild(endlessState, progressRef.current, equipped.count, endlessState.slots) : null
  const endlessRefillOpen = Boolean(endlessState && canRefillSlot(endlessState, progressRef.current, equipped.count))
  const panelCopy = landscapePanelCopy(uiLang)
  const rodMeta = rodPassiveInfo(activeGear.rodId, uiLang)
  const useSidePanel = Boolean(adventurePlay && wideLandscape && !largeLayout)
  const screenName = collection ? 'journal' : screen
  const widePlay = Boolean(largeLayout && screenName === 'play')
  const wideModalOpen = Boolean(widePlay && !collection && (resting || endlessEnded || (done && !isEndless)))
  useEffect(() => {
    if (!useSidePanel && !widePlay) return
    syncHudDom()
  }, [useSidePanel, widePlay])

  const cmdRefs = {
    cmdBoxRef, cmdSubRef, cmdHotRef, cmdSubTextRef, cmdMainRef,
    cmdIconRef, cmdActionRef, cmdFillRef, cmdSlipRef, cmdNotchRef,
  }
  function handleUseSlotPower(index: 0 | 1) {
    if (readyRunRef.current !== run || frozen.current || lifecycle.hidden || !usePower(run, index)) return
    setView(hud(run))
    syncHudDom()
    onSound('clean')
    vibrate(15)
    castButton.current?.focus({ preventScroll: true })
  }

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

  const headerNode = <FishingHeader
    collection={collection} choosing={choosing} home={home} isEndless={isEndless}
    stage={stage} regionName={regionName} copy={copy} endlessTitle={te.title}
    equippedRodCell={equipped.rodCell} atlas={atlas} beforeCast={beforeCast}
    runStage={run.stage} practice={view.practice} koiPractice={view.koiPractice}
    onEditRods={() => edit(true)} onStartPractice={startPractice}
    onToggleLocale={onToggleLocale} activeLocale={activeLocale}
    muted={muted} onToggleAudio={onToggleAudio} onPlaySound={playSound}
    onBackJournal={() => setJournalPage(null)} onClose={onClose} onCloseDock={close}
    inGame={inGame} done={done} resting={resting}
    onSkipPractice={() => {
      if (view.koiPractice) { skipKoiPractice(run); setView(hud(run)) }
      else skipPractice()
    }} onOpenMap={() => setScreen('map')}
    endlessEnded={endlessEnded} started={view.started}
    onTogglePause={togglePause} adventurePlay={adventurePlay} onGoHome={goHome}
    hideHome={Boolean(wideModalOpen && resting && !isEndless)}
  />

  const hudNode = (((!done && inGame && !resting) || (isEndless && !endlessEnded && inGame && !resting))) && (
    <FishingHud
      useSidePanel={useSidePanel || widePlay} isEndless={isEndless} endlessState={endlessState}
      endlessInRest={endlessInRest} endlessPhaseNum={endlessPhaseNum} endlessBanner={endlessBanner}
      te={te} view={view} adv={adv} panelCopy={panelCopy} stage={stage} run={run}
      copy={copy} stageGoalText={stageGoalText} starRow={starRow} stars={stars}
      target={target} uiLang={uiLang} paused={paused} adventureMission={adventureMission}
      rescue={rescue} message={message} action={action} orderCount={orderCount}
      orderGoal={orderGoal} orderBonus={orderBonus} stripGoalRef={stripGoalRef} stripPhaseRef={stripPhaseRef}
    />
  )

  const assistNode = showPreCastAssist && <FishingAssistBanner uiLang={uiLang} assistActive={run.assistActive} onToggle={toggleAssist} />

  const endlessRestNode = endlessInRest && endlessState && (
    <EndlessRestDock
      endlessState={endlessState} te={te}
      recoverOpen={endlessRecoverOpen} refillOpen={endlessRefillOpen}
      refillPower={endlessRefillPower} onChoice={handleEndlessRestChoice}
    />
  )

  const portraitDockNode = adventurePlay && !endlessInRest && adv && (
    <PortraitCommandDock
      view={view} run={run} activeLocale={activeLocale} uiLang={uiLang}
      isEndless={isEndless} endlessState={endlessState} atlas={atlas} adv={adv}
      refs={cmdRefs} onUsePower={handleUseSlotPower}
      onCommandPointerDown={commandPointerDown} onPointerRelease={pointerRelease}
    />
  )

  const sideItemsNode = adventurePlay && !endlessInRest && adv && (
    <SideItemsGroup
      view={view} run={run} activeLocale={activeLocale} uiLang={uiLang}
      isEndless={isEndless} endlessState={endlessState} atlas={atlas}
      panelCopy={panelCopy} onUsePower={handleUseSlotPower}
    />
  )

  const sideCommandNode = adventurePlay && !endlessInRest && adv && (
    <SideCommandFooter
      adv={adv} refs={cmdRefs}
      onCommandPointerDown={commandPointerDown} onPointerRelease={pointerRelease}
    />
  )

  const controlsActionsNode = (<>
    {sweepEnabled && run.stage === 4 && view.phase === 'done' && Boolean(stars) &&
      <button type="button" className="view-button" onClick={() => setSweepOpen(true)}>{sweepTrialCopy(activeLocale).title}</button>}
    <FishingControlsActions
      stage={Boolean(stage)} beforeCast={beforeCast} run={run} activeLocale={activeLocale}
      goal={goal} prismReady={prismReady} weatherHint={weatherHint}
      dailyDoneCount={daily.filter(task => task.done).length} copy={copy} progress={progress}
      onConfigure={configure} onRetry={retry} onOpenDaily={() => setJournalPage('Daily')}
      resting={resting} isEndless={isEndless} endlessState={endlessState} endlessEnded={endlessEnded}
      done={done} te={te} endlessPauseConfirm={endlessPauseConfirm} setEndlessPauseConfirm={setEndlessPauseConfirm}
      onTogglePause={togglePause} onRetryEndless={retryEndless} onEndEndlessConfirm={handleEndEndlessConfirm}
      onSelectStage={selectStage} onOpenEndlessPrep={() => setEndlessPrep({})} onGoHome={goHome}
      showHomeInPause={wideModalOpen}
      stars={stars} nextStage={Boolean(nextStage)} nextIndex={nextIndex} mastery={mastery}
      routeLength={route.length} unplayedBonus={unplayedBonus} retryButton={retryButton}
      viewPhase={view.phase} onOpenJournal={setJournalPage} preview={preview} artStatus={artStatus} voxel={voxel}
      onSelectStyle={isVoxel => {
        selected.current = isVoxel
        setVoxel(selected.current)
        castButton.current?.focus({ preventScroll: true })
      }}
    />
  </>)

  const sceneNode = (
    <div className="fishing-scene">
      {preparing && <div role="status" className="catch-preparing" style={{ position: 'absolute', inset: 0, zIndex: 30, display: 'grid', placeItems: 'center', background: '#30283f', color: '#fff4d0', pointerEvents: 'none' }}>
        {copy.preparing}
      </div>}
      <button ref={castButton} type="button" className="fishing-water" aria-label={castLabel}
        disabled={disabled}
        inert={waterHidden || undefined}
        aria-disabled={adv ? !adv.canAct : (view.phase !== 'aim' && !canRecall(run) && view.phase !== 'fight' && (!rescue || view.stealing || view.tugs === required))}
        {...waterInput}
        onClick={event => {
          // Safari can require a trusted click after touch pointerdown.
          playSound('unlock')
          if (event.detail !== 0 || event.currentTarget.getAttribute('aria-disabled') === 'true') return
          press('keyboard', false)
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
        endlessWeeklyScore={currentWeeklyScore} onOpenEndless={() => setEndlessPrep({})} locale={activeLocale} standalone={!onClose}
        onOpenSweep={sweepEnabled && (sweepPreview || badges[3]) ? () => setSweepOpen(true) : undefined} />}
      {choosing && <FishingMap legacyRodCount={equipped.count} badges={badges} legacyBadges={legacyBadges} play={selectStage} stage={run.stage}
        winStreak={retention.winStreak} assistEnabled={retention.assistEnabled} onToggleAssist={toggleAssist}
        endlessWeeklyScore={currentWeeklyScore} onOpenEndless={() => setEndlessPrep({})} locale={activeLocale} />}
      {!useSidePanel && !widePlay && hudNode}
      {((!done && inGame && !resting) || (isEndless && !endlessEnded && inGame && !resting)) && <>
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
        {!stage && view.started && !view.cue && !rescue && <div className="catch-chain" data-role="combo" data-active={view.frenzy > 0}>
          {view.frenzy ? copy.arcade.frenzy(view.frenzy)
            : view.combo >= 5 ? copy.arcade.comboRow(view.combo) : view.combo > 0 ? copy.arcade.comboToFrenzy(view.combo) : ''}
          {view.combo > 1 && copy.arcade.multiplier(fishingMultiplier(view.combo))}
        </div>}
        {stage && view.combo >= 2 && stage.metric !== 'combo' && !view.cue && !rescue && (
          <div className="catch-chain catch-combo-pill" data-role="combo" data-active={view.frenzy > 0}>
            {`Combo ${view.combo}×`}
          </div>
        )}
        {!popupActive && view.feedback && run.awarded > 0 && run.lastCatch && (view.feedback === run.lastCatch || view.feedback === 'pearl') &&
          <b className="catch-gain" data-perfect={run.perfect} key={view.score} aria-hidden="true">{run.perfect && '✦ '}+{run.awarded}</b>}
        {stage && view.feedback && view.credited && (view.feedback === 'minnow' || view.feedback === 'puffer' || view.feedback === 'gold') &&
          <b className="catch-gain adventure-pop" data-perfect={run.perfect} data-kind={run.perfect ? 'perfect' : stage.metric === 'combo' ? 'combo' : 'goal'} key={run.feedbackAt} aria-hidden="true">
            {run.perfect ? copy.hud.perfectBadge(1) : stage.metric === 'combo' ? `${run.combo}×` : `${pondCount(run)}/${stage.target}`}
          </b>}
      </>}
      {rodTip && <div className="catch-rod-tip" role="status">{rodTip}</div>}
      {!stage && !resting && (view.cue || rescue) && (
        <FishingCoachOverlay
          view={view} result={result} rescue={rescue} action={action}
          showVoxel={showVoxel} runFeedback={run.feedback} required={required} pulls={pulls} copy={copy}
        />
      )}

      {resting && <div className="fishing-result">
        <div className={wideModalOpen ? 'catch-modal-box' : undefined}>
        {isEndless && endlessState ? (
          <EndlessPauseCard endlessState={endlessState} endlessBest={endlessBest} te={te} time={view.time} />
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
        {wideModalOpen && <div className="fishing-controls catch-modal-controls">
          {finalPopup && (resting || !stage) && <p className="catch-final-popup" role="status">{finalPopup.text} · +{finalPopup.points}{finalPopup.recordLabel && ' · ' + finalPopup.recordLabel}</p>}
          {controlsActionsNode}
        </div>}
        </div>
      </div>}
      {!resting && view.impact && <strong className="fishing-splash" aria-hidden="true">{stage?.boss ? copy.boss.bossEscapedOverlay : copy.boss.fishCaughtYouOverlay}</strong>}
      {(((done && !isEndless) || endlessEnded) || collection) && <div key={collection ? "book" : "result"} className="fishing-result">
        <div className={wideModalOpen ? 'catch-modal-box' : undefined}>
        {collection ? (
          <FishingJournal
            journalPage={journalPage} setJournalPage={setJournalPage} copy={copy} activeLocale={activeLocale}
            visible={visible} stage={Boolean(stage)} best={best} done={done} runBestCombo={run.bestCombo}
            viewScore={view.score} badges={badges} book={book} daily={daily} day={day}
            records={records} hasClose={Boolean(onClose)} progress={progress} species={species}
            photos={photos} showVoxel={showVoxel} curioAlbum={curioAlbum}
            pinnedCatch={pin} onDailyChallenge={replayEnabled ? () => setChallenge(todayChallenge()) : undefined}
          />
        ) : endlessEnded && endlessState && endlessResultMeta ? (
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
          {finalPopup && <p className="catch-result-fish" role="status">
            <strong>{finalPopup.text}</strong>
            {finalPopup.recordLabel && <small>{finalPopup.recordLabel}</small>}
          </p>}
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
          {personalGoals?.goal && <p className="catch-next-goal" role="note">
            {personalGoals.goal.kind === 'misses' ? copy.result.goalMisses(personalGoals.goal.target) : copy.result.goalPerfects(personalGoals.goal.target)}
          </p>}
          {stars > 0 && discovered && <SpeciesDiscovery discovered={discovered} title={copy.result.newSpeciesTitle} reduced={reduced || suspended} />}
          {stars > 0 && !nextStage && <strong>{copy.result.allStarsEarned(route.length * 3)}</strong>}
          {stars > 0 && run.gear && rodRequirements.map((needed, i) => needed > run.gear!.count && needed <= equipped.count &&
            <strong className="catch-reward" role="status" key={rods[i]}>{copy.rods.unlockedBanner(rods[i])}</strong>)}
          <details className="catch-details">
            <summary>{copy.result.details}</summary>
            {personalGoals && <div className="catch-details-challenges" role="note">
              <strong>{copy.result.challengeLabel}</strong>
              <small>{copy.result.challengeNoMiss}{personalGoals.noMiss ? ` · ${copy.result.challengeDone}` : ''}</small>
              <small>{copy.result.challengePerfect}{personalGoals.perfectRun ? ` · ${copy.result.challengeDone}` : ''}</small>
            </div>}
            <small>{nextRod(badges, equipped.count, activeLocale)}</small>
            {!!stars && <strong>{stageProgress}</strong>}
            {!stars && run.stage !== 30 && <p>{stageTipText}</p>}
            {bossWin && v && !v.errors && !run.lostGrip && <strong>{copy.result.flawless}</strong>}
            {reward && <strong className="catch-reward">{reward}</strong>}
            <small>{copy.result.statsLine(run.score, run.perfects, Math.floor((run.limit - run.elapsed) / 1000), run.lostGrip)}</small>
            {!!badges[run.stage - 1] && <small>{copy.result.bestStars(badges[run.stage - 1])}</small>}
            {stars < 3 && starHint}
            {dailyHint}
          </details>
        </div> : (
          <ArcadeResultCard
            view={view} best={best} copy={copy} stars={stars} reduced={reduced}
            suspended={suspended} activeLocale={activeLocale} run={run}
            discovered={discovered} unlocked={unlocked} reward={reward}
            target={target} goal={goal} dailyHint={dailyHint}
          />
        )}
        {wideModalOpen && <div className="fishing-controls catch-modal-controls">
          {finalPopup && (resting || !stage) && <p className="catch-final-popup" role="status">{finalPopup.text} · +{finalPopup.points}{finalPopup.recordLabel && ' · ' + finalPopup.recordLabel}</p>}
          {controlsActionsNode}
          {!collection && resultReplay}
        </div>}
        </div>
      </div>}
    </div>
  )
  return <><section inert={suspended || trialOpen} ref={menu} className="fishing" data-screen={screenName} data-adventure={Boolean(stage && inGame)} data-adventure-play={adventurePlay} data-side-panel={useSidePanel || undefined} data-layout={largeLayout ? 'wide' : undefined} data-endless={isEndless || undefined} data-assist-banner={showPreCastAssist || undefined} data-resting={resting} data-voxel={showVoxel} data-reduced={reduced} role="dialog" aria-modal="true" aria-labelledby="fishing-title">
    {sceneNode}
    {widePlay ? <>
      {headerNode}
      {(hudNode || assistNode || rodSlotNode) && <aside className="catch-side-panel catch-left-rail" aria-label={panelCopy.goalLabel}>
        {hudNode}
        {assistNode}
        {rodSlotNode}
      </aside>}
      {(endlessInRest || sideItemsNode || sideCommandNode) && <aside className="catch-side-panel catch-right-rail" aria-label={uiLang === 'vi' ? 'Vật phẩm & lệnh' : 'Items & commands'}>
        {endlessInRest ? endlessRestNode : sideItemsNode}
        {sideCommandNode}
      </aside>}
    </> : useSidePanel ? (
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
    {!wideModalOpen && ((inGame && (endlessEnded || (done && !isEndless) || resting || (!stage && beforeCast))) || (!inGame && home && !collection && !editing && !endlessPrep)) && <div className="fishing-controls" data-home-panel={!inGame || undefined}>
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
      {finalPopup && (resting || !stage) && <p className="catch-final-popup" role="status">{finalPopup.text} · +{finalPopup.points}{finalPopup.recordLabel && ' · ' + finalPopup.recordLabel}</p>}
      {controlsActionsNode}
      {inGame && !collection && resultReplay}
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
    {challenge && <SweepTrial challenge={challenge} locale={activeLocale} suspended={suspended} reduced={reduced} onExit={() => setChallenge(undefined)} />}
    {sweepOpen && <SweepTrial locale={activeLocale} suspended={suspended} reduced={reduced} onExit={() => setSweepOpen(false)} />}
  </>
}
