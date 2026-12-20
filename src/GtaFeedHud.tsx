import { useEffect, useRef } from 'react'
import { feedDurationMs, type GtaFeedItem } from './gtaFeed'

function GtaFeedCard({
  item,
  reduced,
  onExpire,
}: {
  item: GtaFeedItem
  reduced: boolean
  onExpire: (id: number) => void
}) {
  const expireRef = useRef(onExpire)
  expireRef.current = onExpire

  useEffect(() => {
    const id = window.setTimeout(() => expireRef.current(item.id), feedDurationMs(reduced))
    return () => window.clearTimeout(id)
  }, [item.id, reduced])

  return (
    <div
      className="gta-feed-card city-toast"
      data-tone={item.tone}
      data-reduced={reduced || undefined}
      role="status"
    >
      {item.title && <strong className="gta-feed-title">{item.title}</strong>}
      <span className="gta-feed-body">{item.body}</span>
    </div>
  )
}

export function GtaFeed({
  items,
  reduced,
  onExpire,
}: {
  items: readonly GtaFeedItem[]
  reduced: boolean
  onExpire: (id: number) => void
}) {
  if (items.length === 0) return null
  return (
    <div className="gta-feed" aria-live="polite">
      {items.map((item) => (
        <GtaFeedCard key={item.id} item={item} reduced={reduced} onExpire={onExpire} />
      ))}
    </div>
  )
}
