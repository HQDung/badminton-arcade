import { sunsetText, sunsetPower } from '../i18n/sunsetLocale'
import { useLayoutEffect, useRef, useState } from 'react'
import { route, rewardStages, stages as pondStages, areas as regions, areaOf, bonusStages, canPlay, nextAdventure, stageNumber, stageRegionName, visibleStars } from '../modes/pond/adventure'
import { isEndlessSupported, isEndlessUnlocked } from '../modes/endless/endlessSchedule'
import { endlessCopy, fishingCopy, type Locale } from '../i18n/fishingI18n'
import { currentFishingLang } from '../gameplay/fishingPrompt'
import { tideStreakInfo } from '../gameplay/fishingRetention'
import { rodUnlockStage, rodProgress, rodRequirements, rods } from '../gameplay/fishingRods'

const icons = {
  Map: 'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3zM9 2v17M15 5v17',
  Arcade: 'M8 2h8M12 2v4M19 8l2-2M12 10v5l3 1M20 14a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
  Journal: 'M5 3h15v18H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM3 17h17M8 3v14M12 8h4',
  Daily: 'M3 5h18v16H3zM7 2v6M17 2v6M3 10h18M8 15l3 3 5-5',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3',
  crown: 'M3 6l5 5 4-8 4 8 5-5-2 12H5zM6 21h12',
}

function Icon({ name }: { name: keyof typeof icons }) {
  return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={icons[name]} /></svg>
}

export type JournalPage = 'Fish' | 'Trophies' | 'Album' | 'Daily'

type MenuProps = {
  badges: number[]
  legacyBadges?: readonly number[]
  legacyRodCount?: number
  play: (stage: number) => void
  locale?: Locale
}

function routePath(count: number) {
  const step = 70
  const points = Array.from({ length: count }, (_, slot) => ({
    x: slot % 2 === 0 ? 47 : 273,
    y: (count - slot - 0.5) * step,
  }))
  let d = `M${points[0].x} ${points[0].y}`
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1]
    const curr = points[i]
    const midY = (prev.y + curr.y) / 2
    d += ` C${prev.x} ${midY} ${curr.x} ${midY} ${curr.x} ${curr.y}`
  }
  return d
}

export function FishingHome({ badges, legacyBadges, play, openMap, journal, daily, winStreak = 0, endlessWeeklyScore, onOpenEndless, locale, standalone = false }: MenuProps & {
  openMap: () => void
  journal: (page: JournalPage) => void
  daily: number
  winStreak?: number
  endlessWeeklyScore?: number | null
  onOpenEndless?: () => void
  standalone?: boolean
}) {
  const lang = locale ?? currentFishingLang()
  const vi = lang === 'vi'
  const copy = fishingCopy(lang)
  const te = endlessCopy(lang)
  const endlessAvailable = isEndlessSupported() && Boolean(onOpenEndless)
  const endlessUnlocked = isEndlessUnlocked(badges)
  const next = nextAdventure(badges, legacyBadges)
  const bonus = bonusStages(badges, legacyBadges)
  const act1Cleared = (badges[99] ?? 0) > 0
  const finaleCleared = (badges[route.length - 1] ?? 0) > 0
  const allPlayedCleared = visibleStars(badges).every(Boolean)
  const allThreeStars = visibleStars(badges).every(n => n === 3)
  const tide = winStreak > 0 ? tideStreakInfo(winStreak, lang) : null
  const primaryTitle = allThreeStars
    ? copy.buttons.replay
    : allPlayedCleared
      ? copy.buttons.starHunt
      : finaleCleared && bonus.length > 0 && stageNumber(next) === route.length
        ? (vi ? 'Trận kết' : 'Finale')
        : badges[0]
          ? copy.buttons.continue
          : copy.buttons.play
  return <div className="catch-home">
    <div className="catch-logo" aria-hidden="true">
      <span>Sunset</span><span>Catch</span>
    </div>
    <p className="catch-tagline">{copy.tagline}</p>
    {tide && <div className="catch-home-tide" role="status">{tide.label} · <small>{tide.nextLabel}</small></div>}
    <button className="primary" onClick={() => play(next)}>
      <b>{primaryTitle}</b>
      <small>{copy.home.stageLabel(sunsetText(stageRegionName(next), lang), stageNumber(next))}</small>
    </button>
    {(act1Cleared || finaleCleared) && bonus.length > 0 && (
      <button type="button" className="view-button catch-bonus-btn" onClick={() => play(bonus[0])}>
        {vi ? `Khám phá màn bổ sung (${bonus.length})` : `Explore bonus stages (${bonus.length})`}
      </button>
    )}
    <nav aria-label={vi ? 'Menu câu cá' : 'Fishing menu'}>
      <button onClick={openMap}><Icon name="Map" />{copy.buttons.map}</button>
      <button onClick={() => play(0)}><Icon name="Arcade" />{copy.buttons.arcade}</button>
      <button onClick={() => journal('Fish')}><Icon name="Journal" />{copy.buttons.journal}</button>
      <button onClick={() => journal('Daily')}><Icon name="Daily" />{copy.buttons.daily} <small>{daily}/3</small></button>
    </nav>
    {endlessAvailable && (
      <button type="button" className="view-button catch-endless-entry" data-unlocked={endlessUnlocked} onClick={onOpenEndless}>
        {endlessUnlocked ? (
          <>
            <strong>♾️ {te.title}</strong>
            <small>{te.thisWeek} · {endlessWeeklyScore !== undefined && endlessWeeklyScore !== null ? endlessWeeklyScore : te.noRecord}</small>
          </>
        ) : (
          <>
            <strong>🔒 {te.lockedCta}</strong>
            <small>{te.title}</small>
          </>
        )}
      </button>
    )}
    {standalone && <small className="catch-origin-note">{copy.home.saveOriginNote}</small>}
  </div>
}

const mapAreas = regions.map((region, index) => ({ ...region, index })).reverse()

export function FishingMap({ badges, legacyBadges, legacyRodCount = 0, play, stage, winStreak = 0, assistEnabled = true, onToggleAssist, endlessWeeklyScore, onOpenEndless, locale }: MenuProps & {
  stage: number
  winStreak?: number
  assistEnabled?: boolean
  onToggleAssist?: () => void
  endlessWeeklyScore?: number | null
  onOpenEndless?: () => void
}) {
  const lang = locale ?? currentFishingLang()
  const vi = lang === 'vi'
  const copy = fishingCopy(lang)
  const te = endlessCopy(lang)
  const endlessAvailable = isEndlessSupported() && Boolean(onOpenEndless)
  const endlessUnlocked = isEndlessUnlocked(badges)
  const tide = winStreak > 0 ? tideStreakInfo(winStreak, lang) : null
  const river = useRef<HTMLDivElement>(null)
  const [area, setArea] = useState(() => Math.max(0, areaOf(stage)))
  const next = nextAdventure(badges, legacyBadges)
  const visible = visibleStars(badges)
  const rodCount = rodProgress(badges, legacyRodCount)
  const nextRodIdx = rodRequirements.findIndex(req => rodCount < req)
  const nextRodStage = nextRodIdx >= 0 ? rodUnlockStage(badges, rodCount, nextRodIdx) : 0
  const currentRegion = regions[area]
  const areaBossIndex = currentRegion ? currentRegion.start - 1 + currentRegion.count - 1 : -1
  const areaBoss = areaBossIndex >= 0 ? pondStages[areaBossIndex] : undefined
  const areaBossStage = areaBossIndex >= 0 ? stageNumber(route[areaBossIndex]) : 0

  function syncArea() {
    const node = river.current
    if (!node) return
    if (node.scrollTop <= 2) {
      setArea(regions.length - 1)
      return
    }
    if (node.scrollTop + node.clientHeight >= node.scrollHeight - 2) {
      setArea(0)
      return
    }
    const middle = node.scrollTop + node.clientHeight / 2
    let y = 0
    for (let i = 0; i < node.children.length; i++) {
      const child = node.children[i] as HTMLElement
      y += child.offsetHeight
      if (middle <= y) {
        setArea(Math.max(0, Math.min(regions.length - 1, regions.length - 1 - i)))
        return
      }
    }
  }

  useLayoutEffect(() => {
    const node = river.current!
    node.querySelector('[data-stage="' + stage + '"]')?.scrollIntoView({ block: 'center' })
    const observer = new ResizeObserver(syncArea)
    observer.observe(node)
    return () => observer.disconnect()
  }, [stage])

  return <nav className="pond-menu" aria-label={copy.map.stagesAria}>
    <div className="pond-regions">
      <select aria-label={copy.map.jumpAria} value={area} onChange={event => {
        const index = Number(event.target.value)
        setArea(index)
        const block = index === 0 ? 'end' : index === regions.length - 1 ? 'start' : 'center'
        river.current?.children[regions.length - 1 - index].scrollIntoView({ block })
      }}>
        {regions.map(({ name }, i) => <option key={name} value={i}>{i + 1} · {sunsetText(name, lang)}</option>)}
      </select>
      <small>★ {visible.reduce((sum, n) => sum + n, 0)} / {route.length * 3}</small>
    </div>
    {(tide || onToggleAssist) && <div className="pond-status-bar">
      {tide && <span className="pond-tide-pill" title={tide.nextLabel}>{tide.label}</span>}
      {onToggleAssist && <button type="button" className="view-button pond-assist-toggle"
        aria-pressed={assistEnabled}
        aria-label={vi
          ? `Trợ lực Nước Êm sau 3 lần thua: ${assistEnabled ? 'Đang bật' : 'Đang tắt'}`
          : `Calm Water Assist after 3 losses: ${assistEnabled ? 'On' : 'Off'}`}
        onClick={onToggleAssist}>
        {vi ? (assistEnabled ? '💧 Trợ lực: Bật' : '💧 Trợ lực: Tắt') : (assistEnabled ? '💧 Assist: On' : '💧 Assist: Off')}
      </button>}
    </div>}
    <div className="map-milestone">
      <span>{nextRodIdx >= 0 ? copy.map.nextRodMilestone(rods[nextRodIdx], nextRodStage) : copy.map.allRodsUnlocked}</span>
      {areaBoss && areaBossIndex >= 0 && !visible[areaBossIndex] && <small>{copy.map.nextBossMilestone(sunsetText(areaBoss.name, lang), areaBossStage)}</small>}
    </div>
    <div className="pond-scroll" tabIndex={0} onScroll={syncArea} ref={river}>
      {mapAreas.map(({ index, name, spot, start, count }) => {
        const offset = start - 1
        const stars = visible.slice(offset, offset + count).reduce((sum, n) => sum + n, 0)
        const height = count * 70
        return <section key={name} aria-label={sunsetText(name, lang)} data-water={spot}>
          <div className="pond-route" style={{ height: height + 'px' }}>
            <svg viewBox={`0 0 320 ${height}`} preserveAspectRatio="none" aria-hidden="true">
              {/* A round islet with a palm at either side of the route. */}
              {[[4, 78], [312, 236]].map(([x, y]) => <g key={x} transform={`translate(${x} ${y})`} opacity=".42">
                <ellipse cy="3" rx="54" ry="13" fill="#8de9cf" opacity=".7"/>
                <path fill="#72d69c" d="M-44 1Q-42-16-22-19-12-33 6-31 24-30 28-17 42-14 44 1 22 8 0 8-22 8-44 1Z"/>
                <path fill="#a6efbd" d="M-24-17Q-12-31 6-29 20-28 25-18 8-24-6-20-16-18-24-17Z" opacity=".7"/>
                <path fill="none" stroke="#ffcd70" strokeWidth="6" strokeLinecap="round" d="M4-24Q3-40 9-54"/>
                <g fill="#9aff90"><path d="M9-55Q-6-70-20-56-6-62 9-53ZM9-55Q-2-52-9-36-14-50 8-58ZM9-55Q22-72 37-59 23-63 9-53ZM9-55Q23-54 28-38 34-52 11-58ZM9-54Q4-72 16-79 13-68 12-54Z"/></g>
                <circle cx="8" cy="-51" r="3.4" fill="#ffcd70"/>
              </g>)}
              <path d={routePath(count)} stroke="#ffe5a2" strokeWidth="4"
                fill="none" strokeDasharray="3 10" strokeLinecap="round"/>
            </svg>
            {pondStages.slice(offset, offset + count).map((place, slot) => {
              const i = offset + slot
              const id = route[i]
              const locked = !canPlay(badges, id, legacyBadges)
              const bossRole = id === 120 ? 'finale' : id === 100 ? 'act1' : place.boss ? (slot === 3 ? 'mini' : 'chapter') : undefined
              const hard = !place.boss && (slot === 2 || slot === 6)
              const roleLabel = bossRole === 'finale'
                ? (vi ? '🏆 Trận kết' : '🏆 Finale')
                : bossRole === 'act1'
                  ? (vi ? '🏆 Kết phần 1' : '🏆 Act I Finale')
                  : bossRole === 'mini'
                    ? (vi ? '⚔️ Boss giữa' : '⚔️ Mini-Boss')
                    : bossRole === 'chapter'
                      ? '👑 Boss'
                      : hard
                        ? (vi ? '⚡ Khó' : '⚡ Hard')
                        : ''
              return <button key={id} data-stage={id} style={{ top: (100 - (slot + .5) * 100 / count) + '%' }} disabled={locked}
                data-boss={bossRole ?? false} data-hard={hard || undefined}
                aria-current={id === next ? 'step' : undefined} onClick={() => play(id)}>
                <b>{locked ? <Icon name="lock" /> : place.boss ? <Icon name="crown" /> : id}</b>
                <span>{place.boss && id + ' · '}{sunsetText(place.name, lang)}<small>{roleLabel ? roleLabel + ' · ' : ''}{visible[i] ? '★'.repeat(visible[i]) + '☆'.repeat(3 - visible[i]) : locked ? copy.map.clearStageFirst(Math.max(1, id - 1)) : copy.map.play}</small></span>
              </button>
            })}
          </div>
          {endlessAvailable && index === regions.length - 1 && (
            <button type="button" className="view-button catch-endless-entry pond-endless-entry" data-unlocked={endlessUnlocked} onClick={onOpenEndless}>
              {endlessUnlocked ? (
                <>
                  <strong>♾️ {te.title}</strong>
                  <small>{te.thisWeek} · {endlessWeeklyScore !== undefined && endlessWeeklyScore !== null ? endlessWeeklyScore : te.noRecord}</small>
                </>
              ) : (
                <>
                  <strong>🔒 {te.lockedCta}</strong>
                  <small>{te.title}</small>
                </>
              )}
            </button>
          )}
          <h3>{index + 1} · {sunsetText(name, lang)} <small>★ {stars}/{count * 3}</small></h3>
        </section>
      })}
    </div>
  </nav>
}
