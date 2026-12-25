import type { RefObject } from 'react'
import { catchTypes, fishingGoal, fishingTime, type FishingRun, type Rod, type Spot } from '../gameplay/fishing.hot'
import type { FishingCopy, Locale } from '../i18n/fishingI18n'
import { endlessCopy } from '../i18n/fishingI18n'
import { sunsetText } from '../i18n/sunsetLocale'
import { waters } from '../gameplay/fishingJournal'
import { ENDLESS_MAX_HEARTS, type EndlessSession } from '../modes/endless/endless'
import { rods } from '../gameplay/fishingRods'
import { weeklyBestForCode, type EndlessBestSave } from '../save/fishingSave'
import type { JournalPage } from './FishingMenu'
import { ResultPoints, SpeciesDiscovery, StarRow } from './FishingViews'
import { haulKinds, type DiscoveredFish, type HudState } from './fishingHudState'
import crabUrl from '../../../assets/fishing/voxel/crab.svg'

export function EndlessPauseCard({
  endlessState,
  endlessBest,
  te,
  time,
}: {
  endlessState: EndlessSession
  endlessBest: EndlessBestSave | undefined
  te: ReturnType<typeof endlessCopy>
  time: number
}) {
  const weekly = weeklyBestForCode(endlessBest, endlessState.weekCode)
  return (
    <div className="pond-result endless-pause-card">
      <small>{te.wave(endlessState.wave)} · {te.phaseNames[endlessState.phase]} · <code>{endlessState.weekCode}</code></small>
      <h2>{te.pause}</h2>
      <strong>{te.score(endlessState.score)} · {'♥'.repeat(endlessState.hearts)}{'♡'.repeat(ENDLESS_MAX_HEARTS - endlessState.hearts)}</strong>
      <small>
        {endlessState.phase === 'rest'
          ? te.restCountdown((endlessState.restLeftMs / 1000).toFixed(1))
          : `${time}s`}
        {' · '}
        {rods[endlessState.rodId]}
      </small>
      <div className="endless-pause-records">
        <span>{te.personalBest}: {endlessBest?.personal ? te.bestLine(endlessBest.personal.score, endlessBest.personal.wave) : te.noRecord}</span>
        <span>{te.weeklyBest}: {weekly ? te.bestLine(weekly.score, weekly.wave) : te.noRecord}</span>
      </div>
    </div>
  )
}

export function ArcadeResultCard({
  view,
  best,
  copy,
  stars,
  reduced,
  suspended,
  activeLocale,
  run,
  discovered,
  unlocked,
  reward,
  target,
  goal,
  dailyHint,
}: {
  view: HudState
  best: number
  copy: FishingCopy
  stars: number
  reduced: boolean
  suspended: boolean
  activeLocale: Locale
  run: FishingRun
  discovered: DiscoveredFish | null
  unlocked: (string | false | 0)[]
  reward: string
  target: number
  goal: string
  dailyHint: React.ReactNode
}) {
  return (
    <>
      <h2>{view.score > best ? copy.result.newBest : [copy.result.timesUp, copy.result.goalReached, copy.result.greatCatch, copy.result.perfect][stars]}</h2>
      {stars > 0 && <StarRow stars={stars} uiLang={activeLocale} />}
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
    </>
  )
}

export function FishingCoachOverlay({
  view,
  result,
  rescue,
  action,
  showVoxel,
  runFeedback,
  required,
  pulls,
  copy,
}: {
  view: HudState
  result: string
  rescue: boolean
  action: string
  showVoxel: boolean
  runFeedback: FishingRun['feedback']
  required: number
  pulls: number
  copy: FishingCopy
}) {
  return (
    <div className="fishing-coach" data-boss={false} data-coast={false} data-cue={result ? (view.strained || view.grade === 'short' ? 'miss' : 'success') : view.warning ? 'ready' : rescue ? 'rescue' : view.cue} aria-hidden="true">
      <span key={action}>{result ? (view.strained || view.grade === 'short' ? '×' : '✓') : view.cue === 'bite' ? (showVoxel ? <img width="40" height="32" src={crabUrl} alt="" /> : '🦀')
        : runFeedback === 'crab' ? '🦀' : view.stealing ? '🐙' : rescue && view.tugs === required ? '✓' : view.cue === 'release' ? '✋' : '👇'}</span>
      <div>
        <small>{result ? copy.boss.coachWaitGreen : view.warning ? copy.boss.coachHoldUntilRed : rescue ? (runFeedback === 'crab' ? copy.rescue.crabPrefix : copy.rescue.thiefPrefix) + view.tugs + '/' + required : view.cue === 'bite' ? copy.boss.coachHoldOnGreenUpper
          : view.cue === 'release' ? copy.boss.coachLiftFinger
          : 'PULL ' + view.beat + (view.guide ? '/2' : '/' + (pulls + 1))}</small>
        <strong>{action}</strong>
        <div className="fishing-meter"><div style={{ width: (result ? 0 : view.pull) + '%' }} /></div>
      </div>
    </div>
  )
}

export function FishingControlsActions({
  stage,
  beforeCast,
  run,
  activeLocale,
  goal,
  prismReady,
  weatherHint,
  dailyDoneCount,
  copy,
  progress,
  onConfigure,
  onRetry,
  onOpenDaily,
  resting,
  isEndless,
  endlessState,
  endlessEnded,
  done,
  te,
  endlessPauseConfirm,
  setEndlessPauseConfirm,
  onTogglePause,
  onRetryEndless,
  onEndEndlessConfirm,
  onSelectStage,
  onOpenEndlessPrep,
  onGoHome,
  showHomeInPause,
  stars,
  nextStage,
  nextIndex,
  mastery,
  routeLength,
  unplayedBonus,
  retryButton,
  viewPhase,
  onOpenJournal,
  preview,
  artStatus,
  voxel,
  onSelectStyle,
}: {
  stage: boolean
  beforeCast: boolean
  run: FishingRun
  activeLocale: Locale
  goal: string
  prismReady: boolean
  weatherHint: string
  dailyDoneCount: number
  copy: FishingCopy
  progress: { motor: boolean; album: number }
  onConfigure: (spot: Spot, rod: Rod) => void
  onRetry: (forceNewWeather: boolean) => void
  onOpenDaily: () => void
  resting: boolean
  isEndless: boolean
  endlessState: EndlessSession | null
  endlessEnded: boolean
  done: boolean
  te: ReturnType<typeof endlessCopy>
  endlessPauseConfirm: boolean
  setEndlessPauseConfirm: (v: boolean) => void
  onTogglePause: () => void
  onRetryEndless: () => void
  onEndEndlessConfirm: () => void
  onSelectStage: (stage: number, showMenu?: boolean) => void
  onOpenEndlessPrep: () => void
  onGoHome: () => void
  showHomeInPause?: boolean
  stars: number
  nextStage: boolean
  nextIndex: number
  mastery: boolean
  routeLength: number
  unplayedBonus: number[]
  retryButton: RefObject<HTMLButtonElement | null>
  viewPhase: FishingRun['phase']
  onOpenJournal: (page: JournalPage) => void
  preview: boolean
  artStatus: 'loading' | 'ready' | 'failed'
  voxel: boolean
  onSelectStyle: (voxel: boolean) => void
}) {
  return (
    <>
      {!stage && beforeCast && <div className="catch-side-intro">
        <strong>{copy.arcade.introTitle(fishingGoal, fishingTime / 1000)}</strong>
        <small>{sunsetText(waters[run.spot], activeLocale)} · {goal}</small>
        <div className="catch-weather" data-prism={prismReady}>
          <span>{weatherHint}</span>
          <button className="view-button" type="button" onClick={() => onRetry(true)}>{activeLocale === 'vi' ? 'Đổi thời tiết' : 'New weather'}</button>
        </div>
        <button className="view-button" type="button" onClick={onOpenDaily}>{copy.arcade.dailyTasks(dailyDoneCount)}</button>
      </div>}
      {!stage && beforeCast && <div className="catch-setup">
        <select aria-label={copy.arcade.spotAria} value={run.spot} onChange={e => onConfigure(e.target.value as Spot, run.rod)}>
          <option value="sea">{copy.arcade.spots.sea}</option>
          <option value="pond">{copy.arcade.spots.pond}</option>
          <option value="river">{copy.arcade.spots.river}</option>
          <option value="night">{copy.arcade.spots.night}</option>
        </select>
        <select aria-label={copy.arcade.rodAria} value={run.rod} onChange={e => onConfigure(run.spot, e.target.value as Rod)}>
          <option value="bamboo">{copy.arcade.rods.bamboo}</option>
          <option value="motor" disabled={!progress.motor}>{progress.motor ? copy.arcade.rods.motor : copy.arcade.rods.motorLocked}</option>
          <option value="precision" disabled={!progress.album}>{progress.album ? copy.arcade.rods.precision : copy.arcade.rods.precisionLocked}</option>
        </select>
      </div>}
      {resting && isEndless && endlessState ? (
        <>
          <button className="primary" onClick={onTogglePause}>{te.continueBtn}</button>
          <div className="result-actions">
            <button className="view-button" onClick={onRetryEndless}>{te.retry}</button>
            {!endlessPauseConfirm ? (
              <button className="view-button" onClick={() => setEndlessPauseConfirm(true)}>{te.endRun}</button>
            ) : (
              <>
                <button className="view-button catch-end-confirm" onClick={onEndEndlessConfirm}>{te.endRunConfirm}</button>
                <button className="view-button" onClick={() => setEndlessPauseConfirm(false)}>{te.endRunCancel}</button>
              </>
            )}
          </div>
        </>
      ) : resting ? <>
        <button className="primary" onClick={onTogglePause}>{copy.buttons.continue}</button>
        {showHomeInPause ? (
          <div className="result-actions">
            <button className="view-button" onClick={() => onSelectStage(run.stage)}>{copy.buttons.restart}</button>
            <button className="view-button" onClick={onGoHome}>{copy.buttons.home}</button>
          </div>
        ) : (
          <button className="view-button" onClick={() => onSelectStage(run.stage)}>{copy.buttons.restart}</button>
        )}
      </> : endlessEnded && endlessState ? (
        <>
          <button ref={retryButton} className="primary" onClick={onRetryEndless}>{te.retry}</button>
          <div className="result-actions">
            <button className="view-button" onClick={onOpenEndlessPrep}>{te.changeRod}</button>
            <button className="view-button" onClick={onGoHome}>{te.home}</button>
          </div>
        </>
      ) : done && stage ? <>
        <button ref={retryButton} className="primary" onClick={() => onSelectStage(stars && nextStage ? nextIndex : run.stage)}>
          {stars && nextStage && nextIndex !== run.stage ? mastery ? copy.buttons.huntStars : copy.buttons.nextStage : stars ? copy.buttons.replayStage : copy.buttons.tryAgain}
        </button>
        {stars > 0 && run.stage === routeLength && unplayedBonus.length > 0 && (
          <button type="button" className="view-button" onClick={() => onSelectStage(unplayedBonus[0])}>
            {activeLocale === 'vi' ? `Màn bổ sung (${unplayedBonus.length})` : `Bonus stages (${unplayedBonus.length})`}
          </button>
        )}
        <div className="result-actions">
          {!!stars && nextStage && <button className="view-button" onClick={() => onSelectStage(run.stage)}>{copy.buttons.retry}</button>}
          <button className="view-button" onClick={() => onSelectStage(run.stage, true)}>{copy.buttons.map}</button>
        </div>
      </> : viewPhase === 'done' ?
        <button key="retry" ref={retryButton} className="primary" type="button" onClick={() => onRetry(false)}>{copy.buttons.playAgain}</button>
      : null}
      {!stage && done && <button className="view-button" onClick={() => onOpenJournal('Fish')}>{copy.buttons.journal}</button>}
      {!stage && preview && beforeCast && <div className="catch-style" role="group" aria-label="Art style">
        {artStatus === 'ready' ? ['Classic', 'Voxel'].map(style => (
          <button key={style} type="button"
            aria-pressed={voxel === (style === 'Voxel')} onClick={() => onSelectStyle(style === 'Voxel')}>{style}</button>
        )) : artStatus === 'failed' ? 'Classic only' : 'Loading…'}
      </div>}
    </>
  )
}
