// Pure queue, expiry, and tone helpers for the GTA V stacked notification feed.
// Zero DOM, React, or Babylon imports.

export type GtaFeedTone = 'info' | 'reward'

export type GtaFeedItem = {
  id: number
  body: string
  tone: GtaFeedTone
  expiresAt: number
}

export const MAX_FEED_ITEMS = 3

export function inferFeedTone(message: string): GtaFeedTone {
  if (/\+\s*\d+\s*xu\b/i.test(message)) return 'reward'
  return 'info'
}

export function pushFeedItem(
  items: readonly GtaFeedItem[],
  next: GtaFeedItem,
  max = MAX_FEED_ITEMS,
): GtaFeedItem[] {
  const cap = Math.max(1, Math.floor(max))
  const trimmed = items.length >= cap ? items.slice(items.length - (cap - 1)) : items
  return [...trimmed, next]
}

export function pruneExpiredFeed(
  items: readonly GtaFeedItem[],
  now: number,
): GtaFeedItem[] {
  return items.filter((item) => item.expiresAt > now)
}

export function nextFeedExpiryMs(
  items: readonly GtaFeedItem[],
  now: number,
): number | null {
  if (items.length === 0) return null
  let soonest = Infinity
  for (const item of items) {
    if (item.expiresAt < soonest) soonest = item.expiresAt
  }
  return Math.max(0, soonest - now)
}

export function feedDurationMs(reduced: boolean): number {
  return reduced ? 2600 : 3400
}
