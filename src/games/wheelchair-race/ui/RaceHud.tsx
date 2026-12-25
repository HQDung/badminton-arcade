import { GtaRaceRadar } from '../../../GtaRadar'
import type { Copy } from '../../../i18n'
import type { CityRaceHudState } from '../../../city'
import { formatRaceClock } from '../track/grandPrix'
import type { RaceItemId } from '../gameplay/raceRules'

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
  const boostStatus = boost ? text.gta.boostActive : text.gta.boostReady
  const boostLabel = boost ? text.race.boost : text.race.boostReady
  const xuPips = Math.min(10, Math.max(0, hud?.xuCount ?? 0))
  const litSegments = boost ? 6 : Math.round((xuPips / 10) * 6)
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
    ? formatRaceClock(hud.elapsedSec)
    : ''
  const lapText = hud && !hud.countdown && !hud.flyover && hud.laps > 1
    ? text.gta.lapLabel(hud.lap, hud.laps)
    : ''
  const hudAria = hud && !hud.countdown && !hud.flyover
    ? `${text.race.hudLabel}: ${total > 1 ? `${text.race.place(hud.place, total)}, ` : ''}${lapText ? `${lapText} · ` : ''}${liveClock}`
    : text.race.hudLabel

  const showLiveChrome = !hud?.flyover && !hud?.podium

  return (
    <>
      <div className="race-hud gta-race-hud" role="status" aria-label={hudAria}>
        {showLiveChrome && (
          <div className="gta-race-tl">
            <GtaRaceRadar
              progress={hud?.progress ?? []}
              laps={hud?.laps ?? 1}
              total={total}
              playerColor={playerColor}
              boost={boost}
              xuCount={xuPips}
              text={text}
            />
            <button
              type="button"
              className="race-quit gta-sq-btn"
              onClick={onPause}
              aria-label={text.race.quitAria}
              title={text.race.pauseTitle}
            >
              {text.gta.pauseShort}
            </button>
          </div>
        )}

        <div className="gta-race-telem">
          {hud && !hud.countdown && !hud.flyover && total > 1 && (
            <div key={hud.place} className="gta-race-pos" aria-hidden="true">
              <strong style={{ color: playerColor }}>{text.gta.rankOrdinal(hud.place)}</strong>
              <span>/ {total}</span>
            </div>
          )}
          {(lapText || liveClock) && (
            <div className="gta-race-clock">
              {lapText && <span className="gta-race-lap">{lapText}</span>}
              {liveClock && <span className="gta-race-time">{liveClock}</span>}
            </div>
          )}
          <div className="gta-race-wallet" aria-label={text.wallet.aria(xu)}>
            <span className="gta-race-cash">
              <b>{xu.toLocaleString()}</b>
              <small>{'Xu'}</small>
            </span>
            {delta && (
              <span key={delta.id} className="wallet-floater gta-delta" data-sign={delta.value > 0 ? 'up' : 'down'} aria-live="polite">
                {delta.value > 0 ? '+' : ''}{delta.value} {'Xu'}
              </span>
            )}
          </div>
        </div>

        {(hud?.guide || hud?.underwater || hud?.rock || hud?.edge || hud?.finalStretch || hud?.trickOpen || hud?.drafting || calloutLabel || hud?.podium) && (
          <div className="race-pills gta-race-pills">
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
        <div className="race-flyover gta-race-flyover" onClick={onSkipFlyover}>
          <strong>{text.race.flyoverTitle}</strong>
          <button type="button" className="race-flyover-skip gta-cta" onClick={onSkipFlyover}>
            {text.race.flyoverSkip}
          </button>
        </div>
      )}

      {showLiveChrome && (
        <div className="gta-race-br">
          <div className="gta-race-item-row">
            <button
              type="button"
              className="race-rear-btn gta-sq-btn"
              onPointerDown={() => onRearView(true)}
              onPointerUp={() => onRearView(false)}
              onPointerCancel={() => onRearView(false)}
              onPointerLeave={() => onRearView(false)}
              aria-label={text.race.rearView}
              title={text.race.rearView}
            >
              {text.gta.rearShort}
            </button>

            <button
              type="button"
              className="race-item-slot gta-race-item"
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
          </div>

          <div className="gta-race-boost" data-on={boost} role="img" aria-label={boostLabel} title={boostLabel}>
            <div className="gta-race-boost-top">
              <span>{text.gta.boostLabel}</span>
              <span className="gta-race-boost-state">{boostStatus}</span>
            </div>
            <div className="gta-boost-segs" aria-hidden="true">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <span
                  key={i}
                  data-state={boost ? 'hi' : i < litSegments ? (i >= 4 ? 'hi' : 'on') : undefined}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {hud?.incomingThreat && (
        <div className="race-incoming-warn gta-race-warn" role="alert">
          <span>▲ {text.race.incoming}</span>
        </div>
      )}

      {hint && (
        <div className="race-stick-hint gta-race-hint" role="note">
          {text.race.hintSteer} · {text.race.hintBoost}
        </div>
      )}
    </>
  )
}
