// The city map in the Menu sheet: the real ground from above, a small 3D item where every
// place stands, and one arrow that walks you there by the road it shows. Only the
// place picked is named.
import { useMemo, useState } from 'react'
import { cityMapDistance, questMarks, questTargetStop } from './cityMap'
import { groceryItems, itemName, phoMenu, type QuestState } from './cityGame'
import { CheckIcon, PlayIcon } from './icons'
import { placeItem } from './cityPlaceArt'
import { cityView, cityWindow, nearestPlace, onSheet, placeOfStop, placePoint, places, sheetSize, streetWay, viewHeight, type PlaceId } from './cityPlaces'
import { islandScenery, livingScenery, stillScenery } from './cityScenery'
import type { Copy } from './i18n'
import { metStorageKey, readMet } from './safariKinds'
import { leaveLand, safariGateX } from './safariLand'
import { SheetZoom, useSheetView, wideFrom } from './sheetView'
import { cityZones, type CityStop, type Point } from './walkmap'

// What the stalls and shops sell, listed when their place is tapped.
const at = (id: PlaceId) => places.find((place) => place.id === id)!

const loadMet = () => { try { return readMet(localStorage.getItem(metStorageKey)) } catch { return [] } }

/** Friends waiting at a place, shown over it: a face and how many of them are made. */
export type Find = { place: PlaceId; face: string; got: number; of: number }

export function CityAtlas({ player, quest, onGo, onCourt, onShip, onFish, text, finds, start, quick }: {
  player: Point
  quest: QuestState
  onGo: (place: CityStop | 'gate') => void
  onCourt: () => void
  onShip: () => void
  onFish: () => void
  text: Copy
  finds?: readonly Find[]
  start?: PlaceId
  /** A tap on a place goes there at once: no card, no go button, no list under the map. */
  quick?: boolean
}) {
  const target = questTargetStop(quest)
  const [here] = useState(() => nearestPlace(player))
  const [picked, setPicked] = useState<{ place: PlaceId; stop?: CityStop }>(() => (
    start ? { place: start } : target ? { place: placeOfStop(target).id, stop: target } : { place: here.id }
  ))
  const [hovered, setHovered] = useState<PlaceId | null>(null)
  // The list under the map waits for a tap, then shows only what that place holds.
  const [opened, setOpened] = useState(false)
  const pick = (id: PlaceId) => {
    if (quick) return run(target && placeOfStop(target).id === id ? target : id)
    setPicked({ place: id }); setOpened(true)
  }
  const nameOf = (id: PlaceId | CityStop) => (
    id === 'court' || id === 'ship' || id === 'fish' || id === 'gate' ? text.city.map.places[id] : text.city.stops[id].label
  )
  // Short enough for one line, the same on the map and on its card.
  const shortName = (id: PlaceId | CityStop) => text.city.map.short[id] ?? nameOf(id)
  const place = at(picked.place)
  const chosen = picked.stop ?? picked.place
  const run = (to: PlaceId | CityStop) => {
    if (to === 'court') onCourt()
    else if (to === 'ship') onShip()
    else if (to === 'fish') onFish()
    else onGo(to)
  }
  const go = () => run(chosen)
  const me = onSheet(player)
  const initialView = useMemo(() => (player.x < safariGateX ? cityWindow.whole : cityView), [])
  const { view, box, sheet, steer, zoom, home } = useSheetView(cityWindow, initialView)
  // Items and the visitor keep their size on screen once more than the city shows.
  const grown = Math.max(1, view.w / cityView.w)
  const crowded = grown > wideFrom
  const labelPlace = hovered ? at(hovered) : place
  const labelPadX = 84 * grown
  const labelX = Math.min(
    Math.min(sheetSize.w - 90, view.x + view.w - labelPadX),
    Math.max(Math.max(90, view.x + labelPadX), labelPlace.mark.x),
  )
  const labelY = labelPlace.mark.y + 64 * grown > view.y + viewHeight(view)
    ? labelPlace.mark.y - 46 * grown
    : labelPlace.mark.y + 56 * grown
  const island = useMemo(() => islandScenery(loadMet()), [])
  const out = player.x < safariGateX
  const back = useMemo(() => (out ? leaveLand(player) : []), [out, player])
  const path = useMemo(() => [...(back.length ? [player, ...back].map(onSheet) : []), ...streetWay(onSheet(back.at(-1) ?? player), place)].map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' '), [player, back, place])
  const goal = target ? placeOfStop(target) : undefined
  const to = chosen === 'court' || chosen === 'ship' || chosen === 'fish' || chosen === 'gate' ? placePoint(chosen) : null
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
      <div className="city-atlas-sheet" ref={sheet} {...steer}>
      <svg viewBox={box} aria-hidden="true" dangerouslySetInnerHTML={{ __html: stillScenery }} />
      <svg viewBox={box} aria-hidden="true" dangerouslySetInnerHTML={{ __html: island }} />
      <svg viewBox={box} role="group" aria-label={text.gta.mapAria}>
        <g aria-hidden="true" dangerouslySetInnerHTML={{ __html: livingScenery }} />
        <polyline className="city-atlas-route" data-edge points={path} aria-hidden="true" />
        <polyline className="city-atlas-route" points={path} aria-hidden="true" />
        {places.filter(({ id }) => !crowded || id === place.id || id === 'court' || id === 'safari').map((item) => (
          <g key={item.id} className="city-atlas-place" data-place={item.id} role="button" tabIndex={0} aria-label={nameOf(item.id)}
            aria-pressed={item.id === place.id} transform={`translate(${item.mark.x} ${item.mark.y}) scale(${grown.toFixed(2)})`}
            onPointerEnter={() => setHovered(item.id)}
            onPointerLeave={() => setHovered((cur) => (cur === item.id ? null : cur))}
            onClick={() => pick(item.id)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' && event.key !== ' ') return
              event.preventDefault()
              pick(item.id)
            }}>
            <title>{nameOf(item.id)}</title>
            <circle r="34" />
            <g className="city-atlas-art">
              <ellipse cy="12" rx="35" ry="21" />
              <image href={placeItem(item.id)} x="-34" y="-36" width="68" height="68" />
            </g>
          </g>
        ))}
        {finds?.map(({ place: id, face, got, of }) => (
          <g key={id} className="city-atlas-find" data-find={id} transform={`translate(${at(id).mark.x} ${at(id).mark.y - 96 * grown}) scale(${(grown * 2).toFixed(2)})`} aria-hidden="true">
            <circle r="30" />
            <image href={face} x="-26" y="-28" width="52" height="52" />
            <rect x="-24" y="20" width="48" height="24" rx="12" />
            <text y="37">{got}/{of}</text>
          </g>
        ))}
        {goal && <path className="city-atlas-quest" transform={`translate(${goal.mark.x + 24 * grown} ${goal.mark.y - 24 * grown}) scale(${grown.toFixed(2)})`} d="M0-15L4.4-5.3 14.3-4.6 6.8 2.1 9 12.1 0 6.8-9 12.1-6.8 2.1-14.3-4.6-4.4-5.3Z" aria-hidden="true" />}
        <g className="city-atlas-me" role="img" aria-label={text.gta.playerMarkerAria} transform={`translate(${me.x.toFixed(1)} ${me.y.toFixed(1)}) scale(${grown.toFixed(2)})`}>
          <circle r="24" data-halo />
          <circle r="11" />
        </g>
        {/* Over everything else, and held inside the sheet. */}
        <text className="city-atlas-name" x="0" y="0" transform={`translate(${labelX.toFixed(1)} ${labelY.toFixed(1)}) scale(${grown.toFixed(2)})`} textAnchor="middle" aria-hidden="true">{shortName(labelPlace.id)}</text>
      </svg>
      <SheetZoom whole={crowded} home={home} zoom={zoom} text={text} />
      </div>
      {!quick && <div className="city-atlas-side">
      <div className="city-atlas-card">
        <img src={placeItem(place.id)} width="64" height="64" alt="" />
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
      </div>}
    </div>
  )
}
