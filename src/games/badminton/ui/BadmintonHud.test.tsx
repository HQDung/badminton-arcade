// @vitest-environment happy-dom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { copyFor } from '../../../i18n'
import { makeSoloMatch } from '../gameplay/soloMatch'
import { BadmintonScoreBar } from './BadmintonHud'

let host: HTMLDivElement
let root: Root

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
})

const idlePvp = { active: false, roomCode: '', role: null, players: [], streak: 0, rttMs: null }

it('renders soloMatch scoreboard with dedicated classes, visible labels, scores, target, and aria', async () => {
  for (const locale of ['en', 'vi'] as const) {
    for (const opponent of ['kiki', 'bruno'] as const) {
      const text = copyFor[locale]
      const snap = { ...makeSoloMatch(2, opponent).state, score: { player: 3, opponent: 4 } }
      await act(async () => root.render(
        <BadmintonScoreBar
          text={text}
          pvp={idlePvp}
          soloMatch={snap}
          shownPoints={0}
          shownMultiplier={1}
          shownTier={0}
          shownStreak={0}
          shownLives={3}
          justMissed={false}
        />,
      ))
      const board = host.querySelector('.match-score')
      expect(board).not.toBeNull()
      expect(board?.classList.contains('solo-score')).toBe(false)
      expect(board?.classList.contains('score')).toBe(false)
      expect(host.querySelector('.score-col')).toBeNull()
      expect(board?.getAttribute('role')).toBe('status')
      expect(board?.getAttribute('aria-label')).toBe(text.menu.matchScore(3, 4))
      expect(host.querySelectorAll('.match-name')[0]?.textContent).toBe(text.menu.matchYou)
      expect(host.querySelectorAll('.match-name')[1]?.textContent).toBe(opponent === 'kiki' ? 'Kiki' : 'Bruno')
      expect(host.querySelector('.match-target')?.textContent).toBe(text.menu.matchToFive)
      expect(Array.from(host.querySelectorAll('.match-points'), (el) => el.textContent)).toEqual(['3', '4'])
    }
  }
})

it('keeps Quick Play and PvP score bars on their existing classes', async () => {
  const text = copyFor.en
  await act(async () => root.render(
    <BadmintonScoreBar
      text={text}
      pvp={idlePvp}
      shownPoints={12}
      shownMultiplier={2}
      shownTier={1}
      shownStreak={3}
      shownLives={2}
      justMissed={false}
    />,
  ))
  expect(host.querySelector('.score.solo-score')).not.toBeNull()
  expect(host.querySelector('.match-score')).toBeNull()

  await act(async () => root.render(
    <BadmintonScoreBar
      text={text}
      pvp={{ active: true, roomCode: 'ABCD', role: 'host', players: [], streak: 4, rttMs: 32 }}
      shownPoints={0}
      shownMultiplier={1}
      shownTier={0}
      shownStreak={0}
      shownLives={3}
      justMissed={false}
    />,
  ))
  expect(host.querySelector('.score.pvp-hud')).not.toBeNull()
  expect(host.querySelector('.match-score')).toBeNull()
})

it('defines in-flow non-clipped styles for .match-score in src/hud.css', () => {
  const css = readFileSync(resolve(process.cwd(), 'src/hud.css'), 'utf8')
  const matchRule = css.match(/\.arcade \.match-score\s*\{([^}]+)\}/)?.[1] ?? ''
  expect(matchRule).toContain('display: grid')
  expect(matchRule).not.toMatch(/position:\s*absolute/)
  expect(matchRule).toContain('max-width: calc(100% - var(--w-btn) - 8px)')
  const hiddenRule = css.match(/\.arcade :is\(([^)]+)\)\s*\{[^}]*clip-path:\s*inset\(50%\)/)?.[1] ?? ''
  expect(hiddenRule).not.toContain('match-')
})
