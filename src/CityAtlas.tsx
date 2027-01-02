// The city map in the Menu sheet: the real ground from above, a small 3D item where every
// place stands, and one arrow that walks you there by the road it shows. Only the
// place picked is named.
import { useMemo, useState, type KeyboardEvent } from 'react'
import { cityMapDistance } from './cityMap'
import { groceryItems, itemName, phoMenu } from './cityGame'
import { placeItem } from './cityPlaceArt'
import { cityView, cityWindow, islandView, nearestPlace, onSheet, placePoint, places, sheetSize, streetWay, viewHeight, type PlaceId } from './cityPlaces'
import { islandScenery, landAnimals, landShapes, livingScenery, stillScenery } from './cityScenery'
import type { FriendId } from './friends'
import { friendPictures } from './friendPictures'
import type { Copy } from './i18n'
import { leaveLand, onSafari, safariGateX, type HabitatId } from './safariLand'
import { animalPictures } from './safariPictures'
import { SheetZoom, useSheetView, wideFrom } from './sheetView'
import { cityZones, type CityStop, type Point } from './walkmap'

// What the stalls and shops sell, listed when their place is tapped.
const at = (id: PlaceId) => places.find((place) => place.id === id)!

/** Friends waiting at a place, shown over it: a face and how many of them are made. */
export type Find = { place: PlaceId; face: string; got: number; of: number }

export function CityAtlas({ player, onGo, onCourt, onShip, onFish, text, finds, start, quick, lands, onLand }: {
  player: Point
  onGo: (place: CityStop | 'gate') => void
  onCourt: () => void
  onShip: () => void
  onFish: () => void
  text: Copy
  finds?: readonly Find[]
  start?: PlaceId
  /** A tap on a place goes there at once: no card, no go button, no list under the map. */
  quick?: boolean
  /** Who is still to be befriended in each land of the safari. */
  lands?: Partial<Record<HabitatId, FriendId>>
  /** A tap on a land of the safari, and whoever is looked for there. */
  onLand?: (land: HabitatId, friend?: FriendId) => void
}) {
  const [here] = useState(() => nearestPlace(player))
  const [picked, setPicked] = useState<PlaceId>(start ?? here.id)
  const [hovered, setHovered] = useState<PlaceId | null>(null)
  // The list under the map waits for a tap, then shows only what that place holds.
  const [opened, setOpened] = useState(false)
  const pick = (id: PlaceId) => {
    if (quick) return run(id)
    setPicked(id); setOpened(true)
  }
  const nameOf = (id: PlaceId | CityStop) => (
    id === 'court' || id === 'ship' || id === 'fish' || id === 'gate' ? text.city.map.places[id] : text.city.stops[id].label
  )
  // Short enough for one line, the same on the map and on its card.
  const shortName = (id: PlaceId | CityStop) => text.city.map.short[id] ?? nameOf(id)
  const place = at(picked)
  const run = (to: PlaceId | CityStop) => {
    if (to === 'court') onCourt()
    else if (to === 'ship') onShip()
    else if (to === 'fish') onFish()
    else onGo(to)
  }
  const go = () => run(picked)
  const me = onSheet(player)
  const initialView = useMemo(() => (onSafari(player.x, player.z) ? islandView : cityView), [])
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
  const island = useMemo(islandScenery, [])
  const out = player.x < safariGateX
  const back = useMemo(() => (out ? leaveLand(player) : []), [out, player])
  const path = useMemo(() => [...(back.length ? [player, ...back].map(onSheet) : []), ...streetWay(onSheet(back.at(-1) ?? player), place)].map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' '), [player, back, place])
  const to = picked === 'court' || picked === 'ship' || picked === 'fish' || picked === 'gate' ? placePoint(picked) : null
  const distance = to
    ? Math.round(Math.hypot(player.x - to.x, player.z - to.z))
    : cityMapDistance(player, picked as CityStop)
  const xu = (price: number) => `${price} Xu`
  const sold = place.id === 'pho'
    ? phoMenu.map(({ id, price }) => ({ id, stop: 'pho' as CityStop, name: text.city.pho[id].name, note: xu(price) }))
    : place.id === 'grocery'
      ? groceryItems.map((item) => ({ id: item.id, stop: place.id as CityStop, name: itemName(item, text), note: xu(item.price) }))
      : []
  const rows = [
    ...(place.inside ?? []).map((stop) => ({ id: stop, stop, name: nameOf(stop), note: text.city.map.metres(cityMapDistance(player, stop)) })),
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
        {landAnimals.map(({ land, animal, x, y }) => {
          const friend = lands?.[land], go = onLand && (() => onLand(land, friend)), name = text.city.safari.lands[land]
          return (
            <g key={land} className="city-atlas-land" data-land={land} data-friend={friend} {...go && {
              role: 'button', tabIndex: 0, 'aria-label': friend ? `${name}, ${text.friends.befriend}` : name, onClick: go,
              onKeyDown: (event: KeyboardEvent) => {
                if (event.key !== 'Enter' && event.key !== ' ') return
                event.preventDefault()
                go()
              },
            }}>
              <title>{name}</title>
              <polygon points={landShapes[land]} />
              <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
                {friend && <circle r="52" />}
                <image href={friend ? friendPictures[friend] : animalPictures[animal]} x="-48" y="-48" width="96" height="96" />
                {friend && <path transform="translate(14 -68) scale(2)" d="M12 20C6 15.5 3 12.5 3 9a4.5 4.5 0 0 1 9-1.5A4.5 4.5 0 0 1 21 9c0 3.5-3 6.5-9 11Z" />}
              </g>
            </g>
          )
        })}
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
          <strong>{shortName(picked)}</strong>
          <span>{text.city.map.metres(distance)}</span>
        </div>
        <button type="button" className="city-atlas-go" aria-label={text.gta.waypointCta} onClick={go}>
          <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12h15M13 5l7 7-7 7" /></svg>
        </button>
      </div>
      {opened && rows.length > 0 && (
        <div className="city-map-rows" role="group" aria-label={nameOf(place.id)}>
          {rows.map((row) => (
            <button key={row.id} type="button" className="city-map-row" onClick={() => onGo(row.stop)}>
              <span className="city-zone-dot" data-zone={cityZones[row.stop]} aria-hidden="true" />
              <span className="city-map-name">{row.name}</span>
              <span className="city-map-sub">{row.note}</span>
            </button>
          ))}
        </div>
      )}
      </div>}
    </div>
  )
}
