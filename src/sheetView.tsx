// A map one drags and zooms with a finger or the mouse, shared by the city map and the
// map of the other world.
import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react'
import type { Copy } from './i18n'
import type { SheetView, SheetWindow } from './sheetWindow'

// From so many times the city's view on it is the whole world: places would pile up.
export const wideFrom = 1.2

// The window on the sheet: one finger or the mouse drags it, two fingers or the
// wheel zoom it. A tap that did not move still reaches the item under it.
// It opens on `start`.
export function useSheetView(sheetWindow: SheetWindow, start: SheetView) {
  const { zoom: zoomView, height } = sheetWindow
  const [view, setView] = useState(start)
  const sheet = useRef<HTMLDivElement>(null)
  const fingers = useRef(new Map<number, { x: number; y: number }>())
  const moved = useRef(false)
  useEffect(() => {
    const element = sheet.current
    if (!element) return
    // React listens to the wheel passively, which could not keep the page still.
    const turn = (event: WheelEvent) => {
      event.preventDefault()
      const { left, top, width, height } = element.getBoundingClientRect()
      setView((now) => zoomView(now, Math.exp(Math.max(-60, Math.min(60, event.deltaY)) * 0.004), (event.clientX - left) / width, (event.clientY - top) / height))
    }
    element.addEventListener('wheel', turn, { passive: false })
    return () => element.removeEventListener('wheel', turn)
  }, [zoomView])
  const release = (event: PointerEvent) => { fingers.current.delete(event.pointerId) }
  const steer = {
    onPointerDown: (event: PointerEvent) => {
      if (event.target instanceof Element && event.target.closest('.city-atlas-zoom')) return
      if (fingers.current.size === 0) moved.current = false
      fingers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    },
    onPointerMove: (event: PointerEvent) => {
      const list = fingers.current
      const was = list.get(event.pointerId)
      const frame = sheet.current?.getBoundingClientRect()
      if (!was || !frame) return
      const now = { x: event.clientX, y: event.clientY }
      if (!moved.current && list.size === 1 && Math.hypot(now.x - was.x, now.y - was.y) < 7) return
      if (!moved.current) sheet.current?.setPointerCapture?.(event.pointerId)
      moved.current = true
      const other = [...list].find(([id]) => id !== event.pointerId)?.[1]
      list.set(event.pointerId, now)
      const share = other ? 0.5 : 1
      const k = other ? Math.hypot(was.x - other.x, was.y - other.y) / Math.max(20, Math.hypot(now.x - other.x, now.y - other.y)) : 1
      const middle = other ? { x: (now.x + other.x) / 2, y: (now.y + other.y) / 2 } : now
      setView((last) => {
        const px = last.w / frame.width
        const slid = { ...last, x: last.x - (now.x - was.x) * px * share, y: last.y - (now.y - was.y) * px * share }
        return zoomView(slid, k, (middle.x - frame.left) / frame.width, (middle.y - frame.top) / frame.height)
      })
    },
    onPointerUp: release,
    onPointerCancel: release,
    onClickCapture: (event: MouseEvent) => {
      if (!moved.current || (event.target instanceof Element && event.target.closest('.city-atlas-zoom'))) return
      event.stopPropagation()
      moved.current = false
    },
  }
  return {
    view, sheet, steer,
    box: [view.x, view.y, view.w, height(view)].map((v) => v.toFixed(1)).join(' '),
    zoom: (k: number) => setView((now) => zoomView(now, k)),
    // All there is, and back to where it opened.
    home: () => setView((now) => (now.w > start.w * wideFrom ? start : sheetWindow.whole)),
  }
}

const MapIcon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
)
export const SheetZoom = ({ whole, home, zoom, text }: { whole: boolean; home: () => void; zoom: (k: number) => void; text: Copy }) => (
  <div className="city-atlas-zoom">
    <button type="button" aria-label={text.city.map.whole} aria-pressed={whole} onClick={home}><MapIcon d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" /></button>
    <button type="button" aria-label={text.city.map.closer} onClick={() => zoom(0.6)}><MapIcon d="M12 5v14M5 12h14" /></button>
    <button type="button" aria-label={text.city.map.further} onClick={() => zoom(1 / 0.6)}><MapIcon d="M5 12h14" /></button>
  </div>
)
