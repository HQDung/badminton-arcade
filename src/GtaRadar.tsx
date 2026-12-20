import { useEffect, useMemo, useState } from 'react'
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
  playerHeadingDeg,
  projectCityPoint,
  projectCityRect,
  projectGrandPrixTrack,
  projectRacerProgress,
  radarWindowFor,
  zoneBlipColor,
} from './gtaMap'
import type { Copy } from './i18n'
import { RACER_PROFILES } from './raceRules'

const RADAR_W = 118
const RADAR_H = 70

type Pose = { x: number; z: number; yaw: number }

export function GtaCityRadar({
  getPose,
  quest,
  stamps,
  onOpenMap,
  text,
}: {
  getPose: () => Pose
  quest: QuestState
  stamps: StampBook
  onOpenMap: () => void
  text: Copy
}) {
  const [pose, setPose] = useState<Pose>(() => getPose())

  useEffect(() => {
    const id = window.setInterval(() => {
      const next = getPose()
      setPose((prev) => {
        const moved = Math.hypot(next.x - prev.x, next.z - prev.z)
        const turned = Math.abs(playerHeadingDeg(next.yaw) - playerHeadingDeg(prev.yaw))
        const wrappedTurn = Math.min(turned, 360 - turned)
        if (moved < 0.15 && wrappedTurn < 3) return prev
        return { x: next.x, z: next.z, yaw: next.yaw }
      })
    }, 150)
    return () => window.clearInterval(id)
  }, [getPose])

  const bounds = radarWindowFor(pose, 42, 25)
  const targetStop = questTargetStop(quest)
  const questRatio = quest.done ? 1 : Math.min(1, quest.step / Math.max(1, questSteps.length))
  const stampRatio = Math.min(1, stamps.collected.length / Math.max(1, stampIds.length))
  const arenaCenter = projectCityPoint({ x: CITY_ARENA_ELLIPSE.x, z: CITY_ARENA_ELLIPSE.z }, RADAR_W, RADAR_H, bounds)
  const arenaRx = (CITY_ARENA_ELLIPSE.rx / (bounds.x1 - bounds.x0)) * RADAR_W
  const arenaRy = (CITY_ARENA_ELLIPSE.rz / (bounds.z1 - bounds.z0)) * RADAR_H
  const courtPt = projectCityPoint(CITY_COURT_PIN, RADAR_W, RADAR_H, bounds)
  const fishPt = projectCityPoint(CITY_FISHING_PIN, RADAR_W, RADAR_H, bounds)
  const playerPt = projectCityPoint(pose, RADAR_W, RADAR_H, bounds)
  const heading = playerHeadingDeg(pose.yaw)

  return (
    <button
      type="button"
      className="gta-radar gta-radar-city"
      onClick={onOpenMap}
      aria-label={text.gta.radarAria}
    >
      <span className="gta-radar-map" aria-hidden="true">
        <svg viewBox={`0 0 ${RADAR_W} ${RADAR_H}`} width={RADAR_W} height={RADAR_H} className="gta-radar-svg">
          <rect x="0" y="0" width={RADAR_W} height={RADAR_H} fill="#142b3e" />
          {CITY_MAP_LANDMARKS.map((rect, i) => {
            const r = projectCityRect(rect, RADAR_W, RADAR_H, bounds)
            return <rect key={`l-${i}`} x={r.x} y={r.y} width={r.w} height={r.h} fill="#283440" />
          })}
          {CITY_MAP_ROADS.map((rect, i) => {
            const r = projectCityRect(rect, RADAR_W, RADAR_H, bounds)
            return <rect key={`r-${i}`} x={r.x} y={r.y} width={r.w} height={r.h} fill="#5b6d7f" />
          })}
          {CITY_MAP_BUILDINGS.map((rect, i) => {
            const r = projectCityRect(rect, RADAR_W, RADAR_H, bounds)
            return <rect key={`b-${i}`} x={r.x} y={r.y} width={r.w} height={r.h} fill="#1b242d" stroke="#425263" strokeWidth="0.6" />
          })}
          <ellipse
            cx={arenaCenter.x}
            cy={arenaCenter.y}
            rx={arenaRx}
            ry={arenaRy}
            fill="#324150"
            stroke="#7e94a8"
            strokeWidth="1"
          />
          {CITY_STOP_LIST.map((stop) => {
            if (stop === targetStop) return null
            const pt = projectCityPoint(cityStopPoint(stop), RADAR_W, RADAR_H, bounds)
            if (pt.x < -4 || pt.x > RADAR_W + 4 || pt.y < -4 || pt.y > RADAR_H + 4) return null
            return <circle key={stop} cx={pt.x} cy={pt.y} r="2.2" fill={zoneBlipColor(cityStopZone(stop))} stroke="#090d12" strokeWidth="0.7" />
          })}
          <circle cx={courtPt.x} cy={courtPt.y} r="2.8" fill="#4fa8e8" stroke="#090d12" strokeWidth="0.8" />
          <circle cx={fishPt.x} cy={fishPt.y} r="2.4" fill="#7ad0ff" stroke="#090d12" strokeWidth="0.8" />
          {targetStop && (() => {
            const pt = projectCityPoint(cityStopPoint(targetStop), RADAR_W, RADAR_H, bounds)
            const cx = Math.min(RADAR_W - 5, Math.max(5, pt.x))
            const cy = Math.min(RADAR_H - 5, Math.max(5, pt.y))
            return (
              <g>
                <circle cx={cx} cy={cy} r="5.5" fill="rgba(240,192,72,0.3)" />
                <circle cx={cx} cy={cy} r="2.9" fill="#f0c048" stroke="#090d12" strokeWidth="0.8" />
              </g>
            )
          })()}
          <g transform={`translate(${playerPt.x.toFixed(1)}, ${playerPt.y.toFixed(1)}) rotate(${heading.toFixed(1)})`}>
            <polygon points="0,-5.5 4,4.2 0,2.2 -4,4.2" fill="#ffffff" stroke="#080b10" strokeWidth="1" />
          </g>
        </svg>
        <span className="gta-radar-tag">{text.gta.mapTag}</span>
      </span>
      <span className="gta-radar-bars" aria-hidden="true">
        <span className="gta-bar-track">
          <span className="gta-bar-fill gta-bar-green" style={{ width: `${Math.round(questRatio * 100)}%` }} />
        </span>
        <span className="gta-bar-track">
          <span className="gta-bar-fill gta-bar-gold" style={{ width: `${Math.round(stampRatio * 100)}%` }} />
        </span>
      </span>
    </button>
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
