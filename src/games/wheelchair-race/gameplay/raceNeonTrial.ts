// Wheelchair Race — Neon Circuit, Phase 1 trial: one Lantern Night stretch of
// the Bình Minh Grand Prix. Pure data and math with no Babylon or DOM imports,
// so the city build, the trial autopilot and the tests read one definition.
import { pointAt, rockObstacles, trackLength, turnDelta } from '../track/grandPrix'

// The stretch: begins on the climb just past the start gantry and ends on the
// straight before the jog. It covers the first straight, the two sharp bends
// (s≈60 and s≈84), the tailwind strip at s≈34, the lantern rows at s≈42 and
// s≈82, and the rocks at s≈54 and s≈115.
export const NEON_TRIAL_START = 22
export const NEON_TRIAL_END = 136

// Boost window for the trial run: the player boosts from the stretch entry so
// the corners, rock and coins can be reviewed while boosting.
export const NEON_TRIAL_BOOST_MS = 7000

export function wrapS(s: number, lap: number): number {
  if (!(lap > 0)) return 0
  return ((s % lap) + lap) % lap
}

// Is the lap distance inside the trial stretch? Supports a stretch that
// crosses the start/finish seam.
export function inNeonTrial(s: number, lap: number): boolean {
  const w = wrapS(s, lap)
  return NEON_TRIAL_START <= NEON_TRIAL_END
    ? w >= NEON_TRIAL_START && w <= NEON_TRIAL_END
    : w >= NEON_TRIAL_START || w <= NEON_TRIAL_END
}

// Distance from a point to the nearest stretch end (0 at the ends, grows inward).
export function neonTrialEdgeDistance(s: number, lap: number): number {
  const w = wrapS(s, lap)
  if (!inNeonTrial(w, lap)) return 0
  return Math.min(w - NEON_TRIAL_START, NEON_TRIAL_END - w)
}

// Trial autopilot: holds the chair near the centre line so a capture run is
// repeatable without touching the keyboard. Positive steer pushes toward
// positive lateral (+lat, the racer's left on the chase camera) in driftLat;
// the cap stays under CARVE_STEER_THRESHOLD (0.7) so the autopilot never carves.
export const NEON_TRIAL_STEER_MAX = 0.6
export function trialSteer(lat: number): number {
  if (lat === 0) return 0
  const steer = -2.2 * lat
  return Math.max(-NEON_TRIAL_STEER_MAX, Math.min(NEON_TRIAL_STEER_MAX, steer))
}

// One chevron arrow lying on the deck, in (lateral, along) metres from the
// arrow origin, pointing toward positive lateral (+lat, screen left from the
// chase camera). Mirror the lateral term for the opposite turn.
export const NEON_TRIAL_CHEVRON: readonly (readonly [number, number])[] = [
  [0.0, 0.32], [0.15, 0.17], [0.30, 0.02],
  [0.0, -0.32], [0.15, -0.17], [0.30, -0.02],
]

export type TrialCorner = {
  /** Lap distance of the corner centre. */
  s: number
  /** +1 the track turns toward positive lateral (+lat, screen left), -1 the other way. */
  dir: number
  /** Peak yaw change over one 2 m slab, radians. */
  bend: number
}

// Corners inside the trial stretch: consecutive slabs whose heading changes by
// more than `threshold` radians are merged into one corner.
export function trialCorners(step = 2, threshold = 0.14): TrialCorner[] {
  const corners: TrialCorner[] = []
  let open: TrialCorner | null = null
  let lastS = -Infinity
  for (let s = NEON_TRIAL_START; s <= NEON_TRIAL_END - step; s += step) {
    const a = pointAt(s)
    const b = pointAt(s + step)
    const delta = turnDelta(a.yaw, b.yaw)
    const bend = Math.abs(delta)
    if (bend >= threshold) {
      const dir = delta >= 0 ? 1 : -1
      if (open && dir === open.dir && s - lastS <= step * 2) {
        open.s = (open.s * open.bend + (s + step / 2) * bend) / (open.bend + bend)
        open.bend = Math.max(open.bend, bend)
        lastS = s
      } else {
        open = { s: s + step / 2, dir, bend }
        corners.push(open)
        lastS = s
      }
    }
  }
  return corners
}

// Rock obstacles that sit inside the trial stretch.
export function trialRocks(lap = trackLength()): { s: number; lat: number }[] {
  return rockObstacles()
    .filter((rock) => inNeonTrial(rock.s, lap))
    .map((rock) => ({ s: rock.s, lat: rock.lat }))
}
