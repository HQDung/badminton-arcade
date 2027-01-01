import { CoinIcon, MirrorIcon } from '../../../icons'
import type { Copy } from '../../../i18n'
import { XU_SPEED_CAP } from '../gameplay/raceRules'

// Both HUDs order progress with the local driver first, across all laps.
export function RaceStrip({ text, place, total, coins, progress }: {
  text: Copy; place?: number; total: number; coins?: number; progress: readonly number[]
}) {
  const percent = (value = 0) => Math.min(1, Math.max(0, value)) * 100 + '%'
  return <div className="race-strip">
    {place && total > 1 ? <span aria-hidden="true"><b>{place}</b>/{total}</span> : null}
    {coins !== undefined && <span className="race-strip-coins" role="img" aria-label={text.race.xuAria(coins, XU_SPEED_CAP)}>
      <CoinIcon /><strong>{coins}</strong>/{XU_SPEED_CAP}
    </span>}
    <div className="race-strip-track" aria-hidden="true">
      <span style={{ width: percent(progress[0]) }} />
      {progress.slice(0, total).map((value, i) => <i key={i} data-self={i === 0} style={{ left: percent(value) }} />)}
      <svg viewBox="0 0 18 18" fill="currentColor">
        <path d="M1 1h2v16H1zM4 1h4v4H4zm8 0h4v4h-4zM8 5h4v4H8zM4 9h4v4H4zm8 0h4v4h-4z" />
      </svg>
    </div>
  </div>
}

export function RaceMirror({ label, onRearView }: { label: string; onRearView: (down: boolean) => void }) {
  return <button type="button" className="race-rear-btn gta-sq-btn"
    onPointerDown={() => onRearView(true)} onPointerUp={() => onRearView(false)}
    onPointerCancel={() => onRearView(false)} onPointerLeave={() => onRearView(false)}
    aria-label={label} title={label}><MirrorIcon /></button>
}
