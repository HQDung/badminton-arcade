import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import {
  applyTienLen, freshTienLenDeck, newTienLenMatch, tienLenView,
  type TienLenAction, type TienLenCard, type TienLenRole, type TienLenState,
} from './casiloTienLen'
import { copyFor, type Copy } from './i18n'
import { vi as viCopy } from './i18n.vi'
import { TienLenBoard, TienLenTable } from './TienLenTable'

const SUITS: Record<string, number> = { S: 0, H: 1, D: 2, C: 3 }
const card = (code: string): TienLenCard => {
  const suit = SUITS[code.slice(-1)]!
  const text = code.slice(0, -1)
  const rank = text === 'A' ? 1 : text === 'J' ? 11 : text === 'Q' ? 12 : text === 'K' ? 13 : Number(text)
  return { rank, suit }
}
const hand = (codes: string): TienLenCard[] => codes.split(' ').filter(Boolean).map(card)
const key = (c: TienLenCard) => `${c.rank}-${c.suit}`
function deckTop(top: string): TienLenCard[] {
  const head = hand(top)
  const used = new Set(head.map(key))
  return [...head, ...freshTienLenDeck().filter((c) => !used.has(key(c)))]
}
const PLAYER = '3S 4S 5H 6D 7C 8S 9H 10D JC QS KH AD 2C'
const DEALER = '3C 4H 5D 6S 7D 8C 9S 10C JD QH KD AC 2D'
const match = (player = PLAYER, dealer = DEALER): TienLenState =>
  newTienLenMatch(deckTop(`${player} ${dealer}`))
const play = (state: TienLenState, actor: TienLenRole, action: TienLenAction): TienLenState => {
  const result = applyTienLen(state, actor, action)
  if (!result.ok) throw new Error(`${actor} ${action.type} failed: ${result.code}`)
  return result.state
}
const clean = (html: string) => html.replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
/** Only the action bar, so words inside the rules text do not count as controls. */
const actionsHtml = (html: string) => html.slice(html.indexOf('class="tl-actions"'), html.indexOf('class="tl-help"'))
const ownHandHtml = (html: string) => html.slice(html.indexOf('tl-own-hand'), html.indexOf('class="tl-actions"'))

const renderBoard = (text: Copy, state: TienLenState, role: TienLenRole = 'player', extra: { busyText?: string } = {}) =>
  clean(renderToString(
    <TienLenBoard copy={text.casilo.tienLen} view={tienLenView(state, role)} onCommand={() => {}} busyText={extra.busyText} />,
  ))

describe('Tiến lên table UI', () => {
  for (const [locale, text] of [['en', copyFor.en], ['vi', viCopy]] as const) {
    it(`opens as a dialog offering the bot table and a 1v1 room (${locale})`, () => {
      const html = clean(renderToString(<TienLenTable text={text} onClose={() => {}} />))
      const copy = text.casilo.tienLen
      expect(html).toContain('class="sheet casilo-sheet casilo-table-sheet"')
      expect(html).toContain(copy.title)
      expect(html).toContain(copy.intro)
      expect(html).toContain(copy.playBot)
      expect(html).toContain(copy.playOnline)
      expect(html).toContain(copy.modesAria)
    })

    it(`seats the opponent above and your 13 cards below with the opening-turn actions (${locale})`, () => {
      const copy = text.casilo.tienLen
      const state = match()
      const html = renderBoard(text, state)
      // Opponent seat comes before the player's own seat in document order.
      expect(html.indexOf('tl-opponent')).toBeLessThan(html.indexOf('tl-own'))
      expect(html).toContain(copy.you)
      expect(html).toContain(copy.opponent)
      expect(html).toContain(copy.chips(100))
      expect(html).toContain(copy.handLabel(1))
      expect(html).toContain(copy.stakeLabel(25))
      expect(html).toContain(copy.cardsLeft(13))
      // The opponent's thirteen cards are face-down backs.
      expect(html.match(/tl-card tl-back/g)).toHaveLength(13)
      // Own hand: thirteen face-up selectable buttons.
      const own = ownHandHtml(html)
      expect(own.match(/class="tl-hand-card"/g)).toHaveLength(13)
      expect(own).toContain(copy.cardAria('3', copy.cardSuits[0]))
      expect(own).toContain(copy.cardAria('2', copy.cardSuits[3]))
      // Nothing on the table yet, and the opening rule is announced with its badge and hint.
      expect(html).toContain(copy.newTrick)
      expect(html).toContain(copy.openingHint)
      expect(html).toContain(copy.openingBadge)
      expect(html).toContain(copy.yourTurn)
      // Opening actions: Play (disabled until a legal selection), Hint, Clear — never Pass, never Next hand.
      const actions = actionsHtml(html)
      expect(actions).toContain(`class="xd-primary tl-play" disabled=""`)
      expect(actions).toContain(copy.playLabel)
      expect(actions).toContain(copy.hintLabel)
      expect(actions).toContain(copy.clearLabel)
      expect(actions).not.toContain(copy.passLabel)
      expect(actions).not.toContain(copy.nextHand)
      // Rules read the real constants and the chosen house rules.
      expect(html).toContain(copy.rules)
      expect(html).toContain(copy.ruleOrder)
      expect(html).toContain(copy.ruleChips(25, 100))
      // A rejected selection is not announced while nothing is picked.
      expect(html).not.toContain(copy.illegalSelection)
    })
  }

  it('shows the played trick and offers Play and Pass to the seat facing it, with no Play when nothing is selected', () => {
    const text = copyFor.en
    const copy = text.casilo.tienLen
    const state = play(match(), 'player', { type: 'play', cards: hand('3S 4S 5H') })
    // The dealer (role) faces the opening 3-4-5 sequence and may beat it or pass.
    const html = renderBoard(text, state, 'dealer')
    expect(html).toContain(copy.trickFrom(copy.opponent))
    expect(html).toContain(copy.kinds.sequence)
    expect(html).toContain(copy.cardAria('3', copy.cardSuits[0]))
    expect(html).toContain(copy.cardAria('4', copy.cardSuits[0]))
    expect(html).toContain(copy.cardAria('5', copy.cardSuits[1]))
    expect(html).not.toContain(copy.newTrick)
    expect(html).toContain(copy.yourTurn)
    // The dealer's own hand is 13 cards; the player's 10 remaining cards stay hidden.
    expect(ownHandHtml(html).match(/class="tl-hand-card"/g)).toHaveLength(13)
    expect(html.match(/tl-card tl-back/g)).toHaveLength(10)
    expect(html).not.toContain(copy.openingHint) // the opening has been played
    const actions = actionsHtml(html)
    expect(actions).toContain(`class="xd-primary tl-play" disabled=""`) // nothing picked yet
    expect(actions).toContain(copy.passLabel)
    expect(actions).toContain(copy.hintLabel)

    // From the player's side the other seat is to act and no actions show.
    const waiting = renderBoard(text, state, 'player')
    expect(waiting).toContain(copy.waitingFor(copy.opponent))
    expect(waiting).toContain(copy.trickFrom(copy.you))
    expect(actionsHtml(waiting)).not.toContain(copy.playLabel)
    expect(actionsHtml(waiting)).not.toContain(copy.passLabel)
    // All selectable cards are disabled while it is not your turn.
    expect(ownHandHtml(waiting).match(/class="tl-hand-card"[^>]*disabled=""/g)).toHaveLength(10)
  })

  it('settles a hand: shows the outcome, the stake note, the revealed opponent cards and the next-hand button', () => {
    const text = copyFor.en
    const copy = text.casilo.tienLen
    let state = match()
    for (const cards of ['3S', '4S 5H 6D 7C', '8S 9H 10D JC QS', 'KH', 'AD', '2C']) {
      state = play(state, 'player', { type: 'play', cards: hand(cards) })
      if (cards !== '2C') state = play(state, 'dealer', { type: 'pass' })
    }
    expect(state.phase).toBe('handOver')
    const html = renderBoard(text, state)
    expect(html).toContain(copy.handWon)
    expect(html).toContain(copy.handWonNote(25))
    expect(html).toContain(copy.chips(125))
    expect(html).toContain(copy.chips(75))
    // The opponent's remaining thirteen cards are revealed face-up; no backs remain.
    expect(html.match(/tl-card tl-back/g)).toBeNull()
    expect(html).toContain(copy.cardsLeft(13))
    expect(html).toContain(copy.cardAria('4', copy.cardSuits[1]))
    expect(html).toContain(copy.cardAria('A', copy.cardSuits[3])) // the dealer's A♣ (clubs = index 3)
    // Between hands only the next-hand button shows.
    const actions = actionsHtml(html)
    expect(actions).toContain(copy.nextHand)
    expect(actions).not.toContain(copy.playLabel)
    expect(actions).not.toContain(copy.passLabel)
    expect(html).not.toContain(copy.openingHint)

    // From the losing seat the outcome flips and the note names the opponent's gain.
    const lost = renderBoard(text, state, 'dealer')
    expect(lost).toContain(copy.handLost)
    expect(lost).toContain(copy.handLostNote(25))
    expect(lost).toContain(copy.nextHand) // the non-leading seat may ask for the next hand too
  })

  it('shows the match verdict with its reason and no next-hand button', () => {
    const text = copyFor.en
    const copy = text.casilo.tienLen
    // Player is 25 chips from breaking the dealer? Give the dealer 25 chips and play a hand out.
    let state = match()
    state = { ...state, chips: { player: 175, dealer: 25 } }
    for (const cards of ['3S', '4S 5H 6D 7C', '8S 9H 10D JC QS', 'KH', 'AD', '2C']) {
      state = play(state, 'player', { type: 'play', cards: hand(cards) })
      if (cards !== '2C') state = play(state, 'dealer', { type: 'pass' })
    }
    expect(state.phase).toBe('matchOver')
    const html = renderBoard(text, state)
    expect(html).toContain(copy.matchOver)
    expect(html).toContain(copy.youWinMatch)
    expect(html).toContain(copy.matchReasons.chips)
    expect(actionsHtml(html)).not.toContain(copy.nextHand)
    expect(actionsHtml(html)).not.toContain(copy.playLabel)

    const lost = renderBoard(text, state, 'dealer')
    expect(lost).toContain(copy.matchOver)
    expect(lost).toContain(copy.youLoseMatch)
  })

  it('shows the busy status while the opponent or the network is thinking', () => {
    const text = copyFor.vi
    const copy = text.casilo.tienLen
    const state = match()
    const html = renderBoard(text, state, 'dealer', { busyText: copy.waitingFor(copy.opponent) })
    expect(html).toContain(copy.waitingFor(copy.opponent))
    expect(html.match(/tl-card tl-back/g)).toHaveLength(13)
  })
})
