import type { GtaFeedItem } from './gtaFeed'

export function GtaFeed({
  items,
  reduced,
}: {
  items: readonly GtaFeedItem[]
  reduced: boolean
}) {
  if (items.length === 0) return null
  return (
    <div className="gta-feed" aria-live="polite">
      {items.map((item) => (
        <div
          key={item.id}
          className="gta-feed-card city-toast"
          data-tone={item.tone}
          data-reduced={reduced || undefined}
          role="status"
        >
          <span className="gta-feed-body">{item.body}</span>
        </div>
      ))}
    </div>
  )
}
