import { useEffect, useRef } from 'react'

type FpsCounterProps = {
  label: string
}

let drawnFramesTotal = 0
/** Zero-allocation counter incremented whenever Babylon actually renders a frame. */
export function noteDrawnFrame() {
  drawnFramesTotal++
}

/** Isolated top-right FPS & frame-time badge. Updates DOM text directly every 250 ms so App never re-renders. */
export function FpsCounter({ label }: FpsCounterProps) {
  const badgeRef = useRef<HTMLOutputElement | null>(null)

  useEffect(() => {
    let raf = 0
    let rafFrames = 0
    let lastDrawn = drawnFramesTotal
    let windowStart = performance.now()
    let prev = windowStart

    const tick = (now: number) => {
      const dt = now - prev
      prev = now
      if (dt > 0 && dt < 500) {
        rafFrames += 1
      }
      const elapsed = now - windowStart
      if (elapsed >= 250) {
        const rafFps = Math.round((rafFrames * 1000) / elapsed)
        const drawn = drawnFramesTotal - lastDrawn
        lastDrawn = drawnFramesTotal
        const drawnFps = Math.round((drawn * 1000) / elapsed)
        const avgMs = drawn > 0 ? Math.round(elapsed / drawn) : 0
        const el = badgeRef.current
        if (el) {
          el.textContent = drawnFps < rafFps - 2 ? `${drawnFps}/${rafFps} FPS · ${avgMs}ms` : `${drawnFps} FPS · ${avgMs}ms`
          el.dataset.tier = drawnFps >= 50 ? 'good' : drawnFps >= 30 ? 'warn' : 'low'
        }
        rafFrames = 0
        windowStart = now
      }
      raf = requestAnimationFrame(tick)
    }

    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  return (
    <output ref={badgeRef} className="fps-badge" aria-label={label} data-tier="good">
      -- FPS
    </output>
  )
}
