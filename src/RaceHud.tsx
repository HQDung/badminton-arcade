import { CoinIcon } from './icons'
import type { Copy } from './i18n'
import type { CityRaceHudState } from './city'
import { formatRaceClock } from './grandPrix'
import { RACER_PROFILES, type RaceItemId } from './raceRules'

export type RaceHudState = CityRaceHudState

type RaceHudProps = {
  text: Copy
  hud: RaceHudState | null
  /** Touch players see how to steer and push-off until the first joystick touch. */
  hint?: boolean
  xu: number
  delta: { value: number; id: number } | null
  playerColor?: string
  onPause: () => void
  onUseItem: () => void
  onSkipFlyover: () => void
  onRearView: (down: boolean) => void
}

const ITEM_EMOJI: Record<RaceItemId, string> = {
  thermos: '🧋',
  thermos3: '🧋',
  shuttlecock: '🏸',
  mangoPeel: '🥭',
  kiteTow: '🪁',
  bicycleBell: '🔔',
  xuPouch: '💰',
}

export function RaceHud({
  text,
  hud,
  hint = false,
  xu,
  delta,
  playerColor = '#cbe86b',
  onPause,
  onUseItem,
  onSkipFlyover,
  onRearView,
}: RaceHudProps) {
  const boost = hud?.boost === true
  const boostLabel = boost ? text.race.boost : text.race.boostReady
  const xuPips = Math.min(10, Math.max(0, hud?.xuCount ?? 0))
  const total = hud?.total ?? 6
  const item = hud?.item ?? null
  const itemTitle = item ? text.race.items[item] ?? item : text.race.useItem

  const calloutLabel = hud?.callout === 'trick'
    ? text.race.trickDone
    : hud?.callout === 'overtake'
      ? text.race.overtake
      : hud?.callout === 'pushOff'
        ? text.race.pushOffGo
        : hud?.callout
          ? text.race.elders[hud.callout] ?? hud.callout
          : ''

  const liveClock = hud && !hud.countdown && !hud.flyover
    ? (hud.laps > 1 ? `${text.race.lap(hud.lap, hud.laps)} · ${formatRaceClock(hud.elapsedSec)}` : formatRaceClock(hud.elapsedSec))
    : ''
  const hudAria = hud && !hud.countdown && !hud.flyover
    ? `${text.race.hudLabel}: ${total > 1 ? `${text.race.place(hud.place, total)}, ` : ''}${liveClock}`
    : text.race.hudLabel

  return (
    <>
      <div className="race-hud" role="status" aria-label={hudAria}>
        <div className="race-hudbar">
          <strong className="race-place">
            {liveClock}
          </strong>
          <div className="race-progress" aria-hidden="true">
            {hud?.progress.slice(0, total).map((p, i) => (
              <span
                key={i}
                className="race-dot"
                data-player={i === 0}
                style={{
                  left: `${Math.min(100, Math.max(0, p * 100))}%`,
                  background: i === 0 ? playerColor : (RACER_PROFILES[i]?.jersey ?? '#ffffff'),
                }}
              />
            ))}
          </div>
          <span className="race-boost" data-on={boost} role="img" aria-label={boostLabel} title={boostLabel}>
            <svg width="17" height="21" viewBox="0 0 16 20" aria-hidden="true"><path fill="currentColor" d="M9 0 1 12h6l-1 8 9-13H9z" /></svg>
          </span>
          <span className="race-wallet" aria-label={text.wallet.aria(xu)}>
            <CoinIcon />{xu}
            <span className="race-xu-pips" aria-hidden="true" title={`${xuPips}/10`}>
              {Array.from({ length: 10 }, (_, idx) => (
                <span key={idx} className="race-xu-pip" data-on={idx < xuPips} />
              ))}
            </span>
            {delta && <span key={delta.id} className="wallet-floater" data-sign="up">+{delta.value}</span>}
          </span>
          <button type="button" className="race-quit" onClick={onPause} aria-label={text.race.quitAria}>
            <svg width="16" height="18" viewBox="0 0 16 18" aria-hidden="true"><path fill="currentColor" d="M2 1h4v16H2zm8 0h4v16h-4z" /></svg>
          </button>
        </div>

        {(hud?.guide || hud?.underwater || hud?.rock || hud?.edge || hud?.finalStretch || hud?.trickOpen || hud?.drafting || calloutLabel || hud?.podium) && (
          <div className="race-pills">
            {hud?.podium && <span className="race-pill" data-kind="podium">{text.race.podiumTitle}</span>}
            {hud?.finalStretch && !hud?.podium && <span className="race-pill" data-kind="final">{text.race.finalStretch}</span>}
            {hud?.trickOpen && <span className="race-pill" data-kind="trick">{text.race.trickPrompt}</span>}
            {hud?.drafting && <span className="race-pill" data-kind="draft">{text.race.drafting}</span>}
            {calloutLabel && <span className="race-pill" data-kind="callout">{calloutLabel}</span>}
            {hud?.underwater && <span className="race-pill" data-kind="underwater">{text.race.underwater}</span>}
            {hud?.guide && <strong className="race-guide">{hud.guide}</strong>}
            {hud?.rock && <span className="race-pill" data-kind="rock">{text.race.rock}</span>}
            {!hud?.rock && hud?.edge && <span className="race-pill" data-kind="edge">{text.race.edge}</span>}
          </div>
        )}
      </div>

      {hud?.flyover && (
        <div className="race-flyover" onClick={onSkipFlyover}>
          <strong>{text.race.flyoverTitle}</strong>
          <button type="button" className="race-flyover-skip" onClick={onSkipFlyover}>
            {text.race.flyoverSkip}
          </button>
        </div>
      )}

      {!hud?.flyover && !hud?.podium && (
        <>
          <button
            type="button"
            className="race-item-slot"
            data-ready={Boolean(item && !hud?.itemSpinning)}
            data-spin={hud?.itemSpinning === true}
            onClick={onUseItem}
            disabled={!item}
            aria-label={itemTitle}
            title={itemTitle}
          >
            <span className="race-item-icon" aria-hidden="true">
              {item ? ITEM_EMOJI[item] : '🏮'}
            </span>
            {item && (hud?.itemCharges ?? 1) > 1 && (
              <span className="race-item-count">×{hud?.itemCharges}</span>
            )}
          </button>

          <button
            type="button"
            className="race-rear-btn"
            onPointerDown={() => onRearView(true)}
            onPointerUp={() => onRearView(false)}
            onPointerCancel={() => onRearView(false)}
            onPointerLeave={() => onRearView(false)}
            aria-label={text.race.rearView}
            title={text.race.rearView}
          >
            ↺
          </button>
        </>
      )}

      {hud && !hud.countdown && !hud.flyover && total > 1 && (
        <div
          key={hud.place}
          className="race-big-place"
          style={{ color: playerColor }}
          aria-hidden="true"
        >
          {hud.place}
        </div>
      )}

      {hud?.incomingThreat && (
        <div className="race-incoming-warn" role="alert">
          <span>▲ {text.race.incoming}</span>
        </div>
      )}

      {hint && (
        <div className="race-stick-hint" role="note">
          {text.race.hintSteer} · {text.race.hintBoost}
        </div>
      )}
    </>
  )
}
