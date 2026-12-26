// The map of the other world in the Menu sheet, used just like the city map: the real
// ground from above, a small 3D item for every place, and one arrow that walks there by
// the way it shows. Lamps glow where a place holds; whoever stands guard and whoever is
// coming are drawn where they are.
import { useMemo, useState } from 'react'
import { mapPicture } from './cityPlaceArt'
import type { HouseSpots } from './games/zombie-door/app/houseGuard'
import { plantPictures } from './games/zombie-door/ui/doorPictures'
import type { Copy } from './i18n'
import { firstOver, onOverSheet, overPlaces, overWay, overWindow, wayLong } from './overMap'
import { overLight, overScenery } from './overScenery'
import { areas } from './otherSide'
import { SheetZoom, useSheetView } from './sheetView'
import type { Point } from './walkmap'

export type { HouseSpots }

const spot = (p: Point) => { const { x, y } = onOverSheet(p); return `translate(${x.toFixed(1)} ${y.toFixed(1)})` }

export function OverAtlas({ player, spots, onGo, text }: { player: Point; spots: HouseSpots; onGo: (to: Point) => void; text: Copy }) {
  const { phase, dark, friends, foes } = spots
  const [picked, setPicked] = useState(() => firstOver(player, phase, dark))
  const place = overPlaces.find(({ id }) => id === picked)!, bell = overPlaces.find(({ id }) => id === 'bell')!
  const { box, sheet, steer, zoom, home } = useSheetView(overWindow, overWindow.whole)
  const way = useMemo(() => overWay(player, place), [player, place])
  const path = way.map(onOverSheet).map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  const lights = useMemo(() => areas.map((area, i) => overLight(area, dark.includes(i))).join(''), [dark])
  const nameOf = (item: typeof place) => dark.includes(item.area) ? text.house.taken(text.house.places[item.id]) : text.house.places[item.id]
  return (
    <div className="city-atlas over-atlas">
      <div className="city-atlas-sheet" ref={sheet} {...steer}>
        <svg viewBox={box} aria-hidden="true" dangerouslySetInnerHTML={{ __html: overScenery }} />
        <svg viewBox={box} role="group" aria-label={text.house.map}>
          <g aria-hidden="true" dangerouslySetInnerHTML={{ __html: lights }} />
          <polyline className="city-atlas-route" data-edge points={path} aria-hidden="true" />
          <polyline className="city-atlas-route" points={path} aria-hidden="true" />
          {overPlaces.map((item) => (
            <g key={item.id} className="city-atlas-place" data-place={item.id} data-dark={dark.includes(item.area) || undefined} role="button" tabIndex={0} aria-label={nameOf(item)}
              aria-pressed={item.id === picked} transform={`translate(${item.mark.x.toFixed(1)} ${item.mark.y.toFixed(1)})`} onClick={() => setPicked(item.id)}
              onKeyDown={(event) => {
                if (event.key !== 'Enter' && event.key !== ' ') return
                event.preventDefault()
                setPicked(item.id)
              }}>
              <circle r="64" />
              <g className="city-atlas-art">
                <ellipse cy="21" rx="62" ry="37" />
                <image href={mapPicture(item.picture)} x="-60" y="-64" width="120" height="120" />
              </g>
            </g>
          ))}
          <g className="over-atlas-friends" aria-hidden="true">
            {friends.map(({ id, x, z, asleep }) => (
              <g key={id} className="over-atlas-friend" data-asleep={asleep || undefined} transform={spot({ x, z })}><circle r="30" /><image href={plantPictures[id]} x="-27" y="-27" width="54" height="54" /></g>
            ))}
            {foes.map(({ x, z }, i) => <circle key={i} className="over-atlas-foe" r="13" transform={spot({ x, z })} />)}
          </g>
          {phase === 'calm' && <path className="city-atlas-quest" transform={`translate(${bell.mark.x + 42} ${bell.mark.y - 44}) scale(1.7)`} d="M0-15L4.4-5.3 14.3-4.6 6.8 2.1 9 12.1 0 6.8-9 12.1-6.8 2.1-14.3-4.6-4.4-5.3Z" aria-hidden="true" />}
          <g className="city-atlas-me" role="img" aria-label={text.gta.playerMarkerAria} transform={`${spot(player)} scale(1.6)`}>
            <circle r="24" data-halo />
            <circle r="11" />
          </g>
          <text className="city-atlas-name" transform={`translate(${Math.min(850, Math.max(174, place.mark.x)).toFixed(1)} ${(place.mark.y + 96).toFixed(1)})`} textAnchor="middle" aria-hidden="true">{text.house.places[picked]}</text>
        </svg>
        <SheetZoom whole={false} home={home} zoom={zoom} text={text} />
      </div>
      <div className="city-atlas-side">
        <div className="city-atlas-card">
          <img src={mapPicture(place.picture)} width="64" height="64" alt="" />
          <div className="city-atlas-info" aria-live="polite">
            <strong>{text.house.places[picked]}</strong>
            <span>{text.city.map.metres(Math.round(wayLong(way)))}</span>
          </div>
          <button type="button" className="city-atlas-go" aria-label={text.gta.waypointCta} onClick={() => onGo(place.to)}>
            <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12h15M13 5l7 7-7 7" /></svg>
          </button>
        </div>
      </div>
    </div>
  )
}
