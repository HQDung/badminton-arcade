import { useEffect, useMemo, useRef, useState } from 'react'
import { questSteps, stampIds, type QuestState, type StampBook } from './cityGame'
import { cityMapDistance } from './cityMap'
import { CITY_FISHING_PIN, cityDistanceMetres } from './gtaMap'
import { WHEEL_SLICES, wheelSliceGeometry, type WheelSliceId } from './gtaWheel'
import type { Copy } from './i18n'
import type { Point } from './walkmap'
import type { LastActivity } from './lastActivity'

const WHEEL_SIZE = 240
const CENTER = 120

export function GtaWheel({
  player,
  quest,
  stamps,
  onSelect,
  onPlayNow,
  lastActivity,
  directEnabled = true,
  onClose,
  text,
}: {
  player: Point
  quest: QuestState
  stamps: StampBook
  onSelect: (slice: WheelSliceId) => void
  onPlayNow?: (slice: LastActivity) => void
  lastActivity?: LastActivity | null
  directEnabled?: boolean
  onClose: () => void
  text: Copy
}) {
  const [activeIndex, setActiveIndex] = useState(0)
  const containerRef = useRef<HTMLDivElement>(null)
  const restoreFocus = useRef(false)
  const activeSlice = WHEEL_SLICES[activeIndex] ?? 'quickPlay'

  const slices = useMemo(
    () => WHEEL_SLICES.map((id, index) => ({ id, geo: wheelSliceGeometry(index, WHEEL_SLICES.length, 112, 58, CENTER, CENTER) })),
    [],
  )

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    containerRef.current?.focus({ preventScroll: true })
    return () => { if (restoreFocus.current && previous?.isConnected) previous.focus({ preventScroll: true }) }
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return
      if (event.key === 'Escape') {
        event.preventDefault()
        if (!event.repeat) { restoreFocus.current = true; onClose() }
      } else if (event.key === 'Tab') {
        const controls = Array.from(containerRef.current?.querySelectorAll<HTMLElement | SVGElement>('button:not(:disabled), [role=button][tabindex="0"]') ?? [])
        const first = controls[0], last = controls[controls.length - 1]
        if (event.shiftKey && (document.activeElement === first || document.activeElement === containerRef.current)) { event.preventDefault(); last?.focus() }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
      } else if (['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(event.key)) {
        event.preventDefault()
        const direction = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : -1
        const next = (activeIndex + direction + WHEEL_SLICES.length) % WHEEL_SLICES.length
        setActiveIndex(next)
        if (event.target instanceof SVGElement && event.target.closest('.gta-wheel-slice')) {
          containerRef.current?.querySelectorAll<SVGElement>('.gta-wheel-slice')[next]?.focus()
        }
      } else if (event.key === 'Enter' || event.key === ' ') {
        if (event.target instanceof Element && event.target.closest('button')) return
        if (event.target instanceof SVGElement && event.target.closest('[role=button]')) {
          event.preventDefault()
          if (!event.repeat) (event.target.closest('[role=button]') as SVGElement).dispatchEvent(new MouseEvent('click', { bubbles: true }))
          return
        }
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
  const playable = activeSlice === 'quickPlay' || activeSlice === 'race' || activeSlice === 'fishing'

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
                tabIndex={isActive ? 0 : -1}
                aria-label={`${copy.label} · ${metaFor(id)}`}
                className="gta-wheel-slice"
                data-active={isActive || undefined}
                onMouseEnter={() => setActiveIndex(index)}
                onFocus={() => setActiveIndex(index)}
                onClick={() => { if (onPlayNow && (id === 'quickPlay' || id === 'race' || id === 'fishing')) setActiveIndex(index); else onSelect(id) }}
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

      {onPlayNow && playable && <div className="gta-wheel-actions">
        <button type="button" disabled={!directEnabled} onClick={() => onPlayNow(activeSlice)}>{text.gta.playNow}</button>
        <button type="button" onClick={() => onSelect(activeSlice)}>{text.gta.walkThere}</button>
      </div>}
      {onPlayNow && lastActivity && <button type="button" className="gta-wheel-continue" disabled={!directEnabled} onClick={() => onPlayNow(lastActivity)}>{text.gta.continuePlaying(text.gta.slices[lastActivity].label)}</button>}
      <button type="button" className="gta-wheel-hint" onClick={onClose} aria-label={text.gta.wheelCloseAria}>
        {text.gta.wheelHint}
      </button>
    </div>
  )
}
