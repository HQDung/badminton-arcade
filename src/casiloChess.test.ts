import { describe, expect, it } from 'vitest'
import {
  CHESS_DRAW_CAP, CHESS_FIFTY_MOVE_PLIES, CHESS_FILES, CHESS_PROMOTIONS, CHESS_RANKS, CHESS_SQUARES,
  CHESS_STAKE, CHESS_START_CHIPS,
  applyChess, chessAttacked, chessBestMove, chessBotChoice, chessColorOf, chessEvaluate, chessFindKing,
  chessHasLegalMove, chessInCheck, chessInsufficientMaterial, chessIndex, chessLegal, chessLegalMoves, chessOpponent,
  chessPieceAt, chessPositionAfter, chessPositionKey, chessPositionOf, chessPseudoMoves, chessSideOf,
  chessSquareName, chessTurn, chessView, isChessPiece, isChessPromotion, isChessSquare, newChessBoard,
  newChessMatch,
  type ChessAction, type ChessBoard, type ChessCastling, type ChessColor, type ChessPhase, type ChessPiece,
  type ChessPieceType, type ChessPosition, type ChessSide, type ChessState,
} from './casiloChess'

const sq = (x: number, y: number) => ({ x, y })
/** Square from algebraic name: 'e2' → {x:4,y:1}. */
const S = (name: string) => sq('abcdefgh'.indexOf(name[0]!), Number(name[1]) - 1)
const pc = (type: ChessPieceType, color: ChessColor): ChessPiece => ({ type, color })
const FULL_CASTLE: ChessCastling = { whiteK: true, whiteQ: true, blackK: true, blackQ: true }
const NO_CASTLE: ChessCastling = { whiteK: false, whiteQ: false, blackK: false, blackQ: false }

/** Position from [type, color, square] pieces, side to move, castling and ep target. */
const pos = (
  pieces: [ChessPieceType, ChessColor, string][],
  turn: ChessColor = 'white',
  castling: ChessCastling = NO_CASTLE,
  ep: { x: number; y: number } | null = null,
): ChessPosition => {
  const board: ChessBoard = new Array(CHESS_SQUARES).fill(null)
  for (const [type, color, name] of pieces) board[S(name).y * CHESS_FILES + S(name).x] = pc(type, color)
  return { board, turn, castling, ep }
}
/** Same pieces as a live state (white = player, black = dealer). */
const stateFrom = (p: ChessPosition, extra: Partial<ChessState> = {}): ChessState => {
  const base = newChessMatch()
  return {
    ...base,
    board: p.board, turn: p.turn, castling: p.castling, ep: p.ep,
    positionCounts: { [chessPositionKey(p)]: 1 },
    ...extra,
  }
}
const mv = (from: string, to: string, promotion?: ChessPieceType) => ({
  type: 'move' as const, from: S(from), to: S(to), ...(promotion ? { promotion } : {}),
})
const apply = (state: ChessState, side: ChessSide, action: ChessAction): ChessState => {
  const result = applyChess(state, side, action)
  if (!result.ok) throw new Error(`${side} ${action.type} failed: ${result.code}`)
  return result.state
}
const moveList = (p: ChessPosition) => chessLegalMoves(p).map((m) => `${chessSquareName(m.from)}${chessSquareName(m.to)}${m.promotion ?? ''}`).sort()

describe('Cờ vua board and starting position', () => {
  it('lays out the standard 8×8 opening with 32 pieces and white to move', () => {
    const board = newChessBoard()
    expect(board).toHaveLength(CHESS_SQUARES)
    expect(CHESS_FILES * CHESS_RANKS).toBe(64)
    expect(board.filter(Boolean)).toHaveLength(32)
    const row = (y: number) => Array.from({ length: 8 }, (_, x) => {
      const entry = chessPieceAt(board, x, y)
      return !entry ? '.' : entry.color === 'white' ? entry.type : entry.type.toLowerCase()
    })
    expect(row(0).join('')).toBe('RNBQKBNR')
    expect(row(1).join('')).toBe('PPPPPPPP')
    expect(row(2).join('')).toBe('........')
    expect(row(6).join('')).toBe('pppppppp')
    expect(row(7).join('')).toBe('rnbqkbnr')
    expect(chessFindKing(board, 'white')).toEqual(S('e1'))
    expect(chessFindKing(board, 'black')).toEqual(S('e8'))
    expect(chessInCheck(board, 'white')).toBe(false)
    expect(chessInCheck(board, 'black')).toBe(false)
    // 20 legal opening moves for white.
    expect(chessLegalMoves({ board, turn: 'white', castling: FULL_CASTLE, ep: null })).toHaveLength(20)
    expect(chessSideOf('white')).toBe('player')
    expect(chessSideOf('black')).toBe('dealer')
    expect(chessColorOf('player')).toBe('white')
    expect(chessColorOf('dealer')).toBe('black')
    expect(chessOpponent('white')).toBe('black')
    expect(chessSquareName(S('b1'))).toBe('b1')
    expect(chessSquareName(S('h8'))).toBe('h8')
    expect(CHESS_PROMOTIONS).toEqual(['Q', 'R', 'B', 'N'])
  })

  it('validates squares, pieces and promotions strictly', () => {
    expect(isChessSquare({ x: 0, y: 0 })).toBe(true)
    expect(isChessSquare({ x: 7, y: 7 })).toBe(true)
    expect(isChessSquare({ x: 8, y: 0 })).toBe(false)
    expect(isChessSquare({ x: 0, y: 8 })).toBe(false)
    expect(isChessSquare({ x: 1.5, y: 2 })).toBe(false)
    expect(isChessSquare(null)).toBe(false)
    expect(isChessSquare('e2')).toBe(false)
    for (const type of ['K', 'Q', 'R', 'B', 'N', 'P']) {
      expect(isChessPiece({ type, color: 'white' })).toBe(true)
      expect(isChessPiece({ type, color: 'black' })).toBe(true)
    }
    expect(isChessPiece({ type: 'X', color: 'white' })).toBe(false)
    expect(isChessPiece({ type: 'k', color: 'white' })).toBe(false)
    expect(isChessPiece({ type: 'K', color: 'red' })).toBe(false)
    expect(isChessPiece(null)).toBe(false)
    for (const promotion of ['Q', 'R', 'B', 'N']) expect(isChessPromotion(promotion)).toBe(true)
    for (const bad of ['K', 'P', 'q', '', null, 1]) expect(isChessPromotion(bad)).toBe(false)
  })
})

describe('Cờ vua piece moves', () => {
  it('moves pawns one or two squares, captures diagonally and never jumps a blocker', () => {
    const p = pos([['K', 'white', 'e1'], ['K', 'black', 'e8'], ['P', 'white', 'e2'], ['P', 'black', 'd3'], ['P', 'white', 'a4']])
    expect(moveList(p).filter((m) => m.startsWith('e2')).sort()).toEqual(['e2d3', 'e2e3', 'e2e4'])
    // The black pawn d3 can capture e2 (not its own piece) — and the pawn on e2 captures d3.
    expect(moveList(p)).toContain('e2d3')
    expect(chessPseudoMoves(p, S('d3')).some((m) => m.to.x === 4 && m.to.y === 1)).toBe(true) // the black pawn on d3 could take e2
    // a4 (white pawn at rank 4) can only move one step forward.
    expect(moveList(p).filter((m) => m.startsWith('a4'))).toEqual(['a4a5'])
    // A pawn blocked directly ahead cannot move at all.
    const blocked = pos([['K', 'white', 'e1'], ['K', 'black', 'e8'], ['P', 'white', 'e2'], ['R', 'black', 'e3']])
    expect(moveList(blocked).filter((m) => m.startsWith('e2'))).toEqual([])
    // A pawn on its starting rank with the second square occupied moves one step only.
    const halfBlocked = pos([['K', 'white', 'e1'], ['K', 'black', 'e8'], ['P', 'white', 'e2'], ['P', 'black', 'e4']])
    expect(moveList(halfBlocked).filter((m) => m.startsWith('e2'))).toEqual(['e2e3']) // e4 blocks the double step (and e3 is empty: the black pawn at e4 is an enemy two ahead)
  })

  it('moves knights in L shapes, bishops diagonally, rooks in lines, queens both and kings one step', () => {
    const knight = pos([['K', 'white', 'e1'], ['K', 'black', 'e8'], ['N', 'white', 'd4']])
    expect(moveList(knight).filter((m) => m.startsWith('d4'))).toEqual(['d4b3', 'd4b5', 'd4c2', 'd4c6', 'd4e2', 'd4e6', 'd4f3', 'd4f5'])
    // A knight jumps over pieces.
    const knightBlocked = pos([['K', 'white', 'e1'], ['K', 'black', 'e8'], ['N', 'white', 'd4'], ['P', 'white', 'd5'], ['P', 'white', 'd3'], ['P', 'white', 'c4'], ['P', 'white', 'e4']])
    expect(moveList(knightBlocked).filter((m) => m.startsWith('d4'))).toHaveLength(8)
    const bishop = pos([['K', 'white', 'e1'], ['K', 'black', 'e8'], ['B', 'white', 'c1'], ['P', 'white', 'd2'], ['P', 'black', 'g5']])
    expect(moveList(bishop).filter((m) => m.startsWith('c1'))).toEqual(['c1a3', 'c1b2']) // d2 blocks the long diagonal
    const bishopOpen = pos([['K', 'white', 'e1'], ['K', 'black', 'e8'], ['B', 'white', 'c1'], ['P', 'black', 'g5']])
    expect(moveList(bishopOpen).filter((m) => m.startsWith('c1'))).toEqual(['c1a3', 'c1b2', 'c1d2', 'c1e3', 'c1f4', 'c1g5'])
    const rook = pos([['K', 'white', 'e1'], ['K', 'black', 'e8'], ['R', 'white', 'a1'], ['P', 'white', 'a4'], ['P', 'black', 'd1']])
    expect(moveList(rook).filter((m) => m.startsWith('a1'))).toEqual(['a1a2', 'a1a3', 'a1b1', 'a1c1', 'a1d1'])
    const queen = pos([['K', 'white', 'e1'], ['K', 'black', 'e8'], ['Q', 'white', 'd4']])
    const queenMoves = moveList(queen).filter((m) => m.startsWith('d4'))
    expect(queenMoves).toHaveLength(27) // 13 rank/file + 14 diagonal squares from d4
    const king = pos([['K', 'white', 'e1'], ['K', 'black', 'e8']])
    expect(moveList(king).filter((m) => m.startsWith('e1')).sort()).toEqual(['e1d1', 'e1d2', 'e1e2', 'e1f1', 'e1f2'])
  })

  it('castles both ways when the path is clear and not attacked, and loses rights once the king or rook moves', () => {
    const open = pos([['K', 'white', 'e1'], ['R', 'white', 'a1'], ['R', 'white', 'h1'], ['K', 'black', 'e8']], 'white', FULL_CASTLE)
    expect(moveList(open).filter((m) => m.startsWith('e1'))).toEqual(['e1c1', 'e1d1', 'e1d2', 'e1e2', 'e1f1', 'e1f2', 'e1g1'].sort())
    const castleK = chessLegalMoves(open).find((m) => m.castle === 'K')!
    expect(castleK.castle).toBe('K')
    const afterK = chessPositionAfter(open, castleK)
    expect(chessPieceAt(afterK.board, 6, 0)).toEqual(pc('K', 'white'))
    expect(chessPieceAt(afterK.board, 5, 0)).toEqual(pc('R', 'white'))
    expect(chessPieceAt(afterK.board, 7, 0)).toBeNull()
    expect(afterK.castling).toEqual({ whiteK: false, whiteQ: false, blackK: true, blackQ: true })
    const castleQ = chessLegalMoves(open).find((m) => m.castle === 'Q')!
    const afterQ = chessPositionAfter(open, castleQ)
    expect(chessPieceAt(afterQ.board, 2, 0)).toEqual(pc('K', 'white'))
    expect(chessPieceAt(afterQ.board, 3, 0)).toEqual(pc('R', 'white'))
    expect(chessPieceAt(afterQ.board, 0, 0)).toBeNull()
    // A piece between king and rook blocks the castle.
    const blocked = pos([['K', 'white', 'e1'], ['R', 'white', 'a1'], ['R', 'white', 'h1'], ['N', 'white', 'b1'], ['B', 'white', 'f1'], ['K', 'black', 'e8']], 'white', FULL_CASTLE)
    // f1 blocks the kingside castle; the knight on b1 blocks the queenside path too (b1, c1 and d1 must be empty).
    expect(moveList(blocked).filter((m) => m.startsWith('e1'))).toEqual(['e1d1', 'e1d2', 'e1e2', 'e1f2'])
    // Castling out of check, through check or into check is illegal.
    const inCheck = pos([['K', 'white', 'e1'], ['R', 'white', 'h1'], ['K', 'black', 'e8'], ['R', 'black', 'e5']], 'white', FULL_CASTLE)
    expect(moveList(inCheck).some((m) => m.startsWith('e1g1'))).toBe(false)
    const throughCheck = pos([['K', 'white', 'e1'], ['R', 'white', 'h1'], ['K', 'black', 'a8'], ['R', 'black', 'f8']], 'white', FULL_CASTLE)
    expect(moveList(throughCheck).some((m) => m.startsWith('e1g1'))).toBe(false) // f1 attacked
    const intoCheck = pos([['K', 'white', 'e1'], ['R', 'white', 'h1'], ['K', 'black', 'a8'], ['R', 'black', 'g8']], 'white', FULL_CASTLE)
    expect(moveList(intoCheck).some((m) => m.startsWith('e1g1'))).toBe(false) // g1 attacked
    // Black castles too (mirror).
    const blackOpen = pos([['K', 'black', 'e8'], ['R', 'black', 'a8'], ['R', 'black', 'h8'], ['K', 'white', 'e1']], 'black', FULL_CASTLE)
    expect(moveList(blackOpen).filter((m) => m.startsWith('e8'))).toEqual(['e8c8', 'e8d7', 'e8d8', 'e8e7', 'e8f7', 'e8f8', 'e8g8'].sort())
    // Moving the king clears both rights; moving a rook clears the matching side only.
    const moved = pos([['K', 'white', 'e1'], ['R', 'white', 'h1'], ['K', 'black', 'e8']], 'white', FULL_CASTLE)
    const rookMove = chessLegalMoves(moved).find((m) => m.from.x === 7 && m.from.y === 0 && m.to.y === 1)!
    expect(chessPositionAfter(moved, rookMove).castling).toEqual({ whiteK: false, whiteQ: true, blackK: true, blackQ: true })
  })

  it('offers four promotion choices on the last rank and promotes to the named piece', () => {
    const p = pos([['K', 'white', 'e1'], ['K', 'black', 'h8'], ['P', 'white', 'a7']])
    const moves = chessLegalMoves(p).filter((m) => m.from.x === 0 && m.from.y === 6)
    expect(moves.map((m) => m.promotion).sort()).toEqual(['B', 'N', 'Q', 'R'])
    for (const promotion of CHESS_PROMOTIONS) {
      const pick = moves.find((m) => m.promotion === promotion)!
      const next = chessPositionAfter(p, pick)
      expect(chessPieceAt(next.board, 0, 7)).toEqual(pc(promotion, 'white'))
    }
    // A capture-promotion also offers four choices and removes the captured piece.
    const capture = pos([['K', 'white', 'e1'], ['K', 'black', 'a8'], ['P', 'white', 'g7'], ['R', 'black', 'h8']])
    const captures = chessLegalMoves(capture).filter((m) => m.from.x === 6 && m.from.y === 6 && m.to.x === 7 && m.to.y === 7)
    expect(captures.map((m) => m.promotion).sort()).toEqual(['B', 'N', 'Q', 'R'])
    expect(chessPieceAt(chessPositionAfter(capture, captures.find((m) => m.promotion === 'N')!).board, 7, 7)).toEqual(pc('N', 'white'))
  })

  it('captures en passant only immediately after a two-square pawn move', () => {
    // White pawn e5, black just played d7-d5 → white may play e5xd6 en passant.
    const p = pos([['K', 'white', 'e1'], ['K', 'black', 'e8'], ['P', 'white', 'e5'], ['P', 'black', 'd5']], 'white', NO_CASTLE, sq(3, 5))
    const epMove = chessLegalMoves(p).find((m) => m.enPassant)!
    expect(epMove).toBeDefined()
    expect(chessSquareName(epMove.from)).toBe('e5')
    expect(chessSquareName(epMove.to)).toBe('d6')
    expect(epMove.captured).toBe('P')
    const after = chessPositionAfter(p, epMove)
    expect(chessPieceAt(after.board, 3, 4)).toBeNull() // the captured pawn on d5 is gone
    expect(chessPieceAt(after.board, 3, 5)).toEqual(pc('P', 'white')) // the capturing pawn stands on d6
    // Without the ep square the same position offers no en passant.
    const noEp = { ...p, ep: null }
    expect(chessLegalMoves(noEp).some((m) => m.enPassant)).toBe(false)
    // A full move sequence: 1. e4 d5 2. e5 d4? no — use 1. e4 a6 2. e5 d5 3. exd6.
    let state = newChessMatch()
    state = apply(state, 'player', mv('e2', 'e4'))
    state = apply(state, 'dealer', mv('a7', 'a6'))
    state = apply(state, 'player', mv('e4', 'e5'))
    state = apply(state, 'dealer', mv('d7', 'd5'))
    expect(state.ep).toEqual(sq(3, 5))
    state = apply(state, 'player', mv('e5', 'd6'))
    expect(state.lastMove).toMatchObject({ enPassant: true, captured: 'P', piece: 'P' })
    expect(chessPieceAt(state.board, 3, 5)).toEqual(pc('P', 'white'))
    expect(chessPieceAt(state.board, 3, 4)).toBeNull()
    // En passant expires after any other move.
    let other = newChessMatch()
    other = apply(other, 'player', mv('e2', 'e4'))
    other = apply(other, 'dealer', mv('a7', 'a6'))
    other = apply(other, 'player', mv('e4', 'e5'))
    other = apply(other, 'dealer', mv('d7', 'd5'))
    other = apply(other, 'player', mv('g1', 'f3'))
    expect(other.ep).toBeNull()
    expect(moveList(chessPositionOf(other)).some((m) => m.startsWith('e5d6'))).toBe(false)
  })
})

describe('Cờ vua check, legality and game endings', () => {
  it('detects check from rook, bishop, queen, knight and pawn, and pins forbid illegal moves', () => {
    expect(chessInCheck(pos([['K', 'white', 'e1'], ['K', 'black', 'a8'], ['R', 'black', 'e5']]).board, 'white')).toBe(true)
    expect(chessInCheck(pos([['K', 'white', 'e1'], ['K', 'black', 'a8'], ['R', 'black', 'e5'], ['P', 'white', 'e3']]).board, 'white')).toBe(false)
    expect(chessInCheck(pos([['K', 'white', 'e1'], ['K', 'black', 'a8'], ['B', 'black', 'b4']]).board, 'white')).toBe(true)
    expect(chessInCheck(pos([['K', 'white', 'e1'], ['K', 'black', 'a8'], ['Q', 'black', 'h4']]).board, 'white')).toBe(true)
    expect(chessInCheck(pos([['K', 'white', 'e1'], ['K', 'black', 'a8'], ['N', 'black', 'f3']]).board, 'white')).toBe(true)
    expect(chessInCheck(pos([['K', 'white', 'e1'], ['K', 'black', 'a8'], ['P', 'black', 'd2']]).board, 'white')).toBe(true) // black pawn d2 attacks e1
    expect(chessInCheck(pos([['K', 'white', 'e1'], ['K', 'black', 'a8'], ['P', 'black', 'f2']]).board, 'white')).toBe(true)
    expect(chessInCheck(pos([['K', 'white', 'e1'], ['K', 'black', 'a8'], ['P', 'black', 'd3']]).board, 'white')).toBe(false)
    expect(chessAttacked(pos([['K', 'white', 'e1'], ['K', 'black', 'a8'], ['R', 'black', 'e5']]).board, S('e1'), 'black')).toBe(true)
    // A pinned piece may not move: white rook e2 shielding the king on e1 from a black rook on e8.
    const pinned = pos([['K', 'white', 'e1'], ['R', 'white', 'e2'], ['K', 'black', 'a8'], ['R', 'black', 'e8']], 'white')
    const moves = moveList(pinned).filter((m) => m.startsWith('e2'))
    // It may only move along the pin line (or capture the checker): e2e3..e2e7, e2xe8.
    expect(moves.every((m) => m.slice(2, 3) === 'e')).toBe(true)
    expect(moves).toContain('e2e8')
    expect(moves).not.toContain('e2d2')
    // The reducer refuses a move that leaves the own king in check, a wrong-side piece and an off-turn command.
    const state = stateFrom(pinned)
    expect(applyChess(state, 'player', mv('e2', 'd2'))).toEqual({ ok: false, code: 'illegal_action' })
    expect(applyChess(state, 'player', mv('e2', 'e3')).ok).toBe(true)
    expect(applyChess(state, 'dealer', mv('e8', 'e7'))).toEqual({ ok: false, code: 'wrong_turn' })
    expect(applyChess(state, 'player', mv('a8', 'a7'))).toEqual({ ok: false, code: 'illegal_action' }) // black piece as white
    expect(applyChess(state, 'player', mv('e1', 'e3'))).toEqual({ ok: false, code: 'illegal_action' }) // king two squares
    // Moving out of check is allowed.
    const checkState = stateFrom(pos([['K', 'white', 'e1'], ['K', 'black', 'a8'], ['R', 'black', 'e5']]))
    expect(applyChess(checkState, 'player', mv('e1', 'd1')).ok).toBe(true)
    expect(applyChess(checkState, 'player', mv('e1', 'e2')).ok).toBe(false) // still on the rook's file
  })

  it('ends the game on checkmate: the winner takes the 25-chip stake and a fresh board starts the next game', () => {
    // Fool's mate: 1. f3 e5 2. g4 Qh4#.
    let state = newChessMatch()
    state = apply(state, 'player', mv('f2', 'f3'))
    state = apply(state, 'dealer', mv('e7', 'e5'))
    state = apply(state, 'player', mv('g2', 'g4'))
    state = apply(state, 'dealer', mv('d8', 'h4'))
    expect(state.phase).toBe('gameOver')
    expect(state.result).toEqual({ gameNumber: 1, winner: 'black', reason: 'checkmate', stake: CHESS_STAKE })
    expect(state.chips).toEqual({ player: 75, dealer: 125 })
    expect(state.winner).toBeNull()
    expect(state.turn).toBe('white')
    expect(chessInCheck(state.board, 'white')).toBe(true)
    expect(chessHasLegalMove(chessPositionOf(state))).toBe(false)
    expect(state.lastMove).toMatchObject({ check: true, piece: 'Q', captured: null })
    expect(chessLegal(state, 'player')).toEqual(['nextHand'])
    expect(chessLegal(state, 'dealer')).toEqual(['nextHand'])
    expect(chessTurn(state)).toBe('player')
    expect(chessView(state, 'dealer').result).toMatchObject({ winner: 'black', reason: 'checkmate', stake: CHESS_STAKE })
    const next = apply(state, 'player', { type: 'nextHand' })
    expect(next.phase).toBe('playing')
    expect(next.handNumber).toBe(2)
    expect(next.turn).toBe('white')
    expect(next.ply).toBe(0)
    expect(next.chips).toEqual({ player: 75, dealer: 125 })
    expect(next.drawsInRow).toBe(0)
    expect(next.board.filter(Boolean)).toHaveLength(32)
    expect(next.castling).toEqual(FULL_CASTLE)
    expect(next.positionCounts[chessPositionKey(chessPositionOf(next))]).toBe(1)
    // A premature nextHand or a command after match over is refused.
    expect(applyChess(newChessMatch(), 'player', { type: 'nextHand' })).toEqual({ ok: false, code: 'illegal_action' })
    const over = { ...state, phase: 'matchOver' as const }
    expect(applyChess(over, 'player', mv('e2', 'e4'))).toEqual({ ok: false, code: 'wrong_phase' })
    expect(applyChess(over, 'player', { type: 'nextHand' })).toEqual({ ok: false, code: 'wrong_phase' })
  })

  it('draws on stalemate: no legal move without check', () => {
    // White king a1? classic: black king a8, white queen c7? Use: white K f7, white Q g6, black K h8, black to move.
    // Careful: Qg6 controls h7? Let's build: black Kh8, white Kf7, white Qg6 — black to move: h8→g8? g8 is adjacent to Qg6? Queen g6 attacks g8 along file g (g7 empty) → yes. h8→h7: Qg6 attacks h7 diagonal → yes; Kf7 attacks? h8 not attacked by Qg6? g6→h7 diag, g6→h6 rank, g6→g8 file, g6→h5 diag. h8 not attacked. So stalemate.
    const p = pos([['K', 'white', 'f7'], ['Q', 'white', 'g6'], ['K', 'black', 'h8']], 'black')
    expect(chessInCheck(p.board, 'black')).toBe(false)
    expect(chessLegalMoves(p)).toEqual([])
    // Reach it through the reducer: white Kg6?? simpler: start from a state one white move before.
    const pre = pos([['K', 'white', 'f7'], ['Q', 'white', 'f6'], ['K', 'black', 'h8']], 'white')
    expect(chessLegalMoves(pre).some((m) => chessSquareName(m.from) === 'f6' && chessSquareName(m.to) === 'g6')).toBe(true)
    const state = apply(stateFrom(pre), 'player', mv('f6', 'g6'))
    expect(state.phase).toBe('gameOver')
    expect(state.result).toEqual({ gameNumber: 1, winner: null, reason: 'stalemate', stake: 0 })
    expect(state.chips).toEqual({ player: 100, dealer: 100 })
    expect(state.drawsInRow).toBe(1)
  })

  it('draws a game after 100 half-moves without capture or pawn move, and a match after three drawn games', () => {
    // Two kings and rooks chasing without progress: drive halfmoveClock to the limit with a rook shuffle.
    const p = pos([['K', 'white', 'e1'], ['R', 'white', 'a1'], ['K', 'black', 'e8'], ['R', 'black', 'h8']], 'white')
    let state = stateFrom(p, { halfmoveClock: 98 })
    state = apply(state, 'player', mv('a1', 'a2'))
    expect(state.phase).toBe('playing') // clock 99
    expect(state.halfmoveClock).toBe(99)
    state = apply(state, 'dealer', mv('h8', 'h7')) // clock 100 → draw
    expect(state.phase).toBe('gameOver')
    expect(state.result).toEqual({ gameNumber: 1, winner: null, reason: 'fiftyMove', stake: 0 })
    expect(state.drawsInRow).toBe(1)
    // A pawn move or a capture resets the clock.
    const pawnPos = pos([['K', 'white', 'e1'], ['P', 'white', 'a2'], ['K', 'black', 'e8'], ['R', 'black', 'h8']], 'white')
    expect(apply(stateFrom(pawnPos, { halfmoveClock: 60 }), 'player', mv('a2', 'a3')).halfmoveClock).toBe(0)
    const capturePos = pos([['K', 'white', 'e1'], ['R', 'white', 'a1'], ['K', 'black', 'e8'], ['R', 'black', 'a2']], 'white')
    const captured = apply(stateFrom(capturePos, { halfmoveClock: 60 }), 'player', mv('a1', 'a2'))
    expect(captured.halfmoveClock).toBe(0)
    expect(captured.lastMove).toMatchObject({ captured: 'R' })
    // Three drawn games in a row end the match as a draw, stacks untouched.
    let drawn = state
    for (let count = 2; count <= CHESS_DRAW_CAP; count += 1) {
      drawn = apply(drawn, 'player', { type: 'nextHand' })
      expect(drawn.phase).toBe('playing')
      drawn = { ...drawn, board: p.board, turn: 'white', castling: NO_CASTLE, ep: null, halfmoveClock: CHESS_FIFTY_MOVE_PLIES - 2, positionCounts: { [chessPositionKey(p)]: 1 } }
      drawn = apply(drawn, 'player', mv('a1', 'a2'))
      drawn = apply(drawn, 'dealer', mv('h8', 'h7'))
      expect(drawn.drawsInRow).toBe(count)
    }
    expect(drawn.phase).toBe('matchOver')
    expect(drawn.matchEndReason).toBe('draws')
    expect(drawn.winner).toBeNull()
    expect(drawn.chips).toEqual({ player: 100, dealer: 100 })
    expect(chessLegal(drawn, 'player')).toEqual([])
    expect(chessTurn(drawn)).toBeNull()
  })

  it('draws on threefold repetition and on insufficient material', () => {
    // Knights shuffling: 1. Nf3 Nf6 2. Ng1 Ng8 repeats the start for the second time; another cycle makes three.
    let state = newChessMatch()
    const cycle = ['g1f3', 'g8f6', 'f3g1', 'f6g8'] as const
    for (let round = 0; round < 2; round += 1) {
      for (const step of cycle) {
        state = apply(state, state.turn === 'white' ? 'player' : 'dealer', mv(step.slice(0, 2), step.slice(2)))
      }
    }
    // After two full cycles the start position occurred a third time → draw.
    expect(state.phase).toBe('gameOver')
    expect(state.result).toMatchObject({ winner: null, reason: 'repetition', stake: 0 })
    // Insufficient material: K vs K.
    const bareKings = pos([['K', 'white', 'e1'], ['K', 'black', 'e8']], 'white')
    expect(chessInsufficientMaterial(bareKings.board)).toBe(true)
    const kn = pos([['K', 'white', 'e1'], ['N', 'white', 'g1'], ['K', 'black', 'e8']], 'white')
    expect(chessInsufficientMaterial(kn.board)).toBe(true)
    const bishop = pos([['K', 'white', 'e1'], ['B', 'white', 'c1'], ['K', 'black', 'e8'], ['P', 'black', 'a7']], 'white')
    expect(chessInsufficientMaterial(bishop.board)).toBe(false) // a pawn can promote
    const twoKnights = pos([['K', 'white', 'e1'], ['N', 'white', 'g1'], ['N', 'black', 'b8'], ['K', 'black', 'e8']], 'white')
    expect(chessInsufficientMaterial(twoKnights.board)).toBe(false) // two knights (different sides) can mate
    const onlyKnight = pos([['K', 'white', 'e1'], ['K', 'black', 'a8'], ['N', 'white', 'g1'], ['B', 'white', 'c1']], 'white')
    expect(chessInsufficientMaterial(onlyKnight.board)).toBe(false) // two minors
    // A capture that leaves king + bishop against king ends the game as a draw.
    const captureToDraw = pos([['K', 'white', 'e1'], ['B', 'white', 'c1'], ['K', 'black', 'e8'], ['R', 'black', 'b2']], 'white')
    const drawn = apply(stateFrom(captureToDraw), 'player', mv('c1', 'b2'))
    expect(drawn.phase).toBe('gameOver')
    expect(drawn.result).toMatchObject({ winner: null, reason: 'insufficientMaterial', stake: 0 })
  })

  it('ends the match when a seat cannot cover the stake, and refuses promotion without a named piece', () => {
    // Fool's mate with black (dealer) holding only 5 chips: black wins the 5 that are there.
    // White is down to 20 chips and loses: the winner takes the 20 that are there and the match ends.
    let state = newChessMatch()
    state = { ...state, chips: { player: 20, dealer: 180 } }
    state = apply(state, 'player', mv('f2', 'f3'))
    state = apply(state, 'dealer', mv('e7', 'e5'))
    state = apply(state, 'player', mv('g2', 'g4'))
    state = apply(state, 'dealer', mv('d8', 'h4'))
    expect(state.phase).toBe('matchOver')
    expect(state.winner).toBe('dealer')
    expect(state.matchEndReason).toBe('chips')
    expect(state.chips).toEqual({ player: 0, dealer: 200 })
    expect(state.result).toMatchObject({ winner: 'black', stake: 20, reason: 'checkmate' })
    // Promotion needs a named piece; a bare pawn advance to the last rank is refused.
    const promoState = stateFrom(pos([['K', 'white', 'e1'], ['K', 'black', 'h8'], ['P', 'white', 'a7']]))
    expect(applyChess(promoState, 'player', mv('a7', 'a8'))).toEqual({ ok: false, code: 'illegal_action' })
    expect(applyChess(promoState, 'player', mv('a7', 'a8', 'K' as ChessPieceType))).toEqual({ ok: false, code: 'illegal_action' })
    const promoted = apply(promoState, 'player', mv('a7', 'a8', 'Q'))
    expect(chessPieceAt(promoted.board, 0, 7)).toEqual(pc('Q', 'white'))
    expect(promoted.lastMove).toMatchObject({ promotion: 'Q', piece: 'P' })
    // A non-promotion move never accepts a promotion field.
    const quiet = stateFrom(pos([['K', 'white', 'e1'], ['K', 'black', 'a8'], ['P', 'white', 'a2']]))
    expect(applyChess(quiet, 'player', { type: 'move', from: S('a2'), to: S('a4'), promotion: 'Q' }).ok).toBe(true) // ignored on a non-promotion move (candidates[0])
  })
})

describe('Cờ vua view and the legal bot', () => {
  it('exposes the public board, castling, en passant and legal actions without any hidden field', () => {
    const state = newChessMatch()
    const whiteView = chessView(state, 'player')
    const blackView = chessView(state, 'dealer')
    expect(Object.keys(whiteView)).toEqual([
      'you', 'side', 'phase', 'turn', 'handNumber', 'chips', 'stake', 'board', 'castling', 'ep', 'inCheck', 'ply', 'halfmoveClock', 'lastMove', 'legal', 'drawsInRow', 'result', 'winner', 'matchEndReason',
    ])
    expect(whiteView).toMatchObject({ you: 'player', side: 'white', phase: 'playing', turn: 'white', legal: ['move'], inCheck: false, ply: 0, drawsInRow: 0, stake: 25, ep: null })
    expect(blackView).toMatchObject({ you: 'dealer', side: 'black', phase: 'playing', turn: 'white', legal: [] })
    expect(whiteView.board).toHaveLength(64)
    expect(whiteView.board.filter(Boolean)).toHaveLength(32)
    expect(whiteView.castling).toEqual(FULL_CASTLE)
    // The view owns its board copy.
    whiteView.board[chessIndex(4, 0)] = null
    expect(state.board[chessIndex(4, 0)]?.type).toBe('K')
    // After a move both views show the same board, last move and turn.
    const moved = apply(state, 'player', mv('e2', 'e4'))
    const v = chessView(moved, 'dealer')
    expect(v).toMatchObject({ side: 'black', turn: 'black', legal: ['move'], ply: 1, ep: { x: 4, y: 2 }, halfmoveClock: 0 })
    expect(v.lastMove).toEqual({ color: 'white', from: S('e2'), to: S('e4'), piece: 'P', captured: null, promotion: null, castle: null, enPassant: false, check: false })
    expect(v.board[chessIndex(4, 3)]).toEqual(pc('P', 'white'))
    expect(chessView(moved, 'player')).toMatchObject({ side: 'white', turn: 'black', legal: [] })
    // inCheck is reported for the side to move.
    const checked = stateFrom(pos([['K', 'white', 'e1'], ['K', 'black', 'a8'], ['R', 'black', 'e5']]))
    expect(chessView(checked, 'player').inCheck).toBe(true)
    expect(chessView(checked, 'dealer').inCheck).toBe(true)
    expect(chessView({ ...checked, turn: 'black' }, 'player').inCheck).toBe(false)
    // Helper formatters.
    expect(chessIndex(7, 7)).toBe(63)
    expect(chessPositionKey(chessPositionOf(state))).toContain('w KQkq -')
  })

  it('lets the bot pick only legal moves, for either colour, and start the next game', () => {
    const state = newChessMatch()
    const choice = chessBotChoice(chessView(state, 'player'))
    expect(choice).not.toBeNull()
    expect(choice!.type).toBe('move')
    const applied = applyChess(state, 'player', choice!)
    expect(applied.ok).toBe(true)
    const afterWhite = (applied as { ok: true; state: ChessState }).state
    const blackChoice = chessBotChoice(chessView(afterWhite, 'dealer'))
    expect(blackChoice).not.toBeNull()
    expect(applyChess(afterWhite, 'dealer', blackChoice!).ok).toBe(true)
    expect(chessBotChoice(chessView(state, 'dealer'))).toBeNull()
    const over: ChessState = { ...state, phase: 'gameOver' as ChessPhase, result: { gameNumber: 1, winner: 'white', reason: 'checkmate', stake: 25 } }
    expect(chessBotChoice(chessView(over, 'dealer'))).toEqual({ type: 'nextHand' })
    // Evaluation is symmetric at the start and rewards material.
    expect(chessEvaluate(newChessBoard())).toBe(0)
    expect(chessEvaluate(pos([['K', 'white', 'e1'], ['K', 'black', 'e8'], ['Q', 'white', 'd1']]).board)).toBeGreaterThan(800)
    // Best move from a position with a free capture takes it; with no legal move returns null.
    const freeQueen = pos([['K', 'white', 'e1'], ['Q', 'white', 'd1'], ['K', 'black', 'e8'], ['Q', 'black', 'd8']], 'white')
    // White's queen on d1 can take... nothing free (black queen guarded by king? no: d8 to e1? Qd8 attacks d1 along file d: d7..d2 empty → queens face each other on the d-file!). Skip; use a hanging rook.
    void freeQueen
    const hanging = pos([['K', 'white', 'e1'], ['Q', 'white', 'd1'], ['K', 'black', 'h8'], ['R', 'black', 'd7']], 'white')
    expect(chessBestMove(hanging)).toMatchObject({ from: S('d1'), to: S('d7') })
    const mated = pos([['K', 'white', 'f3'], ['Q', 'white', 'g5'], ['K', 'black', 'h5'], ['P', 'white', 'g4']], 'black')
    // Kh5 is in check from Qg5 — ensure a real mate: white Qg5 covers g-file/rank; Kf3 covers g4.. not needed. Build a simple lonely king checkmate below.
    void mated
    const matePos = pos([['K', 'white', 'f6'], ['Q', 'white', 'g6'], ['K', 'black', 'h8']], 'black') // stalemate, not mate
    expect(chessBestMove(matePos)).toBeNull()
  })

  it('plays a complete bot-vs-bot match through views only: legal moves, 200 chips, ended by chips or draws', () => {
    let state = newChessMatch()
    let steps = 0
    const reasons: Record<string, number> = {}
    while (state.phase !== 'matchOver' && steps < 4000) {
      steps += 1
      expect(state.chips.player + state.chips.dealer).toBe(2 * CHESS_START_CHIPS)
      if (state.phase === 'gameOver') {
        reasons[state.result!.reason] = (reasons[state.result!.reason] ?? 0) + 1
        const side = chessTurn(state)!
        const view = JSON.parse(JSON.stringify(chessView(state, side)))
        expect(chessBotChoice(view)).toEqual({ type: 'nextHand' })
        state = apply(state, side, { type: 'nextHand' })
        continue
      }
      const side = chessTurn(state)!
      const view = JSON.parse(JSON.stringify(chessView(state, side)))
      const choice = chessBotChoice(view)
      expect(choice, `${side} ${state.phase}`).not.toBeNull()
      expect(choice!.type).toBe('move')
      const result = applyChess(state, side, choice!)
      expect(result.ok, `${side} ${JSON.stringify(choice)}`).toBe(true)
      if (!result.ok) break
      state = result.state
    }
    expect(state.phase).toBe('matchOver')
    if (state.matchEndReason === 'draws') {
      expect(state.chips).toEqual({ player: 100, dealer: 100 })
      expect(state.winner).toBeNull()
      expect(state.drawsInRow).toBe(CHESS_DRAW_CAP)
    } else {
      expect(state.matchEndReason).toBe('chips')
      expect(['player', 'dealer']).toContain(state.winner)
      const loser = state.winner === 'player' ? 'dealer' : 'player'
      expect(state.chips[loser]).toBeLessThan(CHESS_STAKE)
    }
    expect(Object.values(reasons).some((count) => count > 0)).toBe(true)
    expect(Object.keys(reasons).every((reason) => ['checkmate', 'stalemate', 'fiftyMove', 'repetition', 'insufficientMaterial'].includes(reason))).toBe(true)
  })
})
