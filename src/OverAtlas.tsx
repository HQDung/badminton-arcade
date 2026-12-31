// The map of the other world in the Menu sheet, used just like the city map: the real
// ground from above, a small 3D item for every place, and one arrow that walks there by
// the way it shows. Lamps glow where a place holds; whoever stands guard and whoever is
// coming are drawn where they are.
import { useMemo, useState } from 'react'
import { mapPicture } from './cityPlaceArt'
import type { HouseSpots } from './games/zombie-door/app/houseGuard'
import { friendOf } from './friends'
import { friendPictures } from './friendPictures'
import type { Copy } from './i18n'
import { firstOver, onOverSheet, overWay, overWindow, placesShown, wayLong } from './overMap'
import { overLight, overScenery } from './overScenery'
import { areas, brokenNow, floodNow, mapNow, shutNow } from './otherSide'
import { holes } from './games/zombie-door/gameplay/holes'
import { seatColors } from './games/zombie-door/gameplay/houseProtocol'
import { SheetZoom, useSheetView } from './sheetView'
import type { Point } from './walkmap'

export type { HouseSpots }

// A zombie's head, square as they are, so that one sees who is coming and not just a dot.
const head = <g className="over-atlas-head">
  <rect x="-30" y="-28" width="60" height="58" rx="17" />
  <path className="over-atlas-hair" d="M-22-26l5-14 8 10 7-15 7 13 10-9 4 15z" />
  <circle cx="-12" cy="-5" r="11" fill="#fff" /><circle cx="14" cy="-7" r="7" fill="#fff" />
  <circle cx="-10" cy="-4" r="4" fill="#22303a" /><circle cx="13" cy="-7" r="3" fill="#22303a" />
  <path d="M-15 17q15-7 30 0M-8 11v8M2 10v8M11 12v7" fill="none" stroke="#3c2a3a" strokeWidth="3.5" strokeLinecap="round" />
</g>
const spot = (p: Point) => { const { x, y } = onOverSheet(p); return `translate(${x.toFixed(1)} ${y.toFixed(1)})` }

export function OverAtlas({ player, spots, onGo, text }: { player: Point; spots: HouseSpots; onGo: (to: Point, foe?: number) => void; text: Copy }) {
  const { dark, friends, foes } = spots
  const [picked, setPicked] = useState(() => firstOver(player, dark, spots.places))
  // A zombie picked stands in for the place, until a place is tapped again.
  const [hunted, setHunted] = useState<number>()
  const foe = foes.find(({ index }) => index === hunted)
  const names = mapNow() === 1 ? text.house.places : mapNow() === 2 ? text.house.street : text.house.open, overHere = placesShown(spots.places)
  const place = overHere.find(({ id }) => id === picked)!
  const { box, sheet, steer, zoom, home } = useSheetView(overWindow, overWindow.whole)
  const way = useMemo(() => overWay(player, foe ? { ...place, to: foe } : place), [player, place, foe])
  const path = way.map(onOverSheet).map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  const lights = useMemo(() => areas.map((area, i) => spots.places?.includes(i) === false ? '' : overLight(area, dark.includes(i))).join(''), [dark, spots.places])
  const nameOf = (item: typeof place) => dark.includes(item.area) ? text.house.taken(names[item.id]) : names[item.id]
  return (
    <div className="city-atlas over-atlas">
      <div className="city-atlas-sheet" ref={sheet} {...steer}>
        <svg viewBox={box} aria-hidden="true" dangerouslySetInnerHTML={{ __html: overScenery(mapNow(), spots.ways, shutNow(), brokenNow(), floodNow()) }} />
        <svg viewBox={box} role="group" aria-label={mapNow() === 1 ? text.house.map : text.door.maps[mapNow() - 1]}>
          <g aria-hidden="true" dangerouslySetInnerHTML={{ __html: lights }} />
          {spots.holes && holes.map((hole, i) => <circle key={i} className="over-atlas-hole" aria-hidden="true" transform={spot(hole)} r="26" fill="#241820" stroke="#c6ff5a" strokeWidth="6" />)}
          <polyline className="city-atlas-route" data-edge points={path} aria-hidden="true" />
          <polyline className="city-atlas-route" points={path} aria-hidden="true" />
          {overHere.map((item) => (
            <g key={item.id} className="city-atlas-place" data-place={item.id} data-dark={dark.includes(item.area) || undefined} role="button" tabIndex={0} aria-label={nameOf(item)}
              aria-pressed={!foe && item.id === picked} transform={`translate(${item.mark.x.toFixed(1)} ${item.mark.y.toFixed(1)})`} onClick={() => { setPicked(item.id); setHunted(undefined) }}
              onKeyDown={(event) => {
                if (event.key !== 'Enter' && event.key !== ' ') return
                event.preventDefault()
                setPicked(item.id)
                setHunted(undefined)
              }}>
              <circle r="64" />
              <g className="city-atlas-art">
                <ellipse cy="21" rx="62" ry="37" />
                <image href={mapPicture(item.picture)} x="-60" y="-64" width="120" height="120" />
              </g>
            </g>
          ))}
          <path className="over-atlas-keep" aria-hidden="true" transform={`translate(${(overHere[0].mark.x + 56).toFixed(1)} ${(overHere[0].mark.y - 6).toFixed(1)}) scale(2.6)`} d="M0-12l11 3V0c0 7-4 11-11 13C-7 11-11 7-11 0v-9z" />
          <g className="over-atlas-friends" aria-hidden="true">
            {friends.map(({ id, x, z, asleep }, n) => (
              <g key={n} className="over-atlas-friend" data-asleep={asleep || undefined} transform={spot({ x, z })}><circle r="22" /><image href={friendPictures[friendOf(id)]} x="-20" y="-20" width="40" height="40" /></g>
            ))}
          </g>
          {foes.map(({ index, x, z }) => (
            <g key={index} className="over-atlas-foe" data-foe={index} role="button" tabIndex={0} aria-label={text.house.zombie} aria-pressed={index === hunted} transform={spot({ x, z })}
              onClick={() => setHunted(index)}
              onKeyDown={(event) => {
                if (event.key !== 'Enter' && event.key !== ' ') return
                event.preventDefault()
                setHunted(index)
              }}>
              {/* Far larger to the finger than to the eye. */}
              <circle r="66" />
              <g transform="scale(1.6)">{head}</g>
            </g>
          ))}
          {spots.people?.map(({ seat, x, z }) => <circle key={seat} data-crew={seat} aria-hidden="true" transform={spot({ x, z })} r="17" fill={seatColors[seat]} stroke="#fff" strokeWidth="6" />)}
          <g className="city-atlas-me" role="img" aria-label={text.gta.playerMarkerAria} transform={`${spot(player)} scale(1.6)`}>
            <circle r="24" data-halo />
            <circle r="11" />
          </g>
          {!foe && <text className="city-atlas-name" transform={`translate(${Math.min(850, Math.max(174, place.mark.x)).toFixed(1)} ${(place.mark.y + 96).toFixed(1)})`} textAnchor="middle" aria-hidden="true">{names[picked]}</text>}
        </svg>
        <SheetZoom whole={false} home={home} zoom={zoom} text={text} />
      </div>
      <div className="city-atlas-side">
        <div className="city-atlas-card">
          {foe ? <svg className="over-atlas-face" width="64" height="64" viewBox="-36 -42 72 76" aria-hidden="true">{head}</svg>
            : <img src={mapPicture(place.picture)} width="64" height="64" alt="" />}
          <div className="city-atlas-info" aria-live="polite">
            <strong>{foe ? text.house.zombie : names[picked]}</strong>
            <span>{text.city.map.metres(Math.round(wayLong(way)))}</span>
          </div>
          <button type="button" className="city-atlas-go" aria-label={text.gta.waypointCta} onClick={() => foe ? onGo({ x: foe.x, z: foe.z }, foe.index) : onGo(place.to, undefined)}>
            <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12h15M13 5l7 7-7 7" /></svg>
          </button>
        </div>
      </div>
    </div>
  )
}
