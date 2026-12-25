import { useState } from 'react'
import { Sheet } from '../../../Sheet'
import { CoinIcon } from '../../../icons'
import type { Copy } from '../../../i18n'
import { formatRaceClock, type GrandPrixBest } from '../track/grandPrix'
import {
  CHAIR_PARTS,
  FESTIVAL_CUP_RACES,
  isPaceUnlocked,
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

type RaceEntrySheetProps = {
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

const MODE_ICON: Record<RaceMode, string> = {
  quick: '🏁',
  cup: '🏆',
  timeTrial: '⏱',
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

export function RaceEntrySheet({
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
  const paceClasses: readonly PaceClass[] = ['stroll', 'brisk', 'express']
  const modes: readonly RaceMode[] = ['quick', 'cup', 'timeTrial']
  const cupStep = cupStandings && cupStandings.raceIndex < 3 ? FESTIVAL_CUP_RACES[cupStandings.raceIndex] : FESTIVAL_CUP_RACES[0]
  const activeOptionCount =
    Number(prefs.steadyHands) +
    Number(prefs.classicEdge) +
    Number(mode === 'timeTrial' && ghostSeconds !== null && prefs.showGhost)

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={text.race.entryTitle}
      closeLabel={text.race.entryClose}
      className="race-entry-sheet"
    >
      <div className="race-entry-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'race'}
          className="race-tab-btn"
          data-active={tab === 'race'}
          onClick={() => setTab('race')}
        >
          {text.race.tabRace}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'shop'}
          className="race-tab-btn"
          data-active={tab === 'shop'}
          onClick={() => setTab('shop')}
        >
          {text.race.tabShop} · {xu}
        </button>
      </div>

      {tab === 'race' ? (
        <div className="race-entry-body">
          <div className="race-entry-group">
            <span className="race-entry-label">{text.race.modeLabel}</span>
            <div className="race-mode-grid">
              {modes.map((m) => (
                <button
                  key={m}
                  type="button"
                  className="race-choice-card"
                  data-selected={mode === m}
                  onClick={() => onModeChange(m)}
                >
                  <span className="race-choice-icon" aria-hidden="true">{MODE_ICON[m]}</span>
                  <strong>{text.race.modes[m]}</strong>
                  <small>{text.race.modeHints[m]}</small>
                </button>
              ))}
            </div>
          </div>

          {mode === 'cup' && (
            <div className="race-cup-box">
              <strong>{text.race.cupVariants[cupStep.variant]}</strong>
              {cupStandings && cupStandings.raceIndex > 0 && (
                <span>{text.race.cupProgress(cupStandings.raceIndex + 1, cupStandings.scores[0])}</span>
              )}
            </div>
          )}

          <div className="race-entry-group">
            <span className="race-entry-label">{text.race.paceLabel}</span>
            <div className="race-pace-grid">
              {paceClasses.map((p) => {
                const unlocked = isPaceUnlocked(progress, p)
                return (
                  <button
                    key={p}
                    type="button"
                    disabled={!unlocked}
                    className="race-pace-pill"
                    data-selected={prefs.paceClass === p}
                    title={!unlocked ? text.race.paceLocked : undefined}
                    onClick={() => unlocked && onPrefsChange({ ...prefs, paceClass: p })}
                  >
                    {text.race.paces[p]}{!unlocked ? ' 🔒' : ''}
                  </button>
                )
              })}
            </div>
            {!isPaceUnlocked(progress, 'express') && (
              <small className="race-entry-note">{text.race.paceLocked}</small>
            )}
          </div>

          <div className="race-daily-box">
            <div className="race-daily-copy">
              <strong>{text.race.dailyTitle}:</strong>{' '}
              <span>{text.race.dailyGoals[daily.id]}</span>
            </div>
            <span className="race-daily-badge" data-done={dailyState.completed}>
              {dailyState.completed ? text.race.dailyDone : text.race.dailyReward(daily.rewardXu)}
            </span>
          </div>

          <div className="race-options-wrap">
            <button
              type="button"
              className="race-options-toggle"
              aria-expanded={optionsOpen}
              onClick={() => setOptionsOpen((v) => !v)}
            >
              <span>⚙ {text.race.optionsLabel}{activeOptionCount > 0 ? ` (${activeOptionCount})` : ''}</span>
              <span aria-hidden="true">{optionsOpen ? '▴' : '▾'}</span>
            </button>
            {optionsOpen && (
              <div className="race-entry-toggles">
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

          <div className="race-entry-footer">
            {best && (
              <p className="race-entry-best">{text.race.personalBest(formatRaceClock(best.total))}</p>
            )}
            <button type="button" className="primary race-entry-go" onClick={onStart}>
              {mode === 'cup' && cupStandings && cupStandings.raceIndex > 0 && cupStandings.raceIndex < 3
                ? text.race.nextCupRace
                : text.race.startRace}
            </button>
          </div>
        </div>
      ) : (
        <div className="race-shop-wrap">
          <div className="race-shop-head">
            <span className="race-shop-note">{text.race.shopNote}</span>
            <span className="race-shop-wallet"><CoinIcon />{xu}</span>
          </div>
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
                    onClick={() => onBuyOrEquipPart(part.id, part.price)}
                  >
                    {!owned
                      ? text.race.buyPart(part.price)
                      : equipped
                        ? `✓ ${text.race.equippedPart}`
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
