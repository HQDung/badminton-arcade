// The island seen from above: its habitats, road and huts, where the visitor is, and
// the rare animals. Under it is the album of every kind, each a dark shape until the
// visitor has come close to one.
import { useEffect, useState } from 'react'
import type { Copy } from './i18n'
import { albumIds, animalKinds, rareIds, type AnimalId } from './safariKinds'
import { animalPictures } from './safariPictures'
import {
  creekLines, habitatOutline, habitats, lakeLine, roadLine, safariBridge, safariGateX, safariIsland, safariLake, safariLand, safariLanding, safariLava, safariMiddleZ, safariOutline, safariPier,
  type LandPoint,
} from './safariLand'
import type { Safari } from './safariSim'
import { Sheet } from './Sheet'

// As on the city's map: north is up and west is to the right.
const east = safariLanding.x1 + 12
const sheet = { w: east - safariIsland.x0 - 30, h: safariIsland.z1 - safariIsland.z0 - 30 }
export const onIslandSheet = ({ x, z }: LandPoint) => ({ x: east - x, y: safariIsland.z1 - 15 - z })
const line = (points: readonly LandPoint[]) => points.map((point) => { const { x, y } = onIslandSheet(point); return `${x.toFixed(0)},${y.toFixed(0)}` }).join(' ')

// Each rare animal round the middle of its habitat, two in a row.
const apart = 48
export const rareSpots = rareIds.map((id) => {
  const home = habitats.find((habitat) => habitat.id === animalKinds[id].home)!
  const mates = rareIds.filter((other) => animalKinds[other].home === animalKinds[id].home)
  const { x, y } = onIslandSheet(home)
  const at = mates.indexOf(id)
  const rows = Math.ceil(mates.length / 2)
  const inRow = Math.min(2, mates.length - (at >> 1) * 2)
  return { id, x: x + (at % 2 - (inRow - 1) / 2) * apart, y: y + ((at >> 1) - (rows - 1) / 2) * apart }
})

let still: { shore: string; lands: { id: string; color: string; points: string }[]; road: string; spur: string; creeks: string[] } | undefined
const drawn = () => still ??= {
  shore: line(safariOutline()),
  lands: habitats.map(({ id, color }) => ({ id, color, points: line(habitatOutline(id)) })),
  road: line(roadLine(6)),
  spur: line(lakeLine(6)),
  creeks: creekLines(6).map(line),
}

export function SafariMap({ safari, met, onClose, text }: { safari: Safari; met: readonly AnimalId[]; onClose: () => void; text: Copy }) {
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
  const { shore, lands, road, spur, creeks } = drawn()
  const lake = onIslandSheet(safariLake)
  const lava = onIslandSheet(safariLava)
  const pier = onIslandSheet({ x: safariPier.x1, z: safariPier.z + safariPier.half })
  const gate = onIslandSheet({ x: safariGateX, z: safariMiddleZ })
  const desk = onIslandSheet({ x: safariLanding.x1, z: safariLanding.z1 })
  return (
    <Sheet className="safari-map" title={text.city.stops.safari.label} closeLabel={copy.close} onClose={onClose}
      badge={<span className="city-xu" aria-label={copy.found(met.length, albumIds.length)}>{met.length}/{albumIds.length}</span>}>
      <svg viewBox={`0 0 ${sheet.w.toFixed(0)} ${sheet.h.toFixed(0)}`} role="img" aria-label={copy.map}>
        <polygon points={shore} fill="#f0dba4" stroke="#fff6df" strokeWidth="8" strokeLinejoin="round" />
        {lands.map(({ id, color, points }) => <polygon key={id} points={points} fill={color} stroke={color} strokeWidth="5" strokeLinejoin="round" />)}
        {creeks.map((points) => <polyline key={points} points={points} fill="none" stroke="#5fb6cc" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />)}
        <ellipse cx={lake.x} cy={lake.y} rx={safariLake.rx} ry={safariLake.rz} fill="#5fb6cc" />
        <circle cx={lava.x} cy={lava.y} r="20" fill="#2e2629" />
        <circle cx={lava.x} cy={lava.y} r="10" fill="#ff7a2b" />
        <polygon points={road} fill="none" stroke="#fff1cf" strokeWidth="6" strokeLinejoin="round" />
        <polyline points={spur} fill="none" stroke="#fff1cf" strokeWidth="5" strokeLinecap="round" />
        <rect x={pier.x} y={pier.y} width={safariPier.x1 - safariPier.x0} height={safariPier.half * 2} fill="#9a6b42" />
        <rect x={desk.x} y={desk.y} width={safariLanding.x1 - safariLanding.x0} height={safariLanding.z1 - safariLanding.z0} rx="3" fill="#b98a5c" />
        <rect x={gate.x - (safariBridge.x1 - safariGateX)} y={gate.y - 4} width={safariBridge.x1 - safariGateX} height="8" fill="#b98a5c" />
        {safariLand().huts.map((hut) => {
          const { x, y } = onIslandSheet(hut)
          return <path key={x} transform={`translate(${x.toFixed(0)} ${y.toFixed(0)}) scale(0.8)`} d="M-13 2L0-12 13 2H9v10H-9V2z" fill="#7a4d2c" stroke="#fff1cf" strokeWidth="2.5" />
        })}
        {rareSpots.map(({ id, x, y }) => <image key={id} data-met={met.includes(id)} href={animalPictures[id]} x={x - 28} y={y - 28} width="56" height="56" />)}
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
