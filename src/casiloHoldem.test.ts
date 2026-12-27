import { describe, expect, it } from 'vitest'
import {
  HOLDEM_BIG_BLIND, HOLDEM_SMALL_BLIND, HOLDEM_START_CHIPS,
  applyHoldem, bestHoldemHand, compareHoldemValues, evaluateFiveHoldem, freshHoldemDeck, holdemBotChoice,
  holdemCategoryRank, holdemLegalInfo, holdemPotNow, holdemToAct, holdemTurn, holdemView, holdemShuffle,
  isFullHoldemDeck, newHoldemMatch, shuffledHoldemDeck,
  type HoldemAction, type HoldemCard, type HoldemRole, type HoldemState,
} from './casiloHoldem'

const SUITS: Record<string, number> = { S: 0, H: 1, D: 2, C: 3 }
const card = (code: string): HoldemCard => {
  const suit = SUITS[code.slice(-1)]!
  const text = code.slice(0, -1)
  const rank = text === 'A' ? 1 : text === 'J' ? 11 : text === 'Q' ? 12 : text === 'K' ? 13 : Number(text)
  return { rank, suit }
}
const hand = (codes: string): HoldemCard[] => codes.split(' ').filter(Boolean).map(card)
const key = (c: HoldemCard) => `${c.rank}-${c.suit}`

/** Full deck whose top cards are exactly `top`, in order. */
function deckTop(top: string): HoldemCard[] {
  const head = hand(top)
  const used = new Set(head.map(key))
  return [...head, ...freshHoldemDeck().filter((c) => !used.has(key(c)))]
}

/**
 * Deal order heads-up: button (small blind) first, big blind second, button,
 * big blind, then the board cards. `sbHole` is the button's two cards,
 * `bbHole` the other seat's two, `board` the flop/turn/river cards drawn next.
 */
const fixture = (sbHole: string, bbHole: string, board = ''): string => {
  const sb = sbHole.split(' ').filter(Boolean)
  const bb = bbHole.split(' ').filter(Boolean)
  return [sb[0], bb[0], sb[1], bb[1], ...board.split(' ').filter(Boolean)].join(' ')
}

/** Fresh match with the button on `player` (player posts SB 2, dealer BB 4). */
const match = (sbHole: string, bbHole: string, board = '', button: HoldemRole = 'player'): HoldemState =>
  newHoldemMatch(deckTop(fixture(sbHole, bbHole, board)), button)

const play = (state: HoldemState, actor: HoldemRole, action: HoldemAction): HoldemState => {
  const result = applyHoldem(state, actor, action)
  if (!result.ok) throw new Error(`${actor} ${action.type} failed: ${result.code}`)
  return result.state
}
const NEXT_DECK = (): HoldemCard[] => deckTop(fixture('AS KH', 'QS JH', '2S 3H 4D 5C 6S'))
const next = (state: HoldemState, actor: HoldemRole = 'player', deck = NEXT_DECK()): HoldemState =>
  play(state, actor, { type: 'nextHand', deck })

describe('Hold’em cards, deck and hand evaluation', () => {
  it('builds a full 52-card deck, validates it strictly and shuffles deterministically', () => {
    const deck = freshHoldemDeck()
    expect(deck).toHaveLength(52)
    expect(new Set(deck.map(key)).size).toBe(52)
    expect(isFullHoldemDeck(deck)).toBe(true)
    expect(isFullHoldemDeck(deck.slice(0, 51))).toBe(false)
    expect(isFullHoldemDeck([...deck.slice(0, 51), deck[0]])).toBe(false)
    expect(isFullHoldemDeck([...deck.slice(0, 51), { rank: 14, suit: 0 }])).toBe(false)
    const one = shuffledHoldemDeck(777)
    expect(one).toEqual(shuffledHoldemDeck(777))
    expect(one).not.toEqual(shuffledHoldemDeck(778))
    expect(one).not.toEqual(deck)
    expect(isFullHoldemDeck(one)).toBe(true)
    expect(holdemShuffle(deck, 0)).toEqual(shuffledHoldemDeck(0))
  })

  it('orders the nine hand categories from high card to straight flush', () => {
    const sample: [string, string][] = [
      ['highCard', 'AS KH 9D 5C 3S'],
      ['pair', 'AS AH 9D 5C 3S'],
      ['twoPair', 'AS AH 9D 9C 3S'],
      ['trips', 'AS AH AD 5C 3S'],
      ['straight', '9S 8H 7D 6C 5S'],
      ['flush', 'AS KS 9S 5S 3S'],
      ['fullHouse', 'AS AH AD 5C 5S'],
      ['quads', 'AS AH AD AC 3S'],
      ['straightFlush', '9S 8S 7S 6S 5S'],
    ]
    let previous = -1
    for (const [category, cards] of sample) {
      const value = evaluateFiveHoldem(hand(cards))
      expect(value.category, cards).toBe(category)
      expect(holdemCategoryRank(value.category)).toBeGreaterThan(previous)
      previous = holdemCategoryRank(value.category)
    }
    // Wheel straight (ace plays low) and broadway straight.
    expect(evaluateFiveHoldem(hand('AS 2H 3D 4C 5S'))).toEqual({ category: 'straight', tiebreak: [5] })
    expect(evaluateFiveHoldem(hand('AS KH QD JC 10S'))).toEqual({ category: 'straight', tiebreak: [14] })
    expect(evaluateFiveHoldem(hand('10S JH QD KC AS'))).toEqual({ category: 'straight', tiebreak: [14] })
    expect(evaluateFiveHoldem(hand('AS 2S 3S 4S 5S'))).toEqual({ category: 'straightFlush', tiebreak: [5] })
    expect(evaluateFiveHoldem(hand('10S JS QS KS AS'))).toEqual({ category: 'straightFlush', tiebreak: [14] })
    // Full houses compare trips first, then the pair.
    const acesOnFives = evaluateFiveHoldem(hand('AS AH AD 5C 5S'))
    const kingsOnAces = evaluateFiveHoldem(hand('KS KH KD AC AS'))
    expect(compareHoldemValues(acesOnFives, kingsOnAces)).toBeGreaterThan(0)
  })

  it('breaks ties by kickers and compares equal hands as zero', () => {
    const pairAcesKing = evaluateFiveHoldem(hand('AS AH KD 5C 3S'))
    const pairAcesQueen = evaluateFiveHoldem(hand('AD AC QD 5H 3C'))
    expect(compareHoldemValues(pairAcesKing, pairAcesQueen)).toBeGreaterThan(0)
    expect(compareHoldemValues(evaluateFiveHoldem(hand('AS AH KD 5C 3S')), pairAcesKing)).toBe(0)
    const twoPairHigh = evaluateFiveHoldem(hand('AS AH 9D 9C 3S'))
    const twoPairLow = evaluateFiveHoldem(hand('AD AC 8D 8C KS'))
    expect(compareHoldemValues(twoPairHigh, twoPairLow)).toBeGreaterThan(0)
    const quadsKicker = evaluateFiveHoldem(hand('AS AH AD AC KS'))
    const quadsLowKicker = evaluateFiveHoldem(hand('AS AH AD AC QS'))
    expect(compareHoldemValues(quadsKicker, quadsLowKicker)).toBeGreaterThan(0)
    const trips = evaluateFiveHoldem(hand('AS AH AD KC QS'))
    const tripsLow = evaluateFiveHoldem(hand('AS AH AD KC JS'))
    expect(compareHoldemValues(trips, tripsLow)).toBeGreaterThan(0)
    // Same straight, different suits: equal hands.
    expect(compareHoldemValues(evaluateFiveHoldem(hand('9S 8H 7D 6C 5S')), evaluateFiveHoldem(hand('9H 8D 7C 6S 5H')))).toBe(0)
  })

  it('picks the best five of seven cards, including a flush from six suited cards', () => {
    expect(bestHoldemHand(hand('AS KH'))).toBeNull()
    const seven = hand('AS KS 9S 5S 3S 2H 2D')
    // Best five: spade flush A K 9 5 3, not the pair of twos.
    expect(bestHoldemHand(seven)).toEqual({ category: 'flush', tiebreak: [14, 13, 9, 5, 3] })
    const twoPair = hand('AS AH KD KC 2S 3H 4D')
    expect(bestHoldemHand(twoPair)).toEqual({ category: 'twoPair', tiebreak: [14, 13, 4] })
    const straight = hand('AS 2D 3C 4H 5S 9D KC')
    expect(bestHoldemHand(straight)).toEqual({ category: 'straight', tiebreak: [5] })
    const fullHouse = hand('AS AH AD 5C 5S 9D KH')
    expect(bestHoldemHand(fullHouse)).toEqual({ category: 'fullHouse', tiebreak: [14, 5] })
    const quads = hand('AS AH AD AC 3S 9D KH')
    expect(bestHoldemHand(quads)).toEqual({ category: 'quads', tiebreak: [14, 13] })
  })
})

describe('Hold’em blinds, button and betting order', () => {
  it('starts heads-up with 100 chips each, button = small blind, and the button acting first preflop', () => {
    expect(HOLDEM_START_CHIPS).toBe(100)
    expect(HOLDEM_SMALL_BLIND).toBe(2)
    expect(HOLDEM_BIG_BLIND).toBe(4)
    const state = match('AS KH', 'QS JH')
    expect(state.phase).toBe('preflop')
    expect(state.chips).toEqual({ player: 98, dealer: 96 })
    expect(state.committed).toEqual({ player: 2, dealer: 4 })
    expect(state.pot).toBe(0)
    expect(holdemPotNow(state)).toBe(6)
    expect(state.button).toBe('player')
    expect(state.toAct).toBe('player')
    expect(holdemToAct(state)).toBe('player')
    expect(state.hole.player).toEqual(hand('AS KH'))
    expect(state.hole.dealer).toEqual(hand('QS JH'))
    expect(state.board).toEqual([])
    const legal = holdemLegalInfo(state)
    expect(legal).toMatchObject({
      canFold: true, canCheck: false, canCall: true, callAmount: 2,
      canBet: false, canRaise: true, canAllIn: true, minRaiseTo: 8, maxRaiseTo: 100,
    })
    expect(legal.actions).toEqual(['fold', 'call', 'raise', 'allIn'])
    // The dealer (big blind) does not act first.
    expect(applyHoldem(state, 'dealer', { type: 'check' })).toEqual({ ok: false, code: 'wrong_turn' })
  })

  it('gives the big blind its option after a call and puts it first to act after the flop', () => {
    let state = match('AS KH', 'QS JH', '2S 3H 4D 5C 6S')
    state = play(state, 'player', { type: 'call' })
    expect(state.toAct).toBe('dealer')
    expect(holdemPotNow(state)).toBe(8)
    expect(state.phase).toBe('preflop')
    state = play(state, 'dealer', { type: 'check' })
    expect(state.phase).toBe('flop')
    expect(state.board).toEqual(hand('2S 3H 4D'))
    expect(state.pot).toBe(8)
    expect(state.toAct).toBe('dealer') // big blind acts first after the flop
    expect(holdemLegalInfo(state)).toMatchObject({ canBet: true, canCheck: true, minRaiseTo: 4, maxRaiseTo: 96, canRaise: false })
    state = play(state, 'dealer', { type: 'check' })
    expect(state.toAct).toBe('player')
    state = play(state, 'player', { type: 'check' })
    expect(state.phase).toBe('turn')
    expect(state.board).toEqual(hand('2S 3H 4D 5C'))
    expect(state.toAct).toBe('dealer')
    state = play(state, 'dealer', { type: 'check' })
    state = play(state, 'player', { type: 'check' })
    expect(state.phase).toBe('river')
    expect(state.board).toEqual(hand('2S 3H 4D 5C 6S'))
    expect(state.toAct).toBe('dealer')
    state = play(state, 'dealer', { type: 'check' })
    state = play(state, 'player', { type: 'check' })
    expect(state.phase).toBe('handOver')
    expect(state.result?.reason).toBe('showdown')
    expect(state.pot).toBe(0)
    expect(state.result?.potTotal).toBe(8)
  })

  it('rotates the button every hand; the next hand is only dealt from handOver with a full deck', () => {
    let state = match('AS KH', 'QS JH', '2S 3H 4D 5C 6S')
    const deck = NEXT_DECK()
    expect(applyHoldem(state, 'player', { type: 'nextHand', deck })).toEqual({ ok: false, code: 'illegal_action' })
    state = play(state, 'player', { type: 'fold' })
    expect(state.phase).toBe('handOver')
    expect(holdemToAct(state)).toBeNull()
    expect(holdemTurn(state)).toBe('player') // timer owner between hands
    expect(holdemLegalInfo(state).actions).toEqual(['nextHand'])
    expect(applyHoldem(state, 'player', { type: 'nextHand', deck: deck.slice(0, 51) })).toEqual({ ok: false, code: 'bad_deck' })
    state = next(state, 'player', deck)
    expect(state.handNumber).toBe(2)
    expect(state.button).toBe('dealer') // button moves to the other seat
    expect(state.phase).toBe('preflop')
    expect(state.toAct).toBe('dealer') // new button posts SB and acts first
    expect(state.committed).toEqual({ player: 4, dealer: 2 })
    expect(state.hole.dealer).toEqual(hand('AS KH')) // new button (dealer) dealt first
    expect(state.hole.player).toEqual(hand('QS JH'))
    expect(state.chips).toEqual({ player: 94, dealer: 100 })
    expect(state.result).toBeNull()
  })

  it('lets either seat request the next hand from handOver', () => {
    const folded = play(match('AS KH', 'QS JH'), 'player', { type: 'fold' })
    const fromDealer = play(folded, 'dealer', { type: 'nextHand', deck: NEXT_DECK() })
    expect(fromDealer.handNumber).toBe(2)
    expect(fromDealer.toAct).toBe('dealer')
  })
})

describe('Hold’em fold, call, bet, raise and no-limit amounts', () => {
  it('rejects acting out of turn with a typed error and keeps state untouched', () => {
    const state = match('AS KH', 'QS JH')
    expect(applyHoldem(state, 'dealer', { type: 'fold' })).toEqual({ ok: false, code: 'wrong_turn' })
    expect(applyHoldem(state, 'player', { type: 'check' })).toEqual({ ok: false, code: 'illegal_action' })
    expect(applyHoldem(state, 'player', { type: 'bet', to: 8 })).toEqual({ ok: false, code: 'illegal_action' })
  })

  it('awards the pot on a fold without revealing hands and never lets a folded seat win the chips back', () => {
    const state = match('AS KH', 'QS JH')
    const folded = play(state, 'player', { type: 'fold' })
    expect(folded.phase).toBe('handOver')
    expect(folded.result).toMatchObject({ outcome: 'dealer', reason: 'fold', potTotal: 6, foldedBy: 'player', hands: null })
    expect(folded.chips).toEqual({ player: 98, dealer: 102 })
    expect(holdemView(folded, 'player').reveal).toBeNull()
    expect(holdemView(folded, 'dealer').reveal).toBeNull()
  })

  it('enforces the minimum raise, the stack maximum and integer chip amounts', () => {
    let state = match('AS KH', 'QS JH')
    expect(applyHoldem(state, 'player', { type: 'raise', to: 7 })).toEqual({ ok: false, code: 'bad_amount' }) // min raise to 8
    expect(applyHoldem(state, 'player', { type: 'raise', to: 8.5 })).toEqual({ ok: false, code: 'bad_amount' })
    expect(applyHoldem(state, 'player', { type: 'raise', to: 101 })).toEqual({ ok: false, code: 'bad_amount' }) // > max 100
    expect(applyHoldem(state, 'player', { type: 'raise', to: 4 })).toEqual({ ok: false, code: 'bad_amount' }) // not above the bet
    state = play(state, 'player', { type: 'raise', to: 8 })
    expect(state.committed).toEqual({ player: 8, dealer: 4 })
    expect(state.toAct).toBe('dealer')
    // Facing a raise to 8, the dealer's next full raise is to 12 (raise size 4).
    const facing = holdemLegalInfo(state)
    expect(facing).toMatchObject({ canCall: true, callAmount: 4, canRaise: true, minRaiseTo: 12, maxRaiseTo: 100 })
    expect(applyHoldem(state, 'dealer', { type: 'raise', to: 11 })).toEqual({ ok: false, code: 'bad_amount' })
    expect(applyHoldem(state, 'dealer', { type: 'check' })).toEqual({ ok: false, code: 'illegal_action' })
    state = play(state, 'dealer', { type: 'raise', to: 12 })
    expect(holdemLegalInfo(state)).toMatchObject({ minRaiseTo: 16, maxRaiseTo: 100, callAmount: 4 }) // raise size 4: next raise to 12 + 4
    state = play(state, 'player', { type: 'call' })
    expect(state.phase).toBe('flop')
    expect(state.pot).toBe(24)
    // Postflop the minimum bet is the big blind.
    expect(applyHoldem(state, 'dealer', { type: 'bet', to: 3 })).toEqual({ ok: false, code: 'bad_amount' })
    state = play(state, 'dealer', { type: 'bet', to: 4 })
    expect(state.committed).toEqual({ player: 0, dealer: 4 })
    expect(holdemLegalInfo(state)).toMatchObject({ canRaise: true, minRaiseTo: 8, callAmount: 4 })
    state = play(state, 'player', { type: 'raise', to: 12 })
    expect(state.committed).toEqual({ player: 12, dealer: 4 })
    state = play(state, 'dealer', { type: 'call' })
    expect(state.phase).toBe('turn')
    expect(state.pot).toBe(48)
    expect(state.chips).toEqual({ player: 76, dealer: 76 })
  })

  it('re-raises reset the acting requirement: the original bettor must answer the new raise', () => {
    let state = match('AS KH', 'QS JH')
    state = play(state, 'player', { type: 'raise', to: 8 })
    state = play(state, 'dealer', { type: 'raise', to: 12 })
    expect(state.toAct).toBe('player')
    state = play(state, 'player', { type: 'call' })
    expect(state.phase).toBe('flop')
    expect(state.pot).toBe(24)
    expect(state.toAct).toBe('dealer')
  })
})

describe('Hold’em all-ins, uncalled chips and showdowns', () => {
  it('runs out the board when both seats are all-in and awards the whole pot to the best hand', () => {
    let state = match('AS KH', 'QS JH', '2S 3H 4D 5C 9S')
    // Player (button/SB) shoves all-in: committed 2 + 98 behind = 100.
    state = play(state, 'player', { type: 'allIn' })
    expect(state.chips.player).toBe(0)
    expect(state.committed.player).toBe(100)
    expect(holdemLegalInfo(state)).toMatchObject({ canCall: true, callAmount: 96, canRaise: false, canAllIn: false })
    expect(applyHoldem(state, 'dealer', { type: 'raise', to: 200 })).toEqual({ ok: false, code: 'illegal_action' })
    state = play(state, 'dealer', { type: 'call' })
    expect(state.phase).toBe('matchOver')
    expect(state.board).toHaveLength(5)
    expect(state.result?.reason).toBe('showdown')
    // Board 2-3-4-5-9: the player's ace completes the wheel (5-high straight) and beats the dealer's high card.
    expect(state.result?.outcome).toBe('player')
    expect(state.result?.potTotal).toBe(200)
    expect(state.chips).toEqual({ player: 200, dealer: 0 })
    expect(state.winner).toBe('player')
    expect(state.matchEndReason).toBe('chips')
  })

  it('refunds the uncalled excess when a call is all-in for less, then runs out the board', () => {
    let state = match('AS KH', 'QS JH', '2S 3H 4D 5C 9S')
    // Short stack: the dealer has only 20 chips behind after posting the big blind.
    state = { ...state, chips: { player: 98, dealer: 20 } }
    state = play(state, 'player', { type: 'raise', to: 40 })
    expect(holdemLegalInfo(state)).toMatchObject({ canCall: true, callAmount: 20, canRaise: false, canAllIn: true, maxRaiseTo: 24 })
    // Dealer cannot raise: the player has no chips left to call more after going all-in.
    state = play(state, 'dealer', { type: 'allIn' })
    // Dealer all-in for 20: calls 16 more (total 20); the player's excess 16 comes back.
    expect(state.phase).toBe('matchOver')
    expect(state.board).toHaveLength(5)
    expect(state.result?.potTotal).toBe(48) // 24 matched from each seat (blind 4 + 20 behind)
    expect(state.chips).toEqual({ player: 124, dealer: 0 })
    expect(state.winner).toBe('player')
  })

  it('lets a short all-in below the minimum raise stand and asks the opponent only for the difference', () => {
    let state = match('AS KH', 'QS JH', '2S 3H 4D 5C 9S')
    state = play(state, 'player', { type: 'raise', to: 8 })
    // Dealer has only 5 chips behind after posting the big blind: max raise to 9 < minRaiseTo 12.
    state = { ...state, chips: { player: state.chips.player, dealer: 5 } }
    const legal = holdemLegalInfo(state)
    expect(legal).toMatchObject({ canRaise: true, canAllIn: true, minRaiseTo: 12, maxRaiseTo: 9 })
    expect(applyHoldem(state, 'dealer', { type: 'raise', to: 10 })).toEqual({ ok: false, code: 'bad_amount' })
    state = play(state, 'dealer', { type: 'allIn' })
    expect(state.chips.dealer).toBe(0)
    // Player owes only the 1-chip difference to match the all-in; no raise exists into an empty stack.
    expect(state.toAct).toBe('player')
    expect(holdemLegalInfo(state)).toMatchObject({ canCall: true, callAmount: 1, canRaise: false, canAllIn: false })
    state = play(state, 'player', { type: 'call' })
    // 9 chips from each seat are matched; the board runs out and the ace-high wheel wins.
    expect(state.phase).toBe('matchOver')
    expect(state.board).toHaveLength(5)
    expect(state.result?.potTotal).toBe(18)
    expect(state.chips).toEqual({ player: 109, dealer: 0 })
    expect(state.winner).toBe('player')
  })

  it('splits a pot when both seats play the same board, and breaks ties with kickers otherwise', () => {
    // Royal flush on the board: both seats play the board.
    let split = match('2C 3D', '4C 5D', 'AS KS QS JS 10S')
    split = play(split, 'player', { type: 'call' })
    split = play(split, 'dealer', { type: 'check' })
    for (let street = 0; street < 3; street += 1) {
      split = play(split, 'dealer', { type: 'check' })
      split = play(split, 'player', { type: 'check' })
    }
    expect(split.phase).toBe('handOver')
    expect(split.result?.reason).toBe('showdown')
    expect(split.result?.outcome).toBe('split')
    expect(split.result?.awarded).toEqual({ player: 4, dealer: 4 })
    expect(split.chips).toEqual({ player: 100, dealer: 100 })
    expect(split.result?.hands?.player.value).toEqual(split.result?.hands?.dealer.value)
    // Kicker: three aces on the board; player's queen kicker beats dealer's jack.
    let kicker = match('QS 2D', 'JH 3D', 'AS AH AD 5C 9S')
    kicker = play(kicker, 'player', { type: 'call' })
    kicker = play(kicker, 'dealer', { type: 'check' })
    kicker = play(kicker, 'dealer', { type: 'check' })
    kicker = play(kicker, 'player', { type: 'check' })
    kicker = play(kicker, 'dealer', { type: 'check' })
    kicker = play(kicker, 'player', { type: 'check' })
    kicker = play(kicker, 'dealer', { type: 'check' })
    kicker = play(kicker, 'player', { type: 'check' })
    expect(kicker.result?.outcome).toBe('player')
    expect(kicker.result?.hands?.player.value).toEqual({ category: 'trips', tiebreak: [14, 12, 9] })
    expect(kicker.result?.hands?.dealer.value).toEqual({ category: 'trips', tiebreak: [14, 11, 9] })
    expect(kicker.chips).toEqual({ player: 104, dealer: 96 })
  })
})

describe('Hold’em redacted views and legal bot', () => {
  it('shows a seat its own hole cards and best hand but never the opponent cards or the shoe', () => {
    const state = play(match('AS KH', 'QS JH', 'QH 2S 3D 4C 5H'), 'player', { type: 'call' })
    const playerView = holdemView(state, 'player')
    const dealerView = holdemView(state, 'dealer')
    expect(playerView.yourHole).toEqual(hand('AS KH'))
    expect(playerView.yourValue).toBeNull() // preflop: fewer than five known cards
    expect(dealerView.yourHole).toEqual(hand('QS JH'))
    expect(playerView.opponentHoleCards).toBe(2)
    expect(dealerView.opponentHoleCards).toBe(2)
    expect(playerView.reveal).toBeNull()
    expect(playerView.board).toEqual([])
    expect(Object.keys(playerView)).toEqual([
      'you', 'phase', 'turn', 'handNumber', 'chips', 'pot', 'committed', 'button', 'blinds',
      'board', 'yourHole', 'yourValue', 'opponentHoleCards', 'legal', 'reveal', 'result', 'winner', 'matchEndReason',
    ])
    const dealerText = JSON.stringify(dealerView)
    expect(dealerText).not.toContain('"rank":1,"suit":0') // AS
    expect(dealerText).not.toContain('"rank":13,"suit":1') // KH
    expect(dealerText).not.toContain('"deck"')
    const playerText = JSON.stringify(playerView)
    expect(playerText).not.toContain('"rank":12,"suit":0') // QS
    expect(playerText).not.toContain('"rank":11,"suit":1') // JH
    expect(playerText).not.toContain('"deck"')
    // Flopped hand strength is visible only to the seat that owns it.
    const postflop = holdemView(play(state, 'dealer', { type: 'check' }), 'player')
    expect(postflop.board).toHaveLength(3)
    expect(postflop.yourValue).not.toBeNull()
    expect(postflop.legal.actions).toEqual(['fold', 'check', 'bet', 'allIn'])
  })

  it('reveals both hole hands only at a showdown, never on a fold', () => {
    let state = match('AS KH', 'QS JH', '2S 3H 4D 5C 6S')
    state = play(state, 'player', { type: 'call' })
    state = play(state, 'dealer', { type: 'check' })
    expect(holdemView(state, 'player').reveal).toBeNull()
    // The big blind acts first on the flop; folding ends the hand without revealing any hole cards.
    const folded = play(state, 'dealer', { type: 'fold' })
    expect(folded.result?.reason).toBe('fold')
    expect(folded.result?.foldedBy).toBe('dealer')
    expect(holdemView(folded, 'player').reveal).toBeNull()
    expect(holdemView(folded, 'dealer').reveal).toBeNull()
    let shown = state
    for (let action = 0; action < 6; action += 1) {
      shown = play(shown, action % 2 === 0 ? 'dealer' : 'player', { type: 'check' })
    }
    expect(shown.result?.reason).toBe('showdown')
    const reveal = holdemView(shown, 'player').reveal
    expect(reveal?.player.hole).toEqual(hand('AS KH'))
    expect(reveal?.dealer.hole).toEqual(hand('QS JH'))
    expect(reveal?.board).toEqual(hand('2S 3H 4D 5C 6S'))
    expect(holdemView(shown, 'dealer').reveal).toEqual(reveal)
  })

  it('the bot acts only from its redacted view and always chooses a legal action', () => {
    // Facing a check decision with a strong made hand the bot bets; with nothing it checks.
    let flop = match('AS AH', '7C 2D', 'AD 9S 4C 3H 8D')
    flop = play(flop, 'player', { type: 'call' })
    flop = play(flop, 'dealer', { type: 'check' })
    flop = play(flop, 'dealer', { type: 'check' }) // dealer acts first on the flop
    const strongView = holdemView(flop, 'player') // trip aces, checked to
    expect(strongView.yourValue?.category).toBe('trips')
    const strongChoice = holdemBotChoice(strongView)
    expect(strongChoice).not.toBeNull()
    expect(['bet', 'allIn']).toContain(strongChoice!.type)
    expect(applyHoldem(flop, 'player', strongChoice as HoldemAction).ok).toBe(true)
    // A bot with a weak pair facing a pot-sized bet folds.
    let weak = match('7C 2D', '6H 3C', 'AD 9S 4C 3H 8D')
    weak = play(weak, 'player', { type: 'call' })
    weak = play(weak, 'dealer', { type: 'check' }) // flop: big blind first
    weak = play(weak, 'dealer', { type: 'check' })
    weak = play(weak, 'player', { type: 'bet', to: 20 })
    const weakChoice = holdemBotChoice(holdemView(weak, 'dealer'))
    expect(weakChoice).toEqual({ type: 'fold' })
    // A view with no legal actions yields null, and nextHand is returned between hands.
    const folded = play(match('AS KH', 'QS JH'), 'player', { type: 'fold' })
    expect(holdemBotChoice(holdemView(folded, 'dealer'))).toEqual({ type: 'nextHand' })
  })

  it('plays a complete bot-vs-bot match through views only, keeping chips constant and actions legal', () => {
    // A deterministic bot match over several hands reaches a match verdict.
    let state = newHoldemMatch(shuffledHoldemDeck(424242))
    let steps = 0
    const seen = { fold: 0, check: 0, call: 0, bet: 0, raise: 0, allIn: 0, nextHand: 0 }
    while (state.phase !== 'matchOver' && steps < 4000) {
      steps += 1
      expect(state.chips.player + state.chips.dealer + state.pot + state.committed.player + state.committed.dealer).toBe(2 * HOLDEM_START_CHIPS)
      const actor = holdemTurn(state)!
      const role: HoldemRole = actor
      // The bot only ever sees its own redacted view (JSON round trip proves it).
      const view = JSON.parse(JSON.stringify(holdemView(state, role)))
      const choice = holdemBotChoice(view)
      expect(choice, `${role} ${state.phase}`).not.toBeNull()
      const action: HoldemAction = choice!.type === 'nextHand'
        ? { type: 'nextHand', deck: shuffledHoldemDeck(steps * 7919) }
        : choice!
      const result = applyHoldem(state, role, action)
      expect(result.ok, `${role} ${JSON.stringify(choice)} in ${state.phase}`).toBe(true)
      if (!result.ok) break
      if (choice!.type !== 'nextHand') expect(holdemLegalInfo(state).actions, `${role} ${JSON.stringify(choice)}`).toContain(choice!.type)
      seen[choice!.type] += 1
      state = result.state
    }
    expect(state.phase).toBe('matchOver')
    expect(state.matchEndReason).toBe('chips')
    expect(['player', 'dealer']).toContain(state.winner)
    expect(state.chips[state.winner!]).toBe(2 * HOLDEM_START_CHIPS)
    expect(state.chips[state.winner === 'player' ? 'dealer' : 'player']).toBe(0)
    expect(seen.nextHand).toBeGreaterThan(0)
    expect(steps).toBeGreaterThan(3)
  })
})
