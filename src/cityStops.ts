import type { CityStop } from './walkmap'

export const shopStops: readonly CityStop[] = ['grocery', 'pho']
export const activityStops: readonly CityStop[] = ['garden', 'park', 'square', 'bus']
/** People of the city one only passes: they have nothing to say and no button. */
export const npcStops = new Set<CityStop>(['ba-sau', 'ong-tu', 'bin', 'chi-che', 'co-lan', 'chu-bay', 'cu-an', 'cu-tap', 'cu-che'])

// True when this stop's own action pill is supplied by CityUi; everywhere else
// (nursing home, race track, the stroll-by neighbourhood stop, open street)
// App renders the one context pill.
export function cityStopHasAction(stop: CityStop | null): boolean {
  // In the cemetery the things themselves are touched (CemeteryOverlay), so the
  // generic quest/quick pill stays out of the way. SafariOverlay has the ticket desk's.
  return stop !== null && (shopStops.includes(stop) || activityStops.includes(stop) || stop === 'nghia-trang' || stop === 'safari')
}
