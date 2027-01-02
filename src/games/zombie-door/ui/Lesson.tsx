// The lesson on the screen: the night itself is out there (rendering/lessonLight.ts); here every button fades but
// the one to use now, and only that one can be pressed. The way out is always lit.
import { useEffect, useRef, useState } from 'react'
import type { Copy } from '../../../i18n'
import type { GuardView } from '../app/houseGuard'

type Line = keyof Copy['house']['demo']['steps']
/** The one button that is lit, by selector, and one that still works in the dark. Without `lit` the step is about something out
 *  there, which has a lamp of its own (rendering/lessonLight.ts); `read` is only looked at. */
export type Scene = { line: Line; lit?: string; also?: string; read?: boolean; /** Nothing to do but look on. */ watch?: boolean }

const take = '[data-open="friends"]', main = '#house-act', stick = '.virtual-joystick'

export function sceneOf(view: GuardView, page: number): Scene {
  if (view.demo === 2 || view.demo === 4 && view.carrying) return view.spot && view.room ? { line: 'put', lit: main } : { line: 'carry', lit: stick }
  if (view.demo === 1) return { line: 'take', lit: take }
  if (view.demo === 3) return { line: 'watch' }
  if (view.demo === 4) return { line: 'more', lit: take }
  if (view.demo === 5) return pagesOf(view)[page] ?? pagesOf(view)[0]
  // Up to it first, then the racket; both go on working, for it may be shoved out of reach.
  if (view.demo === 6) return view.spot ? { line: 'swing', lit: main, also: stick } : { line: 'near', lit: stick, also: main }
  // Only watched.
  return { line: view.hit >= 0 ? 'bites' : 'crowd', watch: true }
}
export const pagesOf = (view: GuardView): Scene[] => [
  { line: 'light', lit: '.house-purse', read: true },
  ...(view.pullable ? [{ line: 'back', lit: '[data-pull]', read: true } as const] : []),
  // The place itself is lit, out there.
  { line: 'place', read: true },
]

const pill = (x: number, y: number, w: number, h: number) => {
  const r = Math.min(w, h) / 2
  return `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z`
}
/** Beside a button, for its glow. */
const room = 13

export function Lesson({ view, text, desktop, onNext, onSkip }: { view: GuardView; text: Copy; desktop: boolean; onNext: () => void; onSkip: () => void }) {
  const copy = text.house.demo, [page, setPage] = useState(0), scene = sceneOf(view, page), { line, lit, also, read, watch } = scene
  const dark = useRef<SVGSVGElement>(null), hole = useRef<SVGPathElement>(null), says = useRef<HTMLDivElement>(null), row = useRef<HTMLDivElement>(null)
  useEffect(() => { if (view.demo !== 5) setPage(0) }, [view.demo])
  useEffect(() => {
    let frame = 0, drawn = '', shown: Element | null = null
    const draw = () => {
      frame = requestAnimationFrame(draw)
      const svg = dark.current, words = says.current
      if (!svg || !words) return
      const { left, top, width: w, height: h } = svg.getBoundingClientRect(), one = lit ? document.querySelector(lit) : null
      if (one !== shown) shown?.removeAttribute('data-lit')
      shown = one
      one?.setAttribute('data-lit', '')
      let path = `M0 0H${Math.round(w)}V${Math.round(h)}H0z`, box: { x: number; y: number; w: number; h: number } | null = null
      for (const it of [also ? document.querySelector(also) : null, one]) {
        const rect = it?.getBoundingClientRect()
        if (!rect?.width) continue
        box = { x: Math.round(rect.left - left - room), y: Math.round(rect.top - top - room), w: Math.round(rect.width + 2 * room), h: Math.round(rect.height + 2 * room) }
        path += pill(box.x, box.y, box.w, box.h)
      }
      if (path === drawn) return
      drawn = path
      hole.current?.setAttribute('d', path)
      // The words stand beside what is lit: left of a button low on the screen (above it on a low screen), under one at the top, and
      // under the way out. For the stick, and for what is out there, they stay in their own place.
      const { style } = words
      if (lit === stick || !box) style.cssText = ''
      else if (box.y < h / 2) style.cssText = `top:${Math.max(box.y + box.h, (row.current?.getBoundingClientRect().bottom ?? top) - top) + 14}px`
      else if (h < 480) style.cssText = `top:auto;bottom:${Math.min(h - box.y + 10, 124)}px;left:auto;right:${Math.max(box.y < h - 130 ? w - box.x + 10 : 16, w - box.x - box.w)}px;translate:none;text-align:right`
      // No room for words between it and the stick: above the stick, and left of the buttons.
      else if (box.y + box.h > h - 150 && box.x < 266) style.cssText = `top:auto;bottom:${Math.max(box.x < w * .6 ? h - box.y + 10 : 0, 156)}px;left:auto;right:${w - box.x + (box.x < w * .6 ? -box.w : 10)}px;translate:none;text-align:right;max-width:${box.x + (box.x < w * .6 ? box.w : 0) - 26}px`
      else style.cssText = `top:${box.y + box.h / 2}px;left:auto;right:${w - box.x + 10}px;translate:0 -50%;text-align:right;max-width:${Math.max(120, box.x - (box.y + box.h > h - 150 ? 156 : 34))}px`
    }
    frame = requestAnimationFrame(draw)
    return () => { cancelAnimationFrame(frame); shown?.removeAttribute('data-lit') }
  }, [line, lit, also])
  // Going on to the place out there is told as well, for the camera to show it.
  const goOn = () => {
    if (page < pagesOf(view).length - 1) setPage(page + 1)
    if (page >= pagesOf(view).length - 2) onNext()
  }
  return (
    <>
      {/* Even-odd: the light is no part of the shape, so a finger goes through it and through nothing else. */}
      <svg ref={dark} className="house-dark" data-read={read || undefined} data-watch={watch || undefined} data-out={!lit || lit === stick || undefined} aria-hidden="true"><path ref={hole} fillRule="evenodd" /></svg>
      <div ref={row} className="house-lesson-top">
        <small>{copy.name} {view.demo}/7</small>
        <button type="button" className="house-skip" data-skip onClick={onSkip}>{copy.skip}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5v14l9-7zM13 5v14l9-7z" /></svg></button>
      </div>
      <div key={view.shut && !watch ? 'shut' : line} ref={says} className="house-say house-lesson" role="status">
        {view.shut && !watch ? copy.shut : copy.steps[line]}
        {read && <button type="button" className="house-start" data-next onClick={goOn}>{copy.next}{desktop && <kbd aria-hidden="true">{text.gta.interactKey}</kbd>}</button>}
      </div>
    </>
  )
}
