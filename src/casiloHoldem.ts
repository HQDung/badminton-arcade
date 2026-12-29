// Casilô — Heads-up No-Limit Texas Hold'em pure rules, redacted per-seat view
// and the legal bot. No DOM, no Babylon, no server: the offline table and the
// authoritative Casilô room engine both run this same reducer.
//
// Two seats play heads-up with 100 Xu each and blinds 2/4. The seats
// keep the Casilô role identifiers 'player' (seat 0) and 'dealer' (seat 1);
// the button, small blind and big blind rotate every hand inside the state.
// Table credits remain protocol state, separate from the shared Xu wallet.
//
// Betting: fold / check / call / bet / raise (to a total street commitment) /
// allIn, plus nextHand between hands. A raise must reach the previous full
// raise size; an all-in for less is allowed and never reopens betting (the
// opponent has no chips behind, so any excess is returned as uncalled).
// Heads-up: the button posts the small blind and acts first preflop, the
// big blind acts first after the flop.

export type HoldemCard = { readonly rank: number; readonly suit: number }
export type HoldemRole = 'player' | 'dealer'
export type HoldemPhase = 'preflop' | 'flop' | 'turn' | 'river' | 'handOver' | 'matchOver'
export type HoldemActionKind = 'fold' | 'check' | 'call' | 'bet' | 'raise' | 'allIn' | 'nextHand'
export type HoldemHandCategory =
  | 'highCard' | 'pair' | 'twoPair' | 'trips' | 'straight' | 'flush' | 'fullHouse' | 'quads' | 'straightFlush'
export type HoldemOutcome = 'player' | 'dealer' | 'split'
export type HoldemEndReason = 'fold' | 'showdown'
export type HoldemMatchEndReason = 'chips' | 'forfeit'

export const HOLDEM_START_CHIPS = 100
export const HOLDEM_SMALL_BLIND = 2
export const HOLDEM_BIG_BLIND = 4
export const HOLDEM_HOLE_CARDS = 2
export const HOLDEM_BOARD_CARDS = 5
export const HOLDEM_RANKS = 13
export const HOLDEM_SUITS = 4
export const HOLDEM_DECK_SIZE = HOLDEM_RANKS * HOLDEM_SUITS

export const holdemOther = (role: HoldemRole): HoldemRole => (role === 'player' ? 'dealer' : 'player')

// ── Cards and deck ───────────────────────────────────────────────────────────

export function freshHoldemDeck(): HoldemCard[] {
  const deck: HoldemCard[] = []
  for (let suit = 0; suit < HOLDEM_SUITS; suit += 1) {
    for (let rank = 1; rank <= HOLDEM_RANKS; rank += 1) deck.push({ rank, suit })
  }
  return deck
}

export const holdemCardKey = (card: HoldemCard): number => card.suit * HOLDEM_RANKS + (card.rank - 1)

export function isHoldemCard(value: unknown): value is HoldemCard {
  if (!value || typeof value !== 'object') return false
  const card = value as Record<string, unknown>
  return Number.isInteger(card.rank) && (card.rank as number) >= 1 && (card.rank as number) <= HOLDEM_RANKS
    && Number.isInteger(card.suit) && (card.suit as number) >= 0 && (card.suit as number) < HOLDEM_SUITS
}

/** True only for a complete 52-card deck with no duplicate or missing card. */
export function isFullHoldemDeck(value: unknown): value is HoldemCard[] {
  if (!Array.isArray(value) || value.length !== HOLDEM_DECK_SIZE) return false
  const seen = new Set<number>()
  for (const card of value) {
    if (!isHoldemCard(card)) return false
    const key = holdemCardKey(card)
    if (seen.has(key)) return false
    seen.add(key)
  }
  return seen.size === HOLDEM_DECK_SIZE
}

/** Deterministic Fisher–Yates shuffle (mulberry32), independent of the Xì dách stream. */
export function holdemShuffle(deck: readonly HoldemCard[], seed: number): HoldemCard[] {
  const out = deck.map((card) => ({ rank: card.rank, suit: card.suit }))
  let state = ((seed >>> 0) ^ 0x5bd1e995) >>> 0 || 0x9e3779b9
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

export const shuffledHoldemDeck = (seed: number): HoldemCard[] => holdemShuffle(freshHoldemDeck(), seed)

export function randomHoldemSeed(): number {
  const range = new Uint32Array(1)
  globalThis.crypto.getRandomValues(range)
  return range[0]!
}

/** Display label of a rank: A, 2..10, J, Q, K. */
export function holdemRankLabel(rank: number): string {
  return rank === 1 ? 'A' : rank === 11 ? 'J' : rank === 12 ? 'Q' : rank === 13 ? 'K' : String(rank)
}

/** Display symbol of a suit: spades, hearts, diamonds, clubs. */
export function holdemSuitSymbol(suit: number): string {
  return suit === 0 ? '\u2660' : suit === 1 ? '\u2665' : suit === 2 ? '\u2666' : '\u2663'
}

export const holdemSuitRed = (suit: number): boolean => suit === 1 || suit === 2

// ── Hand evaluation ──────────────────────────────────────────────────────────

export type HoldemHandValue = {
  category: HoldemHandCategory
  /** Ranks compared after the category, strongest first (aces high; wheel low). */
  tiebreak: number[]
}

export const holdemCategoryOrder: readonly HoldemHandCategory[] = [
  'highCard', 'pair', 'twoPair', 'trips', 'straight', 'flush', 'fullHouse', 'quads', 'straightFlush',
]

export const holdemCategoryRank = (category: HoldemHandCategory): number => holdemCategoryOrder.indexOf(category)

const aceHigh = (rank: number): number => (rank === 1 ? 14 : rank)

const desc = (a: number, b: number): number => b - a

/** Compare two evaluated hands: negative when a is weaker, 0 equal, positive stronger. */
export function compareHoldemValues(a: HoldemHandValue, b: HoldemHandValue): number {
  const byCategory = holdemCategoryRank(a.category) - holdemCategoryRank(b.category)
  if (byCategory !== 0) return byCategory
  const length = Math.max(a.tiebreak.length, b.tiebreak.length)
  for (let i = 0; i < length; i += 1) {
    const diff = (a.tiebreak[i] ?? 0) - (b.tiebreak[i] ?? 0)
    if (diff !== 0) return diff
  }
  return 0
}

/** Evaluate exactly five cards. */
export function evaluateFiveHoldem(cards: readonly HoldemCard[]): HoldemHandValue {
  if (cards.length !== 5) throw new Error('evaluateFiveHoldem needs five cards')
  const ranks = cards.map((card) => aceHigh(card.rank)).sort(desc)
  const flush = cards.every((card) => card.suit === cards[0]!.suit)

  const counts = new Map<number, number>()
  for (const rank of ranks) counts.set(rank, (counts.get(rank) ?? 0) + 1)
  // Groups by count desc, then rank desc: [quad/trips/pair first, kickers after].
  const groups = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0])
  const unique = groups.map(([rank]) => rank).sort(desc)

  let straightHigh = 0
  if (unique.length === 5) {
    if (unique[0]! - unique[4]! === 4) straightHigh = unique[0]!
    else if (unique.join(',') === '14,5,4,3,2') straightHigh = 5 // wheel: ace plays low
  }

  if (flush && straightHigh) return { category: 'straightFlush', tiebreak: [straightHigh] }
  if (groups[0]![1] === 4) return { category: 'quads', tiebreak: [groups[0]![0], groups[1]![0]] }
  if (groups[0]![1] === 3 && groups[1]![1] === 2) return { category: 'fullHouse', tiebreak: [groups[0]![0], groups[1]![0]] }
  if (flush) return { category: 'flush', tiebreak: ranks }
  if (straightHigh) return { category: 'straight', tiebreak: [straightHigh] }
  if (groups[0]![1] === 3) return { category: 'trips', tiebreak: [groups[0]![0], ...groups.slice(1).map(([rank]) => rank).sort(desc)] }
  if (groups[0]![1] === 2 && groups[1]![1] === 2) {
    return { category: 'twoPair', tiebreak: [groups[0]![0], groups[1]![0], groups[2]![0]] }
  }
  if (groups[0]![1] === 2) return { category: 'pair', tiebreak: [groups[0]![0], ...groups.slice(1).map(([rank]) => rank).sort(desc)] }
  return { category: 'highCard', tiebreak: ranks }
}

/** Best five-card hand from five to seven cards, or null when fewer than five are known. */
export function bestHoldemHand(cards: readonly HoldemCard[]): HoldemHandValue | null {
  const n = cards.length
  if (n < 5) return null
  let best: HoldemHandValue | null = null
  for (let a = 0; a < n - 4; a += 1) {
    for (let b = a + 1; b < n - 3; b += 1) {
      for (let c = b + 1; c < n - 2; c += 1) {
        for (let d = c + 1; d < n - 1; d += 1) {
          for (let e = d + 1; e < n; e += 1) {
            const value = evaluateFiveHoldem([cards[a]!, cards[b]!, cards[c]!, cards[d]!, cards[e]!])
            if (best === null || compareHoldemValues(value, best) > 0) best = value
          }
        }
      }
    }
  }
  return best
}

// ── State, results and views ─────────────────────────────────────────────────

export type HoldemResult = {
  handNumber: number
  outcome: HoldemOutcome
  reason: HoldemEndReason
  potTotal: number
  awarded: { player: number; dealer: number }
  board: HoldemCard[]
  /** Present only at a showdown; a fold ends the hand without revealing cards. */
  hands: {
    player: { hole: HoldemCard[]; value: HoldemHandValue }
    dealer: { hole: HoldemCard[]; value: HoldemHandValue }
  } | null
  foldedBy: HoldemRole | null
}

export type HoldemState = {
  phase: HoldemPhase
  handNumber: number
  /** Chips still behind each seat. */
  chips: { player: number; dealer: number }
  button: HoldemRole
  /** Chips committed on the current street. */
  committed: { player: number; dealer: number }
  /** Chips collected from closed streets. */
  pot: number
  toAct: HoldemRole | null
  /** Whether each seat has acted since the last bet or raise on this street. */
  acted: { player: boolean; dealer: boolean }
  lastRaiseSize: number
  hole: { player: HoldemCard[]; dealer: HoldemCard[] }
  board: HoldemCard[]
  /** Cards left in this hand's shoe. Server-only: never sent to a client. */
  deck: HoldemCard[]
  result: HoldemResult | null
  winner: HoldemRole | null
  matchEndReason: HoldemMatchEndReason | null
}

export type HoldemCommand =
  | { type: 'fold' }
  | { type: 'check' }
  | { type: 'call' }
  | { type: 'bet'; to: number }
  | { type: 'raise'; to: number }
  | { type: 'allIn' }
  | { type: 'nextHand' }

export type HoldemAction =
  | HoldemCommand
  | { type: 'nextHand'; deck: HoldemCard[] }

export type HoldemErrorCode = 'wrong_phase' | 'wrong_turn' | 'illegal_action' | 'bad_amount' | 'bad_deck'
export type HoldemApply = { ok: true; state: HoldemState } | { ok: false; code: HoldemErrorCode }

export type HoldemLegal = {
  canFold: boolean
  canCheck: boolean
  canCall: boolean
  /** Chips a call would pay now (may be an all-in for less). */
  callAmount: number
  canBet: boolean
  canRaise: boolean
  canAllIn: boolean
  /** Smallest legal total street commitment for a bet or raise. */
  minRaiseTo: number
  /** Largest total street commitment the acting seat can reach (all-in). */
  maxRaiseTo: number
  actions: HoldemActionKind[]
}

const NO_LEGAL: HoldemLegal = {
  canFold: false, canCheck: false, canCall: false, callAmount: 0,
  canBet: false, canRaise: false, canAllIn: false,
  minRaiseTo: 0, maxRaiseTo: 0, actions: [],
}

const isBettingStreet = (phase: HoldemPhase): boolean =>
  phase === 'preflop' || phase === 'flop' || phase === 'turn' || phase === 'river'

/** The seat that must act, or 'player' while a finished hand waits for nextHand (timer owner). */
export function holdemTurn(state: HoldemState): HoldemRole | null {
  if (state.phase === 'matchOver') return null
  if (state.phase === 'handOver') return 'player'
  return state.toAct
}

/** The seat that acts next on the current street, or null between hands. */
export function holdemToAct(state: HoldemState): HoldemRole | null {
  return isBettingStreet(state.phase) ? state.toAct : null
}

/** Total chips in the middle right now, including this street's commitments. */
export const holdemPotNow = (state: HoldemState): number =>
  state.pot + state.committed.player + state.committed.dealer

export function holdemLegalInfo(state: HoldemState): HoldemLegal {
  if (state.phase === 'handOver') return { ...NO_LEGAL, actions: ['nextHand'] }
  if (!isBettingStreet(state.phase) || state.toAct === null) return NO_LEGAL
  const me = state.toAct
  const opp = holdemOther(me)
  const toCall = state.committed[opp] - state.committed[me]
  const stack = state.chips[me]
  const maxRaiseTo = state.committed[me] + stack
  const oppHasChips = state.chips[opp] > 0
  const callAmount = toCall > 0 ? Math.min(toCall, stack) : 0
  const canCheck = toCall <= 0
  const canCall = toCall > 0 && stack > 0
  const canFold = true
  // A bet opens when nothing is owed; a raise answers a bet or raises over the
  // big blind's option. Neither exists when the opponent has no chips behind
  // (anything extra would be uncalled and returned).
  const canAggress = toCall === 0 && stack > 0 && oppHasChips && maxRaiseTo > state.committed[opp]
  const canBet = canAggress && state.committed[opp] === 0
  const canRaise = stack > 0 && oppHasChips && maxRaiseTo > state.committed[opp] && (toCall > 0 || (canAggress && state.committed[opp] > 0))
  const minRaiseTo = state.committed[opp] + Math.max(state.lastRaiseSize, HOLDEM_BIG_BLIND)
  const canAllIn = stack > 0 && oppHasChips && (
    maxRaiseTo > state.committed[opp] ? (canBet || canRaise) : (canCall && stack <= toCall)
  )
  const actions: HoldemActionKind[] = []
  if (canFold) actions.push('fold')
  if (canCheck) actions.push('check')
  if (canCall) actions.push('call')
  if (canBet) actions.push('bet')
  if (canRaise) actions.push('raise')
  if (canAllIn) actions.push('allIn')
  return {
    canFold, canCheck, canCall, callAmount, canBet, canRaise, canAllIn,
    minRaiseTo, maxRaiseTo, actions,
  }
}

/** Role allowed to request the next hand from handOver: either seat. */
const canRequestNextHand = (state: HoldemState): boolean => state.phase === 'handOver'

function normalizeAllIn(state: HoldemState): HoldemState {
  // When the smaller contributor is all-in, the larger commitment's excess
  // beyond the match is uncalled and comes straight back.
  const allIn: { player: boolean; dealer: boolean } = {
    player: state.chips.player === 0,
    dealer: state.chips.dealer === 0,
  }
  const chips = { ...state.chips }
  const committed = { ...state.committed }
  for (const side of ['player', 'dealer'] as const) {
    const other = holdemOther(side)
    if (allIn[side] && allIn[other]) {
      // Both all-in: match the smaller commitment and refund both excesses.
      const matched = Math.min(committed.player, committed.dealer)
      chips.player += committed.player - matched
      chips.dealer += committed.dealer - matched
      committed.player = matched
      committed.dealer = matched
      break
    }
  }
  for (const side of ['player', 'dealer'] as const) {
    const other = holdemOther(side)
    if (allIn[other] && committed[side] > committed[other]) {
      const refund = committed[side] - committed[other]
      chips[side] += refund
      committed[side] -= refund
    }
  }
  if (chips.player === state.chips.player && chips.dealer === state.chips.dealer
    && committed.player === state.committed.player && committed.dealer === state.committed.dealer) return state
  return { ...state, chips, committed }
}

function showdownValue(cards: readonly HoldemCard[]): HoldemHandValue {
  const value = bestHoldemHand(cards)
  if (!value) throw new Error('showdown needs seven cards')
  return value
}

function settleShowdown(state: HoldemState): HoldemState {
  const potTotal = state.pot
  const playerValue = showdownValue([...state.hole.player, ...state.board])
  const dealerValue = showdownValue([...state.hole.dealer, ...state.board])
  const diff = compareHoldemValues(playerValue, dealerValue)
  const chips = { ...state.chips }
  let outcome: HoldemOutcome
  let awarded: { player: number; dealer: number }
  if (diff === 0) {
    outcome = 'split'
    // Odd chip goes to the big blind (first seat left of the button; heads-up
    // the big blind is not the button).
    const bigBlind = holdemOther(state.button)
    const half = Math.floor(potTotal / 2)
    awarded = bigBlind === 'player'
      ? { player: potTotal - half, dealer: half }
      : { player: half, dealer: potTotal - half }
  } else {
    outcome = diff > 0 ? 'player' : 'dealer'
    awarded = outcome === 'player' ? { player: potTotal, dealer: 0 } : { player: 0, dealer: potTotal }
  }
  chips.player += awarded.player
  chips.dealer += awarded.dealer
  const result: HoldemResult = {
    handNumber: state.handNumber,
    outcome,
    reason: 'showdown',
    potTotal,
    awarded,
    board: state.board.map((card) => ({ rank: card.rank, suit: card.suit })),
    hands: {
      player: { hole: state.hole.player.map((card) => ({ rank: card.rank, suit: card.suit })), value: playerValue },
      dealer: { hole: state.hole.dealer.map((card) => ({ rank: card.rank, suit: card.suit })), value: dealerValue },
    },
    foldedBy: null,
  }
  const broke = chips.player === 0 || chips.dealer === 0
  return {
    ...state,
    chips,
    pot: 0,
    committed: { player: 0, dealer: 0 },
    acted: { player: false, dealer: false },
    toAct: null,
    result,
    phase: broke ? 'matchOver' : 'handOver',
    winner: broke ? (chips.player > chips.dealer ? 'player' : 'dealer') : null,
    matchEndReason: broke ? 'chips' : null,
  }
}

function settleFold(state: HoldemState, folder: HoldemRole): HoldemState {
  const winner = holdemOther(folder)
  const potTotal = state.pot + state.committed.player + state.committed.dealer
  const chips = { ...state.chips }
  chips[winner] += potTotal
  const awarded = winner === 'player' ? { player: potTotal, dealer: 0 } : { player: 0, dealer: potTotal }
  const result: HoldemResult = {
    handNumber: state.handNumber,
    outcome: winner,
    reason: 'fold',
    potTotal,
    awarded,
    board: state.board.map((card) => ({ rank: card.rank, suit: card.suit })),
    hands: null,
    foldedBy: folder,
  }
  const broke = chips.player === 0 || chips.dealer === 0
  return {
    ...state,
    chips,
    pot: 0,
    committed: { player: 0, dealer: 0 },
    acted: { player: false, dealer: false },
    toAct: null,
    result,
    phase: broke ? 'matchOver' : 'handOver',
    winner: broke ? (chips.player > chips.dealer ? 'player' : 'dealer') : null,
    matchEndReason: broke ? 'chips' : null,
  }
}

/** Deal the next street's board cards; true when the river is already out. */
function dealStreet(state: HoldemState, street: 'flop' | 'turn' | 'river'): HoldemState {
  const count = street === 'flop' ? 3 : 1
  return {
    ...state,
    board: [...state.board, ...state.deck.slice(0, count)],
    deck: state.deck.slice(count),
    phase: street,
    committed: { player: 0, dealer: 0 },
    acted: { player: false, dealer: false },
    lastRaiseSize: HOLDEM_BIG_BLIND,
    toAct: holdemOther(state.button),
  }
}

/** Run out the rest of the board with no more betting, then show down. */
function runout(state: HoldemState): HoldemState {
  // Collect whatever is committed now before the board runs out.
  let next: HoldemState = {
    ...state, pot: state.pot + state.committed.player + state.committed.dealer,
    committed: { player: 0, dealer: 0 }, acted: { player: false, dealer: false }, toAct: null,
  }
  if (next.board.length === 0) next = dealStreet(next, 'flop')
  if (next.board.length === 3) next = dealStreet(next, 'turn')
  if (next.board.length === 4) next = dealStreet(next, 'river')
  next = { ...next, toAct: null }
  return settleShowdown(next)
}

function closeStreetIfDone(state: HoldemState): HoldemState {
  if (!isBettingStreet(state.phase) || state.toAct === null) return state
  const matched = state.committed.player === state.committed.dealer
  const allIn = state.chips.player === 0 || state.chips.dealer === 0
  const bothActed = state.acted.player && state.acted.dealer
  if (matched && (bothActed || allIn)) return finishStreet(state)
  return { ...state, toAct: holdemOther(state.toAct) }
}

/** Called only when the current street's betting is complete. */
function finishStreet(state: HoldemState): HoldemState {
  const collected = state.pot + state.committed.player + state.committed.dealer
  const closed: HoldemState = {
    ...state, pot: collected, committed: { player: 0, dealer: 0 },
    acted: { player: false, dealer: false }, toAct: null,
  }
  if (closed.phase === 'river') return settleShowdown(closed)
  const nextStreet = closed.phase === 'preflop' ? 'flop' : closed.phase === 'flop' ? 'turn' : 'river'
  const dealt = dealStreet(closed, nextStreet)
  if (dealt.chips.player === 0 || dealt.chips.dealer === 0) return runout(dealt)
  return dealt
}

/** Post blinds, deal hole cards and begin the preflop street. */
function startHand(state: HoldemState, deck: HoldemCard[], button: HoldemRole, handNumber: number): HoldemState {
  const smallBlind = button
  const bigBlind = holdemOther(button)
  const chips = { ...state.chips }
  const committed = { player: 0, dealer: 0 }
  const sbPaid = Math.min(chips[smallBlind], HOLDEM_SMALL_BLIND)
  const bbPaid = Math.min(chips[bigBlind], HOLDEM_BIG_BLIND)
  chips[smallBlind] -= sbPaid
  chips[bigBlind] -= bbPaid
  committed[smallBlind] += sbPaid
  committed[bigBlind] += bbPaid
  // Heads-up deal order: button (small blind) first, big blind second, then again.
  const remaining = deck.slice()
  const next = (): HoldemCard => remaining.shift()!
  const hole = { player: [] as HoldemCard[], dealer: [] as HoldemCard[] }
  hole[smallBlind].push(next())
  hole[bigBlind].push(next())
  hole[smallBlind].push(next())
  hole[bigBlind].push(next())
  let started: HoldemState = {
    phase: 'preflop',
    handNumber,
    chips,
    button,
    committed,
    pot: 0,
    toAct: smallBlind,
    acted: { player: false, dealer: false },
    lastRaiseSize: HOLDEM_BIG_BLIND,
    hole,
    board: [],
    deck: remaining,
    result: null,
    winner: null,
    matchEndReason: null,
  }
  started = normalizeAllIn(started)
  // A blind all-in that is already matched closes preflop before anyone acts.
  const allIn = started.chips.player === 0 || started.chips.dealer === 0
  if (allIn) return runout({ ...started, toAct: null })
  return started
}

/** Start a fresh heads-up match: 100 chips each, blinds posted, hand 1 dealt. */
export function newHoldemMatch(deck: HoldemCard[], button: HoldemRole = 'player'): HoldemState {
  if (!isFullHoldemDeck(deck)) throw new Error('newHoldemMatch needs a full 52-card deck')
  const base: HoldemState = {
    phase: 'preflop',
    handNumber: 0,
    chips: { player: HOLDEM_START_CHIPS, dealer: HOLDEM_START_CHIPS },
    button,
    committed: { player: 0, dealer: 0 },
    pot: 0,
    toAct: null,
    acted: { player: false, dealer: false },
    lastRaiseSize: HOLDEM_BIG_BLIND,
    hole: { player: [], dealer: [] },
    board: [],
    deck: [],
    result: null,
    winner: null,
    matchEndReason: null,
  }
  return startHand(base, deck, button, 1)
}

/**
 * Apply one legal command for `actor`. Pure and deterministic. `nextHand`
 * carries the next hand's full shuffled deck; the server injects it.
 */
export function applyHoldem(state: HoldemState, actor: HoldemRole, action: HoldemAction): HoldemApply {
  if (state.phase === 'matchOver') return { ok: false, code: 'wrong_phase' }
  if (action.type === 'nextHand') {
    if (!canRequestNextHand(state)) return { ok: false, code: 'illegal_action' }
    const deck = (action as { deck?: HoldemCard[] }).deck
    if (!isFullHoldemDeck(deck)) return { ok: false, code: 'bad_deck' }
    const nextButton = holdemOther(state.button)
    const next = startHand(state, deck, nextButton, state.handNumber + 1)
    return { ok: true, state: next }
  }
  if (!isBettingStreet(state.phase) || state.toAct === null) return { ok: false, code: 'wrong_phase' }
  if (state.toAct !== actor) return { ok: false, code: 'wrong_turn' }
  const me = actor
  const opp = holdemOther(me)
  const legal = holdemLegalInfo(state)
  const toCall = state.committed[opp] - state.committed[me]
  const stack = state.chips[me]

  if (action.type === 'fold') {
    return { ok: true, state: settleFold(state, me) }
  }

  if (action.type === 'check') {
    if (!legal.canCheck) return { ok: false, code: 'illegal_action' }
    const acted = { ...state.acted, [me]: true }
    const checked: HoldemState = { ...state, acted }
    return { ok: true, state: closeStreetIfDone(checked) }
  }

  if (action.type === 'call') {
    if (!legal.canCall) return { ok: false, code: 'illegal_action' }
    // Calling an all-in for less or with the whole stack is legal.
    const pay = Math.min(toCall, stack)
    const chips = { ...state.chips, [me]: stack - pay }
    const committed = { ...state.committed, [me]: state.committed[me] + pay }
    const acted = { ...state.acted, [me]: true }
    const called = normalizeAllIn({ ...state, chips, committed, acted })
    return { ok: true, state: closeStreetIfDone(called) }
  }

  if (action.type === 'allIn') {
    if (!legal.canAllIn) return { ok: false, code: 'illegal_action' }
    const maxTo = state.committed[me] + stack
    if (maxTo <= state.committed[opp]) {
      // All-in is a call for less than the current bet.
      const pay = Math.min(toCall, stack)
      const chips = { ...state.chips, [me]: stack - pay }
      const committed = { ...state.committed, [me]: state.committed[me] + pay }
      const acted = { ...state.acted, [me]: true }
      const called = normalizeAllIn({ ...state, chips, committed, acted })
      return { ok: true, state: closeStreetIfDone(called) }
    }
    return applyRaise(state, me, maxTo)
  }

  // bet / raise to a total street commitment
  const to = (action as { to: number }).to
  if (!Number.isInteger(to) || to <= 0) return { ok: false, code: 'bad_amount' }
  const opening = toCall === 0
  const bbOption = opening && state.committed[opp] > 0
  if (action.type === 'bet' && (bbOption || !opening || !legal.canBet)) return { ok: false, code: 'illegal_action' }
  if (action.type === 'raise' && (!opening || bbOption) && !legal.canRaise) return { ok: false, code: 'illegal_action' }
  if (action.type === 'raise' && opening && !bbOption) return { ok: false, code: 'illegal_action' }
  const maxTo = state.committed[me] + stack
  if (to > maxTo) return { ok: false, code: 'bad_amount' }
  if (to <= state.committed[opp]) return { ok: false, code: 'bad_amount' }
  // A short all-in below the minimum raise is allowed; any other short raise is not.
  if (to < legal.minRaiseTo && to !== maxTo) return { ok: false, code: 'bad_amount' }
  return applyRaise(state, me, to)
}

function applyRaise(state: HoldemState, me: HoldemRole, to: number): HoldemApply {
  const opp = holdemOther(me)
  const extra = to - state.committed[me]
  if (extra > state.chips[me]) return { ok: false, code: 'bad_amount' }
  const chips = { ...state.chips, [me]: state.chips[me] - extra }
  const committed = { ...state.committed, [me]: to }
  const raiseSize = Math.max(HOLDEM_BIG_BLIND, to - state.committed[opp])
  const acted = { ...state.acted, [me]: true, [opp]: false }
  const raised: HoldemState = {
    ...state, chips, committed, acted, lastRaiseSize: raiseSize,
  }
  const normalized = normalizeAllIn(raised)
  return { ok: true, state: closeStreetIfDone(normalized) }
}

// ── Redacted per-seat view ───────────────────────────────────────────────────

export type HoldemRevealedHand = { hole: HoldemCard[]; value: HoldemHandValue }

export type HoldemOpeningView = {
  /** Server-authoritative stacks before this hand's blinds, for reconnecting seats. */
  startingChips?: number
  opponentStartingChips?: number
}

export type HoldemView = HoldemOpeningView & {
  you: HoldemRole
  phase: HoldemPhase
  turn: HoldemRole | null
  handNumber: number
  chips: { player: number; dealer: number }
  /** Total chips in the middle including this street's commitments. */
  pot: number
  committed: { player: number; dealer: number }
  button: HoldemRole
  blinds: { small: number; big: number }
  board: HoldemCard[]
  yourHole: HoldemCard[]
  /** Best five-card hand from your hole cards and the board so far (null before the flop). */
  yourValue: HoldemHandValue | null
  /** Hole cards the opponent holds (always two; their faces stay hidden until a showdown). */
  opponentHoleCards: number
  legal: HoldemLegal
  /** Both hands and the board, present only after a showdown. */
  reveal: { player: HoldemRevealedHand; dealer: HoldemRevealedHand; board: HoldemCard[] } | null
  result: {
    outcome: HoldemOutcome
    reason: HoldemEndReason
    potTotal: number
    awarded: { player: number; dealer: number }
    foldedBy: HoldemRole | null
  } | null
  winner: HoldemRole | null
  matchEndReason: HoldemMatchEndReason | null
}

const copyCards = (cards: readonly HoldemCard[]): HoldemCard[] =>
  cards.map((card) => ({ rank: card.rank, suit: card.suit }))

export function holdemView(state: HoldemState, you: HoldemRole): HoldemView {
  const showdown = state.result?.reason === 'showdown' && state.result.hands !== null
  const hasBoard = state.board.length >= 3
  return {
    you,
    phase: state.phase,
    turn: holdemToAct(state),
    handNumber: state.handNumber,
    chips: { ...state.chips },
    pot: holdemPotNow(state),
    committed: { ...state.committed },
    button: state.button,
    blinds: { small: HOLDEM_SMALL_BLIND, big: HOLDEM_BIG_BLIND },
    board: copyCards(state.board),
    yourHole: copyCards(state.hole[you]),
    yourValue: hasBoard ? bestHoldemHand([...state.hole[you], ...state.board]) : null,
    opponentHoleCards: state.hole[holdemOther(you)].length,
    legal: holdemLegalInfo(state),
    reveal: showdown
      ? {
        player: { hole: copyCards(state.hole.player), value: state.result!.hands!.player.value },
        dealer: { hole: copyCards(state.hole.dealer), value: state.result!.hands!.dealer.value },
        board: copyCards(state.board),
      }
      : null,
    result: state.result
      ? {
        outcome: state.result.outcome,
        reason: state.result.reason,
        potTotal: state.result.potTotal,
        awarded: { ...state.result.awarded },
        foldedBy: state.result.foldedBy,
      }
      : null,
    winner: state.winner,
    matchEndReason: state.matchEndReason,
  }
}

// ── Legal bot ────────────────────────────────────────────────────────────────

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value))

/** A legal bet or raise to around `wanted` chips, or all-in / check / call. */
function botWager(view: HoldemView, wanted: number): HoldemCommand {
  const legal = view.legal
  const canAggress = (legal.canBet || legal.canRaise) && legal.maxRaiseTo > view.committed[view.you]
  if (!canAggress || legal.maxRaiseTo < legal.minRaiseTo) {
    if (legal.canAllIn && legal.maxRaiseTo > view.committed[holdemOther(view.you)]) return { type: 'allIn' }
    if (legal.canCall) return { type: 'call' }
    if (legal.canCheck) return { type: 'check' }
    return { type: 'fold' }
  }
  if (wanted >= legal.maxRaiseTo) return { type: 'allIn' }
  const to = clamp(Math.round(wanted), legal.minRaiseTo, legal.maxRaiseTo)
  if (to >= legal.maxRaiseTo) return { type: 'allIn' }
  const opening = view.committed[holdemOther(view.you)] === 0
  return { type: opening ? 'bet' : 'raise', to }
}

/**
 * Pick a legal command from a redacted view only. The bot never receives the
 * shoe or the opponent's hole cards; preflop it reads its own two cards,
 * postflop its own best hand value, the board, pot and price.
 */
export function holdemBotChoice(view: HoldemView): HoldemCommand | null {
  const legal = view.legal
  if (legal.actions.includes('nextHand')) return { type: 'nextHand' }
  if (view.turn !== view.you || !isBettingStreet(view.phase)) return null
  if (!legal.actions.length) return null
  // Deterministic variety keyed by the hand and the bot's visible cards only.
  const own = view.yourHole
  const salt = (own.reduce((sum, card) => sum + holdemCardKey(card) + 1, 0) + view.handNumber * 17 + view.button.length) % 10
  const toCall = legal.callAmount
  const potNow = view.pot

  if (view.phase === 'preflop') {
    const ranks = own.map((card) => aceHigh(card.rank)).sort(desc)
    const high = ranks[0] ?? 2
    const low = ranks[1] ?? 2
    const pair = high === low
    const suited = own.length === 2 && own[0]!.suit === own[1]!.suit
    const strength = pair
      ? 0.55 + ((high - 2) / 12) * 0.4
      : (high + low) / 28 * 0.5 + (suited ? 0.07 : 0) + (high >= 11 && low >= 10 ? 0.12 : 0)
    if (toCall === 0) {
      if (strength >= 0.62 + (salt % 3) * 0.03 && (legal.canBet || legal.canRaise)) {
        return botWager(view, view.committed[view.you] + Math.max(view.blinds.big, Math.round(potNow * 0.66)))
      }
      return { type: 'check' }
    }
    if (strength >= 0.78 && legal.canRaise && salt % 3 !== 0) {
      return botWager(view, view.committed[holdemOther(view.you)] + Math.max(view.blinds.big * 2, Math.round(potNow * 0.75)))
    }
    const priceOk = toCall <= Math.max(view.blinds.big * 2, view.chips[view.you] * 0.25)
    if (strength >= (pair ? 0.5 : 0.4) && priceOk && legal.canCall) return { type: 'call' }
    return legal.canFold ? { type: 'fold' } : { type: 'check' }
  }

  const category = view.yourValue ? holdemCategoryRank(view.yourValue.category) : 0
  const strong = category >= 4 || (category === 3 && (view.yourValue?.tiebreak[0] ?? 0) >= 11)
  const good = category >= 2
  if (toCall === 0) {
    if (strong || (good && salt % 3 !== 2)) {
      if (legal.canBet || legal.canRaise) {
        const wanted = view.committed[view.you] > 0
          ? view.committed[holdemOther(view.you)] + Math.max(view.blinds.big, Math.round(potNow * 0.7))
          : Math.max(view.blinds.big, Math.round(potNow * 0.66))
        return botWager(view, wanted)
      }
    }
    return { type: 'check' }
  }
  if (strong && legal.canRaise && salt % 2 === 0) {
    return botWager(view, view.committed[holdemOther(view.you)] + Math.max(view.blinds.big * 2, Math.round(potNow * 0.8)))
  }
  const fair = toCall <= Math.max(view.blinds.big, Math.round(potNow * 0.35))
  if (legal.canCall && ((good && fair) || (strong && toCall <= view.chips[view.you]))) return { type: 'call' }
  return legal.canFold ? { type: 'fold' } : { type: 'check' }
}
