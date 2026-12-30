export type LastActivity = 'quickPlay' | 'race' | 'fishing'
export const lastActivityKey = 'badminton-arcade.last-activity'

export function readLastActivity(value: string | null): LastActivity | null {
  return value === 'quickPlay' || value === 'race' || value === 'fishing' ? value : null
}

/** The wheel may launch only from the city, never from a restricted world. */
export function canPlayActivityNow(overlay: string | null, overThere: boolean, x: number, safariGateX: number): boolean {
  return (overlay === 'wheel' || overlay === 'menu') && !overThere && Number.isFinite(x) && x >= safariGateX
}
