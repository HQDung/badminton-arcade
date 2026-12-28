// The circus over the city: its canvas, and the few buttons that lie on it.
import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import type { Appearance } from '../../../characterAppearance'
import type { Copy } from '../../../i18n'
import { BackIcon, CloseIcon, CoinIcon, PlayIcon, SpeakerIcon } from '../../../icons'
import { mountCircus, type CircusView, type Seen } from '../rendering/circus'
import type { Spot } from '../rendering/wings'
import { finishAct, isOpen, type ActId, type CircusSave } from '../save/circusSave'
import './circus.css'

export type CircusOverlayProps = {
  text: Copy
  look: Appearance
  reduced: boolean
  muted: boolean
  save: CircusSave
  onToggleAudio: () => void
  /** An act was passed: the new stars, and what it pays. */
  onPassed: (next: CircusSave, xu: number) => void
  onClose: () => void
  mount?: typeof mountCircus
}
/** On the last level of the cannon the barrel is held up too. */
const isHeld = ({ act, level }: Pick<Seen, 'act' | 'level'>) => holding.has(act ?? '') || (act === 'cannon' && level === 3)
/** Acts that are led up and down as well as across. */
const allWays: ReadonlySet<string> = new Set(['silks', 'seesaw', 'chest', 'hoops', 'elephant', 'penguins', 'doves', 'mirror', 'rabbits', 'giraffe', 'globe', 'pairs', 'beams'])
/** Acts where a finger stays down, and has to be let go when the page is left. */
const holding: ReadonlySet<string> = new Set(['trapeze', 'lady', 'lion', 'bubble'])
/** Acts where a touch the phone takes away is not the same as letting go. */
const cancels: ReadonlySet<string> = new Set([...holding, 'giraffe'])
/** Acts that a held arrow key leads. */
const led: ReadonlySet<string> = new Set(['plates', 'rope', 'silks', 'chest', 'elephant', 'penguins', 'doves', 'giraffe', 'globe'])
const nothing: Seen = { place: 'between', act: null, level: null, card: false, over: false, next: false, lesson: null, spot: null, count: 0, night: 0, open: 1, recall: null }

const Hand = ({ act, how, spot }: { act: Seen['act']; how: NonNullable<Seen['lesson']>; spot: Seen['spot'] }) => (
  <svg className="circus-hand" data-act={act ?? undefined} data-how={how} style={spot ? { left: `${spot.x * 100}%`, top: `${spot.y * 100}%` } : undefined} viewBox="0 0 92 112" aria-hidden="true">
    <circle className="circus-hand-ring" cx="35" cy="22" r="19" fill="none" stroke="#ffd45c" strokeWidth="5" />
    <path fill="#fffaf0" stroke="#5a2a44" strokeWidth="3" strokeLinejoin="round" d="M27 24a8 8 0 0 1 16 0v31c1-5 13-5 14 2 2-5 13-4 14 3 3-4 12-2 12 5v19c0 16-10 26-26 26H48c-9 0-14-4-19-11L12 76c-5-7 4-14 10-9l5 5z" />
  </svg>
)

const Chevron = ({ way }: { way: -1 | 1 }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d={way < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
)

export default function CircusOverlay({ text, look, reduced, muted, save: before, onToggleAudio, onPassed, onClose, mount = mountCircus }: CircusOverlayProps) {
  const copy = text.circus
  const canvas = useRef<HTMLCanvasElement>(null), view = useRef<CircusView | null>(null), finger = useRef<number | null>(null), swiped = useRef<number | null>(null)
  // The stars of this visit are kept here, so an act played twice in a row is never paid as a first time.
  const [save, setSave] = useState(before), kept = useRef(before)
  const [seen, setSeen] = useState(nothing), [spots, setSpots] = useState<Spot[]>([]), [won, setWon] = useState(0), [failed, setFailed] = useState(false)
  // Until the room is built the canvas has nothing to show.
  const [built, setBuilt] = useState(false)
  const now = useRef({ onPassed, onClose, seen })
  now.current = { onPassed, onClose, seen }
  // Made once: what it needs later is told to it below.
  const first = useRef({ look, reduced, muted, mount })

  useEffect(() => {
    const { look: who, reduced: calm, muted: quiet, mount: open } = first.current
    let made: CircusView | null = null
    try {
      made = open(canvas.current!, {
        look: who, calm, muted: quiet, save: kept.current,
        onSeen(next) {
          setSeen(next)
          if (next.place === 'wings') setSpots(made?.spots() ?? [])
        },
        onPassed(id: ActId, stars) {
          const { save: next, xu } = finishAct(kept.current, id, stars)
          kept.current = next
          setSave(next)
          made?.setSave(next)
          setWon(xu)
          now.current.onPassed(next, xu)
        },
      })
      view.current = made
      made.ready.then(() => setBuilt(true), () => setFailed(true))
    } catch (error) {
      console.warn('The circus could not be opened.', error)
      setFailed(true)
    }
    const fit = () => { made?.resize(); setSpots(made?.spots() ?? []) }
    const rest = () => { finger.current = null; made?.input({ kind: (isHeld(now.current.seen) || cancels.has(now.current.seen.act ?? '')) ? 'cancel' : 'up', x: 0 }); made?.pause() }
    const back = () => { if (!document.hidden && document.hasFocus()) made?.resume() }
    const hidden = () => document.hidden ? rest() : back()
    window.addEventListener('resize', fit)
    window.addEventListener('blur', rest)
    window.addEventListener('focus', back)
    document.addEventListener('visibilitychange', hidden)
    return () => {
      window.removeEventListener('resize', fit)
      window.removeEventListener('blur', rest)
      window.removeEventListener('focus', back)
      document.removeEventListener('visibilitychange', hidden)
      view.current = null
      made?.dispose()
    }
  }, [])
  useEffect(() => { view.current?.setMuted(muted) }, [muted])

  const leave = useCallback(() => {
    if (now.current.seen.place === 'ring') view.current?.home()
    else if (now.current.seen.place === 'wings' || !view.current) now.current.onClose()
  }, [])

  // One hand on the keys: arrows for the ways, the space bar for a tap or a hold.
  useEffect(() => {
    const held = new Set<string>()
    const upDown: Record<string, number> = { ArrowUp: 1, KeyW: 1, ArrowDown: -1, KeyS: -1 }
    const steer = () => {
      const high = Math.sign([...held].reduce((sum, code) => sum + (upDown[code] ?? 0), 0))
      const way = (held.has('ArrowRight') || held.has('KeyD') ? 1 : 0) - (held.has('ArrowLeft') || held.has('KeyA') ? 1 : 0)
      const act = view.current?.show?.act as { x?: number } | undefined
      // The pole tips halfway while a key is held, and levels when it is let go.
      if (now.current.seen.act === 'rope') view.current?.input({ kind: 'move', x: way * 0.4 })
      if (allWays.has(now.current.seen.act ?? '') && led.has(now.current.seen.act ?? '')) view.current?.input({ kind: 'key', x: way, y: high })
      if (now.current.seen.act === 'plates') view.current?.input({ kind: 'move', x: way || (act?.x ?? 0) / 2.5 })
    }
    const down = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return
      if (event.code === 'Escape') {
        event.preventDefault(); event.stopPropagation()
        if (!event.repeat) leave()
        return
      }
      const side = event.code === 'ArrowLeft' || event.code === 'KeyA' ? -1 : event.code === 'ArrowRight' || event.code === 'KeyD' ? 1 : 0
      if (now.current.seen.place === 'wings' && side) {
        event.preventDefault(); event.stopPropagation()
        if (!event.repeat) view.current?.turn(side)
        return
      }
      if (now.current.seen.place !== 'ring') return
      const { act } = now.current.seen, high = allWays.has(act ?? '') ? upDown[event.code] ?? 0 : 0
      if (!side && !high && (event.code !== 'Space' || event.target instanceof HTMLButtonElement)) return
      event.preventDefault(); event.stopPropagation()
      if (event.repeat) return
      held.add(event.code)
      if (led.has(act ?? '')) steer()
      else if (act === 'seesaw' || act === 'hoops') { if (side || high) view.current?.input({ kind: 'key', x: side, y: high }) }
      else if (act === 'rabbits' || act === 'pairs' || act === 'beams') view.current?.input({ kind: 'key', x: side, y: high })
      else if (act === 'mirror') view.current?.input({ kind: 'key', x: 0, y: high })
      else if (act === 'ostrich') view.current?.input({ kind: 'key', x: side })
      else if (act === 'hats' || act === 'spinning') view.current?.input({ kind: 'key', x: side })
      else view.current?.input({ kind: 'down', x: side })
    }
    const up = (event: KeyboardEvent) => {
      if (!held.delete(event.code)) return
      steer()
      if (isHeld(now.current.seen) && !held.size) view.current?.input({ kind: 'up', x: 0 })
    }
    window.addEventListener('keydown', down, true)
    // A key let go elsewhere is never heard of.
    const forget = () => { if (held.size && (allWays.has(now.current.seen.act ?? '') && led.has(now.current.seen.act ?? ''))) view.current?.input({ kind: 'key', x: 0, y: 0 }); held.clear() }
    window.addEventListener('keyup', up, true)
    window.addEventListener('blur', forget)
    return () => {
      window.removeEventListener('keydown', down, true)
      window.removeEventListener('keyup', up, true)
      window.removeEventListener('blur', forget)
    }
  }, [leave])

  const across = (event: PointerEvent) => { const box = event.currentTarget.getBoundingClientRect(); return (event.clientX - box.left) / Math.max(1, box.width) * 2 - 1 }
  /** Where the finger is, and how high for the acts that are led in all four ways. */
  const at = (event: PointerEvent) => {
    if (!allWays.has(seen.act ?? '')) return { x: across(event) }
    const box = event.currentTarget.getBoundingClientRect()
    return { x: across(event), y: 1 - (event.clientY - box.top) / Math.max(1, box.height) * 2 }
  }
  const press = (event: PointerEvent<HTMLCanvasElement>) => {
    // Juggling takes both thumbs; the other acts follow one finger.
    if (event.button !== 0 || (finger.current !== null && seen.act !== 'juggling')) return
    // Some pages never hear that they are looked at again; a touch says so.
    view.current?.resume()
    finger.current = event.pointerId
    swiped.current = seen.place === 'wings' ? across(event) : null
    event.currentTarget.setPointerCapture?.(event.pointerId)
    view.current?.input({ kind: 'down', ...at(event) })
  }
  const drag = (event: PointerEvent<HTMLCanvasElement>) => { if (event.pointerId === finger.current || event.pointerType === 'mouse') view.current?.input({ kind: 'move', ...at(event) }) }
  const lift = (event: PointerEvent) => {
    if (event.pointerId !== finger.current) return
    finger.current = null
    // A swipe pulls the row of racks along.
    const way = swiped.current === null ? 0 : across(event) - swiped.current
    swiped.current = null
    if (event.type === 'pointerup' && Math.abs(way) > 0.25) view.current?.turn(way < 0 ? 1 : -1)
    view.current?.input({ kind: event.type === 'pointercancel' && (isHeld(seen) || cancels.has(seen.act ?? '')) ? 'cancel' : 'up', ...at(event) })
  }

  const ring = seen.place === 'ring'
  return (
    <section className="circus" role="dialog" aria-modal="true" aria-label={copy.name} data-place={seen.place}>
      <canvas ref={canvas} aria-label={ring && seen.act ? seen.act !== 'gala' && (seen.level ?? 1) > 1 ? `${copy.acts[seen.act]}. ${copy.ways[seen.act][(seen.level ?? 2) - 2]}` : copy.how[seen.act] : copy.name}
        onPointerDown={press} onPointerMove={drag} onPointerUp={lift} onPointerCancel={lift} onContextMenu={(event) => event.preventDefault()} />
      {!failed && <div className="circus-curtain" data-open={built || undefined} aria-hidden="true"><i /><i /><i /></div>}
      {!failed && seen.place === 'wings' && spots.map(({ id, x, y, width, height }) => (
        <button key={id} type="button" className="circus-costume" disabled={!isOpen(save, id)} style={{ left: x, top: y, width, height }}
          aria-label={!isOpen(save, id) ? copy.closed : save.levels[id] ? `${copy.acts[id]}, ${copy.stars(save.levels[id])}` : copy.acts[id]} onClick={() => view.current?.choose(id)} />
      ))}
      {!failed && seen.place === 'wings' && seen.night > 0 && <button type="button" className="circus-round circus-before" onClick={() => view.current?.turn(-1)} aria-label={copy.before}><Chevron way={-1} /></button>}
      {!failed && seen.place === 'wings' && seen.night < seen.open - 1 && <button type="button" className="circus-round circus-after" onClick={() => view.current?.turn(1)} aria-label={copy.after}><Chevron way={1} /></button>}
      <button type="button" className="circus-round circus-back" onClick={failed ? onClose : leave} aria-label={ring ? copy.toWings : copy.leave}>{ring ? <BackIcon /> : <CloseIcon />}</button>
      {!failed && <button type="button" className="circus-round circus-sound" onClick={onToggleAudio} aria-pressed={muted} aria-label={muted ? copy.soundOn : copy.soundOff}><SpeakerIcon off={muted} /></button>}
      {ring && seen.card && seen.level !== null && (
        <div className="circus-card" role="status" aria-label={copy.level(seen.level)}>
          {[1, 2, 3].map((n) => (
            <span key={n} data-state={n < seen.level! ? 'done' : n === seen.level ? 'now' : undefined} aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M12 2.6l2.8 5.9 6.3.8-4.6 4.4 1.2 6.3L12 16.9 6.3 20l1.2-6.3-4.6-4.4 6.3-.8z" /></svg>
              <b>{n}</b>
            </span>
          ))}
        </div>
      )}
      {ring && !seen.card && seen.level !== null && (
        <div className="circus-level" role="img" aria-label={copy.level(seen.level)}>
          {[1, 2, 3].map((n) => <svg key={n} viewBox="0 0 24 24" data-on={n <= seen.level! || undefined} aria-hidden="true"><path d="M12 2.6l2.8 5.9 6.3.8-4.6 4.4 1.2 6.3L12 16.9 6.3 20l1.2-6.3-4.6-4.4 6.3-.8z" /></svg>)}
        </div>
      )}
      {ring && seen.recall && (
        // Look, or do it: an eye while the act shows, a hand on one's own turn, and the pattern counted out.
        <div key={String(seen.recall.doing)} className="circus-recall" data-doing={seen.recall.doing || undefined} role="status" aria-label={seen.recall.doing ? copy.yourTurn : copy.watch}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            {seen.recall.doing
              ? <path d="M9 11V4.5a1.5 1.5 0 0 1 3 0V10h.5V8.8a1.4 1.4 0 0 1 2.8 0V10h.4V9.6a1.3 1.3 0 0 1 2.6 0v5.2c0 4-2.4 6.700-6 6.700-2.600 0-4-1-5.400-3.200L4.500 14.800c-.8-1.300.800-2.600 1.900-1.500L9 15.900z" />
              : <path fillRule="evenodd" d="M12 5c5.200 0 8.900 4 10.200 7-1.300 3-5 7-10.200 7S3.100 15 1.800 12C3.100 9 6.800 5 12 5zm0 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm0 2.200a1.800 1.800 0 1 1 0 3.600 1.800 1.800 0 0 1 0-3.600z" />}
          </svg>
          {seen.recall.total > 0 && <span aria-hidden="true">{Array.from({ length: seen.recall.total }, (_, i) => <b key={i} data-on={(seen.recall!.back ? i >= seen.recall!.total - seen.recall!.done : i < seen.recall!.done) || undefined}>{i + 1}</b>)}</span>}
        </div>
      )}
      {ring && seen.lesson && <Hand act={seen.act} how={seen.lesson} spot={seen.spot} />}
      {ring && seen.count > 0 && <div className="circus-count" aria-hidden="true">{[3, 2, 1].map((n) => <i key={n} data-on={n >= seen.count || undefined} />)}</div>}
      {ring && seen.over && (
        <div className="circus-end">
          <p className="circus-xu" role="status" aria-label={copy.earned(won)}><CoinIcon />{won}</p>
          <button type="button" className="circus-go" onClick={() => view.current?.home()} aria-label={copy.goOn}><PlayIcon /></button>
          <button type="button" className="circus-again" onClick={() => view.current?.again()}>{copy.again}</button>
        </div>
      )}
      {seen.next && <button type="button" className="circus-next" onClick={() => view.current?.next()} aria-label={copy.next}><PlayIcon /></button>}
      {failed && <p className="circus-failed" role="alert">{copy.failed}</p>}
    </section>
  )
}
