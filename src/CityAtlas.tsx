// The city map in the Menu sheet: a picture for every place, its name under
// it, and one arrow that walks you there. The drawing is not to scale.
import { useState } from 'react'
import { cityMapDistance, questTargetStop } from './cityMap'
import { placeArt, treeArt } from './cityPlaceArt'
import { nearestPlace, placeOfStop, placePoint, places, type Place, type PlaceId } from './cityPlaces'
import type { QuestState } from './cityGame'
import type { Copy } from './i18n'
import type { CityStop, Point } from './walkmap'

const roads: readonly (readonly PlaceId[])[] = [
  ['court', 'grocery', 'square', 'am-thuc', 'cho', 'khu-dan-cu', 'the-thao', 'san-khau', 'vuon-rau', 'park', 'race', 'bus', 'pho', 'grocery'],
  ['park', 'nursing', 'square', 'garden', 'court'],
  ['nursing', 'cho'],
]
const trees = [[235, 146], [200, 505], [455, 266], [610, 312], [240, 652], [700, 638], [520, 864], [80, 386]]
const at = (id: PlaceId) => places.find((place) => place.id === id)!
// Far to near, so a picture lower on the sheet overlaps the one behind it.
const drawOrder = [...places].sort((a, b) => a.y - b.y)

export function CityAtlas({ player, quest, onGo, onCourt, onShip, onFish, text }: {
  player: Point
  quest: QuestState
  onGo: (place: CityStop) => void
  onCourt: () => void
  onShip: () => void
  onFish: () => void
  text: Copy
}) {
  const target = questTargetStop(quest)
  const [here] = useState(() => nearestPlace(player))
  const [picked, setPicked] = useState<{ place: PlaceId; stop?: CityStop }>(() => (
    target ? { place: placeOfStop(target).id, stop: target } : { place: here.id }
  ))
  const nameOf = (id: PlaceId) => (
    id === 'court' || id === 'ship' || id === 'fish' ? text.city.map.places[id] : text.city.stops[id].label
  )
  const place = at(picked.place)
  const chosen = picked.stop ?? picked.place
  const art = (id: PlaceId) => placeArt[id as keyof typeof placeArt]
  const go = () => {
    if (chosen === 'court') onCourt()
    else if (chosen === 'ship') onShip()
    else if (chosen === 'fish') onFish()
    else onGo(chosen)
  }
  const goal = target ? placeOfStop(target) : undefined
  const to = chosen === 'court' || chosen === 'ship' || chosen === 'fish' ? placePoint(chosen) : null
  const distance = to
    ? Math.round(Math.hypot(player.x - to.x, player.z - to.z))
    : cityMapDistance(player, chosen as CityStop)
  const label = (item: Place) => (
    <g key={item.id} className="city-atlas-name" transform={`translate(${item.x} ${item.y})`} onClick={() => setPicked({ place: item.id })}>
      <text y="72" textAnchor="middle">{text.city.map.short[item.id] ?? nameOf(item.id)}</text>
    </g>
  )

  return (
    <div className="city-atlas">
      <svg viewBox="0 0 790 1270" role="group" aria-label={text.gta.mapAria}>
        <path className="city-atlas-land" d="M40 253Q120 40 420 53T770 160Q800 399 760 559T600 851Q560 1064 440 1104T220 1157Q170 931 60 811T40 253Z" />
        <rect className="city-atlas-night" x="560" y="880" width="215" height="235" rx="50" />
        <path className="city-atlas-bridge" d="M600 705L655 918" />
        {roads.map((road, index) => (
          <polyline key={index} className="city-atlas-road" points={road.map((id) => `${at(id).x},${at(id).y + 22}`).join(' ')} />
        ))}
        {trees.map(([x, y]) => (
          <g key={`${x} ${y}`} transform={`translate(${x} ${y}) scale(.55)`} dangerouslySetInnerHTML={{ __html: treeArt }} />
        ))}
        {place.id !== here.id && <line className="city-atlas-route" x1={here.x} y1={here.y + 22} x2={place.x} y2={place.y + 22} />}
        {drawOrder.map((item) => (
          <g key={item.id} className="city-atlas-place" data-place={item.id} role="button" tabIndex={0} aria-label={nameOf(item.id)}
            aria-pressed={item.id === place.id} transform={`translate(${item.x} ${item.y})`}
            onClick={() => setPicked({ place: item.id })}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' && event.key !== ' ') return
              event.preventDefault()
              setPicked({ place: item.id })
            }}>
            <ellipse cy="4" rx="96" ry="72" />
            <g className="city-atlas-art" transform="scale(.82)" dangerouslySetInnerHTML={{ __html: art(item.id) }} />
          </g>
        ))}
        {/* Names go over every picture so no roof can cover them. */}
        {places.map(label)}
        {goal && <text className="city-atlas-quest" x={goal.x - 62} y={goal.y - 34} aria-hidden="true">★</text>}
        <g className="city-atlas-me" role="img" aria-label={text.gta.playerMarkerAria} transform={`translate(${here.x + 52} ${here.y - 38})`}>
          <circle r="21" />
          <path d="M0-11L9 9 0 4-9 9Z" />
        </g>
      </svg>
      <div className="city-atlas-card">
        <svg viewBox="-95 -105 190 160" aria-hidden="true" dangerouslySetInnerHTML={{ __html: art(place.id) }} />
        <div className="city-atlas-info" aria-live="polite">
          <strong>{nameOf(chosen)}</strong>
          <span>{text.city.map.metres(distance)}</span>
        </div>
        <button type="button" className="city-atlas-go" aria-label={text.gta.waypointCta} onClick={go}>
          <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12h15M13 5l7 7-7 7" /></svg>
        </button>
        {place.inside && (
          <div className="city-atlas-inside">
            {[place.id, ...place.inside].map((id) => (
              <button key={id} type="button" aria-pressed={id === chosen}
                onClick={() => setPicked(id === place.id ? { place: place.id } : { place: place.id, stop: id as CityStop })}>
                {nameOf(id)}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
