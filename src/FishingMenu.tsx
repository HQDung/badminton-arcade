import { charms } from './fishingCharms'
import { pondStages, regions, regionSize, suggestedStage } from './pond.hot'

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

export type JournalPage = 'Fish' | 'Trophies' | 'Album' | 'Daily' | 'Charms'

type MenuProps = {
  badges: number[]
  play: (stage: number) => void
}

export function FishingHome({ badges, play, openMap, journal, daily }: MenuProps & {
  openMap: () => void
  journal: (page: JournalPage) => void
  daily: number
}) {
  const next = suggestedStage(badges)
  const region = regions[Math.floor((next - 1) / regionSize)]
  return <div className="catch-home">
    <div className="catch-logo" aria-hidden="true">
      <span>Sunset</span><span>Catch</span>
    </div>
    <button className="primary" onClick={() => play(next)}>
      <b>{badges.every(n => n === 3) ? 'Replay' : badges.every(Boolean) ? 'Star Hunt' : badges[0] ? 'Continue' : 'Play'}</b>
      <small>{region.name} · Stage {next}</small>
    </button>
    <nav aria-label="Fishing menu">
      <button onClick={openMap}><Icon name="Map" />Map</button>
      <button onClick={() => play(0)}><Icon name="Arcade" />Arcade</button>
      <button onClick={() => journal('Fish')}><Icon name="Journal" />Journal</button>
      <button onClick={() => journal('Daily')}><Icon name="Daily" />Daily <small>{daily}/3</small></button>
    </nav>
  </div>
}

export function FishingMap({ badges, play, area, setArea, drops }: MenuProps & {
  drops?: boolean
  area: number
  setArea: (area: number) => void
}) {
  const offset = area * regionSize
  const region = regions[area]
  const next = suggestedStage(badges)
  const stars = badges.slice(offset, offset + regionSize).reduce((sum, n) => sum + n, 0)
  return <nav className="pond-menu" aria-label="Fishing stages" data-water={region.spot}>
    <div className="pond-regions">
      <button aria-label="Previous area" disabled={!area} onClick={() => setArea(area - 1)}>‹</button>
      <div><small>AREA {area + 1} / {regions.length}　 ★ {stars}/{regionSize * 3}</small>
        <select aria-label="Jump to area" value={area} onChange={event => setArea(Number(event.target.value))}>
          {regions.map(({ name }, i) => <option key={name} value={i}>{name}</option>)}
        </select>
      </div>
      <button aria-label="Next area" disabled={area === regions.length - 1} onClick={() => setArea(area + 1)}>›</button>
    </div>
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
        <path d="M47 350C47 292 273 305 273 250S47 205 47 150 273 110 273 50" stroke="#ffe5a2" strokeWidth="4"
          fill="none" strokeDasharray="3 10" strokeLinecap="round"/>
      </svg>
      {pondStages.slice(offset, offset + regionSize).map((place, slot) => {
        const i = offset + slot
        const locked = i > 0 && !badges[i - 1]
        return <button key={place.name} disabled={locked} data-boss={!!place.boss}
          aria-current={i + 1 === next ? 'step' : undefined} onClick={() => play(i + 1)}>
          <b>{locked ? <Icon name="lock" /> : place.boss ? <Icon name="crown" /> : i + 1}</b>
          <span>{place.name}<small>{place.boss ? (drops && charms[area] ? charms[area][0] + ' · ' : 'Boss · ') : ''}{badges[i] ? '★'.repeat(badges[i]) + '☆'.repeat(3 - badges[i]) : locked ? 'Locked' : 'Play'}</small></span>
        </button>
      })}
    </div>
    <small>{drops && badges[offset + 2] ? (badges[offset + 3] === 3 ? 'Gold · ' : badges[offset + 3] ? 'Collected · ' : 'Reward · ') + charms[area][1] :
      offset && !badges[offset - 1] ? 'Land ' + pondStages[offset - 1].name + ' to unlock' :
      badges.reduce((sum, n) => sum + n, 0) + ' / ' + pondStages.length * 3 + ' ★ · Adventure'}</small>
  </nav>
}
