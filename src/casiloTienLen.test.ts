import { describe, expect, it } from 'vitest'
import {
  TIEN_LEN_HAND_SIZE, TIEN_LEN_OPENING_CARD, TIEN_LEN_STAKE, TIEN_LEN_START_CHIPS,
  applyTienLen, classifyTienLen, freshTienLenDeck, isFullTienLenDeck, newTienLenMatch,
  tienLenBeats, tienLenBotChoice, tienLenCardStrength, tienLenHasOpeningCard, tienLenLegal,
  tienLenLegalPlays, tienLenRankLevel, tienLenShuffle, tienLenSuitLevel, tienLenTurn, tienLenView,
  shuffledTienLenDeck, type TienLenAction, type TienLenCard, type TienLenRole, type TienLenState,
} from './casiloTienLen'

const SUITS: Record<string, number> = { S: 0, H: 1, D: 2, C: 3 }
const card = (code: string): TienLenCard => {
  const suit = SUITS[code.slice(-1)]!
  const text = code.slice(0, -1)
  const rank = text === 'A' ? 1 : text === 'J' ? 11 : text === 'Q' ? 12 : text === 'K' ? 13 : Number(text)
  return { rank, suit }
}
const hand = (codes: string): TienLenCard[] => codes.split(' ').filter(Boolean).map(card)
const key = (c: TienLenCard) => `${c.rank}-${c.suit}`
const str = (cards: readonly TienLenCard[]) => cards.map((c) => `${c.rank}${c.suit}`).sort().join(',')

/** Complete 52-card deck whose top cards are exactly `top`, in order. */
function deckTop(top: string): TienLenCard[] {
  const head = hand(top)
  const used = new Set(head.map(key))
  return [...head, ...freshTienLenDeck().filter((c) => !used.has(key(c)))]
}

/** Fresh match: player gets the first 13 cards, dealer the next 13. */
const matchWith = (player: string, dealer: string): TienLenState => {
  const p = player.split(' ').filter(Boolean)
  const d = dealer.split(' ').filter(Boolean)
  if (p.length !== TIEN_LEN_HAND_SIZE) throw new Error(`player needs 13 cards, got ${p.length}`)
  if (d.length !== TIEN_LEN_HAND_SIZE) throw new Error(`dealer needs 13 cards, got ${d.length}`)
  return newTienLenMatch(deckTop(`${p.join(' ')} ${d.join(' ')}`))
}

const play = (state: TienLenState, actor: TienLenRole, action: TienLenAction): TienLenState => {
  const result = applyTienLen(state, actor, action)
  if (!result.ok) throw new Error(`${actor} ${action.type} failed: ${result.code}`)
  return result.state
}

const NEXT_DECK = (): TienLenCard[] => deckTop('3S 3C 4D 5H 6S 7C 8D 9H 10S JC QD KH AS 4S 4C 4H 5S 5C 5D 6C 6D 7S 7D 8S 8C 9S')

// Player holds 3♠ and opens; dealer has no pairs and no four of a kind.
const PLAYER_HAND = '3S 4S 5H 6D 7C 8S 9H 10D JC QS KH AD 2C'
const DEALER_HAND = '3C 4D 5D 6S 7D 8C 9S 10C JD QH KD AC 2D'

describe('Tiến lên cards, order and deck', () => {
  it('builds a full 52-card deck, validates it strictly and shuffles deterministically', () => {
    const deck = freshTienLenDeck()
    expect(deck).toHaveLength(52)
    expect(new Set(deck.map(key)).size).toBe(52)
    expect(isFullTienLenDeck(deck)).toBe(true)
    expect(isFullTienLenDeck(deck.slice(0, 51))).toBe(false)
    expect(isFullTienLenDeck([...deck.slice(0, 51), deck[0]])).toBe(false)
    expect(isFullTienLenDeck([...deck.slice(0, 51), { rank: 14, suit: 0 }])).toBe(false)
    const one = shuffledTienLenDeck(2026)
    expect(one).toEqual(shuffledTienLenDeck(2026))
    expect(one).not.toEqual(shuffledTienLenDeck(2027))
    expect(one).not.toEqual(deck)
    expect(isFullTienLenDeck(one)).toBe(true)
    expect(tienLenShuffle(deck, 0)).toEqual(tienLenShuffle(freshTienLenDeck(), 0))
    expect(tienLenShuffle(deck, 0)).not.toEqual(deck)
  })

  it('orders ranks 3 < 4 < … < K < A < 2 and suits ♠ < ♣ < ♦ < ♥ within a rank', () => {
    const order = ['3S', '3C', '3D', '3H', '4S', '4H', '10S', 'JH', 'QH', 'KH', 'AS', 'AH', '2S', '2C', '2D', '2H']
      .map(card)
    const strengths = order.map((c) => tienLenCardStrength(c))
    for (let i = 1; i < strengths.length; i += 1) {
      expect(strengths[i]!, `${order[i]!.rank}-${order[i]!.suit}`).toBeGreaterThan(strengths[i - 1]!)
    }
    expect(tienLenCardStrength(card('3S'))).toBe(0)
    expect(tienLenCardStrength(card('2H'))).toBe(51)
    expect(tienLenRankLevel(1)).toBe(11) // ace
    expect(tienLenRankLevel(2)).toBe(12) // heo, highest
    expect(tienLenRankLevel(3)).toBe(0)
    expect(tienLenRankLevel(13)).toBe(10) // king
    expect(tienLenSuitLevel(0)).toBe(0) // spades
    expect(tienLenSuitLevel(3)).toBe(1) // clubs
    expect(tienLenSuitLevel(2)).toBe(2) // diamonds
    expect(tienLenSuitLevel(1)).toBe(3) // hearts
    expect(TIEN_LEN_OPENING_CARD).toEqual({ rank: 3, suit: 0 })
    expect(tienLenHasOpeningCard(hand('3S 4H'))).toBe(true)
    expect(tienLenHasOpeningCard(hand('3C 4H'))).toBe(false)
  })
})

describe('Tiến lên combos', () => {
  it('classifies singles, pairs, triples, four of a kind and sequences', () => {
    expect(classifyTienLen(hand('7H'))).toEqual({ kind: 'single', length: 1, high: tienLenCardStrength(card('7H')), cards: hand('7H') })
    expect(classifyTienLen(hand('7D 7S'))?.kind).toBe('pair')
    expect(classifyTienLen(hand('7S 7C 7H'))?.kind).toBe('triple')
    expect(classifyTienLen(hand('7S 7C 7D 7H'))?.kind).toBe('quad')
    expect(classifyTienLen(hand('3S 4C 5H'))).toMatchObject({ kind: 'sequence', length: 3, high: tienLenCardStrength(card('5H')) })
    expect(classifyTienLen(hand('10D JC QS KH AD'))).toMatchObject({ kind: 'sequence', length: 5, high: tienLenCardStrength(card('AD')) })
    expect(classifyTienLen(hand('QH KD AS'))?.kind).toBe('sequence') // Q-K-A, ace high
    expect(classifyTienLen(hand('3S 4C 5H 6D 7S 8C 9H 10D JC QS KH AD'))?.length).toBe(12)
    expect(classifyTienLen(hand('7S 8S 9S 10S JC QD KH AS'))).toMatchObject({ kind: 'sequence', length: 8 })
    // The 2 never joins a sequence, and sequences never wrap.
    expect(classifyTienLen(hand('KH AD 2C'))).toBeNull()
    expect(classifyTienLen(hand('AD 2C 3S'))).toBeNull()
    expect(classifyTienLen(hand('AS 2C 3D'))).toBeNull()
    // Sequences need three or more cards.
    expect(classifyTienLen(hand('3S 4C'))).toBeNull()
    // Gaps, duplicate ranks and bogus shapes are rejected.
    expect(classifyTienLen(hand('3S 4C 6H'))).toBeNull()
    expect(classifyTienLen(hand('3S 3C 4H'))).toBeNull()
    expect(classifyTienLen(hand('3S 3C 4D 5H'))).toBeNull()
    expect(classifyTienLen(hand('3S 3S'))).toBeNull() // duplicate card
    expect(classifyTienLen([])).toBeNull()
  })

  it('recognises three and four consecutive pairs, rejecting broken runs and any pair of 2s', () => {
    const three = classifyTienLen(hand('8H 8S 9H 9S 10H 10S'))
    const four = classifyTienLen(hand('3S 3C 4S 4C 5S 5C 6S 6C'))
    expect(three).toMatchObject({ kind: 'threePairs', length: 6, high: 31 })
    expect(four).toMatchObject({ kind: 'fourPairs', length: 8, high: 13 })
    expect(classifyTienLen(hand('8S 8C 9S 9C 10S 10H 11'))).toBeNull() // invalid rank
    expect(classifyTienLen(hand('8S 8C 9S 9C 10S 11C'))).toBeNull() // not pairs
    expect(classifyTienLen(hand('8S 8C 9S 9C 11S 11H'))).toBeNull() // broken run
    expect(classifyTienLen(hand('8S 8C 9S 9C 9D 9H 10S 10C'))).toBeNull() // not exactly four pairs
    expect(classifyTienLen(hand('10S 10C JS JC 2S 2H'))).toBeNull() // 2 never joins
    expect(classifyTienLen(hand('KS KC AS AH 2S 2H'))).toBeNull() // no wrap either
    expect(classifyTienLen(hand('3S 4C 5H 6D 7S 8C 9H 10D'))).toMatchObject({ kind: 'sequence', length: 8 })
  })

  it('applies the Southern chopping hierarchy in both directions', () => {
    const one2 = classifyTienLen(hand('2H'))!
    const two2 = classifyTienLen(hand('2S 2H'))!
    const ace = classifyTienLen(hand('AH'))!
    const quadLow = classifyTienLen(hand('4S 4C 4D 4H'))!
    const quadHigh = classifyTienLen(hand('5S 5C 5D 5H'))!
    const threeLow = classifyTienLen(hand('3S 3C 4S 4C 5S 5C'))!
    const threeHigh = classifyTienLen(hand('4S 4D 5S 5D 6S 6D'))!
    const fourLow = classifyTienLen(hand('3S 3H 4S 4H 5S 5H 6S 6H'))!
    const fourHigh = classifyTienLen(hand('4S 4H 5S 5H 6S 6H 7S 7H'))!
    for (const fourPairs of [fourLow, fourHigh]) {
      for (const beaten of [one2, two2, threeLow, quadLow]) {
        if (fourPairs === fourHigh || beaten !== threeLow) expect(tienLenBeats(fourPairs!, beaten)).toBe(true)
        expect(tienLenBeats(beaten, fourPairs!)).toBe(false)
      }
    }
    expect(tienLenBeats(threeLow!, one2)).toBe(true)
    expect(tienLenBeats(threeLow!, two2)).toBe(false)
    expect(tienLenBeats(threeLow!, ace)).toBe(false)
    expect(tienLenBeats(one2, threeLow!)).toBe(false)
    expect(tienLenBeats(two2, threeLow!)).toBe(false)
    expect(tienLenBeats(threeHigh!, threeLow!)).toBe(true)
    expect(tienLenBeats(threeLow!, threeHigh!)).toBe(false)
    expect(tienLenBeats(fourHigh!, fourLow!)).toBe(true)
    expect(tienLenBeats(fourLow!, fourHigh!)).toBe(false)
    expect(tienLenBeats(quadLow, threeLow!)).toBe(false)
    expect(tienLenBeats(quadHigh, quadLow)).toBe(true)
  })

  it('enumerates complete consecutive-pair chops and lets the reducer accept them', () => {
    const low3 = hand('3S 3C 4S 4C 5S 5C')
    const low4 = hand('3S 3H 4S 4H 5S 5H 6S 6H')
    expect(tienLenLegalPlays(low3, classifyTienLen(hand('2H')), false)).toHaveLength(1)
    expect(tienLenLegalPlays(low3, classifyTienLen(hand('2S 2H')), false)).toEqual([])
    expect(tienLenLegalPlays(low4, classifyTienLen(hand('2S 2H')), false).map((combo) => combo.kind)).toEqual(['fourPairs'])
    expect(tienLenLegalPlays([...low4, ...hand('7S 7C')], classifyTienLen(hand('2S')), false).filter((combo) => combo.kind === 'fourPairs')).toHaveLength(2)
    expect(tienLenLegalPlays([...low4, ...hand('7S 7C')], classifyTienLen(hand('4S 4D 4H 4C')), false).map((combo) => combo.kind)).toEqual(['fourPairs', 'fourPairs'])
    const state = matchWith('3S 3C 4S 4C 5S 5C 7C 8D 9H 10S JC QD KH', '3D 4H 5D 6S 7D 8C 9S 10C JD QH KD AC 2D')
    expect(tienLenView(state, 'player').opening).toBe(true)
    const applied = applyTienLen(state, 'player', { type: 'play', cards: low3 })
    expect(applied.ok).toBe(true)
    if (applied.ok) expect(applied.state.trick).toMatchObject({ kind: 'threePairs', length: 6, by: 'player' })
  })

  it('beats only with the same combo type and length at a higher key, plus four of a kind on the 2s', () => {
    const single = (c: string) => classifyTienLen(hand(c))!
    const pair = (c: string) => classifyTienLen(hand(c))!
    expect(tienLenBeats(single('4S'), single('3H'))).toBe(true)
    expect(tienLenBeats(single('3C'), single('3H'))).toBe(false) // clubs is lower than hearts
    expect(tienLenBeats(single('4S'), null)).toBe(true)
    expect(tienLenBeats(pair('8S 8C'), pair('7S 7H'))).toBe(true)
    expect(tienLenBeats(pair('8S 8C'), pair('9C 9D'))).toBe(false)
    // Same-rank pairs compare by their highest suit: ♠♣ < ♦♥.
    expect(tienLenBeats(classifyTienLen(hand('8C 8S'))!, classifyTienLen(hand('8D 8H'))!)).toBe(false)
    expect(tienLenBeats(classifyTienLen(hand('8D 8H'))!, classifyTienLen(hand('8C 8S'))!)).toBe(true)
    // Different type or different sequence length never beats.
    expect(tienLenBeats(pair('9S 9C'), single('8H'))).toBe(false)
    expect(tienLenBeats(single('9S'), pair('8S 8H'))).toBe(false)
    expect(tienLenBeats(single('2S'), single('AH'))).toBe(true)
    const seq3 = classifyTienLen(hand('4S 5C 6H'))!
    const seq4 = classifyTienLen(hand('4S 5C 6H 7D'))!
    expect(tienLenBeats(seq3, classifyTienLen(hand('3S 4C 5H'))!)).toBe(true)
    expect(tienLenBeats(seq3, seq4)).toBe(false) // different length
    expect(tienLenBeats(seq4, seq3)).toBe(false)
    expect(tienLenBeats(classifyTienLen(hand('5S 6C 7H'))!, seq3)).toBe(true)
    expect(tienLenBeats(classifyTienLen(hand('QH KD AS'))!, classifyTienLen(hand('JD QS KH'))!)).toBe(true)
    // Four of a kind beats a single 2 and a pair of 2s, nothing else normal.
    const quad = classifyTienLen(hand('9S 9C 9D 9H'))!
    expect(tienLenBeats(quad, single('2H'))).toBe(true)
    expect(tienLenBeats(quad, pair('2S 2D'))).toBe(true)
    expect(tienLenBeats(quad, single('AH'))).toBe(false)
    expect(tienLenBeats(quad, pair('AS AH'))).toBe(false)
    expect(tienLenBeats(quad, classifyTienLen(hand('8S 8C 8D 8H'))!)).toBe(true) // higher quad beats lower quad
    expect(tienLenBeats(single('2H'), quad)).toBe(false)
    expect(tienLenBeats(pair('2S 2H'), quad)).toBe(false)
    expect(tienLenBeats(classifyTienLen(hand('10D JC QS KH AD'))!, quad)).toBe(false)
  })
})

describe('Tiến lên legal plays and bot helpers', () => {
  it('enumerates the playable combos from a hand, weakest first', () => {
    const handCards = hand(PLAYER_HAND)
    const plays = tienLenLegalPlays(handCards, null, false)
    expect(plays.length).toBeGreaterThan(13)
    // Leading: weakest combo first — the single 3♠.
    expect(plays[0]).toMatchObject({ kind: 'single', high: 0 })
    expect(str(plays[0]!.cards)).toBe(str(hand('3S')))
    for (let i = 1; i < plays.length; i += 1) expect(plays[i]!.high).toBeGreaterThanOrEqual(plays[i - 1]!.high)
    // Singles for every card; the 3-4-5 sequence is there; the 2 never joins a sequence.
    expect(plays.filter((p) => p.kind === 'single')).toHaveLength(13)
    expect(plays.some((p) => p.kind === 'sequence' && p.length === 3 && str(p.cards) === str(hand('3S 4S 5H')))).toBe(true)
    expect(plays.some((p) => p.kind === 'sequence' && p.cards.some((c) => c.rank === 2))).toBe(false)
    // Opening: only combos containing 3♠ are playable.
    const opening = tienLenLegalPlays(handCards, null, true)
    expect(opening.length).toBeGreaterThan(0)
    expect(opening.every((p) => tienLenHasOpeningCard(p.cards))).toBe(true)
    expect(opening.some((p) => p.kind === 'sequence' && p.length === 3)).toBe(true)
    expect(opening.some((p) => p.kind === 'single' && p.high === 0)).toBe(true)
  })

  it('finds beating plays against a trick, including four of a kind on a 2', () => {
    // Against a single 2♥ only a four of a kind beats it.
    const vsTwo = tienLenLegalPlays(hand('9S 9C 9D 9H 3C 4D'), classifyTienLen(hand('2H'))!, false)
    expect(vsTwo.map((p) => p.kind)).toEqual(['quad'])
    // Against a single 5♥: higher singles only (no pairs/triples/sequences).
    const vsFive = tienLenLegalPlays(hand('5C 5D 5H 7S 2C'), classifyTienLen(hand('5H'))!, false)
    expect(vsFive.every((p) => p.kind === 'single')).toBe(true)
    expect(vsFive.map((p) => p.cards[0]!.rank)).toEqual([7, 2]) // 7♠ first, then 2♣
    // Against a pair of 2s: a four of a kind can beat it.
    const vsTwoPair = tienLenLegalPlays(hand('4S 4C 4D 4H'), classifyTienLen(hand('2S 2D'))!, false)
    expect(vsTwoPair).toHaveLength(1)
    expect(vsTwoPair[0]!.kind).toBe('quad')
    // Nothing beats a higher four of a kind without a higher four of a kind.
    expect(tienLenLegalPlays(hand('3S 4C 5H 6D 7S 8C 9H 10D'), classifyTienLen(hand('4S 4C 4D 4H'))!, false)).toEqual([])
    expect(tienLenLegalPlays(hand('AS AC AD AH'), classifyTienLen(hand('4S 4C 4D 4H'))!, false).map((p) => p.kind)).toEqual(['quad'])
  })

  it('lets the bot choose only legal plays from its redacted view and pass when stuck', () => {
    const state = matchWith(PLAYER_HAND, DEALER_HAND) // player holds 3♠ and opens
    const view = tienLenView(state, 'player')
    expect(view.opening).toBe(true)
    const openingChoice = tienLenBotChoice(view)
    expect(openingChoice).not.toBeNull()
    expect(openingChoice!.type).toBe('play')
    if (openingChoice!.type !== 'play') return
    expect(classifyTienLen(openingChoice!.cards)).not.toBeNull()
    expect(tienLenHasOpeningCard(openingChoice!.cards)).toBe(true)
    expect(applyTienLen(state, 'player', openingChoice!).ok).toBe(true)
    // Dealer facing a single 2♥ holding no quad passes.
    const stuck: TienLenState = {
      ...state, turn: 'dealer', trick: { cards: hand('2H'), kind: 'single', length: 1, high: tienLenCardStrength(card('2H')), by: 'player' }, leader: 'player', opening: false,
    }
    expect(tienLenBotChoice(tienLenView(stuck, 'dealer'))).toEqual({ type: 'pass' })
  })

  it('plays a complete bot-vs-bot match through views only, keeping chips constant and moves legal', () => {
    let state = newTienLenMatch(shuffledTienLenDeck(777001))
    let steps = 0
    const seen = { play: 0, pass: 0, nextHand: 0 }
    while (state.phase !== 'matchOver' && steps < 4000) {
      steps += 1
      expect(state.chips.player + state.chips.dealer).toBe(2 * TIEN_LEN_START_CHIPS)
      const actor = tienLenTurn(state)!
      const role: TienLenRole = actor
      // The bot only ever sees its own redacted view (JSON round trip proves it).
      const view = JSON.parse(JSON.stringify(tienLenView(state, role)))
      const choice = tienLenBotChoice(view)
      expect(choice, `${role} ${state.phase}`).not.toBeNull()
      const action: TienLenAction = choice!.type === 'nextHand'
        ? { type: 'nextHand', deck: shuffledTienLenDeck(steps * 104729) }
        : choice!
      const result = applyTienLen(state, role, action)
      expect(result.ok, `${role} ${JSON.stringify(choice)} in ${state.phase}`).toBe(true)
      if (!result.ok) break
      if (choice!.type !== 'nextHand') expect(tienLenLegal(state, role), `${role} ${choice!.type}`).toContain(choice!.type)
      seen[choice!.type] += 1
      state = result.state
    }
    expect(state.phase).toBe('matchOver')
    expect(state.matchEndReason).toBe('chips')
    expect(['player', 'dealer']).toContain(state.winner)
    expect(state.chips[state.winner!]).toBeGreaterThanOrEqual(TIEN_LEN_START_CHIPS + TIEN_LEN_STAKE)
    expect(TIEN_LEN_STAKE).toBe(25)
    expect(state.chips[state.winner === 'player' ? 'dealer' : 'player']).toBeLessThan(TIEN_LEN_STAKE)
    expect(seen.play).toBeGreaterThan(20)
    expect(seen.nextHand).toBeGreaterThan(0)
  })
})

describe('Tiến lên match state and reducer', () => {
  it('deals 13 cards each, sorts hands ascending, and lets the 3♠ holder open', () => {
    const state = matchWith(PLAYER_HAND, DEALER_HAND)
    expect(state.phase).toBe('playing')
    expect(state.handNumber).toBe(1)
    expect(state.chips).toEqual({ player: 100, dealer: 100 })
    expect(state.hands.player).toHaveLength(13)
    expect(state.hands.dealer).toHaveLength(13)
    expect(state.opening).toBe(true)
    expect(state.leader).toBe('player') // player holds 3♠
    expect(state.turn).toBe('player')
    expect(tienLenTurn(state)).toBe('player')
    expect(tienLenLegal(state, 'player')).toEqual(['play'])
    expect(tienLenLegal(state, 'dealer')).toEqual([])
    // Hands are sorted ascending and disjoint.
    const pKeys = state.hands.player.map(key)
    expect(new Set(pKeys).size).toBe(13)
    for (let i = 1; i < state.hands.player.length; i += 1) {
      expect(tienLenCardStrength(state.hands.player[i]!)).toBeGreaterThanOrEqual(tienLenCardStrength(state.hands.player[i - 1]!))
    }
    expect(pKeys.some((k) => state.hands.dealer.map(key).includes(k))).toBe(false)
    expect(state.hands.player[0]).toEqual({ rank: 3, suit: 0 }) // 3♠ is the lowest card in hand

    // When the dealer holds 3♠, the dealer opens instead.
    const swapped = matchWith(DEALER_HAND, PLAYER_HAND)
    expect(swapped.leader).toBe('dealer')
    expect(swapped.turn).toBe('dealer')
    expect(tienLenLegal(swapped, 'dealer')).toEqual(['play'])
  })

  it('requires 3♠ in the opening play and asks the other seat to beat or pass', () => {
    const state = matchWith(PLAYER_HAND, DEALER_HAND)
    // Opening without 3♠ is refused.
    expect(applyTienLen(state, 'player', { type: 'play', cards: hand('4S') })).toEqual({ ok: false, code: 'illegal_action' })
    expect(applyTienLen(state, 'player', { type: 'play', cards: hand('4S 5H 6D') })).toEqual({ ok: false, code: 'illegal_action' })
    // Opening with 3♠ (single) is legal; the dealer then faces a single 3♠.
    const next = play(state, 'player', { type: 'play', cards: hand('3S') })
    expect(next.turn).toBe('dealer')
    expect(next.opening).toBe(false)
    expect(next.trick).toMatchObject({ kind: 'single', length: 1, high: 0, by: 'player' })
    expect(next.leader).toBe('player')
    expect(next.hands.player).toHaveLength(12)
    expect(tienLenLegal(next, 'dealer')).toEqual(['play', 'pass'])
    // Dealer cannot beat 3♠ with a pair, a sequence or cards not in hand; a higher single is fine.
    const facing: TienLenState = { ...matchWith(PLAYER_HAND, DEALER_HAND), turn: 'dealer', trick: next.trick, leader: 'player', opening: false }
    expect(applyTienLen(facing, 'dealer', { type: 'play', cards: hand('3C 3C') })).toEqual({ ok: false, code: 'illegal_action' }) // duplicate cards
    expect(applyTienLen(facing, 'dealer', { type: 'play', cards: hand('3C 4D') })).toEqual({ ok: false, code: 'illegal_action' }) // invalid combo
    expect(applyTienLen(facing, 'dealer', { type: 'play', cards: hand('3C 4D 5D') })).toEqual({ ok: false, code: 'illegal_action' }) // sequence doesn't beat single
    expect(applyTienLen(facing, 'dealer', { type: 'play', cards: hand('2S 2C') })).toEqual({ ok: false, code: 'illegal_action' }) // pair doesn't beat single
    expect(applyTienLen(facing, 'dealer', { type: 'play', cards: hand('9D') })).toEqual({ ok: false, code: 'illegal_action' }) // not in dealer's hand
    expect(applyTienLen(facing, 'dealer', { type: 'play', cards: hand('4D') })).toMatchObject({ ok: true })
    expect(applyTienLen(state, 'dealer', { type: 'play', cards: hand('4D') })).toEqual({ ok: false, code: 'wrong_turn' })
    expect(applyTienLen(state, 'dealer', { type: 'pass' })).toEqual({ ok: false, code: 'wrong_turn' })
  })

  it('reopens the trick for the leader after a pass; a leader may not pass', () => {
    let state = matchWith(PLAYER_HAND, DEALER_HAND)
    expect(applyTienLen(state, 'player', { type: 'pass' })).toEqual({ ok: false, code: 'illegal_action' }) // nothing to pass on when leading
    state = play(state, 'player', { type: 'play', cards: hand('3S 4S 5H') }) // opening 3-4-5 sequence
    expect(state.trick).toMatchObject({ kind: 'sequence', length: 3, by: 'player' })
    // Dealer beats it with a higher 3-card sequence, the player passes: the dealer leads again.
    state = play(state, 'dealer', { type: 'play', cards: hand('4D 5D 6S') })
    expect(state.turn).toBe('player')
    state = play(state, 'player', { type: 'pass' })
    expect(state.trick).toBeNull()
    expect(state.turn).toBe('dealer')
    expect(state.leader).toBe('dealer')
    expect(tienLenLegal(state, 'dealer')).toEqual(['play']) // free lead, no pass
    // New trick: dealer leads a single 7♦; the player answers with a higher single 8♠.
    state = play(state, 'dealer', { type: 'play', cards: hand('7D') })
    expect(state.leader).toBe('dealer')
    expect(state.turn).toBe('player')
    state = play(state, 'player', { type: 'play', cards: hand('8S') })
    expect(state.trick).toMatchObject({ kind: 'single', by: 'player' })
    expect(state.turn).toBe('dealer')
    expect(state.leader).toBe('player')
    expect(state.hands.player).toHaveLength(9) // 13 - 3 (opening sequence) - 1 (8♠)
  })

  it('ends a hand when a seat plays its last card, moves the stake and starts the next hand with the winner leading', () => {
    let state = matchWith(PLAYER_HAND, DEALER_HAND)
    state = play(state, 'player', { type: 'play', cards: hand('3S') }) // 12 left
    state = play(state, 'dealer', { type: 'pass' })
    state = play(state, 'player', { type: 'play', cards: hand('4S 5H 6D 7C') }) // 8 left
    state = play(state, 'dealer', { type: 'pass' })
    state = play(state, 'player', { type: 'play', cards: hand('8S 9H 10D JC QS') }) // 3 left: KH AD 2C
    expect(state.hands.player).toHaveLength(3)
    state = play(state, 'dealer', { type: 'pass' })
    state = play(state, 'player', { type: 'play', cards: hand('KH') })
    state = play(state, 'dealer', { type: 'pass' })
    state = play(state, 'player', { type: 'play', cards: hand('AD') })
    state = play(state, 'dealer', { type: 'pass' })
    state = play(state, 'player', { type: 'play', cards: hand('2C') })
    expect(state.phase).toBe('handOver')
    expect(state.hands.player).toHaveLength(0)
    expect(state.result).toMatchObject({ handNumber: 1, winner: 'player', stake: TIEN_LEN_STAKE, loserCards: 13 })
    expect(state.chips).toEqual({ player: 125, dealer: 75 })
    expect(state.winner).toBeNull()
    expect(tienLenLegal(state, 'player')).toEqual(['nextHand'])
    expect(tienLenLegal(state, 'dealer')).toEqual(['nextHand'])
    expect(tienLenTurn(state)).toBe('player')
    // Next hand: only from handOver, with a full deck; the previous winner leads.
    expect(applyTienLen(state, 'player', { type: 'nextHand', deck: NEXT_DECK().slice(0, 51) })).toEqual({ ok: false, code: 'bad_deck' })
    state = play(state, 'player', { type: 'nextHand', deck: NEXT_DECK() })
    expect(state.phase).toBe('playing')
    expect(state.handNumber).toBe(2)
    expect(state.turn).toBe('player')
    expect(state.leader).toBe('player')
    expect(state.opening).toBe(false) // no 3♠ requirement after the match's opening play
    expect(state.trick).toBeNull()
    expect(state.result).toBeNull()
    expect(state.chips).toEqual({ player: 125, dealer: 75 })
    expect(state.hands.player).toHaveLength(13)
    // On hand 2 a play without 3♠ is fine even if the leader holds 3♠.
    expect(applyTienLen(state, 'player', { type: 'play', cards: hand('4D') })).toMatchObject({ ok: true })
  })

  it('ends the match when a seat can no longer cover the stake, and refuses commands after that', () => {
    let state = matchWith(PLAYER_HAND, DEALER_HAND)
    state = { ...state, chips: { player: 195, dealer: 5 } }
    state = play(state, 'player', { type: 'play', cards: hand('3S') })
    state = play(state, 'dealer', { type: 'pass' })
    state = play(state, 'player', { type: 'play', cards: hand('4S 5H 6D 7C') }) // 8 left
    state = play(state, 'dealer', { type: 'pass' })
    state = play(state, 'player', { type: 'play', cards: hand('8S 9H 10D JC QS') }) // 3 left: KH AD 2C
    state = play(state, 'dealer', { type: 'pass' })
    state = play(state, 'player', { type: 'play', cards: hand('KH') })
    expect(state.phase).toBe('playing')
    state = play(state, 'dealer', { type: 'pass' })
    state = play(state, 'player', { type: 'play', cards: hand('AD') })
    state = play(state, 'dealer', { type: 'pass' })
    state = play(state, 'player', { type: 'play', cards: hand('2C') })
    expect(state.phase).toBe('matchOver')
    expect(state.winner).toBe('player')
    expect(state.matchEndReason).toBe('chips')
    expect(state.chips).toEqual({ player: 200, dealer: 0 })
    expect(state.result?.stake).toBe(5) // only what the loser could cover (5 < stake 25)
    expect(tienLenLegal(state, 'player')).toEqual([])
    expect(tienLenLegal(state, 'dealer')).toEqual([])
    expect(tienLenTurn(state)).toBeNull()
    expect(applyTienLen(state, 'player', { type: 'nextHand', deck: NEXT_DECK() })).toEqual({ ok: false, code: 'wrong_phase' })
    expect(applyTienLen(state, 'player', { type: 'play', cards: hand('3S') })).toEqual({ ok: false, code: 'wrong_phase' })
    expect(applyTienLen(state, 'player', { type: 'pass' })).toEqual({ ok: false, code: 'wrong_phase' })
  })

  it('lets either seat ask for the next hand from handOver and refuses it while playing', () => {
    const state = matchWith(PLAYER_HAND, DEALER_HAND)
    expect(applyTienLen(state, 'player', { type: 'nextHand', deck: NEXT_DECK() })).toEqual({ ok: false, code: 'illegal_action' })
    const tiny: TienLenState = { ...state, hands: { player: [card('3S')], dealer: state.hands.dealer }, opening: true, turn: 'player', leader: 'player' }
    const done = play(tiny, 'player', { type: 'play', cards: hand('3S') })
    expect(done.phase).toBe('handOver')
    // The non-leader seat (dealer) can request the next hand too.
    const next = play(done, 'dealer', { type: 'nextHand', deck: NEXT_DECK() })
    expect(next.handNumber).toBe(2)
    expect(next.turn).toBe('player') // previous winner (player) leads
  })
})

describe('Tiến lên redacted views', () => {
  it('shows a seat its own hand and the public trick but never the opponent cards', () => {
    let state = matchWith(PLAYER_HAND, DEALER_HAND)
    state = play(state, 'player', { type: 'play', cards: hand('3S') })
    const playerView = tienLenView(state, 'player')
    const dealerView = tienLenView(state, 'dealer')
    expect(playerView.yourHand).toEqual(state.hands.player)
    expect(dealerView.yourHand).toEqual(state.hands.dealer)
    expect(playerView.yourHand).toHaveLength(12)
    expect(playerView.opponentCards).toBe(13)
    expect(dealerView.opponentCards).toBe(12)
    expect(dealerView.trick).toMatchObject({ kind: 'single', length: 1, high: 0, by: 'player' })
    expect(playerView.trick).toEqual(dealerView.trick)
    expect(playerView.reveal).toBeNull()
    expect(dealerView.reveal).toBeNull()
    expect(playerView.result).toBeNull()
    expect(playerView.legal).toEqual([]) // not the player's turn
    expect(dealerView.legal).toEqual(['play', 'pass'])
    expect(Object.keys(dealerView)).toEqual([
      'you', 'phase', 'turn', 'handNumber', 'chips', 'stake', 'yourHand', 'opponentCards', 'trick',
      'opening', 'openingCard', 'legal', 'result', 'reveal', 'winner', 'matchEndReason',
    ])
    // The dealer view never carries any of the player's cards or any deck.
    const dealerText = JSON.stringify(dealerView)
    for (const card of state.hands.player) {
      expect(dealerText, `leaked ${card.rank}-${card.suit}`).not.toContain(`{"rank":${card.rank},"suit":${card.suit}}`)
    }
    expect(dealerText).not.toContain('"deck"')
    expect(JSON.stringify(playerView)).not.toContain('"deck"')
    // opening is only announced to the seat that owes it (the leader of the very first play).
    expect(tienLenView(matchWith(PLAYER_HAND, DEALER_HAND), 'player').opening).toBe(true)
    expect(tienLenView(matchWith(PLAYER_HAND, DEALER_HAND), 'dealer').opening).toBe(false)
  })

  it('reveals both remaining hands only when the hand is settled', () => {
    const state = matchWith(PLAYER_HAND, DEALER_HAND)
    expect(tienLenView(state, 'player').reveal).toBeNull()
    expect(tienLenView(state, 'dealer').reveal).toBeNull()
    const tiny: TienLenState = { ...state, hands: { player: [card('3S')], dealer: state.hands.dealer }, opening: true, turn: 'player', leader: 'player' }
    const done = play(tiny, 'player', { type: 'play', cards: hand('3S') })
    expect(done.phase).toBe('handOver')
    const playerView = tienLenView(done, 'dealer')
    expect(playerView.reveal).toEqual({ player: [], dealer: done.hands.dealer })
    expect(playerView.result).toMatchObject({ winner: 'player', stake: TIEN_LEN_STAKE })
    expect(tienLenView(done, 'player').reveal).toEqual(playerView.reveal)
    expect(tienLenView(done, 'dealer').opening).toBe(false)
  })
})
