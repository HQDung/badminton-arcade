// Casilô session protocol — versioned, per-seat redacted card tables.
// One socket carries one seat of one room. Commands name the game and the
// match, carry a per-seat sequence number against replay, and never carry a
// deck or a card. The server answers with the seat's own redacted view.
import { ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH } from './protocol.ts'
import type { XiDachActionKind, XiDachCard, XiDachCommand, XiDachHandKind, XiDachOutcome, XiDachPhase, XiDachRole, XiDachScore, XiDachView } from '../casiloXiDach.ts'
import {
  holdemCategoryOrder, type HoldemActionKind, type HoldemCommand, type HoldemEndReason, type HoldemHandCategory,
  type HoldemHandValue, type HoldemLegal, type HoldemMatchEndReason, type HoldemOutcome, type HoldemPhase,
  type HoldemRole, type HoldemView,
} from '../casiloHoldem.ts'
import {
  TIEN_LEN_OPENING_CARD,
  type TienLenActionKind, type TienLenCard, type TienLenCommand, type TienLenKind, type TienLenMatchEndReason,
  type TienLenPhase, type TienLenRole, type TienLenView,
} from '../casiloTienLen.ts'
import {
  BOWLING_FRAMES, isBowlingDelivery,
  type BowlingActionKind, type BowlingCommand, type BowlingDelivery, type BowlingFrameCard, type BowlingLastRoll,
  type BowlingPhase, type BowlingSeat, type BowlingView,
} from '../casiloBowling.ts'
import {
  XIANGQI_DRAW_CAP, XIANGQI_NO_PROGRESS_PLIES,
  type XiangqiActionKind, type XiangqiColor, type XiangqiCommand, type XiangqiGameEndReason, type XiangqiLastMove,
  type XiangqiMatchEndReason, type XiangqiPhase, type XiangqiPieceType, type XiangqiSquare, type XiangqiView,
} from '../casiloXiangqi.ts'
import {
  CHESS_DRAW_CAP, CHESS_FIFTY_MOVE_PLIES, isChessPromotion,
  type ChessActionKind, type ChessCastling, type ChessColor, type ChessCommand, type ChessGameEndReason,
  type ChessLastMove, type ChessMatchEndReason, type ChessPhase, type ChessSquare, type ChessView,
} from '../casiloChess.ts'

export const CASILO_PROTOCOL_VERSION = 1 as const
/** Default game kept for callers that only know Xì dách. */
export const CASILO_GAME = 'xi-dach' as const
export type CasiloGame = 'xi-dach' | 'holdem' | 'tien-len' | 'bowling' | 'xiangqi' | 'chess'
export const CASILO_GAMES: readonly CasiloGame[] = ['xi-dach', 'holdem', 'tien-len', 'bowling', 'xiangqi', 'chess']
export const CASILO_MAX_MESSAGE_BYTES = 2048
export const CASILO_MAX_MATCH_ID = 64
export const CASILO_MAX_TOKEN = 64

export type CasiloErrorCode =
  | 'invalid_message' | 'wrong_version' | 'unsupported_game' | 'invalid_code' | 'wrong_game'
  | 'room_not_found' | 'room_full' | 'not_in_room' | 'match_mismatch' | 'stale_sequence'
  | 'wrong_turn' | 'wrong_phase' | 'illegal_action' | 'bad_stake' | 'bad_amount' | 'bad_deck'
  | 'rate_limited' | 'server_busy' | 'room_expired' | 'round_active' | 'opponent_away' | 'settlement_pending'

export const casiloErrorText: Record<CasiloErrorCode, string> = {
  invalid_message: 'That message is not a valid Casilô command.',
  wrong_version: 'This Casilô room speaks another protocol version.',
  unsupported_game: 'Only the six tables at Casilô (Xì dách, Hold’em, Tiến lên, Bowling, Cờ tướng, Cờ vua) exist right now.',
  invalid_code: 'Enter a 4-character room code (no I, O, 0 or 1).',
  wrong_game: 'That room code belongs to a different game.',
  room_not_found: 'Room not found. Check the code or create a room.',
  room_full: 'This table is full (2/2).',
  not_in_room: 'You are not seated at a Casilô table.',
  match_mismatch: 'That command is for a hand that has already ended.',
  stale_sequence: 'That command arrived twice or out of order.',
  wrong_turn: 'It is not your turn.',
  wrong_phase: 'That action is not available right now.',
  illegal_action: 'That action is not legal here.',
  bad_stake: 'That play-chip stake is not allowed.',
  bad_amount: 'That bet amount is not allowed.',
  bad_deck: 'The deal was not a full deck.',
  rate_limited: 'Too many requests. Try again in a moment.',
  server_busy: 'Casilô has no free tables right now. Try again shortly.',
  room_expired: 'This Casilô room has closed.',
  round_active: 'Finish this round before leaving the table.',
  opponent_away: 'Wait for your opponent to reconnect before the next hand.',
  settlement_pending: 'Wait for both players to receive the hand settlement.',
}

export type CasiloSeatInfo = {
  seat: 0 | 1
  role: XiDachRole
  connected: boolean
  rematch: boolean
}

/** One seat's redacted table view; the message's `game` says which shape it is. */
export type CasiloView = XiDachView | HoldemView | TienLenView | BowlingView | XiangqiView | ChessView

export type CasiloClientMessage =
  | { v: 1; type: 'casilo_create'; game: CasiloGame }
  | { v: 1; type: 'casilo_join'; game: CasiloGame; code: string; reconnectToken?: string }
  | { v: 1; type: 'casilo_action'; matchId: string; seq: number; action: XiDachCommand | HoldemCommand | TienLenCommand | BowlingCommand | XiangqiCommand | ChessCommand }
  | { v: 1; type: 'casilo_rematch'; matchId: string; seq: number }
  | { v: 1; type: 'casilo_result_ack'; matchId: string; handNumber: number }
  | { v: 1; type: 'casilo_leave' }

export type CasiloServerMessage =
  | {
    v: 1
    type: 'casilo_joined'
    game: CasiloGame
    code: string
    seat: 0 | 1
    role: XiDachRole
    reconnectToken: string
    matchId: string | null
    serverSeq: number
    players: CasiloSeatInfo[]
    view: CasiloView | null
    /** This replacement seat did not own the wager of the replayed hand. */
    inheritedHand?: true
  }
  | {
    v: 1
    type: 'casilo_view'
    game: CasiloGame
    matchId: string
    serverSeq: number
    view: CasiloView
    players: CasiloSeatInfo[]
    inheritedHand?: true
  }
  | { v: 1; type: 'casilo_error'; code: CasiloErrorCode; message: string; reason?: 'retry' | 'closed' }
  | { v: 1; type: 'casilo_left' }

export type CasiloParseResult<T> = { ok: true; value: T } | { ok: false; code: CasiloErrorCode; message: string }

const fail = <T>(code: CasiloErrorCode): CasiloParseResult<T> => ({ ok: false, code, message: casiloErrorText[code] })

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isIntIn = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max

export const normalizeCasiloCode = (raw: string): string => raw.trim().toUpperCase()

export function isValidCasiloCode(code: string): boolean {
  return code.length === ROOM_CODE_LENGTH && [...code].every((char) => ROOM_CODE_ALPHABET.includes(char))
}

const isRole = (value: unknown): value is XiDachRole => value === 'player' || value === 'dealer'
const isPhase = (value: unknown): value is XiDachPhase =>
  value === 'betting' || value === 'playerTurn' || value === 'dealerTurn' || value === 'handOver' || value === 'matchOver'
const isKind = (value: unknown): value is XiDachHandKind =>
  value === 'xiBang' || value === 'xiDach' || value === 'nguLinh' || value === 'normal' || value === 'bust'
const isOutcome = (value: unknown): value is XiDachOutcome => value === 'player' || value === 'dealer' || value === 'push'
const isReason = (value: unknown): value is NonNullable<XiDachView['result']>['reason'] =>
  value === 'playerBust' || value === 'dealerBust' || value === 'hand' || value === 'total' || value === 'lowerTotal' || value === 'tie'
const isActionKind = (value: unknown): value is XiDachActionKind =>
  value === 'bet' || value === 'hit' || value === 'stand' || value === 'nextHand'
const isGame = (value: unknown): value is CasiloGame => value === 'xi-dach' || value === 'holdem' || value === 'tien-len' || value === 'bowling' || value === 'xiangqi' || value === 'chess'

export function isCasiloCard(value: unknown): value is XiDachCard {
  if (!isRecord(value)) return false
  return isIntIn(value.rank, 1, 13) && isIntIn(value.suit, 0, 3)
}

const isCardList = (value: unknown, max: number): value is XiDachCard[] =>
  Array.isArray(value) && value.length <= max && value.every(isCasiloCard)

const isScore = (value: unknown): value is XiDachScore => {
  if (!isRecord(value)) return false
  return isIntIn(value.total, 0, 60) && typeof value.soft === 'boolean' && typeof value.bust === 'boolean'
}

const isRevealedHand = (value: unknown): value is NonNullable<XiDachView['reveal']>['player'] => {
  if (!isRecord(value)) return false
  return isCardList(value.cards, 12) && isScore(value.score) && isKind(value.kind)
}

export function isXiDachView(value: unknown): value is XiDachView {
  if (!isRecord(value)) return false
  if (!isRole(value.you) || !isPhase(value.phase) || !(value.turn === null || isRole(value.turn))) return false
  if (!isIntIn(value.handNumber, 1, 1_000_000)) return false
  if (!isRecord(value.chips) || !isIntIn(value.chips.player, 0, 1_000_000) || !isIntIn(value.chips.dealer, 0, 1_000_000)) return false
  if (!isIntIn(value.stake, 0, 1_000_000)) return false
  if (!Array.isArray(value.legal) || !value.legal.every(isActionKind)) return false
  if (!Array.isArray(value.allowedStakes) || !value.allowedStakes.every((stake) => isIntIn(stake, 1, 1_000_000))) return false
  if (!isCardList(value.yourHand, 12) || !isScore(value.yourScore) || !isKind(value.yourKind)) return false
  if (!isIntIn(value.opponentCards, 0, 12)) return false
  if (value.reveal !== null) {
    if (!isRecord(value.reveal) || !isRevealedHand(value.reveal.player) || !isRevealedHand(value.reveal.dealer)) return false
  }
  if (value.result !== null) {
    if (!isRecord(value.result) || !isOutcome(value.result.outcome) || !isReason(value.result.reason) || !isIntIn(value.result.stake, 0, 1_000_000)) return false
  }
  if (!(value.winner === null || isRole(value.winner))) return false
  if (!(value.matchEndReason === null || value.matchEndReason === 'chips' || value.matchEndReason === 'forfeit')) return false
  return true
}

export function isCasiloSeatInfo(value: unknown): value is CasiloSeatInfo {
  if (!isRecord(value)) return false
  return (value.seat === 0 || value.seat === 1) && isRole(value.role)
    && typeof value.connected === 'boolean' && typeof value.rematch === 'boolean'
}

function isToken(value: unknown): value is string {
  return typeof value === 'string' && value.length >= 4 && value.length <= CASILO_MAX_TOKEN
}

function isMatchId(value: unknown): value is string {
  return typeof value === 'string' && value.length >= 1 && value.length <= CASILO_MAX_MATCH_ID
}

function isSeq(value: unknown): value is number {
  return isIntIn(value, 1, 2_147_483_647)
}

function isCounter(value: unknown): value is number {
  return isIntIn(value, 0, 2_147_483_647)
}

function parseCommand(value: unknown): XiDachCommand | HoldemCommand | TienLenCommand | BowlingCommand | XiangqiCommand | ChessCommand | null {
  if (!isRecord(value)) return null
  switch (value.type) {
    case 'hit': return { type: 'hit' }
    case 'stand': return { type: 'stand' }
    case 'nextHand': return { type: 'nextHand' }
    case 'bet':
      // Xì dách bets carry a stake; Hold'em bets carry a raise-to amount. Never both.
      if ('stake' in value && !('to' in value)) return isIntIn(value.stake, 1, 1_000_000) ? { type: 'bet', stake: value.stake } : null
      if ('to' in value && !('stake' in value)) return isIntIn(value.to, 1, 1_000_000) ? { type: 'bet', to: value.to } : null
      return null
    case 'raise': return isIntIn(value.to, 1, 1_000_000) ? { type: 'raise', to: value.to } : null
    case 'fold': return { type: 'fold' }
    case 'check': return { type: 'check' }
    case 'call': return { type: 'call' }
    case 'allIn': return { type: 'allIn' }
    case 'play': {
      // Tiến lên play: one to thirteen distinct cards from the sender's hand.
      if (!Array.isArray(value.cards) || value.cards.length < 1 || value.cards.length > 13) return null
      const cards: TienLenCard[] = []
      const seen = new Set<number>()
      for (const card of value.cards) {
        if (!isCasiloCard(card)) return null
        const key = card.rank * 4 + card.suit
        if (seen.has(key)) return null
        seen.add(key)
        cards.push({ rank: card.rank, suit: card.suit })
      }
      return { type: 'play', cards }
    }
    case 'pass': return { type: 'pass' }
    case 'roll':
      // Bowling: a roll names one of the three deliveries, nothing else.
      return isBowlingDelivery(value.delivery) ? { type: 'roll', delivery: value.delivery } : null
    case 'move': {
      // Cờ tướng: one piece from a square to a square; both must be on the 9×10 board.
      const from = value.from
      const to = value.to
      const readSquare = (raw: unknown): XiangqiSquare | null => {
        if (!isRecord(raw)) return null
        if (!isIntIn(raw.x, 0, 8) || !isIntIn(raw.y, 0, 9)) return null
        return { x: raw.x, y: raw.y }
      }
      const a = readSquare(from)
      const b = readSquare(to)
      if (!a || !b) return null
      // Chess promotion is optional; when present it must name one of the four pieces.
      if ('promotion' in value && value.promotion !== undefined) {
        if (!isChessPromotion(value.promotion)) return null
        return { type: 'move', from: a, to: b, promotion: value.promotion }
      }
      return { type: 'move', from: a, to: b }
    }
    default: return null
  }
}

// ── Hold'em view validation ──────────────────────────────────────────────────

const isHoldemRole = (value: unknown): value is HoldemRole => value === 'player' || value === 'dealer'
const isHoldemPhase = (value: unknown): boolean =>
  value === 'preflop' || value === 'flop' || value === 'turn' || value === 'river' || value === 'handOver' || value === 'matchOver'
const isHoldemKind = (value: unknown): value is HoldemActionKind =>
  value === 'fold' || value === 'check' || value === 'call' || value === 'bet' || value === 'raise' || value === 'allIn' || value === 'nextHand'
const isHoldemCategory = (value: unknown): value is HoldemHandCategory =>
  typeof value === 'string' && (holdemCategoryOrder as readonly string[]).includes(value)
const isHoldemValue = (value: unknown): value is HoldemHandValue =>
  isRecord(value) && isHoldemCategory(value.category) && Array.isArray(value.tiebreak)
  && value.tiebreak.length >= 1 && value.tiebreak.length <= 5 && value.tiebreak.every((rank) => isIntIn(rank, 1, 14))
const isHoldemRevealed = (value: unknown): boolean => {
  if (!isRecord(value)) return false
  return isCardList(value.hole, 2) && value.hole.length === 2 && isHoldemValue(value.value)
}
const isHoldemBoard = (value: unknown): boolean =>
  Array.isArray(value) && (value.length === 0 || value.length === 3 || value.length === 4 || value.length === 5)
  && value.every(isCasiloCard)
const isHoldemLegal = (value: unknown): value is HoldemLegal => {
  if (!isRecord(value)) return false
  for (const flag of ['canFold', 'canCheck', 'canCall', 'canBet', 'canRaise', 'canAllIn']) {
    if (typeof value[flag] !== 'boolean') return false
  }
  if (!isIntIn(value.callAmount, 0, 1_000_000) || !isIntIn(value.minRaiseTo, 0, 1_000_000) || !isIntIn(value.maxRaiseTo, 0, 1_000_000)) return false
  return Array.isArray(value.actions) && value.actions.every(isHoldemKind)
}

export function isHoldemView(value: unknown): value is HoldemView {
  if (!isRecord(value)) return false
  if (!isHoldemRole(value.you) || !isHoldemPhase(value.phase) || !(value.turn === null || isHoldemRole(value.turn))) return false
  if (!isIntIn(value.handNumber, 1, 1_000_000)) return false
  if (value.startingChips !== undefined && !isIntIn(value.startingChips, 0, 1_000_000)) return false
  if (value.opponentStartingChips !== undefined && !isIntIn(value.opponentStartingChips, 0, 1_000_000)) return false
  if (!isRecord(value.chips) || !isIntIn(value.chips.player, 0, 1_000_000) || !isIntIn(value.chips.dealer, 0, 1_000_000)) return false
  if (!isIntIn(value.pot, 0, 1_000_000)) return false
  if (!isRecord(value.committed) || !isIntIn(value.committed.player, 0, 1_000_000) || !isIntIn(value.committed.dealer, 0, 1_000_000)) return false
  if (!isHoldemRole(value.button)) return false
  if (!isRecord(value.blinds) || !isIntIn(value.blinds.small, 1, 1_000_000) || !isIntIn(value.blinds.big, 1, 1_000_000)) return false
  if (!isHoldemBoard(value.board) || !isCardList(value.yourHole, 2)) return false
  if (!(value.yourValue === null || isHoldemValue(value.yourValue))) return false
  if (!isIntIn(value.opponentHoleCards, 0, 2)) return false
  if (!isHoldemLegal(value.legal)) return false
  if (value.reveal !== null) {
    if (!isRecord(value.reveal) || !isHoldemRevealed(value.reveal.player) || !isHoldemRevealed(value.reveal.dealer) || !isHoldemBoard(value.reveal.board)) return false
  }
  if (value.result !== null) {
    if (!isRecord(value.result)) return false
    const outcome = value.result.outcome
    const reason = value.result.reason
    if (outcome !== 'player' && outcome !== 'dealer' && outcome !== 'split') return false
    if (reason !== 'fold' && reason !== 'showdown') return false
    if (!isIntIn(value.result.potTotal, 0, 1_000_000)) return false
    const awarded = value.result.awarded
    if (!isRecord(awarded) || !isIntIn(awarded.player, 0, 1_000_000) || !isIntIn(awarded.dealer, 0, 1_000_000)) return false
    if (!(value.result.foldedBy === null || isHoldemRole(value.result.foldedBy))) return false
  }
  if (!(value.winner === null || isHoldemRole(value.winner))) return false
  if (!(value.matchEndReason === null || value.matchEndReason === 'chips' || value.matchEndReason === 'forfeit')) return false
  return true
}

// ── Tiến lên view validation ─────────────────────────────────────────────────

const isTienLenRole = (value: unknown): value is TienLenRole => value === 'player' || value === 'dealer'
const isTienLenPhase = (value: unknown): value is TienLenPhase =>
  value === 'playing' || value === 'handOver' || value === 'matchOver'
const isTienLenKind = (value: unknown): value is TienLenKind =>
  value === 'single' || value === 'pair' || value === 'triple' || value === 'quad' || value === 'sequence'
  || value === 'threePairs' || value === 'fourPairs'
const isTienLenAction = (value: unknown): value is TienLenActionKind =>
  value === 'play' || value === 'pass' || value === 'nextHand'
const isTienLenHand = (value: unknown, max: number): value is TienLenCard[] =>
  Array.isArray(value) && value.length <= max && value.every(isCasiloCard)

export function isTienLenView(value: unknown): value is TienLenView {
  if (!isRecord(value)) return false
  if (!isTienLenRole(value.you) || !isTienLenPhase(value.phase) || !(value.turn === null || isTienLenRole(value.turn))) return false
  if (!isIntIn(value.handNumber, 1, 1_000_000)) return false
  if (!isRecord(value.chips) || !isIntIn(value.chips.player, 0, 1_000_000) || !isIntIn(value.chips.dealer, 0, 1_000_000)) return false
  if (!isIntIn(value.stake, 0, 1_000_000)) return false
  if (!isTienLenHand(value.yourHand, 13) || !isIntIn(value.opponentCards, 0, 13)) return false
  if (value.trick !== null) {
    if (!isRecord(value.trick)) return false
    const trick = value.trick
    if (!isTienLenHand(trick.cards, 13) || trick.cards.length < 1) return false
    if (!isTienLenKind(trick.kind) || !isIntIn(trick.length, 1, 13) || !isIntIn(trick.high, 0, 51) || !isTienLenRole(trick.by)) return false
  }
  if (typeof value.opening !== 'boolean') return false
  // The opening card is the fixed 3♠ constant, never a caller-chosen card.
  if (!isCasiloCard(value.openingCard) || value.openingCard.rank !== TIEN_LEN_OPENING_CARD.rank
    || value.openingCard.suit !== TIEN_LEN_OPENING_CARD.suit) return false
  if (!Array.isArray(value.legal) || !value.legal.every(isTienLenAction)) return false
  if (value.result !== null) {
    if (!isRecord(value.result)) return false
    if (!isTienLenRole(value.result.winner) || !isIntIn(value.result.stake, 0, 1_000_000) || !isIntIn(value.result.loserCards, 0, 13)) return false
  }
  if (value.reveal !== null) {
    if (!isRecord(value.reveal) || !isTienLenHand(value.reveal.player, 13) || !isTienLenHand(value.reveal.dealer, 13)) return false
  }
  if (!(value.winner === null || isTienLenRole(value.winner))) return false
  if (!(value.matchEndReason === null || value.matchEndReason === 'chips' || value.matchEndReason === 'forfeit')) return false
  return true
}

// ── Bowling view validation ──────────────────────────────────────────────────

const isBowlingSeat = (value: unknown): value is BowlingSeat => value === 'player' || value === 'dealer'
const isBowlingPhase = (value: unknown): value is BowlingPhase =>
  value === 'playing' || value === 'gameOver' || value === 'matchOver'
const isBowlingAction = (value: unknown): value is BowlingActionKind => value === 'roll' || value === 'nextHand'
const isBowlingSymbols = (value: unknown): value is string[] =>
  Array.isArray(value) && value.length <= 3
  && value.every((symbol) => typeof symbol === 'string' && (symbol === 'X' || symbol === '/' || symbol === '-' || /^([1-9])$/.test(symbol)))
const isBowlingFrame = (value: unknown): value is BowlingFrameCard => {
  if (!isRecord(value)) return false
  if (!Array.isArray(value.rolls) || value.rolls.length > 3) return false
  if (!value.rolls.every((pins) => isIntIn(pins, 0, 10))) return false
  if (!isBowlingSymbols(value.symbols)) return false
  if (!(value.total === null || isIntIn(value.total, 0, 300))) return false
  if (!(value.cumulative === null || isIntIn(value.cumulative, 0, 300))) return false
  return true
}
const isBowlingCards = (value: unknown): value is BowlingFrameCard[] =>
  Array.isArray(value) && value.length === BOWLING_FRAMES && value.every(isBowlingFrame)
const isBowlingCurrent = (value: unknown): boolean => {
  if (!isRecord(value)) return false
  if (!isBowlingSeat(value.seat) || !isIntIn(value.frame, 1, BOWLING_FRAMES) || !isIntIn(value.roll, 1, 3)) return false
  if (!isIntIn(value.standing, 0, 10)) return false
  return Array.isArray(value.rolls) && value.rolls.length <= 2 && value.rolls.every((pins) => isIntIn(pins, 0, 10))
}
const isBowlingLastRoll = (value: unknown): value is BowlingLastRoll => {
  if (!isRecord(value)) return false
  if (!isBowlingSeat(value.seat) || !isIntIn(value.frame, 1, BOWLING_FRAMES) || !isIntIn(value.roll, 1, 3)) return false
  if (!isBowlingDelivery(value.delivery) || !isIntIn(value.pins, 0, 10)) return false
  return typeof value.strike === 'boolean' && typeof value.spare === 'boolean' && isIntIn(value.standingAfter, 0, 10)
}

export function isBowlingView(value: unknown): value is BowlingView {
  if (!isRecord(value)) return false
  if (!isBowlingSeat(value.you) || !isBowlingPhase(value.phase) || !isBowlingSeat(value.turn)) return false
  if (!isIntIn(value.handNumber, 1, 1_000_000)) return false
  if (!isRecord(value.chips) || !isIntIn(value.chips.player, 0, 1_000_000) || !isIntIn(value.chips.dealer, 0, 1_000_000)) return false
  if (!isIntIn(value.stake, 0, 1_000_000)) return false
  if (!isRecord(value.frames) || !isBowlingCards(value.frames.player) || !isBowlingCards(value.frames.dealer)) return false
  if (!isRecord(value.totals)) return false
  if (!(value.totals.player === null || isIntIn(value.totals.player, 0, 300))) return false
  if (!(value.totals.dealer === null || isIntIn(value.totals.dealer, 0, 300))) return false
  if (!(value.current === null || isBowlingCurrent(value.current))) return false
  if (!Array.isArray(value.legal) || !value.legal.every(isBowlingAction)) return false
  if (!(value.lastRoll === null || isBowlingLastRoll(value.lastRoll))) return false
  if (value.result !== null) {
    if (!isRecord(value.result)) return false
    if (!isIntIn(value.result.gameNumber, 1, 1_000_000)) return false
    if (!(value.result.winner === null || isBowlingSeat(value.result.winner))) return false
    if (!isIntIn(value.result.stake, 0, 1_000_000)) return false
    if (!isIntIn(value.result.playerTotal, 0, 300) || !isIntIn(value.result.dealerTotal, 0, 300)) return false
  }
  if (!(value.winner === null || isBowlingSeat(value.winner))) return false
  if (!(value.matchEndReason === null || value.matchEndReason === 'chips' || value.matchEndReason === 'forfeit')) return false
  return true
}

// ── Cờ tướng view validation ─────────────────────────────────────────────────

const isXiangqiSide = (value: unknown): boolean => value === 'player' || value === 'dealer'
const isXiangqiColor = (value: unknown): value is XiangqiColor => value === 'red' || value === 'black'
const isXiangqiPhase = (value: unknown): value is XiangqiPhase =>
  value === 'playing' || value === 'gameOver' || value === 'matchOver'
const isXiangqiAction = (value: unknown): value is XiangqiActionKind => value === 'move' || value === 'nextHand'
const isXiangqiPieceType = (value: unknown): value is XiangqiPieceType =>
  typeof value === 'string' && value.length === 1 && 'KAEHRCP'.includes(value)
const isXiangqiSquareValue = (value: unknown): value is XiangqiSquare =>
  isRecord(value) && isIntIn(value.x, 0, 8) && isIntIn(value.y, 0, 9)
const isXiangqiBoardValue = (value: unknown): boolean => {
  if (!Array.isArray(value) || value.length !== 90) return false
  return value.every((entry) => entry === null || (isRecord(entry) && isXiangqiPieceType(entry.type) && isXiangqiColor(entry.color)))
}
const isXiangqiLastMove = (value: unknown): value is XiangqiLastMove => {
  if (!isRecord(value)) return false
  return isXiangqiColor(value.color) && isXiangqiSquareValue(value.from) && isXiangqiSquareValue(value.to)
    && isXiangqiPieceType(value.piece) && (value.captured === null || isXiangqiPieceType(value.captured))
}
const isXiangqiGameReason = (value: unknown): value is XiangqiGameEndReason =>
  value === 'checkmate' || value === 'stalemate' || value === 'noProgress'
const isXiangqiMatchReason = (value: unknown): value is XiangqiMatchEndReason =>
  value === 'chips' || value === 'forfeit' || value === 'draws'

export function isXiangqiView(value: unknown): value is XiangqiView {
  if (!isRecord(value)) return false
  if (!isXiangqiSide(value.you) || !isXiangqiColor(value.side) || !isXiangqiPhase(value.phase) || !isXiangqiColor(value.turn)) return false
  if (!isIntIn(value.handNumber, 1, 1_000_000)) return false
  if (!isRecord(value.chips) || !isIntIn(value.chips.player, 0, 1_000_000) || !isIntIn(value.chips.dealer, 0, 1_000_000)) return false
  if (!isIntIn(value.stake, 0, 1_000_000)) return false
  if (!isXiangqiBoardValue(value.board)) return false
  if (typeof value.inCheck !== 'boolean') return false
  if (!isIntIn(value.ply, 0, 10_000) || !isIntIn(value.quietPlies, 0, XIANGQI_NO_PROGRESS_PLIES)) return false
  if (!(value.lastMove === null || isXiangqiLastMove(value.lastMove))) return false
  if (!Array.isArray(value.legal) || !value.legal.every(isXiangqiAction)) return false
  if (!isIntIn(value.drawsInRow, 0, XIANGQI_DRAW_CAP)) return false
  if (value.result !== null) {
    if (!isRecord(value.result)) return false
    if (!isIntIn(value.result.gameNumber, 1, 1_000_000)) return false
    if (!(value.result.winner === null || isXiangqiColor(value.result.winner))) return false
    if (!isXiangqiGameReason(value.result.reason)) return false
    if (!isIntIn(value.result.stake, 0, 1_000_000)) return false
  }
  if (!(value.winner === null || isXiangqiSide(value.winner))) return false
  if (!(value.matchEndReason === null || isXiangqiMatchReason(value.matchEndReason))) return false
  return true
}

// ── Cờ vua view validation ───────────────────────────────────────────────────

const isChessSide = (value: unknown): boolean => value === 'player' || value === 'dealer'
const isChessColor = (value: unknown): value is ChessColor => value === 'white' || value === 'black'
const isChessPhase = (value: unknown): value is ChessPhase =>
  value === 'playing' || value === 'gameOver' || value === 'matchOver'
const isChessAction = (value: unknown): value is ChessActionKind => value === 'move' || value === 'nextHand'
const isChessBoardValue = (value: unknown): boolean => {
  if (!Array.isArray(value) || value.length !== 64) return false
  return value.every((entry) => entry === null || (isRecord(entry) && typeof entry.type === 'string' && entry.type.length === 1
    && 'KQRBNP'.includes(entry.type) && isChessColor(entry.color)))
}
const isChessCastling = (value: unknown): value is ChessCastling => {
  if (!isRecord(value)) return false
  for (const flag of ['whiteK', 'whiteQ', 'blackK', 'blackQ']) if (typeof value[flag] !== 'boolean') return false
  return true
}
const isChessSquareValue = (value: unknown): value is ChessSquare =>
  isRecord(value) && isIntIn(value.x, 0, 7) && isIntIn(value.y, 0, 7)
const isChessLastMove = (value: unknown): value is ChessLastMove => {
  if (!isRecord(value)) return false
  if (!isChessColor(value.color) || !isChessSquareValue(value.from) || !isChessSquareValue(value.to)) return false
  if (typeof value.piece !== 'string' || value.piece.length !== 1 || !'KQRBNP'.includes(value.piece)) return false
  if (!(value.captured === null || (typeof value.captured === 'string' && 'KQRBNP'.includes(value.captured)))) return false
  if (!(value.promotion === null || isChessPromotion(value.promotion))) return false
  if (!(value.castle === null || value.castle === 'K' || value.castle === 'Q')) return false
  return typeof value.enPassant === 'boolean' && typeof value.check === 'boolean'
}
const isChessGameReason = (value: unknown): value is ChessGameEndReason =>
  value === 'checkmate' || value === 'stalemate' || value === 'fiftyMove' || value === 'repetition' || value === 'insufficientMaterial'
const isChessMatchReason = (value: unknown): value is ChessMatchEndReason =>
  value === 'chips' || value === 'forfeit' || value === 'draws'

export function isChessView(value: unknown): value is ChessView {
  if (!isRecord(value)) return false
  if (!isChessSide(value.you) || !isChessColor(value.side) || !isChessPhase(value.phase) || !isChessColor(value.turn)) return false
  if (!isIntIn(value.handNumber, 1, 1_000_000)) return false
  if (!isRecord(value.chips) || !isIntIn(value.chips.player, 0, 1_000_000) || !isIntIn(value.chips.dealer, 0, 1_000_000)) return false
  if (!isIntIn(value.stake, 0, 1_000_000)) return false
  if (!isChessBoardValue(value.board)) return false
  if (!isChessCastling(value.castling)) return false
  if (!(value.ep === null || isChessSquareValue(value.ep))) return false
  if (typeof value.inCheck !== 'boolean') return false
  if (!isIntIn(value.ply, 0, 100_000) || !isIntIn(value.halfmoveClock, 0, CHESS_FIFTY_MOVE_PLIES)) return false
  if (!(value.lastMove === null || isChessLastMove(value.lastMove))) return false
  if (!Array.isArray(value.legal) || !value.legal.every(isChessAction)) return false
  if (!isIntIn(value.drawsInRow, 0, CHESS_DRAW_CAP)) return false
  if (value.result !== null) {
    if (!isRecord(value.result)) return false
    if (!isIntIn(value.result.gameNumber, 1, 1_000_000)) return false
    if (!(value.result.winner === null || isChessColor(value.result.winner))) return false
    if (!isChessGameReason(value.result.reason)) return false
    if (!isIntIn(value.result.stake, 0, 1_000_000)) return false
  }
  if (!(value.winner === null || isChessSide(value.winner))) return false
  if (!(value.matchEndReason === null || isChessMatchReason(value.matchEndReason))) return false
  return true
}

/** True when `view` is a valid redacted view for `game`. */
export function isCasiloViewForGame(game: CasiloGame, view: unknown): view is CasiloView {
  if (game === 'xi-dach') return isXiDachView(view)
  if (game === 'holdem') return isHoldemView(view)
  if (game === 'tien-len') return isTienLenView(view)
  if (game === 'bowling') return isBowlingView(view)
  if (game === 'xiangqi') return isXiangqiView(view)
  return isChessView(view)
}

export function parseCasiloClientMessage(raw: string): CasiloParseResult<CasiloClientMessage> {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > CASILO_MAX_MESSAGE_BYTES) return fail('invalid_message')
  let data: unknown
  try { data = JSON.parse(raw) } catch { return fail('invalid_message') }
  if (!isRecord(data)) return fail('invalid_message')
  if (data.v !== CASILO_PROTOCOL_VERSION) return fail('wrong_version')
  switch (data.type) {
    case 'casilo_create':
      if (!isGame(data.game)) return fail('unsupported_game')
      return { ok: true, value: { v: 1, type: 'casilo_create', game: data.game } }
    case 'casilo_join': {
      if (!isGame(data.game)) return fail('unsupported_game')
      if (typeof data.code !== 'string') return fail('invalid_code')
      const code = normalizeCasiloCode(data.code)
      if (!isValidCasiloCode(code)) return fail('invalid_code')
      if (data.reconnectToken !== undefined && !isToken(data.reconnectToken)) return fail('invalid_message')
      return {
        ok: true,
        value: {
          v: 1, type: 'casilo_join', game: data.game, code,
          ...(data.reconnectToken === undefined ? {} : { reconnectToken: data.reconnectToken }),
        },
      }
    }
    case 'casilo_action': {
      if (!isMatchId(data.matchId) || !isSeq(data.seq)) return fail('invalid_message')
      const action = parseCommand(data.action)
      if (!action) return fail('invalid_message')
      return { ok: true, value: { v: 1, type: 'casilo_action', matchId: data.matchId, seq: data.seq, action } }
    }
    case 'casilo_rematch':
      if (!isMatchId(data.matchId) || !isSeq(data.seq)) return fail('invalid_message')
      return { ok: true, value: { v: 1, type: 'casilo_rematch', matchId: data.matchId, seq: data.seq } }
    case 'casilo_result_ack':
      if (!isMatchId(data.matchId) || !isIntIn(data.handNumber, 1, 1_000_000)) return fail('invalid_message')
      return { ok: true, value: { v: 1, type: 'casilo_result_ack', matchId: data.matchId, handNumber: data.handNumber } }
    case 'casilo_leave':
      return { ok: true, value: { v: 1, type: 'casilo_leave' } }
    default:
      return fail('invalid_message')
  }
}

function parseSeats(value: unknown): CasiloSeatInfo[] | null {
  if (!Array.isArray(value) || value.length > 2 || !value.every(isCasiloSeatInfo)) return null
  const seats = new Set(value.map((entry) => (entry as CasiloSeatInfo).seat))
  return seats.size === value.length ? (value as CasiloSeatInfo[]) : null
}

export function parseCasiloServerMessage(raw: unknown): CasiloParseResult<CasiloServerMessage> {
  let data: unknown = raw
  if (typeof raw === 'string') {
    if (raw.length > 16384) return fail('invalid_message')
    try { data = JSON.parse(raw) } catch { return fail('invalid_message') }
  }
  if (!isRecord(data)) return fail('invalid_message')
  if (data.v !== CASILO_PROTOCOL_VERSION) return fail('wrong_version')
  switch (data.type) {
    case 'casilo_joined': {
      const players = parseSeats(data.players)
      if (!isGame(data.game)) return fail('unsupported_game')
      if (typeof data.code !== 'string' || !isValidCasiloCode(data.code)) return fail('invalid_message')
      if (data.seat !== 0 && data.seat !== 1) return fail('invalid_message')
      if (!isRole(data.role) || !isToken(data.reconnectToken) || !isCounter(data.serverSeq)) return fail('invalid_message')
      if (!(data.matchId === null || isMatchId(data.matchId))) return fail('invalid_message')
      if (!(data.view === null || isCasiloViewForGame(data.game, data.view))) return fail('invalid_message')
      if (data.inheritedHand !== undefined && data.inheritedHand !== true) return fail('invalid_message')
      if (!players) return fail('invalid_message')
      return {
        ok: true,
        value: {
          v: 1, type: 'casilo_joined', game: data.game, code: data.code, seat: data.seat, role: data.role,
          reconnectToken: data.reconnectToken, matchId: data.matchId as string | null,
          serverSeq: data.serverSeq, players, view: data.view as CasiloView | null,
          ...(data.inheritedHand === true ? { inheritedHand: true as const } : {}),
        },
      }
    }
    case 'casilo_view': {
      const players = parseSeats(data.players)
      if (!isGame(data.game)) return fail('unsupported_game')
      if (!(data.inheritedHand === undefined || data.inheritedHand === true)) return fail('invalid_message')
      if (!isMatchId(data.matchId) || !isCounter(data.serverSeq) || !isCasiloViewForGame(data.game, data.view) || !players) return fail('invalid_message')
      return { ok: true, value: { v: 1, type: 'casilo_view', game: data.game, matchId: data.matchId, serverSeq: data.serverSeq, view: data.view as CasiloView, players, ...(data.inheritedHand === true ? { inheritedHand: true as const } : {}) } }
    }
    case 'casilo_left':
      return { ok: true, value: { v: 1, type: 'casilo_left' } }
    case 'casilo_error': {
      if (typeof data.code !== 'string' || !(data.code in casiloErrorText)) return fail('invalid_message')
      if (typeof data.message !== 'string') return fail('invalid_message')
      if (!(data.reason === undefined || data.reason === 'retry' || data.reason === 'closed')) return fail('invalid_message')
      return {
        ok: true,
        value: {
          v: 1, type: 'casilo_error', code: data.code as CasiloErrorCode, message: data.message,
          ...(data.reason === undefined ? {} : { reason: data.reason }),
        },
      }
    }
    default:
      return fail('invalid_message')
  }
}
