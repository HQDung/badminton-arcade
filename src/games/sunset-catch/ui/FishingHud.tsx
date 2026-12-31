import type { ReactNode, RefObject } from 'react'
import type { FishingRun } from '../gameplay/fishing.hot'
import { resolveAdventureMissionDisplay, type AdventureHudSnapshot } from '../gameplay/fishingPrompt'
import { landscapePanelCopy, type FishingCopy, type Locale } from '../i18n/fishingI18n'
import { ENDLESS_MAX_HEARTS, endlessStageLabel, formatEndlessScoreCompact, type EndlessSession } from '../modes/endless/endless'
import { pondCount, type Stage } from '../modes/pond/pond.hot'
import type { FishingSound } from '../audio/fishingAudio'
import { GearIcon } from './RodSheet'
import { kinds, type HudState } from './fishingHudState'

export function FishingHeader({
  collection,
  choosing,
  home,
  isEndless,
  stage,
  regionName,
  copy,
  endlessTitle,
  equippedRodCell,
  atlas,
  beforeCast,
  runStage,
  practice,
  koiPractice,
  onEditRods,
  onStartPractice,
  onToggleLocale,
  activeLocale,
  muted,
  onToggleAudio,
  onPlaySound,
  onBackJournal,
  onClose,
  onCloseDock,
  inGame,
  done,
  resting,
  onSkipPractice,
  onOpenMap,
  endlessEnded,
  started,
  onTogglePause,
  adventurePlay,
  onGoHome,
  hideHome,
}: {
  collection: boolean
  choosing: boolean
  home: boolean
  isEndless: boolean
  stage: Stage | undefined
  regionName: string
  copy: FishingCopy
  endlessTitle: string
  equippedRodCell: number
  atlas: string
  beforeCast: boolean
  runStage: number
  practice: boolean
  koiPractice: boolean
  onEditRods: () => void
  onStartPractice: () => void
  onToggleLocale?: () => void
  activeLocale: Locale
  muted: boolean
  onToggleAudio: () => void
  onPlaySound: (event: FishingSound) => void
  onBackJournal: () => void
  onClose?: () => void
  onCloseDock: () => void
  inGame: boolean
  done: boolean
  resting: boolean
  onSkipPractice: () => void
  onOpenMap: () => void
  endlessEnded: boolean
  started: boolean
  onTogglePause: () => void
  adventurePlay: boolean
  onGoHome: () => void
  hideHome?: boolean
}) {
  return (
    <header className="fishing-header">
      <h1 id="fishing-title">{collection ? copy.journal.title : choosing ? copy.map.title : home ? 'Sunset Catch' : isEndless ? endlessTitle : stage ? regionName : copy.arcade.title}</h1>
      {(home || choosing) && !collection && <button className="view-button rod-summary" onClick={onEditRods}>
        <GearIcon cell={equippedRodCell} atlas={atlas} fallback="🎣" /> {copy.buttons.rods}
      </button>}
      {beforeCast && runStage === 1 && !isEndless && !practice && <button className="view-button" onClick={onStartPractice}>{copy.buttons.practice}</button>}
      {home && !collection && onToggleLocale && <button type="button" className="view-button" onClick={onToggleLocale} aria-label="Language">
        {activeLocale === 'vi' ? 'VI' : 'EN'}
      </button>}
      <button type="button" className="view-button fishing-audio" aria-label={copy.buttons.sound} aria-pressed={!muted}
        title={muted ? copy.buttons.unmuteSound : copy.buttons.muteSound} onClick={() => {
          onToggleAudio()
          if (muted) onPlaySound('unlock')
        }}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor" />
          {muted ? <path d="m16 10 5 5m0-5-5 5" /> : <path d="M16 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12" />}
        </svg>
      </button>
      {inGame && !resting && koiPractice && <small role="status">{copy.practice.koi}</small>}
      {collection ? <button className="view-button" onClick={onBackJournal}>{copy.buttons.back}</button>
        : home ? onClose && <button className="view-button" onClick={onCloseDock} aria-label={copy.buttons.backToDock}>{copy.buttons.dock}</button>
        : inGame && !done && !resting && (practice || koiPractice) ? <button className="view-button" onClick={onSkipPractice}>{copy.buttons.skip}</button>
        : beforeCast && stage && !isEndless ? <button className="view-button catch-map-btn" onClick={onOpenMap}>{copy.buttons.map}</button>
        : inGame && !resting && ((isEndless && !endlessEnded) || (started && !done)) ? <button className="view-button catch-pause-btn" aria-label={copy.buttons.pause} onClick={onTogglePause}>{adventurePlay ? 'Ⅱ' : copy.buttons.pause}</button>
        : !hideHome && <button className="view-button" onClick={onGoHome}>{copy.buttons.home}</button>}
    </header>
  )
}

export function FishingHud({
  useSidePanel,
  isEndless,
  endlessState,
  endlessInRest,
  endlessPhaseNum,
  endlessBanner,
  te,
  view,
  adv,
  panelCopy,
  stage,
  run,
  copy,
  stageGoalText,
  starRow,
  stars,
  target,
  uiLang,
  paused,
  adventureMission,
  rescue,
  message,
  action,
  orderCount,
  orderGoal,
  orderBonus,
  stripGoalRef,
  stripPhaseRef,
}: {
  useSidePanel: boolean
  isEndless: boolean
  endlessState: EndlessSession | null
  endlessInRest: boolean
  endlessPhaseNum: number
  endlessBanner: string
  te: ReturnType<typeof import('../i18n/fishingI18n').endlessCopy>
  view: HudState
  adv: AdventureHudSnapshot | null
  panelCopy: ReturnType<typeof landscapePanelCopy>
  stage: Stage | undefined
  run: FishingRun
  copy: FishingCopy
  stageGoalText: string
  starRow: ReactNode
  stars: number
  target: number
  uiLang: Locale
  paused: boolean | string | null
  adventureMission: ReturnType<typeof resolveAdventureMissionDisplay> | null
  rescue: boolean
  message: string
  action: string
  orderCount: number
  orderGoal: number
  orderBonus: number
  stripGoalRef: RefObject<HTMLElement | null>
  stripPhaseRef: RefObject<HTMLSpanElement | null>
}) {
  return (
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
          {stage && adv ? <div className="catch-score pond-score" data-role="goal" data-kind={stage.metric}>
            {!stage.coast && kinds.some(kind => kind === stage.metric) && <i className="catch-icon" />}
            {view.practice ? <b><span className="practice-pill">{view.slowPractice ? copy.practice.slow : copy.practice.badge}</span></b>
              : stage.boss ? <div className="catch-boss-head">
                <b ref={stripGoalRef}>{adv.stripGoal}</b>
                {(run.stage === 100 || run.stage === 116 || run.stage === 120) && <div className="catch-milestones" aria-hidden="true">
                  {([1, 2, 3] as const).map(step => <span key={step} data-reached={adv.phaseIndex >= step}>{step}</span>)}
                </div>}
              </div> : <>
                <b ref={stripGoalRef}>{adv.stripGoal}</b>
                <progress aria-label={stageGoalText} value={pondCount(run)} max={stage.target} />
              </>}
          </div> : <div className="catch-score" data-role="goal">
            <div>{starRow} {view.shield && <span aria-label={copy.hud.shieldReady}>🛡️</span>} <b>{view.score}</b> {stars < 3 ? '/ ' + target : (uiLang === 'vi' ? 'điểm' : 'pts')}</div>
            <progress aria-label="Score toward star goal" value={Math.min(view.score, target)} max={target} />
          </div>}
          {view.practice ? <strong className="catch-clock" data-frozen="true" role="timer" aria-label={copy.practice.noTimerAria}>∞</strong>
            : <strong className="catch-clock" data-frozen={view.koiPractice || view.freeze > 0} role="timer" data-urgent={view.time <= 15}
              data-low={!paused && view.time <= 10} data-final={!paused && view.time <= 5} key={view.time}>
              {paused && <small aria-label="Paused">Ⅱ </small>}{Math.floor(view.time / 60)}:{String(view.time % 60).padStart(2, '0')}
            </strong>}
          {stage && adv && adventureMission ? <span ref={adventureMission.live ? stripPhaseRef : null} className="catch-mission" data-dive={!!(adventureMission.live ? adv.rehook : view.rehook)} data-has-icon={useSidePanel || undefined} role="status">
            {useSidePanel && <span className="catch-rule-icon" aria-hidden="true">{run.stage === 35 ? '⚡' : 'ℹ'}</span>}{adventureMission.text}
          </span>
            : rescue ? <span className="visually-hidden" role="status">{message}</span> : view.cue ? <span className="visually-hidden" role="status">{action}</span>
            : message ? <span className="catch-mission" data-dive={!!view.rehook} role="status">{message}</span>
            : stage || view.practice ? (adv?.stripPhase ? <span ref={stripPhaseRef} className="catch-mission" role="status">{adv.stripPhase}</span> : null)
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
}

export function FishingAssistBanner({ uiLang, assistActive, onToggle }: { uiLang: Locale; assistActive: boolean; onToggle: () => void }) {
  return (
    <div className="catch-assist-banner" data-active={assistActive} role="region"
      aria-label={uiLang === 'vi' ? 'Trợ lực Nước Êm' : 'Calm Water Assist'}>
      <span>{assistActive
        ? (uiLang === 'vi' ? '💧 Trợ lực Nước Êm · Tối đa 2★' : '💧 Calm Water Assist · Max 2★')
        : (uiLang === 'vi' ? 'Trợ lực đã tắt · Mở 3★' : 'Assist Off · 3★ OK')}</span>
      <button type="button" className="view-button catch-assist-btn" onClick={onToggle}>
        {assistActive ? (uiLang === 'vi' ? 'Tắt' : 'Turn off') : (uiLang === 'vi' ? 'Bật' : 'Turn on')}
      </button>
    </div>
  )
}
