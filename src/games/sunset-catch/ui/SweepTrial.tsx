import { useEffect, useMemo, useRef, useState } from 'react'
import { sweepTrialCopy, type Locale } from '../i18n/fishingI18n'
import { newSweepTrial, stepSweep, sweepAction, sweepLayer, toggleSweepPause } from '../modes/pond/sweepTrial'
import { bestKey, participationKey, readLocal, writeLocal } from '../modes/challenge/catchCard'
import { decodeDailyBest, earnedWeeklyFrame, newDailyTrial, todayChallenge, updateDailyBest, weekEntries, type Challenge } from '../modes/challenge/dailyChallenge'
import { replayCopy } from '../i18n/replayCopy'
import { ChallengeCard } from './ChallengeCard'
import { SweepWater, sweepHookDepth, type SweepCatch } from './SweepWater'
import './sweepTrial.css'

export function SweepTrial({ locale, suspended, reduced, onExit, challenge }: {
  locale: Locale
  suspended: boolean
  reduced: boolean
  onExit: () => void
  challenge?: Challenge
}) {
  const fresh = () => challenge ? newDailyTrial(challenge.day) : newSweepTrial()
  const [trial, setTrial] = useState(fresh)
  const [catchResult, setCatchResult] = useState<SweepCatch>()
  const state = useRef(trial)
  const anchor = useRef<number | null>(null)
  const [best, setBest] = useState(() => challenge ? decodeDailyBest(readLocal(bestKey)) : {})
  const [days, setDays] = useState(() => challenge ? decodeDailyBest(readLocal(participationKey)) : {})
  const [saveFailed, setSaveFailed] = useState(false)
  const copy = sweepTrialCopy(locale)
  const replay = replayCopy(locale)
  const frame = useMemo(() => earnedWeeklyFrame(days), [days])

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
      publish(fresh())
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
  useEffect(() => {
    if (!challenge || trial.status !== 'done') return
    const next = updateDailyBest(decodeDailyBest(readLocal(bestKey)), challenge.day, trial.fish)
    setBest(next)
    const participation = updateDailyBest(decodeDailyBest(readLocal(participationKey)), todayChallenge().day, 0)
    setDays(participation)
    const bestSaved = writeLocal(bestKey, next)
    const daysSaved = writeLocal(participationKey, participation)
    setSaveFailed(!bestSaved || !daysSaved)
  }, [challenge, trial.status, trial.fish])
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
      <h2 id="sweep-title">{challenge ? replay.daily : copy.title}</h2>
      <button type="button" className="view-button" onClick={onExit}>{copy.exit}</button>
    </header>
    <p>{copy.instructions}</p>
    {challenge && <p>{replay.rod} · {replay.best}: {copy.fish(best[challenge.day] ?? 0)}
      {challenge.target !== undefined && <> · {replay.target}: {copy.fish(challenge.target)}</>}</p>}
    {challenge?.fallback && <p role="status">{replay.fallback}</p>}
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
    {done && challenge && <>
      <small>{replay.weekly} · {Math.min(3, weekEntries(days, todayChallenge().day))}/3{frame && ' · ' + replay.frame}</small>
      {saveFailed && <small role="status">{replay.saveError}</small>}
      {trial.biggestHaul === 3 && <ChallengeCard locale={locale} headline={replay.ownScore(copy.fish(trial.fish))}
        challenge={{ day: challenge.day, target: trial.fish }} frame={frame} />}
    </>}
  </section>
}
