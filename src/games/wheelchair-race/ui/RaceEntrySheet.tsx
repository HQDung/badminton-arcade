import { RaceModeIcon } from '../../../actionIcons'
import { placeItem } from '../../../cityPlaceArt'
import { MenuIcon } from '../../../menuIcons'
import { useEffect, useRef, useState } from 'react'
import { Sheet } from '../../../Sheet'
import { CheckIcon, CoinIcon } from '../../../icons'
import type { Copy } from '../../../i18n'
import { formatRaceClock, type GrandPrixBest } from '../track/grandPrix'
import {
  CHAIR_PARTS,
  FESTIVAL_CUP_RACES,
  isPaceUnlocked,
  medalForTime,
  medalTargets,
  type ChairPartId,
  type ChairPartsState,
  type CupStandings,
  type DailyChallenge,
  type DailyChallengeState,
  type RaceMode,
  type RacePrefs,
  type RaceProgress,
} from '../modes/raceModes'
import type { PaceClass } from '../gameplay/raceRules'
import { RACE_TRACK_IDS, type RaceTrackId } from '../track/tracks'

type RaceEntrySheetProps = {
  onMultiplayer?: () => void
  open: boolean
  text: Copy
  xu: number
  mode: RaceMode
  prefs: RacePrefs
  progress: RaceProgress
  best: GrandPrixBest | null
  ghostSeconds: number | null
  cupStandings: CupStandings | null
  daily: DailyChallenge
  dailyState: DailyChallengeState
  parts: ChairPartsState
  onModeChange: (mode: RaceMode) => void
  onPrefsChange: (prefs: RacePrefs) => void
  onBuyOrEquipPart: (id: ChairPartId, price: number) => void
  onStart: () => void
  onClose: () => void
}

function PartArt({ id }: { id: ChairPartId }) {
  switch (id) {
    case 'bellBrass':
      return (
        <svg viewBox="0 0 40 40" width="36" height="36" aria-hidden="true">
          <path d="M10 24a10 10 0 0 1 20 0v3H10z" fill="#f7b733" stroke="#fff0c2" strokeWidth="1.5" />
          <rect x="17" y="27" width="6" height="5" rx="1.5" fill="#3a4c56" />
          <path d="M30 22l5-2" stroke="#ff5e4d" strokeWidth="3" strokeLinecap="round" />
        </svg>
      )
    case 'cushionLotus':
      return (
        <svg viewBox="0 0 40 40" width="36" height="36" aria-hidden="true">
          <rect x="7" y="13" width="26" height="15" rx="6" fill="#ff4d84" stroke="#ffd2e2" strokeWidth="1.5" />
          <circle cx="20" cy="20.5" r="4.5" fill="#fff0c2" />
        </svg>
      )
    case 'rimGold':
      return (
        <svg viewBox="0 0 40 40" width="36" height="36" aria-hidden="true">
          <circle cx="14" cy="21" r="9.5" fill="none" stroke="#f7b733" strokeWidth="3.2" />
          <circle cx="26" cy="21" r="9.5" fill="none" stroke="#ffd966" strokeWidth="3.2" />
          <circle cx="14" cy="21" r="2.2" fill="#fff0c2" />
          <circle cx="26" cy="21" r="2.2" fill="#fff0c2" />
        </svg>
      )
    case 'flagBinhMinh':
      return (
        <svg viewBox="0 0 40 40" width="36" height="36" aria-hidden="true">
          <rect x="11" y="7" width="3" height="27" rx="1.5" fill="#f7b733" />
          <path d="M14 9l18 6-18 6z" fill="#ff5442" />
          <circle cx="20" cy="15" r="2.4" fill="#ffe27a" />
        </svg>
      )
  }
}

export function showSteadyDriftWarning(daily: DailyChallenge, state: DailyChallengeState, prefs: RacePrefs): boolean {
  return prefs.steadyHands && daily.id === 'pinkCarves3' && !state.completed
}

export function RaceEntrySheet({
  onMultiplayer,
  open,
  text,
  xu,
  mode,
  prefs,
  progress,
  best,
  ghostSeconds,
  cupStandings,
  daily,
  dailyState,
  parts,
  onModeChange,
  onPrefsChange,
  onBuyOrEquipPart,
  onStart,
  onClose,
}: RaceEntrySheetProps) {
  const [tab, setTab] = useState<'race' | 'shop'>('race')
  const [optionsOpen, setOptionsOpen] = useState(false)
  const togglesRef = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    if (optionsOpen) togglesRef.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' })
  }, [optionsOpen])
  const paceClasses: readonly PaceClass[] = ['stroll', 'brisk', 'express']
  const modes: readonly RaceMode[] = ['quick', 'cup', 'timeTrial']
  const activeTrack: RaceTrackId = prefs.trackId === 'skySerpent' ? 'skySerpent' : 'city'
  const cupStep = cupStandings && cupStandings.raceIndex < 3 ? FESTIVAL_CUP_RACES[cupStandings.raceIndex] : FESTIVAL_CUP_RACES[0]
  const activeOptionCount =
    Number(prefs.steadyHands) +
    Number(prefs.classicEdge) +
    Number(mode === 'timeTrial' && ghostSeconds !== null && prefs.showGhost)

  const bestMedal = mode === 'timeTrial' && best ? medalForTime(best.total, prefs.paceClass, activeTrack) : null
  const goldTarget = mode === 'timeTrial' ? medalTargets(prefs.paceClass, activeTrack).gold : null
  const go = (
    <>
      {onMultiplayer && <button type="button" className="mode-secondary race-entry-go" onClick={onMultiplayer}>
        {text.raceOnline.title}
      </button>}
      {mode === 'timeTrial' ? (
        <p className="race-entry-best">
          {best
            ? `${text.race.personalBest(formatRaceClock(best.total))}${bestMedal ? ` · ${text.race.medals[bestMedal]}` : ''}`
            : goldTarget !== null ? text.race.goldTarget(formatRaceClock(goldTarget)) : null}
        </p>
      ) : (
        best && <p className="race-entry-best">{text.race.personalBest(formatRaceClock(best.total))}</p>
      )}
      {showSteadyDriftWarning(daily, dailyState, prefs) && <p className="race-entry-best" role="status">{text.race.steadyDriftWarning}</p>}
      <button type="button" className="primary race-entry-go" onClick={onStart}>
        {mode === 'cup' && cupStandings && cupStandings.raceIndex > 0 && cupStandings.raceIndex < 3
          ? text.race.nextCupRace
          : text.race.startRace}
      </button>
    </>
  )

  return (
    <Sheet
      open={open}
      onClose={onClose}
      onBack={tab === 'shop' ? () => setTab('race') : undefined}
      backLabel={text.menu.back}
      title={tab === 'shop' ? text.race.tabShop : text.race.entryTitle}
      badge={<span className="sheet-coins" aria-label={text.city.xuBalance(xu)}><CoinIcon />{xu}</span>}
      closeLabel={text.race.entryClose}
      className="race-entry-sheet"
      footer={tab === 'race' ? go : undefined}
    >
      {tab === 'race' ? (
        <div className="race-entry-body">
          <img className="race-entry-art" src={placeItem('race')} alt="" width="240" height="240" />
          <div className="race-mode-grid" role="group" aria-label={text.race.modeLabel}>
            {modes.map((m) => (
              <button
                key={m}
                type="button"
                className="race-choice-card"
                data-selected={mode === m}
                aria-pressed={mode === m}
                title={text.race.modeHints[m]}
                onClick={() => onModeChange(m)}
              >
                <span className="race-choice-icon" aria-hidden="true"><RaceModeIcon mode={m} /></span>
                <strong>{text.race.modes[m]}</strong>
                <small className="race-choice-hint">{text.race.modeHints[m]}</small>
              </button>
            ))}
          </div>

          {mode === 'cup' && (
            <div className="race-cup-box">
              <strong>{text.race.cupVariants[cupStep.variant]}</strong>
              <span>{text.race.cupFocus[cupStep.variant]}</span>
              {cupStandings && cupStandings.raceIndex > 0 && (
                <dl className="race-entry-stat">
                  <dt>{text.race.cupStandingsTitle}</dt>
                  <dd>{text.race.cupProgress(cupStandings.raceIndex + 1, cupStandings.scores[0])}</dd>
                </dl>
              )}
            </div>
          )}

          {mode !== 'cup' && (
            <div className="race-entry-group">
              <div className="race-pace-grid" role="group" aria-label={text.race.trackLabel}>
                {RACE_TRACK_IDS.map((trackId) => (
                  <button
                    key={trackId}
                    type="button"
                    className="race-pace-pill"
                    data-selected={activeTrack === trackId}
                    aria-pressed={activeTrack === trackId}
                    onClick={() => onPrefsChange({ ...prefs, trackId })}
                  >
                    {text.race.tracks[trackId]}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="race-entry-group">
            <div className="race-pace-grid" role="group" aria-label={text.race.paceLabel}>
              {paceClasses.map((p) => {
                const unlocked = isPaceUnlocked(progress, p)
                return (
                  <button
                    key={p}
                    type="button"
                    disabled={!unlocked}
                    className="race-pace-pill"
                    data-selected={prefs.paceClass === p}
                    aria-pressed={prefs.paceClass === p}
                    title={!unlocked ? text.race.paceLocked : undefined}
                    onClick={() => unlocked && onPrefsChange({ ...prefs, paceClass: p })}
                  >
                    {!unlocked && <MenuIcon kind="lock" />}{text.race.paces[p]}
                  </button>
                )
              })}
            </div>
            {!isPaceUnlocked(progress, 'express') && (
              <small className="race-entry-note">{text.race.paceLocked}</small>
            )}
          </div>

          <div className="sheet-rows">
            <div className="sheet-row">
              <MenuIcon kind="target" />
              <span>{text.race.dailyGoals[daily.id]}</span>
              <b data-done={dailyState.completed}>{dailyState.completed ? text.race.dailyDone : <><CoinIcon />{daily.rewardXu}</>}</b>
            </div>
            <button type="button" className="sheet-row" onClick={() => setTab('shop')}>
              <MenuIcon kind="wheel" /><span>{text.race.tabShop}</span>
            </button>
            <button type="button" className="sheet-row" aria-expanded={optionsOpen} onClick={() => setOptionsOpen((v) => !v)}>
              <MenuIcon kind="settings" /><span>{text.race.optionsLabel}</span>
              {activeOptionCount > 0 && <b>{activeOptionCount}</b>}<MenuIcon kind="more" />
            </button>
            {optionsOpen && (
              <div ref={togglesRef} className="race-entry-toggles">
                {mode === 'timeTrial' && ghostSeconds !== null && (
                  <label className="race-toggle">
                    <input
                      type="checkbox"
                      checked={prefs.showGhost}
                      onChange={(e) => onPrefsChange({ ...prefs, showGhost: e.target.checked })}
                    />
                    <span>{text.race.ghostToggle} ({formatRaceClock(ghostSeconds)})</span>
                  </label>
                )}
                <label className="race-toggle">
                  <input
                    type="checkbox"
                    checked={prefs.steadyHands}
                    onChange={(e) => onPrefsChange({ ...prefs, steadyHands: e.target.checked })}
                  />
                  <span>{text.race.steadyHandsToggle}</span>
                </label>
                <label className="race-toggle">
                  <input
                    type="checkbox"
                    checked={prefs.classicEdge}
                    onChange={(e) => onPrefsChange({ ...prefs, classicEdge: e.target.checked })}
                  />
                  <span>{text.race.classicEdgeToggle}</span>
                </label>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="race-shop-wrap">
          <div className="race-shop-grid">
            {CHAIR_PARTS.map((part) => {
              const owned = parts.owned.includes(part.id)
              const equipped = parts.equipped.includes(part.id)
              return (
                <div key={part.id} className="race-shop-card" data-equipped={equipped}>
                  <div className="race-shop-art">
                    <PartArt id={part.id} />
                  </div>
                  <strong className="race-shop-name">{text.race.parts[part.id]}</strong>
                  <button
                    type="button"
                    className={equipped ? 'race-shop-btn race-shop-btn-on' : 'race-shop-btn'}
                    disabled={!owned && xu < part.price}
                    aria-label={!owned ? `${text.race.parts[part.id]}: ${text.race.buyPart(part.price)}` : undefined}
                    onClick={() => onBuyOrEquipPart(part.id, part.price)}
                  >
                    {!owned
                      ? <><CoinIcon />{part.price}</>
                      : equipped
                        ? <><CheckIcon />{text.race.equippedPart}</>
                        : text.race.equipPart}
                  </button>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </Sheet>
  )
}
