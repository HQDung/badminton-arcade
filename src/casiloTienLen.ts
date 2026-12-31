// Casilô — Southern Vietnamese Tiến lên (Tiến lên miền Nam) pure rules,
// redacted per-seat view and the legal bot. No DOM, no Babylon, no server:
// the offline table and the authoritative Casilô room engine both run this
// same reducer.
//
// House rules implemented here (documented in the table's rules help):
// - Heads-up: the 52-card deck is dealt 13 cards to each of the two seats
//   ('player' = seat 0, 'dealer' = seat 1); the unused 26 cards stay in the
//   shoe and never come back.
// - Card order: 3 < 4 < ... < 10 < J < Q < K < A < 2 (the 2, "heo", is the
//   highest). Same rank compares by suit: ♠ spades < ♣ clubs < ♦ diamonds < ♥ hearts.
// - Combos: single, pair, triple, four of a kind ("tứ quý"),
//   sequences of three or more consecutive ranks from 3 to A, and
//   three/four consecutive pairs ("ba/bốn đôi thông").
//   The 2 cannot be part of a sequence or consecutive pairs; sequences never
//   wrap; the ace is high (10-J-Q... Q-K-A but A-2-3 is not a sequence).
// - Beating: same-type combos compare length and highest card. Three pairs
//   chop one 2; four pairs chop one 2, a pair of 2s, three pairs or a quad;
//   a quad chops one 2 or a pair of 2s. Chops never compare suit, and a bomb
//   can be chopped immediately without allowing the earlier 2 to be killed.
// - Passing: facing a trick you may pass; a pass ends the trick for this
//   two-seat table and the seat that played last leads a new trick. When you
//   lead a new trick you may not pass.
// - The first play of the match: the seat holding 3♠ leads and that first play
//   must include 3♠. After that the winner of each hand leads the next hand
//   and no opening card is required.
// - A hand ends when one seat plays its last card. The winner takes the hand
//   stake (25 table credits) from the loser. Both start with 100 table credits;
//   a seat that can no longer cover the stake loses the match. Credits remain
//   protocol state; the local player's table stake is escrowed in shared Xu.

export type TienLenCard = { readonly rank: number; readonly suit: number }
export type TienLenRole = 'player' | 'dealer'
export type TienLenPhase = 'playing' | 'handOver' | 'matchOver'
export type TienLenKind = 'single' | 'pair' | 'triple' | 'quad' | 'sequence' | 'threePairs' | 'fourPairs'
export type TienLenActionKind = 'play' | 'pass' | 'nextHand'
export type TienLenMatchEndReason = 'chips' | 'forfeit'

export const TIEN_LEN_START_CHIPS = 100
export const TIEN_LEN_STAKE = 25
export const TIEN_LEN_HAND_SIZE = 13
export const TIEN_LEN_RANKS = 13
export const TIEN_LEN_SUITS = 4
export const TIEN_LEN_DECK_SIZE = TIEN_LEN_RANKS * TIEN_LEN_SUITS
export const TIEN_LEN_MIN_SEQUENCE = 3

/** The 3♠ that must appear in the opening play of the match. */
export const TIEN_LEN_OPENING_CARD: TienLenCard = { rank: 3, suit: 0 }

export const tienLenOther = (role: TienLenRole): TienLenRole => (role === 'player' ? 'dealer' : 'player')

// ── Cards, order and deck ────────────────────────────────────────────────────

/** Rank order index: 3→0, 4→1 … 10→7, J→8, Q→9, K→10, A→11, 2→12. */
export function tienLenRankLevel(rank: number): number {
  if (rank === 2) return 12
  if (rank === 1) return 11 // Ace
  return rank - 3 // 3..13 → 0..10
}

/** Suit order index: ♠ spades(0)→0, ♣ clubs(3)→1, ♦ diamonds(2)→2, ♥ hearts(1)→3. */
export function tienLenSuitLevel(suit: number): number {
  return suit === 0 ? 0 : suit === 3 ? 1 : suit === 2 ? 2 : 3
}

/** Strength 0..51: 3♠ is 0, 2♥ is 51. */
export const tienLenCardStrength = (card: TienLenCard): number =>
  tienLenRankLevel(card.rank) * 4 + tienLenSuitLevel(card.suit)

export const tienLenCardKey = (card: TienLenCard): number =>
  card.rank * 4 + card.suit

/** Display label of a rank: A, 2 … 10, J, Q, K. */
export function tienLenRankLabel(rank: number): string {
  return rank === 1 ? 'A' : rank === 11 ? 'J' : rank === 12 ? 'Q' : rank === 13 ? 'K' : String(rank)
}

/** Display symbol of a suit: ♠ spades, ♥ hearts, ♦ diamonds, ♣ clubs. */
export function tienLenSuitSymbol(suit: number): string {
  return suit === 0 ? '\u2660' : suit === 1 ? '\u2665' : suit === 2 ? '\u2666' : '\u2663'
}

export const tienLenSuitRed = (suit: number): boolean => suit === 1 || suit === 2

/** Stable id of a card for the selection UI (rank*4 + suit). */
export const tienLenCardId = (card: TienLenCard): number => card.rank * 4 + card.suit

export function isTienLenCard(value: unknown): value is TienLenCard {
  if (!value || typeof value !== 'object') return false
  const card = value as Record<string, unknown>
  return Number.isInteger(card.rank) && (card.rank as number) >= 1 && (card.rank as number) <= TIEN_LEN_RANKS
    && Number.isInteger(card.suit) && (card.suit as number) >= 0 && (card.suit as number) < TIEN_LEN_SUITS
}

export function freshTienLenDeck(): TienLenCard[] {
  const deck: TienLenCard[] = []
  for (let suit = 0; suit < TIEN_LEN_SUITS; suit += 1) {
    for (let rank = 1; rank <= TIEN_LEN_RANKS; rank += 1) deck.push({ rank, suit })
  }
  return deck
}

/** True only for a complete 52-card deck with no duplicate or missing card. */
export function isFullTienLenDeck(value: unknown): value is TienLenCard[] {
  if (!Array.isArray(value) || value.length !== TIEN_LEN_DECK_SIZE) return false
  const seen = new Set<number>()
  for (const card of value) {
    if (!isTienLenCard(card)) return false
    const key = tienLenCardKey(card)
    if (seen.has(key)) return false
    seen.add(key)
  }
  return seen.size === TIEN_LEN_DECK_SIZE
}

/** Deterministic Fisher–Yates shuffle (mulberry32) with its own seed stream. */
export function tienLenShuffle(deck: readonly TienLenCard[], seed: number): TienLenCard[] {
  const out = deck.map((card) => ({ rank: card.rank, suit: card.suit }))
  let state = ((seed >>> 0) ^ 0x27d4eb2d) >>> 0 || 0x9e3779b9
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

export function shuffledTienLenDeck(seed: number): TienLenCard[] {
  // Rejection-sample the *whole* shuffle. The opening card has equal odds of
  // belonging to either seat; it is never moved or swapped into either hand.
  let draw = seed
  for (;;) {
    const deck = tienLenShuffle(freshTienLenDeck(), draw)
    if (deck.slice(0, TIEN_LEN_HAND_SIZE * 2).some((card) => card.rank === TIEN_LEN_OPENING_CARD.rank && card.suit === TIEN_LEN_OPENING_CARD.suit)) return deck
    draw = (Math.imul(draw, 1664525) + 1013904223) >>> 0
  }
}

export function randomTienLenSeed(): number {
  const range = new Uint32Array(1)
  globalThis.crypto.getRandomValues(range)
  return range[0]!
}

const copyCards = (cards: readonly TienLenCard[]): TienLenCard[] =>
  cards.map((card) => ({ rank: card.rank, suit: card.suit }))

/** Ascending by Tiến lên strength (3♠ first, 2♥ last). */
export function sortTienLen(cards: readonly TienLenCard[]): TienLenCard[] {
  return copyCards(cards).sort((a, b) => tienLenCardStrength(a) - tienLenCardStrength(b)
    || a.rank - b.rank || a.suit - b.suit)
}

// ── Combos ───────────────────────────────────────────────────────────────────

export type TienLenCombo = {
  kind: TienLenKind
  /** Number of cards (1, 2, 3, 4, or the sequence length). */
  length: number
  /** Comparison key: the card strength for singles, the strongest card for
   *  pairs/triples/quads and the top card of a sequence. */
  high: number
  /** Cards sorted ascending by strength. */
  cards: TienLenCard[]
}

export type TienLenTiming = {
  kind: TienLenKind
  length: number
  high: number
}

/** Classify a card selection as a legal Tiến lên combo, or null. */
export function classifyTienLen(input: readonly TienLenCard[]): TienLenCombo | null {
  if (!Array.isArray(input) || input.length === 0 || input.length > TIEN_LEN_HAND_SIZE) return null
  const seen = new Set<number>()
  for (const card of input) {
    if (!isTienLenCard(card)) return null
    const key = tienLenCardKey(card)
    if (seen.has(key)) return null
    seen.add(key)
  }
  const cards = sortTienLen(input)
  const n = cards.length
  if (n === 1) {
    return { kind: 'single', length: 1, high: tienLenCardStrength(cards[0]!), cards }
  }
  const ranks = cards.map((card) => card.rank)
  const sameRank = ranks.every((rank) => rank === ranks[0])
  if (sameRank && n <= 4) {
    const kind: TienLenKind = n === 2 ? 'pair' : n === 3 ? 'triple' : 'quad'
    const high = tienLenCardStrength(cards[n - 1]!)
    return { kind, length: n, high, cards }
  }
  // Ba/bốn đôi thông: exactly three or four pairs at consecutive ranks. A 2
  // cannot take part, even as the highest pair. An ordinary sequence has one
  // card per rank, so a double run of 8/10/12 cards is deliberately not one.
  if (n === 6 || n === 8) {
    const levels = cards.map((card) => tienLenRankLevel(card.rank))
    const ranks = cards.map((card) => card.rank)
    let consecutivePairs = true
    for (let i = 0; i < n; i += 1) {
      if (levels[i] === 12 || ranks[i] !== ranks[i + (i % 2 === 0 ? 1 : -1)]) consecutivePairs = false
      if (i >= 2 && i % 2 === 0 && levels[i] !== levels[i - 2]! + 1) consecutivePairs = false
    }
    if (consecutivePairs) {
      return { kind: n === 6 ? 'threePairs' : 'fourPairs', length: n, high: tienLenCardStrength(cards[n - 1]!), cards }
    }
  }
  // Sequence: 3 or more cards, consecutive rank levels from 3 to A (never the 2, never wrapping).
  if (n >= TIEN_LEN_MIN_SEQUENCE) {
    const levels = cards.map((card) => tienLenRankLevel(card.rank))
    if (levels.some((level) => level === 12)) return null // no 2 in a sequence
    for (let i = 1; i < levels.length; i += 1) {
      if (levels[i] !== levels[i - 1]! + 1) return null
      if (ranks[i] === ranks[i - 1]) return null // duplicate rank: one card per rank
    }
    const high = tienLenCardStrength(cards[n - 1]!)
    return { kind: 'sequence', length: n, high, cards }
  }
  return null
}

const isTwo = (high: number): boolean => Math.floor(high / 4) === 12

/** True when `play` may be played on top of `trick` (null trick = free lead). */
export function tienLenBeats(play: TienLenCombo, trick: TienLenTiming | null): boolean {
  if (!trick) return true
  // Popular Southern chopping hierarchy: ba đôi thông > one 2; bốn đôi thông
  // > tứ quý / ba đôi thông / one or two 2s; tứ quý > one or two 2s.
  if (play.kind === 'threePairs') return trick.kind === 'threePairs' ? play.high > trick.high
    : trick.kind === 'single' && isTwo(trick.high)
  if (play.kind === 'fourPairs') return trick.kind === 'fourPairs' ? play.high > trick.high
    : (trick.kind === 'quad' || trick.kind === 'threePairs'
      || ((trick.kind === 'single' || trick.kind === 'pair') && isTwo(trick.high)))
  if (play.kind === 'quad') {
    if (trick.kind === 'quad') return play.high > trick.high
    return (trick.kind === 'single' || trick.kind === 'pair') && isTwo(trick.high)
  }
  if (play.kind !== trick.kind || play.length !== trick.length) return false
  return play.high > trick.high
}

/** True when the selection contains the 3♠ opening card. */
export const tienLenHasOpeningCard = (cards: readonly TienLenCard[]): boolean =>
  cards.some((card) => card.rank === TIEN_LEN_OPENING_CARD.rank && card.suit === TIEN_LEN_OPENING_CARD.suit)

/**
 * Every legal play in `hand`, given the public trick and whether the match's
 * opening play (must include 3♠) is still owed. Deterministic order: lowest
 * key first, then longer combos first. Uses only the player's own hand and the
 * public trick, so bots and clients can call it on a redacted view.
 */
export function tienLenLegalPlays(
  hand: readonly TienLenCard[],
  trick: TienLenTiming | null,
  opening: boolean,
): TienLenCombo[] {
  const cards = sortTienLen(hand)
  const n = cards.length
  const out: TienLenCombo[] = []
  const acceptable = (combo: TienLenCombo): boolean =>
    (!opening || tienLenHasOpeningCard(combo.cards)) && tienLenBeats(combo, trick)
  const push = (combo: TienLenCombo | null) => {
    if (combo && acceptable(combo)) out.push(combo)
  }
  // Singles.
  for (const card of cards) push(classifyTienLen([card]))
  // Pairs, triples and quads, grouped by rank (cards are sorted by rank level).
  const byRank = new Map<number, TienLenCard[]>()
  for (const card of cards) {
    const group = byRank.get(card.rank) ?? []
    group.push(card)
    byRank.set(card.rank, group)
  }
  for (const group of byRank.values()) {
    const g = sortTienLen(group)
    if (g.length >= 2) push(classifyTienLen([g[0]!, g[1]!]))
    if (g.length >= 3) push(classifyTienLen([g[0]!, g[1]!, g[2]!]))
    if (g.length >= 4) push(classifyTienLen([g[0]!, g[1]!, g[2]!, g[3]!]))
  }
  // Find complete consecutive-pair runs without enumerating triples/quads as
  // ordinary pair responses. No run crosses the 2, which stays chop-only.
  const pairByLevel: (TienLenCard[] | undefined)[] = new Array(13).fill(undefined)
  for (const group of byRank.values()) {
    if (group.length < 2) continue
    const level = tienLenRankLevel(group[0]!.rank)
    if (level < 12) pairByLevel[level] = sortTienLen(group).slice(0, 2)
  }
  for (let start = 0; start < 12; start += 1) {
    if (!pairByLevel[start]) continue
    const run: TienLenCard[] = []
    for (let level = start; level <= 12; level += 1) {
      const pair = pairByLevel[level]
      if (!pair) break
      run.push(...pair)
      if (run.length === 6 || run.length === 8) push(classifyTienLen(run))
    }
  }
  // Sequences: one card per rank, consecutive ranks from 3 to A (levels 0..11).
  // For the bot's purposes the lowest card of each rank suffices: playing the
  // weakest card of a sequence is always at least as good as a higher suit.
  const lowestByLevel: (TienLenCard | undefined)[] = new Array(12).fill(undefined)
  for (const card of cards) {
    const level = tienLenRankLevel(card.rank)
    if (level >= 12) continue
    if (!lowestByLevel[level]) lowestByLevel[level] = card
  }
  for (let start = 0; start < 12; start += 1) {
    if (!lowestByLevel[start]) continue
    const run: TienLenCard[] = []
    for (let level = start; level < 12; level += 1) {
      const card = lowestByLevel[level]
      if (!card) break
      run.push(card)
      if (run.length >= TIEN_LEN_MIN_SEQUENCE) push(classifyTienLen(run))
    }
  }
  out.sort((a, b) => a.high - b.high || b.length - a.length || a.kind.localeCompare(b.kind))
  return out
}

// ── State, results, reducer ──────────────────────────────────────────────────

export type TienLenTrick = {
  cards: TienLenCard[]
  kind: TienLenKind
  length: number
  high: number
  by: TienLenRole
}

export type TienLenResult = {
  handNumber: number
  winner: TienLenRole
  /** Play chips the winner took from the loser. */
  stake: number
  /** Cards left in the loser's hand (the winner played out). */
  loserCards: number
  hands: { player: TienLenCard[]; dealer: TienLenCard[] }
}

export type TienLenState = {
  phase: TienLenPhase
  handNumber: number
  chips: { player: number; dealer: number }
  /** Sorted ascending by strength. Server-only: a seat's own hand goes in its view. */
  hands: { player: TienLenCard[]; dealer: TienLenCard[] }
  /** The combo currently on the table to beat, or null at the start of a trick. */
  trick: TienLenTrick | null
  /** Seat to act next. */
  turn: TienLenRole
  /** Seat that leads the current trick (the last seat to play, or the opener). */
  leader: TienLenRole
  /** True while the match's very first play (must include 3♠) is still owed. */
  opening: boolean
  result: TienLenResult | null
  winner: TienLenRole | null
  matchEndReason: TienLenMatchEndReason | null
}

export type TienLenCommand =
  | { type: 'play'; cards: TienLenCard[] }
  | { type: 'pass' }
  | { type: 'nextHand' }

export type TienLenAction =
  | TienLenCommand
  | { type: 'nextHand'; deck: TienLenCard[] }

export type TienLenErrorCode = 'wrong_phase' | 'wrong_turn' | 'illegal_action' | 'bad_deck'
export type TienLenApply = { ok: true; state: TienLenState } | { ok: false; code: TienLenErrorCode }

const holderOfOpeningCard = (hands: { player: TienLenCard[]; dealer: TienLenCard[] }): TienLenRole =>
  (tienLenHasOpeningCard(hands.player) ? 'player' : 'dealer')

/** Deal 13 cards each (player gets the top 13 of the deck, dealer the next 13) and start a hand. */
function dealHand(
  chips: { player: number; dealer: number },
  deck: readonly TienLenCard[],
  handNumber: number,
  opening: boolean,
  chipsUnchanged: boolean,
): TienLenState {
  const player = sortTienLen(deck.slice(0, TIEN_LEN_HAND_SIZE))
  const dealer = sortTienLen(deck.slice(TIEN_LEN_HAND_SIZE, TIEN_LEN_HAND_SIZE * 2))
  if (opening && !tienLenHasOpeningCard(player) && !tienLenHasOpeningCard(dealer)) {
    throw new Error('Opening deal must contain 3♠ in its dealt 26 cards')
  }
  const hands = { player, dealer }
  const first: TienLenRole = opening ? holderOfOpeningCard(hands) : 'player'
  return {
    phase: 'playing',
    handNumber,
    chips: chipsUnchanged ? chips : { ...chips },
    hands,
    trick: null,
    turn: first,
    leader: first,
    opening,
    result: null,
    winner: null,
    matchEndReason: null,
  }
}

/** Start a fresh match: 100 chips each, 13 cards each, the 3♠ holder opens. */
export function newTienLenMatch(deck: readonly TienLenCard[]): TienLenState {
  if (!isFullTienLenDeck(deck)) throw new Error('newTienLenMatch needs a full 52-card deck')
  const state = dealHand({ player: TIEN_LEN_START_CHIPS, dealer: TIEN_LEN_START_CHIPS }, deck, 1, true, true)
  // The first leader is the 3♠ holder; the rest of the match starts with the opening requirement.
  return state
}

/** The seat that must act (the player seat owns the between-hands timer). */
export function tienLenTurn(state: TienLenState): TienLenRole | null {
  if (state.phase === 'matchOver') return null
  if (state.phase === 'handOver') return 'player'
  return state.turn
}

/** Legal action kinds for a seat, from the public state (no hidden cards). */
export function tienLenLegal(state: TienLenState, role: TienLenRole): TienLenActionKind[] {
  if (state.phase === 'matchOver') return []
  if (state.phase === 'handOver') return ['nextHand']
  if (state.turn !== role) return []
  const actions: TienLenActionKind[] = ['play']
  if (state.trick) actions.push('pass')
  return actions
}

/** True when the seat holds cards and can play at least one legal combo. */
export function tienLenHasPlay(state: TienLenState, role: TienLenRole): boolean {
  if (state.phase !== 'playing' || state.turn !== role) return false
  return tienLenLegalPlays(state.hands[role], state.trick, state.opening && state.leader === role && !state.trick).length > 0
}

function settleHand(state: TienLenState, winner: TienLenRole): TienLenState {
  const loser = tienLenOther(winner)
  const stake = Math.min(TIEN_LEN_STAKE, state.chips[loser])
  const chips = { ...state.chips }
  chips[winner] += stake
  chips[loser] -= stake
  const result: TienLenResult = {
    handNumber: state.handNumber,
    winner,
    stake,
    loserCards: state.hands[loser].length,
    hands: { player: copyCards(state.hands.player), dealer: copyCards(state.hands.dealer) },
  }
  const broke = chips[loser] < TIEN_LEN_STAKE
  return {
    ...state,
    chips,
    trick: null,
    result,
    phase: broke ? 'matchOver' : 'handOver',
    winner: broke ? winner : null,
    matchEndReason: broke ? 'chips' : null,
  }
}

/**
 * Apply one command for `actor`. Pure and deterministic. `nextHand` carries
 * the next hand's full shuffled deck; the server injects it.
 */
export function applyTienLen(state: TienLenState, actor: TienLenRole, action: TienLenAction): TienLenApply {
  if (state.phase === 'matchOver') return { ok: false, code: 'wrong_phase' }
  if (action.type === 'nextHand') {
    if (state.phase !== 'handOver' || !state.result) return { ok: false, code: 'illegal_action' }
    const deck = (action as { deck?: TienLenCard[] }).deck
    if (!isFullTienLenDeck(deck)) return { ok: false, code: 'bad_deck' }
    const nextLeader = state.result.winner
    const next = dealHand(state.chips, deck, state.handNumber + 1, false, true)
    return { ok: true, state: { ...next, turn: nextLeader, leader: nextLeader } }
  }
  if (state.phase !== 'playing') return { ok: false, code: 'wrong_phase' }
  if (state.turn !== actor) return { ok: false, code: 'wrong_turn' }
  if (action.type === 'pass') {
    if (!state.trick) return { ok: false, code: 'illegal_action' }
    // Two-seat table: a pass ends the trick and the seat that played last leads again.
    return { ok: true, state: { ...state, trick: null, turn: state.leader } }
  }
  // play
  if (!Array.isArray(action.cards) || action.cards.length === 0) return { ok: false, code: 'illegal_action' }
  const combo = classifyTienLen(action.cards)
  if (!combo) return { ok: false, code: 'illegal_action' }
  const hand = state.hands[actor]
  const handKeys = new Set(hand.map(tienLenCardKey))
  for (const card of combo.cards) {
    if (!handKeys.has(tienLenCardKey(card))) return { ok: false, code: 'illegal_action' }
  }
  if (state.opening && !tienLenHasOpeningCard(combo.cards)) return { ok: false, code: 'illegal_action' }
  if (state.trick && !tienLenBeats(combo, state.trick)) return { ok: false, code: 'illegal_action' }
  const played = new Set(combo.cards.map(tienLenCardKey))
  const remaining = hand.filter((card) => !played.has(tienLenCardKey(card)))
  const hands = { ...state.hands, [actor]: remaining }
  const playedState: TienLenState = {
    ...state,
    hands,
    opening: false,
    trick: { cards: copyCards(combo.cards), kind: combo.kind, length: combo.length, high: combo.high, by: actor },
    leader: actor,
    turn: tienLenOther(actor),
  }
  if (remaining.length === 0) return { ok: true, state: settleHand(playedState, actor) }
  return { ok: true, state: playedState }
}

// ── Redacted per-seat view ───────────────────────────────────────────────────

export type TienLenView = {
  you: TienLenRole
  phase: TienLenPhase
  turn: TienLenRole
  handNumber: number
  chips: { player: number; dealer: number }
  stake: number
  yourHand: TienLenCard[]
  opponentCards: number
  trick: { cards: TienLenCard[]; kind: TienLenKind; length: number; high: number; by: TienLenRole } | null
  /** True when your next play must include 3♠ (the match's opening play). */
  opening: boolean
  openingCard: TienLenCard
  legal: TienLenActionKind[]
  result: { winner: TienLenRole; stake: number; loserCards: number } | null
  /** Both remaining hands, present only once the hand or match is settled. */
  reveal: { player: TienLenCard[]; dealer: TienLenCard[] } | null
  winner: TienLenRole | null
  matchEndReason: TienLenMatchEndReason | null
}

export function tienLenView(state: TienLenState, you: TienLenRole): TienLenView {
  const settled = state.phase === 'handOver' || state.phase === 'matchOver'
  const other = tienLenOther(you)
  return {
    you,
    phase: state.phase,
    turn: state.phase === 'playing' ? state.turn : you,
    handNumber: state.handNumber,
    chips: { ...state.chips },
    stake: TIEN_LEN_STAKE,
    yourHand: copyCards(state.hands[you]),
    opponentCards: state.hands[other].length,
    trick: state.trick
      ? {
        cards: copyCards(state.trick.cards), kind: state.trick.kind,
        length: state.trick.length, high: state.trick.high, by: state.trick.by,
      }
      : null,
    opening: state.phase === 'playing' && state.opening && state.turn === you && !state.trick && state.leader === you,
    openingCard: { ...TIEN_LEN_OPENING_CARD },
    legal: tienLenLegal(state, you),
    result: state.result
      ? { winner: state.result.winner, stake: state.result.stake, loserCards: state.result.loserCards }
      : null,
    reveal: settled ? { player: copyCards(state.hands.player), dealer: copyCards(state.hands.dealer) } : null,
    winner: state.winner,
    matchEndReason: state.matchEndReason,
  }
}

// ── Legal bot ────────────────────────────────────────────────────────────────

const isQuad = (combo: TienLenCombo): boolean => combo.kind === 'quad'

/**
 * Pick a legal command from a redacted view only (own hand + public trick).
 * Leads the weakest combo that sheds the most cards for that key; follows with
 * the weakest non-quad beating combo and keeps a four of a kind unless only it
 * can beat the trick. Passes when nothing beats the trick.
 */
export function tienLenBotChoice(view: TienLenView): TienLenCommand | null {
  if (view.phase === 'handOver') return view.legal.includes('nextHand') ? { type: 'nextHand' } : null
  if (view.phase !== 'playing') return null
  if (view.turn !== view.you) return null
  const plays = tienLenLegalPlays(view.yourHand, view.trick, view.opening)
  if (plays.length === 0) return view.legal.includes('pass') ? { type: 'pass' } : null
  if (!view.trick) {
    // Leading: keep it low, but shed more cards when a longer combo costs no more
    // than one rank above the weakest lead (so pairs and sequences leave the hand).
    const weakest = plays[0]!.high
    const ceiling = weakest + 4
    let best = plays[0]!
    for (const combo of plays) {
      if (combo.high > ceiling) break
      if (combo.cards.length > best.cards.length) best = combo
    }
    return { type: 'play', cards: copyCards(best.cards) }
  }
  const normal = plays.filter((combo) => !isQuad(combo))
  const chosen = (normal.length ? normal : plays)[0]!
  return { type: 'play', cards: copyCards(chosen.cards) }
}
