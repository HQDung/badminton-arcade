import { describe, expect, it } from 'vitest'
import {
  feedDurationMs,
  inferFeedTone,
  MAX_FEED_ITEMS,
  nextFeedExpiryMs,
  pruneExpiredFeed,
  pushFeedItem,
  type GtaFeedItem,
} from './gtaFeed'

describe('gtaFeed', () => {
  it('classifies coin reward messages as reward tone and plain messages as info', () => {
    expect(inferFeedTone('Harvested fresh greens · +12 Xu')).toBe('reward')
    expect(inferFeedTone('Stage bonus +20 xu')).toBe('reward')
    expect(inferFeedTone('The city bus is arriving soon.')).toBe('info')
  })

  it('stacks items FIFO up to MAX_FEED_ITEMS and drops oldest entries', () => {
    let items: GtaFeedItem[] = []
    for (let id = 1; id <= 5; id++) {
      items = pushFeedItem(items, { id, body: `Line ${id}`, tone: 'info', expiresAt: 1000 * id })
    }
    expect(items).toHaveLength(MAX_FEED_ITEMS)
    expect(items.map((item) => item.id)).toEqual([3, 4, 5])
  })

  it('prunes expired items by wall-clock timestamp and computes the next expiry delay', () => {
    const items: GtaFeedItem[] = [
      { id: 1, body: 'One', tone: 'info', expiresAt: 4000 },
      { id: 2, body: 'Two', tone: 'reward', expiresAt: 6500 },
    ]
    expect(nextFeedExpiryMs(items, 1000)).toBe(3000)
    expect(pruneExpiredFeed(items, 3999).map((item) => item.id)).toEqual([1, 2])
    const remaining = pruneExpiredFeed(items, 4000)
    expect(remaining.map((item) => item.id)).toEqual([2])
    expect(nextFeedExpiryMs(remaining, 4000)).toBe(2500)
    expect(pruneExpiredFeed(remaining, 7000)).toEqual([])
    expect(nextFeedExpiryMs([], 7000)).toBeNull()
  })

  it('uses a shorter display duration under reduced motion', () => {
    expect(feedDurationMs(true)).toBeGreaterThan(0)
    expect(feedDurationMs(true)).toBeLessThan(feedDurationMs(false))
  })
})
