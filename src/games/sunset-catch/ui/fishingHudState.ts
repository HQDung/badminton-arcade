import { precisionStars, pondCount, pondStages, pondStars, tugGoal, pullCount, type Stage } from '../modes/pond/pond.hot'
import { route, stageNumber } from '../modes/pond/adventure'
import { bossCelebrationText } from '../gameplay/fishPersonality'
import {
  catchTypes,
  eventSeconds,
  fishingFightCue,
  fishingMeterPercent,
  fishingPullGoal,
  fishingStars,
  frenzySeconds,
  giantAvailable,
  isGiant,
  orders,
  orderProgress,
  orderTarget,
  rescueMs,
  dodgeMs,
  releasePercent,
  rescuePercent,
  starGoals,
  stealingRod,
  type FishingRun,
  type Rod,
  type Spot,
} from '../gameplay/fishing.hot'
import { makeFishingRun, nextWeatherSeed, prismConditionMet, prismWeatherBySpot, spotWeather, weatherNames } from '../gameplay/fishing'
import { secondsLeft } from '../gameplay/fishingPowers.hot'
import { objectives, readJournal, spots, waters, speciesList } from '../gameplay/fishingJournal'
import {
  adventureHudSnapshot,
  currentFishingLang,
  formatStage30CatchMessage,
  formatWrongTargetMessage,
  type AdventureHudSnapshot,
} from '../gameplay/fishingPrompt'
import { bossWarning } from '../gameplay/fishing.hot'
import { powers } from '../gameplay/fishingPowers.hot'
import { sunsetText } from '../i18n/sunsetLocale'
import type { FishingCopy, Locale, LossReasonKey } from '../i18n/fishingI18n'
import { tools } from '../modes/voyage/voyage'
import { actorCell, voyageColumn } from '../rendering/lagoon/lagoon.hot'
import type { Lagoon } from '../rendering/lagoon/lagoon'
import { fishingStore, loadFestival, loadRecords } from '../save/fishingSave'

export const emptyBadges = pondStages.map(() => 0)
export const practiceStorageKey = 'badminton-arcade.fishing-practice'
export const curios = ['octopus', 'lid', 'pearl'] as const
export const kinds = ['minnow', 'puffer', 'gold'] as const
export const haulKinds = speciesList

export const loadCurios = () => fishingStore.read().curios
export const loadPhotos = () => fishingStore.read().photos
export const readBest = () => fishingStore.read().best

export type DiscoveredFish = {
  name: string
  frames: readonly string[]
  kind?: string
}

export function pickLossTip(run: FishingRun, copy: FishingCopy): string | null {
  const counts: [Exclude<LossReasonKey, 'fallback'>, number][] = [
    ['wrongTarget', run.statWrongTarget],
    ['hazards', run.statHazards],
    ['early', run.statEarly],
    ['late', run.statLate],
    ['wide', Math.max(0, run.statMisses - run.statEarly - run.statLate)],
    ['recalled', run.statRecalls],
  ]
  if (pondStages[run.stage - 1]?.boss) counts.push(
    ['bossRehook', run.statBossRehook],
    ['bossLate', run.statBossLate],
    ['bossShort', run.statBossShort],
  )
  counts.sort((a, b) => b[1] - a[1])
  return counts[0][1] > 0 && counts[0][1] > counts[1][1] ? copy.result.lossTips[counts[0][0]] : null
}

export function newRun(festival: ReturnType<typeof loadFestival>, previous?: FishingRun, forceNewWeather = false) {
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

// A missing WebGL frame must never interrupt the stage reward or save.
export function trophyPortrait(pass: Lagoon | null, run: FishingRun) {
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

export function speciesFrames(pass: Lagoon | null, coastAtlas: HTMLCanvasElement | null, run: FishingRun, boss: boolean): readonly string[] {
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

export function hitWater(run: FishingRun) {
  return run.phase === 'splash' && run.motion - run.feedbackAt >= 1150
}

export function toolRemaining(run: FishingRun) {
  const v = run.voyage
  if (!v?.tool) return 0
  return v.charges || Math.max(0, Math.ceil((v.until - run.motion) / 1000))
}

export function rehookSeconds(run: FishingRun) {
  const v = run.voyage
  if (!v?.rehookUntil) return 0
  return run.motion < v.landingAt! ? -1 : Math.ceil((v.rehookUntil - run.motion) / 1000)
}

export function hud(run: FishingRun) {
  return {
    practice: run.practice, slowPractice: run.practice && run.practiceMisses === 2, koiPractice: Boolean(run.koiPractice), credited: run.lastCatchCredited, missReason: run.missReason,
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

export type HudState = ReturnType<typeof hud>

export function fishingFrameHud(run: FishingRun, sync: (snapshot: AdventureHudSnapshot) => void): HudState {
  const next = hud(run)
  if (next.adv) sync(next.adv)
  return next
}

export function advChanged(a: AdventureHudSnapshot | null, b: AdventureHudSnapshot | null) {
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

export function resolveHudPromptState(params: {
  run: FishingRun
  view: HudState
  stage: Stage | undefined
  copy: FishingCopy
  activeLocale: Locale
  day: number
  book: ReturnType<typeof readJournal>
  popupActive: boolean
}) {
  const { run, view, stage, copy, activeLocale, day, book, popupActive } = params
  const pulls = pullCount(run)
  const required = tugGoal(run)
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
  const target = starGoals[Math.min(stars, 2)]
  const done = view.phase === 'done'
  const paused = stage ? false : view.cue || view.phase === 'land' || view.phase === 'splash' || view.phase === 'celebrate' || view.phase === 'rescue'
  const orderGoal = orderTarget(run.order)
  const orderCount = Math.min(orderGoal, orderProgress(run))
  const stageGoalText = stage ? (run.stage === 30 ? copy.hud.stage30Goal : sunsetText(stage.goal, activeLocale)) : ''
  const stageTipText = stage ? (run.stage === 30 ? copy.hud.stage30Rule : sunsetText(stage.tip, activeLocale)) : ''
  const stageProgress = stage && (stage.boss ? copy.hud.cleanPulls(view.cleanBeats, pulls)
    : stageGoalText + ' · ' + pondCount(run) + '/' + stage.target)
  const bossWin = stars > 0 && run.bossLanded
  const missed = view.missReason === 'recalled' ? copy.feedback.recalled
    : view.missReason === 'early' ? copy.feedback.early
    : view.missReason === 'late' ? copy.feedback.late
    : view.missReason === 'wide' ? copy.feedback.wide
    : run.missSide ? (run.missSide > 0 ? copy.feedback.missedRight : copy.feedback.missedLeft)
    : copy.feedback.wide
  const precisionGoal = precisionStars(run.stage)
  const needsLine = view.cleanBeats >= pulls && run.pulled < fishingPullGoal(run)
  const lesson = view.cue === 'bite' ? (view.beat === 1 ? copy.boss.coachLessonFirst : copy.boss.coachLessonNext)
    : view.cue === 'release' ? copy.boss.coachLetGoNow : copy.boss.coachHoldToFill
  const rescue = view.phase === 'rescue'
  const tugHint = copy.rescue.tapCount(required - view.tugs)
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
    : run.stage === 38 ? (v.marked ? (activeLocale === 'vi' ? 'Cổng băng mở · Bắt cá được đánh dấu' : 'Ice gate open · Catch the marked fish') : (activeLocale === 'vi' ? 'Móc cầu tan băng để mở cổng' : 'Hook an orb to melt a gate'))
    : run.stage === 50 ? (v.marked ? (activeLocale === 'vi' ? 'Rương mở · Bắt cá được đánh dấu' : 'Chest open · Catch the marked fish') : (activeLocale === 'vi' ? 'Móc chìa khóa để mở rương' : 'Hook a key to open a chest'))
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
  const caughtSpeciesName = view.feedback === 'minnow' || view.feedback === 'puffer' || view.feedback === 'gold'
    ? (copy.speciesNames[view.feedback] ?? catchTypes[view.feedback].label)
    : ''
  const targetSpeciesName = stage && (stage.metric === 'minnow' || stage.metric === 'puffer' || stage.metric === 'gold')
    ? (copy.speciesNames[stage.metric] ?? catchTypes[stage.metric].label)
    : undefined
  const wrongTargetMsg = stage && !view.credited && (view.feedback === 'minnow' || view.feedback === 'puffer' || view.feedback === 'gold')
    ? formatWrongTargetMessage({
        stageNum: run.stage,
        metric: stage.metric,
        tool: stage.tool,
        goalText: sunsetText(stage.goal, activeLocale),
        toolName: stage.tool ? sunsetText(tools[stage.tool][0], activeLocale) : '',
        pearlLit: view.remaining > 0,
        hasFirstCatch: Boolean(v?.firstCatch),
        caughtName: caughtSpeciesName,
        targetSpecies: targetSpeciesName,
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
        ? copy.hud.lastPinActivated(Math.max(0, stage!.target - pondCount(run)))
        : copy.feedback.currentStopped)
    : view.feedback === 'tool' && run.stage === 74 ? copy.hud.moonLit
    : view.feedback === 'tool' ? sunsetText(tools[stage!.tool!][1], activeLocale) + '!'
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
    : view.feedback === 'armor' ? (activeLocale === 'vi' ? 'Giáp đỡ được!' : 'Armor deflected!')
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
  return {
    pulls,
    required,
    daily,
    goal,
    prismReady,
    weatherHint,
    stars,
    target,
    done,
    paused,
    orderGoal,
    orderCount,
    stageGoalText,
    stageTipText,
    stageProgress,
    bossWin,
    missed,
    precisionGoal,
    rescue,
    result,
    action,
    v,
    rehookHint,
    bossMistake,
    wrongTargetMsg,
    message,
    lossTip,
    stageToolStep,
  }
}

export { loadFestival, loadRecords, route, stageNumber }
