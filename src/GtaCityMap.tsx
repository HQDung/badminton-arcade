import { useMemo, useState } from 'react'
import type { QuestState } from './cityGame'
import { cityMapDistance, questTargetStop, walkPastStops } from './cityMap'
import {
  CITY_ARENA_ELLIPSE,
  CITY_COURT_PIN,
  CITY_FISHING_PIN,
  CITY_MAP_BUILDINGS,
  CITY_MAP_LANDMARKS,
  CITY_MAP_ROADS,
  CITY_STOP_LIST,
  CITY_WORLD_BOUNDS,
  cityStopPoint,
  cityStopZone,
  resolveCityGpsRoute,
  projectCityPoint,
  projectCityRect,
  zoneBlipColor,
} from './gtaMap'
import type { Copy } from './i18n'
import type { CityStop, Point } from './walkmap'

const MAP_W = 300
const MAP_H = 186

export function GtaCityMap({
  player,
  quest,
  onGo,
  onCourt,
  text,
}: {
  player: Point
  quest: QuestState
  onGo: (stop: CityStop) => void
  onCourt: () => void
  text: Copy
}) {
  const targetStop = questTargetStop(quest)
  const [selected, setSelected] = useState<CityStop>(() => targetStop ?? 'pho')

  const spanX = CITY_WORLD_BOUNDS.x1 - CITY_WORLD_BOUNDS.x0
  const spanZ = CITY_WORLD_BOUNDS.z1 - CITY_WORLD_BOUNDS.z0
  const arenaCenter = projectCityPoint({ x: CITY_ARENA_ELLIPSE.x, z: CITY_ARENA_ELLIPSE.z }, MAP_W, MAP_H)
  const arenaRx = (CITY_ARENA_ELLIPSE.rx / spanX) * MAP_W
  const arenaRy = (CITY_ARENA_ELLIPSE.rz / spanZ) * MAP_H
  const arenaInnerRx = (CITY_ARENA_ELLIPSE.innerRx / spanX) * MAP_W
  const arenaInnerRy = (CITY_ARENA_ELLIPSE.innerRz / spanZ) * MAP_H
  const playerPt = projectCityPoint(player, MAP_W, MAP_H)
  const courtPt = projectCityPoint(CITY_COURT_PIN, MAP_W, MAP_H)
  const fishPt = projectCityPoint(CITY_FISHING_PIN, MAP_W, MAP_H)
  const roundedPlayerX = Math.round(player.x)
  const roundedPlayerZ = Math.round(player.z)
  const selectedRoutePoints = useMemo(
    () =>
      resolveCityGpsRoute({ x: roundedPlayerX, z: roundedPlayerZ }, cityStopPoint(selected))
        .map((pt) => {
          const p = projectCityPoint(pt, MAP_W, MAP_H)
          return `${p.x.toFixed(1)},${p.y.toFixed(1)}`
        })
        .join(' '),
    [roundedPlayerX, roundedPlayerZ, selected],
  )
  const selectedDist = cityMapDistance(player, selected)
  const selectedCopy = text.city.stops[selected]
  const selectedWalkPast = walkPastStops.includes(selected)
  const selectedIsQuest = selected === targetStop

  return (
    <div className="gta-full-map">
      <div className="gta-map-canvas">
        <svg
          viewBox={`0 0 ${MAP_W} ${MAP_H}`}
          width="100%"
          height="100%"
          role="img"
          aria-label={text.gta.mapAria}
        >
          <rect x="0" y="0" width={MAP_W} height={MAP_H} fill="#142d41" />
          {CITY_MAP_LANDMARKS.map((rect, i) => {
            const r = projectCityRect(rect, MAP_W, MAP_H)
            return <rect key={`ml-${i}`} x={r.x} y={r.y} width={r.w} height={r.h} fill="#26313c" stroke="#3c4e5f" strokeWidth="0.8" />
          })}
          {CITY_MAP_ROADS.map((rect, i) => {
            const r = projectCityRect(rect, MAP_W, MAP_H)
            return <rect key={`mr-${i}`} x={r.x} y={r.y} width={r.w} height={r.h} fill="#607285" />
          })}
          {CITY_MAP_BUILDINGS.map((rect, i) => {
            const r = projectCityRect(rect, MAP_W, MAP_H)
            return <rect key={`mb-${i}`} x={r.x} y={r.y} width={r.w} height={r.h} fill="#19212a" stroke="#46586a" strokeWidth="0.9" />
          })}
          <ellipse cx={arenaCenter.x} cy={arenaCenter.y} rx={arenaRx} ry={arenaRy} fill="#364656" stroke="#7d94aa" strokeWidth="1.4" />
          <ellipse cx={arenaCenter.x} cy={arenaCenter.y} rx={arenaInnerRx} ry={arenaInnerRy} fill="#24303b" stroke="#58c973" strokeWidth="0.9" strokeDasharray="3 2" />

          <polyline
            className="gta-map-gps"
            points={selectedRoutePoints}
            fill="none"
            stroke="#1b0a2c"
            strokeWidth="4.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <polyline
            className="gta-map-gps"
            points={selectedRoutePoints}
            fill="none"
            stroke="#b85cff"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          <g
            role="button"
            tabIndex={0}
            aria-label={text.gta.courtPinLabel}
            className="gta-map-blip"
            onClick={onCourt}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                onCourt()
              }
            }}
          >
            <circle cx={courtPt.x} cy={courtPt.y} r="9" fill="transparent" />
            <circle cx={courtPt.x} cy={courtPt.y} r="5.2" fill="#4fa8e8" stroke="#0c1016" strokeWidth="1.4" />
          </g>

          <circle cx={fishPt.x} cy={fishPt.y} r="3.6" fill="#7ad0ff" stroke="#0c1016" strokeWidth="1" />

          {CITY_STOP_LIST.map((stop) => {
            const pt = projectCityPoint(cityStopPoint(stop), MAP_W, MAP_H)
            const isQuest = stop === targetStop
            const isSelected = stop === selected
            const color = isQuest ? '#f0c048' : zoneBlipColor(cityStopZone(stop))
            return (
              <g
                key={stop}
                role="button"
                tabIndex={0}
                aria-label={`${text.city.stops[stop].label} · ${text.city.map.metres(cityMapDistance(player, stop))}`}
                className="gta-map-blip"
                data-selected={isSelected || undefined}
                onClick={() => setSelected(stop)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault()
                    setSelected(stop)
                  }
                }}
              >
                <circle cx={pt.x} cy={pt.y} r="8" fill="transparent" />
                {isSelected && <circle cx={pt.x} cy={pt.y} r="7.5" fill="rgba(240,192,72,0.28)" stroke="#f0c048" strokeWidth="1.2" />}
                {isQuest && !isSelected && <circle cx={pt.x} cy={pt.y} r="6.8" fill="rgba(240,192,72,0.24)" />}
                <circle cx={pt.x} cy={pt.y} r={isQuest || isSelected ? 4.4 : 3.2} fill={color} stroke="#0a0e13" strokeWidth="1.2" />
              </g>
            )
          })}

          <g aria-label={text.gta.playerMarkerAria} transform={`translate(${playerPt.x.toFixed(1)}, ${playerPt.y.toFixed(1)})`}>
            <polygon points="0,-6 4.6,4.6 0,2.4 -4.6,4.6" fill="#ffffff" stroke="#080b10" strokeWidth="1.2" />
          </g>
        </svg>

        <div className="gta-map-legend" aria-hidden="true">
          <span><i data-legend="quest">●</i> {text.gta.legendQuest}</span>
          <span><i data-legend="court">●</i> {text.gta.legendCourt}</span>
          <span><i data-legend="race">●</i> {text.gta.legendRace}</span>
        </div>
      </div>

      <div className="gta-map-waypoint" data-quest={selectedIsQuest || undefined}>
        <div className="gta-map-wp-info">
          <strong>{selectedCopy.label} · {text.gta.selectedLabel}</strong>
          <span>
            {selectedIsQuest ? text.gta.activeQuestTag : text.city.map.groups[cityStopZone(selected)]}
            {' · '}
            {text.city.map.metres(selectedDist)}
            {selectedWalkPast ? ` · ${text.city.map.walkPast}` : ''}
          </span>
        </div>
        {!selectedWalkPast && (
          <button type="button" className="gta-cta" onClick={() => onGo(selected)}>
            {text.gta.waypointCta}
          </button>
        )}
      </div>
    </div>
  )
}
