import { useEffect, useRef, useState } from 'react'
import { sweepTrialCopy, type Locale } from '../i18n/fishingI18n'
import { newSweepTrial, stepSweep, sweepAction, sweepLayer, toggleSweepPause } from '../modes/pond/sweepTrial'
import { SweepWater, sweepHookDepth, type SweepCatch } from './SweepWater'
import './sweepTrial.css'

export function SweepTrial({ locale, suspended, reduced, onExit }: {
  locale: Locale
  suspended: boolean
  reduced: boolean
  onExit: () => void
}) {
  const [trial, setTrial] = useState(() => newSweepTrial())
  const [catchResult, setCatchResult] = useState<SweepCatch>()
  const state = useRef(trial)
  const anchor = useRef<number | null>(null)
  const copy = sweepTrialCopy(locale)

  function publish(next: typeof trial) {
    state.current = next
    setTrial(next)
  }
  function sample(now: number) {
    if (anchor.current === null) return state.current
    // Evaluate at input time, independently of when the renderer last painted.
    const time = Math.max(state.current.time, Math.round(now - anchor.current))
    return stepSweep(state.current, time - state.current.time)
  }
  function pause() {
    const now = performance.now()
    const next = toggleSweepPause(sample(now))
    anchor.current = next.status === 'fishing' ? now - next.time : null
    publish(next)
  }
  function act() {
    const now = performance.now()
    if (state.current.status === 'done') {
      anchor.current = null
      setCatchResult(undefined)
      publish(newSweepTrial())
    } else if (state.current.status === 'paused') pause()
    else {
      const before = sample(now)
      const next = sweepAction(before)
      if (before.castAt !== null) {
        setCatchResult({ time: next.time, fish: next.fish - before.fish, blocked: next.blocked, hook: sweepHookDepth(before) })
      }
      if (next.status === 'fishing' && anchor.current === null) anchor.current = now - next.time
      publish(next)
    }
  }
  useEffect(() => {
    if (suspended) {
      if (state.current.status === 'fishing') pause()
      return
    }
    if (trial.status !== 'fishing') return
    const timer = window.setInterval(() => publish(sample(performance.now())), 40)
    return () => window.clearInterval(timer)
  }, [suspended, trial.status])
  const active = trial.status === 'fishing'
  const done = trial.status === 'done'
  const paused = trial.status === 'paused' || suspended
  const casting = trial.castAt !== null
  const layer = sweepLayer(trial)

  return <section className="sweep-trial" role="dialog" aria-modal="true" aria-labelledby="sweep-title"
    onKeyDown={event => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        if (active || (paused && !suspended)) pause()
        else onExit()
      }
    }}>
    <header>
      <h2 id="sweep-title">{copy.title}</h2>
      <button type="button" className="view-button" onClick={onExit}>{copy.exit}</button>
    </header>
    <p>{copy.instructions}</p>
    <div className="sweep-tally">
      <time>{Math.ceil((trial.duration - trial.time) / 1000)} s</time>
      <strong>{copy.fish(trial.fish)}</strong>
    </div>
    <SweepWater trial={trial} catchResult={catchResult} reduced={reduced} shallowLabel={copy.shallow} deepLabel={copy.deep}
      resultLabel={catchResult?.fish ? '+' + copy.fish(catchResult.fish) : copy.empty} />
    <p className="sweep-feedback" role="status">{done ? null : casting ? copy.hook(copy[layer])
      : catchResult && [catchResult.fish > 0 ? '+' + copy.fish(catchResult.fish) : catchResult.blocked ? '' : copy.empty,
        catchResult.blocked ? copy.obstacle : ''].filter(Boolean).join(' · ')}</p>
    {done && <p role="status"><strong>{copy.result} · {copy.fish(trial.fish)}</strong><br />
      {copy.missed} · {trial.missed ? copy[trial.missed] : copy.noMiss}</p>}
    <footer>
      <button type="button" className="primary" autoFocus disabled={suspended} onClick={act}>{done ? copy.retry : paused ? copy.resume : !active ? copy.start : casting ? copy.reel : copy.cast}</button>
      {active && !suspended && <button type="button" className="view-button" onClick={pause}>{copy.pause}</button>}
    </footer>
  </section>
}
