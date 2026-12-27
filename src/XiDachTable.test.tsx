import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { applyXiDach, freshXiDachDeck, newXiDachState, xiDachView, type XiDachCard, type XiDachState } from './casiloXiDach'
import { copyFor, type Copy } from './i18n'
import { vi as viCopy } from './i18n.vi'
import { XiDachBoard, XiDachTable } from './XiDachTable'

const SUITS: Record<string, number> = { S: 0, H: 1, D: 2, C: 3 }
const card = (code: string): XiDachCard => {
  const suit = SUITS[code.slice(-1)]!
  const rankText = code.slice(0, -1)
  const rank = rankText === 'A' ? 1 : rankText === 'J' ? 11 : rankText === 'Q' ? 12 : rankText === 'K' ? 13 : Number(rankText)
  return { rank, suit }
}
const key = (c: XiDachCard) => `${c.rank}-${c.suit}`
function deckTop(top: string): XiDachCard[] {
  const head = top.split(' ').filter(Boolean).map(card)
  const used = new Set(head.map(key))
  return [...head, ...freshXiDachDeck().filter((c) => !used.has(key(c)))]
}
const fixture = (player: string, dealer: string, rest = ''): string => {
  const p = player.split(' ').filter(Boolean)
  const d = dealer.split(' ').filter(Boolean)
  const out: string[] = []
  for (let i = 0; i < Math.max(p.length, d.length); i += 1) {
    if (p[i]) out.push(p[i]!)
    if (d[i]) out.push(d[i]!)
  }
  if (rest) out.push(...rest.split(' ').filter(Boolean))
  return out.join(' ')
}
const bet = (top: string, stake = 10, state: XiDachState = newXiDachState()) => {
  const result = applyXiDach(state, 'player', { type: 'bet', stake, deck: deckTop(top) })
  if (!result.ok) throw new Error(result.code)
  return result.state
}
const act = (state: XiDachState, actor: 'player' | 'dealer', action: { type: 'hit' | 'stand' | 'nextHand' }) => {
  const result = applyXiDach(state, actor, action)
  if (!result.ok) throw new Error(result.code)
  return result.state
}
const clean = (html: string) => html.replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"')

const renderBoard = (text: Copy, state: XiDachState, role: 'player' | 'dealer' = 'player') =>
  clean(renderToString(
    <XiDachBoard copy={text.casilo.xiDach} view={xiDachView(state, role)} onCommand={() => {}} />,
  ))

describe('Xì dách table UI', () => {
  for (const [locale, text] of [['en', copyFor.en], ['vi', viCopy]] as const) {
    it(`opens as a dialog offering the bot table and a 1v1 room (${locale})`, () => {
      const html = clean(renderToString(<XiDachTable text={text} onClose={() => {}} />))
      const copy = text.casilo.xiDach
      expect(html).toContain('class="sheet casilo-sheet casilo-table-sheet"')
      expect(html).toContain(copy.title)
      expect(html).toContain(copy.intro)
      expect(html).toContain(copy.playBot)
      expect(html).toContain(copy.playOnline)
      expect(html).toContain(copy.modesAria)
    })

    it('seats the opponent above and your own hand below with legal stake actions (${locale})', () => {
      const copy = text.casilo.xiDach
      const betting = renderBoard(text, newXiDachState())
      expect(betting).toContain(copy.placeBet)
      for (const stake of [5, 10, 20]) expect(betting).toContain(copy.stakeButton(stake))
      expect(betting).toContain(copy.yourTurn)
      // From the dealer's seat the same state waits for the player's stake.
      expect(renderBoard(text, newXiDachState(), 'dealer')).toContain(copy.waitBet)
      // Opponent seat is rendered before the player's own seat in document order.
      expect(betting.indexOf('xd-opponent')).toBeLessThan(betting.indexOf('xd-own'))

      // Player's turn: own cards visible, the dealer's two cards stay face-down.
      const playing = bet(fixture('10S 7D', '9H 6C', '9S'))
      const html = renderBoard(text, playing)
      expect(html).toContain(copy.draw)
      expect(html).toContain(copy.stand)
      expect(html).toContain(copy.yourTurn)
      expect(html).toContain(copy.cardAria('10', copy.cardSuits[0]))
      expect(html).toContain(copy.cardAria('7', copy.cardSuits[2]))
      expect(html).toContain(copy.hiddenCards(2))
      // The dealer's cards are not named anywhere before the reveal.
      expect(html).not.toContain(copy.cardAria('9', copy.cardSuits[1]))
      expect(html).not.toContain(copy.cardAria('6', copy.cardSuits[3]))
      expect(html).toContain(copy.handTotal(17))
      expect(html).toContain(copy.stakeLabel(10))
      expect(html).toContain(copy.handLabel(1))
      expect(html).toContain(copy.chips(100))
      // The rules help explains the chosen policy from the same constants.
      expect(html).toContain(copy.rules)
      expect(html).toContain(copy.ruleDealer(15))
      expect(html).toContain(copy.ruleRanking.standard)
      expect(html).toContain(copy.ruleTies.push)
    })
  }

  it('hides the bot turn actions while the dealer decides and never shows a stake button off-turn', () => {
    const copy = copyFor.en.casilo.xiDach
    const dealerTurn = act(bet(fixture('10S 7D', '9H 5C', '9S')), 'player', { type: 'stand' })
    const waiting = renderBoard(copyFor.en, dealerTurn)
    expect(waiting).toContain(copyFor.en.casilo.xiDach.waitTurn(copyFor.en.casilo.xiDach.dealer))
    expect(waiting).not.toContain(copy.draw)
    expect(waiting).not.toContain(copy.stand)
    // The dealer seat sees its own hand at 14 (below 15): only Draw is offered.
    const dealerView = clean(renderToString(
      <XiDachBoard copy={copyFor.en.casilo.xiDach} view={xiDachView(dealerTurn, 'dealer')} onCommand={() => {}} />,
    ))
    expect(dealerView).toContain(copy.draw)
    expect(dealerView).not.toContain(copy.stand)
    expect(dealerView).toContain(copy.cardAria('9', copy.cardSuits[1]))
    expect(dealerView).not.toContain(copy.cardAria('10', copy.cardSuits[0]))
    expect(dealerView).toContain(copy.hiddenCards(2))
  })

  it('shows the revealed hands, result and match verdict with a next-hand control', () => {
    const text = copyFor.en
    const copy = text.casilo.xiDach
    let state = bet(fixture('10S 8D', '6H 7C', '9S'))
    state = act(state, 'player', { type: 'stand' })
    state = act(state, 'dealer', { type: 'hit' }) // 24 bust
    const html = renderBoard(text, state)
    expect(html).toContain(copy.outcomes.player)
    expect(html).toContain(copy.reasons.dealerBust)
    expect(html).toContain(copy.cardAria('9', copy.cardSuits[0]))
    expect(html).toContain(copy.nextHand)
    expect(html).not.toContain(copy.hiddenCards(2))

    let over: XiDachState = { ...newXiDachState(), chips: { player: 100, dealer: 12 } }
    over = bet(fixture('AS KH', '10S 9H'), 10, over)
    over = act(over, 'player', { type: 'stand' })
    over = act(over, 'dealer', { type: 'stand' })
    expect(over.phase).toBe('matchOver')
    const ended = renderBoard(text, over)
    expect(ended).toContain(copy.matchOver)
    expect(ended).toContain(copy.youWinMatch)
    expect(ended).toContain(copy.matchReasons.chips)
  })

  it('keeps the bot pause as status text while the dealer panel stays hidden', () => {
    const copy = copyFor.vi.casilo.xiDach
    const state = act(bet(fixture('10S 7D', '9H 6C', '9S')), 'player', { type: 'stand' })
    const html = clean(renderToString(
      <XiDachBoard copy={copy} view={xiDachView(state, 'player')} onCommand={() => {}} busyText={copy.dealerThinking} />,
    ))
    expect(html).toContain(copy.dealerThinking)
    expect(html).toContain(copy.hiddenCards(2))
  })
})
