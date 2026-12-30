import { frameDiagnostics } from '../../../frameDiagnostics'
import type { PinnedCatch } from '../modes/challenge/catchCard'
import { useEffect, type Dispatch, type MutableRefObject, type RefObject, type SetStateAction } from 'react'
import shoreUrl from '../../../assets/fishing/flat/shore.svg?no-inline'
import seaUrl from '../../../assets/fishing/flat/sea.svg?no-inline'
import fishUrl from '../../../assets/fishing/flat/fish.webp?no-inline'
import type { FishingLifecycle } from '../app/fishingPlatform'
import type { FishingSound } from '../audio/fishingAudio'
import type { FishRecords } from '../gameplay/fishing'
import { fishingShoreScale, fishingSpriteScale } from '../gameplay/fishing'
import {
  biteMs,
  bossWarning,
  eventSeconds,
  fishingFightCue,
  fishingHeight,
  fishingMeterPercent,
  fishingWidth,
  frenzySeconds,
  giantAvailable,
  lineLoad,
  releasePercent,
  rescuePercent,
  stealingRod,
  stepFishingFrame,
  waterline,
  type FestivalProgress,
  type FishingRun,
  type Giant,
  fishingAimTarget,
} from '../gameplay/fishing.hot'
import { fishLanded, type readJournal } from '../gameplay/fishingJournal'
import { preparationComplete } from '../gameplay/fishingPreparation'
import { secondsLeft } from '../gameplay/fishingPowers.hot'
import { clampFrameDelta, currentFishingLang, type AdventureHudSnapshot } from '../gameplay/fishingPrompt'
import { bindCanvasRecovery, createRecoveryController, ensureSurfaceTransform, type CanvasRecoveryHandle } from '../gameplay/fishingRecovery'
import type { readRetentionState } from '../gameplay/fishingRetention'
import { fishAudio, type AudioTimbre } from '../gameplay/fishPersonality'
import { endlessCopy, type FishingCopy, type Locale } from '../i18n/fishingI18n'
import { settleEndlessPhase, type EndlessSession } from '../modes/endless/endless'
import type { Stage } from '../modes/pond/pond.hot'
import { makeFishingBackdrop, makeFishingLight } from '../rendering/art/fishingArt'
import { drawFishing, type FishingArt } from '../rendering/art/fishingArt.hot'
import { createPhase5aArt, disposePhase5aArt } from '../rendering/art/phase5aArt'
import { paintCoastAtlas } from '../rendering/art/voyageArt'
import type { FinalCatchPopup } from '../rendering/fx/catchPopup'
import { createCatchPopupPool } from '../rendering/fx/catchPopup'
import { drawCatchPopups, type CatchPopupPool } from '../rendering/fx/catchPopup.hot'
import { createSplash } from '../rendering/fx/splash'
import { catchFeedbackKind, drawCatchFeedback } from '../rendering/fx/catchFeedback.hot'
import type { Lagoon } from '../rendering/lagoon/lagoon'
import { createPondLight, reflectShore } from '../rendering/lagoon/pondLight'
import { fishingLayoutTop } from './fishingLayout'
import { advChanged, fishingFrameHud, hitWater, hud, rehookSeconds, toolRemaining, type DiscoveredFish, type HudState } from './fishingHudState'
import { handleRunFeedbackEffects, settleFinishedRun } from './fishingRunEffects'

export function useFishingCanvas(params: {
  run: FishingRun
  stage: Stage | undefined
  reduced: boolean
  preview: boolean
  lifecycle: FishingLifecycle
  fallback2d: boolean
  activeLocale: Locale
  copy: FishingCopy
  badges: number[]
  equippedCount: number
  canvas: RefObject<HTMLCanvasElement | null>
  backdrop: MutableRefObject<HTMLCanvasElement | null>
  cachedVoxel: MutableRefObject<Promise<FishingArt> | null>
  selected: MutableRefObject<boolean>
  readyRunRef: MutableRefObject<FishingRun | null>
  assetFailureRef: MutableRefObject<boolean>
  lagoon: MutableRefObject<Lagoon | null>
  cleared: MutableRefObject<Path2D | null>
  frozen: MutableRefObject<boolean>
  holding: MutableRefObject<number | 'keyboard' | null>
  keyBlockedRef: MutableRefObject<boolean>
  awaitFingerLiftRef: MutableRefObject<boolean>
  settled: MutableRefObject<FishingRun | null>
  endlessRef: MutableRefObject<EndlessSession | null>
  practiceDone: MutableRefObject<boolean>
  recordsRef: MutableRefObject<FishRecords>
  photosRef: MutableRefObject<Partial<Record<Giant, string>>>
  curioRef: MutableRefObject<number>
  progressRef: MutableRefObject<FestivalProgress>
  popupEventRef: MutableRefObject<number>
  popupStartedRef: MutableRefObject<number>
  recordCandidateRef?: MutableRefObject<{ run: FishingRun; pin: PinnedCatch } | null>
  finalPopupRef: MutableRefObject<FinalCatchPopup | null>
  bossLabelsRef: MutableRefObject<readonly [string, string, string]>
  restoreLagoonRef: MutableRefObject<(() => void) | null>
  assetLostRef: MutableRefObject<((rebuildCaches: boolean) => void) | null>
  assetRestoredRef: MutableRefObject<((rebuildCaches: boolean) => void) | null>
  drawNowRef: MutableRefObject<(() => void) | null>
  resetClockRef: MutableRefObject<(() => void) | null>
  onResetLagoonForRestore: () => void
  menuOpen: () => boolean
  syncHudDom: (snap?: AdventureHudSnapshot) => void
  release: () => void
  finalizeEndlessRun: (sess: EndlessSession) => void
  reelSound: (load: number) => void
  playSound: (event: FishingSound, count?: number) => void
  onSound: (event: FishingSound, count?: number, weight?: number, pitch?: number, timbre?: AudioTimbre) => void
  vibrate: (pattern: number | number[]) => void
  setArtStatus: Dispatch<SetStateAction<'loading' | 'ready' | 'failed'>>
  setPreparedRun: Dispatch<SetStateAction<FishingRun | null>>
  setView: Dispatch<SetStateAction<HudState>>
  setEndlessState: Dispatch<SetStateAction<EndlessSession | null>>
  setEndlessBanner: Dispatch<SetStateAction<string>>
  setRecords: Dispatch<SetStateAction<FishRecords>>
  setPhotos: Dispatch<SetStateAction<Partial<Record<Giant, string>>>>
  setCurioAlbum: Dispatch<SetStateAction<number>>
  setProgress: Dispatch<SetStateAction<FestivalProgress>>
  setBadges: Dispatch<SetStateAction<number[]>>
  setRetention: Dispatch<SetStateAction<ReturnType<typeof readRetentionState>>>
  setDiscovered: Dispatch<SetStateAction<DiscoveredFish | null>>
  setTrophy: Dispatch<SetStateAction<string>>
  setDay: Dispatch<SetStateAction<number>>
  setBook: Dispatch<SetStateAction<ReturnType<typeof readJournal>>>
  setReward: Dispatch<SetStateAction<string>>
}) {
  const {
    run, stage, reduced, preview, lifecycle, fallback2d, activeLocale, copy, badges, equippedCount,
    canvas, backdrop, cachedVoxel, selected, readyRunRef, assetFailureRef, lagoon, cleared,
    frozen, holding, keyBlockedRef, awaitFingerLiftRef, settled, endlessRef, practiceDone, recordsRef,
    photosRef, curioRef, progressRef, popupEventRef, popupStartedRef, finalPopupRef, recordCandidateRef, bossLabelsRef,
    restoreLagoonRef, assetLostRef, assetRestoredRef, drawNowRef, resetClockRef, onResetLagoonForRestore,
    menuOpen, syncHudDom, release, finalizeEndlessRun, reelSound, playSound, onSound, vibrate,
    setArtStatus, setPreparedRun, setView, setEndlessState, setEndlessBanner, setRecords, setPhotos,
    setCurioAlbum, setProgress, setBadges, setRetention, setDiscovered, setTrophy, setDay, setBook, setReward,
  } = params

  useEffect(() => {
    const surface = canvas.current
    const context = surface?.getContext('2d')
    if (!surface || !context) return
    const inkLayer = stage?.hazard === 'boot' ? document.createElement('canvas').getContext('2d') : null
    const splash = createSplash()
    let splashEvent = 0
    let resultKind = 0, resultAt = 0, resultX = 0, resultMilestone = false
    let waterPulling = false
    const popups: CatchPopupPool = createCatchPopupPool()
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
    sprites.src = fishUrl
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
        reloadBrokenImage(sprites, fishUrl)
        reloadBrokenImage(art.shore, shoreUrl)
        reloadBrokenImage(art.sea, seaUrl)
        reloadBrokenImage(art.fish, fishUrl)
        if (voxelArt || cachedVoxel.current) rebuildVoxel()
        onResetLagoonForRestore()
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
      const aimTarget = run.phase === 'aim' ? fishingAimTarget(run) : -1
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
        activeLocale === 'vi', phase5a, bossLabelsRef.current, lowWaterQuality, splash, aimTarget)
      drawCatchFeedback(ctx, resultKind, run.motion - resultAt, resultX, shoreLift + waterline * skyScale, spriteUnit, reduced, resultMilestone)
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
      frameDiagnostics?.draw('fishing')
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
      ctx.imageSmoothingEnabled = true
      const viewHeight = surface!.height / scale
      shoreLift = 68 * pixelUnit
      lightReflected = undefined
      const viewportW = window.innerWidth || clientWidth
      const layoutTop = fishingLayoutTop(surface!)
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
      if (previousFeedback !== run.feedbackAt) {
        const landedNow = fishLanded(run) > landed
        resultKind = catchFeedbackKind(landedNow, run.perfect, run.feedback)
        resultAt = run.motion
        resultX = Math.max(30, Math.min(610, run.hookX))
        resultMilestone = landedNow && run.combo >= 3 && run.combo % 3 === 0
      }
      draw()
      const time = Math.ceil((run.limit - run.elapsed) / 1000)
      const feedback = run.motion - run.feedbackAt < (run.feedback === 'escaped' ? 2600 : 1800) ? run.feedback : null
      if (previousFeedback !== run.feedbackAt) {
        previousFeedback = run.feedbackAt
        const nextCounts = handleRunFeedbackEffects({
          run, landed, popupScore, popups, surface: surface!, background, spriteUnit, pixelUnit, shoreLift,
          skyScale, heightScale, activeLocale, activeArt: activeArt(), practiceDone, recordsRef, photosRef,
          curioRef, progressRef, popupEventRef, popupStartedRef, finalPopupRef, recordCandidateRef, stage, setRecords, setPhotos,
          setCurioAlbum, setProgress, playSound, onSound, vibrate,
        })
        landed = nextCounts.landed
        popupScore = nextCounts.popupScore
      }
      const cue = run.phase === 'fight' ? fishingFightCue(run) : null
      if (time < previous.time && time > 0 && time <= (run.stage ? 10 : 5) && run.phase !== 'done') {
        playSound(run.stage && time <= 5 ? 'urgent' : 'tick')
      }
      if (run.stage && run.motion - run.blockedAt < 1800 && !previous.blocked && run.feedbackAt !== run.blockedAt) playSound('clean')
      const frenzy = frenzySeconds(run)
      if (run.voyage?.coast.species === 'Catfish' && !stage!.boss && run.started &&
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
      const nextHud = fishingFrameHud(run, syncHudDom)
      if (previous.slowPractice !== nextHud.slowPractice || previous.koiPractice !== nextHud.koiPractice || previous.practice !== run.practice || previous.credited !== run.lastCatchCredited || previous.missReason !== run.missReason ||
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
            equippedCount,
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
        settleFinishedRun({
          run, stage, badges, activeLocale, copy, lagoonCurrent: lagoon.current,
          coastAtlas, coastLost: Boolean(coastRec?.isLost()), progressMotor: progressRef.current.motor,
          setBadges, setRetention, setDiscovered, setTrophy, setDay, setBook, setReward, onSound, vibrate,
        })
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
    if (run.stage) syncHudDom()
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
}
