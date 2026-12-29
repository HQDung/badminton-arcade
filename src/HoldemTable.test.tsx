import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import {
  applyHoldem, freshHoldemDeck, holdemView, newHoldemMatch, type HoldemAction, type HoldemCard, type HoldemRole,
  type HoldemState,
} from './casiloHoldem'
import { copyFor, type Copy } from './i18n'
import { CasiloEscrow } from './casiloWallet'
import { vi as viCopy } from './i18n.vi'
import { HoldemBoard, HoldemTable } from './HoldemTable'

const SUITS: Record<string, number> = { S: 0, H: 1, D: 2, C: 3 }
const card = (code: string): HoldemCard => {
  const suit = SUITS[code.slice(-1)]!
  const text = code.slice(0, -1)
  const rank = text === 'A' ? 1 : text === 'J' ? 11 : text === 'Q' ? 12 : text === 'K' ? 13 : Number(text)
  return { rank, suit }
}
const hand = (codes: string): HoldemCard[] => codes.split(' ').filter(Boolean).map(card)
const key = (c: HoldemCard) => `${c.rank}-${c.suit}`
function deckTop(top: string): HoldemCard[] {
  const head = hand(top)
  const used = new Set(head.map(key))
  return [...head, ...freshHoldemDeck().filter((c) => !used.has(key(c)))]
}
const fixture = (sbHole: string, bbHole: string, board = ''): string => {
  const sb = sbHole.split(' ').filter(Boolean)
  const bb = bbHole.split(' ').filter(Boolean)
  return [sb[0], bb[0], sb[1], bb[1], ...board.split(' ').filter(Boolean)].join(' ')
}
const match = (sbHole: string, bbHole: string, board = ''): HoldemState =>
  newHoldemMatch(deckTop(fixture(sbHole, bbHole, board)), 'player')
const play = (state: HoldemState, actor: HoldemRole, action: HoldemAction): HoldemState => {
  const result = applyHoldem(state, actor, action)
  if (!result.ok) throw new Error(`${actor} ${action.type} failed: ${result.code}`)
  return result.state
}
const clean = (html: string) => html.replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"')
/** Only the action bar (and footer), so words inside the rules text do not count as controls. */
const actionsHtml = (html: string) => html.slice(html.indexOf('class="he-actions"'), html.indexOf('class="he-help"'))

const renderBoard = (text: Copy, state: HoldemState, role: HoldemRole = 'player', extra: { busyText?: string } = {}) =>
  clean(renderToString(
    <HoldemBoard copy={text.casilo.holdem} view={holdemView(state, role)} onCommand={() => {}} busyText={extra.busyText} />,
  ))

describe('Heads-up Hold’em table UI', () => {
  for (const [locale, text] of [['en', copyFor.en], ['vi', viCopy]] as const) {
    it(`opens as a dialog offering the bot table and a 1v1 room (${locale})`, () => {
      const html = clean(renderToString(<HoldemTable text={text} onClose={() => {}} />))
      const copy = text.casilo.holdem
      expect(html).toContain('class="sheet casilo-sheet casilo-table-sheet"')
      expect(html).toContain(copy.title)
      expect(html).toContain(copy.intro)
      expect(html).toContain(copy.playBot)
      expect(html).toContain(copy.playOnline)
      expect(html).toContain(copy.modesAria)
    })

    it(`seats the opponent above and your hole cards below with the legal preflop actions (${locale})`, () => {
      const copy = text.casilo.holdem
      const state = match('AS KH', 'QS JH')
      const html = renderBoard(text, state)
      // Opponent seat comes before the player's own seat in document order.
      expect(html.indexOf('he-opponent')).toBeLessThan(html.indexOf('he-own'))
      expect(html).toContain(copy.you)
      expect(html).toContain(copy.opponent)
      expect(html).toContain(copy.positions.button)
      expect(html).toContain(copy.positions.bigBlind)
      expect(html).toContain(copy.table(98))
      expect(html).toContain(copy.table(96))
      expect(html).toContain(copy.handLabel(1))
      expect(html).toContain(copy.potLabel(6))
      // Own hole cards are face-up; the opponent's two are face-down.
      expect(html).toContain(copy.cardAria('A', copy.cardSuits[0]))
      expect(html).toContain(copy.cardAria('K', copy.cardSuits[1]))
      expect(html).toContain(copy.hiddenHole(2))
      expect(html).not.toContain(copy.cardAria('Q', copy.cardSuits[0]))
      expect(html).not.toContain(copy.cardAria('J', copy.cardSuits[1]))
      // No flop yet: five empty community slots.
      expect(html.match(/he-card he-slot/g)).toHaveLength(5)
      // Preflop actions: fold, call 2, raise (slider + button), all-in — never check or bet.
      const actions = actionsHtml(html)
      expect(actions).toContain(copy.foldLabel)
      expect(actions).toContain(copy.callLabel(2))
      expect(actions).toContain(copy.allInLabel)
      // Default raise was replaced by explicit Fibonacci totals.
      expect(actions).toContain(copy.raiseLabel(8))
      expect(actions).toContain(copy.raiseLabel(89))
      expect(actions).not.toContain(copy.checkLabel)
      expect(actions).not.toContain(copy.betLabel(8))
      expect(actions).not.toContain('type="range"')
      expect(actions).toContain(copy.amountAria(8, 98))
      expect(html).toContain(copy.yourTurn)
      // Rules read the real constants.
      expect(html).toContain(copy.ruleOrder(2, 4))
      expect(html).toContain(copy.ruleChips(100))
      expect(html).toContain(copy.rules)
    })
  }

  it('shows the flop with community cards, the best-hand label and a bet action for the big blind', () => {
    const text = copyFor.en
    const copy = text.casilo.holdem
    let state = match('AS KH', 'QS JH', '2S 3H 4D 5C 9S')
    state = play(state, 'player', { type: 'call' })
    state = play(state, 'dealer', { type: 'check' })
    const html = renderBoard(text, state, 'dealer') // big blind acts first on the flop
    expect(html).toContain(copy.cardAria('2', copy.cardSuits[0]))
    expect(html).toContain(copy.cardAria('3', copy.cardSuits[1]))
    expect(html).toContain(copy.cardAria('4', copy.cardSuits[2]))
    expect(html.match(/he-card he-slot/g)).toHaveLength(2)
    expect(html).toContain(copy.bestHand(copy.handNames.highCard))
    const actions = actionsHtml(html)
    expect(actions).toContain(copy.checkLabel)
    expect(actions).toContain(copy.betLabel(5))
    expect(actions).toContain(copy.betLabel(89))
    expect(actions).toContain(copy.amountAria(4, 96))
    expect(actions).toContain(copy.foldLabel)
    expect(actions).not.toContain(copy.raiseLabel(5))
    // From the dealer seat the player's hole cards stay hidden.
    expect(html).not.toContain(copy.cardAria('A', copy.cardSuits[0]))
    expect(html).not.toContain(copy.cardAria('K', copy.cardSuits[1]))
    expect(html).toContain(copy.cardAria('Q', copy.cardSuits[0]))
    // The player waiting on the dealer gets no action buttons.
    const waiting = renderBoard(text, state, 'player')
    expect(waiting).toContain(copy.waitingFor(copy.opponent))
    expect(actionsHtml(waiting)).not.toContain(copy.foldLabel)
    expect(actionsHtml(waiting)).not.toContain(copy.checkLabel)
  })

  it('reveals both hole hands and hand names at the showdown and offers the next hand', () => {
    const text = copyFor.en
    const copy = text.casilo.holdem
    let state = match('AS KH', 'QS JH', '2S 3H 4D 5C 9S')
    state = play(state, 'player', { type: 'call' })
    state = play(state, 'dealer', { type: 'check' })
    // Six checks: flop, turn, river for both seats.
    for (let action = 0; action < 6; action += 1) state = play(state, action % 2 === 0 ? 'dealer' : 'player', { type: 'check' })
    expect(state.phase).toBe('handOver')
    const html = renderBoard(text, state)
    expect(html).toContain(copy.youWinHand)
    expect(html).toContain(copy.showdownNote)
    expect(html).toContain(copy.cardAria('Q', copy.cardSuits[0]))
    expect(html).toContain(copy.cardAria('J', copy.cardSuits[1]))
    expect(html).toContain(copy.bestHand(copy.handNames.straight))
    expect(html).not.toContain(copy.hiddenHole(2))
    expect(actionsHtml(html)).toContain(copy.nextHand)
    expect(actionsHtml(html)).not.toContain(copy.foldLabel)
  })

  it('keeps the folded seat cards hidden, names who folded and shows the match verdict with its reason', () => {
    const text = copyFor.en
    const copy = text.casilo.holdem
    const folded = play(match('AS KH', 'QS JH', '2S 3H 4D 5C 9S'), 'player', { type: 'fold' })
    const foldedHtml = renderBoard(text, folded)
    expect(foldedHtml).toContain(copy.opponentWinsHand)
    expect(foldedHtml).toContain(copy.foldedBy(copy.you))
    expect(foldedHtml).toContain(copy.hiddenHole(2))
    expect(foldedHtml).not.toContain(copy.cardAria('Q', copy.cardSuits[0]))
    expect(actionsHtml(foldedHtml)).toContain(copy.nextHand)

    let over = match('AS KH', 'QS JH', '2S 3H 4D 5C 9S')
    over = play(over, 'player', { type: 'allIn' })
    over = play(over, 'dealer', { type: 'call' })
    expect(over.phase).toBe('matchOver')
    const overHtml = renderBoard(text, over)
    expect(overHtml).toContain(copy.matchOver)
    expect(overHtml).toContain(copy.youWinMatch)
    expect(overHtml).toContain(copy.matchReasons.chips)
    expect(actionsHtml(overHtml)).not.toContain(copy.nextHand)
  })

  it('excludes blind-backed or unaffordable table stack from live wager choices', () => {
    const text = copyFor.en
    const copy = text.casilo.holdem
    const state = match('AS KH', 'QS JH')
    const escrow = new CasiloEscrow({ xu: 98, spend: () => {}, earn: () => {} })
    escrow.beginView(1)
    expect(escrow.reserve(2, state)).toBe(true)
    const paddedState = { ...state, chips: { player: 307, dealer: 200 } }
    const view = holdemView(paddedState, 'player')
    const html = actionsHtml(clean(renderToString(
      <HoldemBoard copy={copy} view={view} wallet={escrow} onCommand={() => {}} />,
    )))
    expect(html).toContain(copy.raiseLabel(89))
    expect(html).not.toContain(copy.betLabel(89))
    expect(html).toContain(copy.callLabel(2))
    expect(html).not.toContain(copy.allInLabel)
    // The protocol's padded stack is not a third-party balance: never spend 209 extra Xu.
  })

  it('shows the busy status while the opponent or the network is thinking', () => {
    const text = copyFor.vi
    const copy = text.casilo.holdem
    const state = match('AS KH', 'QS JH')
    const html = renderBoard(text, state, 'dealer', { busyText: copy.waitingFor(copy.opponent) })
    expect(html).toContain(copy.waitingFor(copy.opponent))
    expect(html).toContain(copy.hiddenHole(2))
  })
})
