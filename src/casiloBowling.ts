// Casilô — ten-pin bowling pure rules, redacted per-seat view and the legal bot.
// No DOM, no Babylon, no server: the offline table and the authoritative
// Casilô room engine run this same reducer.
//
// House rules (also shown in the table's rules help):
// - Two seats, one lane: 'player' (seat 0) and 'dealer' (seat 1). Each bowl
//   their own ten-frame game. Within a frame they alternate: seat 'player'
//   bowls their frame first, then 'dealer', frame by frame.
// - Ten pins per rack. Frame 1–9: up to two rolls; knocking all ten with the
//   first roll is a strike. The tenth frame resets the rack after a strike or
//   a spare and allows a third roll.
// - Scoring is classic: strike = 10 + the next two rolls, spare = 10 + the
//   next roll, open frame = the pins knocked.
// - Every roll the seat chooses one delivery: straight, hook or power. The
//   server owns a secret roll stream (values 0..99); the delivery's profile
//   turns the next secret value and the pins still standing into the pins
//   that fall. Nothing secret ever reaches a seat: a view carries only the
//   public scorecard, the standing pins and what was already rolled.
// - Table stacks track 100 starting units inside a match: each game the higher
//   total takes the 25-unit stake from the other (only what that seat can cover);
//   equal totals push. A seat that can no longer cover the stake loses the match.
//   The table's UI converts these stakes to the app's shared Xu escrow.

export type BowlingSeat = 'player' | 'dealer'
export type BowlingPhase = 'playing' | 'gameOver' | 'matchOver'
export type BowlingDelivery = 'straight' | 'hook' | 'power'
export type BowlingActionKind = 'roll' | 'nextHand'
export type BowlingMatchEndReason = 'chips' | 'forfeit'

export const BOWLING_FRAMES = 10
export const BOWLING_PINS = 10
export const BOWLING_START_CHIPS = 100
export const BOWLING_STAKE = 25
/** Secret roll values needed for a whole match; one game uses at most 42 (21 per seat). */
export const BOWLING_ROLLS_PER_MATCH = 96

export const BOWLING_DELIVERIES: readonly BowlingDelivery[] = ['straight', 'hook', 'power']

export const bowlingOther = (seat: BowlingSeat): BowlingSeat => (seat === 'player' ? 'dealer' : 'player')

// ── Deliveries ───────────────────────────────────────────────────────────────

export type BowlingDeliveryProfile = {
  /** Secret roll value (0..99) below which a full rack falls to a strike. */
  strikeBelow: number
  /** Pins knocked on a full rack that does not strike: base + (roll % spread). */
  missBase: number
  missSpread: number
  /** Secret roll value (0..99) below which every remaining pin falls. */
  spareBelow: number
}

export const BOWLING_PROFILES: Record<BowlingDelivery, BowlingDeliveryProfile> = {
  // Straight: safest on the spare, modest strike chance.
  straight: { strikeBelow: 35, missBase: 7, missSpread: 3, spareBelow: 72 },
  // Hook: the best strike chance on a full rack, harder to convert a leave.
  hook: { strikeBelow: 55, missBase: 6, missSpread: 4, spareBelow: 60 },
  // Power: flat and fast, good on both without being the best at either.
  power: { strikeBelow: 45, missBase: 5, missSpread: 4, spareBelow: 67 },
}

export const isBowlingDelivery = (value: unknown): value is BowlingDelivery =>
  value === 'straight' || value === 'hook' || value === 'power'

/** True when a full rack of ten pins is still standing before the next roll. */
export const isFullRack = (standing: number): boolean => standing === BOWLING_PINS

/**
 * Pins knocked by one roll: the delivery profile and the secret value decide,
 * given how many pins are standing. Deterministic and pure.
 */
export function bowlingRollOutcome(standing: number, delivery: BowlingDelivery, roll: number): number {
  if (standing <= 0) return 0
  const r = Math.max(0, Math.min(99, Math.floor(roll)))
  const profile = BOWLING_PROFILES[delivery]
  if (standing >= BOWLING_PINS) {
    if (r < profile.strikeBelow) return BOWLING_PINS
    const knocked = profile.missBase + (r % profile.missSpread)
    return Math.max(0, Math.min(BOWLING_PINS - 1, knocked))
  }
  if (r < profile.spareBelow) return standing
  // A missed spare leaves at least one pin standing.
  const knocked = standing - 1 - (r % 2)
  return Math.max(0, knocked)
}

/** Pins standing before the next roll, given the rolls already made this frame. */
export function bowlingStanding(rolls: readonly number[]): number {
  let standing = BOWLING_PINS
  for (const pins of rolls) {
    if (pins >= standing) standing = BOWLING_PINS // strike or spare: the rack resets
    else standing -= pins
  }
  return standing
}

/** True when the frame has no rolls left (regular frames: strike or two rolls; tenth: three-roll rule). */
export function bowlingFrameComplete(rolls: readonly number[], frameIndex: number): boolean {
  if (rolls.length === 0) return false
  if (frameIndex < BOWLING_FRAMES - 1) return rolls.length >= 2 || rolls[0] === BOWLING_PINS
  // Tenth frame.
  if (rolls.length >= 3) return true
  if (rolls.length === 2) return rolls[0] !== BOWLING_PINS && rolls[0]! + rolls[1]! < BOWLING_PINS
  return false
}

/** True when the tenth frame still owes a third roll after two rolls. */
export function bowlingTenthNeedsThird(rolls: readonly number[]): boolean {
  if (rolls.length !== 2) return false
  return rolls[0] === BOWLING_PINS || rolls[0]! + rolls[1]! === BOWLING_PINS
}

// ── Scorecard ────────────────────────────────────────────────────────────────

export type BowlingFrameRolls = { rolls: number[] }

export type BowlingFrameCard = {
  rolls: number[]
  /** Roll symbols: 'X' strike, '/' spare, '-' gutter, otherwise the pin count. */
  symbols: string[]
  /** Frame score once its bonus rolls are known, else null. */
  total: number | null
  /** Running total once every frame up to here is known, else null. */
  cumulative: number | null
}

export type BowlingScorecard = { frames: BowlingFrameCard[]; total: number | null }

const frameSymbols = (rolls: readonly number[]): string[] => {
  const out: string[] = []
  let standing = BOWLING_PINS
  for (const pins of rolls) {
    if (pins >= standing) out.push(standing === BOWLING_PINS ? 'X' : '/')
    else out.push(pins === 0 ? '-' : String(pins))
    standing = pins >= standing ? BOWLING_PINS : standing - pins
  }
  return out
}

/** Classic ten-pin scorecard: per-frame symbols, frame totals and running totals. */
export function bowlingScorecard(frames: readonly BowlingFrameRolls[]): BowlingScorecard {
  const flat: number[] = []
  const starts: number[] = []
  for (let i = 0; i < BOWLING_FRAMES; i += 1) {
    starts.push(flat.length)
    for (const pins of frames[i]?.rolls ?? []) flat.push(pins)
  }
  const cards: BowlingFrameCard[] = []
  let running = 0
  let broken = false
  let lastTotal: number | null = null
  for (let i = 0; i < BOWLING_FRAMES; i += 1) {
    const rolls = frames[i]?.rolls ?? []
    const s = starts[i]!
    let total: number | null = null
    if (i < BOWLING_FRAMES - 1) {
      if (rolls.length > 0 && rolls[0] === BOWLING_PINS) {
        if (flat[s + 1] !== undefined && flat[s + 2] !== undefined) total = BOWLING_PINS + flat[s + 1]! + flat[s + 2]!
      } else if (rolls.length >= 2) {
        if (rolls[0]! + rolls[1]! === BOWLING_PINS) {
          if (flat[s + 2] !== undefined) total = BOWLING_PINS + flat[s + 2]!
        } else {
          total = rolls[0]! + rolls[1]!
        }
      }
    } else if (bowlingFrameComplete(rolls, i)) {
      total = rolls.reduce((sum, pins) => sum + pins, 0)
    }
    let cumulative: number | null = null
    if (total === null) {
      broken = true
    } else if (!broken) {
      running += total
      cumulative = running
    }
    cards.push({ rolls: [...rolls], symbols: frameSymbols(rolls), total, cumulative })
    if (cumulative !== null) lastTotal = cumulative
  }
  // The running total so far: the last frame whose cumulative is known (null until any frame scores).
  return { frames: cards, total: lastTotal }
}

// ── Secret roll stream ───────────────────────────────────────────────────────

/** Deterministic sequence of secret roll values (0..99) from a seed. */
export function bowlingRolls(seed: number): number[] {
  let state = ((seed >>> 0) ^ 0x6d2b79f5) >>> 0 || 0x9e3779b9
  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return (t ^ (t >>> 14)) >>> 0
  }
  const rolls: number[] = []
  for (let i = 0; i < BOWLING_ROLLS_PER_MATCH; i += 1) rolls.push(next() % 100)
  return rolls
}

export function randomBowlingSeed(): number {
  const range = new Uint32Array(1)
  globalThis.crypto.getRandomValues(range)
  return range[0]!
}

export function isBowlingRolls(value: unknown): value is number[] {
  return Array.isArray(value) && value.length === BOWLING_ROLLS_PER_MATCH
    && value.every((roll) => Number.isInteger(roll) && roll >= 0 && roll <= 99)
}

// ── State, result, reducer ───────────────────────────────────────────────────

export type BowlingResult = {
  gameNumber: number
  /** Winning seat, or null when both totals are equal (push). */
  winner: BowlingSeat | null
  /** Match-unit stake the winner took (0 on a push). */
  stake: number
  playerTotal: number
  dealerTotal: number
}

export type BowlingLastRoll = {
  seat: BowlingSeat
  frame: number
  roll: number
  delivery: BowlingDelivery
  pins: number
  strike: boolean
  spare: boolean
  standingAfter: number
}

export type BowlingState = {
  phase: BowlingPhase
  /** Game number inside the match (starts at 1). */
  handNumber: number
  chips: { player: number; dealer: number }
  /** Ten frames per seat; a frame holds the rolls already made in it. */
  frames: { player: BowlingFrameRolls[]; dealer: BowlingFrameRolls[] }
  turn: BowlingSeat
  /** Secret roll stream and how many values were spent. Server-only. */
  rolls: number[]
  nextRollIndex: number
  lastRoll: BowlingLastRoll | null
  result: BowlingResult | null
  winner: BowlingSeat | null
  matchEndReason: BowlingMatchEndReason | null
}

export type BowlingCommand =
  | { type: 'roll'; delivery: BowlingDelivery }
  | { type: 'nextHand' }

export type BowlingAction =
  | BowlingCommand
  | { type: 'nextHand'; rolls: number[] }

export type BowlingErrorCode = 'wrong_phase' | 'wrong_turn' | 'illegal_action' | 'bad_deck'
export type BowlingApply = { ok: true; state: BowlingState } | { ok: false; code: BowlingErrorCode }

const emptyFrames = (): BowlingFrameRolls[] =>
  Array.from({ length: BOWLING_FRAMES }, () => ({ rolls: [] as number[] }))

/** Start a fresh match: 100 chips each and a fresh game on a fresh secret stream. */
export function newBowlingMatch(rolls: readonly number[]): BowlingState {
  if (!isBowlingRolls(rolls)) throw new Error('newBowlingMatch needs a full roll stream')
  return {
    phase: 'playing',
    handNumber: 1,
    chips: { player: BOWLING_START_CHIPS, dealer: BOWLING_START_CHIPS },
    frames: { player: emptyFrames(), dealer: emptyFrames() },
    turn: 'player',
    rolls: [...rolls],
    nextRollIndex: 0,
    lastRoll: null,
    result: null,
    winner: null,
    matchEndReason: null,
  }
}

/** The seat that must act: the bowler whose turn it is, or the seat seat asked for the next game. */
export function bowlingTurn(state: BowlingState): BowlingSeat | null {
  if (state.phase === 'matchOver') return null
  if (state.phase === 'gameOver') return 'player'
  return state.turn
}

/** Public position of the seat that is about to bowl. */
export type BowlingCurrent = { seat: BowlingSeat; frame: number; roll: number; standing: number; rolls: number[] }

export function bowlingCurrent(state: BowlingState): BowlingCurrent | null {
  if (state.phase !== 'playing') return null
  const seat = state.turn
  const frames = state.frames[seat]
  const index = frames.findIndex((frame, at) => !bowlingFrameComplete(frame.rolls, at))
  const rolled = frames[index]?.rolls ?? []
  return {
    seat,
    frame: index + 1,
    roll: rolled.length + 1,
    standing: bowlingStanding(rolled),
    rolls: [...rolled],
  }
}

export function bowlingLegal(state: BowlingState, seat: BowlingSeat): BowlingActionKind[] {
  if (state.phase === 'matchOver') return []
  if (state.phase === 'gameOver') return ['nextHand']
  return state.turn === seat ? ['roll'] : []
}

function settleGame(state: BowlingState): BowlingState {
  const playerTotal = bowlingScorecard(state.frames.player).total ?? 0
  const dealerTotal = bowlingScorecard(state.frames.dealer).total ?? 0
  const winner: BowlingSeat | null = playerTotal === dealerTotal ? null : playerTotal > dealerTotal ? 'player' : 'dealer'
  const chips = { ...state.chips }
  let stake = 0
  if (winner) {
    const loser = bowlingOther(winner)
    stake = Math.min(BOWLING_STAKE, chips[loser])
    chips[winner] += stake
    chips[loser] -= stake
  }
  const result: BowlingResult = { gameNumber: state.handNumber, winner, stake, playerTotal, dealerTotal }
  const broke = winner !== null && chips[bowlingOther(winner)] < BOWLING_STAKE
  return {
    ...state,
    chips,
    result,
    phase: broke ? 'matchOver' : 'gameOver',
    winner: broke ? winner : null,
    matchEndReason: broke ? 'chips' : null,
  }
}

/**
 * Apply one command for `actor`. Pure and deterministic. `nextHand` carries
 * the next game's fresh secret roll stream; the server injects it.
 */
export function applyBowling(state: BowlingState, actor: BowlingSeat, action: BowlingAction): BowlingApply {
  if (state.phase === 'matchOver') return { ok: false, code: 'wrong_phase' }
  if (action.type === 'nextHand') {
    if (state.phase !== 'gameOver' || !state.result) return { ok: false, code: 'illegal_action' }
    const rolls = (action as { rolls?: number[] }).rolls
    if (!isBowlingRolls(rolls)) return { ok: false, code: 'bad_deck' }
    return {
      ok: true,
      state: {
        ...state,
        phase: 'playing',
        handNumber: state.handNumber + 1,
        frames: { player: emptyFrames(), dealer: emptyFrames() },
        turn: 'player',
        rolls: [...rolls],
        nextRollIndex: 0,
        lastRoll: null,
        result: null,
        winner: null,
        matchEndReason: null,
      },
    }
  }
  if (state.phase !== 'playing') return { ok: false, code: 'wrong_phase' }
  if (state.turn !== actor) return { ok: false, code: 'wrong_turn' }
  if (action.type !== 'roll' || !isBowlingDelivery(action.delivery)) return { ok: false, code: 'illegal_action' }

  const frames = state.frames[actor]
  const frameIndex = frames.findIndex((frame, at) => !bowlingFrameComplete(frame.rolls, at))
  if (frameIndex < 0) return { ok: false, code: 'illegal_action' }
  const frame = frames[frameIndex]!
  const standing = bowlingStanding(frame.rolls)
  const roll = state.rolls[state.nextRollIndex] ?? 0
  const pins = bowlingRollOutcome(standing, action.delivery, roll)
  const nextRolls = [...frame.rolls, pins]
  const strike = standing === BOWLING_PINS && pins === BOWLING_PINS
  const spare = !strike && standing < BOWLING_PINS && pins === standing
  const nextFrames = frames.map((entry, index) => (index === frameIndex ? { rolls: nextRolls } : entry))
  const updatedFrames = { ...state.frames, [actor]: nextFrames }
  const lastRoll: BowlingLastRoll = {
    seat: actor,
    frame: frameIndex + 1,
    roll: nextRolls.length,
    delivery: action.delivery,
    pins,
    strike,
    spare,
    standingAfter: Math.max(0, standing - pins),
  }
  const frameDone = bowlingFrameComplete(nextRolls, frameIndex)
  const afterRoll: BowlingState = {
    ...state,
    frames: updatedFrames,
    nextRollIndex: state.nextRollIndex + 1,
    lastRoll,
  }
  if (!frameDone) return { ok: true, state: afterRoll }
  // Frame finished: the other seat bowls its frame; when both are through ten frames the game settles.
  const other = bowlingOther(actor)
  const allDone = (list: readonly BowlingFrameRolls[]): boolean =>
    list.every((entry, index) => bowlingFrameComplete(entry.rolls, index))
  if (allDone(nextFrames) && allDone(state.frames[other])) {
    return { ok: true, state: settleGame(afterRoll) }
  }
  return { ok: true, state: { ...afterRoll, turn: other } }
}

// ── Redacted per-seat view ───────────────────────────────────────────────────

export type BowlingView = {
  you: BowlingSeat
  phase: BowlingPhase
  turn: BowlingSeat
  handNumber: number
  chips: { player: number; dealer: number }
  stake: number
  frames: { player: BowlingFrameCard[]; dealer: BowlingFrameCard[] }
  totals: { player: number | null; dealer: number | null }
  current: BowlingCurrent | null
  legal: BowlingActionKind[]
  lastRoll: BowlingLastRoll | null
  result: BowlingResult | null
  winner: BowlingSeat | null
  matchEndReason: BowlingMatchEndReason | null
}

const viewCards = (frames: readonly BowlingFrameRolls[]): BowlingFrameCard[] =>
  bowlingScorecard(frames).frames.map((card) => ({ ...card, rolls: [...card.rolls], symbols: [...card.symbols] }))

export function bowlingView(state: BowlingState, you: BowlingSeat): BowlingView {
  const player = bowlingScorecard(state.frames.player)
  const dealer = bowlingScorecard(state.frames.dealer)
  return {
    you,
    phase: state.phase,
    turn: state.phase === 'playing' ? state.turn : you,
    handNumber: state.handNumber,
    chips: { ...state.chips },
    stake: BOWLING_STAKE,
    frames: { player: viewCards(state.frames.player), dealer: viewCards(state.frames.dealer) },
    totals: { player: player.total, dealer: dealer.total },
    current: bowlingCurrent(state),
    legal: bowlingLegal(state, you),
    lastRoll: state.lastRoll ? { ...state.lastRoll } : null,
    result: state.result
      ? { gameNumber: state.result.gameNumber, winner: state.result.winner, stake: state.result.stake, playerTotal: state.result.playerTotal, dealerTotal: state.result.dealerTotal }
      : null,
    winner: state.winner,
    matchEndReason: state.matchEndReason,
  }
}

// ── Legal bot ────────────────────────────────────────────────────────────────

/**
 * Pick a legal command from a redacted view only. On a full rack the hook has
 * the best strike chance; on a leave the straight has the best spare
 * conversion. Between games it asks for the next one.
 */
export function bowlingBotChoice(view: BowlingView): BowlingCommand | null {
  if (view.phase === 'gameOver') return view.legal.includes('nextHand') ? { type: 'nextHand' } : null
  if (view.phase !== 'playing' || view.turn !== view.you || !view.current) return null
  const delivery: BowlingDelivery = isFullRack(view.current.standing) ? 'hook' : 'straight'
  return { type: 'roll', delivery }
}
