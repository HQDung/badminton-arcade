import type { Copy } from './i18n'

export type RaceHudState = {
  lap: number
  place: number
  sector: number
  progress: number[]
  edge: boolean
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
  onQuit: () => void
}

// The racing top bar: place and lap lead, the progress dots and boost meter
// sit under them, and the quit button opens the pause sheet (never quits
// outright). Status conditions are separate pills so they never run together
// into one unreadable line.
export function RaceHud({ text, hud, hint = false, onQuit }: RaceHudProps) {
  const place = hud?.place ?? 1
  const lap = hud?.lap ?? 1
  const boost = hud?.boost === true
  return (
    <>
      <div className="race-hud" role="status" aria-label={text.race.hudLabel}>
        <div className="race-hudbar" data-boost={boost ? 'true' : 'false'}>
          <div className="race-hud-main">
            <strong className="race-place">{text.race.place(place)}</strong>
            <span className="race-lap">{text.race.lap(lap)}</span>
            <button type="button" className="race-quit" onClick={onQuit} aria-label={text.race.quitAria}>{text.race.quit}</button>
          </div>
          <div className="race-hud-meters">
            {hud && (
              <div className="race-progress" aria-hidden="true">
                {hud.progress.map((p, i) => (
                  <span key={i} className="race-dot" data-player={i === 0} style={{ left: `${Math.min(100, Math.max(0, p * 100))}%` }} />
                ))}
              </div>
            )}
            <div className="race-boost" data-on={boost ? 'true' : 'false'} title={boost ? text.race.boost : text.race.boostReady}>
              <span className="race-boost-fill" />
            </div>
          </div>
        </div>
        {(hud?.underwater || hud?.rock || hud?.edge) && (
          <div className="race-pills">
            {hud?.underwater && <span className="race-pill" data-kind="underwater">{text.race.underwater}</span>}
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
