import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi as mock } from 'vitest'
import { copyFor } from '../../../i18n'
import { vi } from '../../../i18n.vi'
import { emptyCareer } from '../app/career'
import { rivalUnlocked } from '../gameplay/rally'
import { makeSoloMatch } from '../gameplay/soloMatch'
import { CareerJourney } from './CareerJourney'
import { CourtPane, type CourtPaneProps } from './CourtPane'
import { BadmintonResultSheet } from './BadmintonResult'

describe('career journey UI', () => {
  it('shows the correct next objective, records and existing Bruno unlock in English and Vietnamese', () => {
    for (const text of [copyFor.en, vi]) {
      const initial = renderToStaticMarkup(<CareerJourney progress={emptyCareer()} brunoOpen={false} text={text} />)
      expect(initial).toContain(text.career.rookie)
      expect(initial).toContain(text.career.nextKiki)
      expect(initial).toContain(text.career.locked)
      const progress = { kiki: { matches: 3, wins: 1 }, bruno: { matches: 0, wins: 0 } }
      expect(renderToStaticMarkup(<CareerJourney progress={progress} brunoOpen={false} text={text} />)).toContain(text.career.nextUnlock(10, 30))
      const open = renderToStaticMarkup(<CareerJourney progress={progress} brunoOpen text={text} />)
      expect(open).toContain(text.career.nextBruno)
      expect(open).toContain(text.career.record(3, 1))
      expect(open).toContain(text.career.kikiStyle)
      expect(open).toContain(text.career.brunoStyle)
      const done = { ...progress, bruno: { matches: 2, wins: 1 } }
      expect(renderToStaticMarkup(<CareerJourney progress={done} brunoOpen text={text} />)).toContain(text.career.complete)
    }
    expect(rivalUnlocked('bruno', 10, 0)).toBe(true)
    expect(rivalUnlocked('bruno', 0, 30)).toBe(true)
    expect(rivalUnlocked('bruno', 9, 29)).toBe(false)
  })

  it('offers existing match actions and presents journey after a finished solo match', () => {
    const progress = { kiki: { matches: 1, wins: 1 }, bruno: { matches: 0, wins: 0 } }
    const pane = {
      step: 'mode', place: 'gate', pvp: { active: false, players: [] }, brunoOpen: true,
      career: progress, bestScore: 30, bestStreak: 0, text: vi,
    } as unknown as CourtPaneProps
    const menu = renderToStaticMarkup(<CourtPane {...pane} />)
    expect(menu).toContain('data-action="match-kiki"')
    expect(menu).toContain('data-action="match-bruno"')
    expect(menu).toContain(vi.career.nextBruno)
    const snapshot = makeSoloMatch(1).state
    const result = { ...snapshot, phase: 'finished' as const, winner: 'player' as const, score: { player: 5, opponent: 3 } }
    const sheet = renderToStaticMarkup(<BadmintonResultSheet text={vi} phase="finished"
      pvp={{ active: false, role: null, players: [], lastResult: null, matchEnd: null }}
      rally={snapshot.rally} review={undefined} soloMatch={result} career={progress} brunoOpen
      bestScore={30} newScoreRecord={false} runHighlight={undefined} newStreakRecord={false}
      quickTarget={null} quickProgress={0} quickPlayBest={null} challenge={undefined} newBruno={false}
      breakReason={undefined} missed={undefined} resultButton={{ current: null }}
      onReturnToHall={mock.fn()} onRematch={mock.fn()} onRetrySolo={mock.fn()} />)
    expect(sheet).toContain(vi.career.nextBruno)
    expect(sheet).toContain(vi.career.record(1, 1))
    expect(sheet).toContain(vi.result.rematch)
  })
})
