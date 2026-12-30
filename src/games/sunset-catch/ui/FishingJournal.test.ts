import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { fishingCopy } from '../i18n/fishingI18n'
import { readJournal, type Journal } from '../gameplay/fishingJournal'
import { makeFishingRun, type FishRecords } from '../gameplay/fishing'
import { FishingJournal, nextMissingFishHint } from './FishingJournal'
import { haulKinds } from './fishingHudState'

function renderFishTab(opts: {
  locale: 'en' | 'vi'
  records?: FishRecords
  book?: Journal
  badges?: number[]
  album?: number
}) {
  const copy = fishingCopy(opts.locale)
  const badges = opts.badges ?? []
  return renderToStaticMarkup(createElement(FishingJournal, {
    journalPage: 'Fish',
    setJournalPage: () => {},
    copy,
    activeLocale: opts.locale,
    visible: badges,
    stage: false,
    best: 0,
    done: false,
    runBestCombo: 0,
    viewScore: 0,
    badges,
    book: opts.book ?? readJournal(),
    daily: [],
    day: 1,
    records: opts.records ?? {},
    hasClose: false,
    progress: { album: opts.album ?? 0, motor: false },
    species: 0,
    photos: {},
    showVoxel: false,
    curioAlbum: 0,
  }))
}

describe('FishingJournal Fish tab missing-species hint', () => {
  it('guides an empty journal to unlocked Lotus Pond Stage 1 in EN and VI without leaking secret names', () => {
    const enHtml = renderFishTab({ locale: 'en' })
    expect(enHtml).toContain('Next: 8 missing species · Try Lotus Pond (Stage 1)')
    expect(enHtml).not.toContain('Disco shark')
    expect(enHtml).not.toContain('Whale photo')
    expect(enHtml).not.toContain('Stage 12')
    expect(enHtml).not.toContain('Stage 16')

    const viHtml = renderFishTab({ locale: 'vi' })
    expect(viHtml).toContain('Tiếp: còn 8 loài chưa bắt · Thử Hồ Sen (Màn 1)')
    expect(viHtml).not.toContain('Cá mập Disco')
    expect(viHtml).not.toContain('Ảnh cá voi')
    expect(viHtml).not.toContain('Màn 12')
    expect(viHtml).not.toContain('Màn 16')
  })

  it('prefers unlocked stages and never suggests locked regions or hidden giant names', () => {
    const commonOnly = readJournal({ counts: { minnow: 2, puffer: 1, gold: 1 } })
    // Stage 4 locked, album empty -> Arcade (grouper is first album giant in makeFishingRun)
    expect(nextMissingFishHint({}, commonOnly, [], 0, 'en')).toBe('Next: 5 undiscovered giants · Try Arcade')
    expect(nextMissingFishHint({}, commonOnly, [], 0, 'vi')).toBe('Tiếp: còn 5 cá khổng lồ chưa bắt · Thử Arcade')

    // Stage 4 unlocked (Stage 3 cleared) -> prefers Lotus Pond (Stage 4)
    expect(nextMissingFishHint({}, commonOnly, [1, 1, 1], 0, 'en')).toBe('Next: 5 undiscovered giants · Try Lotus Pond (Stage 4)')
    expect(nextMissingFishHint({}, commonOnly, [1, 1, 1], 0, 'vi')).toBe('Tiếp: còn 5 cá khổng lồ chưa bắt · Thử Hồ Sen (Màn 4)')

    // Stage 16 unlocked, only shark left -> Night Bay (Stage 16), never exposes shark name
    const noShark = readJournal({ counts: { minnow: 1, puffer: 1, gold: 1, grouper: 1, balloon: 1, tuna: 1, whale: 1 } })
    const badges15 = Array.from({ length: 15 }, () => 1)
    const htmlEn = renderFishTab({ locale: 'en', book: noShark, badges: badges15, album: 15 })
    expect(htmlEn).toContain('Next: 1 undiscovered giant · Try Night Bay (Stage 16)')
    expect(htmlEn).not.toContain('Disco shark')

    // Whale only (not in Adventure) -> Arcade after 3 more giants when album is empty
    const noWhale = readJournal({ counts: { minnow: 1, puffer: 1, gold: 1, grouper: 1, balloon: 1, tuna: 1, shark: 1 } })
    expect(nextMissingFishHint({}, noWhale, badges15, 0, 'en')).toBe('Next: 1 undiscovered giant · Try Arcade after 3 more giants')
    expect(nextMissingFishHint({}, noWhale, badges15, 7, 'en')).toBe('Next: 1 undiscovered giant · Try Arcade')
    expect(nextMissingFishHint({}, noWhale, badges15, 7, 'vi')).toBe('Tiếp: còn 1 cá khổng lồ chưa bắt · Thử Arcade')
  })

  it('matches makeFishingRun giant spawn rules on legacy saves where album bits are already set', () => {
    const allExcept = (missing: typeof haulKinds[number]) => {
      const counts: Partial<Record<typeof haulKinds[number], number>> = {}
      for (const kind of haulKinds) if (kind !== missing) counts[kind] = 1
      return readJournal({ counts })
    }

    // Legacy save: grouper missing in records/counts, but album=1 so Arcade spawns balloon, not grouper
    const arcadeAlbum1 = makeFishingRun(42, { album: 1, motor: false }, 'pond')
    expect(arcadeAlbum1.fish.some(f => f.kind === 'grouper')).toBe(false)
    expect(arcadeAlbum1.fish.some(f => f.kind === 'balloon')).toBe(true)
    expect(nextMissingFishHint({}, allExcept('grouper'), [], 1, 'en'))
      .toBe('Next: 1 undiscovered giant · Try Arcade after completing giant album')
    expect(nextMissingFishHint({}, allExcept('grouper'), [], 1, 'vi'))
      .toBe('Tiếp: còn 1 cá khổng lồ chưa bắt · Thử Arcade sau khi đủ album cá lớn')

    // Once album has all 4 bits (15), grouper can spawn in Arcade again
    expect(nextMissingFishHint({}, allExcept('grouper'), [], 15, 'en'))
      .toBe('Next: 1 undiscovered giant · Try Arcade')

    // Legacy save: balloon bit already set (album=2), album incomplete -> never say "after 1 more giant"
    const arcadeAlbum2 = makeFishingRun(42, { album: 2, motor: false }, 'pond')
    expect(arcadeAlbum2.fish.some(f => f.kind === 'balloon')).toBe(false)
    expect(nextMissingFishHint({}, allExcept('balloon'), [], 2, 'en'))
      .toBe('Next: 1 undiscovered giant · Try Arcade after completing giant album')
    expect(nextMissingFishHint({}, allExcept('balloon'), [], 2, 'vi'))
      .toBe('Tiếp: còn 1 cá khổng lồ chưa bắt · Thử Arcade sau khi đủ album cá lớn')

    // Legacy save: tuna bit already set (album=4), Stage 12 locked -> completes giant album
    expect(nextMissingFishHint({}, allExcept('tuna'), [], 4, 'en'))
      .toBe('Next: 1 undiscovered giant · Try Arcade after completing giant album')
    // Legacy save: whale bit already set (album=8), album incomplete -> completes giant album
    expect(nextMissingFishHint({}, allExcept('whale'), [], 8, 'en'))
      .toBe('Next: 1 undiscovered giant · Try Arcade after completing giant album')

    // Missing grouper & balloon with album=1 and no Stage 4: prefers balloon (actually spawns in Arcade!)
    const missingGrouperAndBalloon = readJournal({ counts: { minnow: 1, puffer: 1, gold: 1, tuna: 1, shark: 1, whale: 1 } })
    expect(nextMissingFishHint({}, missingGrouperAndBalloon, [], 1, 'en'))
      .toBe('Next: 2 undiscovered giants · Try Arcade')

    // None of the edge-case hints leak secret giant species names
    const viHint = nextMissingFishHint({}, allExcept('grouper'), [], 1, 'vi') ?? ''
    expect(viHint).not.toMatch(/grouper|balloon|tuna|shark|whale|mập|voi|ngừ/i)
  })

  it('respects legacy saves with only records cm or only book counts', () => {
    // Only records cm, empty journal counts
    const onlyRecords: FishRecords = { minnow: 15 }
    expect(nextMissingFishHint(onlyRecords, readJournal(), [], 0, 'en')).toBe('Next: 7 missing species · Try Arcade')
    expect(nextMissingFishHint(onlyRecords, readJournal(), [1], 0, 'en')).toBe('Next: 7 missing species · Try Lotus Pond (Stage 2)')

    // Only book counts, empty records
    const onlyCounts = readJournal({ counts: { minnow: 1, puffer: 1 } })
    expect(nextMissingFishHint({}, onlyCounts, [1, 1], 0, 'en')).toBe('Next: 6 missing species · Try Lotus Pond (Stage 3)')
  })

  it('hides the missing-species hint when all haulKinds are discovered', () => {
    const fullCounts: Partial<Record<typeof haulKinds[number], number>> = {}
    for (const kind of haulKinds) fullCounts[kind] = 1
    const fullBook = readJournal({ counts: fullCounts })
    expect(nextMissingFishHint({}, fullBook, [], 31, 'en')).toBeNull()
    expect(nextMissingFishHint({}, fullBook, [], 31, 'vi')).toBeNull()
    const enHtml = renderFishTab({ locale: 'en', book: fullBook, album: 31 })
    expect(enHtml).not.toContain('catch-next-goal')
    expect(enHtml).not.toContain('Next:')
  })
})
