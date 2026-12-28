import { useEffect, useState } from 'react'
import { CoinIcon, MirrorIcon, PauseIcon, WindIcon } from '../../../icons'
import { RaceItemIcon } from '../../../actionIcons'
import { GtaRaceRadar } from '../../../GtaRadar'
import type { Copy } from '../../../i18n'
import type { CityRaceHudState } from '../../../city'
import { formatRaceClock } from '../track/grandPrix'

export type RaceHudState = CityRaceHudState

export type RaceControlHintMode = 'none' | 'start' | 'item' | 'glide' | 'steer'

export function resolveRaceControlHint(params: {
  hud: RaceHudState | null
  hint: boolean
  elapsedSec: number
  hasUsedItem: boolean
}): RaceControlHintMode {
  const { hud, hint, elapsedSec, hasUsedItem } = params
  if (!hud || hud.flyover || hud.podium || !hint) return 'none'
  if (hud.countdown || elapsedSec < 4) return 'start'
  if (hud.item && !hud.itemSpinning && !hasUsedItem) return 'item'
  if (hud.glideCue && hud.glideCue !== 'none') return 'glide'
  if (elapsedSec < 9) return 'steer'
  return 'none'
}

type RaceHudProps = {
  text: Copy
  hud: RaceHudState | null
  /** Players see context-sensitive control hints until completed or faded out. */
  hint?: boolean
  desktop?: boolean
  xu: number
  delta: { value: number; id: number } | null
  playerColor?: string
  onPause: () => void
  onUseItem: () => void
  onSkipFlyover: () => void
  onRearView: (down: boolean) => void
}

// Three quarters of a circle, filled as the boost charges.
const boostArc = 2 * Math.PI * 46 * 0.75

export function RaceHud({
  text,
  hud,
  hint = false,
  desktop = false,
  xu,
  delta,
  playerColor = '#cbe86b',
  onPause,
  onUseItem,
  onSkipFlyover,
  onRearView,
}: RaceHudProps) {
  const [hasUsedItem, setHasUsedItem] = useState(false)
  useEffect(() => {
    if (hud?.countdown) setHasUsedItem(false)
  }, [hud?.countdown])
  const elapsedSec = hud?.elapsedSec ?? 0
  const hintMode = resolveRaceControlHint({ hud, hint, elapsedSec, hasUsedItem })
  const hintText = hintMode === 'start'
    ? (desktop ? text.race.hintStartDesk : text.race.hintStartTouch)
    : hintMode === 'item'
      ? (desktop ? text.race.hintItemDesk : text.race.hintItemTouch)
      : hintMode === 'glide'
        ? (desktop ? text.race.hintGlideDesk : text.race.hintGlideTouch)
        : hintMode === 'steer'
          ? (desktop ? text.race.hintSteerDesk : text.race.hintSteerTouch)
          : ''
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
        : hud?.callout === 'rescue'
          ? text.race.glideRescue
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
              <PauseIcon />
            </button>
          </div>
        )}

        <div className="gta-race-telem">
          {hud && !hud.countdown && !hud.flyover && total > 1 && (
            <div key={hud.place} className="gta-race-pos" aria-hidden="true">
              <strong style={{ color: playerColor }}>{hud.place}</strong>
              <span>/{total}</span>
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
              <CoinIcon />
              <b>{xu.toLocaleString()}</b>
            </span>
            {delta && (
              <span key={delta.id} className="wallet-floater gta-delta" data-sign={delta.value > 0 ? 'up' : 'down'} aria-live="polite">
                {delta.value > 0 ? '+' : ''}{delta.value} {'Xu'}
              </span>
            )}
          </div>
        </div>

        {(hud?.guide || hud?.underwater || hud?.rock || hud?.edge || hud?.finalStretch || hud?.trickOpen || hud?.drafting || calloutLabel || hud?.podium || (hud?.glideCue && hud.glideCue !== 'none')) && (
          <div className="race-pills gta-race-pills">
            {hud?.podium && <span className="race-pill" data-kind="podium">{text.race.podiumTitle}</span>}
            {hud?.glideCue === 'ready' && (
              <span className="race-pill" data-kind="glide-ready" role="status">
                {text.race.glideReady} ({hud.glideSpeedPct}%)
              </span>
            )}
            {hud?.glideCue === 'low' && (
              <span className="race-pill" data-kind="glide-low" role="alert">
                {text.race.glideLow} ({hud.glideSpeedPct}%)
              </span>
            )}
            {hud?.finalStretch && !hud?.podium && <span className="race-pill" data-kind="final">{text.race.finalStretch}</span>}
            {hud?.trickOpen && <span className="race-pill" data-kind="trick">{text.race.trickPrompt}</span>}
            {hud?.drafting && <span className="race-pill" data-kind="draft"><WindIcon /><span className="visually-hidden">{text.race.drafting}</span></span>}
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
              <MirrorIcon />
            </button>

            <button
              type="button"
              className="race-item-slot gta-race-item"
              data-ready={Boolean(item && !hud?.itemSpinning)}
              data-spin={hud?.itemSpinning === true}
              onClick={() => { setHasUsedItem(true); onUseItem() }}
              disabled={!item}
              aria-label={itemTitle}
              title={itemTitle}
            >
              <span className="race-item-icon" aria-hidden="true">
                <RaceItemIcon item={item} />
              </span>
              {item && (hud?.itemCharges ?? 1) > 1 && (
                <span className="race-item-count">×{hud?.itemCharges}</span>
              )}
            </button>
          </div>

          <div className="gta-race-boost" data-on={boost} role="img" aria-label={boostLabel} title={boostLabel}>
            <svg viewBox="0 0 100 100" aria-hidden="true">
              <g fill="none" strokeWidth="6" strokeLinecap="round" transform="rotate(135 50 50)">
                <circle cx="50" cy="50" r="46" stroke="#ffffff40" strokeDasharray={`${boostArc} 999`} />
                {(boost || xuPips > 0) && <circle className="gta-race-boost-fill" cx="50" cy="50" r="46" strokeDasharray={`${boostArc * (boost ? 1 : xuPips / 10)} 999`} />}
              </g>
            </svg>
          </div>
        </div>
      )}

      {hud?.incomingThreat && (
        <div className="race-incoming-warn gta-race-warn" role="alert">
          <span>▲ {text.race.incoming}</span>
        </div>
      )}

      {hintText && (
        <div className="race-stick-hint gta-race-hint" data-hint-mode={hintMode} role="note">
          {hintText}
        </div>
      )}
    </>
  )
}
