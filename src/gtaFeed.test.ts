import { describe, expect, it } from 'vitest'
import { feedDurationMs, inferFeedTone, MAX_FEED_ITEMS, pushFeedItem, removeFeedItem, type GtaFeedItem } from './gtaFeed'

describe('gtaFeed', () => {
  it('classifies coin reward messages as reward tone and plain messages as info', () => {
    expect(inferFeedTone('Harvested fresh greens · +12 Xu')).toBe('reward')
    expect(inferFeedTone('Stage bonus +20 xu')).toBe('reward')
    expect(inferFeedTone('The city bus is arriving soon.')).toBe('info')
  })

  it('stacks items FIFO up to MAX_FEED_ITEMS and drops oldest entries', () => {
    let items: GtaFeedItem[] = []
    for (let id = 1; id <= 5; id++) {
      items = pushFeedItem(items, { id, body: `Line ${id}`, tone: 'info' })
    }
    expect(items).toHaveLength(MAX_FEED_ITEMS)
    expect(items.map((item) => item.id)).toEqual([3, 4, 5])
  })

  it('removes items idempotently by id', () => {
    const items: GtaFeedItem[] = [
      { id: 1, body: 'One', tone: 'info' },
      { id: 2, body: 'Two', tone: 'reward' },
    ]
    const once = removeFeedItem(items, 1)
    expect(once.map((item) => item.id)).toEqual([2])
    expect(removeFeedItem(once, 1).map((item) => item.id)).toEqual([2])
  })

  it('uses a shorter display duration under reduced motion', () => {
    expect(feedDurationMs(true)).toBeGreaterThan(0)
    expect(feedDurationMs(true)).toBeLessThan(feedDurationMs(false))
  })
})
