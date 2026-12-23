// The city map in the Menu sheet: the real ground from above, a small 3D item where every
// place stands, and one arrow that walks you there by the road it shows. Only the
// place picked is named.
import { useMemo, useState } from 'react'
import { cityMapDistance, questMarks, questTargetStop } from './cityMap'
import { groceryItems, itemName, phoMenu, type QuestState } from './cityGame'
import { CheckIcon, PlayIcon } from './icons'
import { placeItem } from './cityPlaceArt'
import { nearestPlace, onSheet, placeOfStop, placePoint, places, sheetSize, streetWay, type PlaceId } from './cityPlaces'
import { livingScenery, stillScenery } from './cityScenery'
import type { Copy } from './i18n'
import { cityZones, type CityStop, type Point } from './walkmap'

// What the stalls and shops sell, listed when their place is tapped.
const at = (id: PlaceId) => places.find((place) => place.id === id)!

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
  const nameOf = (id: PlaceId | CityStop) => (
    id === 'court' || id === 'ship' || id === 'fish' ? text.city.map.places[id] : text.city.stops[id].label
  )
  // Short enough for one line, the same on the map and on its card.
  const shortName = (id: PlaceId | CityStop) => text.city.map.short[id] ?? nameOf(id)
  const place = at(picked.place)
  const chosen = picked.stop ?? picked.place
  const go = () => {
    if (chosen === 'court') onCourt()
    else if (chosen === 'ship') onShip()
    else if (chosen === 'fish') onFish()
    else onGo(chosen)
  }
  const me = onSheet(player)
  const path = useMemo(() => streetWay(onSheet(player), place).map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' '), [player, place])
  const goal = target ? placeOfStop(target) : undefined
  const to = chosen === 'court' || chosen === 'ship' || chosen === 'fish' ? placePoint(chosen) : null
  const distance = to
    ? Math.round(Math.hypot(player.x - to.x, player.z - to.z))
    : cityMapDistance(player, chosen as CityStop)
  const marks = questMarks(quest)
  const xu = (price: number) => `${price} Xu`
  const sold = place.id === 'pho'
    ? phoMenu.map(({ id, price }) => ({ id, stop: 'pho' as CityStop, name: text.city.pho[id].name, note: xu(price), mark: undefined }))
    : place.id === 'grocery'
      ? groceryItems.map((item) => ({ id: item.id, stop: place.id as CityStop, name: itemName(item, text), note: xu(item.price), mark: undefined }))
      : []
  const rows = [
    ...(place.inside ?? []).map((stop) => ({ id: stop, stop, name: nameOf(stop), note: text.city.map.metres(cityMapDistance(player, stop)), mark: marks[stop] })),
    ...sold,
  ]
  return (
    <div className="city-atlas">
      <div className="city-atlas-sheet">
      <svg viewBox={`0 0 ${sheetSize.w} ${sheetSize.h}`} aria-hidden="true" dangerouslySetInnerHTML={{ __html: stillScenery }} />
      <svg viewBox={`0 0 ${sheetSize.w} ${sheetSize.h}`} role="group" aria-label={text.gta.mapAria}>
        <g aria-hidden="true" dangerouslySetInnerHTML={{ __html: livingScenery }} />
        <polyline className="city-atlas-route" data-edge points={path} aria-hidden="true" />
        <polyline className="city-atlas-route" points={path} aria-hidden="true" />
        {places.map((item) => (
          <g key={item.id} className="city-atlas-place" data-place={item.id} role="button" tabIndex={0} aria-label={nameOf(item.id)}
            aria-pressed={item.id === place.id} transform={`translate(${item.mark.x} ${item.mark.y})`}
            onClick={() => pick(item.id)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' && event.key !== ' ') return
              event.preventDefault()
              pick(item.id)
            }}>
            <circle r="34" />
            <g className="city-atlas-art">
              <ellipse cy="17" rx="27" ry="14" data-edge />
              <ellipse cy="13" rx="27" ry="14" />
              <image href={placeItem(item.id)} x="-26" y="-34" width="52" height="52" />
            </g>
          </g>
        ))}
        {goal && <path className="city-atlas-quest" transform={`translate(${goal.mark.x + 24} ${goal.mark.y - 24})`} d="M0-15L4.4-5.3 14.3-4.6 6.8 2.1 9 12.1 0 6.8-9 12.1-6.8 2.1-14.3-4.6-4.4-5.3Z" aria-hidden="true" />}
        <g className="city-atlas-me" role="img" aria-label={text.gta.playerMarkerAria} transform={`translate(${me.x.toFixed(1)} ${me.y.toFixed(1)})`}>
          <circle r="24" data-halo />
          <circle r="11" />
        </g>
        {/* Over everything else, and held inside the sheet. */}
        <text className="city-atlas-name" x={Math.min(sheetSize.w - 90, Math.max(90, place.mark.x))} y={place.mark.y + 62} textAnchor="middle" aria-hidden="true">{shortName(place.id)}</text>
      </svg>
      </div>
      <div className="city-atlas-side">
      <div className="city-atlas-card">
        <img src={placeItem(place.id)} width="56" height="56" alt="" />
        <div className="city-atlas-info" aria-live="polite">
          <strong>{shortName(chosen)}</strong>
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
