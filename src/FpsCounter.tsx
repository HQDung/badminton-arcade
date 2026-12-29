import { useEffect, useRef } from 'react'

type FpsCounterProps = {
  label: string
}

/** Isolated top-right FPS & frame-time badge. Updates DOM text directly every 250 ms so App never re-renders. */
export function FpsCounter({ label }: FpsCounterProps) {
  const badgeRef = useRef<HTMLOutputElement | null>(null)

  useEffect(() => {
    let raf = 0
    let frames = 0
    let windowStart = performance.now()
    let prev = windowStart
    let worstMs = 0

    const tick = (now: number) => {
      const dt = now - prev
      prev = now
      if (dt > 0 && dt < 500) {
        frames += 1
        if (dt > worstMs) worstMs = dt
      }
      const elapsed = now - windowStart
      if (elapsed >= 250) {
        const fps = Math.round((frames * 1000) / elapsed)
        const avgMs = frames > 0 ? Math.round(elapsed / frames) : 0
        const el = badgeRef.current
        if (el) {
          el.textContent = `${fps} FPS · ${avgMs}ms`
          el.dataset.tier = fps >= 50 ? 'good' : fps >= 30 ? 'warn' : 'low'
        }
        frames = 0
        worstMs = 0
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
