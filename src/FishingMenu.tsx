import { useLayoutEffect, useRef, useState } from 'react'
import { route, rewardStages, stages as pondStages, areas as regions, areaSize as regionSize, areaOf, canPlay, nextAdventure, stageNumber, visibleStars } from './adventure'
import { fishingCopy, type Locale } from './fishingI18n'
import { rodProgress, rodRequirements, rods } from './fishingRods'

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
  play: (stage: number) => void
  locale?: Locale
}

export function FishingHome({ badges, play, openMap, journal, daily, locale = 'en', standalone = false }: MenuProps & {
  openMap: () => void
  journal: (page: JournalPage) => void
  daily: number
  standalone?: boolean
}) {
  const copy = fishingCopy(locale)
  const next = nextAdventure(badges)
  const region = regions[areaOf(next)]
  const primaryLabel = visibleStars(badges).every(n => n === 3)
    ? copy.buttons.replay
    : visibleStars(badges).every(Boolean)
      ? copy.buttons.starHunt
      : badges[0]
        ? copy.buttons.continue
        : copy.buttons.play
  return <div className="catch-home">
    <div className="catch-logo" aria-hidden="true">
      <span>Sunset</span><span>Catch</span>
    </div>
    <p className="catch-tagline">{copy.tagline}</p>
    <button className="primary" onClick={() => play(next)}>
      <b>{primaryLabel}</b>
      <small>{copy.home.stageLabel(region.name, stageNumber(next))}</small>
    </button>
    <nav aria-label="Fishing menu">
      <button onClick={openMap}><Icon name="Map" />{copy.buttons.map}</button>
      <button onClick={() => play(0)}><Icon name="Arcade" />{copy.buttons.arcade}</button>
      <button onClick={() => journal('Fish')}><Icon name="Journal" />{copy.buttons.journal}</button>
      <button onClick={() => journal('Daily')}><Icon name="Daily" />{copy.buttons.daily} <small>{daily}/3</small></button>
    </nav>
    {standalone && <small className="catch-origin-note">{copy.home.saveOriginNote}</small>}
  </div>
}

const mapAreas = regions.map((region, index) => ({ ...region, index })).reverse()

export function FishingMap({ badges, play, stage, locale = 'en' }: MenuProps & {
  stage: number
}) {
  const copy = fishingCopy(locale)
  const river = useRef<HTMLDivElement>(null)
  const [area, setArea] = useState(() => areaOf(stage))
  const next = nextAdventure(badges)
  const visible = visibleStars(badges)
  const rodCount = rodProgress(badges)
  const nextRodIdx = rodRequirements.findIndex(req => rodCount < req)
  const nextRodStage = nextRodIdx >= 0 ? stageNumber(rewardStages[rodRequirements[nextRodIdx] - 1]) : 0
  const areaBoss = pondStages[area * regionSize + regionSize - 1]
  const areaBossStage = area * regionSize + regionSize

  function syncArea() {
    const node = river.current
    if (!node) return
    const middle = node.scrollTop + node.clientHeight / 2
    const section = Math.floor(middle / node.children[0].clientHeight)
    setArea(Math.max(0, Math.min(regions.length - 1, regions.length - 1 - section)))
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
        const block = index === 0 ? 'end' : index === regions.length - 1 ? 'start' : 'center'
        river.current?.children[regions.length - 1 - index].scrollIntoView({ block })
      }}>
        {regions.map(({ name }, i) => <option key={name} value={i}>{i + 1} · {name}</option>)}
      </select>
      <small>★ {visible.reduce((sum, n) => sum + n, 0)} / {route.length * 3}</small>
    </div>
    <div className="map-milestone">
      <span>{nextRodIdx >= 0 ? copy.map.nextRodMilestone(rods[nextRodIdx], nextRodStage) : copy.map.allRodsUnlocked}</span>
      {areaBoss && !visible[areaBossStage - 1] && <small>{copy.map.nextBossMilestone(areaBoss.name, areaBossStage)}</small>}
    </div>
    <div className="pond-scroll" tabIndex={0} onScroll={syncArea} ref={river}>
      {mapAreas.map(({ index, name, spot }) => {
        const offset = index * regionSize
        const stars = visible.slice(offset, offset + regionSize).reduce((sum, n) => sum + n, 0)
        return <section key={name} aria-label={name} data-water={spot}>
          <div className="pond-route">
            <svg viewBox="0 0 320 400" preserveAspectRatio="none" aria-hidden="true">
              <g fill="#8de9cf" opacity=".36">
                <path d="M0 50h48v8h16v28H49v9H0zM320 296h-44v8h-12v24h56z"/>
                <g fill="#72d69c">
                  <path d="M0 40h38v9h14v27H35v8H0zM320 284h-30v9h-16v20h46z"/>
                </g>
                <path fill="#ffcd70" d="M22 23h9v29h-9zM294 262h9v35h-9z"/>
                <path fill="#9aff90" d="M14 9h22v8h9v14H6V17h8zM289 243h20v8h8v17h-37v-17h9z"/>
                <path d="M16 130h20v3H16zM32 137h14v3H32zM264 222h30v3h-30zM254 230h12v3h-12zM175 360h22v3h-22z"/>
              </g>
              <path d="M47 371 C47 342 273 342 273 314 S47 285 47 257 S273 228 273 200 S47 171 47 143 S273 114 273 86 S47 57 47 29" stroke="#ffe5a2" strokeWidth="4"
                fill="none" strokeDasharray="3 10" strokeLinecap="round"/>
            </svg>
            {pondStages.slice(offset, offset + regionSize).map((place, slot) => {
              const i = offset + slot
              const locked = !canPlay(badges, route[i])
              return <button key={route[i]} data-stage={route[i]} style={{ top: (100 - (slot + .5) * 100 / regionSize) + '%' }} disabled={locked} data-boss={!!place.boss}
                aria-current={route[i] === next ? 'step' : undefined} onClick={() => play(route[i])}>
                <b>{locked ? <Icon name="lock" /> : place.boss ? <Icon name="crown" /> : i + 1}</b>
                <span>{place.boss && (i + 1) + ' · '}{place.name}<small>{place.boss ? copy.map.bossPrefix : ''}{visible[i] ? '★'.repeat(visible[i]) + '☆'.repeat(3 - visible[i]) : locked ? copy.map.clearStageFirst(i) : copy.map.play}</small></span>
              </button>
            })}
          </div>
          <h3>{index + 1} · {name} <small>★ {stars}/{regionSize * 3}</small></h3>
        </section>
      })}
    </div>
  </nav>
}
