import { useEffect, type Dispatch, type MutableRefObject, type SetStateAction } from 'react'
import { buildEndlessPhaseRun, type EndlessRestChoice, type EndlessSession } from '../modes/endless/endless'
import type { FestivalProgress, FishingRun } from '../gameplay/fishing.hot'
import { hud, type HudState } from './fishingHudState'

export function useEndlessTimer(params: {
  active: boolean
  equippedCount: number
  waterScale: number
  endlessRef: MutableRefObject<EndlessSession | null>
  progressRef: MutableRefObject<FestivalProgress>
  settled: MutableRefObject<FishingRun | null>
  resetClockRef: MutableRefObject<(() => void) | null>
  setEndlessState: Dispatch<SetStateAction<EndlessSession | null>>
  setEndlessBanner: Dispatch<SetStateAction<string>>
  setRun: Dispatch<SetStateAction<FishingRun>>
  setView: Dispatch<SetStateAction<HudState>>
  onRestChoice: (choice: EndlessRestChoice) => void
}) {
  const {
    active, equippedCount, waterScale, endlessRef, progressRef, settled, resetClockRef,
    setEndlessState, setEndlessBanner, setRun, setView, onRestChoice,
  } = params

  useEffect(() => {
    if (!active) return
    let raf = 0
    let lastAt: number | undefined
    function tick(now: number) {
      const dt = lastAt === undefined ? 0 : Math.min(50, Math.max(0, now - lastAt))
      lastAt = now
      const cur = endlessRef.current
      if (!cur || cur.stopReason) return

      if (cur.resumeDelayMs > 0) {
        const nextDelay = Math.max(0, cur.resumeDelayMs - dt)
        const prevSec = Math.ceil(cur.resumeDelayMs / 1000)
        const nextSec = Math.ceil(nextDelay / 1000)
        const nextSess = { ...cur, resumeDelayMs: nextDelay }
        endlessRef.current = nextSess
        if (nextDelay === 0) {
          setEndlessState(nextSess)
          resetClockRef.current?.()
        } else if (nextSec !== prevSec) {
          setEndlessState(nextSess)
        }
        raf = requestAnimationFrame(tick)
        return
      }

      if (cur.transitionMs > 0) {
        const nextTrans = Math.max(0, cur.transitionMs - dt)
        const nextSess = { ...cur, transitionMs: nextTrans }
        endlessRef.current = nextSess
        if (nextTrans === 0) {
          const nextRun = buildEndlessPhaseRun(nextSess, progressRef.current, equippedCount, waterScale)
          settled.current = null
          setEndlessBanner('')
          setEndlessState(nextSess)
          setRun(nextRun)
          setView(hud(nextRun))
          return
        }
        raf = requestAnimationFrame(tick)
        return
      }

      if (cur.phase === 'rest') {
        const nextLeft = Math.max(0, cur.restLeftMs - dt)
        if (nextLeft <= 0) {
          onRestChoice('timeout')
          return
        }
        const prevBucket = Math.floor(cur.restLeftMs / 100)
        const nextBucket = Math.floor(nextLeft / 100)
        const nextSess = { ...cur, restLeftMs: nextLeft }
        endlessRef.current = nextSess
        if (nextBucket !== prevBucket) {
          setEndlessState(nextSess)
        }
        raf = requestAnimationFrame(tick)
      }
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [active, equippedCount, waterScale])
}
