import { CoinIcon } from './icons'
import type { Copy } from './i18n'

export type RaceHudState = {
  lap: number
  place: number
  sector: number
  progress: number[]
  edge: boolean
  guide?: string
  rock?: boolean
  underwater?: boolean
  countdown?: number
  boost?: boolean
  speed?: number
}

type RaceHudProps = {
  text: Copy
  hud: RaceHudState | null
  /** Touch players see how to steer and boost until the first joystick touch. */
  hint?: boolean
  xu: number
  delta: { value: number; id: number } | null
  onPause: () => void
}

export function RaceHud({ text, hud, hint = false, xu, delta, onPause }: RaceHudProps) {
  const boost = hud?.boost === true
  const boostLabel = boost ? text.race.boost : text.race.boostReady
  return (
    <>
      <div className="race-hud" role="status" aria-label={text.race.hudLabel}>
        <div className="race-hudbar">
          <strong className="race-place">{hud && !hud.countdown && text.race.place(hud.place)}</strong>
          <div className="race-progress" aria-hidden="true">
            {hud?.progress.map((p, i) => (
              <span key={i} className="race-dot" style={{ left: `${Math.min(100, Math.max(0, p * 100))}%` }} />
            ))}
          </div>
          <span className="race-boost" data-on={boost} role="img" aria-label={boostLabel} title={boostLabel}>
            <svg width="17" height="21" viewBox="0 0 16 20" aria-hidden="true"><path fill="currentColor" d="M9 0 1 12h6l-1 8 9-13H9z" /></svg>
          </span>
          <span className="race-wallet" aria-label={text.wallet.aria(xu)}>
            <CoinIcon />{xu}
            {delta && <span key={delta.id} className="wallet-floater" data-sign="up">+{delta.value}</span>}
          </span>
          <button type="button" className="race-quit" onClick={onPause} aria-label={text.race.quitAria}>
            <svg width="16" height="18" viewBox="0 0 16 18" aria-hidden="true"><path fill="currentColor" d="M2 1h4v16H2zm8 0h4v16h-4z" /></svg>
          </button>
        </div>
        {(hud?.guide || hud?.underwater || hud?.rock || hud?.edge) && (
          <div className="race-pills">
            {hud?.underwater && <span className="race-pill" data-kind="underwater">{text.race.underwater}</span>}
            {hud?.guide && <strong className="race-guide">{hud.guide}</strong>}
            {hud?.rock && <span className="race-pill" data-kind="rock">{text.race.rock}</span>}
            {!hud?.rock && hud?.edge && <span className="race-pill" data-kind="edge">{text.race.edge}</span>}
          </div>
        )}
      </div>
      {hint && (
        <div className="race-stick-hint" role="note">
          {text.race.hintSteer} · {text.race.hintBoost}
        </div>
      )}
    </>
  )
}
