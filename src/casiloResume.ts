// Reload recovery is session-scoped. Only a genuinely unfinished hand may
// resume; real play and settlement always go through the game's reducer/server.
import { isFullXiDachDeck, isXiDachCard, XI_DACH_STAKES, type XiDachCard, type XiDachState } from './casiloXiDach'
import { isFullHoldemDeck, isHoldemCard, HOLDEM_START_CHIPS, type HoldemCard, type HoldemState, type HoldemView } from './casiloHoldem'
import { classifyTienLen, isTienLenCard, TIEN_LEN_STAKE, type TienLenCard, type TienLenState } from './casiloTienLen'
import { isCasiloViewForGame, isValidCasiloCode, CASILO_MAX_TOKEN, type CasiloView } from './multiplayer/casiloProtocol'
import { casiloCardRoundActive, type CasiloCardGame } from './casiloRound'

export type { CasiloCardGame }
export type CasiloEscrowRecovery = { hand: number; held: number; participating: boolean; settled?: number }
export type CasiloLocalRecovery<G extends CasiloCardGame = CasiloCardGame> = {
  v: 1; mode: 'local'; game: G
  /** Carried Hold’em stack at this hand's opening, before its blinds. */
  startingChips?: number
  state: G extends 'xi-dach' ? XiDachState : G extends 'holdem' ? HoldemState : TienLenState
  escrow: CasiloEscrowRecovery
}
export type CasiloOnlineRecovery = {
  v: 1; mode: 'online'; game: CasiloCardGame; code: string; token: string
  /** A bet was sent, but its accepted view was not received before unloading. */
  pending?: true
  startingChips?: number
  /** Match identity bound to its escrow, to distinguish a rematch's hand 1. */
  table?: string
  /** Match whose next-hand/rematch command is still awaiting a reply. */
  pendingMatch?: string
  view?: CasiloView; escrow: CasiloEscrowRecovery
}
export type CasiloRoundRecovery = CasiloLocalRecovery | CasiloOnlineRecovery

export const casiloRoundStorageKey = (game: CasiloCardGame): string => `badminton-arcade.casilo.${game}.round.v1`

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null
}
function role(value: unknown): boolean { return value === 'player' || value === 'dealer' }
function money(value: unknown): boolean { return Number.isSafeInteger(value) && (value as number) >= 0 }
function chips(value: unknown): boolean {
  const sides = record(value)
  return !!sides && money(sides.player) && money(sides.dealer)
    && (sides.player as number) + (sides.dealer as number) === 200
}
function cards<C>(value: unknown, valid: (card: unknown) => card is C): C[] | null {
  return Array.isArray(value) && value.every(valid) ? value : null
}
function unfinishedEscrow(value: unknown, handNumber: number): CasiloEscrowRecovery | null {
  const saved = record(value)
  if (!saved || typeof saved.participating !== 'boolean' || !money(saved.hand) || !money(saved.held)) return null
  const escrow = { hand: saved.hand as number, held: saved.held as number, participating: saved.participating }
  if (escrow.participating) {
    if (saved.settled !== undefined || escrow.hand !== handNumber) return null
  } else {
    if (escrow.held !== 0 || escrow.hand !== 0 && escrow.hand !== handNumber
      || saved.settled !== undefined && (!money(saved.settled) || saved.settled !== escrow.hand)) return null
    if (saved.settled !== undefined) return { ...escrow, settled: saved.settled as number }
  }
  return escrow
}

function localXiDach(value: unknown): XiDachState | null {
  const state = record(value)
  if (!state || !casiloCardRoundActive('xi-dach', String(state.phase))) return null
  if (!Number.isSafeInteger(state.handNumber) || (state.handNumber as number) < 1
    || !Number.isSafeInteger(state.stake) || !XI_DACH_STAKES.includes(state.stake as number)) return null
  const hands = record(state.hands)
  const deck = cards(state.deck, isXiDachCard)
  const player = cards(hands?.player, isXiDachCard)
  const dealer = cards(hands?.dealer, isXiDachCard)
  if (!deck || !player || !dealer || player.length < 2 || dealer.length < 2 || player.length > 5 || dealer.length > 5) return null
  if (!chips(state.chips) || state.result !== null || state.winner !== null || state.matchEndReason !== null) return null
  return isFullXiDachDeck([...deck, ...player, ...dealer]) ? state as unknown as XiDachState : null
}

function localHoldem(value: unknown): HoldemState | null {
  const state = record(value)
  if (!state || !casiloCardRoundActive('holdem', String(state.phase))) return null
  if (!Number.isSafeInteger(state.handNumber) || (state.handNumber as number) < 1 || !role(state.button) || !role(state.toAct)) return null
  const board = cards(state.board, isHoldemCard)
  const deck = cards(state.deck, isHoldemCard)
  const hands = record(state.hole)
  const player = cards(hands?.player, isHoldemCard)
  const dealer = cards(hands?.dealer, isHoldemCard)
  const boardLength = state.phase === 'preflop' ? 0 : state.phase === 'flop' ? 3 : state.phase === 'turn' ? 4 : 5
  if (!deck || !board || !player || !dealer || player.length !== 2 || dealer.length !== 2 || board.length !== boardLength) return null
  if (!isFullHoldemDeck([...deck, ...board, ...player, ...dealer])) return null
  if (!record(state.chips) || !money((state.chips as HoldemState['chips']).player) || !money((state.chips as HoldemState['chips']).dealer)
    || !money(state.pot) || !Number.isSafeInteger(state.lastRaiseSize) || (state.lastRaiseSize as number) < 4) return null
  const committed = record(state.committed)
  const acted = record(state.acted)
  if (!committed || !money(committed.player) || !money(committed.dealer)
    || (state.chips as HoldemState['chips']).player + (state.chips as HoldemState['chips']).dealer
      + (state.pot as number) + (committed.player as number) + (committed.dealer as number) !== 200) return null
  if (!acted || typeof acted.player !== 'boolean' || typeof acted.dealer !== 'boolean') return null
  if (state.result !== null || state.winner !== null || state.matchEndReason !== null) return null
  return state as unknown as HoldemState
}

function localTienLen(value: unknown): TienLenState | null {
  const state = record(value)
  if (state?.phase !== 'playing' || !Number.isSafeInteger(state?.handNumber) || (state?.handNumber as number) < 1) return null
  if (!role(state.turn) || !role(state.leader) || typeof state.opening !== 'boolean' || !chips(state.chips)) return null
  const hands = record(state.hands)
  const player = cards(hands?.player, isTienLenCard)
  const dealer = cards(hands?.dealer, isTienLenCard)
  if (!player || !dealer || player.length < 1 || dealer.length < 1 || player.length > 13 || dealer.length > 13) return null
  let trickCards: TienLenCard[] = []
  if (state.trick !== null) {
    const trick = record(state.trick)
    const played = cards(trick?.cards, isTienLenCard)
    const combo = played ? classifyTienLen(played) : null
    if (!trick || !played || !combo || !role(trick.by) || combo.kind !== trick.kind || combo.length !== trick.length || combo.high !== trick.high) return null
    trickCards = played
  }
  const all = [...player, ...dealer, ...trickCards]
  if (new Set(all.map((card) => `${card.rank}:${card.suit}`)).size !== all.length) return null
  if (state.opening && !all.some((card) => card.rank === 3 && card.suit === 0)) return null
  if (state.result !== null || state.winner !== null || state.matchEndReason !== null) return null
  return state as unknown as TienLenState
}

function stateFor(game: CasiloCardGame, value: unknown): CasiloLocalRecovery['state'] | null {
  return game === 'xi-dach' ? localXiDach(value) : game === 'holdem' ? localHoldem(value) : localTienLen(value)
}

// The reserve is stored so reload never charges it again. Its amount is still
// derived from the validated hand, never from a mutable wallet-balance record.
function localEscrowMatches(game: CasiloCardGame, state: CasiloLocalRecovery['state'], escrow: CasiloEscrowRecovery, startingChips = HOLDEM_START_CHIPS): boolean {
  const held = game === 'xi-dach'
    ? (state as XiDachState).stake
    : game === 'holdem'
      ? startingChips - (state as HoldemState).chips.player
      : TIEN_LEN_STAKE
  return escrow.participating && escrow.hand === state.handNumber && escrow.held === held
}
function onlineEscrowMatches(game: CasiloCardGame, view: CasiloView, escrow: CasiloEscrowRecovery, startingChips = HOLDEM_START_CHIPS, pending = false): boolean {
  if (pending) return escrow.held === 0 && !escrow.participating && (escrow.hand === 0 || escrow.hand === view.handNumber)
  // A settled marker survives reload and makes replay purely observational.
  if (view.phase === 'handOver' || view.phase === 'matchOver') {
    return escrow.settled === view.handNumber && escrow.hand === view.handNumber && escrow.held === 0 && !escrow.participating
  }
  if (game === 'xi-dach' && 'stake' in view) {
    const paid = view.you === 'player' ? view.stake : 0
    // Observers can advance the free marker to a hand where they own no bet.
    const zeroXi = escrow.held === 0 && !escrow.participating && (escrow.hand === 0 || escrow.hand === view.handNumber)
    return paid > 0 ? escrow.participating && escrow.hand === view.handNumber && escrow.held === paid : zeroXi
  }
  if (game === 'holdem') {
    const projected = view as HoldemView
    // The view's pot already includes both committed entries. A hand may have
    // an odd all-in pot, and current-street chips must not be counted twice.
    if (projected.chips.player + projected.chips.dealer + projected.pot !== 200) return false
    // Every chip deducted from this seat was funded here. The neutral terminal
    // stack removes (rather than double-counts) the included award.
    if (game === 'holdem' && !escrow.participating && projected.result) return escrow.held === 0
    const paid = startingChips - projected.chips[projected.you]
    return escrow.participating && escrow.hand === view.handNumber && escrow.held === paid
  }
  if (!('stake' in view) || view.stake !== TIEN_LEN_STAKE) return false
  return escrow.participating && escrow.hand === view.handNumber && escrow.held === TIEN_LEN_STAKE
}

/** A corrupt or incompatible browser record is discarded, never trusted as rules. */
export function readCasiloRoundRecovery(game: CasiloCardGame): CasiloRoundRecovery | null {
  try {
    const key = casiloRoundStorageKey(game)
    const raw = sessionStorage.getItem(key)
    if (!raw) return null
    const saved = record(JSON.parse(raw))
    if (!saved || saved.v !== 1 || saved.game !== game) { sessionStorage.removeItem(key); return null }
    if (saved.mode === 'local') {
      const state = stateFor(game, saved.state)
      const escrow = state ? unfinishedEscrow(saved.escrow, state.handNumber) : null
      const startingChips = game === 'holdem' ? (money(saved.startingChips) ? saved.startingChips as number : HOLDEM_START_CHIPS) : undefined
      if (state && escrow && localEscrowMatches(game, state, escrow, startingChips)) {
        return { v: 1, mode: 'local', game, state, escrow, startingChips } as CasiloRoundRecovery
      }
    } else if (saved.mode === 'online' && typeof saved.code === 'string' && isValidCasiloCode(saved.code)
      && typeof saved.token === 'string' && saved.token.length >= 16 && saved.token.length <= CASILO_MAX_TOKEN) {
      const pending = saved.pending === true && game === 'xi-dach' && record(saved.view)?.phase === 'betting'
      const table = typeof saved.table === 'string' ? saved.table : undefined
      const pendingMatch = typeof saved.pendingMatch === 'string' ? saved.pendingMatch : undefined
      if (saved.view === undefined) {
        // A joined room may have accepted its first hand while this client's
        // first view is still in flight. Preserve only its proven seat/token;
        // never invent cards or fund an opening blind before that view arrives.
        const escrow = unfinishedEscrow(saved.escrow, 0)
        if (saved.pending === undefined && escrow && escrow.hand === 0 && escrow.held === 0 && !escrow.participating) {
          return { v: 1, mode: 'online', game, code: saved.code, token: saved.token, escrow, table,
            ...(game === 'holdem' ? { startingChips: money(saved.startingChips) ? saved.startingChips as number : HOLDEM_START_CHIPS } : {}) }
        }
      }
      if ((casiloCardRoundActive(game, String(saved.view && record(saved.view)?.phase)) || pending || record(saved.view)?.phase === 'handOver' || record(saved.view)?.phase === 'matchOver')
        && isCasiloViewForGame(game, saved.view)
        && (saved.pending === undefined || pending)) {
        const escrow = unfinishedEscrow(saved.escrow, saved.view.handNumber)
        const startingChips = game === 'holdem' ? (money(saved.startingChips) ? saved.startingChips as number : HOLDEM_START_CHIPS) : undefined
        if (escrow && onlineEscrowMatches(game, saved.view, escrow, startingChips, pending)) {
        return { v: 1, mode: 'online', game, code: saved.code, token: saved.token, view: saved.view, escrow, startingChips, table, ...(pending ? { pending: true as const } : {}), ...(pendingMatch ? { pendingMatch } : {}) }
        }
      }
    }
  } catch { /* storage can be disabled; the in-memory table still works */ }
  try { sessionStorage.removeItem(casiloRoundStorageKey(game)) } catch { /* see above */ }
  return null
}

function write(game: CasiloCardGame, recovery: CasiloRoundRecovery): void {
  try { sessionStorage.setItem(casiloRoundStorageKey(game), JSON.stringify(recovery)) } catch { /* memory-only fallback */ }
}
export function saveCasiloLocalRound<G extends CasiloCardGame>(game: G, state: CasiloLocalRecovery<G>['state'], escrow: CasiloEscrowRecovery, startingChips?: number): void {
  if (!escrow.participating || !casiloCardRoundActive(game, state.phase)) { clearCasiloRoundRecovery(game); return }
  write(game, { v: 1, mode: 'local', game, state, escrow, startingChips: game === 'holdem' ? startingChips ?? HOLDEM_START_CHIPS : undefined })
}
/** Persist a server-issued seat even before its first redacted view arrives. */
export function saveCasiloOnlineSeat(game: CasiloCardGame, code: string, token: string, escrow: CasiloEscrowRecovery, matchId?: string): void {
  if (!isValidCasiloCode(code) || token.length < 16 || token.length > CASILO_MAX_TOKEN) return
  // Never replace a richer active-hand record with an empty waiting receipt.
  if (escrow.participating || escrow.held !== 0 || escrow.hand !== 0 || escrow.settled !== undefined) return
  write(game, { v: 1, mode: 'online', game, code, token, escrow, table: matchId,
    ...(game === 'holdem' ? { startingChips: HOLDEM_START_CHIPS } : {}) })
}
export function saveCasiloOnlineRound(game: CasiloCardGame, code: string, token: string, view: CasiloView, escrow: CasiloEscrowRecovery, startingChips?: number, pending = false, pendingMatch?: string, matchId?: string): void {
  const reconnectable = (view.phase === 'handOver' || view.phase === 'matchOver')
    && escrow.settled === view.handNumber && escrow.hand === view.handNumber && !escrow.participating && escrow.held === 0
  if (!casiloCardRoundActive(game, view.phase) && !(pending && game === 'xi-dach' && view.phase === 'betting') && !reconnectable) {
    clearCasiloRoundRecovery(game)
    return
  }
  write(game, { v: 1, mode: 'online', game, code, token, view, escrow, table: matchId, startingChips: game === 'holdem' ? startingChips ?? HOLDEM_START_CHIPS : undefined, ...(pending ? { pending: true as const } : {}), ...(pendingMatch ? { pendingMatch } : {}) })
}
export function clearCasiloRoundRecovery(game: CasiloCardGame): void {
  try { sessionStorage.removeItem(casiloRoundStorageKey(game)) } catch { /* memory-only fallback */ }
}
export function recoveredCasiloOnlineView(game: CasiloCardGame): CasiloView | null {
  const recovery = readCasiloRoundRecovery(game)
  return recovery?.mode === 'online' ? recovery.view ?? null : null
}
