import { computeSpeedLineIntensity } from '../gameplay/raceTuning'

type RaceSpeedLinesProps = {
  speed: number
  boost: boolean
  reduced?: boolean
}

const CORNERS = ['tl', 'tr', 'bl', 'br'] as const

/**
 * Four-corner arcade speed lines drawn behind HUD chrome when moving fast or boosting.
 * Returns null at low speed or when reduced motion is enabled so it costs zero DOM work idle.
 */
export function RaceSpeedLines({ speed, boost, reduced = false }: RaceSpeedLinesProps) {
  const intensity = computeSpeedLineIntensity(Math.abs(speed), boost, reduced)
  if (intensity <= 0.01) return null
  return (
    <div
      className="race-speed-lines"
      data-boost={boost ? 'true' : 'false'}
      aria-hidden="true"
      style={{ opacity: Number(intensity.toFixed(3)) }}
    >
      {CORNERS.map((corner) => (
        <svg key={corner} className="race-speed-corner" data-corner={corner} viewBox="0 0 120 120">
          <g stroke="currentColor" strokeLinecap="round" fill="none">
            <line x1="6" y1="6" x2="64" y2="34" strokeWidth="2.5" opacity="0.85" />
            <line x1="18" y1="2" x2="86" y2="20" strokeWidth="1.6" opacity="0.6" />
            <line x1="2" y1="22" x2="46" y2="56" strokeWidth="1.8" opacity="0.7" />
            <line x1="4" y1="42" x2="34" y2="74" strokeWidth="1.3" opacity="0.45" />
            <line x1="36" y1="4" x2="98" y2="12" strokeWidth="1.2" opacity="0.4" />
          </g>
        </svg>
      ))}
    </div>
  )
}
