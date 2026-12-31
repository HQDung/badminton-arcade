// The map of levels: one long picture, from the house at the bottom to the dry safari at the
// top. A golden way joins the levels that are held, friends stand beside it, and clouds lie
// over every map that is not open yet. Holding a level draws the way on to the next.
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { friendPictures } from '../../../friendPictures'
import { mapFriends } from '../../../friends'
import type { Copy } from '../../../i18n'
import { Sheet } from '../../../Sheet'
import { levels } from '../gameplay/levels'
import { currentLevel, unlocked, type DoorSave } from '../save/doorSave'
import { along, bands, bend, high, levelMaps, mapOf, openMaps, spots, wide } from './levelPath'
import './levelMap.css'

const at = (url: URL) => url.href
const pictures = {
  scene: at(new URL('../../../assets/door/levels/scene.webp', import.meta.url)),
  done: at(new URL('../../../assets/door/levels/done.webp', import.meta.url)),
  now: at(new URL('../../../assets/door/levels/now.webp', import.meta.url)),
  shut: at(new URL('../../../assets/door/levels/shut.webp', import.meta.url)),
  me: at(new URL('../../../assets/door/levels/me.webp', import.meta.url)),
}
const clouds = [
  at(new URL('../../../assets/door/levels/cloud0.webp', import.meta.url)),
  at(new URL('../../../assets/door/levels/cloud1.webp', import.meta.url)),
  at(new URL('../../../assets/door/levels/cloud2.webp', import.meta.url)),
  at(new URL('../../../assets/door/levels/cloud3.webp', import.meta.url)),
]
const star = Array.from({ length: 10 }, (_, i) => { const far = i % 2 ? 5.4 : 11, turn = i * Math.PI / 5; return `${i ? 'L' : 'M'}${(Math.sin(turn) * far).toFixed(1)} ${(-Math.cos(turn) * far).toFixed(1)}` }).join('') + 'Z'
const place = (x: number, y: number) => ({ '--x': x, '--y': y }) as CSSProperties
const inner = (level: number) => spots[level][0] > wide / 2 ? -1 : 1
/** Where the player stands beside a level. */
const beside = (level: number) => [spots[level][0] - inner(level) * 50, spots[level][1] + 16] as const
// In the house the friends stand clear of the furniture.
const homely: Record<number, readonly [number, number]> = { 1: [-84, 16], 2: [-88, 8], 3: [88, 14] }

const Stars = ({ count }: { count: number }) => (
  <svg className="level-stars" viewBox="-39 -15 78 30" aria-hidden="true">
    {[1, 2, 3].map((n) => <path key={n} d={star} transform={`translate(${n * 24 - 48} ${n === 2 ? 3 : 0})`} data-on={n <= count || undefined} />)}
  </svg>
)
/** A title for screen readers; the picture says it to everybody else. */
const ReadOut = ({ name }: { name: string | null }) => <span className="visually-hidden">{name}</span>
const StarSum = ({ name, sum }: { name: string; sum: number }) => <><ReadOut name={name} /><svg viewBox="-12 -12 24 24" aria-hidden="true"><path d={star} /></svg>{sum}</>
const Play = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.500v15l13-7.500z" /></svg>

function Way({ level, coming }: { level: number; coming: boolean }) {
  const [a, b, c, d] = bend(level).map((point) => point.join(' '))
  return <g data-coming={coming || undefined}>{['glow', 'gold', 'light'].map((part) => <path key={part} data-part={part} d={`M${a}C${b} ${c} ${d}`} pathLength="1" />)}</g>
}

function Clouds({ map, nearest, leaving }: { map: number; nearest: boolean; leaving: boolean }) {
  const [top, foot] = bands[map], tall = foot - top, rows = Math.ceil((tall + (nearest ? -105 : 10) + 50) / 72)
  return (
    <div className="level-fog" data-map={map} data-leaving={leaving || undefined} style={{ '--y': top, '--tall': tall } as CSSProperties} aria-hidden="true">
      <i />
      {Array.from({ length: rows * 3 }, (_, i) => {
        const row = Math.floor(i / 3), column = i % 3, x = column * 145 - 110 + (row % 2) * 70, size = 270 + ((row * 7 + column * 5) % 4) * 18
        return <img key={i} src={clouds[(row + column * 2) % 4]} alt="" draggable={false} style={{ ...place(x, row * 72 - 50), '--size': size, '--go': x + size / 2 < wide / 2 ? -330 : 330, opacity: leaving ? undefined : 0.9 - ((row + column) % 3) * 0.1, animationDelay: `${-(row * 1.3 + column * 2)}s` } as CSSProperties} />
      })}
      <svg className="level-lock" viewBox="0 0 58 66" style={{ '--y': nearest ? tall - 205 : tall / 2 - 40 } as CSSProperties}><path d="M15 30V20a14 14 0 0 1 28 0v10" data-bow /><rect x="5" y="28" width="48" height="36" rx="12" /><circle cx="29" cy="43" r="5" data-key /><path d="M29 44v9" data-key /></svg>
    </div>
  )
}

/** What is opened over the map: a level, or a whole map with its friends. */
type Card = { map: number; level?: number }

export function LevelMap({ text, door, now, walk, built = levels.length, onLevel, onClose, onTogether }: {
  text: Copy
  door: DoorSave
  /** The level that waits in the house. */
  now: number
  /** A level just held for the first time: the way on from it is drawn. */
  walk: number | null
  built?: number
  onLevel: (level: number) => void
  onClose: () => void
  /** Opens a room to guard a level with others. */
  onTogether?: (level?: number) => void
}) {
  const field = useRef<HTMLDivElement>(null), me = useRef<HTMLDivElement>(null)
  const [walking, setWalking] = useState(walk !== null && walk < built), [card, setCard] = useState<Card | null>(null)
  const next = currentLevel(door), open = openMaps(door.stars, built)
  const opening = walking && walk !== null && mapOf(walk + 1) > mapOf(walk) ? mapOf(walk + 1) : null
  const stand = beside(walking && walk !== null ? walk : now)

  // The dialog has no size until it is shown, just after this.
  useEffect(() => {
    const see = requestAnimationFrame(() => {
      const map = field.current, view = map?.parentElement
      if (map && view) view.scrollTop = spots[now][1] * map.clientWidth / wide - view.clientHeight * 0.6
    })
    return () => cancelAnimationFrame(see)
  }, [now])

  useEffect(() => {
    if (!walking || walk === null) return
    const arrive = () => {
      setWalking(false)
      if (opening !== null) setCard({ map: opening })
    }
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return arrive()
    const from = beside(walk), to = beside(walk + 1), start = performance.now() + (opening === null ? 350 : 700)
    let frame = 0, rest = 0
    const go = () => {
      const t = Math.min(1, Math.max(0, (performance.now() - start) / 1500)), eased = t * t * (3 - 2 * t), [x, y] = along(walk, eased)
      // Off the stone, along the way, and beside the next one.
      const aside = 1 - Math.sin(eased * Math.PI), end = eased < 0.5 ? [from, spots[walk]] : [to, spots[walk + 1]]
      field.current?.style.setProperty('--drawn', String(eased))
      me.current?.style.setProperty('--x', String(x + (end[0][0] - end[1][0]) * aside))
      me.current?.style.setProperty('--y', String(y + 4 + (end[0][1] - end[1][1] - 4) * aside))
      me.current?.toggleAttribute('data-walking', t > 0 && t < 1)
      if (t < 1) frame = requestAnimationFrame(go)
      else rest = window.setTimeout(arrive, opening === null ? 0 : 900)
    }
    frame = requestAnimationFrame(go)
    return () => { cancelAnimationFrame(frame); clearTimeout(rest) }
  }, [walking, walk, opening])

  const state = (level: number) => (door.stars[level - 1] ?? 0) > 0 ? 'done' : level === next && !walking ? 'now' : 'shut'
  const sum = door.stars.reduce((all, stars) => all + stars, 0)
  const name = card && (card.level ? text.door.level(card.level) : text.door.maps[card.map])
  const first = (map: number) => levelMaps[map].levels.includes(next) ? next : levelMaps[map].levels[0]
  return (
    <Sheet open onClose={onClose} className="house-sheet level-sheet" closeLabel={text.house.close}
      title={<StarSum name={text.house.levels} sum={sum} />} footer={onTogether && !walking && <button type="button" className="mode-secondary" data-together onClick={() => onTogether()}>{text.houseRoom.title}</button>}>
      <div ref={field} className="level-map" style={{ '--wide': wide, '--high': high } as CSSProperties}>
        <img className="level-scene" src={pictures.scene} alt="" draggable={false} />
        <svg className="level-way" viewBox={`0 0 ${wide} ${high}`} aria-hidden="true">
          {Array.from({ length: Math.min(door.stars.length, built - 1) }, (_, i) => <Way key={i} level={i + 1} coming={walking && walk === i + 1} />)}
        </svg>
        {levelMaps.map((map, k) => map.friends.map((id, i) => {
          const level = map.levels[i], [dx, dy] = homely[level] ?? [inner(level) * 88, 8]
          return (
            <button key={id} type="button" className="level-friend" disabled={k >= open} aria-label={text.door.maps[k]} style={place(spots[level][0] + dx, spots[level][1] + dy)} onClick={() => setCard({ map: k })}>
              <img src={friendPictures[id]} alt="" draggable={false} style={{ animationDelay: `${-i * 0.7}s` }} />
            </button>
          )
        }))}
        {levelMaps.flatMap((map) => map.levels).map((level) => {
          const held = door.stars[level - 1] ?? 0, look = state(level), can = level <= built && unlocked(door, level), name = text.door.level(level)
          return (
            <button key={level} type="button" className="level-stone" data-level={level} data-state={look} disabled={!can} aria-current={level === now || undefined} style={place(...spots[level])}
              aria-label={can ? held ? `${name}, ${text.door.stars(held)}` : name : `${name}, ${text.door.locked}`} onClick={() => setCard({ map: mapOf(level), level })}>
              <img src={pictures[look]} alt="" draggable={false} /><b>{level}</b>{held > 0 && <Stars count={held} />}
            </button>
          )
        })}
        <div ref={me} className="level-me" style={place(...stand)}><img src={pictures.me} alt="" /></div>
        {levelMaps.map((_, k) => (k >= open || k === opening) && <Clouds key={k} map={k} nearest={k === (opening ?? open)} leaving={k === opening} />)}
      </div>
      {card && (
        <Sheet open onClose={() => setCard(null)} className="house-sheet level-card" title={<ReadOut name={name} />} closeLabel={text.house.close}>
          <b className="level-name" aria-hidden="true">{card.level ?? name}</b>
          {card.level !== undefined && <Stars count={door.stars[card.level - 1] ?? 0} />}
          <div className="level-friends">{mapFriends[card.map].map((id, i) => <img key={id} src={friendPictures[id]} alt="" draggable={false} style={{ animationDelay: `${i * 90}ms` }} />)}</div>
          {card.level === undefined && <p>{text.door.newFriends(mapFriends[card.map].length)}</p>}
          <button type="button" className="primary" data-play aria-label={text.door.play} onClick={() => onLevel(card.level ?? first(card.map))}><Play /></button>
          {onTogether && card.level !== undefined && <button type="button" className="mode-secondary" data-with onClick={() => onTogether(card.level)}>{text.houseRoom.title}</button>}
        </Sheet>
      )}
    </Sheet>
  )
}
