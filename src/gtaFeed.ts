// Pure queue and tone helpers for the GTA V stacked notification feed.
// Zero DOM, React, or Babylon imports.

export type GtaFeedTone = 'info' | 'reward' | 'quest' | 'stamp'

export type GtaFeedItem = {
  id: number
  title?: string
  body: string
  tone: GtaFeedTone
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

export function removeFeedItem(
  items: readonly GtaFeedItem[],
  id: number,
): GtaFeedItem[] {
  return items.filter((item) => item.id !== id)
}

export function feedDurationMs(reduced: boolean): number {
  return reduced ? 2600 : 3400
}
