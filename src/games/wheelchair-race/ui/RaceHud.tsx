import type { createDriveSession } from '../gameplay/driveSession'
import { RaceStrip, RaceMirror } from './RaceStrip'
import { RacePad, type RacePadProps } from './RacePad'
import { useEffect, useRef, useState } from 'react'
import { ChevronIcon, CoinIcon, PauseIcon, WarningIcon, WindIcon } from '../../../icons'
import { RaceItemIcon } from '../../../actionIcons'
import { GtaRaceRadar } from '../../../GtaRadar'
import type { Copy } from '../../../i18n'
import type { CityRaceHudState } from '../../../city'
import { XU_SPEED_CAP } from '../gameplay/raceRules'
import { formatRaceClock } from '../track/grandPrix'
import { RaceSpeedLines } from './RaceSpeedLines'

export type RaceHudState = CityRaceHudState

export type RaceControlHintMode = 'none' | 'start' | 'item' | 'glide' | 'steer'

export function resolveRaceControlHint(params: {
  hud: RaceHudState | null
  hint: boolean
  elapsedSec: number
  hasUsedItem: boolean
}): RaceControlHintMode {
  const { hud, hint, elapsedSec, hasUsedItem } = params
  if (!hud || hud.flyover || hud.podium || hud.finish || !hint) return 'none'
  if (hud.countdown || elapsedSec < 4) return 'start'
  if (hud.item && !hud.itemSpinning && !hasUsedItem) return 'item'
  if (hud.glideCue && hud.glideCue !== 'none') return 'glide'
  if (elapsedSec < 9) return 'steer'
  return 'none'
}

type RaceHudProps = {
  text: Copy
  hud: RaceHudState | null
  driveSession?: ReturnType<typeof createDriveSession>
  shortTrial?: boolean
  /** Players see context-sensitive control hints until completed or faded out. */
  hint?: boolean
  desktop?: boolean
  coinTipFirstTime?: boolean
  coinTipPaused?: boolean
  onCoinTipSeen?: () => void
  boostKey?: string
  leftKey?: string
  rightKey?: string
  xu: number
  delta: { value: number; id: number } | null
  playerColor?: string
  onPause: () => void
  onUseItem: () => void
  onSkipFlyover: () => void
  onRearView: (down: boolean) => void
  onDrive?: RacePadProps['onDrive']
  onDrift?: (down: boolean) => void
  onDriftCancel?: () => void
}

// Three quarters of a circle, filled as effective xu increases.
const xuArc = 2 * Math.PI * 46 * 0.75

export function RaceHud({
  text,
  hud,
  driveSession,
  shortTrial = false,
  hint = false,
  desktop = false,
  coinTipFirstTime = true,
  coinTipPaused = false,
  onCoinTipSeen,
  boostKey = 'KeyW',
  leftKey = 'KeyA',
  rightKey = 'KeyD',
  xu,
  delta,
  playerColor = '#cbe86b',
  onPause,
  onUseItem,
  onSkipFlyover,
  onRearView,
  onDrift,
  onDriftCancel,
  onDrive,
}: RaceHudProps) {
  const [hasUsedItem, setHasUsedItem] = useState(false)
  const [touchInput, setTouchInput] = useState(false)
  useEffect(() => {
    if (!desktop) return
    // A hybrid device may advertise a mouse while the player uses its screen.
    const onPointerDown = (event: PointerEvent) => setTouchInput(event.pointerType !== 'mouse')
    const onKeyDown = () => setTouchInput(false)
    window.addEventListener('pointerdown', onPointerDown, true)
    window.addEventListener('keydown', onKeyDown, true)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true)
      window.removeEventListener('keydown', onKeyDown, true)
    }
  }, [desktop])
  useEffect(() => {
    if (!coinTipFirstTime || coinTipPaused || !onCoinTipSeen || !hud ||
        hud.flyover || hud.podium || hud.finish || hud.countdown || hud.xuCount === undefined) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const syncVisibility = () => {
      if (timer !== undefined) clearTimeout(timer)
      timer = document.hidden ? undefined : setTimeout(onCoinTipSeen, 2000)
    }
    syncVisibility()
    document.addEventListener('visibilitychange', syncVisibility)
    return () => {
      if (timer !== undefined) clearTimeout(timer)
      document.removeEventListener('visibilitychange', syncVisibility)
    }
  }, [coinTipFirstTime, coinTipPaused, onCoinTipSeen, hud?.flyover, hud?.podium, hud?.finish, hud?.countdown, hud?.xuCount === undefined])
  const keyboardHint = desktop && !touchInput
  const keyLabel = (key: string) => ({ ArrowUp: text.race.arrowUp, ArrowDown: text.race.arrowDown, ArrowLeft: text.race.arrowLeft, ArrowRight: text.race.arrowRight } as Record<string, string>)[key] ?? key.replace(/^Key|^Digit/, '')
  useEffect(() => {
    if (hud?.countdown) setHasUsedItem(false)
  }, [hud?.countdown])
  const elapsedSec = hud?.elapsedSec ?? 0
  const hintMode = resolveRaceControlHint({ hud, hint, elapsedSec, hasUsedItem })
  const hintText = hintMode === 'start'
    ? (keyboardHint ? text.race.hintStartDesk(keyLabel(leftKey), keyLabel(rightKey), keyLabel(boostKey)) : text.race.hintStartTouch)
    : hintMode === 'item'
      ? (keyboardHint ? text.race.hintItemDesk : text.race.hintItemTouch)
      : hintMode === 'glide'
        ? (keyboardHint ? text.race.hintGlideDesk : text.race.hintGlideTouch)
        : hintMode === 'steer'
          ? (keyboardHint ? text.race.hintSteerDesk : text.race.hintSteerTouch)
          : ''
  const boost = hud?.boost === true
  const xuPips = hud?.xuCount === undefined ? undefined : Math.min(XU_SPEED_CAP, Math.max(0, hud.xuCount))
  const total = hud?.total ?? 6
  const item = hud?.item ?? null
  const itemTitle = item ? text.race.items[item] ?? item : text.race.useItem

  const calloutLabel = hud?.callout === 'itemUsed' ? text.race.itemUsed
    : hud?.callout === 'itemHit' ? text.race.itemHit
    : hud?.callout === 'itemStruck' ? text.race.itemStruck
    : hud?.callout === 'driftBoost1' ? text.race.driftBoost(1)
    : hud?.callout === 'driftBoost2' ? text.race.driftBoost(2)
    : hud?.callout === 'driftBoost3' ? text.race.driftBoost(3)
    : hud?.callout === 'trick'
    ? text.race.trickDone
    : hud?.callout === 'pushOffEarly' ? text.race.pushOffEarly
    : hud?.callout === 'pushOffLate' ? text.race.pushOffLate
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

  const place = hud?.place
  const lastPlace = useRef<number | undefined>(undefined)
  const [placeDirection, setPlaceDirection] = useState('')
  useEffect(() => {
    const previous = lastPlace.current
    lastPlace.current = place
    setPlaceDirection(place === undefined || previous === undefined ? '' : place < previous ? 'up' : 'down')
  }, [place])

  const showLiveChrome = !hud?.flyover && !hud?.podium

  const hintNote = hintText && (
    <div className="race-stick-hint gta-race-hint" data-hint-mode={hintMode} role="note">
      {hintText}
    </div>
  )

  if (hud?.finish) {
    return hud.finish.show ? (
      <p className="race-finish-stinger" role="status">
        {text.race.place(hud.finish.place, total)} <span aria-hidden="true">·</span> {formatRaceClock(hud.finish.seconds)}
      </p>
    ) : null
  }

  return (
    <>
      <div data-pad={onDrive ? true : undefined} className="race-hud gta-race-hud" role="status" aria-label={hudAria}>
        {driveSession && hud && showLiveChrome && !hud.finish && (
          <DrivePanel session={driveSession} text={text} shortTrial={shortTrial} />
        )}
        {showLiveChrome && !hud?.countdown && (
          <RaceSpeedLines speed={hud?.speed ?? 0} boost={boost} />
        )}
        {showLiveChrome && (
          <div className="gta-race-tl">
            {onDrive ? <RaceStrip text={text} place={place} total={total} coins={xuPips} progress={hud?.progress ?? []} /> : <GtaRaceRadar
              progress={hud?.progress ?? []}
              laps={hud?.laps ?? 1}
              total={total}
              playerColor={playerColor}
              text={text}
              trackId={hud?.trackId}
            />}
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
          {shortTrial && !driveSession && <small className="race-trial-label">{text.race.shortTrial}</small>}
          {hud && !hud.countdown && !hud.flyover && total > 1 && (
            <div key={hud.place} className="gta-race-pos" aria-hidden="true">
              <strong style={{ color: playerColor }}>{hud.place}</strong>
              <span>/{total}</span>
              {placeDirection && <span className="gta-race-place-shift" data-direction={placeDirection}><ChevronIcon /></span>}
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
              <b key={xu}>{xu.toLocaleString()}</b>
            </span>
            {delta && (
              <span key={delta.id} className="wallet-floater gta-delta" data-sign={delta.value > 0 ? 'up' : 'down'} aria-live="polite">
                {delta.value > 0 ? '+' : ''}{delta.value} {'Xu'}
              </span>
            )}
          </div>
        </div>

        {(hud?.driftGuide || (hud?.carveLevel ?? 0) > 0 || hud?.guide || hud?.underwater || hud?.rock || hud?.edge || hud?.finalStretch || hud?.trickOpen || hud?.drafting || hud?.draftSuccess || calloutLabel || hud?.podium || (hud?.glideCue && hud.glideCue !== 'none')) && (
          <div className="race-pills gta-race-pills">
            {hud?.rock && <span className="race-pill" data-kind="rock" role="status">{text.race.rock}</span>}
            {!hud?.rock && hud?.edge && <span className="race-pill" data-kind="edge" role="status">{text.race.edge}</span>}
            {hud?.guide && <strong className="race-guide">{hud.guide}</strong>}
            {(hud?.driftGuide || (hud?.carveLevel ?? 0) > 0) && !hud?.podium && !hud?.finish && <span className="race-pill" data-kind="drift" data-tier={hud?.carveLevel} role="status">{hud && hud.carveLevel > 0 ? text.race.driftLevel(hud.carveLevel) : keyboardHint ? text.race.driftGuideKeys(keyLabel(leftKey), keyLabel(rightKey)) : text.race.driftGuideTouch}</span>}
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
            {hud?.trickOpen && <span className="race-pill" data-kind="trick">{keyboardHint ? text.race.trickPromptDesk : text.race.trickPrompt}</span>}
            {(hud?.drafting || hud?.draftSuccess) && (
              <span className="race-pill race-draft-cue" data-kind="draft" data-success={hud.draftSuccess === true}>
                <WindIcon />
                {hud.draftSuccess
                  ? text.race.draftBoost
                  : <svg viewBox="0 0 52 8" aria-hidden="true">
                      <path d="M4 4h44" stroke="#fff5" strokeWidth="3" strokeLinecap="round" />
                      <path d="M4 4h44" pathLength="12" stroke="currentColor" strokeWidth="3" strokeLinecap="round"
                        strokeDasharray={`${hud.draftFill ?? 0} 12`} />
                    </svg>}
                <span className="visually-hidden">{text.race.drafting}</span>
              </span>
            )}
            {calloutLabel && <span key={calloutLabel} className="race-pill" data-kind="callout">{calloutLabel}</span>}
            {hud?.underwater && <span className="race-pill" data-kind="underwater">{text.race.underwater}</span>}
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
        <div className="gta-race-br" data-pad={onDrive ? true : undefined}>
          {!onDrive && boost && <span className="gta-race-boost-cue">{text.race.boost}</span>}
          <div className="gta-race-item-row">
            {onDrift && !hud?.finish && (
            <RacePad key={onDrive ? "pad" : "button"} text={text} tier={hud?.carveLevel ?? 0} boost={boost} countdown={Boolean(hud?.countdown)} onDrive={onDrive} onDrift={onDrift} onDriftCancel={onDriftCancel} />
          )}
            <RaceMirror label={text.race.rearView} onRearView={onRearView} />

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
              <span className="race-item-arrival" aria-hidden="true">
                <span className="race-item-icon"><RaceItemIcon item={item} /></span>
              </span>
              {item && <span className="race-item-count">×{hud?.itemCharges ?? 1}</span>}
            </button>
          </div>

          {!onDrive && xuPips !== undefined && (
            <div className="gta-race-xu" role="img"
              aria-label={text.race.xuAria(xuPips, XU_SPEED_CAP)}
              title={text.race.xuAria(xuPips, XU_SPEED_CAP)}>
              <span className="gta-race-xu-tip" aria-hidden="true">{coinTipFirstTime ? text.race.xuTip : text.race.xuTipShort}</span>
              <div className="gta-race-xu-ring" aria-hidden="true">
                <svg viewBox="0 0 100 100">
                  <g fill="none" strokeWidth="6" transform="rotate(135 50 50)">
                    <circle cx="50" cy="50" r="46" stroke="#ffc53d55" strokeDasharray={`${xuArc} 999`} />
                    <circle className="gta-race-xu-fill" cx="50" cy="50" r="46" strokeDasharray={`${xuArc * xuPips / XU_SPEED_CAP} 999`} />
                  </g>
                </svg>
                <strong>{xuPips}/{XU_SPEED_CAP}</strong>
              </div>
            </div>
          )}
        </div>
      )}

      {!onDrive && hud && hud.carveLevel > 0 && hud.carveSign !== 0 && showLiveChrome && (
        <div className="race-carve-cue" data-tier={hud.carveLevel} data-side={hud.carveSign < 0 ? 'right' : 'left'}>
          {hud.carveLevel >= 2 && <strong>{text.race.carveRelease}</strong>}
          <svg viewBox="0 0 72 32" aria-hidden="true">
            <circle cx="18" cy="18" r="5" fill="currentColor" />
            <circle cx="54" cy="18" r="5" fill={hud.carveLevel >= 2 ? 'currentColor' : '#fff5'} />
          </svg>
        </div>
      )}

      {!onDrive && hintNote}
      {hud?.incomingThreat && (
        <div className="race-incoming-warn gta-race-warn" role="alert">
          <span><WarningIcon /> {text.race.incoming}</span>
        </div>
      )}

    </>
  )
}

function DrivePanel({ session, text, shortTrial }: { shortTrial: boolean; session: ReturnType<typeof createDriveSession>; text: Copy }) {
  const [, refresh] = useState(session.preset)
  const t = text.race
  return <div className="race-presets" role="group" aria-label={t.presetLabel}>
    {([1, 2, 3] as const).map(id => {
      const select = () => {
        session.select(id)
        refresh(id)
      }
      const label = id + ' · ' + t.presetNames[id]
      return <button key={id} type="button" aria-pressed={id === session.preset}
        title={label} aria-label={label}
        onPointerDown={event => {
          if (event.button !== 0) return
          event.preventDefault()
          event.stopPropagation()
          select()
        }}
        onClick={event => { if (event.detail === 0) select() }}>
        <b>{id}</b>{t.presetShort[id]}
      </button>
    })}
    {(shortTrial || session.modified) && <small>{shortTrial ? t.shortTrial : t.presetTrial}</small>}
  </div>
}
