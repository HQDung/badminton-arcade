// Casilô — Xì dách (Vietnamese blackjack) pure rules, redacted per-seat views
// and the legal bot. No DOM, no Babylon, no server: the offline table and the
// authoritative Casilô room engine both run this same reducer, so a human, a
// bot and an online opponent all submit the same legal actions.
//
// Roles: 'player' is the bettor (nhà con, acts first), 'dealer' is the house
// (nhà cái, draws under the policy threshold and settles last). Table credits
// track the match; the local player's wagers use the shared Xu wallet.

import { CASILO_BET_STEPS } from './casiloBetSteps.ts'

export type XiDachCard = { readonly rank: number; readonly suit: number }
export type XiDachRole = 'player' | 'dealer'
export type XiDachPhase = 'betting' | 'playerTurn' | 'dealerTurn' | 'handOver' | 'matchOver'
export type XiDachHandKind = 'xiBang' | 'xiDach' | 'nguLinh' | 'normal' | 'bust'
export type XiDachOutcome = 'player' | 'dealer' | 'push'
export type XiDachRanking = 'standard' | 'nguLinhSecond' | 'noNguLinh'
export type XiDachTieRule = 'push' | 'dealerWins' | 'playerWins'
export type XiDachMatchEndReason = 'chips' | 'forfeit'

// The owner's house rule. Everything that depends on these choices reads the
// policy passed into the reducer; no rule is derived from a random deal.
export type XiDachPolicy = {
  /** Players must reach 16 before they may stand. */
  playerStandBelow: number
  /** The dealer must draw while its best total is below this; from here up it may hit or stand. */
  dealerDrawBelow: number
  /** Special-hand order: standard = xì bàng > xì dách > ngũ linh > normal. */
  ranking: XiDachRanking
  /** Equal hands (same special hand or same total): push refunds, or one side takes the stake. */
  ties: XiDachTieRule
}

export const XI_DACH_STAKES: readonly number[] = CASILO_BET_STEPS
export const XI_DACH_START_CHIPS = 100
export const XI_DACH_MAX_CARDS = 5
export const XI_DACH_MIN_STAKE = Math.min(...XI_DACH_STAKES)
export const XI_DACH_RANKS = 13
export const XI_DACH_SUITS = 4
export const XI_DACH_DECK_SIZE = XI_DACH_RANKS * XI_DACH_SUITS

// Southern Vietnamese heads-up Xì dách (not international casino blackjack):
// the player needs 16, the dealer needs 15; xì bàng > xì dách > ngũ linh
// > normal; equal hands push and the stake goes back. Variants of this folk
// game exist, so the table help discloses the exact rules used by the reducer.
export const XI_DACH_POLICY: XiDachPolicy = {
  playerStandBelow: 16,
  dealerDrawBelow: 15,
  ranking: 'standard',
  ties: 'push',
}

export const xiDachOther = (role: XiDachRole): XiDachRole => (role === 'player' ? 'dealer' : 'player')

// ── Cards and deck ───────────────────────────────────────────────────────────

/** Rank 1 is Ace, 11/12/13 are J/Q/K; suit 0..3 is spades/hearts/diamonds/clubs. */
export function freshXiDachDeck(): XiDachCard[] {
  const deck: XiDachCard[] = []
  for (let suit = 0; suit < XI_DACH_SUITS; suit += 1) {
    for (let rank = 1; rank <= XI_DACH_RANKS; rank += 1) deck.push({ rank, suit })
  }
  return deck
}

/** Display label of a rank: A, 2..10, J, Q, K. */
export function xiDachRankLabel(rank: number): string {
  return rank === 1 ? 'A' : rank === 11 ? 'J' : rank === 12 ? 'Q' : rank === 13 ? 'K' : String(rank)
}

/** Display symbol of a suit: spades, hearts, diamonds, clubs. */
export function xiDachSuitSymbol(suit: number): string {
  return suit === 0 ? '\u2660' : suit === 1 ? '\u2665' : suit === 2 ? '\u2666' : '\u2663'
}

export const xiDachSuitRed = (suit: number): boolean => suit === 1 || suit === 2

export function xiDachCardKey(card: XiDachCard): number {
  return card.suit * XI_DACH_RANKS + (card.rank - 1)
}

export function isXiDachCard(value: unknown): value is XiDachCard {
  if (!value || typeof value !== 'object') return false
  const card = value as Record<string, unknown>
  return Number.isInteger(card.rank) && (card.rank as number) >= 1 && (card.rank as number) <= XI_DACH_RANKS
    && Number.isInteger(card.suit) && (card.suit as number) >= 0 && (card.suit as number) < XI_DACH_SUITS
}

/** True only for a complete 52-card deck with no duplicate or missing card. */
export function isFullXiDachDeck(value: unknown): value is XiDachCard[] {
  if (!Array.isArray(value) || value.length !== XI_DACH_DECK_SIZE) return false
  const seen = new Set<number>()
  for (const card of value) {
    if (!isXiDachCard(card)) return false
    const key = xiDachCardKey(card)
    if (seen.has(key)) return false
    seen.add(key)
  }
  return seen.size === XI_DACH_DECK_SIZE
}

/** Deterministic Fisher–Yates shuffle (mulberry32) so tests can replay a deck. */
export function xiDachShuffle(deck: readonly XiDachCard[], seed: number): XiDachCard[] {
  const out = deck.map((card) => ({ rank: card.rank, suit: card.suit }))
  let state = (seed >>> 0) || 0x9e3779b9
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(next() * (i + 1))
    const swap = out[i]
    out[i] = out[j]
    out[j] = swap
  }
  return out
}

export const shuffledXiDachDeck = (seed: number): XiDachCard[] => xiDachShuffle(freshXiDachDeck(), seed)

/** A fresh non-guessable seed for the server or the offline table. */
export function randomXiDachSeed(): number {
  const range = new Uint32Array(1)
  globalThis.crypto.getRandomValues(range)
  return range[0]!
}

// ── Hand evaluation ──────────────────────────────────────────────────────────

export type XiDachScore = { total: number; soft: boolean; bust: boolean }

/**
 * Best Xì dách total: aces count as 1, then one ace counts as 11 when that
 * does not bust the hand. A+10/J/Q/K is 21; A+A is 12; over 21 is bust.
 */
export function scoreXiDach(cards: readonly XiDachCard[]): XiDachScore {
  let sum = 0
  let aces = 0
  for (const card of cards) {
    if (card.rank === 1) {
      aces += 1
      sum += 1
    } else {
      sum += Math.min(card.rank, 10)
    }
  }
  const soft = aces > 0 && sum + 10 <= 21
  const total = soft ? sum + 10 : sum
  return { total, soft, bust: total > 21 }
}

/** Xì bàng = two aces, xì dách = an ace with a 10/J/Q/K, ngũ linh = five cards ≤ 21. */
export function xiDachHandKind(cards: readonly XiDachCard[]): XiDachHandKind {
  const score = scoreXiDach(cards)
  if (score.bust) return 'bust'
  if (cards.length === 2) {
    const aces = cards.filter((card) => card.rank === 1).length
    if (aces === 2) return 'xiBang'
    if (aces === 1 && cards.some((card) => card.rank >= 10)) return 'xiDach'
  }
  if (cards.length === XI_DACH_MAX_CARDS) return 'nguLinh'
  return 'normal'
}

export const xiDachIsFinalHand = (cards: readonly XiDachCard[]): boolean => {
  const kind = xiDachHandKind(cards)
  return kind === 'xiBang' || kind === 'xiDach' || kind === 'bust' || cards.length >= XI_DACH_MAX_CARDS
}

/**
 * Strength tiers for the chosen ranking. Bust is below everything; under
 * 'noNguLinh' a five-card hand is an ordinary hand compared by its total.
 */
export function xiDachHandTier(kind: XiDachHandKind, policy: XiDachPolicy): number {
  if (kind === 'bust') return 0
  if (kind === 'xiBang') return 6
  if (policy.ranking === 'nguLinhSecond') return kind === 'nguLinh' ? 5 : kind === 'xiDach' ? 4 : 3
  if (policy.ranking === 'noNguLinh') return kind === 'xiDach' ? 4 : 3
  return kind === 'xiDach' ? 5 : kind === 'nguLinh' ? 4 : 3
}

export type XiDachCompareReason = 'playerBust' | 'dealerBust' | 'hand' | 'total' | 'lowerTotal' | 'tie'

const tieOutcome = (policy: XiDachPolicy): XiDachOutcome =>
  policy.ties === 'dealerWins' ? 'dealer' : policy.ties === 'playerWins' ? 'player' : 'push'

/** Compare both hands; both ngũ linh or both bust compare the lower total. */
export function xiDachCompare(
  player: readonly XiDachCard[],
  dealer: readonly XiDachCard[],
  policy: XiDachPolicy = XI_DACH_POLICY,
): { outcome: XiDachOutcome; reason: XiDachCompareReason } {
  const playerScore = scoreXiDach(player)
  const dealerScore = scoreXiDach(dealer)
  if (playerScore.bust && dealerScore.bust) {
    if (playerScore.total === dealerScore.total) return { outcome: tieOutcome(policy), reason: 'tie' }
    return { outcome: playerScore.total < dealerScore.total ? 'player' : 'dealer', reason: 'lowerTotal' }
  }
  if (playerScore.bust) return { outcome: 'dealer', reason: 'playerBust' }
  if (dealerScore.bust) return { outcome: 'player', reason: 'dealerBust' }
  const playerKind = xiDachHandKind(player)
  const dealerKind = xiDachHandKind(dealer)
  const playerTier = xiDachHandTier(playerKind, policy)
  const dealerTier = xiDachHandTier(dealerKind, policy)
  if (playerTier !== dealerTier) return { outcome: playerTier > dealerTier ? 'player' : 'dealer', reason: 'hand' }
  if (policy.ranking !== 'noNguLinh' && playerKind === 'nguLinh' && dealerKind === 'nguLinh' && playerScore.total !== dealerScore.total) {
    return { outcome: playerScore.total < dealerScore.total ? 'player' : 'dealer', reason: 'lowerTotal' }
  }
  // Matching two-card special hands are settled by the tie rule, not by a kicker.
  if (playerTier >= 5) return { outcome: tieOutcome(policy), reason: 'tie' }
  if (playerScore.total !== dealerScore.total) {
    return { outcome: playerScore.total > dealerScore.total ? 'player' : 'dealer', reason: 'total' }
  }
  return { outcome: tieOutcome(policy), reason: 'tie' }
}

// ── Match state and reducer ──────────────────────────────────────────────────

export type XiDachActionResult = {
  handNumber: number
  outcome: XiDachOutcome
  reason: XiDachCompareReason
  stake: number
  hands: { player: XiDachCard[]; dealer: XiDachCard[] }
  scores: { player: XiDachScore; dealer: XiDachScore }
  kinds: { player: XiDachHandKind; dealer: XiDachHandKind }
}

export type XiDachState = {
  phase: XiDachPhase
  handNumber: number
  chips: { player: number; dealer: number }
  /** Stake of the current hand; 0 before the bet and after the hand settles. */
  stake: number
  hands: { player: XiDachCard[]; dealer: XiDachCard[] }
  /** Cards left in this hand's shoe. Server-only: never sent to a client. */
  deck: XiDachCard[]
  result: XiDachActionResult | null
  winner: XiDachRole | null
  matchEndReason: XiDachMatchEndReason | null
}

export function newXiDachState(): XiDachState {
  return {
    phase: 'betting',
    handNumber: 1,
    chips: { player: XI_DACH_START_CHIPS, dealer: XI_DACH_START_CHIPS },
    stake: 0,
    hands: { player: [], dealer: [] },
    deck: [],
    result: null,
    winner: null,
    matchEndReason: null,
  }
}

/** Stakes both stacks can cover right now. */
export const xiDachAllowedStakes = (state: XiDachState): number[] =>
  XI_DACH_STAKES.filter((stake) => stake <= state.chips.player && stake <= state.chips.dealer)

export type XiDachAction =
  | { type: 'bet'; stake: number; deck: XiDachCard[] }
  | { type: 'hit' }
  | { type: 'stand' }
  | { type: 'nextHand' }

/** What a client may ask for on the wire: the deck is added by the server. */
export type XiDachCommand =
  | { type: 'bet'; stake: number }
  | { type: 'hit' }
  | { type: 'stand' }
  | { type: 'nextHand' }

export type XiDachActionKind = XiDachAction['type']
export type XiDachErrorCode = 'wrong_phase' | 'wrong_turn' | 'illegal_action' | 'bad_stake' | 'bad_deck'
export type XiDachApply = { ok: true; state: XiDachState } | { ok: false; code: XiDachErrorCode }

/** The role that must act next, or null once the match is over. */
export function xiDachTurn(state: XiDachState): XiDachRole | null {
  if (state.phase === 'betting' || state.phase === 'playerTurn' || state.phase === 'handOver') return 'player'
  if (state.phase === 'dealerTurn') return 'dealer'
  return null
}

/**
 * Legal action kinds for one role. In Vietnamese Xì dách the player must hit
 * below 16 (unlike casino blackjack). Naturals and five-card hands are final;
 * the dealer draws below the policy threshold and may hit or stand from it up.
 */
export function xiDachLegal(state: XiDachState, role: XiDachRole, policy: XiDachPolicy = XI_DACH_POLICY): XiDachActionKind[] {
  if (state.phase === 'betting') {
    return role === 'player' && xiDachAllowedStakes(state).length > 0 ? ['bet'] : []
  }
  if (state.phase === 'playerTurn') {
    if (role !== 'player') return []
    if (xiDachIsFinalHand(state.hands.player)) return ['stand']
    return scoreXiDach(state.hands.player).total < policy.playerStandBelow ? ['hit'] : ['hit', 'stand']
  }
  if (state.phase === 'dealerTurn') {
    if (role !== 'dealer') return []
    const hand = state.hands.dealer
    if (xiDachIsFinalHand(hand)) return ['stand']
    return scoreXiDach(hand).total < policy.dealerDrawBelow ? ['hit'] : ['hit', 'stand']
  }
  if (state.phase === 'handOver') return role === 'player' ? ['nextHand'] : []
  return []
}

function settle(state: XiDachState, policy: XiDachPolicy): XiDachState {
  const { outcome, reason } = xiDachCompare(state.hands.player, state.hands.dealer, policy)
  const stake = state.stake
  const chips = { ...state.chips }
  if (outcome === 'player') {
    chips.player += stake
    chips.dealer -= stake
  } else if (outcome === 'dealer') {
    chips.player -= stake
    chips.dealer += stake
  }
  const result: XiDachActionResult = {
    handNumber: state.handNumber,
    outcome,
    reason,
    stake,
    hands: { player: [...state.hands.player], dealer: [...state.hands.dealer] },
    scores: { player: scoreXiDach(state.hands.player), dealer: scoreXiDach(state.hands.dealer) },
    kinds: { player: xiDachHandKind(state.hands.player), dealer: xiDachHandKind(state.hands.dealer) },
  }
  // A stack that can no longer cover the smallest stake loses the match.
  if (Math.min(chips.player, chips.dealer) < XI_DACH_MIN_STAKE) {
    return {
      ...state,
      chips,
      result,
      phase: 'matchOver',
      winner: chips.player > chips.dealer ? 'player' : 'dealer',
      matchEndReason: 'chips',
    }
  }
  return { ...state, chips, result, phase: 'handOver' }
}

/** Apply one legal action for `actor`. Pure and deterministic. */
export function applyXiDach(
  state: XiDachState,
  actor: XiDachRole,
  action: XiDachAction,
  policy: XiDachPolicy = XI_DACH_POLICY,
): XiDachApply {
  const turn = xiDachTurn(state)
  if (turn === null) return { ok: false, code: 'wrong_phase' }
  if (turn !== actor) return { ok: false, code: 'wrong_turn' }
  const legal = xiDachLegal(state, actor, policy)
  if (!legal.includes(action.type)) return { ok: false, code: 'illegal_action' }

  if (action.type === 'bet') {
    const { stake, deck } = action
    if (!Number.isInteger(stake) || !XI_DACH_STAKES.includes(stake) || stake > state.chips.player || stake > state.chips.dealer) {
      return { ok: false, code: 'bad_stake' }
    }
    if (!isFullXiDachDeck(deck)) return { ok: false, code: 'bad_deck' }
    const remaining = deck.slice()
    const next = (): XiDachCard => remaining.shift()!
    // Player, dealer, player, dealer: a fixed deal order keeps fixtures replayable.
    const first = next()
    const second = next()
    const third = next()
    const fourth = next()
    const player = [first, third]
    const dealer = [second, fourth]
    const dealt: XiDachState = { ...state, phase: 'playerTurn', stake, hands: { player, dealer }, deck: remaining, result: null }
    // In 1v1 a natural on either side ends the draw phase immediately.
    if (xiDachHandKind(player) === 'xiBang' || xiDachHandKind(player) === 'xiDach'
      || xiDachHandKind(dealer) === 'xiBang' || xiDachHandKind(dealer) === 'xiDach') {
      return { ok: true, state: settle(dealt, policy) }
    }
    return { ok: true, state: dealt }
  }

  if (action.type === 'nextHand') {
    return {
      ok: true,
      state: {
        ...state,
        phase: 'betting',
        handNumber: state.handNumber + 1,
        stake: 0,
        hands: { player: [], dealer: [] },
        deck: [],
        result: null,
      },
    }
  }

  if (action.type === 'hit') {
    if (!state.deck.length) return { ok: false, code: 'illegal_action' }
    const card = state.deck[0]!
    const hand = [...state.hands[actor], card]
    const drawn: XiDachState = { ...state, hands: { ...state.hands, [actor]: hand }, deck: state.deck.slice(1) }
    // Reaching five cards or busting ends only this seat's draw. Without a
    // natural, the other seat still completes its turn before settlement.
    if (xiDachIsFinalHand(hand)) {
      if (actor === 'dealer') return { ok: true, state: settle(drawn, policy) }
      return { ok: true, state: { ...drawn, phase: 'dealerTurn' } }
    }
    return { ok: true, state: drawn }
  }
  // stand: the player hands over to the dealer, the dealer settles the hand.
  if (actor === 'player') return { ok: true, state: { ...state, phase: 'dealerTurn' } }
  return { ok: true, state: settle(state, policy) }
}

// ── Redacted per-seat view ───────────────────────────────────────────────────

export type XiDachRevealedHand = { cards: XiDachCard[]; score: XiDachScore; kind: XiDachHandKind }

export type XiDachViewResult = {
  outcome: XiDachOutcome
  reason: XiDachCompareReason
  stake: number
}

/**
 * What one seat may know. Own hand and own total only; the opponent is a card
 * count until the hand settles. The shoe, its order and (during a hand) the
 * opponent's cards and total never appear in this object.
 */
export type XiDachView = {
  you: XiDachRole
  phase: XiDachPhase
  turn: XiDachRole | null
  handNumber: number
  chips: { player: number; dealer: number }
  stake: number
  legal: XiDachActionKind[]
  allowedStakes: number[]
  yourHand: XiDachCard[]
  yourScore: XiDachScore
  yourKind: XiDachHandKind
  opponentCards: number
  reveal: { player: XiDachRevealedHand; dealer: XiDachRevealedHand } | null
  result: XiDachViewResult | null
  winner: XiDachRole | null
  matchEndReason: XiDachMatchEndReason | null
}

const revealHand = (cards: readonly XiDachCard[]): XiDachRevealedHand => ({
  cards: cards.map((card) => ({ rank: card.rank, suit: card.suit })),
  score: scoreXiDach(cards),
  kind: xiDachHandKind(cards),
})

export function xiDachView(state: XiDachState, you: XiDachRole, policy: XiDachPolicy = XI_DACH_POLICY): XiDachView {
  const revealed = state.phase === 'handOver' || state.phase === 'matchOver'
  const hasCards = state.hands.player.length > 0 || state.hands.dealer.length > 0
  return {
    you,
    phase: state.phase,
    turn: xiDachTurn(state),
    handNumber: state.handNumber,
    chips: { player: state.chips.player, dealer: state.chips.dealer },
    stake: state.stake,
    legal: xiDachLegal(state, you, policy),
    allowedStakes: state.phase === 'betting' ? xiDachAllowedStakes(state) : [],
    yourHand: state.hands[you].map((card) => ({ rank: card.rank, suit: card.suit })),
    yourScore: scoreXiDach(state.hands[you]),
    yourKind: xiDachHandKind(state.hands[you]),
    opponentCards: state.hands[xiDachOther(you)].length,
    reveal: revealed && hasCards ? { player: revealHand(state.hands.player), dealer: revealHand(state.hands.dealer) } : null,
    result: state.result ? { outcome: state.result.outcome, reason: state.result.reason, stake: state.result.stake } : null,
    winner: state.winner,
    matchEndReason: state.matchEndReason,
  }
}

// ── Legal bot ────────────────────────────────────────────────────────────────

export type XiDachChoice = XiDachCommand

/**
 * Pick a legal command from a redacted view only. The bot never receives the
 * shoe, the opponent's cards or a full state; it reasons from its own hand and
 * the public view, and its choice is always one of `view.legal`.
 */
export function xiDachBotChoice(view: XiDachView): XiDachChoice | null {
  const legal = view.legal
  if (!legal.length) return null
  if (legal.includes('bet')) {
    return view.allowedStakes.length ? { type: 'bet', stake: view.allowedStakes[0]! } : null
  }
  if (legal.includes('nextHand')) return { type: 'nextHand' }
  if (view.phase === 'playerTurn') {
    if (legal.includes('hit') && legal.includes('stand')) {
      return view.yourScore.total < 16 ? { type: 'hit' } : { type: 'stand' }
    }
    return legal[0]! === 'hit' ? { type: 'hit' } : { type: 'stand' }
  }
  if (view.phase === 'dealerTurn') {
    // The house always draws while below the threshold (its only legal move)
    // and stands as soon as it reaches it.
    return legal.includes('stand') ? { type: 'stand' } : { type: 'hit' }
  }
  return null
}
