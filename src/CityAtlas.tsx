// The city map in the Menu sheet: the real ground from above, a small 3D item where every
// place stands, and one arrow that walks you there by the road it shows. Only the
// place picked is named.
import { useEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent } from 'react'
import { cityMapDistance, questMarks, questTargetStop } from './cityMap'
import { groceryItems, itemName, phoMenu, type QuestState } from './cityGame'
import { CheckIcon, PlayIcon } from './icons'
import { placeItem } from './cityPlaceArt'
import { cityView, nearestPlace, onSheet, placeOfStop, placePoint, places, sheetSize, streetWay, viewHeight, worldView, zoomView, type PlaceId } from './cityPlaces'
import { islandScenery, livingScenery, stillScenery } from './cityScenery'
import type { Copy } from './i18n'
import { metStorageKey, readMet } from './safariKinds'
import { leaveLand, safariGateX } from './safariLand'
import { cityZones, type CityStop, type Point } from './walkmap'

// What the stalls and shops sell, listed when their place is tapped.
const at = (id: PlaceId) => places.find((place) => place.id === id)!

const MapIcon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
)
const loadMet = () => { try { return readMet(localStorage.getItem(metStorageKey)) } catch { return [] } }

// The window on the sheet: one finger or the mouse drags it, two fingers or the
// wheel zoom it. A tap that did not move still reaches the item under it.
// It opens on the city, wherever the visitor is.
function useSheetView() {
  const [view, setView] = useState(cityView)
  const sheet = useRef<HTMLDivElement>(null)
  const fingers = useRef(new Map<number, { x: number; y: number }>())
  const moved = useRef(false)
  useEffect(() => {
    const element = sheet.current
    if (!element) return
    // React listens to the wheel passively, which could not keep the page still.
    const turn = (event: WheelEvent) => {
      event.preventDefault()
      const { left, top, width, height } = element.getBoundingClientRect()
      setView((now) => zoomView(now, Math.exp(Math.max(-60, Math.min(60, event.deltaY)) * 0.004), (event.clientX - left) / width, (event.clientY - top) / height))
    }
    element.addEventListener('wheel', turn, { passive: false })
    return () => element.removeEventListener('wheel', turn)
  }, [])
  const release = (event: PointerEvent) => { fingers.current.delete(event.pointerId) }
  const steer = {
    onPointerDown: (event: PointerEvent) => {
      if (event.target instanceof Element && event.target.closest('.city-atlas-zoom')) return
      if (fingers.current.size === 0) moved.current = false
      fingers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    },
    onPointerMove: (event: PointerEvent) => {
      const list = fingers.current
      const was = list.get(event.pointerId)
      const frame = sheet.current?.getBoundingClientRect()
      if (!was || !frame) return
      const now = { x: event.clientX, y: event.clientY }
      if (!moved.current && list.size === 1 && Math.hypot(now.x - was.x, now.y - was.y) < 7) return
      if (!moved.current) sheet.current?.setPointerCapture?.(event.pointerId)
      moved.current = true
      const other = [...list].find(([id]) => id !== event.pointerId)?.[1]
      list.set(event.pointerId, now)
      const share = other ? 0.5 : 1
      const k = other ? Math.hypot(was.x - other.x, was.y - other.y) / Math.max(20, Math.hypot(now.x - other.x, now.y - other.y)) : 1
      const middle = other ? { x: (now.x + other.x) / 2, y: (now.y + other.y) / 2 } : now
      setView((last) => {
        const px = last.w / frame.width
        const slid = { ...last, x: last.x - (now.x - was.x) * px * share, y: last.y - (now.y - was.y) * px * share }
        return zoomView(slid, k, (middle.x - frame.left) / frame.width, (middle.y - frame.top) / frame.height)
      })
    },
    onPointerUp: release,
    onPointerCancel: release,
    onClickCapture: (event: MouseEvent) => {
      if (!moved.current || (event.target instanceof Element && event.target.closest('.city-atlas-zoom'))) return
      event.stopPropagation()
      moved.current = false
    },
  }
  return {
    view, sheet, steer,
    box: [view.x, view.y, view.w, viewHeight(view)].map((v) => v.toFixed(1)).join(' '),
    zoom: (k: number) => setView((now) => zoomView(now, k)),
    // The whole world, and back to the city.
    home: () => setView((now) => (now.w > cityView.w * wideFrom ? cityView : worldView())),
  }
}

// From so many times the city's view on it is the whole world: places would pile up.
const wideFrom = 1.2

export function CityAtlas({ player, quest, onGo, onCourt, onShip, onFish, text }: {
  player: Point
  quest: QuestState
  onGo: (place: CityStop | 'gate') => void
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
    id === 'court' || id === 'ship' || id === 'fish' || id === 'gate' ? text.city.map.places[id] : text.city.stops[id].label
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
  const { view, box, sheet, steer, zoom, home } = useSheetView()
  // Items and the visitor keep their size on screen once more than the city shows.
  const grown = Math.max(1, view.w / cityView.w)
  const crowded = grown > wideFrom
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
            onClick={() => pick(item.id)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' && event.key !== ' ') return
              event.preventDefault()
              pick(item.id)
            }}>
            <circle r="34" />
            <g className="city-atlas-art">
              <ellipse cy="12" rx="35" ry="21" />
              <image href={placeItem(item.id)} x="-34" y="-36" width="68" height="68" />
            </g>
          </g>
        ))}
        {goal && <path className="city-atlas-quest" transform={`translate(${goal.mark.x + 24 * grown} ${goal.mark.y - 24 * grown}) scale(${grown.toFixed(2)})`} d="M0-15L4.4-5.3 14.3-4.6 6.8 2.1 9 12.1 0 6.8-9 12.1-6.8 2.1-14.3-4.6-4.4-5.3Z" aria-hidden="true" />}
        <g className="city-atlas-me" role="img" aria-label={text.gta.playerMarkerAria} transform={`translate(${me.x.toFixed(1)} ${me.y.toFixed(1)}) scale(${grown.toFixed(2)})`}>
          <circle r="24" data-halo />
          <circle r="11" />
        </g>
        {/* Over everything else, and held inside the sheet. */}
        <text className="city-atlas-name" x="0" y="0" transform={`translate(${crowded ? place.mark.x + 60 * grown : Math.min(sheetSize.w - 90, Math.max(90, place.mark.x))} ${place.mark.y + 56 * grown}) scale(${grown.toFixed(2)})`} textAnchor="middle" aria-hidden="true">{shortName(place.id)}</text>
      </svg>
      <div className="city-atlas-zoom">
        <button type="button" aria-label={text.city.map.whole} aria-pressed={crowded} onClick={home}><MapIcon d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" /></button>
        <button type="button" aria-label={text.city.map.closer} onClick={() => zoom(0.6)}><MapIcon d="M12 5v14M5 12h14" /></button>
        <button type="button" aria-label={text.city.map.further} onClick={() => zoom(1 / 0.6)}><MapIcon d="M5 12h14" /></button>
      </div>
      </div>
      <div className="city-atlas-side">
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
      </div>
    </div>
  )
}
