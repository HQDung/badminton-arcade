// The lesson on the screen: everything lies in the dark but the one thing to do now, and only that
// thing can be pressed. The way out is always lit.
import { useEffect, useRef, useState } from 'react'
import type { Copy } from '../../../i18n'
import type { GuardView } from '../app/houseGuard'

type Line = keyof Copy['house']['demo']['steps']
/** What is lit: buttons by selector. With `world` the step is about something out there, which has lamps of its own
 *  (rendering/lessonLight.ts), so the dark leaves the scene alone; `read` is only looked at. */
export type Scene = { line: Line; lit: readonly string[]; world?: boolean; read?: boolean }

const take = '[data-open="friends"]', main = '#house-act', stick = '.virtual-joystick'

/** Nothing is dark in the last step: that one is watched. */
export function sceneOf(view: GuardView, page: number): Scene {
  if (view.demo === 2 || view.demo === 4 && view.carrying) return view.spot && view.room
    ? { line: 'put', lit: [main] } : { line: 'carry', lit: [stick], world: true }
  if (view.demo === 1) return { line: 'take', lit: [take] }
  if (view.demo === 3) return { line: 'watch', lit: [], world: true }
  if (view.demo === 4) return { line: 'more', lit: [take] }
  if (view.demo === 5) return pagesOf(view)[page] ?? pagesOf(view)[0]
  if (view.demo === 6) return { line: 'swing', lit: [stick, main], world: true }
  return { line: 'crowd', lit: [] }
}
export const pagesOf = (view: GuardView): Scene[] => [
  { line: 'light', lit: ['.house-purse'], read: true },
  ...(view.pullable ? [{ line: 'back', lit: ['[data-pull]'], read: true } as const] : []),
  { line: 'lamps', lit: ['.house-lamps'], read: true },
]

const pill = (x: number, y: number, w: number, h: number) => {
  const r = Math.min(w, h) / 2
  return `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z`
}
/** Beside the glow of a button, and milliseconds the light takes to close in on it. */
const room = 13, closes = 380

export function Lesson({ view, text, onNext, onSkip }: { view: GuardView; text: Copy; onNext: () => void; onSkip: () => void }) {
  const copy = text.house.demo, [page, setPage] = useState(0), scene = sceneOf(view, page), { line, read } = scene
  const dark = useRef<SVGSVGElement>(null), hole = useRef<SVGPathElement>(null), says = useRef<HTMLDivElement>(null), row = useRef<HTMLDivElement>(null)
  useEffect(() => { if (view.demo !== 5) setPage(0) }, [view.demo])
  const lit = scene.lit.join('|'), world = !!scene.world
  useEffect(() => {
    if (line === 'crowd') return
    let frame = 0, drawn = ''
    const from = performance.now(), still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw)
      const svg = dark.current, words = says.current
      if (!svg || !words) return
      const { left, top, width: w, height: h } = svg.getBoundingClientRect()
      const near = still ? 1 : Math.min(1, Math.max(0, now - from) / closes), wide = 1 + 2.4 * (1 - near) ** 3
      let path = `M0 0H${Math.round(w)}V${Math.round(h)}H0z`, box: { x: number; y: number; w: number; h: number } | null = null
      const open = (x: number, y: number, bw: number, bh: number) => {
        const gw = bw * wide, gh = bh * wide
        path += pill(Math.round(x + (bw - gw) / 2), Math.round(y + (bh - gh) / 2), Math.round(gw), Math.round(gh))
      }
      for (const one of lit ? lit.split('|') : []) {
        const rect = document.querySelector(one)?.getBoundingClientRect()
        if (!rect?.width) continue
        const spot = { x: rect.left - left - room, y: rect.top - top - room, w: rect.width + 2 * room, h: rect.height + 2 * room }
        open(spot.x, spot.y, spot.w, spot.h)
        box = spot
      }
      if (path === drawn) return
      drawn = path
      hole.current?.setAttribute('d', path)
      // The words stand beside what is lit: left of a button low on the screen (above it on a low screen), under one at the top, and under the way out.
      const { style } = words
      if (world || !box) style.cssText = ''
      else if (box.y < h / 2) style.cssText = `top:${Math.max(box.y + box.h, (row.current?.getBoundingClientRect().bottom ?? top) - top) + 14}px`
      else if (h < 480) style.cssText = `top:auto;bottom:${h - box.y + 10}px;left:auto;right:${Math.max(16, w - box.x - box.w)}px;translate:none;text-align:right`
      else style.cssText = `top:${box.y + box.h / 2}px;left:auto;right:${w - box.x + 10}px;translate:0 -50%;text-align:right;max-width:${Math.max(120, box.x - (box.y + box.h > h - 150 ? 156 : 34))}px`
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [line, lit, world])
  const goOn = () => page < pagesOf(view).length - 1 ? setPage(page + 1) : onNext()
  return (
    <>
      {/* Even-odd: the light is no part of the shape, so a finger goes through it and through nothing else. */}
      {line !== 'crowd' && <svg ref={dark} className="house-dark" data-read={read || undefined} data-world={world ? line : undefined} aria-hidden="true"><path ref={hole} fillRule="evenodd" /></svg>}
      <div ref={row} className="house-lesson-top">
        <small>{copy.name} {view.demo}/7</small>
        <button type="button" className="house-skip" data-skip onClick={onSkip}>{copy.skip}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5v14l9-7zM13 5v14l9-7z" /></svg></button>
      </div>
      <div key={line} ref={says} className="house-say house-lesson" role="status">
        {copy.steps[line]}
        {read && <button type="button" className="house-start" data-next onClick={goOn}>{copy.next}</button>}
      </div>
    </>
  )
}
