import { describe, expect, it } from 'vitest'
import { CASILO_BET_STEPS } from './casiloBetSteps'
import {
  XI_DACH_MIN_STAKE, XI_DACH_POLICY, XI_DACH_STAKES, XI_DACH_START_CHIPS,
  applyXiDach, freshXiDachDeck, isFullXiDachDeck, newXiDachState, scoreXiDach, shuffledXiDachDeck,
  xiDachAllowedStakes, xiDachBotChoice, xiDachCompare, xiDachHandKind, xiDachHandTier, xiDachLegal,
  xiDachShuffle, xiDachTurn, xiDachView, type XiDachCard, type XiDachPolicy, type XiDachRole, type XiDachState,
} from './casiloXiDach'

const SUITS: Record<string, number> = { S: 0, H: 1, D: 2, C: 3 }
/** 'AS', '10H', 'KD' → card. */
const card = (code: string): XiDachCard => {
  const suit = SUITS[code.slice(-1)]!
  const rankText = code.slice(0, -1)
  const rank = rankText === 'A' ? 1 : rankText === 'J' ? 11 : rankText === 'Q' ? 12 : rankText === 'K' ? 13 : Number(rankText)
  return { rank, suit }
}
const hand = (codes: string): XiDachCard[] => codes.split(' ').filter(Boolean).map(card)
const key = (c: XiDachCard) => `${c.rank}-${c.suit}`

/** A complete 52-card deck whose top cards are exactly `top`, in order. */
function deckTop(top: string): XiDachCard[] {
  const head = hand(top)
  const used = new Set(head.map(key))
  const rest = freshXiDachDeck().filter((c) => !used.has(key(c)))
  return [...head, ...rest]
}

/** Deal order is player, dealer, player, dealer; `rest` are the next cards drawn. */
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

const bet = (state: XiDachState, stake: number, top: string, policy: XiDachPolicy = XI_DACH_POLICY): XiDachState => {
  const result = applyXiDach(state, 'player', { type: 'bet', stake, deck: deckTop(top) }, policy)
  if (!result.ok) throw new Error(`bet failed: ${result.code}`)
  return result.state
}
const act = (state: XiDachState, actor: XiDachRole, action: Parameters<typeof applyXiDach>[2], policy: XiDachPolicy = XI_DACH_POLICY): XiDachState => {
  const result = applyXiDach(state, actor, action, policy)
  if (!result.ok) throw new Error(`${actor} ${action.type} failed: ${result.code}`)
  return result.state
}

describe('Xì dách cards and deck', () => {
  it('builds a complete 52-card deck with no duplicates and validates decks strictly', () => {
    const deck = freshXiDachDeck()
    expect(deck).toHaveLength(52)
    expect(new Set(deck.map(key)).size).toBe(52)
    expect(isFullXiDachDeck(deck)).toBe(true)
    expect(isFullXiDachDeck(deck.slice(0, 51))).toBe(false)
    expect(isFullXiDachDeck([...deck.slice(0, 51), deck[0]])).toBe(false)
    expect(isFullXiDachDeck([...deck.slice(0, 51), { rank: 14, suit: 0 }])).toBe(false)
    expect(isFullXiDachDeck(deck.map((c) => ({ rank: 10, suit: c.suit })))).toBe(false)
    expect(isFullXiDachDeck('not a deck')).toBe(false)
  })

  it('shuffles deterministically from a seed into a permutation', () => {
    const one = shuffledXiDachDeck(12345)
    const two = shuffledXiDachDeck(12345)
    const other = shuffledXiDachDeck(54321)
    expect(one).toEqual(two)
    expect(one).not.toEqual(other)
    expect(one).not.toEqual(freshXiDachDeck())
    expect(isFullXiDachDeck(one)).toBe(true)
    expect(xiDachShuffle(freshXiDachDeck(), 0)).toEqual(shuffledXiDachDeck(0))
    expect(new Set(one.map(key)).size).toBe(52)
  })
})

describe('Xì dách hand evaluation', () => {
  it('scores aces as 1 or 11 whichever keeps the hand alive', () => {
    expect(scoreXiDach(hand('AS 5H'))).toEqual({ total: 16, soft: true, bust: false })
    expect(scoreXiDach(hand('AS 5H 10D'))).toEqual({ total: 16, soft: false, bust: false })
    expect(scoreXiDach(hand('AS AH'))).toEqual({ total: 12, soft: true, bust: false })
    expect(scoreXiDach(hand('AS AH 9D'))).toEqual({ total: 21, soft: true, bust: false })
    expect(scoreXiDach(hand('AS AH 10D'))).toEqual({ total: 12, soft: false, bust: false })
    expect(scoreXiDach(hand('AS 10D'))).toEqual({ total: 21, soft: true, bust: false })
    expect(scoreXiDach(hand('KS QH 5D'))).toEqual({ total: 25, soft: false, bust: true })
    expect(scoreXiDach(hand('AS AH 10D 10C'))).toEqual({ total: 22, soft: false, bust: true })
    expect(scoreXiDach([])).toEqual({ total: 0, soft: false, bust: false })
  })

  it('names xì bàng, xì dách, ngũ linh and bust hands', () => {
    expect(xiDachHandKind(hand('AS AH'))).toBe('xiBang')
    for (const ten of ['10S', 'JH', 'QD', 'KC']) expect(xiDachHandKind(hand(`AS ${ten}`))).toBe('xiDach')
    expect(xiDachHandKind(hand('AS 9H'))).toBe('normal')
    expect(xiDachHandKind(hand('AS AH 2S'))).toBe('normal')
    expect(xiDachHandKind(hand('2S 3H 4D 5C 7S'))).toBe('nguLinh')
    expect(xiDachHandKind(hand('10S 10H 10D 10C 2S'))).toBe('bust')
    expect(xiDachHandKind(hand('KS QH'))).toBe('normal')
  })
})

describe('Xì dách house-rule policy', () => {
  const policy = (patch: Partial<XiDachPolicy>): XiDachPolicy => ({ ...XI_DACH_POLICY, ...patch })

  it('ranks standard hands: xì bàng > xì dách > ngũ linh > normal', () => {
    const standard = policy({ ranking: 'standard' })
    const xiBang = hand('AS AH')
    const xiDach = hand('AS KH')
    const nguLinh = hand('2S 3H 4D 5C 7S') // 21, five cards
    const normal = hand('10S 9H') // 19
    expect(xiDachCompare(xiBang, xiDach, standard).outcome).toBe('player')
    expect(xiDachCompare(xiDach, nguLinh, standard).outcome).toBe('player')
    expect(xiDachCompare(nguLinh, normal, standard).outcome).toBe('player')
    expect(xiDachCompare(normal, xiDach, standard).outcome).toBe('dealer')
    expect(xiDachCompare(hand('8S QH'), hand('10S 9H'), standard)).toEqual({ outcome: 'dealer', reason: 'total' })
  })

  it('supports the alternative rankings when the policy switches', () => {
    const xiBang = hand('AS AH')
    const xiDach = hand('AS KH')
    const nguLinh = hand('2S 3H 4D 5C 7S')
    expect(xiDachHandTier('nguLinh', policy({ ranking: 'nguLinhSecond' }))).toBeGreaterThan(xiDachHandTier('xiDach', policy({ ranking: 'nguLinhSecond' })))
    expect(xiDachCompare(nguLinh, xiDach, policy({ ranking: 'nguLinhSecond' })).outcome).toBe('player')
    expect(xiDachCompare(nguLinh, xiBang, policy({ ranking: 'nguLinhSecond' })).outcome).toBe('dealer')
    // Without ngũ linh, a five-card 21 is an ordinary total and still beats 20.
    expect(xiDachHandTier('nguLinh', policy({ ranking: 'noNguLinh' }))).toBe(xiDachHandTier('normal', policy({ ranking: 'noNguLinh' })))
    expect(xiDachCompare(nguLinh, hand('10S 10H'), policy({ ranking: 'noNguLinh' })).outcome).toBe('player')
    expect(xiDachCompare(nguLinh, xiDach, policy({ ranking: 'noNguLinh' })).outcome).toBe('dealer')
  })

  it('locks in the published defaults: player needs 16, dealer draws below 15, standard ranking, ties push', () => {
    expect(XI_DACH_POLICY).toEqual({ playerStandBelow: 16, dealerDrawBelow: 15, ranking: 'standard', ties: 'push' })
    const fourteen = act(bet(newXiDachState(), 8, fixture('10S 6D', '9H 5C')), 'player', { type: 'stand' })
    expect(scoreXiDach(fourteen.hands.dealer).total).toBe(14)
    expect(xiDachLegal(fourteen, 'dealer')).toEqual(['hit'])
    const fifteen = act(bet(newXiDachState(), 8, fixture('10S 6D', '9H 6C')), 'player', { type: 'stand' })
    expect(scoreXiDach(fifteen.hands.dealer).total).toBe(15)
    expect(xiDachLegal(fifteen, 'dealer')).toEqual(['hit', 'stand'])
    // The dealer bot draws below 15 and stands at 15 (the house policy).
    expect(xiDachBotChoice(xiDachView(fourteen, 'dealer'))).toEqual({ type: 'hit' })
    expect(xiDachBotChoice(xiDachView(fifteen, 'dealer'))).toEqual({ type: 'stand' })
    expect(xiDachCompare(hand('AS AH'), hand('AS KH'), XI_DACH_POLICY).outcome).toBe('player')
    expect(xiDachCompare(hand('AS KH'), hand('2S 3H 4D 5C 7S'), XI_DACH_POLICY).outcome).toBe('player')
    expect(xiDachCompare(hand('10S 9H'), hand('KD 9C'), XI_DACH_POLICY).outcome).toBe('push')
    expect(xiDachCompare(hand('KS QH 2D'), hand('KD QC 2H'), XI_DACH_POLICY)).toEqual({ outcome: 'push', reason: 'tie' }) // equally bust
  })

  it('compares the lower total when both hands are ngũ linh or both are bust', () => {
    const lowFive = hand('AS 2H 3D 4C 5S') // 15
    const highFive = hand('2S 3H 4D 5C 7S') // 21
    expect(xiDachCompare(lowFive, highFive)).toEqual({ outcome: 'player', reason: 'lowerTotal' })
    expect(xiDachCompare(highFive, lowFive)).toEqual({ outcome: 'dealer', reason: 'lowerTotal' })
    expect(xiDachCompare(highFive, hand('2S 3H 4D 5C 7H'))).toEqual({ outcome: 'push', reason: 'tie' })
    expect(xiDachCompare(hand('10C 10D 6H'), hand('10S 6H 9D'))).toEqual({ outcome: 'dealer', reason: 'lowerTotal' })
    // Without the ngũ linh rule, the same five-card hands stay ordinary totals.
    expect(xiDachCompare(lowFive, highFive, policy({ ranking: 'noNguLinh' }))).toEqual({ outcome: 'dealer', reason: 'total' })
  })

  it('settles ties and dealer behaviour under each chosen policy', () => {
    const equal = hand('10S 9H')
    expect(xiDachCompare(equal, hand('KD 9C'), policy({ ties: 'push' }))).toEqual({ outcome: 'push', reason: 'tie' })
    expect(xiDachCompare(equal, hand('KD 9C'), policy({ ties: 'dealerWins' }))).toEqual({ outcome: 'dealer', reason: 'tie' })
    expect(xiDachCompare(equal, hand('KD 9C'), policy({ ties: 'playerWins' }))).toEqual({ outcome: 'player', reason: 'tie' })
    // Matching special hands go to the tie rule, not to a kicker.
    expect(xiDachCompare(hand('AS KH'), hand('AD QS'), policy({ ties: 'push' }))).toEqual({ outcome: 'push', reason: 'tie' })
    expect(xiDachCompare(hand('AS 2H 3D 4C 5S'), hand('2S 3H 4D 5C 7S'), policy({ ties: 'dealerWins' })).outcome).toBe('player')
    // Any threshold can be chosen: the legal set follows dealerDrawBelow.
    const fifteen = bet(newXiDachState(), 8, fixture('10S 6D', '9H 6C'))
    expect(scoreXiDach(fifteen.hands.dealer).total).toBe(15)
    expect(xiDachLegal(fifteen, 'dealer')).toEqual([]) // the player acts first
    const playerStand = act(fifteen, 'player', { type: 'stand' })
    expect(xiDachLegal(playerStand, 'dealer', policy({ dealerDrawBelow: 16 }))).toEqual(['hit'])
    expect(xiDachLegal(playerStand, 'dealer', policy({ dealerDrawBelow: 15 }))).toEqual(['hit', 'stand'])
    const sixteen = act(bet(newXiDachState(), 8, fixture('10S 6D', '10H 6C')), 'player', { type: 'stand' })
    expect(scoreXiDach(sixteen.hands.dealer).total).toBe(16)
    expect(xiDachLegal(sixteen, 'dealer', policy({ dealerDrawBelow: 16 }))).toEqual(['hit', 'stand'])
    expect(xiDachLegal(sixteen, 'dealer', policy({ dealerDrawBelow: 17 }))).toEqual(['hit'])
  })

  it('settles a dealer natural immediately, without making anyone draw', () => {
    const state = bet(newXiDachState(), 8, fixture('5S 6D', 'AS AH'))
    expect(scoreXiDach(state.hands.dealer).total).toBe(12) // xì bàng
    expect(state.phase).toBe('handOver')
    expect(state.result).toMatchObject({ outcome: 'dealer', reason: 'hand' })
    expect(xiDachLegal(state, 'dealer')).toEqual([])
    expect(state.deck).toHaveLength(48)
  })
})

describe('Xì dách reducer', () => {
  it('deals player, dealer, player, dealer from the top of the deck', () => {
    const state = bet(newXiDachState(), 8, 'AS 10H 9D 7C 2S')
    expect(state.phase).toBe('playerTurn')
    expect(state.hands.player).toEqual(hand('AS 9D'))
    expect(state.hands.dealer).toEqual(hand('10H 7C'))
    expect(state.deck[0]).toEqual(card('2S'))
    expect(state.deck).toHaveLength(48)
    expect(state.stake).toBe(8)
  })

  it('immediately settles a natural for either seat in 1v1 and rejects further draws', () => {
    const playerNatural = bet(newXiDachState(), 8, fixture('AS KD', '9H 7C'))
    expect(playerNatural.phase).toBe('handOver')
    expect(playerNatural.result).toMatchObject({ outcome: 'player', reason: 'hand' })
    expect(playerNatural.result?.kinds).toEqual({ player: 'xiDach', dealer: 'normal' })
    expect(applyXiDach(playerNatural, 'player', { type: 'hit' })).toEqual({ ok: false, code: 'illegal_action' })

    const dealerNatural = bet(newXiDachState(), 8, fixture('9S 7D', 'AH KC'))
    expect(dealerNatural.phase).toBe('handOver')
    expect(dealerNatural.result).toMatchObject({ outcome: 'dealer', reason: 'hand' })
    expect(dealerNatural.result?.kinds).toEqual({ player: 'normal', dealer: 'xiDach' })

    const bothNatural = bet(newXiDachState(), 8, fixture('AS AH', 'AD KS'))
    expect(bothNatural.phase).toBe('handOver')
    expect(bothNatural.result).toMatchObject({ outcome: 'player', reason: 'hand' })
    expect(bothNatural.result?.kinds).toEqual({ player: 'xiBang', dealer: 'xiDach' })
  })

  it('offers hit and stand to the player, then hands over after the fifth card in a configurable policy', () => {
    expect(xiDachLegal(bet(newXiDachState(), 8, fixture('5S 7D', '6H 8C')), 'player')).toEqual(['hit'])
    expect(applyXiDach(bet(newXiDachState(), 8, fixture('5S 7D', '6H 8C')), 'player', { type: 'stand' })).toEqual({ ok: false, code: 'illegal_action' })
    expect(xiDachLegal(bet(newXiDachState(), 8, fixture('10S 6D', '6H 8C')), 'player')).toEqual(['hit', 'stand'])
    const two = bet(newXiDachState(), 8, fixture('2S 3D', '6H 8C', '4S 2H 3C'))
    const three = act(two, 'player', { type: 'hit' })
    expect(three.hands.player).toHaveLength(3)
    const four = act(three, 'player', { type: 'hit' })
    expect(four.hands.player).toHaveLength(4)
    expect(xiDachLegal(four, 'player', { ...XI_DACH_POLICY, playerStandBelow: 10 })).toEqual(['hit', 'stand'])
    expect(xiDachLegal(four, 'player')).toEqual(['hit'])
    const five = act(four, 'player', { type: 'hit' })
    expect(five.hands.player).toHaveLength(5)
    expect(scoreXiDach(five.hands.player).total).toBe(14)
    expect(xiDachHandKind(five.hands.player)).toBe('nguLinh')
    expect(five.phase).toBe('dealerTurn')
    expect(xiDachLegal(five, 'dealer')).toEqual(['hit'])
    expect(xiDachLegal(five, 'player')).toEqual([])
    expect(xiDachTurn(five)).toBe('dealer')
  })

  it('lets the dealer finish drawing after the player busts, then pays the lower-bust hand', () => {
    let state = bet(newXiDachState(), 8, fixture('10S 6D', '6H 7C', '9S 10H'))
    state = act(state, 'player', { type: 'hit' }) // 10+6+9 = 25 bust
    expect(state.phase).toBe('dealerTurn')
    expect(state.hands.dealer).toEqual(hand('6H 7C'))
    expect(state.result).toBeNull()
    expect(state.chips).toEqual({ player: 100, dealer: 100 })
    expect(xiDachLegal(state, 'dealer')).toEqual(['hit']) // 13 is below 15
    state = act(state, 'dealer', { type: 'hit' }) // dealer must finish its draw
    expect(state.phase).toBe('handOver')
    expect(state.hands.dealer).toEqual(hand('6H 7C 10H'))
    expect(state.result).toMatchObject({ outcome: 'dealer', reason: 'lowerTotal', stake: 8 })
    expect(state.chips).toEqual({ player: 92, dealer: 108 })
    expect(state.result?.kinds).toEqual({ player: 'bust', dealer: 'bust' })
  })

  it('lets the dealer draw and bust, paying the standing player', () => {
    let state = bet(newXiDachState(), 8, fixture('10S 8D', '6H 7C', '9S'))
    state = act(state, 'player', { type: 'stand' })
    expect(state.phase).toBe('dealerTurn')
    // Dealer has 13: 6+7, below 15 → must draw 9S → 22 bust.
    expect(xiDachLegal(state, 'dealer')).toEqual(['hit'])
    state = act(state, 'dealer', { type: 'hit' })
    expect(state.phase).toBe('handOver')
    expect(state.result).toMatchObject({ outcome: 'player', reason: 'dealerBust' })
    expect(state.chips).toEqual({ player: 108, dealer: 92 })
  })

  it('pays the higher total, pushes equal totals and transfers no more than the stake', () => {
    let state = bet(newXiDachState(), 21, fixture('10S 7D', '9H 10C'))
    state = act(state, 'player', { type: 'stand' })
    state = act(state, 'dealer', { type: 'stand' }) // 17 vs 19
    expect(state.result).toMatchObject({ outcome: 'dealer', reason: 'total' })
    expect(state.chips).toEqual({ player: 79, dealer: 121 })

    state = act(state, 'player', { type: 'nextHand' })
    state = bet(state, 8, fixture('10S 9D', '9H 10C'))
    state = act(state, 'player', { type: 'stand' })
    state = act(state, 'dealer', { type: 'stand' }) // 19 vs 19
    expect(state.result).toMatchObject({ outcome: 'push', reason: 'tie' })
    expect(state.chips).toEqual({ player: 79, dealer: 121 })

    state = act(state, 'player', { type: 'nextHand' })
    state = bet(state, 21, fixture('KS 10D', '9H 10C'))
    state = act(state, 'player', { type: 'stand' })
    state = act(state, 'dealer', { type: 'stand' }) // 20 vs 19
    expect(state.result).toMatchObject({ outcome: 'player', reason: 'total' })
    expect(state.chips).toEqual({ player: 100, dealer: 100 })
  })

  it('runs complete hands: next hand starts a fresh bet and chips always total 200', () => {
    let state = bet(newXiDachState(), 8, fixture('10S 7D', '9H 10C'))
    state = act(state, 'player', { type: 'stand' })
    state = act(state, 'dealer', { type: 'stand' })
    expect(state.phase).toBe('handOver')
    expect(xiDachTurn(state)).toBe('player')
    expect(xiDachLegal(state, 'player')).toEqual(['nextHand'])
    expect(xiDachLegal(state, 'dealer')).toEqual([])
    state = act(state, 'player', { type: 'nextHand' })
    expect(state.phase).toBe('betting')
    expect(state.handNumber).toBe(2)
    expect(state.hands).toEqual({ player: [], dealer: [] })
    expect(state.result).toBeNull()
    expect(state.stake).toBe(0)
    let hands = 0
    for (let i = 0; i < 20 && state.phase !== 'matchOver'; i += 1) {
      const stake = xiDachAllowedStakes(state).at(-1)!
      state = bet(state, stake, fixture('AS KH', '10S 9H'))
      expect(state.chips.player + state.chips.dealer).toBe(2 * XI_DACH_START_CHIPS)
      hands += 1
      expect(state.result?.outcome).toBe('player') // xì dách beats 19
      if (state.phase === 'handOver') state = act(state, 'player', { type: 'nextHand' })
    }
    expect(hands).toBeGreaterThan(0)
    expect(state.phase).toBe('matchOver')
    expect(state.matchEndReason).toBe('chips')
    expect(state.winner).toBe('player')
    expect(state.chips.player).toBe(2 * XI_DACH_START_CHIPS)
    expect(state.chips.dealer).toBe(0)
    expect(xiDachLegal(state, 'player')).toEqual([])
    expect(xiDachTurn(state)).toBeNull()
  })

  it('ends the match when a stack can no longer cover the smallest stake', () => {
    let state: XiDachState = { ...newXiDachState(), chips: { player: 100, dealer: 13 } }
    state = bet(state, 8, fixture('10S 9D', '9H 10C'))
    state = act(state, 'player', { type: 'stand' })
    state = act(state, 'dealer', { type: 'stand' }) // 19 vs 19 push: still 20
    expect(state.phase).toBe('handOver')
    state = act(state, 'player', { type: 'nextHand' })
    expect(xiDachAllowedStakes(state)).toEqual(CASILO_BET_STEPS.filter((stake) => stake <= 20))
    state = bet(state, 13, fixture('KS 10D', '9H 10C'))
    state = act(state, 'player', { type: 'stand' })
    state = act(state, 'dealer', { type: 'stand' }) // player 20 beats 19 → dealer 7
    expect(state.phase).toBe('matchOver')
    expect(state.winner).toBe('player')
    expect(state.chips).toEqual({ player: 113, dealer: 0 })
    expect(XI_DACH_MIN_STAKE).toBe(1)
  })

  it('refuses illegal actions with a typed code and leaves the state untouched', () => {
    const betting = newXiDachState()
    expect(applyXiDach(betting, 'dealer', { type: 'stand' })).toEqual({ ok: false, code: 'wrong_turn' })
    expect(applyXiDach(betting, 'player', { type: 'hit' })).toEqual({ ok: false, code: 'illegal_action' })
    expect(applyXiDach(betting, 'player', { type: 'bet', stake: 7, deck: deckTop('AS AH') })).toEqual({ ok: false, code: 'bad_stake' })
    expect(applyXiDach(betting, 'player', { type: 'bet', stake: 5.5, deck: deckTop('AS AH') })).toEqual({ ok: false, code: 'bad_stake' })
    expect(applyXiDach(betting, 'player', { type: 'bet', stake: 8, deck: deckTop('AS AH').slice(0, 51) })).toEqual({ ok: false, code: 'bad_deck' })
    const poor: XiDachState = { ...betting, chips: { player: 100, dealer: 5 } }
    expect(xiDachAllowedStakes(poor)).toEqual([1, 2, 3, 5])
    expect(applyXiDach(poor, 'player', { type: 'bet', stake: 8, deck: deckTop('AS AH') })).toEqual({ ok: false, code: 'bad_stake' })
    const playing = bet(betting, 8, fixture('10S 7D', '9H 5C'))
    expect(applyXiDach(playing, 'dealer', { type: 'stand' })).toEqual({ ok: false, code: 'wrong_turn' })
    expect(applyXiDach(playing, 'player', { type: 'nextHand' })).toEqual({ ok: false, code: 'illegal_action' })
    const dealerTurn = act(playing, 'player', { type: 'stand' }) // dealer 14 < 15
    expect(applyXiDach(dealerTurn, 'dealer', { type: 'stand' })).toEqual({ ok: false, code: 'illegal_action' })
    expect(applyXiDach(dealerTurn, 'player', { type: 'hit' })).toEqual({ ok: false, code: 'wrong_turn' })
    const settled = act(act(bet(betting, 8, fixture('10S 7D', '10H 6C')), 'player', { type: 'stand' }), 'dealer', { type: 'stand' })
    expect(applyXiDach(settled, 'dealer', { type: 'nextHand' })).toEqual({ ok: false, code: 'wrong_turn' })
    const over: XiDachState = { ...settled, phase: 'matchOver', winner: 'dealer', matchEndReason: 'forfeit' }
    expect(applyXiDach(over, 'player', { type: 'nextHand' })).toEqual({ ok: false, code: 'wrong_phase' })
    expect(applyXiDach(over, 'player', { type: 'hit' })).toEqual({ ok: false, code: 'wrong_phase' })
  })
})

describe('Xì dách redacted views and legal bot', () => {
  it('shows a seat its own hand and total but never the opponent cards, total or deck', () => {
    const state = bet(newXiDachState(), 8, fixture('10S KD', '9H 7C', '2S 2H 2D'))
    const playerView = xiDachView(state, 'player')
    const dealerView = xiDachView(state, 'dealer')
    expect(playerView.yourHand).toEqual(hand('10S KD'))
    expect(playerView.yourScore.total).toBe(20)
    expect(playerView.opponentCards).toBe(2)
    expect(playerView.reveal).toBeNull()
    expect(playerView.legal).toEqual(['hit', 'stand'])
    expect(dealerView.yourHand).toEqual(hand('9H 7C'))
    expect(dealerView.yourScore.total).toBe(16)
    expect(dealerView.opponentCards).toBe(2)
    expect(dealerView.legal).toEqual([]) // not the dealer's turn
    // The hidden cards (player's 10S/KD, the shoe top 2S/2H/2D) are nowhere in the dealer view.
    const dealerText = JSON.stringify(dealerView)
    expect(dealerText).not.toContain('"rank":10,"suit":0') // 10S
    expect(dealerText).not.toContain('"rank":13,"suit":2') // KD
    expect(dealerText).not.toContain('"rank":2,"suit":0') // 2S from the shoe
    expect(dealerText).not.toContain('"rank":2,"suit":1') // 2H
    expect(dealerText).not.toContain('"deck"')
    expect(Object.keys(dealerView)).toEqual([
      'you', 'phase', 'turn', 'handNumber', 'chips', 'stake', 'legal', 'allowedStakes',
      'yourHand', 'yourScore', 'yourKind', 'opponentCards', 'reveal', 'result', 'winner', 'matchEndReason',
    ])
    const playerText = JSON.stringify(playerView)
    expect(playerText).not.toContain('"rank":9,"suit":1') // dealer's 9H
    expect(playerText).not.toContain('"rank":7,"suit":3') // dealer's 7C
    expect(playerText).not.toContain('"rank":2,"suit":0')
  })

  it('reveals both hands only once the hand is settled', () => {
    let state = bet(newXiDachState(), 8, fixture('10S 9D', '9H 10C', '2S'))
    expect(xiDachView(state, 'player').reveal).toBeNull()
    state = act(state, 'player', { type: 'hit' }) // player 10+9+2 = 21
    expect(xiDachView(state, 'player').reveal).toBeNull()
    state = act(state, 'player', { type: 'stand' })
    const dealerView = xiDachView(state, 'dealer')
    expect(dealerView.reveal).toBeNull() // dealer has not settled yet
    expect(dealerView.opponentCards).toBe(3)
    expect(dealerView.legal).toEqual(['hit', 'stand'])
    state = act(state, 'dealer', { type: 'stand' }) // 19 vs 21 → player wins
    expect(state.phase).toBe('handOver')
    const playerReveal = xiDachView(state, 'player')
    expect(playerReveal.reveal?.player.cards).toEqual(hand('10S 9D 2S'))
    expect(playerReveal.reveal?.dealer.cards).toEqual(hand('9H 10C'))
    expect(playerReveal.reveal?.player.score.total).toBe(21)
    expect(playerReveal.reveal?.dealer.score.total).toBe(19)
    expect(playerReveal.result).toEqual({ outcome: 'player', reason: 'total', stake: 8 })
    expect(xiDachView(state, 'dealer').reveal).toEqual(playerReveal.reveal)
  })

  it('lets the bot act only from the redacted view and always choose a legal action', () => {
    // Dealer bot: draws below 15, stands from 15 up, never sees the player's hand.
    const dealerTurn = act(bet(newXiDachState(), 8, fixture('8S 8D', '8H 5C', '9S')), 'player', { type: 'stand' })
    const dealerView = xiDachView(dealerTurn, 'dealer')
    expect(dealerView.yourScore.total).toBe(13)
    expect(xiDachBotChoice(dealerView)).toEqual({ type: 'hit' })
    const sixteen = act(bet(newXiDachState(), 8, fixture('9S 7D', '8H 8C')), 'player', { type: 'stand' })
    expect(xiDachBotChoice(xiDachView(sixteen, 'dealer'))).toEqual({ type: 'stand' })
    const natural = bet(newXiDachState(), 8, fixture('7S 8D', 'AS AH'))
    expect(xiDachBotChoice(xiDachView(natural, 'dealer'))).toBeNull() // natural already settled
    // The choice depends only on the view object, not on a full state.
    expect(xiDachBotChoice(JSON.parse(JSON.stringify(dealerView)))).toEqual({ type: 'hit' })
    // Betting and player turns for a bot player use the same vocabulary.
    expect(xiDachBotChoice(xiDachView(newXiDachState(), 'player'))).toEqual({ type: 'bet', stake: 1 })
    const loose = bet(newXiDachState(), 8, fixture('9S 6D', '6H 8C'))
    expect(xiDachBotChoice(xiDachView(loose, 'player'))).toEqual({ type: 'hit' })
    const high = bet(newXiDachState(), 8, fixture('10S 6D', '6H 8C'))
    expect(xiDachBotChoice(xiDachView(high, 'player'))).toEqual({ type: 'stand' })
    expect(xiDachBotChoice({ ...xiDachView(newXiDachState(), 'player'), legal: [] })).toBeNull()
  })

  it('plays a whole bot-vs-bot match through views only with legal choices', () => {
    let state: XiDachState = { ...newXiDachState(), chips: { player: 3, dealer: 3 } }
    let turns = 0
    while (state.phase !== 'matchOver' && turns < 500) {
      turns += 1
      const actor: XiDachRole = xiDachTurn(state)!
      const view = JSON.parse(JSON.stringify(xiDachView(state, actor))) // what a bot could hold
      const choice = xiDachBotChoice(view)
      expect(choice, `${actor} ${state.phase}`).not.toBeNull()
      const action = choice!.type === 'bet'
        ? { type: 'bet' as const, stake: choice!.stake, deck: shuffledXiDachDeck(turns) }
        : choice!
      const applied = applyXiDach(state, actor, action)
      expect(applied.ok, `${actor} ${JSON.stringify(choice)} in ${state.phase}`).toBe(true)
      if (applied.ok) state = applied.state
      expect(state.chips.player + state.chips.dealer).toBe(6)
    }
    expect(state.phase).toBe('matchOver')
    expect(state.matchEndReason).toBe('chips')
    expect(['player', 'dealer']).toContain(state.winner)
    expect(XI_DACH_STAKES).toContain(state.stake)
  })
})
