// Everything seen beyond the door: the map of laneLevels, the team, the fight and its end.
// The fight itself lives in a ref and runs outside React; only what the screen
// shows of it is copied into state, and only when it changes.
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { friendCopyEn } from '../../../friendCopy.en'
import { friendCopyVi } from '../../../friendCopy.vi'
import { heartsOf, parkPlantIds, plantFriend, type FriendsSave, type Hearts, type ParkPlantId } from '../../../friends'
import type { Copy, Locale } from '../../../i18n'
import { BackIcon, CloseIcon, CoinIcon, PauseIcon } from '../../../icons'
import spots from '../../../assets/door/mapSpots.json'
import { aimFrom, createBattle, lampCount, plantAt, plantCost, shoot, stars as starsOf, takeDrop, type Battle, type TeamPlant } from '../gameplay/battle'
import { stepBattle } from '../gameplay/battle.hot'
import { laneLevels, teamFor, teamSize } from '../gameplay/levels'
import { mountBattle, type BattleView } from '../rendering/battleScene'
import { finishLevel, unlocked, type DoorSave } from '../save/doorSave'
import { doorPictures, fruitPictures, plantPictures } from './doorPictures'
import './doorOverlay.css'

export type DoorOverlayProps = {
  text: Copy
  locale: Locale
  reduced: boolean
  friends: FriendsSave
  door: DoorSave
  /** A level was held: the new stars, what it pays, and which level. */
  onDoor: (next: DoorSave, xu: number, level: number) => void
  /** A level was lost. The city takes over from here. */
  onLost: (level: number) => void
  /** Goes straight back into this level. */
  again?: number
  onBook: () => void
  onPark: () => void
  onClose: () => void
  onSound: (kind: 'pass' | 'fail') => void
  mount?: typeof mountBattle
}
type Screen = 'map' | 'team' | 'fight' | 'end'
type Hud = { light: number; lamps: number; come: number; sling: readonly (ParkPlantId | null)[]; shot: boolean; planted: boolean }
type End = { stars: 0 | 1 | 2 | 3; xu: number; first: boolean }

const heartShape = 'M16 28C5 20 3 14 3 10a6.5 6.5 0 0 1 13-2 6.5 6.5 0 0 1 13 2c0 4-2 10-13 18z'
const Picture = ({ src }: { src: string }) => <img src={src} alt="" draggable={false} decoding="async" />
const Pips = ({ hearts }: { hearts: Hearts }) => (
  <span className="door-pips" aria-hidden="true">
    {[1, 2, 3].map((n) => <svg key={n} viewBox="0 0 32 32" data-on={n <= hearts || undefined}><path d={heartShape} /></svg>)}
  </span>
)
const Star = ({ on }: { on: boolean }) => (
  <svg viewBox="0 0 24 24" data-on={on || undefined}><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.900 3.100 1.200-6.500L2.500 9.400l6.600-.9z" strokeLinejoin="round" /></svg>
)
const Light = () => (
  <svg className="door-light" viewBox="0 0 22 28" aria-hidden="true"><path d="M11 1c5 8 9 12 9 17a9 9 0 0 1-18 0C2 13 6 9 11 1z" fill="#ffd45c" /><path d="M7 18a4 4 0 0 0 4 5" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" fill="none" /></svg>
)
const BookIcon = () => (
  <svg className="ui-icon" viewBox="0 0 26 26" aria-hidden="true"><path d="M13 6C10 4 6 3.500 2.500 4v16c3.500-.5 7.500 0 10.500 2 3-2 7-2.500 10.500-2V4C20 3.500 16 4 13 6z" fill="#fff" stroke="#fff" strokeWidth="1.500" strokeLinejoin="round" /><path d="M13 6v15" stroke="#ff6b4a" strokeWidth="2.400" strokeLinecap="round" /></svg>
)

const seen = (b: Battle): Hud => ({
  light: b.light, lamps: b.lamps, come: Math.round((1 - b.toCome / b.total) * 100), sling: b.sling.slice(0, 4),
  shot: b.shots.some((s) => s.on), planted: b.beds.some((bed) => bed.on),
})
const same = (a: Hud, b: Battle) => a.light === b.light && a.lamps === b.lamps && a.come === Math.round((1 - b.toCome / b.total) * 100) && a.sling.every((id, i) => id === b.sling[i])

export default function DoorOverlay({ text, locale, reduced, friends, door, onDoor, onLost, again, onBook, onPark, onClose, onSound, mount = mountBattle }: DoorOverlayProps) {
  const copy = text.door, names = locale === 'vi' ? friendCopyVi : friendCopyEn
  const owned = parkPlantIds.filter((id) => heartsOf(friends, plantFriend(id)))
  const newcomer = !door.stars.length && !owned.length
  const [screen, setScreen] = useState<Screen>(newcomer || (again && !owned.length) ? 'fight' : again ? 'team' : 'map')
  const [level, setLevel] = useState(again ?? 1)
  const [picked, setPicked] = useState<ParkPlantId[]>(() => owned.slice(0, teamSize))
  const [told, setTold] = useState<ParkPlantId | null>(null)
  const [seed, setSeed] = useState<ParkPlantId | null>(null)
  const [paused, setPaused] = useState(false)
  const [failed, setFailed] = useState(false)
  const [ready, setReady] = useState(false)
  const [hud, setHud] = useState<Hud | null>(null)
  const [end, setEnd] = useState<End | null>(null)
  // Shown once, until the first fruit has flown.
  const [taught, setTaught] = useState(!newcomer)
  // Every fight is a new one, even on the same level.
  const [round, setRound] = useState(screen === 'fight' ? 1 : 0)
  const canvas = useRef<HTMLCanvasElement>(null)
  const view = useRef<BattleView | null>(null)
  const battle = useRef<Battle | null>(null)
  const pull = useRef<{ id: number; x: number; y: number; room: number } | null>(null)
  const placing = useRef<number | null>(null)
  const now = useRef({ door, onDoor, onLost, onSound })
  now.current = { door, onDoor, onLost, onSound }

  const team = teamFor(friends, picked)
  const needsScene = screen !== 'map'

  // The scene is made the first time it is needed and kept until the door closes.
  useEffect(() => {
    if (!needsScene || view.current || failed || !canvas.current) return
    try {
      const made = mount(canvas.current)
      view.current = made
      made.ready.then(() => { if (view.current === made) setReady(true) }, () => { if (view.current === made) setFailed(true) })
    } catch {
      setFailed(true)
    }
  }, [needsScene, failed, mount])
  useEffect(() => () => {
    view.current?.dispose()
    view.current = null
  }, [])
  useEffect(() => { view.current?.setReduced(reduced) }, [reduced, ready])
  useEffect(() => { view.current?.offer(seed) }, [seed, ready])
  useEffect(() => {
    const fit = () => view.current?.resize()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])

  // A new fight for every round.
  useEffect(() => {
    if (!round) return
    const b = createBattle(laneLevels[level - 1], team, (Date.now() ^ round) >>> 0)
    battle.current = b
    setHud(seen(b))
    view.current?.show(b)
    // Only a new round starts one: the team is what it was when the button was pressed.
  }, [round, ready])

  useEffect(() => {
    if (screen !== 'fight' || !ready || paused) return
    let frame = 0, before = 0
    const step = (at: number) => {
      const b = battle.current
      if (b && !document.hidden) {
        if (before) stepBattle(b, Math.min(0.1, (at - before) / 1000))
        before = at
        setHud((old) => old && same(old, b) ? old : seen(b))
        if (b.phase !== 'play') {
          finish(b)
          return
        }
      } else before = 0
      frame = requestAnimationFrame(step)
    }
    const finish = (b: Battle) => {
      const { door: held, onDoor: tell, onLost: lose, onSound: play } = now.current, got = starsOf(b), first = !held.stars.length
      const { save, xu } = finishLevel(held, b.level.id, got)
      letGo()
      setSeed(null)
      play(got ? 'pass' : 'fail')
      if (!got) {
        lose(b.level.id)
        return
      }
      setEnd({ stars: got, xu, first })
      setScreen('end')
      tell(save, xu, b.level.id)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [screen, ready, paused, round])

  // Whoever looks away comes back to a resting fight.
  useEffect(() => {
    if (screen !== 'fight') return
    const rest = () => { if (document.hidden) stop() }
    const key = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      if (paused) setPaused(false)
      else stop()
    }
    document.addEventListener('visibilitychange', rest)
    window.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('visibilitychange', rest)
      window.removeEventListener('keydown', key)
    }
  }, [screen, paused])
  useEffect(() => {
    if (screen === 'fight') return
    const key = (event: KeyboardEvent) => {
      // The friends' book, lying over this, closes itself.
      if (event.key !== 'Escape' || document.querySelector('dialog[open]')) return
      event.preventDefault()
      if (screen === 'map') onClose()
      else setScreen('map')
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [screen, onClose])

  function letGo() {
    pull.current = null
    placing.current = null
    view.current?.aim(null)
    view.current?.place(null)
  }
  function stop() {
    letGo()
    setPaused(true)
  }
  function start() {
    setSeed(null)
    setPaused(false)
    setEnd(null)
    setScreen('fight')
    setRound((n) => n + 1)
  }
  function toMap() {
    letGo()
    battle.current = null
    view.current?.show(null)
    setSeed(null)
    setPaused(false)
    setScreen('map')
  }

  function hold(event: PointerEvent<HTMLCanvasElement>) {
    try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* The finger is already gone. */ }
  }
  const spotUnder = (event: PointerEvent<HTMLCanvasElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    return view.current?.spotAt((event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height) ?? null
  }
  function down(event: PointerEvent<HTMLCanvasElement>) {
    const b = battle.current, scene = view.current
    if (!b || !scene || screen !== 'fight' || paused || pull.current || placing.current !== null) return
    const box = event.currentTarget.getBoundingClientRect(), x = (event.clientX - box.left) / box.width, y = (event.clientY - box.top) / box.height
    const drop = scene.dropAt(x, y)
    if (drop >= 0) {
      takeDrop(b, drop)
      return
    }
    if (seed) {
      const spot = scene.spotAt(x, y)
      if (spot) {
        // The plant follows the finger and stays where it is let go.
        hold(event)
        placing.current = event.pointerId
        scene.place(spot)
        return
      }
    }
    // The pull starts anywhere round the sling or below it.
    if (y < scene.slingPoint().y - 90 / box.height) return
    hold(event)
    // On a short screen the whole pull still fits between the finger and the edge.
    pull.current = { id: event.pointerId, x: event.clientX, y: event.clientY, room: Math.max(60, Math.min(160, box.top + box.height - event.clientY - 16)) }
  }
  const aimed = (event: PointerEvent) => {
    const from = pull.current
    return from && from.id === event.pointerId ? aimFrom(event.clientX - from.x, (event.clientY - from.y) * 160 / from.room) : null
  }
  function drag(event: PointerEvent<HTMLCanvasElement>) {
    if (placing.current === event.pointerId) return view.current?.place(spotUnder(event))
    if (pull.current?.id === event.pointerId) view.current?.aim(aimed(event))
  }
  function release(event: PointerEvent<HTMLCanvasElement>) {
    if (placing.current === event.pointerId) {
      const spot = spotUnder(event)
      letGo()
      if (spot && seed && battle.current && plantAt(battle.current, seed, spot.x, spot.z)) setSeed(null)
      return
    }
    if (pull.current?.id !== event.pointerId) return
    const aim = aimed(event)
    letGo()
    if (battle.current && shoot(battle.current, aim)) setTaught(true)
  }

  const book = friends.open && <button type="button" className="door-disc door-book" data-book aria-label={copy.book} onClick={onBook}><BookIcon /></button>
  const next = laneLevels.find(({ id }) => unlocked(door, id) && !door.stars[id - 1])?.id ?? 0
  const sheet = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const box = sheet.current
    if (screen !== 'map' || !box) return
    const spot = spots[(next || laneLevels.length) - 1]
    box.scrollTop = box.scrollHeight * spot[1] - box.clientHeight * 0.55
  }, [screen, next])

  const pip = (plant: TeamPlant) => {
    const hearts = heartsOf(friends, plantFriend(plant.id))
    return hearts ? <Pips hearts={hearts} /> : null
  }
  return (
    <div className="door-overlay" role="dialog" aria-modal="true" aria-label={copy.title}>
      <canvas ref={canvas} aria-label={copy.field} hidden={!needsScene} onPointerDown={down} onPointerMove={drag} onPointerUp={release} onPointerCancel={letGo} onContextMenu={(event) => event.preventDefault()} />

      {failed && needsScene && (
        <div className="door-plum door-failed" role="alert">
          <p>{text.chunk.failed}</p>
          <button type="button" className="door-go" onClick={onClose}>{text.chunk.dismiss}</button>
        </div>
      )}

      {screen === 'map' && (
        <div className="door-map" data-screen="map">
          <div className="door-sheet" ref={sheet}>
            <div className="door-land">
              <img className="door-land-picture" src={doorPictures.map} alt="" draggable={false} />
              <div className="door-mist" />
              {spots.map(([x, y], i) => {
                const n = i + 1, free = n <= laneLevels.length && unlocked(door, n), got = door.stars[i] ?? 0
                return (
                  <button key={n} type="button" className="door-level" data-level={n} data-state={n === next ? 'next' : got ? 'held' : 'shut'} disabled={!free}
                    aria-label={free ? got ? `${copy.level(n)}, ${copy.stars(got)}` : copy.level(n) : `${copy.level(n)}, ${copy.locked}`}
                    style={{ left: `${x * 100}%`, top: `${y * 100}%` }}
                    onClick={() => { setLevel(n); setTold(null); setScreen('team') }}>
                    {free && <Picture src={n === next ? doorPictures.next : doorPictures.held} />}
                    {n <= laneLevels.length && <b>{n}</b>}
                    {got > 0 && <span className="door-stars">{[1, 2, 3].map((s) => <Star key={s} on={s <= got} />)}</span>}
                    {n === next && <span className="door-hero"><Picture src={doorPictures.hero} /></span>}
                  </button>
                )
              })}
            </div>
          </div>
          <button type="button" className="door-disc door-back" aria-label={copy.close} onClick={onClose}><CloseIcon /></button>
          {book}
        </div>
      )}

      {screen === 'team' && !failed && (
        <div className="door-plum" data-screen="team">
          <button type="button" className="door-disc door-back" aria-label={copy.map} onClick={() => setScreen('map')}><BackIcon /></button>
          {book}
          <div className="door-team-top">
            <h2>{level}</h2>
            <span className="door-foes">
              <Picture src={doorPictures.zombie} /><Picture src={doorPictures.zombie} />
              {laneLevels[level - 1].waves.some(({ tough }) => tough > 0) && <Picture src={doorPictures.tough} />}
            </span>
          </div>
          <div className="door-slots">
            {Array.from({ length: teamSize }, (_, i) => (
              <div key={i} className="door-slot">{team[i] ? <><Picture src={plantPictures[team[i].id]} />{pip(team[i])}</> : null}</div>
            ))}
          </div>
          <p className="door-skill" aria-live="polite">
            {told && <><b>{names[plantFriend(told)].skill}</b> {names[plantFriend(told)].effect}</>}
          </p>
          <div className="door-picks">
            {owned.map((id) => (
              <button key={id} type="button" data-pick={id} aria-pressed={picked.includes(id)} aria-label={names[plantFriend(id)].name}
                onClick={() => {
                  setTold(id)
                  setPicked((was) => was.includes(id) ? was.filter((p) => p !== id) : was.length < teamSize ? [...was, id] : was)
                }}>
                <Picture src={plantPictures[id]} />
                <Pips hearts={heartsOf(friends, plantFriend(id))} />
              </button>
            ))}
          </div>
          <button type="button" className="door-go" data-go onClick={start}>{copy.hold}</button>
        </div>
      )}

      {screen === 'fight' && hud && !failed && (
        <div className="door-hud" data-screen="fight">
          <button type="button" className="door-disc door-back" data-pause aria-label={copy.pause} onClick={stop}><PauseIcon /></button>
          <div className="door-wave" role="progressbar" aria-label={copy.coming} aria-valuemin={0} aria-valuemax={100} aria-valuenow={hud.come}>
            <i style={{ width: `${hud.come}%` }} />
            <span style={{ left: `${hud.come}%` }}><Picture src={doorPictures.zombie} /></span>
          </div>
          <div className="door-lamps" role="img" aria-label={copy.lamps(hud.lamps)}>
            {Array.from({ length: lampCount }, (_, i) => (
              <svg key={i} viewBox="0 0 28 28" data-on={i < hud.lamps || undefined}><path d="M5 25V13a9 9 0 0 1 18 0v12z" strokeLinejoin="round" /></svg>
            ))}
          </div>
          <div className="door-sum" role="img" aria-label={copy.light(hud.light)}><Light /><b>{hud.light}</b></div>
          <div className="door-queue" aria-hidden="true">
            {hud.sling.slice(1).map((id, i) => id && <img key={`${i}${id}`} src={fruitPictures[id]} alt="" style={{ opacity: 1 - i * 0.25 }} />)}
          </div>
          {!taught && ready && view.current && (
            <i className="door-hint" aria-hidden="true" style={{ left: `${view.current.slingPoint().x * 100}%`, top: `${view.current.slingPoint().y * 100}%` }} />
          )}
          <div className="door-seeds">
            {battle.current?.team.map(({ id }) => (
              <button key={id} type="button" data-seed={id} data-call={(taught && !hud.planted && hud.light >= plantCost[id]) || undefined} aria-pressed={seed === id} disabled={hud.light < plantCost[id]}
                aria-label={copy.seed(names[plantFriend(id)].name, plantCost[id])} onClick={() => setSeed((was) => was === id ? null : id)}>
                <Picture src={plantPictures[id]} />
                <span><Light />{plantCost[id]}</span>
              </button>
            ))}
          </div>
          {paused && (
            <div className="door-plum door-rest" role="group" aria-label={copy.pause}>
              <button type="button" className="door-go" data-resume autoFocus onClick={() => setPaused(false)}>{copy.resume}</button>
              <button type="button" className="door-word" onClick={toMap}>{copy.map}</button>
            </div>
          )}
        </div>
      )}

      {screen === 'end' && end && (
        <div className="door-plum door-end" data-screen="end">
          <div className="door-end-stars" role="img" aria-label={copy.stars(end.stars)}>{[1, 2, 3].map((n) => <Star key={n} on={n <= end.stars} />)}</div>
          <Picture src={doorPictures.door} />
          <div className="door-xu">{end.xu > 0 && <span role="img" aria-label={text.city.xuBalance(end.xu)}><CoinIcon /><b aria-hidden="true">{end.xu}</b></span>}</div>
          <button type="button" className="door-go" data-go autoFocus onClick={end.first ? onPark : toMap}>{end.first ? copy.park : copy.next}</button>
          {end.first && <button type="button" className="door-word" onClick={toMap}>{copy.map}</button>}
        </div>
      )}
    </div>
  )
}
