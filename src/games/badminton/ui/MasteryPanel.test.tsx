import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi as mock } from 'vitest'
import { copyFor } from '../../../i18n'
import { vi } from '../../../i18n.vi'
import { MasteryPanel } from './MasteryPanel'
import { BadmintonScoreBar } from './BadmintonHud'

it('shows milestones, locked and selected styles in both languages', () => {
  for (const text of [copyFor.en, vi]) {
    const html = renderToStaticMarkup(<MasteryPanel text={text} progress={{ kiki: true, bruno: false, daily: false }} selected="kiki" onSelect={mock.fn()} />)
    expect(html).toContain(text.mastery.summary(1))
    expect(html).toContain(text.mastery.kiki)
    expect(html).toContain(text.mastery.bruno)
    expect(html).toContain(text.mastery.daily)
    expect(html).toContain(text.mastery.selected)
    expect(html).toContain(text.mastery.locked)
    expect(html).toContain('disabled=""')
  }
})

it('applies the chosen colour to solo HUD and never to PvP HUD', () => {
  const props = { text: copyFor.en, masteryStyle: 'kiki' as const, pvp: { active: false, roomCode: '', role: null, players: [], streak: 0, rttMs: null }, shownPoints: 0, shownMultiplier: 1, shownTier: 0 as const, shownStreak: 0, shownLives: 3, justMissed: false }
  expect(renderToStaticMarkup(<BadmintonScoreBar {...props} />)).toContain('data-mastery="kiki"')
  expect(renderToStaticMarkup(<BadmintonScoreBar {...props} pvp={{ ...props.pvp, active: true }} />)).not.toContain('data-mastery')
})
