// The city map in the Menu sheet: the real ground from above, a picture where
// every place stands, and one arrow that walks you there by the road it shows.
import { useMemo, useState } from 'react'
import { cityMapDistance, questMarks, questTargetStop } from './cityMap'
import { foodItems, groceryItems, itemName, marketItems, phoMenu, type QuestState } from './cityGame'
import { CheckIcon, PlayIcon } from './icons'
import { placeArt, placeGround } from './cityPlaceArt'
import { nearestPlace, onSheet, placeOfStop, placePoint, places, sheetSize, type Place, type PlaceId } from './cityPlaces'
import { airScenery, drawn, livingScenery, stillScenery } from './cityScenery'
import { computeCityGpsRoute } from './gtaMap'
import type { Copy } from './i18n'
import { cityZones, type CityStop, type Point } from './walkmap'

// What the stalls and shops sell, listed when their place is tapped.
const goods = { 'am-thuc': foodItems, cho: marketItems, grocery: groceryItems }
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
  // The list under the map waits for a tap, then shows only what that place holds.
  const [opened, setOpened] = useState(false)
  const pick = (id: PlaceId) => { setPicked({ place: id }); setOpened(true) }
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
  const me = onSheet(player)
  const path = useMemo(() => drawn(computeCityGpsRoute(player, placePoint(chosen))), [player, chosen])
  const goal = target ? placeOfStop(target) : undefined
  const to = chosen === 'court' || chosen === 'ship' || chosen === 'fish' ? placePoint(chosen) : null
  const distance = to
    ? Math.round(Math.hypot(player.x - to.x, player.z - to.z))
    : cityMapDistance(player, chosen as CityStop)
  const marks = questMarks(quest)
  const xu = (price: number) => `${price} Xu`
  const sold = place.id === 'pho'
    ? phoMenu.map(({ id, price }) => ({ id, stop: 'pho' as CityStop, name: text.city.pho[id].name, note: xu(price), mark: undefined }))
    : place.id === 'am-thuc' || place.id === 'cho' || place.id === 'grocery'
      ? goods[place.id].map((item) => ({ id: item.id, stop: place.id as CityStop, name: itemName(item, text), note: xu(item.price), mark: undefined }))
      : []
  const rows = [
    ...(place.inside ?? []).map((stop) => ({ id: stop, stop, name: nameOf(stop), note: text.city.map.metres(cityMapDistance(player, stop)), mark: marks[stop] })),
    ...sold,
  ]
  const label = (item: Place) => (
    <g key={item.id} className="city-atlas-name" transform={`translate(${item.x} ${item.y})`} onClick={() => pick(item.id)}>
      <text x={item.name[0]} y={18 + 56 * Math.min(item.size, 0.8) + item.name[1]} textAnchor="middle">{text.city.map.short[item.id] ?? nameOf(item.id)}</text>
    </g>
  )

  return (
    <div className="city-atlas">
      <div className="city-atlas-sheet">
      <svg viewBox={`0 0 ${sheetSize.w} ${sheetSize.h}`} aria-hidden="true" dangerouslySetInnerHTML={{ __html: stillScenery }} />
      <svg viewBox={`0 0 ${sheetSize.w} ${sheetSize.h}`} role="group" aria-label={text.gta.mapAria}>
        <g aria-hidden="true" dangerouslySetInnerHTML={{ __html: livingScenery }} />
        {path && <polyline className="city-atlas-route" data-edge points={path} aria-hidden="true" />}
        {path && <polyline className="city-atlas-route" points={path} aria-hidden="true" />}
        {drawOrder.map((item) => (
          <g key={item.id} className="city-atlas-place" data-place={item.id} role="button" tabIndex={0} aria-label={nameOf(item.id)}
            aria-pressed={item.id === place.id} transform={`translate(${item.x} ${item.y})`}
            onClick={() => pick(item.id)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' && event.key !== ' ') return
              event.preventDefault()
              pick(item.id)
            }}>
            <ellipse cy="4" rx={92 * item.size} ry={56 * item.size} />
            <g transform={`scale(${item.size})`}><g className="city-atlas-art" dangerouslySetInnerHTML={{ __html: art(item.id) }} /></g>
          </g>
        ))}
        <g className="city-atlas-air" aria-hidden="true" dangerouslySetInnerHTML={{ __html: airScenery }} />
        {/* Names go over every picture so no roof can cover them. */}
        {places.map(label)}
        {goal && <text className="city-atlas-quest" x={goal.x - 44} y={goal.y - 18} aria-hidden="true">★</text>}
        <g className="city-atlas-me" role="img" aria-label={text.gta.playerMarkerAria} transform={`translate(${me.x.toFixed(1)} ${me.y.toFixed(1)})`}>
          <circle r="26" data-halo />
          <circle r="12" />
        </g>
      </svg>
      </div>
      <div className="city-atlas-side">
      <div className="city-atlas-card">
        <svg viewBox="-95 -105 190 160" aria-hidden="true" dangerouslySetInnerHTML={{ __html: placeGround(place.id as keyof typeof placeArt) + art(place.id) }} />
        <div className="city-atlas-info" aria-live="polite">
          <strong>{nameOf(chosen)}</strong>
          <span>{text.city.map.metres(distance)}</span>
        </div>
        <button type="button" className="city-atlas-go" aria-label={text.gta.waypointCta} onClick={go}>
          <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12h15M13 5l7 7-7 7" /></svg>
        </button>
      </div>
      {opened && rows.length > 0 && (
        <div className="city-map-rows" role="group" aria-label={nameOf(place.id)}>
          {rows.map((row) => (
            <button key={row.id} type="button" className="city-map-row" data-current={row.mark === 'active' || undefined} onClick={() => onGo(row.stop)}>
              <span className="city-zone-dot" data-zone={cityZones[row.stop]} aria-hidden="true" />
              <span className="city-map-name">{row.name}</span>
              {row.mark === 'done' && <span className="city-map-mark" aria-hidden="true"><CheckIcon /></span>}
              {row.mark === 'active' && <span className="city-map-mark" data-active="true" aria-hidden="true"><PlayIcon /></span>}
              <span className="city-map-sub">{row.note}</span>
            </button>
          ))}
        </div>
      )}
      </div>
    </div>
  )
}
