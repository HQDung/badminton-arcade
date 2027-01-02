// The island seen from above: its habitats, road and huts, where the visitor is, and
// the guardians still to be found. Under it is the album of every kind, each a dark shape until the
// visitor has come close to one.
import { useEffect, useMemo, useState, type MouseEvent } from 'react'
import type { Copy } from './i18n'
import { albumIds, animalKinds, rareIds, type AnimalId } from './safariKinds'
import { animalPictures } from './safariPictures'
import {
  creekLines, groundY, habitatOutline, habitats, onSafari, roadLine, safariBridge, safariGateX, safariIsland, safariLand, safariLanding, safariLava, safariMiddleZ, safariOutline, settleOnLand,
  type LandPoint,
} from './safariLand'
import type { Safari } from './safariSim'
import { friendCopyEn } from './friendCopy.en'
import { friendCopyVi } from './friendCopy.vi'
import { friendPictures } from './friendPictures'
import { canBefriend, chapterOfFriend, friends as everyFriend, heartsOf, type FriendId, type FriendsSave } from './friends'
import { friendSpot } from './friendPlaces'
import { mothers, type SafariPlantId } from './safariFriends'
import { Sheet } from './Sheet'

// As on the city's map: north is up and west is to the right.
const east = safariLanding.x1 + 12
const sheet = { w: east - safariIsland.x0 - 30, h: safariIsland.z1 - safariIsland.z0 - 30 }
export const onIslandSheet = ({ x, z }: LandPoint) => ({ x: east - x, y: safariIsland.z1 - 15 - z })
export const fromIslandSheet = ({ x, y }: { x: number; y: number }): LandPoint => ({ x: east - x, z: safariIsland.z1 - 15 - y })
const line = (points: readonly LandPoint[]) => points.map((point) => { const { x, y } = onIslandSheet(point); return `${x.toFixed(0)},${y.toFixed(0)}` }).join(' ')

const pinWide = 46
export type Pin = { id: FriendId; x: number; y: number }
/** The guardians of the island one can make friends with now and has not yet, each where it lives; pushed apart so that none covers another.
 *  Only those of the newest map that still has some: all of them at once were a muddle (owner, 2027-01-02). */
export function friendPins(save: FriendsSave): Pin[] {
  const trees = mothers(safariLand())
  const missing = everyFriend.filter(({ id, home }) => home !== 'park' && home !== 'cemetery' && !heartsOf(save, id) && canBefriend(save, id))
  const newest = Math.max(...missing.map(chapterOfFriend))
  const pins = missing.filter((friend) => chapterOfFriend(friend) === newest)
    .map(({ id, home }, i) => {
      const middle = habitats.find((habitat) => habitat.id === home)!, at = onIslandSheet(trees[id.slice(6) as SafariPlantId] ?? middle)
      return { id, x: at.x + Math.cos(i * 2.4) * 3, y: at.y + Math.sin(i * 2.4) * 3 }
    })
  for (let round = 0; round < 160; round++) {
    for (const a of pins) for (const b of pins) {
      const far = Math.hypot(a.x - b.x, a.y - b.y)
      if (a === b || far >= pinWide) continue
      const push = (pinWide - far) / 2 / (far || 1)
      const dx = (a.x - b.x) * push, dy = (a.y - b.y) * push
      a.x += dx; a.y += dy
      b.x -= dx; b.y -= dy
    }
    for (const pin of pins) {
      pin.x = Math.min(sheet.w - 24, Math.max(24, pin.x))
      pin.y = Math.min(sheet.h - 24, Math.max(30, pin.y))
    }
  }
  return pins
}

let still: { shore: string; lands: { id: string; color: string; points: string }[]; road: string; creeks: string[] } | undefined
const drawn = () => still ??= {
  shore: line(safariOutline()),
  lands: habitats.map(({ id, color }) => ({ id, color, points: line(habitatOutline(id)) })),
  road: line(roadLine(6)),
  creeks: creekLines(6).map(line),
}

export function SafariMap({ safari, met, friends, onGo, onClose, text }: { safari: Safari; met: readonly AnimalId[]; friends: FriendsSave; onGo?: (spot: LandPoint, friend?: FriendId) => void; onClose: () => void; text: Copy }) {
  const copy = text.city.safari
  const look = () => {
    const { x, z, yaw } = safari.visitor
    return { ...onIslandSheet({ x, z }), turn: Math.round(-yaw * 180 / Math.PI) }
  }
  const [me, setMe] = useState(look)
  useEffect(() => {
    const id = window.setInterval(() => setMe(look), 250)
    return () => window.clearInterval(id)
  }, [safari])
  const pins = useMemo(() => friendPins(friends), [friends])
  // A tap anywhere on the land goes there, as on the city's map.
  const pick = (event: MouseEvent<SVGSVGElement>) => {
    const matrix = event.currentTarget.getScreenCTM()
    if (!onGo || !matrix) return
    const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
    const spot = fromIslandSheet({ x, y })
    if (onSafari(spot.x, spot.z) && groundY(spot.x, spot.z) > -1.6) onGo(settleOnLand(spot))
  }
  const { shore, lands, road, creeks } = drawn()
  const lava = onIslandSheet(safariLava)
  const gate = onIslandSheet({ x: safariGateX, z: safariMiddleZ })
  const desk = onIslandSheet({ x: safariLanding.x1, z: safariLanding.z1 })
  return (
    <Sheet className="safari-map" title={text.city.stops.safari.label} closeLabel={copy.close} onClose={onClose}
      badge={<span className="city-xu" aria-label={copy.found(met.length, albumIds.length)}>{met.length}/{albumIds.length}</span>}>
      <svg viewBox={`0 0 ${sheet.w.toFixed(0)} ${sheet.h.toFixed(0)}`} role="group" aria-label={copy.map} data-go={onGo ? true : undefined} onClick={pick}>
        <polygon points={shore} fill="#f0dba4" stroke="#fff6df" strokeWidth="8" strokeLinejoin="round" />
        {lands.map(({ id, color, points }) => <polygon key={id} points={points} fill={color} stroke={color} strokeWidth="5" strokeLinejoin="round" />)}
        {creeks.map((points) => <polyline key={points} points={points} fill="none" stroke="#5fb6cc" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />)}
        <circle cx={lava.x} cy={lava.y} r="20" fill="#2e2629" />
        <circle cx={lava.x} cy={lava.y} r="10" fill="#ff7a2b" />
        <polygon points={road} fill="none" stroke="#fff1cf" strokeWidth="6" strokeLinejoin="round" />
        <rect x={desk.x} y={desk.y} width={safariLanding.x1 - safariLanding.x0} height={safariLanding.z1 - safariLanding.z0} rx="3" fill="#b98a5c" />
        <rect x={gate.x - (safariBridge.x1 - safariGateX)} y={gate.y - 4} width={safariBridge.x1 - safariGateX} height="8" fill="#b98a5c" />
        {safariLand().huts.map((hut) => {
          const { x, y } = onIslandSheet(hut)
          return <path key={x} transform={`translate(${x.toFixed(0)} ${y.toFixed(0)}) scale(0.8)`} d="M-13 2L0-12 13 2H9v10H-9V2z" fill="#7a4d2c" stroke="#fff1cf" strokeWidth="2.5" />
        })}
        {pins.map(({ id, x, y }) => {
          const name = (document.documentElement.lang === 'vi' ? friendCopyVi : friendCopyEn)[id].name
          const go = () => onGo?.(friendSpot(id), id)
          return (
            <g key={id} className="safari-map-friend" role="button" tabIndex={0} aria-label={name} transform={`translate(${x.toFixed(0)} ${y.toFixed(0)})`}
              onClick={(event) => { event.stopPropagation(); go() }} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); go() } }}>
              <circle r="21" />
              <image href={friendPictures[id]} x="-18" y="-18" width="36" height="36" />
              <path transform="translate(8 -25) scale(0.72)" d="M12 20C6 15.5 3 12.5 3 9a4.5 4.5 0 0 1 9-1.5A4.5 4.5 0 0 1 21 9c0 3.5-3 6.5-9 11Z" />
            </g>
          )
        })}
        <g className="safari-map-me" role="img" aria-label={text.gta.playerMarkerAria} transform={`translate(${me.x.toFixed(0)} ${me.y.toFixed(0)}) scale(0.8)`}>
          <circle r="30" data-halo />
          <path transform={`rotate(${me.turn})`} d="M0-24L16 17 0 8-16 17z" />
        </g>
      </svg>
      <ul className="safari-album" aria-label={copy.album}>
        {albumIds.map((id) => (
          <li key={id} data-met={met.includes(id)} data-rare={animalKinds[id].rare}>
            <img src={animalPictures[id]} alt={met.includes(id) ? copy.animal[id] : copy.unknown} width="72" height="72" />
            {met.includes(id) && <span aria-hidden="true">{copy.animal[id]}</span>}
          </li>
        ))}
      </ul>
    </Sheet>
  )
}
