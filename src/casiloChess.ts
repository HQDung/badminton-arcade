// Casilô — cờ vua (chess) pure rules, per-seat view and the legal bot.
// No DOM, no Babylon, no server: the offline table and the authoritative
// Casilô room engine run this same reducer.
//
// House rules (also shown in the table's rules help):
// - Two seats on one board: 'player' (seat 0) plays white at the bottom and
//   moves first; 'dealer' (seat 1) plays black at the top. Players alternate
//   one move each; white moves first.
// - Board: 8 files (x 0..7 = a..h) × 8 ranks (y 0..7 = 1..8). Standard chess
//   moves: king, queen, rook, bishop, knight and pawn, including castling
//   (kingside and queenside, not out of, through or into check), en passant
//   and promotion (queen, rook, bishop or knight).
// - A move that leaves the mover's own king in check is illegal.
// - A side with no legal move loses when in check (checkmate); with no legal
//   move and not in check the game is drawn (stalemate).
// - A game is also drawn after 100 plies without a capture or a pawn move
//   (the fifty-move rule), on a third occurrence of the same position
//   (threefold repetition), or when neither side can possibly mate
//   (king against king, or king and one minor piece against king).
// - Three drawn games in a row draw the match.
// - Table stacks track 100 starting units inside a match: each game the winner
//   takes the 25-unit stake from the loser (only what that seat can cover); a
//   drawn game pushes. A seat that can no longer cover the stake loses the match.
//   The table's UI converts these stakes to the app's shared Xu escrow.

export type ChessColor = 'white' | 'black'
export type ChessPieceType = 'K' | 'Q' | 'R' | 'B' | 'N' | 'P'
export type ChessPiece = { type: ChessPieceType; color: ChessColor }
export type ChessSquare = { x: number; y: number }
export type ChessBoard = (ChessPiece | null)[]

export type ChessSide = 'player' | 'dealer'
export type ChessPhase = 'playing' | 'gameOver' | 'matchOver'
export type ChessActionKind = 'move' | 'nextHand'
export type ChessGameEndReason = 'checkmate' | 'stalemate' | 'fiftyMove' | 'repetition' | 'insufficientMaterial'
export type ChessMatchEndReason = 'chips' | 'forfeit' | 'draws'

export const CHESS_FILES = 8
export const CHESS_RANKS = 8
export const CHESS_SQUARES = CHESS_FILES * CHESS_RANKS
export const CHESS_START_CHIPS = 100
export const CHESS_STAKE = 25
/** Plies without a capture or a pawn move before the game is drawn (fifty-move rule). */
export const CHESS_FIFTY_MOVE_PLIES = 100
/** Consecutive drawn games that end the match as a draw. */
export const CHESS_DRAW_CAP = 3
export const CHESS_PROMOTIONS: readonly ChessPieceType[] = ['Q', 'R', 'B', 'N']

export const chessSideOf = (color: ChessColor): ChessSide => (color === 'white' ? 'player' : 'dealer')
export const chessColorOf = (side: ChessSide): ChessColor => (side === 'player' ? 'white' : 'black')
export const chessOpponent = (color: ChessColor): ChessColor => (color === 'white' ? 'black' : 'white')

// ── Geometry helpers ─────────────────────────────────────────────────────────

export const chessIndex = (x: number, y: number): number => y * CHESS_FILES + x
export const chessOnBoard = (x: number, y: number): boolean =>
  Number.isInteger(x) && Number.isInteger(y) && x >= 0 && x < CHESS_FILES && y >= 0 && y < CHESS_RANKS
export const isChessSquare = (value: unknown): value is ChessSquare => {
  if (!value || typeof value !== 'object') return false
  const square = value as Record<string, unknown>
  return chessOnBoard(square.x as number, square.y as number)
}
export const isChessPiece = (value: unknown): value is ChessPiece => {
  if (!value || typeof value !== 'object') return false
  const entry = value as Record<string, unknown>
  return (entry.color === 'white' || entry.color === 'black')
    && typeof entry.type === 'string' && entry.type.length === 1 && 'KQRBNP'.includes(entry.type)
}
export const isChessPromotion = (value: unknown): value is ChessPieceType =>
  value === 'Q' || value === 'R' || value === 'B' || value === 'N'

/** Algebraic name of a square: file a..h + rank 1..8. */
export const chessSquareName = (square: ChessSquare): string =>
  `${'abcdefgh'[square.x]}${square.y + 1}`

export const chessPieceAt = (board: ChessBoard, x: number, y: number): ChessPiece | null =>
  chessOnBoard(x, y) ? board[chessIndex(x, y)] ?? null : null

const copyBoard = (board: ChessBoard): ChessBoard =>
  board.map((entry) => (entry ? { type: entry.type, color: entry.color } : null))

// ── Boards and position ──────────────────────────────────────────────────────

/** Standard starting position: white at the bottom (y = 0..1), black at the top (y = 6..7). */
export function newChessBoard(): ChessBoard {
  const board: ChessBoard = new Array(CHESS_SQUARES).fill(null)
  const back: ChessPieceType[] = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R']
  for (let x = 0; x < CHESS_FILES; x += 1) {
    board[chessIndex(x, 0)] = { type: back[x]!, color: 'white' }
    board[chessIndex(x, 7)] = { type: back[x]!, color: 'black' }
    board[chessIndex(x, 1)] = { type: 'P', color: 'white' }
    board[chessIndex(x, 6)] = { type: 'P', color: 'black' }
  }
  return board
}

export type ChessCastling = { whiteK: boolean; whiteQ: boolean; blackK: boolean; blackQ: boolean }

export type ChessPosition = {
  board: ChessBoard
  turn: ChessColor
  castling: ChessCastling
  /** En passant target square (the square behind the pawn that just moved two), or null. */
  ep: ChessSquare | null
}

export const chessStartPosition = (): ChessPosition => ({
  board: newChessBoard(),
  turn: 'white',
  castling: { whiteK: true, whiteQ: true, blackK: true, blackQ: true },
  ep: null,
})

export type ChessMove = {
  from: ChessSquare
  to: ChessSquare
  piece: ChessPieceType
  color: ChessColor
  captured: ChessPieceType | null
  promotion: ChessPieceType | null
  /** 'K' kingside, 'Q' queenside, or null. */
  castle: 'K' | 'Q' | null
  enPassant: boolean
}

export function chessFindKing(board: ChessBoard, color: ChessColor): ChessSquare | null {
  for (let y = 0; y < CHESS_RANKS; y += 1) {
    for (let x = 0; x < CHESS_FILES; x += 1) {
      const entry = board[chessIndex(x, y)]
      if (entry && entry.type === 'K' && entry.color === color) return { x, y }
    }
  }
  return null
}

// ── Attack detection ─────────────────────────────────────────────────────────

const KNIGHT_OFFSETS: readonly [number, number][] = [[2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [-1, 2], [1, -2], [-1, -2]]
const KING_OFFSETS: readonly [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]
const ROOK_DIRS: readonly [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]]
const BISHOP_DIRS: readonly [number, number][] = [[1, 1], [1, -1], [-1, 1], [-1, -1]]

/** True when `square` is attacked by any piece of `byColor` on `board`. */
export function chessAttacked(board: ChessBoard, square: ChessSquare, byColor: ChessColor): boolean {
  const at = (x: number, y: number): ChessPiece | null => (chessOnBoard(x, y) ? board[chessIndex(x, y)] ?? null : null)
  // Pawns: a white pawn attacks upward (y+1), so a square is attacked by a white pawn standing at y-1.
  const pawnY = byColor === 'white' ? square.y - 1 : square.y + 1
  for (const dx of [-1, 1]) {
    const pawn = at(square.x + dx, pawnY)
    if (pawn && pawn.color === byColor && pawn.type === 'P') return true
  }
  for (const [dx, dy] of KNIGHT_OFFSETS) {
    const horse = at(square.x + dx, square.y + dy)
    if (horse && horse.color === byColor && horse.type === 'N') return true
  }
  for (const [dx, dy] of KING_OFFSETS) {
    const king = at(square.x + dx, square.y + dy)
    if (king && king.color === byColor && king.type === 'K') return true
  }
  for (const [dx, dy] of ROOK_DIRS) {
    let x = square.x + dx
    let y = square.y + dy
    while (chessOnBoard(x, y)) {
      const entry = board[chessIndex(x, y)]
      if (entry) {
        if (entry.color === byColor && (entry.type === 'R' || entry.type === 'Q')) return true
        break
      }
      x += dx
      y += dy
    }
  }
  for (const [dx, dy] of BISHOP_DIRS) {
    let x = square.x + dx
    let y = square.y + dy
    while (chessOnBoard(x, y)) {
      const entry = board[chessIndex(x, y)]
      if (entry) {
        if (entry.color === byColor && (entry.type === 'B' || entry.type === 'Q')) return true
        break
      }
      x += dx
      y += dy
    }
  }
  return false
}

export function chessInCheck(board: ChessBoard, color: ChessColor): boolean {
  const king = chessFindKing(board, color)
  if (!king) return true
  return chessAttacked(board, king, chessOpponent(color))
}

// ── Move generation ──────────────────────────────────────────────────────────

/** Pseudo-legal moves for the piece on `from` (no self-check filter; castling checks the path only). */
export function chessPseudoMoves(position: ChessPosition, from: ChessSquare): ChessMove[] {
  const { board, castling, ep } = position
  const moving = chessPieceAt(board, from.x, from.y)
  if (!moving) return []
  const { color, type } = moving
  const out: ChessMove[] = []
  const base = (to: ChessSquare, extra: Partial<ChessMove> = {}): ChessMove => ({
    from: { x: from.x, y: from.y }, to, piece: type, color,
    captured: chessPieceAt(board, to.x, to.y)?.type ?? null,
    promotion: null, castle: null, enPassant: false, ...extra,
  })
  const pushPawn = (x: number, y: number) => {
    if (!chessOnBoard(x, y) || board[chessIndex(x, y)]) return
    const lastRank = color === 'white' ? y === 7 : y === 0
    const to = { x, y }
    if (lastRank) for (const promotion of CHESS_PROMOTIONS) out.push(base(to, { promotion }))
    else out.push(base(to))
  }
  const pushPawnCapture = (x: number, y: number) => {
    if (!chessOnBoard(x, y)) return
    const target = board[chessIndex(x, y)]
    const to = { x, y }
    const lastRank = color === 'white' ? y === 7 : y === 0
    if (target && target.color !== color) {
      if (lastRank) for (const promotion of CHESS_PROMOTIONS) out.push(base(to, { captured: target.type, promotion }))
      else out.push(base(to, { captured: target.type }))
    } else if (!target && ep && ep.x === x && ep.y === y) {
      out.push(base(to, { captured: 'P', enPassant: true }))
    }
  }
  switch (type) {
    case 'P': {
      const dir = color === 'white' ? 1 : -1
      const startY = color === 'white' ? 1 : 6
      pushPawn(from.x, from.y + dir)
      if (from.y === startY && !board[chessIndex(from.x, from.y + dir)] && !board[chessIndex(from.x, from.y + 2 * dir)]) {
        out.push(base({ x: from.x, y: from.y + 2 * dir }))
      }
      pushPawnCapture(from.x - 1, from.y + dir)
      pushPawnCapture(from.x + 1, from.y + dir)
      break
    }
    case 'N': {
      for (const [dx, dy] of KNIGHT_OFFSETS) {
        const x = from.x + dx
        const y = from.y + dy
        if (!chessOnBoard(x, y)) continue
        const target = board[chessIndex(x, y)]
        if (!target || target.color !== color) out.push(base({ x, y }))
      }
      break
    }
    case 'K': {
      for (const [dx, dy] of KING_OFFSETS) {
        const x = from.x + dx
        const y = from.y + dy
        if (!chessOnBoard(x, y)) continue
        const target = board[chessIndex(x, y)]
        if (!target || target.color !== color) out.push(base({ x, y }))
      }
      // Castling: the king stays on its home square, the rook on its corner, and the path is clear.
      const homeY = color === 'white' ? 0 : 7
      const canK = color === 'white' ? castling.whiteK : castling.blackK
      const canQ = color === 'white' ? castling.whiteQ : castling.blackQ
      if (from.x === 4 && from.y === homeY && !chessAttacked(board, from, chessOpponent(color))) {
        const enemy = chessOpponent(color)
        const rookK = board[chessIndex(7, homeY)]
        if (canK && rookK && rookK.type === 'R' && rookK.color === color
          && !board[chessIndex(5, homeY)] && !board[chessIndex(6, homeY)]
          && !chessAttacked(board, { x: 5, y: homeY }, enemy) && !chessAttacked(board, { x: 6, y: homeY }, enemy)) {
          out.push(base({ x: 6, y: homeY }, { castle: 'K' }))
        }
        const rookQ = board[chessIndex(0, homeY)]
        if (canQ && rookQ && rookQ.type === 'R' && rookQ.color === color
          && !board[chessIndex(1, homeY)] && !board[chessIndex(2, homeY)] && !board[chessIndex(3, homeY)]
          && !chessAttacked(board, { x: 3, y: homeY }, enemy) && !chessAttacked(board, { x: 2, y: homeY }, enemy)) {
          out.push(base({ x: 2, y: homeY }, { castle: 'Q' }))
        }
      }
      break
    }
    case 'R':
    case 'B':
    case 'Q': {
      const dirs: readonly [number, number][] = type === 'R' ? ROOK_DIRS : type === 'B' ? BISHOP_DIRS : [...ROOK_DIRS, ...BISHOP_DIRS]
      for (const [dx, dy] of dirs) {
        let x = from.x + dx
        let y = from.y + dy
        while (chessOnBoard(x, y)) {
          const target = board[chessIndex(x, y)]
          if (target) {
            if (target.color !== color) out.push(base({ x, y }))
            break
          }
          out.push(base({ x, y }))
          x += dx
          y += dy
        }
      }
      break
    }
  }
  return out
}

/** Apply a pseudo-legal move to a position; returns the new position (no self-check test). */
export function chessPositionAfter(position: ChessPosition, move: ChessMove): ChessPosition {
  const board = copyBoard(position.board)
  const { from, to, color, piece } = move
  board[chessIndex(from.x, from.y)] = null
  // En passant removes the pawn beside the destination, not on it.
  if (move.enPassant) {
    const capturedY = color === 'white' ? to.y - 1 : to.y + 1
    board[chessIndex(to.x, capturedY)] = null
  }
  board[chessIndex(to.x, to.y)] = { type: move.promotion ?? piece, color }
  // Castling moves the rook too.
  const homeY = color === 'white' ? 0 : 7
  if (move.castle === 'K') {
    board[chessIndex(5, homeY)] = board[chessIndex(7, homeY)]
    board[chessIndex(7, homeY)] = null
  } else if (move.castle === 'Q') {
    board[chessIndex(3, homeY)] = board[chessIndex(0, homeY)]
    board[chessIndex(0, homeY)] = null
  }
  // Castling rights: king/rook movement or a rook captured on its home square.
  const castling: ChessCastling = { ...position.castling }
  if (piece === 'K') {
    if (color === 'white') { castling.whiteK = false; castling.whiteQ = false } else { castling.blackK = false; castling.blackQ = false }
  }
  if (from.x === 0 && from.y === 0) castling.whiteQ = false
  if (from.x === 7 && from.y === 0) castling.whiteK = false
  if (from.x === 0 && from.y === 7) castling.blackQ = false
  if (from.x === 7 && from.y === 7) castling.blackK = false
  if (to.x === 0 && to.y === 0) castling.whiteQ = false
  if (to.x === 7 && to.y === 0) castling.whiteK = false
  if (to.x === 0 && to.y === 7) castling.blackQ = false
  if (to.x === 7 && to.y === 7) castling.blackK = false
  // En passant target: only after a two-square pawn move.
  const ep = piece === 'P' && Math.abs(to.y - from.y) === 2 ? { x: from.x, y: (from.y + to.y) / 2 } : null
  return { board, turn: chessOpponent(color), castling, ep }
}

/** Every legal move for the side to move in `position` (after the move its own king is not in check). */
export function chessLegalMoves(position: ChessPosition): ChessMove[] {
  const color = position.turn
  const out: ChessMove[] = []
  for (let y = 0; y < CHESS_RANKS; y += 1) {
    for (let x = 0; x < CHESS_FILES; x += 1) {
      const entry = position.board[chessIndex(x, y)]
      if (!entry || entry.color !== color) continue
      for (const move of chessPseudoMoves(position, { x, y })) {
        const next = chessPositionAfter(position, move)
        if (!chessInCheck(next.board, color)) out.push(move)
      }
    }
  }
  return out
}

export function chessHasLegalMove(position: ChessPosition): boolean {
  return chessLegalMoves(position).length > 0
}

/** Position key for threefold repetition: pieces, side to move, castling rights and en passant target. */
export function chessPositionKey(position: ChessPosition): string {
  let key = ''
  for (let index = 0; index < CHESS_SQUARES; index += 1) {
    const entry = position.board[index]
    key += entry ? (entry.color === 'white' ? entry.type : entry.type.toLowerCase()) : '.'
  }
  const c = position.castling
  key += ` ${position.turn === 'white' ? 'w' : 'b'} ${c.whiteK ? 'K' : ''}${c.whiteQ ? 'Q' : ''}${c.blackK ? 'k' : ''}${c.blackQ ? 'q' : ''} ${position.ep ? chessSquareName(position.ep) : '-'}`
  return key
}

/** True when neither side can possibly mate: bare kings, or king and one minor piece. */
export function chessInsufficientMaterial(board: ChessBoard): boolean {
  let minors = 0
  for (const entry of board) {
    if (!entry || entry.type === 'K') continue
    if (entry.type === 'N' || entry.type === 'B') { minors += 1; continue }
    return false // a pawn, rook or queen can mate
  }
  return minors <= 1
}

// ── State, result, reducer ───────────────────────────────────────────────────

export type ChessLastMove = {
  color: ChessColor
  from: ChessSquare
  to: ChessSquare
  piece: ChessPieceType
  captured: ChessPieceType | null
  promotion: ChessPieceType | null
  castle: 'K' | 'Q' | null
  enPassant: boolean
  check: boolean
}

export type ChessResult = {
  gameNumber: number
  /** Winning colour, or null for a draw. */
  winner: ChessColor | null
  reason: ChessGameEndReason
  /** Match-unit stake the winner took (0 on a draw). */
  stake: number
}

export type ChessState = {
  phase: ChessPhase
  /** Game number inside the match (starts at 1). */
  handNumber: number
  chips: { player: number; dealer: number }
  board: ChessBoard
  turn: ChessColor
  castling: ChessCastling
  ep: ChessSquare | null
  /** Plies since the last capture or pawn move. */
  halfmoveClock: number
  ply: number
  lastMove: ChessLastMove | null
  /** Occurrences of each position key in this game (threefold repetition). */
  positionCounts: Record<string, number>
  /** Drawn games in a row so far in this match. */
  drawsInRow: number
  result: ChessResult | null
  winner: ChessSide | null
  matchEndReason: ChessMatchEndReason | null
}

export type ChessCommand =
  | { type: 'move'; from: ChessSquare; to: ChessSquare; promotion?: ChessPieceType }
  | { type: 'nextHand' }

export type ChessAction = ChessCommand

export type ChessErrorCode = 'wrong_phase' | 'wrong_turn' | 'illegal_action'
export type ChessApply = { ok: true; state: ChessState } | { ok: false; code: ChessErrorCode }

const freshGameState = (chips: { player: number; dealer: number }, handNumber: number, drawsInRow: number): ChessState => {
  const start = chessStartPosition()
  return {
    phase: 'playing',
    handNumber,
    chips: { ...chips },
    board: start.board,
    turn: start.turn,
    castling: start.castling,
    ep: start.ep,
    halfmoveClock: 0,
    ply: 0,
    lastMove: null,
    positionCounts: { [chessPositionKey(start)]: 1 },
    drawsInRow,
    result: null,
    winner: null,
    matchEndReason: null,
  }
}

/** Start a fresh match: 100 chips each, game 1, white to move. */
export function newChessMatch(): ChessState {
  return freshGameState({ player: CHESS_START_CHIPS, dealer: CHESS_START_CHIPS }, 1, 0)
}

/** Position part of the state (what the rules look at). */
export const chessPositionOf = (state: ChessState): ChessPosition => ({
  board: state.board, turn: state.turn, castling: state.castling, ep: state.ep,
})

/** The seat that must act: the side to move, or the seat asked for the next game. */
export function chessTurn(state: ChessState): ChessSide | null {
  if (state.phase === 'matchOver') return null
  if (state.phase === 'gameOver') return 'player'
  return chessSideOf(state.turn)
}

export function chessLegal(state: ChessState, side: ChessSide): ChessActionKind[] {
  if (state.phase === 'matchOver') return []
  if (state.phase === 'gameOver') return ['nextHand']
  return state.turn === chessColorOf(side) ? ['move'] : []
}

function endGame(state: ChessState, winner: ChessColor | null, reason: ChessGameEndReason, board: ChessBoard): ChessState {
  let stake = 0
  const chips = { ...state.chips }
  if (winner) {
    const winnerSide = chessSideOf(winner)
    const loserSide = winner === 'white' ? 'dealer' : 'player'
    stake = Math.min(CHESS_STAKE, chips[loserSide])
    chips[winnerSide] += stake
    chips[loserSide] -= stake
  }
  const result: ChessResult = { gameNumber: state.handNumber, winner, reason, stake }
  const drawsInRow = winner === null ? state.drawsInRow + 1 : 0
  const broke = winner !== null && chips[winner === 'white' ? 'dealer' : 'player'] < CHESS_STAKE
  const drawnOut = winner === null && drawsInRow >= CHESS_DRAW_CAP
  const matchOver = broke || drawnOut
  return {
    ...state,
    board,
    chips,
    result,
    drawsInRow,
    phase: matchOver ? 'matchOver' : 'gameOver',
    winner: matchOver ? (winner ? chessSideOf(winner) : null) : null,
    matchEndReason: matchOver ? (drawnOut ? 'draws' : 'chips') : null,
  }
}

/** Apply one command for `side`. Pure and deterministic. */
export function applyChess(state: ChessState, side: ChessSide, action: ChessAction): ChessApply {
  if (state.phase === 'matchOver') return { ok: false, code: 'wrong_phase' }
  if (action.type === 'nextHand') {
    if (state.phase !== 'gameOver' || !state.result) return { ok: false, code: 'illegal_action' }
    return { ok: true, state: freshGameState(state.chips, state.handNumber + 1, state.drawsInRow) }
  }
  if (state.phase !== 'playing') return { ok: false, code: 'wrong_phase' }
  const color = chessColorOf(side)
  if (state.turn !== color) return { ok: false, code: 'wrong_turn' }
  if (action.type !== 'move' || !isChessSquare(action.from) || !isChessSquare(action.to)) return { ok: false, code: 'illegal_action' }
  const position = chessPositionOf(state)
  const moving = chessPieceAt(state.board, action.from.x, action.from.y)
  if (!moving || moving.color !== color) return { ok: false, code: 'illegal_action' }
  const candidates = chessPseudoMoves(position, action.from).filter((move) => move.to.x === action.to.x && move.to.y === action.to.y)
  if (candidates.length === 0) return { ok: false, code: 'illegal_action' }
  let move: ChessMove | undefined
  if (candidates.length > 1 || candidates.some((candidate) => candidate.promotion !== null)) {
    // Promotion: the command must name a promotion piece, else it is ambiguous and refused.
    if (candidates.every((candidate) => candidate.promotion !== null)) {
      if (!isChessPromotion(action.promotion)) return { ok: false, code: 'illegal_action' }
      move = candidates.find((candidate) => candidate.promotion === action.promotion)
    } else if (action.promotion !== undefined) {
      move = candidates.find((candidate) => candidate.promotion === action.promotion)
    } else {
      move = candidates[0]
    }
  } else {
    move = candidates[0]
  }
  if (!move) return { ok: false, code: 'illegal_action' }
  const nextPosition = chessPositionAfter(position, move)
  if (chessInCheck(nextPosition.board, color)) return { ok: false, code: 'illegal_action' }

  const enemy = chessOpponent(color)
  const enemyInCheck = chessInCheck(nextPosition.board, enemy)
  const enemyMoves = chessLegalMoves(nextPosition)
  const captured = move.captured
  const halfmoveClock = captured !== null || move.piece === 'P' ? 0 : state.halfmoveClock + 1
  const key = chessPositionKey(nextPosition)
  const positionCounts = { ...state.positionCounts, [key]: (state.positionCounts[key] ?? 0) + 1 }
  const lastMove: ChessLastMove = {
    color, from: { ...move.from }, to: { ...move.to }, piece: move.piece, captured,
    promotion: move.promotion, castle: move.castle, enPassant: move.enPassant, check: enemyInCheck,
  }
  const afterMove: ChessState = {
    ...state,
    board: nextPosition.board,
    turn: enemy,
    castling: nextPosition.castling,
    ep: nextPosition.ep,
    halfmoveClock,
    ply: state.ply + 1,
    lastMove,
    positionCounts,
  }
  if (enemyMoves.length === 0) {
    if (enemyInCheck) return { ok: true, state: endGame(afterMove, color, 'checkmate', nextPosition.board) }
    return { ok: true, state: endGame(afterMove, null, 'stalemate', nextPosition.board) }
  }
  if (halfmoveClock >= CHESS_FIFTY_MOVE_PLIES) return { ok: true, state: endGame(afterMove, null, 'fiftyMove', nextPosition.board) }
  if (positionCounts[key]! >= 3) return { ok: true, state: endGame(afterMove, null, 'repetition', nextPosition.board) }
  if (chessInsufficientMaterial(nextPosition.board)) return { ok: true, state: endGame(afterMove, null, 'insufficientMaterial', nextPosition.board) }
  return { ok: true, state: afterMove }
}

// ── Per-seat view ────────────────────────────────────────────────────────────

export type ChessView = {
  you: ChessSide
  /** Colour this seat plays. */
  side: ChessColor
  phase: ChessPhase
  turn: ChessColor
  handNumber: number
  chips: { player: number; dealer: number }
  stake: number
  /** 64 squares, row by row from y = 0 (white's back rank) to y = 7. */
  board: ChessBoard
  castling: ChessCastling
  ep: ChessSquare | null
  /** True when the side to move is in check. */
  inCheck: boolean
  ply: number
  halfmoveClock: number
  lastMove: ChessLastMove | null
  legal: ChessActionKind[]
  drawsInRow: number
  result: ChessResult | null
  winner: ChessSide | null
  matchEndReason: ChessMatchEndReason | null
}

export function chessView(state: ChessState, you: ChessSide): ChessView {
  const side = chessColorOf(you)
  return {
    you,
    side,
    phase: state.phase,
    turn: state.turn,
    handNumber: state.handNumber,
    chips: { ...state.chips },
    stake: CHESS_STAKE,
    board: copyBoard(state.board),
    castling: { ...state.castling },
    ep: state.ep ? { ...state.ep } : null,
    inCheck: state.phase === 'playing' ? chessInCheck(state.board, state.turn) : false,
    ply: state.ply,
    halfmoveClock: state.halfmoveClock,
    lastMove: state.lastMove
      ? {
        color: state.lastMove.color, from: { ...state.lastMove.from }, to: { ...state.lastMove.to },
        piece: state.lastMove.piece, captured: state.lastMove.captured, promotion: state.lastMove.promotion,
        castle: state.lastMove.castle, enPassant: state.lastMove.enPassant, check: state.lastMove.check,
      }
      : null,
    legal: chessLegal(state, you),
    drawsInRow: state.drawsInRow,
    result: state.result ? { ...state.result } : null,
    winner: state.winner,
    matchEndReason: state.matchEndReason,
  }
}

// ── Legal bot (alpha-beta on the public board) ──────────────────────────────

const CHESS_VALUES: Record<ChessPieceType, number> = { K: 100_000, Q: 900, R: 500, B: 330, N: 320, P: 100 }
const MATE_SCORE = 90_000
const BOT_DEPTH = 2

/** Centre-seeking positional table (symmetric for both colours, pawn direction handled separately). */
const CENTRE_BONUS = (() => {
  const table = new Array<number>(CHESS_SQUARES).fill(0)
  for (let y = 0; y < CHESS_RANKS; y += 1) {
    for (let x = 0; x < CHESS_FILES; x += 1) {
      const dx = 3.5 - x
      const dy = 3.5 - y
      table[chessIndex(x, y)] = Math.round(12 - 2.2 * Math.sqrt(dx * dx + dy * dy))
    }
  }
  return table
})()

/** Static evaluation in centipawn-like units from white's point of view. */
export function chessEvaluate(board: ChessBoard): number {
  let score = 0
  for (let y = 0; y < CHESS_RANKS; y += 1) {
    for (let x = 0; x < CHESS_FILES; x += 1) {
      const entry = board[chessIndex(x, y)]
      if (!entry) continue
      let value = CHESS_VALUES[entry.type]
      if (entry.type === 'P') value += CENTRE_BONUS[chessIndex(x, y)]! + (entry.color === 'white' ? y * 6 : (7 - y) * 6)
      else if (entry.type !== 'K') value += Math.round(CENTRE_BONUS[chessIndex(x, y)]! / 2)
      score += entry.color === 'white' ? value : -value
    }
  }
  return score
}

const chessOrder = (moves: ChessMove[]): ChessMove[] =>
  [...moves].sort((a, b) => {
    const av = (a.captured ? CHESS_VALUES[a.captured] * 10 - CHESS_VALUES[a.piece] : 0) + (a.promotion ? 800 : 0)
    const bv = (b.captured ? CHESS_VALUES[b.captured] * 10 - CHESS_VALUES[b.piece] : 0) + (b.promotion ? 800 : 0)
    return bv - av
  })

function chessSearch(position: ChessPosition, depth: number, alpha: number, beta: number): number {
  const moves = chessLegalMoves(position)
  if (moves.length === 0) {
    if (chessInCheck(position.board, position.turn)) return -MATE_SCORE + (BOT_DEPTH - depth)
    return 0 // stalemate
  }
  if (depth <= 0) {
    const evalWhite = chessEvaluate(position.board)
    return position.turn === 'white' ? evalWhite : -evalWhite
  }
  let best = -Infinity
  for (const move of chessOrder(moves)) {
    const next = chessPositionAfter(position, move)
    const score = -chessSearch(next, depth - 1, -beta, -alpha)
    if (score > best) best = score
    if (best > alpha) alpha = best
    if (alpha >= beta) break
  }
  return best
}

/** Best legal move for the side to move in `position`, or null when none exists. */
export function chessBestMove(position: ChessPosition): ChessMove | null {
  const moves = chessLegalMoves(position)
  if (moves.length === 0) return null
  if (moves.length === 1) return moves[0]!
  let bestMove = moves[0]!
  let best = -Infinity
  let alpha = -Infinity
  for (const move of chessOrder(moves)) {
    const next = chessPositionAfter(position, move)
    const score = -chessSearch(next, BOT_DEPTH - 1, -Infinity, -alpha)
    if (score > best) { best = score; bestMove = move; alpha = Math.max(alpha, best) }
  }
  return bestMove
}

/**
 * Pick a legal command from the seat's view only (chess is perfect
 * information, so the public board is all the bot ever reads).
 */
export function chessBotChoice(view: ChessView): ChessCommand | null {
  if (view.phase === 'gameOver') return view.legal.includes('nextHand') ? { type: 'nextHand' } : null
  if (view.phase !== 'playing') return null
  if (view.turn !== view.side) return null
  const move = chessBestMove({ board: view.board, turn: view.side, castling: view.castling, ep: view.ep })
  if (!move) return null
  return {
    type: 'move', from: { ...move.from }, to: { ...move.to },
    ...(move.promotion ? { promotion: move.promotion } : {}),
  }
}
