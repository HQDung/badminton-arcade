import { isRecordFish, type PinnedCatch } from '../modes/challenge/catchCard'
import { tellPlayed } from '../../../plays'
import type { Dispatch, MutableRefObject, SetStateAction } from 'react'
import type { FishingSound } from '../audio/fishingAudio'
import { festivalProgress, festivalProgressEvent, fishingPhotosEvent, recordsEvent, type FishRecords } from '../gameplay/fishing'
import { isGiant, type FestivalProgress, type FishingRun, type Giant } from '../gameplay/fishing.hot'
import { fishLanded, finishTrip, localDay, objectives, readJournal, speciesList, waters } from '../gameplay/fishingJournal'
import { fishAudio, grantsArcadeProgress, type AudioTimbre } from '../gameplay/fishPersonality'
import { resolveAdventureOutcome } from '../gameplay/fishingRetention'
import { rodProgress } from '../gameplay/fishingRods'
import { catchPopupCopy, type FishingCopy, type Locale } from '../i18n/fishingI18n'
import { sunsetText } from '../i18n/sunsetLocale'
import { areas, route, stageNumber } from '../modes/pond/adventure'
import { pondStars, type Stage } from '../modes/pond/pond.hot'
import { drawFestivalPhoto, projectY, type FishingArt } from '../rendering/art/fishingArt.hot'
import { addCatchPopup, choosePopupPosition, type FinalCatchPopup } from '../rendering/fx/catchPopup'
import type { CatchPopupPool } from '../rendering/fx/catchPopup.hot'
import type { Lagoon } from '../rendering/lagoon/lagoon'
import { fishingStore } from '../save/fishingSave'
import { curios, emptyBadges, practiceStorageKey, readBest, speciesFrames, trophyPortrait, type DiscoveredFish } from './fishingHudState'

export function handleRunFeedbackEffects(params: {
  run: FishingRun
  landed: number
  popupScore: number
  popups: CatchPopupPool
  surface: HTMLCanvasElement
  background: HTMLCanvasElement
  spriteUnit: number
  pixelUnit: number
  shoreLift: number
  skyScale: number
  heightScale: number
  activeLocale: Locale
  activeArt: FishingArt
  practiceDone: MutableRefObject<boolean>
  recordsRef: MutableRefObject<FishRecords>
  photosRef: MutableRefObject<Partial<Record<Giant, string>>>
  curioRef: MutableRefObject<number>
  progressRef: MutableRefObject<FestivalProgress>
  popupEventRef: MutableRefObject<number>
  popupStartedRef: MutableRefObject<number>
  stage?: Stage
  recordCandidateRef?: MutableRefObject<{ run: FishingRun; pin: PinnedCatch } | null>
  finalPopupRef: MutableRefObject<FinalCatchPopup | null>
  setRecords: Dispatch<SetStateAction<FishRecords>>
  setPhotos: Dispatch<SetStateAction<Partial<Record<Giant, string>>>>
  setCurioAlbum: Dispatch<SetStateAction<number>>
  setProgress: Dispatch<SetStateAction<FestivalProgress>>
  playSound: (event: FishingSound, count?: number) => void
  onSound: (event: FishingSound, count?: number, weight?: number, pitch?: number, timbre?: AudioTimbre) => void
  vibrate: (pattern: number | number[]) => void
}) {
  const {
    run, popups, surface, background, spriteUnit, pixelUnit, shoreLift, skyScale, heightScale,
    activeLocale, activeArt, practiceDone, recordsRef, photosRef, curioRef, progressRef,
    popupEventRef, popupStartedRef, finalPopupRef, recordCandidateRef, setRecords, setPhotos, setCurioAlbum, setProgress,
    playSound, onSound, vibrate,
  } = params
  let { landed, popupScore } = params
  const caught = run.feedback
  const total = fishLanded(run)
  if (total > landed) {
    landed = total
    if (total >= 2) playSound('cheer', total)
    vibrate(run.perfect || isGiant(caught) ? [18, 40, 32] : 22)
  } else if (caught === 'bomb' && run.blockedAt !== run.feedbackAt) vibrate(70)
  else if (caught === 'miss' || caught === 'escaped' || caught === 'splash') vibrate(12)
  const arcadeReward = grantsArcadeProgress(run)
  if (caught === 'practice') {
    practiceDone.current = true
    try { localStorage.setItem(practiceStorageKey, '1') } catch { /* ignore */ }
    onSound('clean')
    vibrate([12, 30, 18])
  } else {
    if (run.perfect && run.phase !== 'done' && caught !== 'miss' && caught !== 'escaped' && caught !== 'splash') onSound('clean')
    const kind = run.lastCatch
    if (kind && run.lastSize > 0 && run.score > popupScore && (caught === kind || caught === 'pearl')) {
      const fishBounds = run.fish.filter(f => f.readyAt === 0).map(f => ({
        left: f.x - 48 * spriteUnit,
        right: f.x + 48 * spriteUnit,
        top: shoreLift + projectY(f.y, skyScale, heightScale) - 40 * spriteUnit,
        bottom: shoreLift + projectY(f.y, skyScale, heightScale) + 40 * spriteUnit,
      }))
      const canvasRect = surface.getBoundingClientRect()
      const hudBounds = Array.from(surface.parentElement?.querySelectorAll<HTMLElement>('.catch-command, .fishing-header, .catch-mission') ?? [])
        .filter(node => node.getClientRects().length > 0).map(node => {
          const rect = node.getBoundingClientRect()
          return {
            left: (rect.left - canvasRect.left) * pixelUnit,
            right: (rect.right - canvasRect.left) * pixelUnit,
            top: (rect.top - canvasRect.top) * pixelUnit,
            bottom: (rect.bottom - canvasRect.top) * pixelUnit,
          }
        })
      const popupPosition = choosePopupPosition(popups, run.motion, 640, shoreLift + 136 * skyScale + 12, surface.clientHeight * pixelUnit - 12,
        [...fishBounds, ...hudBounds, { left: Math.min(320, run.hookX) - 28, right: Math.max(320, run.hookX) + 28, top: shoreLift + 93 * skyScale, bottom: shoreLift + projectY(run.hookY, skyScale, heightScale) + 48 }])
      popupEventRef.current = run.feedbackAt
      popupStartedRef.current = run.motion
      addCatchPopup(popups, {
        kind, cm: run.lastSize, points: run.score - popupScore, previousRecordCm: recordsRef.current[kind] ?? 0,
        rarity: kind === 'gold' || isGiant(kind) ? 'rare' : 'common', locale: activeLocale,
        labels: catchPopupCopy(activeLocale), now: run.motion,
        x: popupPosition.x, y: popupPosition.y,
      })
      const previous = recordsRef.current[kind] ?? 0
      const candidate = recordCandidateRef?.current
      if (recordCandidateRef && !run.endless && isRecordFish(kind) && run.lastSize > previous &&
          (candidate?.run !== run || candidate.pin.kind !== kind || candidate.pin.cm < run.lastSize)) {
        recordCandidateRef.current = { run, pin: {
          kind, cm: run.lastSize, previous,
          region: sunsetText(params.stage?.coast?.name ?? waters[run.spot], activeLocale),
          rod: run.gear?.rodId ?? 0,
          ...(!run.gear ? { arcadeRod: run.rod } : {}),
        } }
      }
      const finalSlot = popups.find(p => p.active && p.started === run.motion)
      if (run.phase === 'done' && finalSlot) finalPopupRef.current = {
        run, feedbackAt: run.feedbackAt, text: finalSlot.text, points: finalSlot.points, recordLabel: finalSlot.recordLabel,
      }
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
        drawFestivalPhoto(photoCtx, background, run, caught, activeArt)
        const next = { ...photosRef.current, [caught]: photo.toDataURL('image/jpeg', 0.8) }
        photosRef.current = next
        setPhotos(next)
        fishingStore.update({ photos: next })
        window.dispatchEvent(new CustomEvent(fishingPhotosEvent, { detail: next }))
      }
    }
    if (!run.endless) {
      const curio = curios.findIndex(item => item === caught)
      if (curio >= 0 && !(curioRef.current & (1 << curio))) {
        curioRef.current |= 1 << curio
        setCurioAlbum(curioRef.current)
        fishingStore.update({ curios: curioRef.current })
      }
    }
    if (caught === 'sting' || caught === 'decoy' || caught === 'miss' || caught === 'escaped') onSound('miss')
    else if (caught === 'splash') {
      const voice = fishAudio(run)
      onSound('strain', 0, voice.weight, voice.pitch, voice.timbre)
    }
    else if (caught === 'armor') onSound('armor')
    else if (caught === 'bomb') onSound(run.blockedAt === run.feedbackAt ? 'clean' : 'blast')
    else if (!run.perfect && !(run.stage && run.phase === 'done')) {
      if (caught === 'octopus') onSound('steal')
      else if (caught === 'can' || caught === 'tire' || caught === 'boot') onSound('miss')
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
  return { landed, popupScore }
}

export function settleFinishedRun(params: {
  run: FishingRun
  stage: Stage | undefined
  badges: number[]
  activeLocale: Locale
  copy: FishingCopy
  lagoonCurrent: Lagoon | null
  coastAtlas: HTMLCanvasElement | null
  coastLost: boolean
  progressMotor: boolean
  setBadges: Dispatch<SetStateAction<number[]>>
  setRetention: Dispatch<SetStateAction<ReturnType<typeof import('../gameplay/fishingRetention').readRetentionState>>>
  setDiscovered: Dispatch<SetStateAction<DiscoveredFish | null>>
  setTrophy: Dispatch<SetStateAction<string>>
  setDay: Dispatch<SetStateAction<number>>
  setBook: Dispatch<SetStateAction<ReturnType<typeof readJournal>>>
  setReward: Dispatch<SetStateAction<string>>
  onSound: (event: FishingSound, count?: number) => void
  vibrate: (pattern: number | number[]) => void
}) {
  const {
    run, stage, badges, activeLocale, copy, lagoonCurrent, coastAtlas, coastLost, progressMotor,
    setBadges, setRetention, setDiscovered, setTrophy, setDay, setBook, setReward, onSound, vibrate,
  } = params
  tellPlayed()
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
      frames: speciesFrames(lagoonCurrent, coastAtlas && !coastLost ? coastAtlas : null, run, Boolean(stage.boss)),
    })
  } else {
    const freshSpecies = speciesList.find(kind => !(previousBook.counts[kind] ?? 0) && (journal.counts[kind] ?? 0) > 0)
    if (freshSpecies) {
      const name = copy.speciesNames[freshSpecies]
      if (name) setDiscovered({ name, frames: [], kind: freshSpecies })
    }
  }
  setTrophy(run.bossLanded ? trophyPortrait(lagoonCurrent, run) : '')
  setDay(today)
  setBook(journal)
  const before = objectives(previousBook, today, run.spot)
  const after = objectives(journal, today, run.spot)
  const earned = after.filter((task, i) => task.done && !before[i].done).length
  setReward([
    stageNumber(run.stage) === route.length && run.bossLanded && !badges[run.stage - 1] && 'All ' + areas.length + ' chapters cleared!',
    run.rareCaught && (activeLocale === 'vi' ? 'Cá lăng kính +150 điểm' : 'Prism fish +150 pts'),
    run.stage && progressMotor && !run.festival.motor && 'Motor reel unlocked in Arcade',
    run.bossLanded && !badges[run.stage - 1] && (activeLocale === 'vi' ? 'Cúp ' + sunsetText(stage!.name, activeLocale) : sunsetText(stage!.name, activeLocale) + ' trophy'),
    earned && (after.every(task => task.done) ? sunsetText(waters[run.spot], activeLocale) + (activeLocale === 'vi' ? ' hoàn tất!' : ' mastered!') : '+' + earned + (activeLocale === 'vi' ? ' ★ hành trình' : ' route ★')),
    journal.medals > previousBook.medals && (activeLocale === 'vi' ? 'Đã nhận huy chương ngày!' : 'Daily medal earned!'),
  ].filter(Boolean).join(' · '))
}
