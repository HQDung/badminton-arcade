import type { PinnedCatch } from '../modes/challenge/catchCard'
import { replayCopy } from '../i18n/replayCopy'
import { rodPassiveInfo } from '../gameplay/fishingRods'
import { catchTypes, giantBits, isGiant } from '../gameplay/fishing.hot'
import type { FishRecords } from '../gameplay/fishing'
import { objectives, spots, waters, type Journal } from '../gameplay/fishingJournal'
import type { FishingCopy, Locale } from '../i18n/fishingI18n'
import { sunsetText } from '../i18n/sunsetLocale'
import { activeCoasts, coastRarity, route, stageNumber, totalBosses } from '../modes/pond/adventure'
import { pondStages } from '../modes/pond/pond.hot'
import type { JournalPage } from './FishingMenu'
import { CoastPortrait } from './FishingViews'
import { curios, haulKinds } from './fishingHudState'

export function FishingJournal({
  journalPage,
  setJournalPage,
  copy,
  activeLocale,
  visible,
  stage,
  best,
  done,
  runBestCombo,
  viewScore,
  badges,
  book,
  daily,
  day,
  records,
  hasClose,
  progress,
  species,
  photos,
  showVoxel,
  curioAlbum,
  pinnedCatch,
  onDailyChallenge,
}: {
  journalPage: JournalPage
  setJournalPage: (page: JournalPage) => void
  copy: FishingCopy
  activeLocale: Locale
  visible: number[]
  stage: boolean
  best: number
  done: boolean
  runBestCombo: number
  viewScore: number
  badges: number[]
  book: Journal
  daily: ReturnType<typeof objectives>
  day: number
  records: FishRecords
  hasClose: boolean
  progress: { album: number; motor: boolean }
  species: number
  photos: Partial<Record<keyof typeof giantBits, string>>
  showVoxel: boolean
  curioAlbum: number
  pinnedCatch?: PinnedCatch | null
  onDailyChallenge?: () => void
}) {
  const replay = replayCopy(activeLocale)
  return (
    <>
      <nav className="journal-nav" aria-label="Journal pages">
        {(['Fish', 'Trophies', 'Album', 'Daily'] as const).map(page =>
          <button key={page} aria-pressed={journalPage === page} onClick={() => setJournalPage(page)}>{copy.journal.pages[page]}</button>)}
      </nav>
      <div key={journalPage} className="journal-body">
        {journalPage === 'Trophies' && <>
          <p>{copy.journal.adventureProgress(visible.reduce((sum, n) => sum + n, 0), route.length * 3)}</p>
          <small>{copy.journal.arcadeBest(stage ? best : Math.max(viewScore, best), done ? runBestCombo : undefined)}</small>
          <section className="catch-journal">
            <h3>{copy.journal.trophiesHeading(route.filter(id => pondStages[id - 1].boss && badges[id - 1]).length, totalBosses)}</h3>
            <div>{route.map(id => pondStages[id - 1].boss &&
              <span key={id} data-earned={!!badges[id - 1]}>{badges[id - 1] ? '★ ' : ''}{sunsetText(pondStages[id - 1].name, activeLocale)}</span>)}</div>
            <h3>{copy.journal.coastalHeading(activeCoasts.filter(id => badges[id - 1]).length, activeCoasts.length)}</h3>
            <div>{activeCoasts.map(id => {
              const speciesName = pondStages[id - 1].coast?.species
              const guide = speciesName ? copy.coastalGuide[speciesName] : undefined
              return <span key={id} data-earned={!!badges[id - 1]} title={guide ? `${guide.region} · ${guide.cue}` : undefined}>
                {badges[id - 1] && speciesName ? `${speciesName} · ${guide?.region ?? ''}` : '???'}</span>
            })}</div>
            <small>{copy.journal.prismHint(book.prisms)}</small>
          </section>
        </>}
        {journalPage === 'Daily' && <section className="catch-journal">
          <h3>{copy.journal.dailyCatch(book.medals)}</h3>
          {onDailyChallenge && <button className="view-button" type="button" onClick={onDailyChallenge}>{replay.daily}</button>}
          <small>{copy.journal.dailyHint}</small>
          {daily.map(task => <label key={task.metric} className="daily-goal">
            {task.done && '✓ '}{task.text}
            <progress value={task.value} max={task.target} />
          </label>)}
          <h3>{copy.journal.fishingTour(spots.flatMap(place => objectives(book, day, place)).filter(task => task.done).length, 12)}</h3>
          <small>{copy.journal.tourHint}</small>
          {spots.map(place => <div key={place}>
            <b>{sunsetText(waters[place], activeLocale)}</b>
            {objectives(book, day, place, activeLocale).map(task => <span key={task.metric} data-earned={task.done}>{task.done && '★ '}{task.text}</span>)}
          </div>)}
        </section>}
        {journalPage === 'Fish' && <>
          {pinnedCatch && <section className="catch-journal" data-kind={pinnedCatch.kind}>
            <h3>{replay.pinned}</h3>
            <strong><i className="catch-icon" aria-hidden="true" />{copy.speciesNames[pinnedCatch.kind] ?? catchTypes[pinnedCatch.kind].label} · {pinnedCatch.cm} cm</strong>
            <p>{pinnedCatch.region} · {pinnedCatch.arcadeRod ? copy.arcade.rods[pinnedCatch.arcadeRod] : rodPassiveInfo(pinnedCatch.rod, activeLocale).name}</p>
            <small>{replay.previous} · {pinnedCatch.previous ? pinnedCatch.previous + ' cm' : '—'}</small>
          </section>}
          <h3>{copy.journal.fieldGuide(haulKinds.filter(kind => records[kind] || book.counts[kind]).length, haulKinds.length)}</h3>
          {hasClose && <p>{copy.journal.visitAquarium}</p>}
          <ul className="catch-records">
            {haulKinds.map(kind => {
              const known = Boolean(records[kind] || book.counts[kind])
              const guide = copy.speciesGuide[kind]
              return <li key={kind} data-kind={kind}>
                <i className="catch-icon" data-hidden={!known} />
                <span>
                  {known ? (copy.speciesNames[kind] ?? catchTypes[kind].label) : '???'}
                  <small>{book.counts[kind] ? '×' + book.counts[kind] + ' · ' : ''}{isGiant(kind) ? copy.journal.rarityLegendary : kind === 'gold' ? copy.journal.rarityRare : copy.journal.rarityCommon}</small>
                  {known && guide && <small className="species-cue">{guide.region} · {guide.cue}</small>}
                </span>
                <b>{records[kind] ? records[kind] + ' cm' : '—'}</b>
              </li>
            })}
          </ul>
          <h3>{activeLocale === 'vi' ? 'Cẩm nang ven biển' : 'Coastal guide'} · {activeCoasts.filter(id => badges[id - 1]).length}/{activeCoasts.length}</h3>
          {activeCoasts.map(id => {
            const coast = pondStages[id - 1].coast!
            const unlocked = Boolean(badges[id - 1])
            const rarity = coastRarity(id)
            const rarityLabel = activeLocale === 'vi' ? ({ Common: 'Thường', Uncommon: 'Ít gặp', Rare: 'Hiếm', Epic: 'Sử thi', Legendary: 'Huyền thoại' } as Record<string, string>)[rarity] ?? rarity : rarity
            return <details className="coast-entry" key={id}>
              <summary>{activeLocale === 'vi' ? 'Màn' : 'Stage'} {stageNumber(id)} · {unlocked ? `${sunsetText(coast.species, activeLocale)} · ${rarityLabel}` : '???'}</summary>
              {unlocked && <CoastPortrait id={id} />}
              {unlocked && <small className="coast-rarity" data-rarity={rarity.toLowerCase()}>{rarityLabel}</small>}
              <b>{unlocked ? sunsetText(coast.name, activeLocale) : copy.undiscoveredCoast}</b>
              <p>{unlocked ? sunsetText(coast.lesson, activeLocale) : copy.revealCoastStage}</p>
            </details>
          })}
        </>}
        {journalPage === 'Album' && <>
          <p>{progress.motor ? copy.journal.motorUnlocked : copy.journal.motorGoal}</p>
          <p>{species === 3 ? copy.journal.craneUnlocked : copy.journal.craneGoal(species)}</p>
          <div className="fishing-album" aria-label="Festival photo album">
            {(Object.keys(giantBits) as (keyof typeof giantBits)[]).map(kind => (
              <figure key={kind} data-kind={kind} data-unlocked={Boolean(progress.album & giantBits[kind])}>
                <span aria-hidden="true">
                  {photos[kind] ? <img src={photos[kind]} alt="" />
                    : !(progress.album & giantBits[kind]) ? '?'
                    : showVoxel ? <i className="catch-icon" />
                    : kind === 'shark' ? '🦈' : kind === 'whale' ? '🐋' : kind === 'balloon' ? '🐡' : '🐟'}
                </span>
                <figcaption>{progress.album & giantBits[kind] ? (copy.speciesNames[kind] ?? catchTypes[kind].label) : copy.journal.undiscovered}</figcaption>
              </figure>
            ))}
          </div>
          <p aria-label="Curio collection">{copy.journal.curiosLabel(curios.map((kind, i) => curioAlbum & (1 << i) ? copy.arcade.curioNames[kind] : '???').join(' · '))}</p>
        </>}
      </div>
    </>
  )
}
