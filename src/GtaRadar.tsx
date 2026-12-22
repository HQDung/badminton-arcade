import { useEffect, useId, useMemo, useState } from 'react'
import { questSteps, stampIds, type QuestState, type StampBook } from './cityGame'
import { questTargetStop } from './cityMap'
import {
  CITY_ARENA_ELLIPSE,
  CITY_COURT_PIN,
  CITY_FISHING_PIN,
  CITY_MAP_BUILDINGS,
  CITY_MAP_LANDMARKS,
  CITY_MAP_ROADS,
  CITY_STOP_LIST,
  cityStopPoint,
  cityStopZone,
  resolveCityGpsRoute,
  playerHeadingDeg,
  projectGrandPrixTrack,
  projectRadarEdgeMarker,
  projectRadarPoint,
  projectRacerProgress,
  radarNorthMarker,
  radarPlayerChevronDeg,
  radarWorldRotationDeg,
  zoneBlipColor,
  type RadarPose,
} from './gtaMap'
import type { Copy } from './i18n'
import { RACER_PROFILES } from './raceRules'
import type { Point } from './walkmap'

const RADAR_W = 118
const RADAR_H = 70
const EXPANDED_W = 190
const EXPANDED_H = 118
const COMPACT_SCALE = 1.4
const EXPANDED_SCALE = 1.05

function angleDiffDeg(a: number, b: number): number {
  const diff = Math.abs(playerHeadingDeg(a) - playerHeadingDeg(b))
  return Math.min(diff, 360 - diff)
}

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
  text: Copy
}) {
  const [blip, setBlip] = useState<Point | null>(null)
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
        if (moved < 0.15 && turnedBody < 3 && turnedCam < 2) return prev
        return { x: next.x, z: next.z, yaw: next.yaw, cameraYaw: next.cameraYaw }
      })
    }, 120)
    return () => window.clearInterval(id)
  }, [getPose])

  const w = expanded ? EXPANDED_W : RADAR_W
  const h = expanded ? EXPANDED_H : RADAR_H
  const cx = w / 2
  const cy = h / 2
  const scale = expanded ? EXPANDED_SCALE : COMPACT_SCALE
  const targetStop = haunted ? null : questTargetStop(quest)
  const routeGoal = gpsTarget ?? (targetStop ? cityStopPoint(targetStop) : null)
  const isTripRoute = gpsTarget !== null

  const liveTripWaypoints = isTripRoute ? getTripWaypoints?.() : undefined
  const gpsPath = routeGoal
    ? liveTripWaypoints && liveTripWaypoints.length > 0
      ? [pose, ...liveTripWaypoints]
      : resolveCityGpsRoute(pose, routeGoal)
    : null
  const gpsPoints = gpsPath
    ? gpsPath.map((pt) => `${pt.x.toFixed(1)},${pt.z.toFixed(1)}`).join(' ')
    : ''

  const questRatio = quest.done ? 1 : Math.min(1, quest.step / Math.max(1, questSteps.length))
  const stampRatio = Math.min(1, stamps.collected.length / Math.max(1, stampIds.length))
  const worldDeg = radarWorldRotationDeg(pose.cameraYaw)
  const chevronDeg = radarPlayerChevronDeg(pose.yaw, pose.cameraYaw)
  const north = radarNorthMarker(pose.cameraYaw, w, h, 8)
  const worldTransform = `translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${worldDeg.toFixed(1)}) scale(${scale}) translate(${(-pose.x).toFixed(2)} ${(-pose.z).toFixed(2)})`

  const goalBlip = routeGoal
    ? (() => {
        const projected = projectRadarPoint(routeGoal, pose, pose.cameraYaw, w, h, scale)
        const inset = 6
        const inside = projected.x >= inset && projected.x <= w - inset && projected.y >= inset && projected.y <= h - inset
        const pt = inside
          ? projected
          : projectRadarEdgeMarker(projected.x - cx, projected.y - cy, w, h, inset)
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
            <rect x="0" y="0" width={w} height={h} fill="#142b3e" />
            <g className="gta-radar-world" data-world-deg={worldDeg.toFixed(1)} transform={worldTransform}>
              {CITY_MAP_LANDMARKS.map((rect, i) => (
                <rect key={`l-${i}`} x={rect.x0} y={rect.z0} width={rect.x1 - rect.x0} height={rect.z1 - rect.z0} fill="#283440" />
              ))}
              {CITY_MAP_ROADS.map((rect, i) => (
                <rect key={`r-${i}`} x={rect.x0} y={rect.z0} width={rect.x1 - rect.x0} height={rect.z1 - rect.z0} fill="#5b6d7f" />
              ))}
              {CITY_MAP_BUILDINGS.map((rect, i) => (
                <rect
                  key={`b-${i}`}
                  x={rect.x0}
                  y={rect.z0}
                  width={rect.x1 - rect.x0}
                  height={rect.z1 - rect.z0}
                  fill="#1b242d"
                  stroke="#425263"
                  strokeWidth={0.55 / scale}
                />
              ))}
              <ellipse
                cx={CITY_ARENA_ELLIPSE.x}
                cy={CITY_ARENA_ELLIPSE.z}
                rx={CITY_ARENA_ELLIPSE.rx}
                ry={CITY_ARENA_ELLIPSE.rz}
                fill="#324150"
                stroke="#7e94a8"
                strokeWidth={0.95 / scale}
              />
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
              {!haunted && CITY_STOP_LIST.map((stop) => {
                if (stop === targetStop && !isTripRoute) return null
                const pt = cityStopPoint(stop)
                return (
                  <circle
                    key={stop}
                    cx={pt.x}
                    cy={pt.z}
                    r={2.1 / scale}
                    fill={zoneBlipColor(cityStopZone(stop))}
                    stroke="#090d12"
                    strokeWidth={0.65 / scale}
                  />
                )
              })}
              <circle cx={CITY_COURT_PIN.x} cy={CITY_COURT_PIN.z} r={2.6 / scale} fill="#4fa8e8" stroke="#090d12" strokeWidth={0.75 / scale} />
              <circle cx={CITY_FISHING_PIN.x} cy={CITY_FISHING_PIN.z} r={2.3 / scale} fill="#7ad0ff" stroke="#090d12" strokeWidth={0.75 / scale} />
            </g>

            {/* Camera field-of-view cone pointing straight ahead (up) */}
            <path
              className="gta-radar-fov"
              d={`M ${cx.toFixed(1)} ${cy.toFixed(1)} L ${(cx - coneHalfX).toFixed(1)} ${(cy - coneTopY).toFixed(1)} A ${coneRadius} ${coneRadius} 0 0 1 ${(cx + coneHalfX).toFixed(1)} ${(cy - coneTopY).toFixed(1)} Z`}
              fill={`url(#${fovGradId})`}
            />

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

            {blip && (() => {
              const at = projectRadarPoint({ x: pose.x + blip.x, z: pose.z + blip.z }, pose, pose.cameraYaw, w, h, scale)
              const x = Math.max(6, Math.min(w - 6, at.x))
              const y = Math.max(6, Math.min(h - 6, at.y))
              return <rect className="gta-radar-blip" x={x - 4} y={y - 4} width="8" height="8" fill="#e05252" />
            })()}

            {/* Rotating North compass badge pinned to the radar perimeter */}
            {!haunted && <g className="gta-radar-north" transform={`translate(${north.x.toFixed(1)}, ${north.y.toFixed(1)})`}>
              <circle cx="0" cy="0" r="6" fill="rgba(8, 11, 16, 0.88)" stroke="rgba(255, 255, 255, 0.35)" strokeWidth="0.8" />
              <text x="0" y="3" textAnchor="middle" fill="#ffffff" fontSize="8" fontWeight="900">
                {text.gta.northShort}
              </text>
            </g>}

            {/* Centered player arrow relative to camera heading */}
            <g
              className="gta-radar-player"
              transform={`translate(${cx.toFixed(1)}, ${cy.toFixed(1)}) rotate(${chevronDeg.toFixed(1)})`}
            >
              <polygon points="0,-5.5 4,4.2 0,2.2 -4,4.2" fill="#ffffff" stroke="#080b10" strokeWidth="1" />
            </g>
          </svg>
          {!haunted && <span className="gta-radar-tag">{text.gta.mapTag}</span>}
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
      {!haunted && <div className="gta-radar-bars" aria-hidden="true">
        <span className="gta-bar-track">
          <span className="gta-bar-fill gta-bar-green" style={{ width: `${Math.round(questRatio * 100)}%` }} />
        </span>
        <span className="gta-bar-track">
          <span className="gta-bar-fill gta-bar-gold" style={{ width: `${Math.round(stampRatio * 100)}%` }} />
        </span>
      </div>}
    </div>
  )
}

export function GtaRaceRadar({
  progress,
  laps,
  total,
  playerColor,
  boost,
  xuCount,
  text,
}: {
  progress: readonly number[]
  laps: number
  total: number
  playerColor: string
  boost: boolean
  xuCount: number
  text: Copy
}) {
  const track = useMemo(() => projectGrandPrixTrack(RADAR_W, RADAR_H), [])
  const playerProgress = progress[0] ?? 0
  const lapPct = Math.round(Math.min(1, Math.max(0, playerProgress)) * 100)
  const boostPct = boost ? 100 : Math.min(100, xuCount * 10)
  const playerPose = projectRacerProgress(playerProgress, RADAR_W, RADAR_H, laps)

  return (
    <div className="gta-radar gta-radar-race" role="img" aria-label={text.gta.trackRadarAria}>
      <div className="gta-radar-map" aria-hidden="true">
        <svg viewBox={`0 0 ${RADAR_W} ${RADAR_H}`} width={RADAR_W} height={RADAR_H} className="gta-radar-svg">
          <rect x="0" y="0" width={RADAR_W} height={RADAR_H} fill="#112436" />
          <polygon points={track.points} fill="none" stroke="#5c748c" strokeWidth="5.2" strokeLinejoin="round" />
          <polygon points={track.points} fill="none" stroke="#c3d5e6" strokeWidth="1.4" strokeLinejoin="round" />
          <g transform={`translate(${track.start.x.toFixed(1)}, ${track.start.y.toFixed(1)}) rotate(${track.start.angleDeg.toFixed(1)})`}>
            <line x1="-4.5" y1="0" x2="4.5" y2="0" stroke="#ffffff" strokeWidth="2.2" />
          </g>
          {progress.slice(1, total).map((p, idx) => {
            const i = idx + 1
            const rp = projectRacerProgress(p, RADAR_W, RADAR_H, laps)
            return (
              <circle
                key={i}
                cx={rp.x}
                cy={rp.y}
                r="2.7"
                fill={RACER_PROFILES[i]?.jersey ?? '#e05252'}
                stroke="#080b10"
                strokeWidth="0.8"
              />
            )
          })}
          <g transform={`translate(${playerPose.x.toFixed(1)}, ${playerPose.y.toFixed(1)}) rotate(${playerPose.angleDeg.toFixed(1)})`}>
            <polygon points="0,-5.5 4,4.2 0,2.2 -4,4.2" fill={playerColor} stroke="#080b10" strokeWidth="1" />
          </g>
        </svg>
        <span className="gta-radar-tag">{text.gta.trackTag}</span>
      </div>
      <div className="gta-radar-bars" aria-hidden="true">
        <span className="gta-bar-track">
          <span className="gta-bar-fill gta-bar-blue" style={{ width: `${lapPct}%` }} />
        </span>
        <span className="gta-bar-track">
          <span className={`gta-bar-fill ${boost ? 'gta-bar-gold' : 'gta-bar-green'}`} style={{ width: `${boostPct}%` }} />
        </span>
      </div>
    </div>
  )
}
