// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  applyXiDach,
  freshXiDachDeck,
  newXiDachState,
  xiDachView,
  type XiDachCard,
  type XiDachState,
} from './casiloXiDach'
import { copyFor } from './i18n'
import { vi } from './i18n.vi'
import { XiDachBoard } from './XiDachTable'

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

const suits: Record<string, number> = { S: 0, H: 1, D: 2, C: 3 }
function deckTop(codes: string): XiDachCard[] {
  const top = codes.split(' ').map((code) => {
    const rankText = code.slice(0, -1)
    const rank = rankText === 'A' ? 1 : rankText === 'J' ? 11 : rankText === 'Q' ? 12 : rankText === 'K' ? 13 : Number(rankText)
    return { rank, suit: suits[code.slice(-1)]! }
  })
  const keys = new Set(top.map((c) => `${c.rank}-${c.suit}`))
  return [...top, ...freshXiDachDeck().filter((c) => !keys.has(`${c.rank}-${c.suit}`))]
}

function lowerBustState(): XiDachState {
  const bet = applyXiDach(newXiDachState(), 'player', { type: 'bet', stake: 8, deck: deckTop('5H 6C 10D 7H 8C 9S') })
  expect(bet.ok).toBe(true)
  if (!bet.ok) throw new Error(bet.code)
  const hit = applyXiDach(bet.state, 'player', { type: 'hit' })
  expect(hit.ok).toBe(true)
  if (!hit.ok) throw new Error(hit.code)
  const done = applyXiDach(hit.state, 'dealer', { type: 'hit' })
  expect(done.ok).toBe(true)
  if (!done.ok) throw new Error(done.code)
  expect(done.state.result?.reason).toBe('lowerTotal')
  return done.state
}

describe('Xi dách lower-total explanations', () => {
  it('explains that the lower bust wins', () => {
    act(() => root.render(<XiDachBoard copy={copyFor.en.casilo.xiDach} view={xiDachView(lowerBustState(), 'player')} onCommand={() => undefined} />))
    expect(container.querySelector('.xd-result span')?.textContent).toBe('Both hands are ngũ linh or bust; the lower total wins.')
    expect(container.textContent).not.toContain('The higher total wins')
  })

  it('uses the equivalent Vietnamese result explanation', () => {
    act(() => root.render(<XiDachBoard copy={vi.casilo.xiDach} view={xiDachView(lowerBustState(), 'player')} onCommand={() => undefined} />))
    expect(container.querySelector('.xd-result span')?.textContent).toBe('Cùng ngũ linh hoặc cùng quắc, bên ít điểm hơn thắng.')
  })
})
