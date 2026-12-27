// Casilô — Cờ tướng (xiangqi) pure rules, per-seat view and the legal bot.
// No DOM, no Babylon, no server: the offline table and the authoritative
// Casilô room engine run this same reducer.
//
// House rules (also shown in the table's rules help):
// - Two seats on one board: 'player' (seat 0) plays red at the bottom and
//   moves first; 'dealer' (seat 1) plays black at the top. Players alternate
//   one move each; red moves first.
// - Board: 9 files (x 0..8) × 10 ranks (y 0..9). Red's palace is x 3..5,
//   y 0..2; black's palace is x 3..5, y 7..9. The river lies between y 4 and
//   y 5: elephants never cross it and soldiers gain sideways moves after it.
// - Pieces: general (K), advisor (A), elephant (E), horse (H), chariot (R),
//   cannon (C), soldier (P). Generals may not face each other on an open file
//   ("flying general" counts as check). A side that leaves its general in
//   check has not made a legal move.
// - A side with no legal move loses the game, whether in check (checkmate) or
//   not (stalemate). A game with 120 plies without a capture or a soldier
//   step forward is drawn. Three drawn games in a row end the match as a draw.
// - Play chips only exist inside a match: both seats start with 100 chips and
//   each game the winner takes the 25-chip stake from the loser (only what
//   that seat can cover); a drawn game pushes (no chips move). A seat that can
//   no longer cover the stake loses the match. No saved balance, no Xu change.

export type XiangqiColor = 'red' | 'black'
export type XiangqiPieceType = 'K' | 'A' | 'E' | 'H' | 'R' | 'C' | 'P'
export type XiangqiPiece = { type: XiangqiPieceType; color: XiangqiColor }
export type XiangqiSquare = { x: number; y: number }
export type XiangqiBoard = (XiangqiPiece | null)[]

export type XiangqiSide = 'player' | 'dealer'
export type XiangqiPhase = 'playing' | 'gameOver' | 'matchOver'
export type XiangqiActionKind = 'move' | 'nextHand'
export type XiangqiGameEndReason = 'checkmate' | 'stalemate' | 'noProgress'
export type XiangqiMatchEndReason = 'chips' | 'forfeit' | 'draws'

export const XIANGQI_FILES = 9
export const XIANGQI_RANKS = 10
export const XIANGQI_SQUARES = XIANGQI_FILES * XIANGQI_RANKS
export const XIANGQI_START_CHIPS = 100
export const XIANGQI_STAKE = 25
/** Plies without a capture or a soldier move before the game is drawn. */
export const XIANGQI_NO_PROGRESS_PLIES = 120
/** Consecutive drawn games that end the match as a draw. */
export const XIANGQI_DRAW_CAP = 3

export const xiangqiSideOf = (color: XiangqiColor): XiangqiSide => (color === 'red' ? 'player' : 'dealer')
export const xiangqiColorOf = (side: XiangqiSide): XiangqiColor => (side === 'player' ? 'red' : 'black')
export const xiangqiOpponent = (color: XiangqiColor): XiangqiColor => (color === 'red' ? 'black' : 'red')

// ── Geometry helpers ─────────────────────────────────────────────────────────

export const xiangqiIndex = (x: number, y: number): number => y * XIANGQI_FILES + x
export const xiangqiOnBoard = (x: number, y: number): boolean =>
  Number.isInteger(x) && Number.isInteger(y) && x >= 0 && x < XIANGQI_FILES && y >= 0 && y < XIANGQI_RANKS
export const xiangqiSameSquare = (a: XiangqiSquare, b: XiangqiSquare): boolean => a.x === b.x && a.y === b.y

const inPalace = (color: XiangqiColor, x: number, y: number): boolean =>
  x >= 3 && x <= 5 && (color === 'red' ? y >= 0 && y <= 2 : y >= 7 && y <= 9)
/** True when a red piece at y has crossed the river (y >= 5), or a black one (y <= 4). */
const crossedRiver = (color: XiangqiColor, y: number): boolean => (color === 'red' ? y >= 5 : y <= 4)
const onOwnSide = (color: XiangqiColor, y: number): boolean => (color === 'red' ? y <= 4 : y >= 5)

// ── Boards ───────────────────────────────────────────────────────────────────

const piece = (type: XiangqiPieceType, color: XiangqiColor): XiangqiPiece => ({ type, color })

/** Standard starting position: red at the bottom, black at the top. */
export function newXiangqiBoard(): XiangqiBoard {
  const board: XiangqiBoard = new Array(XIANGQI_SQUARES).fill(null)
  const back: XiangqiPieceType[] = ['R', 'H', 'E', 'A', 'K', 'A', 'E', 'H', 'R']
  for (let x = 0; x < XIANGQI_FILES; x += 1) {
    board[xiangqiIndex(x, 0)] = piece(back[x]!, 'red')
    board[xiangqiIndex(x, 9)] = piece(back[x]!, 'black')
  }
  for (const x of [1, 7]) {
    board[xiangqiIndex(x, 2)] = piece('C', 'red')
    board[xiangqiIndex(x, 7)] = piece('C', 'black')
  }
  for (const x of [0, 2, 4, 6, 8]) {
    board[xiangqiIndex(x, 3)] = piece('P', 'red')
    board[xiangqiIndex(x, 6)] = piece('P', 'black')
  }
  return board
}

export const xiangqiPieceAt = (board: XiangqiBoard, x: number, y: number): XiangqiPiece | null =>
  xiangqiOnBoard(x, y) ? board[xiangqiIndex(x, y)] ?? null : null

const copyBoard = (board: XiangqiBoard): XiangqiBoard =>
  board.map((entry) => (entry ? { type: entry.type, color: entry.color } : null))

export function xiangqiFindGeneral(board: XiangqiBoard, color: XiangqiColor): XiangqiSquare | null {
  for (let y = 0; y < XIANGQI_RANKS; y += 1) {
    for (let x = 0; x < XIANGQI_FILES; x += 1) {
      const entry = board[xiangqiIndex(x, y)]
      if (entry && entry.type === 'K' && entry.color === color) return { x, y }
    }
  }
  return null
}

export function isXiangqiSquare(value: unknown): value is XiangqiSquare {
  if (!value || typeof value !== 'object') return false
  const square = value as Record<string, unknown>
  return xiangqiOnBoard(square.x as number, square.y as number)
}

export function isXiangqiPiece(value: unknown): value is XiangqiPiece {
  if (!value || typeof value !== 'object') return false
  const entry = value as Record<string, unknown>
  return (entry.color === 'red' || entry.color === 'black')
    && typeof entry.type === 'string' && 'KAEHRCP'.includes(entry.type) && entry.type.length === 1
}

// ── Pseudo-legal moves (ignore own-general safety) ──────────────────────────

/** Squares a piece on `from` attacks or moves to, ignoring whether that leaves its own general in check. */
export function xiangqiPseudoMoves(board: XiangqiBoard, from: XiangqiSquare): XiangqiSquare[] {
  const move = xiangqiPieceAt(board, from.x, from.y)
  if (!move) return []
  const { color, type } = move
  const out: XiangqiSquare[] = []
  const push = (x: number, y: number, canCaptureOwn = false): boolean => {
    if (!xiangqiOnBoard(x, y)) return false
    const target = board[xiangqiIndex(x, y)] ?? null
    if (target && target.color === color && !canCaptureOwn) return false
    out.push({ x, y })
    return true
  }
  switch (type) {
    case 'K': {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const x = from.x + dx
        const y = from.y + dy
        if (inPalace(color, x, y)) push(x, y)
      }
      // Flying general: the general attacks the opposing general along an open file.
      const enemy = xiangqiFindGeneral(board, xiangqiOpponent(color))
      if (enemy && enemy.x === from.x) {
        const step = enemy.y > from.y ? 1 : -1
        let clear = true
        for (let y = from.y + step; y !== enemy.y; y += step) {
          if (board[xiangqiIndex(from.x, y)]) { clear = false; break }
        }
        if (clear) out.push({ x: enemy.x, y: enemy.y })
      }
      break
    }
    case 'A': {
      for (const [dx, dy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
        const x = from.x + dx
        const y = from.y + dy
        if (inPalace(color, x, y)) push(x, y)
      }
      break
    }
    case 'E': {
      for (const [dx, dy] of [[2, 2], [2, -2], [-2, 2], [-2, -2]] as const) {
        const x = from.x + dx
        const y = from.y + dy
        if (!xiangqiOnBoard(x, y) || !onOwnSide(color, y)) continue
        const eyeX = from.x + dx / 2
        const eyeY = from.y + dy / 2
        if (board[xiangqiIndex(eyeX, eyeY)]) continue // blocked eye
        push(x, y)
      }
      break
    }
    case 'H': {
      // (dx, dy, legX, legY): the leg is the orthogonal square next to the horse.
      const jumps: [number, number, number, number][] = [
        [2, 1, 1, 0], [2, -1, 1, 0], [-2, 1, -1, 0], [-2, -1, -1, 0],
        [1, 2, 0, 1], [-1, 2, 0, 1], [1, -2, 0, -1], [-1, -2, 0, -1],
      ]
      for (const [dx, dy, lx, ly] of jumps) {
        if (board[xiangqiIndex(from.x + lx, from.y + ly)]) continue
        push(from.x + dx, from.y + dy)
      }
      break
    }
    case 'R': {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        let x = from.x + dx
        let y = from.y + dy
        while (xiangqiOnBoard(x, y)) {
          const target = board[xiangqiIndex(x, y)]
          if (target) {
            if (target.color !== color) out.push({ x, y })
            break
          }
          out.push({ x, y })
          x += dx
          y += dy
        }
      }
      break
    }
    case 'C': {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        let x = from.x + dx
        let y = from.y + dy
        // Slide over empty squares; the first piece is the screen; the next one is the capture.
        while (xiangqiOnBoard(x, y) && !board[xiangqiIndex(x, y)]) {
          out.push({ x, y })
          x += dx
          y += dy
        }
        if (!xiangqiOnBoard(x, y)) continue
        x += dx
        y += dy
        while (xiangqiOnBoard(x, y) && !board[xiangqiIndex(x, y)]) {
          x += dx
          y += dy
        }
        if (!xiangqiOnBoard(x, y)) continue
        const target = board[xiangqiIndex(x, y)]!
        if (target.color !== color) out.push({ x, y })
      }
      break
    }
    case 'P': {
      const forward = color === 'red' ? 1 : -1
      // Push forward (a soldier reaching the last rank has no forward move).
      push(from.x, from.y + forward)
      if (crossedRiver(color, from.y)) {
        push(from.x + 1, from.y)
        push(from.x - 1, from.y)
      }
      break
    }
  }
  return out
}

// ── Check, legality and move application ────────────────────────────────────

/**
 * True when `color`'s general is attacked (including facing the opposing
 * general on an open file). Targeted attack scan: O(1) around the palace.
 */
export function xiangqiInCheck(board: XiangqiBoard, color: XiangqiColor): boolean {
  const general = xiangqiFindGeneral(board, color)
  if (!general) return true
  const enemy = xiangqiOpponent(color)
  const gx = general.x
  const gy = general.y
  const at = (x: number, y: number): XiangqiPiece | null => (xiangqiOnBoard(x, y) ? board[xiangqiIndex(x, y)] ?? null : null)
  // Orthogonal rays: the first piece is a chariot (or the facing general), the second is a cannon.
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    let x = gx + dx
    let y = gy + dy
    let seen = 0
    while (xiangqiOnBoard(x, y)) {
      const entry = board[xiangqiIndex(x, y)]
      if (entry) {
        if (seen === 0) {
          if (entry.color === enemy && (entry.type === 'R' || (entry.type === 'K' && dx === 0))) return true
          // A general adjacent orthogonally also attacks (one palace step).
          if (entry.color === enemy && entry.type === 'K' && Math.abs(x - gx) + Math.abs(y - gy) === 1) return true
          seen = 1
        } else {
          if (entry.color === enemy && entry.type === 'C') return true
          break
        }
      }
      x += dx
      y += dy
    }
  }
  // Horses: an enemy horse attacks the general when its leg square is empty.
  for (const [dx, dy] of [[2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [-1, 2], [1, -2], [-1, -2]] as const) {
    const horse = at(gx + dx, gy + dy)
    if (!horse || horse.color !== enemy || horse.type !== 'H') continue
    const legX = gx + dx - (Math.abs(dx) === 2 ? Math.sign(dx) : 0)
    const legY = gy + dy - (Math.abs(dy) === 2 ? Math.sign(dy) : 0)
    if (!at(legX, legY)) return true
  }
  // Soldiers: an enemy soldier one step ahead of its own advance, or beside the general after crossing the river.
  const enemyForward = enemy === 'red' ? 1 : -1
  // A soldier attacks the square one step ahead of it: to hit (gx, gy) it stands at gy - enemyForward.
  const ahead = at(gx, gy - enemyForward)
  if (ahead && ahead.color === enemy && ahead.type === 'P') return true
  for (const dx of [-1, 1]) {
    const beside = at(gx + dx, gy)
    if (beside && beside.color === enemy && beside.type === 'P' && crossedRiver(enemy, gy)) return true
  }
  return false
}

/** Board after moving the piece on `from` to `to`, with `to` required to be a pseudo-legal destination. */
export function xiangqiBoardAfter(board: XiangqiBoard, from: XiangqiSquare, to: XiangqiSquare): XiangqiBoard | null {
  const moving = xiangqiPieceAt(board, from.x, from.y)
  if (!moving) return null
  const legal = xiangqiPseudoMoves(board, from).some((square) => square.x === to.x && square.y === to.y)
  if (!legal) return null
  const next = copyBoard(board)
  next[xiangqiIndex(to.x, to.y)] = { type: moving.type, color: moving.color }
  next[xiangqiIndex(from.x, from.y)] = null
  return next
}

export type XiangqiMove = { from: XiangqiSquare; to: XiangqiSquare; piece: XiangqiPiece; captured: XiangqiPiece | null }

/** Every legal move for `color` (after the move its own general is not in check). Deterministic order. */
export function xiangqiLegalMoves(board: XiangqiBoard, color: XiangqiColor): XiangqiMove[] {
  const work = copyBoard(board)
  const out: XiangqiMove[] = []
  for (let y = 0; y < XIANGQI_RANKS; y += 1) {
    for (let x = 0; x < XIANGQI_FILES; x += 1) {
      const moving = work[xiangqiIndex(x, y)]
      if (!moving || moving.color !== color) continue
      for (const to of xiangqiPseudoMoves(work, { x, y })) {
        const toIndex = xiangqiIndex(to.x, to.y)
        const fromIndex = xiangqiIndex(x, y)
        const captured = work[toIndex] ?? null
        work[toIndex] = moving
        work[fromIndex] = null
        if (!xiangqiInCheck(work, color)) {
          out.push({ from: { x, y }, to, piece: { type: moving.type, color: moving.color }, captured: captured ? { type: captured.type, color: captured.color } : null })
        }
        work[toIndex] = captured
        work[fromIndex] = moving
      }
    }
  }
  return out
}

/** True when `color` has any legal move in this position. */
export const xiangqiHasLegalMove = (board: XiangqiBoard, color: XiangqiColor): boolean =>
  xiangqiLegalMoves(board, color).length > 0

// ── State, result, reducer ───────────────────────────────────────────────────

export type XiangqiLastMove = {
  color: XiangqiColor
  from: XiangqiSquare
  to: XiangqiSquare
  piece: XiangqiPieceType
  captured: XiangqiPieceType | null
}

export type XiangqiResult = {
  gameNumber: number
  /** Winning colour, or null for a draw. */
  winner: XiangqiColor | null
  reason: XiangqiGameEndReason
  /** Play chips the winner took (0 on a draw). */
  stake: number
}

export type XiangqiState = {
  phase: XiangqiPhase
  /** Game number inside the match (starts at 1). */
  handNumber: number
  chips: { player: number; dealer: number }
  board: XiangqiBoard
  turn: XiangqiColor
  /** Plies played in this game. */
  ply: number
  /** Plies since the last capture or soldier move (draw at the limit). */
  quietPlies: number
  lastMove: XiangqiLastMove | null
  /** Drawn games in a row so far in this match. */
  drawsInRow: number
  result: XiangqiResult | null
  winner: XiangqiSide | null
  matchEndReason: XiangqiMatchEndReason | null
}

export type XiangqiCommand =
  | { type: 'move'; from: XiangqiSquare; to: XiangqiSquare }
  | { type: 'nextHand' }

export type XiangqiAction = XiangqiCommand

export type XiangqiErrorCode = 'wrong_phase' | 'wrong_turn' | 'illegal_action'
export type XiangqiApply = { ok: true; state: XiangqiState } | { ok: false; code: XiangqiErrorCode }

const freshGameState = (chips: { player: number; dealer: number }, handNumber: number, drawsInRow: number): XiangqiState => ({
  phase: 'playing',
  handNumber,
  chips: { ...chips },
  board: newXiangqiBoard(),
  turn: 'red',
  ply: 0,
  quietPlies: 0,
  lastMove: null,
  drawsInRow,
  result: null,
  winner: null,
  matchEndReason: null,
})

/** Start a fresh match: 100 chips each, game 1, red to move. */
export function newXiangqiMatch(): XiangqiState {
  return freshGameState({ player: XIANGQI_START_CHIPS, dealer: XIANGQI_START_CHIPS }, 1, 0)
}

/** The seat that must act: the side to move, or the seat asked for the next game. */
export function xiangqiTurn(state: XiangqiState): XiangqiSide | null {
  if (state.phase === 'matchOver') return null
  if (state.phase === 'gameOver') return 'player'
  return xiangqiSideOf(state.turn)
}

export function xiangqiLegal(state: XiangqiState, side: XiangqiSide): XiangqiActionKind[] {
  if (state.phase === 'matchOver') return []
  if (state.phase === 'gameOver') return ['nextHand']
  return state.turn === xiangqiColorOf(side) ? ['move'] : []
}

function endGame(state: XiangqiState, winner: XiangqiColor | null, reason: XiangqiGameEndReason, nextBoard: XiangqiBoard): XiangqiState {
  let stake = 0
  const chips = { ...state.chips }
  if (winner) {
    const winnerSide = xiangqiSideOf(winner)
    const loserSide = winner === 'red' ? 'dealer' : 'player'
    stake = Math.min(XIANGQI_STAKE, chips[loserSide])
    chips[winnerSide] += stake
    chips[loserSide] -= stake
  }
  const result: XiangqiResult = { gameNumber: state.handNumber, winner, reason, stake }
  const drawsInRow = winner === null ? state.drawsInRow + 1 : 0
  const broke = winner !== null && chips[winner === 'red' ? 'dealer' : 'player'] < XIANGQI_STAKE
  const drawnOut = winner === null && drawsInRow >= XIANGQI_DRAW_CAP
  const matchOver = broke || drawnOut
  return {
    ...state,
    board: nextBoard,
    chips,
    result,
    drawsInRow,
    phase: matchOver ? 'matchOver' : 'gameOver',
    winner: matchOver ? (winner ? xiangqiSideOf(winner) : null) : null,
    matchEndReason: matchOver ? (drawnOut ? 'draws' : 'chips') : null,
  }
}

/** Apply one command for `side`. Pure and deterministic. */
export function applyXiangqi(state: XiangqiState, side: XiangqiSide, action: XiangqiAction): XiangqiApply {
  if (state.phase === 'matchOver') return { ok: false, code: 'wrong_phase' }
  if (action.type === 'nextHand') {
    if (state.phase !== 'gameOver' || !state.result) return { ok: false, code: 'illegal_action' }
    // Draws in a row only reset after a decisive game; a drawn game keeps the count alive.
    return { ok: true, state: freshGameState(state.chips, state.handNumber + 1, state.drawsInRow) }
  }
  if (state.phase !== 'playing') return { ok: false, code: 'wrong_phase' }
  const color = xiangqiColorOf(side)
  if (state.turn !== color) return { ok: false, code: 'wrong_turn' }
  if (action.type !== 'move' || !isXiangqiSquare(action.from) || !isXiangqiSquare(action.to)) return { ok: false, code: 'illegal_action' }
  const { from, to } = action
  const moving = xiangqiPieceAt(state.board, from.x, from.y)
  if (!moving || moving.color !== color) return { ok: false, code: 'illegal_action' }
  const nextBoard = xiangqiBoardAfter(state.board, from, to)
  if (!nextBoard) return { ok: false, code: 'illegal_action' }
  if (xiangqiInCheck(nextBoard, color)) return { ok: false, code: 'illegal_action' }
  const captured = xiangqiPieceAt(state.board, to.x, to.y)
  const lastMove: XiangqiLastMove = {
    color, from: { ...from }, to: { ...to }, piece: moving.type, captured: captured?.type ?? null,
  }
  // A capture or a soldier's step forward (never backwards; sideways steps are not progress) resets the quiet counter.
  const soldierAdvanced = moving.type === 'P' && (color === 'red' ? to.y > from.y : to.y < from.y)
  const quiet = captured !== null || soldierAdvanced ? 0 : state.quietPlies + 1
  const afterMove: XiangqiState = {
    ...state,
    board: nextBoard,
    turn: xiangqiOpponent(color),
    ply: state.ply + 1,
    quietPlies: quiet,
    lastMove,
  }
  const enemy = xiangqiOpponent(color)
  const enemyMoves = xiangqiLegalMoves(nextBoard, enemy)
  if (enemyMoves.length === 0) {
    // No legal move loses in cờ tướng, whether or not the general is in check.
    return { ok: true, state: endGame(afterMove, color, xiangqiInCheck(nextBoard, enemy) ? 'checkmate' : 'stalemate', nextBoard) }
  }
  if (quiet >= XIANGQI_NO_PROGRESS_PLIES) {
    return { ok: true, state: endGame(afterMove, null, 'noProgress', nextBoard) }
  }
  return { ok: true, state: afterMove }
}

// ── Per-seat view ────────────────────────────────────────────────────────────

export type XiangqiView = {
  you: XiangqiSide
  /** Colour this seat plays. */
  side: XiangqiColor
  phase: XiangqiPhase
  turn: XiangqiColor
  handNumber: number
  chips: { player: number; dealer: number }
  stake: number
  /** 90 squares, row by row from y = 0 (red's back rank) to y = 9. */
  board: (XiangqiPiece | null)[]
  /** True when the side to move is in check. */
  inCheck: boolean
  ply: number
  quietPlies: number
  lastMove: XiangqiLastMove | null
  legal: XiangqiActionKind[]
  drawsInRow: number
  result: XiangqiResult | null
  winner: XiangqiSide | null
  matchEndReason: XiangqiMatchEndReason | null
}

export function xiangqiView(state: XiangqiState, you: XiangqiSide): XiangqiView {
  const side = xiangqiColorOf(you)
  return {
    you,
    side,
    phase: state.phase,
    turn: state.turn,
    handNumber: state.handNumber,
    chips: { ...state.chips },
    stake: XIANGQI_STAKE,
    board: copyBoard(state.board),
    inCheck: state.phase === 'playing' ? xiangqiInCheck(state.board, state.turn) : false,
    ply: state.ply,
    quietPlies: state.quietPlies,
    lastMove: state.lastMove
      ? { color: state.lastMove.color, from: { ...state.lastMove.from }, to: { ...state.lastMove.to }, piece: state.lastMove.piece, captured: state.lastMove.captured }
      : null,
    legal: xiangqiLegal(state, you),
    drawsInRow: state.drawsInRow,
    result: state.result ? { ...state.result } : null,
    winner: state.winner,
    matchEndReason: state.matchEndReason,
  }
}

// ── Legal bot (alpha-beta on the public board) ──────────────────────────────

const XIANGQI_VALUES: Record<XiangqiPieceType, number> = {
  K: 100_000, R: 900, C: 450, H: 400, E: 200, A: 200, P: 100,
}
const MATE_SCORE = 90_000
const BOT_DEPTH = 3

/** Static evaluation in centipawn-like units from red's point of view. */
export function xiangqiEvaluate(board: XiangqiBoard): number {
  let score = 0
  for (let y = 0; y < XIANGQI_RANKS; y += 1) {
    for (let x = 0; x < XIANGQI_FILES; x += 1) {
      const entry = board[xiangqiIndex(x, y)]
      if (!entry) continue
      let value = XIANGQI_VALUES[entry.type]
      if (entry.type === 'P') {
        // Soldiers grow more valuable as they advance and after crossing the river.
        const advance = entry.color === 'red' ? y : 9 - y
        value += advance * 8
        if (crossedRiver(entry.color, y)) value += 60
      }
      score += entry.color === 'red' ? value : -value
    }
  }
  return score
}

const moveOrder = (moves: XiangqiMove[]): XiangqiMove[] =>
  [...moves].sort((a, b) => {
    const av = a.captured ? XIANGQI_VALUES[a.captured.type] * 10 - XIANGQI_VALUES[a.piece.type] : 0
    const bv = b.captured ? XIANGQI_VALUES[b.captured.type] * 10 - XIANGQI_VALUES[b.piece.type] : 0
    return bv - av
  })

/** Apply one move on a working board in place; returns what is needed to undo it. */
function playOn(work: XiangqiBoard, move: XiangqiMove): { to: number; from: number; captured: XiangqiPiece | null; moving: XiangqiPiece } {
  const to = xiangqiIndex(move.to.x, move.to.y)
  const from = xiangqiIndex(move.from.x, move.from.y)
  const captured = work[to] ?? null
  const moving = work[from]!
  work[to] = moving
  work[from] = null
  return { to, from, captured, moving }
}

function undoOn(work: XiangqiBoard, undo: { to: number; from: number; captured: XiangqiPiece | null; moving: XiangqiPiece }): void {
  work[undo.from] = undo.moving
  work[undo.to] = undo.captured
}

function search(work: XiangqiBoard, color: XiangqiColor, depth: number, alpha: number, beta: number): number {
  const moves = xiangqiLegalMoves(work, color)
  if (moves.length === 0) return -MATE_SCORE + (BOT_DEPTH - depth) // no legal move loses
  if (depth <= 0) {
    const evalRed = xiangqiEvaluate(work)
    return color === 'red' ? evalRed : -evalRed
  }
  let best = -Infinity
  for (const move of moveOrder(moves)) {
    const undo = playOn(work, move)
    const score = -search(work, xiangqiOpponent(color), depth - 1, -beta, -alpha)
    undoOn(work, undo)
    if (score > best) best = score
    if (best > alpha) alpha = best
    if (alpha >= beta) break
  }
  return best
}

/** Best legal move for `color` from the public board, or null when none exists. */
export function xiangqiBestMove(board: XiangqiBoard, color: XiangqiColor): { from: XiangqiSquare; to: XiangqiSquare } | null {
  const moves = xiangqiLegalMoves(board, color)
  if (moves.length === 0) return null
  if (moves.length === 1) return { from: { ...moves[0]!.from }, to: { ...moves[0]!.to } }
  const work = copyBoard(board)
  let bestMove = moves[0]!
  let best = -Infinity
  let alpha = -Infinity
  for (const move of moveOrder(moves)) {
    const undo = playOn(work, move)
    const score = -search(work, xiangqiOpponent(color), BOT_DEPTH - 1, -Infinity, -alpha)
    undoOn(work, undo)
    if (score > best) { best = score; bestMove = move; alpha = Math.max(alpha, best) }
  }
  return { from: { ...bestMove.from }, to: { ...bestMove.to } }
}

/**
 * Pick a legal command from the seat's view only (cờ tướng is perfect
 * information, so the public board is all the bot ever reads).
 */
export function xiangqiBotChoice(view: XiangqiView): XiangqiCommand | null {
  if (view.phase === 'gameOver') return view.legal.includes('nextHand') ? { type: 'nextHand' } : null
  if (view.phase !== 'playing') return null
  if (view.turn !== view.side) return null
  const move = xiangqiBestMove(view.board, view.side)
  return move ? { type: 'move', from: move.from, to: move.to } : null
}
