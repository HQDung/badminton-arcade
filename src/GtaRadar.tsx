import { lead } from './otherMaps'
import { useEffect, useId, useMemo, useState, useSyncExternalStore } from 'react'
import { questSteps, stampIds, type QuestState, type StampBook } from './cityGame'
import { questTargetStop } from './cityMap'
import { placeInk } from './cityPlaceArt'
import { places } from './cityPlaces'
import { cityGround, type Ground, type GroundKind } from './cityGround'
import { overPlaces, overWay } from './overMap'
import { seatColors } from './games/zombie-door/gameplay/houseProtocol'
import { allWays, areas, blocksOf, brokenNow, floodNow, hallWalls, ruinBox, cart, emptyHouses, gardenWalls, house, houseWalls, layouts, mapNow, nestSpots, onOtherSide, otherGate, otherX, shops, shutNow, street, type MapId, type OpenMap } from './otherSide'
import { ruins } from './brokenGarden'
import { holes } from './games/zombie-door/gameplay/holes'
import { damFoot, floodEnds, mounds, moundWide } from './flood'
import { blockBox } from './shutWays'
import type { Rect } from './walkmap'
import {
  cityStopPoint,
  resolveCityGpsRoute,
  playerHeadingDeg,
  projectGrandPrixTrack,
  projectNextRaceTurn,
  projectRadarEdgeMarker,
  projectRadarPoint,
  projectRacerProgress,
  radarNorthMarker,
  radarPlayerChevronDeg,
  radarWorldRotationDeg,
  type RadarPose,
} from './gtaMap'
import type { Copy } from './i18n'
import { trackPathFor, type RaceTrackId } from './games/wheelchair-race/track/tracks'
import { RACER_PROFILES } from './games/wheelchair-race'
import type { HouseStore } from './games/zombie-door'
import type { Point } from './walkmap'

// A round dial; the race track is drawn a little smaller so its corners stay inside.
const RADAR_W = 92
const RADAR_H = 92
const TRACK_SIZE = 74
const TRACK_INSET = (RADAR_W - TRACK_SIZE) / 2
const EXPANDED_W = 190
const EXPANDED_H = 118
const COMPACT_SCALE = 1.4
const EXPANDED_SCALE = 1.05

function angleDiffDeg(a: number, b: number): number {
  const diff = Math.abs(playerHeadingDeg(a) - playerHeadingDeg(b))
  return Math.min(diff, 360 - diff)
}

// The same ground, lots and living sea as the city map, drawn small.
const groundTint: Record<GroundKind, string> = {
  paving: '#e3dad4', street: '#6a6470', play: '#f6cdbf', shopping: '#f6dfa6', care: '#d9cdf0', living: '#c6d5f2', seaside: '#b4dba0', beach: '#f7e4b4', free: '#eee8e2',
  grass: '#a5d391', water: '#63c3d1', deck: '#c49a70',
  night: '#3d6153', nightWalk: '#86988c', thicket: '#27463c', arena: '#dd7a63', stands: '#fbf6f0', building: '#cbbfb8', home: '#d98a78',
  house: '#c98c78', roof: '#c98c78', shop: '#cf9a5c', ship: '#c79a6c', stone: '#9fb0a6', stage: '#e879b8',
  safari: '#e8cf94', habitat: '#8fae5a', creek: '#63c3d1', track: '#a9714a',
}
const radarPolygon = ({ kind, shape, color }: Ground, paint = `fill="${color ?? groundTint[kind]}"`) => `<polygon points="${shape.map(({ x, z }) => `${x.toFixed(1)},${z.toFixed(1)}`).join(' ')}" ${paint}/>`
const shore = cityGround.filter(({ kind }) => kind === 'paving' || kind === 'night' || kind === 'safari')
const radarBoat = (x: number, z: number, sail: string, late: number) => `<g transform="translate(${x} ${z})"><g class="gta-radar-sail" style="animation-delay:-${late}s"><path d="M-7 3Q-14 5-18 9M-7-3Q-14-5-18-9" fill="none" stroke="#fff" stroke-width=".8" opacity=".6"/><path d="M-7-3H4L9 0 4 3H-7Z" fill="#fff8ea" stroke="#7a4a2c" stroke-width=".8"/><path d="M-3-2.2L3 0-3 2.2Z" fill="${sail}"/></g></g>`
const radarFish = (x: number, z: number, color: string, late: number) => `<g transform="translate(${x} ${z})"><g class="gta-radar-fish" style="animation-delay:-${late}s"><path d="M5 0Q1-3.4-3 0-0.0 3.4 5 0Z" fill="${color}"/><path d="M-2 0L-6-2.4V2.4Z" fill="${color}"/></g></g>`
const radarWave = (x: number, z: number, late: number) => `<path class="gta-radar-wave" style="animation-delay:-${late}s" d="M${x} ${z}q2.5-3 5 0t5 0" fill="none" stroke="#fff" stroke-width="1"/>`
// Built once: the group is moved as a whole, so its animations never restart.
const radarWorld = shore.map((piece) => radarPolygon(piece, 'fill="#8fe6df" stroke="#8fe6df" stroke-width="11" stroke-linejoin="round" opacity=".55"')).join('')
  + shore.map((piece) => radarPolygon(piece, 'fill="#fff" stroke="#fff" stroke-width="3" stroke-linejoin="round"')).join('')
  + cityGround.map((piece) => radarPolygon(piece)).join('')
  + ([[-28, 60], [-10, 58], [20, 56], [-28, -8], [-60, -24], [-80, -40], [-95, -20], [-45, -45], [-60, 92], [-100, 92], [-140, 94], [-184, 60], [-186, 10], [-186, -40], [46, 10], [44, 50], [-31, 14], [-30, 46]] as const).map(([x, z], i) => radarWave(x, z, (i * 0.7) % 4)).join('')
  + radarBoat(-30, 74, '#e0573f', 0) + radarBoat(-70, -30, '#f0b840', 5)
  + radarFish(-30.5, 18, '#ffb27a', 0) + radarFish(-50, -18, '#ffb27a', 1) + radarFish(-60, 86, '#ffe08a', 2)

const radarWorldMarkup = { __html: radarWorld }

// The other side of the old gate: the garden, the street, the house and its walls.
const plate = (r: Rect, fill: string) => `<rect x="${r.x0.toFixed(1)}" y="${r.z0.toFixed(1)}" width="${(r.x1 - r.x0).toFixed(1)}" height="${(r.z1 - r.z0).toFixed(1)}" rx=".4" fill="${fill}"/>`
const overLine = (way: readonly Point[]) => `<polyline points="${way.map(({ x, z }) => `${x},${z}`).join(' ')}" fill="none" stroke="#7d8784" stroke-width="2.4" stroke-linejoin="round"/>`
const landSheet = (map: OpenMap, earth: string) => {
  const { water, things, nests } = layouts[map]
  return { __html: plate({ x0: otherX - 90, x1: otherX + 90, z0: -120, z1: 40 }, earth) + water.map((r) => plate(r, '#4f97a6')).join('') + allWays(map).map((w) => [lead(w), ...w]).map(overLine).join('')
    + things.map(({ x, z, half, kind }) => plate({ x0: x - half - 0.4, x1: x + half + 0.4, z0: z - half - 0.4, z1: z + half + 0.4 }, kind === 'grave' ? '#8a8494' : kind === 'rock' ? '#9a9486' : '#2f5f3a')).join('')
    + nests.map(({ x, z }) => plate({ x0: x - 1.6, x1: x + 1.6, z0: z - 1.6, z1: z + 1.6 }, '#6d3f5f')).join('') }
}
const overWorldMarkup = { 0: landSheet(0, '#5c8a56'), 1: { __html: plate({ x0: otherX - 90, x1: otherX + 90, z0: -120, z1: 40 }, '#3f5a52') + plate(street, '#7d8784') + allWays(1).map(overLine).join('')
  + emptyHouses.map(({ x, z }) => plate({ x0: x - 3.8, x1: x + 3.8, z0: z - 3.8, z1: z + 3.8 }, '#5d6b6b')).join('')
  + gardenWalls.map(({ x, z, long, turned }) => plate(turned ? { x0: x - 0.4, x1: x + 0.4, z0: z - long / 2, z1: z + long / 2 } : { x0: x - long / 2, x1: x + long / 2, z0: z - 0.4, z1: z + 0.4 }, '#a7a294')).join('')
  + plate(house.outer, '#e3c79a') + houseWalls.map((r) => plate(r, '#7d4a40')).join('') },
  2: { __html: plate({ x0: otherX - 90, x1: otherX + 90, z0: -120, z1: 40 }, '#7a4f4c') + plate({ x0: otherX - 38, x1: otherX + 38, z0: -78, z1: 1.8 }, '#cdb08c') + allWays(2).map(overLine).join('') + shops.map((r) => plate(r, '#a85c4c')).join('') + plate(cart, '#c8453c') }, 3: landSheet(3, '#4f7f4a'), 4: landSheet(4, '#39414f'), 5: landSheet(5, '#a98450'), 6: landSheet(6, '#6f9a3f'), 7: landSheet(7, '#9a7458'), 8: landSheet(8, '#688060'), 9: landSheet(9, '#c9a45e'), 10: landSheet(10, '#6f9450'), 11: landSheet(11, '#46704a') }

const drawnRadar = new Map<string, { __html: string }>()
/** The first map in ruins. */
const brokenRadar = { __html: plate({ x0: otherX - 90, x1: otherX + 90, z0: -120, z1: 40 }, '#3f5a52') + plate(street, '#7d8784') + emptyHouses.map(({ x, z }) => plate({ x0: x - 3.8, x1: x + 3.8, z0: z - 3.8, z1: z + 3.8 }, '#5d6b6b')).join('')
  + plate(house.outer, '#8f7d62') + plate(house.rooms[0], '#e3c79a') + hallWalls.map((r) => plate(r, '#7d4a40')).join('') + ruins.map((ruin) => plate(ruinBox(ruin), ruin.kind === 'roof' ? '#7d4a40' : '#a7a294')).join('') }
/** The three every map has; the further ones are drawn only for the people who hold them. */
const ownWays = [0, 1, 2]
/** The ground over there with only those `ways` that a level comes by: they are the only lines on it, in their order. */
function overMarkup(map: MapId, ways: readonly number[] = ownWays) {
  if (brokenNow()) return brokenRadar
  const shut = shutNow(), key = `${map} ${ways.join()} ${shut.join()}`
  let known = drawnRadar.get(key), way = 0
  if (!known) drawnRadar.set(key, known = { __html: overWorldMarkup[map].__html.replace(/<polyline[^>]*>/g, (line) => ways.includes(way++) ? line : '')
    + (map === 5 ? nestSpots.filter((_, i) => i > 2 && ways.includes(i)).map(({ x, z }) => plate({ x0: x - 1.6, x1: x + 1.6, z0: z - 1.6, z1: z + 1.6 }, '#6d3f5f')).join('') : '')
    + blocksOf(map).filter((block) => shut.includes(block.way)).map((block) => plate(blockBox(block), block.long === undefined ? '#2f5f3a' : block.kind === 'bed' ? '#7f9a5a' : '#a7a294')).join('') })
  return known
}

const radarGround = { 0: '#5c8a56', 1: '#2b4c48', 2: '#6a4444', 3: '#4f7f4a', 4: '#39414f', 5: '#a98450', 6: '#6f9a3f', 7: '#9a7458', 8: '#688060', 9: '#b8955a', 10: '#7d8a48', 11: '#3c6040' }

/** The six places one holds over there: a warm lamp, or none and the ground gone dark once zombies have it. */
function PlacesToHold({ dark, places, size }: { dark: readonly number[] | undefined; places: readonly number[] | undefined; size: number }) {
  return <>{areas.map(({ id, lamp, land: [r] }, i) => {
    if (places?.includes(i) === false) return null
    const lit = !dark?.includes(i)
    return (
      <g key={id} data-place={id} data-lit={lit || undefined}>
        <rect x={r.x0} y={r.z0} width={r.x1 - r.x0} height={r.z1 - r.z0} fill={lit ? '#ffd58a' : '#1c1230'} fillOpacity={lit ? 0.14 : 0.72} />
        <circle cx={lamp.x} cy={lamp.z} r={size} fill={lit ? '#ffd58a' : '#e2573f'} stroke="#fff" strokeWidth={size * 0.35} />
      </g>
    )
  })}</>
}

/** The water of the burst dam so far, the ground it takes next once that is told, and the mounds that stay dry. */
function Flood({ risen, soon }: { risen: number; soon: boolean }) {
  const from = risen ? floodEnds[risen - 1] : damFoot, next = floodEnds[risen]
  return (
    <g data-flood={risen}>
      {risen > 0 && <rect x={otherX - 38} y={damFoot} width={76} height={from - damFoot} fill="#5fb0c0" />}
      {next !== undefined && <rect x={otherX - 38} y={from} width={76} height={next - from} fill="#c9f6ff" fillOpacity={soon ? 0.5 : 0.14} />}
      {mounds.map(({ x, z }) => <circle key={x} cx={x} cy={z} r={moundWide} fill="#6f9f58" stroke="#d6c08a" strokeWidth={0.6} />)}
    </g>
  )
}

const hearNothing = () => () => {}
const nothing = () => null

export function GtaCityRadar({
  getPose,
  quest,
  stamps,
  gpsTarget = null,
  getTripWaypoints,
  expanded = false,
  onToggleExpand,
  onOpenMap,
  haunted = false,
  getBlip,
  house: fight,
  getCrew,
  text,
}: {
  getPose: () => RadarPose
  quest: QuestState
  stamps: StampBook
  gpsTarget?: Point | null
  getTripWaypoints?: () => readonly Point[]
  expanded?: boolean
  onToggleExpand?: () => void
  onOpenMap: () => void
  /** In the cemetery the radar shows only the visitor, and what is near them. */
  haunted?: boolean
  /** Something close by, in metres from the visitor; drawn as a red dot. */
  getBlip?: () => Point | null
  /** How the fight over there stands, for its places on the radar. */
  house?: HouseStore
  /** The others of a room, over there. */
  getCrew?: () => readonly { seat: number; x: number; z: number }[] | undefined
  text: Copy
}) {
  const [crew, setCrew] = useState<readonly { seat: number; x: number; z: number }[]>()
  useEffect(() => {
    if (!getCrew) { setCrew(undefined); return }
    const id = window.setInterval(() => setCrew(getCrew()), 160)
    return () => window.clearInterval(id)
  }, [getCrew])
  const [blip, setBlip] = useState<Point | null>(null)
  const stands = useSyncExternalStore(fight?.subscribe ?? hearNothing, fight?.get ?? nothing)
  useEffect(() => {
    if (!haunted || !getBlip) { setBlip(null); return }
    const id = window.setInterval(() => {
      const next = getBlip()
      setBlip((prev) => prev?.x === next?.x && prev?.z === next?.z ? prev : next)
    }, 120)
    return () => window.clearInterval(id)
  }, [haunted, getBlip])
  const [pose, setPose] = useState<RadarPose>(() => getPose())
  const fovGradId = useId()

  useEffect(() => {
    const id = window.setInterval(() => {
      const next = getPose()
      setPose((prev) => {
        const moved = Math.hypot(next.x - prev.x, next.z - prev.z)
        const turnedBody = angleDiffDeg(next.yaw, prev.yaw)
        const turnedCam = angleDiffDeg(next.cameraYaw, prev.cameraYaw)
        if (moved < 0.2 && turnedBody < 3.5 && turnedCam < 2.5) return prev
        return { x: next.x, z: next.z, yaw: next.yaw, cameraYaw: next.cameraYaw }
      })
    }, 160)
    return () => window.clearInterval(id)
  }, [getPose])

  const w = expanded ? EXPANDED_W : RADAR_W
  const h = expanded ? EXPANDED_H : RADAR_H
  const cx = w / 2
  const cy = h / 2
  const scale = expanded ? EXPANDED_SCALE : COMPACT_SCALE
  const over = onOtherSide(pose.x)
  const targetStop = over ? null : questTargetStop(quest)
  // Over there nothing calls one anywhere.
  const routeGoal = over ? null : gpsTarget ?? (targetStop ? cityStopPoint(targetStop) : null)
  const isTripRoute = !over && gpsTarget !== null

  const liveTripWaypoints = isTripRoute ? getTripWaypoints?.() : undefined
  const qx = Math.round(pose.x * 2)
  const qz = Math.round(pose.z * 2)
  const gx = routeGoal ? routeGoal.x : Number.NaN
  const gz = routeGoal ? routeGoal.z : Number.NaN
  const cachedRoute = useMemo(() => {
    if (!routeGoal || over) return null
    return resolveCityGpsRoute({ x: qx * 0.5, z: qz * 0.5 }, routeGoal)
  }, [qx, qz, gx, gz, over])
  const gpsPath = routeGoal
    ? liveTripWaypoints && liveTripWaypoints.length > 0
      ? [pose, ...liveTripWaypoints]
      : cachedRoute
    : null
  const gpsPoints = gpsPath
    ? gpsPath.map((pt) => `${pt.x.toFixed(1)},${pt.z.toFixed(1)}`).join(' ')
    : ''

  const questRatio = quest.done ? 1 : Math.min(1, quest.step / Math.max(1, questSteps.length))
  const stampRatio = Math.min(1, stamps.collected.length / Math.max(1, stampIds.length))
  const worldDeg = radarWorldRotationDeg(pose.cameraYaw)
  const chevronDeg = radarPlayerChevronDeg(pose.yaw, pose.cameraYaw)
  const north = radarNorthMarker(pose.cameraYaw, w, h, 8)
  // Name the place the visitor is standing at, so close landmarks read on the radar.
  const nearPlace = (() => {
    let best: { label: string; x: number; y: number; distance: number } | undefined
    for (const place of places) {
      const distance = Math.hypot(place.at.x - pose.x, place.at.z - pose.z)
      if (distance > 16 || (best && distance >= best.distance)) continue
      const label = place.id === 'court' || place.id === 'ship' || place.id === 'fish' || place.id === 'gate'
        ? text.city.map.places[place.id]
        : text.city.stops[place.id].label
      const at = projectRadarPoint(place.at, pose, pose.cameraYaw, w, h, scale)
      best = {
        label,
        x: Math.max(34, Math.min(w - 34, at.x)),
        y: Math.max(12, Math.min(h - 8, at.y - 9)),
        distance,
      }
    }
    return best
  })()
  const worldTransform = `translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${worldDeg.toFixed(1)}) scale(${scale}) translate(${(-pose.x).toFixed(2)} ${(-pose.z).toFixed(2)})`

  const goalBlip = routeGoal
    ? (() => {
        const projected = projectRadarPoint(routeGoal, pose, pose.cameraYaw, w, h, scale)
        const inset = 6
        const reach = Math.hypot(projected.x - cx, projected.y - cy)
        const rim = cx - inset
        const inside = expanded
          ? projected.x >= inset && projected.x <= w - inset && projected.y >= inset && projected.y <= h - inset
          : reach <= rim
        const pt = inside
          ? projected
          : expanded ? projectRadarEdgeMarker(projected.x - cx, projected.y - cy, w, h, inset)
            : { x: cx + (projected.x - cx) * rim / reach, y: cy + (projected.y - cy) * rim / reach }
        return { x: pt.x, y: pt.y, clamped: !inside }
      })()
    : null

  const coneRadius = expanded ? 40 : 29
  const coneHalfX = Math.sin((31 * Math.PI) / 180) * coneRadius
  const coneTopY = Math.cos((31 * Math.PI) / 180) * coneRadius

  return (
    <div className="gta-radar gta-radar-city" data-expanded={expanded || undefined}>
      <div className="gta-radar-frame">
        <button
          type="button"
          className="gta-radar-map"
          onClick={onOpenMap}
          aria-label={text.gta.radarAria}
        >
          <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} className="gta-radar-svg" aria-hidden="true">
            <defs>
              <linearGradient id={fovGradId} x1="0" y1="1" x2="0" y2="0">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.34" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
              </linearGradient>
            </defs>
            <rect x="0" y="0" width={w} height={h} fill={over ? radarGround[mapNow()] : "#3ba3bd"} />
            <g className="gta-radar-world" data-world-deg={worldDeg.toFixed(1)} transform={worldTransform}>
              <g key={over ? `over ${mapNow()} ${stands?.ways?.join()} ${brokenNow()}` : 'city'} dangerouslySetInnerHTML={over ? overMarkup(mapNow(), stands?.ways) : radarWorldMarkup} />
              {over && floodNow() >= 0 && <Flood risen={floodNow()} soon={(stands?.risesIn ?? 0) > 0} />}
              {gpsPoints && (
                <g className="gta-radar-gps">
                  <polyline
                    points={gpsPoints}
                    fill="none"
                    stroke="#1c0a2e"
                    strokeWidth={4.2 / scale}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <polyline
                    points={gpsPoints}
                    fill="none"
                    stroke="#b85cff"
                    strokeWidth={2.3 / scale}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              )}
              {over && fight && <PlacesToHold places={stands?.places} dark={stands?.dark} size={2.1 / scale} />}
              {over && stands?.holes && holes.map(({ x, z }, i) => <circle key={i} data-hole={stands.opening === i || undefined} cx={x} cy={z} r={(stands.opening === i ? 2.6 : 1.6) / scale} fill={stands.opening === i ? '#c6ff5a' : '#241820'} />)}
              {over && <path transform={`translate(${otherGate.x} ${otherGate.z}) scale(${-0.4 / scale})`} d="M0-12l11 3V0c0 7-4 11-11 13C-7 11-11 7-11 0v-9z" fill="#ef4b3a" stroke="#fff" strokeWidth="2.5" />}
              {places.map(({ id, at }) => (
                <circle key={id} cx={at.x} cy={at.z} r={3.1 / scale} fill={placeInk[id]} stroke="#fff" strokeWidth={1.1 / scale} />
              ))}
            </g>

            {/* Camera field-of-view cone pointing straight ahead (up) */}
            <path
              className="gta-radar-fov"
              d={`M ${cx.toFixed(1)} ${cy.toFixed(1)} L ${(cx - coneHalfX).toFixed(1)} ${(cy - coneTopY).toFixed(1)} A ${coneRadius} ${coneRadius} 0 0 1 ${(cx + coneHalfX).toFixed(1)} ${(cy - coneTopY).toFixed(1)} Z`}
              fill={`url(#${fovGradId})`}
            />

            {nearPlace && (
              <text className="gta-radar-place-name" x={nearPlace.x.toFixed(1)} y={nearPlace.y.toFixed(1)}
                textAnchor="middle" fontSize="7.5" fontWeight="800" fill="#ffffff" stroke="#080b10"
                strokeWidth="2" paintOrder="stroke" pointerEvents="none">{nearPlace.label}</text>
            )}

            {goalBlip && (
              <g className="gta-radar-goal" data-clamped={goalBlip.clamped || undefined}>
                <circle
                  cx={goalBlip.x}
                  cy={goalBlip.y}
                  r="5.5"
                  fill={isTripRoute ? 'rgba(184, 92, 255, 0.34)' : 'rgba(240, 192, 72, 0.30)'}
                />
                <circle
                  cx={goalBlip.x}
                  cy={goalBlip.y}
                  r="2.9"
                  fill={isTripRoute ? '#c97dff' : '#f0c048'}
                  stroke="#090d12"
                  strokeWidth="0.85"
                />
              </g>
            )}

            {over && crew?.map(({ seat, x, z }) => {
              const at = projectRadarPoint({ x, z }, pose, pose.cameraYaw, w, h, scale), pull = expanded ? 1 : Math.min(1, (cx - 7) / Math.max(1, Math.hypot(at.x - cx, at.y - cy)))
              return <circle key={seat} data-crew={seat} cx={Math.max(6, Math.min(w - 6, cx + (at.x - cx) * pull))} cy={Math.max(6, Math.min(h - 6, cy + (at.y - cy) * pull))} r="4" fill={seatColors[seat]} stroke="#fff" strokeWidth="1.2" />
            })}
            {blip && (() => {
              const at = projectRadarPoint({ x: pose.x + blip.x, z: pose.z + blip.z }, pose, pose.cameraYaw, w, h, scale)
              const pull = expanded ? 1 : Math.min(1, (cx - 7) / Math.max(1, Math.hypot(at.x - cx, at.y - cy)))
              const x = Math.max(6, Math.min(w - 6, cx + (at.x - cx) * pull))
              const y = Math.max(6, Math.min(h - 6, cy + (at.y - cy) * pull))
              return <circle className="gta-radar-blip" cx={x} cy={y} r="4.500" fill="#ff5a4a" stroke="#fff" strokeWidth="1.200" />
            })()}

            {/* Rotating North compass badge pinned to the radar perimeter */}
            <g className="gta-radar-north" transform={`translate(${north.x.toFixed(1)}, ${north.y.toFixed(1)})`}>
              <circle cx="0" cy="0" r="6" fill="rgba(8, 11, 16, 0.88)" stroke="rgba(255, 255, 255, 0.35)" strokeWidth="0.8" />
              <text x="0" y="3" textAnchor="middle" fill="#ffffff" fontSize="8" fontWeight="900">
                {text.gta.northShort}
              </text>
            </g>

            {/* Centered player arrow relative to camera heading */}
            <g
              className="gta-radar-player"
              transform={`translate(${cx.toFixed(1)}, ${cy.toFixed(1)}) rotate(${chevronDeg.toFixed(1)})`}
            >
              <polygon points="0,-5.5 4,4.2 0,2.2 -4,4.2" fill="#ffffff" stroke="#080b10" strokeWidth="1" />
            </g>
          </svg>
          <span className="gta-radar-tag">{text.gta.mapTag}</span>
        </button>
        {onToggleExpand && (
          <button
            type="button"
            className="gta-radar-zoom"
            onClick={onToggleExpand}
            aria-pressed={expanded}
            aria-label={expanded ? text.gta.radarShrinkAria : text.gta.radarExpandAria}
          >
            <span aria-hidden="true">{expanded ? '−' : '+'}</span>
          </button>
        )}
      </div>
      <div className="gta-radar-bars" aria-hidden="true">
        <span className="gta-bar-track">
          <span className="gta-bar-fill gta-bar-green" style={{ width: `${Math.round(questRatio * 100)}%` }} />
        </span>
        <span className="gta-bar-track">
          <span className="gta-bar-fill gta-bar-gold" style={{ width: `${Math.round(stampRatio * 100)}%` }} />
        </span>
      </div>
    </div>
  )
}

export function GtaRaceRadar({
  progress,
  laps,
  total,
  playerColor,
  text,
  trackId = 'city',
}: {
  progress: readonly number[]
  laps: number
  total: number
  playerColor: string
  text: Copy
  trackId?: RaceTrackId
}) {
  const track = useMemo(() => projectGrandPrixTrack(TRACK_SIZE, TRACK_SIZE, trackId), [trackId])
  const path = useMemo(() => trackPathFor(trackId), [trackId])
  const playerProgress = progress[0] ?? 0
  const playerPose = projectRacerProgress(playerProgress, TRACK_SIZE, TRACK_SIZE, laps, trackId)
  const ahead = projectNextRaceTurn(playerProgress, TRACK_SIZE, TRACK_SIZE, laps, path)

  return (
    <svg viewBox={`0 0 ${RADAR_W} ${RADAR_H}`} className="race-track-ribbon" role="img" aria-label={text.gta.trackRadarAria}>
      <g transform={`translate(${TRACK_INSET} ${TRACK_INSET})`}>
        <polygon points={track.points} fill="none" stroke="#0b1324" strokeWidth="5.2" strokeLinejoin="round" />
        <polygon points={track.points} fill="none" stroke="#eef5ff" strokeWidth="2.3" strokeLinejoin="round" />
        <g transform={`translate(${track.start.x.toFixed(1)}, ${track.start.y.toFixed(1)}) rotate(${track.start.angleDeg.toFixed(1)})`}>
          <line x1="-3.8" y1="0" x2="3.8" y2="0" stroke="#ffd45c" strokeWidth="1.9" />
        </g>
        {progress.slice(1, total).map((p, idx) => {
          const i = idx + 1
          const rp = projectRacerProgress(p, TRACK_SIZE, TRACK_SIZE, laps, trackId)
          return (
            <circle
              key={i}
              cx={rp.x}
              cy={rp.y}
              r="2.4"
              fill={RACER_PROFILES[i]?.jersey ?? '#e05252'}
              stroke="#080b10"
              strokeWidth="0.65"
            />
          )
        })}
        <circle cx={playerPose.x} cy={playerPose.y} r="3.7" fill={playerColor} stroke="#0b1324" strokeWidth="1" />
        {ahead && (
          <path d="M-2.8 1.8 0 -2.8 2.8 1.8" fill="none" stroke="#ffd45c" strokeWidth="1.8" strokeLinecap="round"
            transform={`translate(${ahead.x}, ${ahead.y}) rotate(${ahead.angleDeg})`} />
        )}
      </g>
    </svg>
  )
}
