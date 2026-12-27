import { useEffect, useRef, useState } from 'react'
import { endlessCopy } from '../i18n/fishingI18n'
import { currentFishingLang } from '../gameplay/fishingPrompt'
import { rodCells, rodPassiveInfo, rodRequirements, rodUnlockOrder, rods, type Gear } from '../gameplay/fishingRods'
import { GearIcon } from './RodSheet'
import { formatLocalResetTime, isoWeekInfo, isEndlessUnlocked } from '../modes/endless/endlessSchedule'
import type { EndlessBestSave } from '../save/fishingSave'
import type { EndlessSession, EndlessStopReason } from '../modes/endless/endless'

export function EndlessPrepSheet({
  badges,
  equipped,
  atlas,
  endlessBest,
  initialRodId,
  notice,
  close,
  start,
}: {
  badges: readonly number[]
  equipped: Gear
  atlas: string
  endlessBest?: EndlessBestSave
  initialRodId: number
  notice?: string
  close: () => void
  start: (weekCode: string, rodId: number) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const lang = currentFishingLang()
  const t = endlessCopy(lang)
  const unlocked = isEndlessUnlocked(badges)
  const [rodId, setRodId] = useState(() =>
    equipped.count >= (rodRequirements[initialRodId] ?? 0) ? initialRodId : 0,
  )
  const week = isoWeekInfo(Date.now())
  const personal = endlessBest?.personal
  const weekly = endlessBest?.weekly?.find(r => r.weekCode === week.weekCode)
  const resetLocal = formatLocalResetTime(week.nextResetUtcMs, lang)
  const activeRod = rodPassiveInfo(rodId, lang)

  useEffect(() => {
    const opener = document.activeElement
    const node = dialog.current!
    node.showModal()
    return () => {
      node.close()
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true })
    }
  }, [])

  return (
    <dialog
      className="rod-sheet endless-prep-sheet"
      ref={dialog}
      onCancel={close}
      aria-label={t.title}
    >
      <header>
        <b>{t.title}</b>
        <button type="button" onClick={close}>{t.close}</button>
      </header>
      <div className="endless-prep-body">
        <div className="endless-prep-info">
          <div className="endless-prep-week">
            <strong>{t.weekLabel(week.weekLabel)} · <code>{week.weekCode}</code></strong>
            <small>{t.resetAt(resetLocal)}</small>
            <span className="endless-prep-rule">{t.rulesNote}</span>
            {notice && <p className="endless-prep-notice" role="status">{notice}</p>}
          </div>
          <div className="endless-prep-records">
            <div>
              <span>{t.personalBest}</span>
              <b>{personal ? t.bestLine(personal.score, personal.wave) : t.noRecord}</b>
            </div>
            <div>
              <span>{t.weeklyBest}</span>
              <b>{weekly ? t.bestLine(weekly.score, weekly.wave) : t.noRecord}</b>
            </div>
          </div>
          {!unlocked && (
            <div className="endless-prep-locked" role="status">
              <strong>🔒 {t.lockedCta}</strong>
              <p>{t.lockedHint}</p>
            </div>
          )}
          {unlocked && (
            <div className="endless-prep-selected">
              <strong>{rods[rodId]} · {activeRod.role}</strong>
              <small>{activeRod.summary}</small>
            </div>
          )}
        </div>

        {unlocked && (
          <div className="endless-prep-rods">
            <small className="endless-rod-heading">{t.rodHeading}</small>
            <div className="rod-grid endless-rod-grid">
              {rodUnlockOrder().map(i => {
                const name = rods[i]
                const rodUnlocked = equipped.count >= rodRequirements[i]
                const info = rodPassiveInfo(i, lang)
                return (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={rodId === i}
                    disabled={!rodUnlocked}
                    aria-label={!rodUnlocked ? `${t.lockedRod} ${i + 1}` : `${info.short} · ${info.summary}`}
                    onClick={() => setRodId(i)}
                  >
                    <GearIcon fallback={name[0]} cell={rodCells[i]} atlas={atlas} />
                    {rodUnlocked ? (
                      <>
                        <span>{info.short}</span>
                        <small className="rod-grid-short">{info.summary}</small>
                      </>
                    ) : (
                      <small className="rod-grid-short">🔒 {rodRequirements[i]}</small>
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </div>
      <footer>
        {unlocked ? (
          <button type="button" className="primary" onClick={() => start(week.weekCode, rodId)}>
            {t.start}
          </button>
        ) : (
          <button type="button" className="primary" onClick={close}>
            {t.close}
          </button>
        )}
      </footer>
    </dialog>
  )
}

export function EndlessResultView({
  session,
  stopReason,
  endlessBest,
  isNewPersonal,
  isNewWeekly,
  savePending,
  onRetrySave,
}: {
  session: EndlessSession
  stopReason: EndlessStopReason
  endlessBest?: EndlessBestSave
  isNewPersonal: boolean
  isNewWeekly: boolean
  savePending: boolean
  onRetrySave: () => void
}) {
  const lang = currentFishingLang()
  const t = endlessCopy(lang)
  const personal = endlessBest?.personal
  const weekly = endlessBest?.weekly?.find(r => r.weekCode === session.weekCode)

  return (
    <div className="pond-result endless-result" role="region" aria-label={t.runOver}>
      <small><code>{session.weekCode}</code></small>
      <h2>{t.runOver}</h2>
      <strong className="catch-total">{session.score}</strong>
      <dl className="endless-result-grid">
        <div>
          <dt>{t.waveReached}</dt>
          <dd>{session.wave}</dd>
        </div>
        <div>
          <dt>{t.wavesCompleted}</dt>
          <dd>{session.wavesCompleted}</dd>
        </div>
        <div>
          <dt>{t.bossesDefeated}</dt>
          <dd>{session.bossesDefeated}</dd>
        </div>
        <div>
          <dt>{t.stopReasonLabel}</dt>
          <dd>{t.stopReasons[stopReason]}</dd>
        </div>
        <div>
          <dt>{t.rodUsed}</dt>
          <dd>{rods[session.rodId]}</dd>
        </div>
        <div>
          <dt>{t.weekCodeLabel}</dt>
          <dd><code>{session.weekCode}</code></dd>
        </div>
        <div>
          <dt>{t.personalBest} {isNewPersonal && <em className="endless-new-tag">{t.newBadge}</em>}</dt>
          <dd>{personal ? t.bestLine(personal.score, personal.wave) : t.bestLine(session.score, session.wave)}</dd>
        </div>
        <div>
          <dt>{t.weeklyBest} {isNewWeekly && <em className="endless-new-tag">{t.newBadge}</em>}</dt>
          <dd>{weekly ? t.bestLine(weekly.score, weekly.wave) : t.bestLine(session.score, session.wave)}</dd>
        </div>
      </dl>
      {savePending && (
        <div className="endless-save-error" role="alert">
          <span>{t.notSaved}</span>
          <button type="button" className="view-button" onClick={onRetrySave}>{t.retrySave}</button>
        </div>
      )}
    </div>
  )
}
