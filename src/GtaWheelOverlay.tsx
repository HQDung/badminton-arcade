import { useEffect, useMemo, useRef, useState } from 'react'
import { questSteps, stampIds, type QuestState, type StampBook } from './cityGame'
import { cityMapDistance } from './cityMap'
import { CITY_FISHING_PIN, cityDistanceMetres } from './gtaMap'
import { WHEEL_SLICES, wheelSliceGeometry, type WheelSliceId } from './gtaWheel'
import type { Copy } from './i18n'
import type { Point } from './walkmap'

const WHEEL_SIZE = 240
const CENTER = 120

export function GtaWheel({
  player,
  quest,
  stamps,
  onSelect,
  onClose,
  text,
}: {
  player: Point
  quest: QuestState
  stamps: StampBook
  onSelect: (slice: WheelSliceId) => void
  onClose: () => void
  text: Copy
}) {
  const [activeIndex, setActiveIndex] = useState(0)
  const containerRef = useRef<HTMLDivElement>(null)
  const activeSlice = WHEEL_SLICES[activeIndex] ?? 'quickPlay'

  const slices = useMemo(
    () => WHEEL_SLICES.map((id, index) => ({ id, geo: wheelSliceGeometry(index, WHEEL_SLICES.length, 112, 58, CENTER, CENTER) })),
    [],
  )

  useEffect(() => {
    containerRef.current?.focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return
      if (event.key === 'Escape' || event.key === 'Tab') {
        event.preventDefault()
        if (!event.repeat) onClose()
      } else if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
        event.preventDefault()
        setActiveIndex((prev) => (prev + 1) % WHEEL_SLICES.length)
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        event.preventDefault()
        setActiveIndex((prev) => (prev - 1 + WHEEL_SLICES.length) % WHEEL_SLICES.length)
      } else if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        onSelect(WHEEL_SLICES[activeIndex] ?? 'quickPlay')
      } else if (/^[1-6]$/.test(event.key)) {
        event.preventDefault()
        const picked = WHEEL_SLICES[Number(event.key) - 1]
        if (picked) onSelect(picked)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [activeIndex, onClose, onSelect])

  const metaFor = (id: WheelSliceId): string => {
    switch (id) {
      case 'quickPlay':
        return text.gta.slices.quickPlay.ready
      case 'race':
        return text.city.map.metres(cityMapDistance(player, 'race'))
      case 'fishing':
        return text.city.map.metres(cityDistanceMetres(player, CITY_FISHING_PIN))
      case 'map':
        return quest.done ? text.gta.wheelQuestDone : text.gta.wheelQuestCount(quest.step, questSteps.length)
      case 'studio':
        return text.gta.slices.studio.ready
      case 'stamps':
        return `${stamps.collected.length}/${stampIds.length}`
    }
  }

  const activeCopy = text.gta.slices[activeSlice]

  return (
    <div
      ref={containerRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={text.gta.wheelTitle}
      className="gta-wheel-dim"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="gta-wheel-stage">
        <svg viewBox={`0 0 ${WHEEL_SIZE} ${WHEEL_SIZE}`} width="100%" height="100%" className="gta-wheel-svg">
          {slices.map(({ id, geo }, index) => {
            const isActive = index === activeIndex
            const copy = text.gta.slices[id]
            return (
              <g
                key={id}
                role="button"
                tabIndex={0}
                aria-label={`${copy.label} · ${metaFor(id)}`}
                className="gta-wheel-slice"
                data-active={isActive || undefined}
                onMouseEnter={() => setActiveIndex(index)}
                onFocus={() => setActiveIndex(index)}
                onClick={() => onSelect(id)}
              >
                <path d={geo.path} />
                <text x={geo.labelX} y={geo.labelY + 3} textAnchor="middle">{copy.label}</text>
              </g>
            )
          })}
        </svg>

        <button
          type="button"
          className="gta-wheel-hub"
          onClick={() => onSelect(activeSlice)}
          aria-label={activeCopy.label}
        >
          <span className="gta-wheel-kicker">{activeCopy.kicker}</span>
          <strong className="gta-wheel-title">{activeCopy.label}</strong>
          <span className="gta-wheel-meta">{metaFor(activeSlice)}</span>
        </button>
      </div>

      <button type="button" className="gta-wheel-hint" onClick={onClose} aria-label={text.gta.wheelCloseAria}>
        {text.gta.wheelHint}
      </button>
    </div>
  )
}
