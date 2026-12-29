// Flappy Bird over the city: its canvas, the score, and what is said when a round is over.
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import type { Copy } from '../../../i18n'
import { CloseIcon, CoinIcon, PlayIcon } from '../../../icons'
import { usePlayed } from '../../../plays'
import { makeFlightSound, type FlightSound } from '../audio/flightSound'
import { prizeFor } from '../gameplay/coins'
import { mountFlight, type FlightView, type Seen } from '../rendering/scene'
import './flight.css'

export type FlightOverlayProps = {
  text: Copy
  reduced: boolean
  muted: boolean
  best: number
  onBest: (score: number) => void
  /** Called at once with every coin, so that a lost round keeps them. */
  onEarnXu: (xu: number) => void
  onClose: () => void
  mount?: typeof mountFlight
  makeSound?: () => FlightSound
}
export default function FlightOverlay({ text, reduced, muted, best, onBest, onEarnXu, onClose, mount = mountFlight, makeSound = makeFlightSound }: FlightOverlayProps) {
  const copy = text.flight
  const canvas = useRef<HTMLCanvasElement>(null), view = useRef<FlightView | null>(null)
  const sound = useRef<FlightSound | null>(null)
  const [seen, setSeen] = useState<Seen>({ state: 'ready', score: 0, coins: 0, cause: null })
  const [prize, setPrize] = useState(0)
  const [built, setBuilt] = useState(false), [failed, setFailed] = useState(false), [paused, setPaused] = useState(false)
  const over = seen.state === 'over'
  const now = useRef({ seen, paused, best, onBest, onEarnXu, onClose, open: mount, calm: reduced, makeSound })
  Object.assign(now.current, { seen, paused, best, onBest, onEarnXu, onClose })
  usePlayed(over)

  function rest() {
    if (now.current.seen.state !== 'flying') return
    view.current?.pause()
    setPaused(true)
  }

  useEffect(() => {
    const made = sound.current = now.current.makeSound()
    return () => { sound.current = null; made.dispose() }
  }, [])
  useEffect(() => { sound.current?.setMuted(muted) }, [muted])

  useEffect(() => {
    let made: FlightView | null = null, gone = false
    try {
      made = now.current.open(canvas.current!, {
        calm: now.current.calm,
        onSeen(next) {
          const was = now.current.seen
          now.current.seen = next
          if (next.score > was.score) sound.current?.score(next.score)
          if (next.coins > was.coins) { sound.current?.coin(); now.current.onEarnXu(next.coins - was.coins) }
          if (next.state === 'ready') setPrize(0)
          if (next.state === 'over' && was.state !== 'over') sound.current?.end(next.cause ?? 'sea')
          setSeen(next)
          if (next.state !== 'over') return
          const won = prizeFor(next.score, now.current.best)
          setPrize(won)
          if (won) now.current.onEarnXu(won)
          if (next.score > now.current.best) now.current.onBest(next.score)
        },
      })
      view.current = made
      made.ready.then(() => { if (!gone) setBuilt(true) }, () => { if (!gone) setFailed(true) })
    } catch (error) {
      console.warn('Flappy Bird could not be opened.', error)
      setFailed(true)
    }
    const fit = () => made?.resize()
    const hidden = () => { if (document.hidden) rest() }
    window.addEventListener('resize', fit)
    window.addEventListener('blur', rest)
    document.addEventListener('visibilitychange', hidden)
    return () => {
      gone = true
      window.removeEventListener('resize', fit)
      window.removeEventListener('blur', rest)
      document.removeEventListener('visibilitychange', hidden)
      view.current = null
      made?.dispose()
    }
  }, [])

  function flap() {
    if (now.current.paused) { view.current?.resume(); setPaused(false) }
    if (now.current.seen.state === 'over') return
    sound.current?.unlock()
    sound.current?.flap()
    view.current?.flap()
  }

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return
      if (event.code === 'Escape') { if (!event.repeat) now.current.onClose() }
      else if ((event.code === 'Space' && !(event.target instanceof HTMLButtonElement)) || event.code === 'ArrowUp') { if (!event.repeat) flap() }
      else return
      event.preventDefault()
      event.stopPropagation()
    }
    window.addEventListener('keydown', down, true)
    return () => window.removeEventListener('keydown', down, true)
  }, [])

  const press = (event: PointerEvent<HTMLCanvasElement>) => { if (event.button === 0 && !over && built) flap() }

  return (
    <section className="flight" role="dialog" aria-modal="true" aria-label={copy.name} data-state={seen.state}>
      <canvas ref={canvas} aria-label={copy.how} onPointerDown={press} onContextMenu={(event) => event.preventDefault()} />
      {built && <p className="flight-score" role="status" aria-label={copy.score(seen.score)}>{seen.score}</p>}
      {built && !over && seen.coins > 0 && <p className="flight-xu" aria-label={copy.xu(seen.coins)}><CoinIcon />{seen.coins}</p>}
      {!over && <button type="button" className="flight-close" onClick={onClose} aria-label={copy.leave}><CloseIcon /></button>}
      {built && !over && (seen.state === 'ready' || paused) && <p className="flight-how">{paused ? copy.goOn : copy.start}</p>}
      {over && (
        <div className="flight-over">
          <h2>{copy.over}</h2>
          <p className="flight-got">{copy.scored} <b>{seen.score}</b></p>
          <p className="flight-cause">{copy.causes[seen.cause ?? 'sea']}</p>
          {seen.coins + prize > 0 && <p className="flight-won"><CoinIcon />{copy.xu(seen.coins + prize)}{prize > 0 && <small>{copy.record(prize)}</small>}</p>}
          <p className="flight-best">{copy.best(Math.max(best, seen.score))}</p>
          <div>
            <button type="button" className="flight-again" autoFocus onClick={() => view.current?.again()}><PlayIcon />{copy.again}</button>
            <button type="button" className="flight-exit" onClick={onClose}><CloseIcon />{copy.exit}</button>
          </div>
        </div>
      )}
      {failed && <p className="flight-failed" role="alert">{copy.failed}</p>}
    </section>
  )
}
