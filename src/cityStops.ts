import type { CityStop } from './walkmap'

export const shopStops: readonly CityStop[] = ['grocery', 'pho', 'cho', 'am-thuc']
export const activityStops: readonly CityStop[] = ['garden', 'park', 'square', 'bus', 'the-thao', 'vuon-rau', 'san-khau']
export const npcStops = new Set<CityStop>(['ba-sau', 'ong-tu', 'bin', 'chi-che', 'co-lan', 'chu-bay', 'cu-an', 'cu-tap', 'cu-che'])

// True when this stop's own action pill is supplied by CityUi; everywhere else
// (nursing home, race track, the stroll-by neighbourhood stop, open street)
// App renders the one context pill.
export function cityStopHasAction(stop: CityStop | null): boolean {
  // The cemetery only ever offers actions right at its objects (bowl, graves,
  // bridge-head lantern), so CityUi owns the bottom pill while the visitor is
  // in the plot; the generic quest/quick pill stays out of the way.
  return stop !== null && (shopStops.includes(stop) || activityStops.includes(stop) || npcStops.has(stop) || stop === 'nghia-trang')
}
