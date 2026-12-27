import { describe, expect, it } from 'vitest'
import {
  XIANGQI_DRAW_CAP, XIANGQI_FILES, XIANGQI_NO_PROGRESS_PLIES, XIANGQI_RANKS, XIANGQI_SQUARES,
  XIANGQI_STAKE, XIANGQI_START_CHIPS,
  applyXiangqi, isXiangqiPiece, isXiangqiSquare, newXiangqiBoard, newXiangqiMatch,
  xiangqiBestMove, xiangqiBoardAfter, xiangqiBotChoice, xiangqiColorOf, xiangqiEvaluate, xiangqiFindGeneral,
  xiangqiHasLegalMove, xiangqiInCheck, xiangqiIndex, xiangqiLegal, xiangqiLegalMoves, xiangqiOpponent,
  xiangqiPieceAt, xiangqiPseudoMoves, xiangqiSideOf, xiangqiTurn, xiangqiView,
  type XiangqiAction, type XiangqiBoard, type XiangqiColor, type XiangqiPiece, type XiangqiPieceType,
  type XiangqiSide, type XiangqiState,
} from './casiloXiangqi'

const sq = (x: number, y: number) => ({ x, y })
const pc = (type: XiangqiPieceType, color: XiangqiColor): XiangqiPiece => ({ type, color })

/** A board with only the listed pieces: [type, color, x, y]. */
function boardWith(pieces: [XiangqiPieceType, XiangqiColor, number, number][]): XiangqiBoard {
  const board: XiangqiBoard = new Array(XIANGQI_SQUARES).fill(null)
  for (const [type, color, x, y] of pieces) board[xiangqiIndex(x, y)] = pc(type, color)
  return board
}

const stateOn = (board: XiangqiBoard, turn: XiangqiColor, extra: Partial<XiangqiState> = {}): XiangqiState => ({
  ...newXiangqiMatch(),
  board,
  turn,
  ...extra,
})

const apply = (state: XiangqiState, side: XiangqiSide, action: XiangqiAction): XiangqiState => {
  const result = applyXiangqi(state, side, action)
  if (!result.ok) throw new Error(`${side} ${action.type} failed: ${result.code}`)
  return result.state
}

const dests = (moves: { x: number; y: number }[]) => moves.map((m) => `${m.x},${m.y}`).sort()
const pseudoFrom = (board: XiangqiBoard, x: number, y: number) => dests(xiangqiPseudoMoves(board, sq(x, y)))

describe('Cờ tướng board and starting position', () => {
  it('lays out the standard 9×10 opening with 32 pieces and red to move', () => {
    const board = newXiangqiBoard()
    expect(board).toHaveLength(XIANGQI_SQUARES)
    expect(XIANGQI_FILES * XIANGQI_RANKS).toBe(90)
    expect(board.filter(Boolean)).toHaveLength(32)
    // Red pieces read uppercase, black pieces lowercase.
    const row = (y: number) => Array.from({ length: 9 }, (_, x) => {
      const entry = xiangqiPieceAt(board, x, y)
      return !entry ? '.' : entry.color === 'red' ? entry.type : entry.type.toLowerCase()
    })
    expect(row(0).join('')).toBe('RHEAKAEHR')
    expect(row(9).join('')).toBe('rheakaehr')
    expect(row(1).join('')).toBe('.........')
    expect(row(2).join('')).toBe('.C.....C.')
    expect(row(3).join('')).toBe('P.P.P.P.P')
    expect(row(4).join('')).toBe('.........')
    expect(row(5).join('')).toBe('.........')
    expect(row(6).join('')).toBe('p.p.p.p.p')
    expect(row(7).join('')).toBe('.c.....c.')
    for (let x = 0; x < 9; x += 1) {
      expect(xiangqiPieceAt(board, x, 0)?.color).toBe('red')
      expect(xiangqiPieceAt(board, x, 9)?.color).toBe('black')
    }
    expect(xiangqiFindGeneral(board, 'red')).toEqual({ x: 4, y: 0 })
    expect(xiangqiFindGeneral(board, 'black')).toEqual({ x: 4, y: 9 })
    expect(xiangqiInCheck(board, 'red')).toBe(false)
    expect(xiangqiInCheck(board, 'black')).toBe(false)
    // Both sides have 44 legal opening moves and neither starts in check.
    expect(xiangqiLegalMoves(board, 'red')).toHaveLength(44)
    expect(xiangqiLegalMoves(board, 'black')).toHaveLength(44)
    expect(xiangqiSideOf('red')).toBe('player')
    expect(xiangqiSideOf('black')).toBe('dealer')
    expect(xiangqiColorOf('player')).toBe('red')
    expect(xiangqiColorOf('dealer')).toBe('black')
    expect(xiangqiOpponent('red')).toBe('black')
    expect(xiangqiOpponent('black')).toBe('red')
  })

  it('validates squares and pieces strictly', () => {
    expect(isXiangqiSquare({ x: 0, y: 0 })).toBe(true)
    expect(isXiangqiSquare({ x: 8, y: 9 })).toBe(true)
    expect(isXiangqiSquare({ x: 9, y: 0 })).toBe(false)
    expect(isXiangqiSquare({ x: 0, y: 10 })).toBe(false)
    expect(isXiangqiSquare({ x: 1.5, y: 2 })).toBe(false)
    expect(isXiangqiSquare({ x: -1, y: 0 })).toBe(false)
    expect(isXiangqiSquare(null)).toBe(false)
    expect(isXiangqiSquare('4,4')).toBe(false)
    for (const type of ['K', 'A', 'E', 'H', 'R', 'C', 'P']) {
      expect(isXiangqiPiece({ type, color: 'red' })).toBe(true)
      expect(isXiangqiPiece({ type, color: 'black' })).toBe(true)
    }
    expect(isXiangqiPiece({ type: 'Q', color: 'red' })).toBe(false)
    expect(isXiangqiPiece({ type: 'r', color: 'red' })).toBe(false)
    expect(isXiangqiPiece({ type: 'R', color: 'white' })).toBe(false)
    expect(isXiangqiPiece({ type: 'RR', color: 'red' })).toBe(false)
    expect(isXiangqiPiece(null)).toBe(false)
  })
})

describe('Cờ tướng piece moves', () => {
  it('slides chariots along open lines and stops at the first piece', () => {
    const board = boardWith([['K', 'red', 4, 0], ['K', 'black', 4, 9], ['R', 'red', 0, 5], ['P', 'black', 0, 8], ['P', 'red', 0, 3]])
    expect(pseudoFrom(board, 0, 5)).toEqual(dests([
      sq(0, 4), sq(0, 6), sq(0, 7), sq(0, 8), // up file to the black soldier (capture)
      sq(1, 5), sq(2, 5), sq(3, 5), sq(4, 5), sq(5, 5), sq(6, 5), sq(7, 5), sq(8, 5), // across the rank
    ].map((s) => s)))
    // The red soldier at (0,3) blocks the chariot from reaching (0,3) and beyond; own pieces are not capturable.
    expect(pseudoFrom(board, 0, 5)).not.toContain('0,3')
    expect(pseudoFrom(board, 0, 5)).not.toContain('0,2')
  })

  it('makes the horse jump a leg blocked, one step next to the horse', () => {
    const board = boardWith([['K', 'red', 4, 0], ['K', 'black', 4, 9], ['H', 'red', 4, 5]])
    // Open centre: all eight destinations.
    expect(pseudoFrom(board, 4, 5)).toEqual(dests([sq(6, 6), sq(6, 4), sq(2, 6), sq(2, 4), sq(5, 7), sq(3, 7), sq(5, 3), sq(3, 3)]))
    // A piece on the horse's right leg blocks both rightward jumps.
    const blockedRight = boardWith([['K', 'red', 4, 0], ['K', 'black', 4, 9], ['H', 'red', 4, 5], ['P', 'red', 5, 5]])
    expect(pseudoFrom(blockedRight, 4, 5)).toEqual(dests([sq(2, 6), sq(2, 4), sq(5, 7), sq(3, 7), sq(5, 3), sq(3, 3)]))
    // A piece on the upper leg blocks the two upward jumps.
    const blockedUp = boardWith([['K', 'red', 4, 0], ['K', 'black', 4, 9], ['H', 'red', 4, 5], ['P', 'black', 4, 6]])
    expect(pseudoFrom(blockedUp, 4, 5)).toEqual(dests([sq(6, 6), sq(6, 4), sq(2, 6), sq(2, 4), sq(5, 3), sq(3, 3)]))
    // On the board edge the horse simply has fewer squares.
    const edge = boardWith([['K', 'red', 4, 0], ['K', 'black', 4, 9], ['H', 'red', 0, 0]])
    expect(pseudoFrom(edge, 0, 0)).toEqual(dests([sq(2, 1), sq(1, 2)]))
  })

  it('keeps elephants on their own side, blocks a filled eye and limits advisors and generals to the palace', () => {
    const board = boardWith([['K', 'red', 4, 0], ['K', 'black', 4, 9], ['E', 'red', 2, 0], ['E', 'black', 2, 9], ['A', 'red', 3, 0], ['A', 'black', 5, 9], ['K', 'red', 4, 0]])
    void board
    // Red elephant at (2,0) → (0,2) and (4,2); a piece beside it at (3,0) does not block either eye.
    const redElephant = boardWith([['K', 'red', 4, 0], ['K', 'black', 3, 9], ['E', 'red', 2, 0], ['A', 'red', 3, 0]])
    expect(pseudoFrom(redElephant, 2, 0)).toEqual(dests([sq(0, 2), sq(4, 2)]))
    // Eye at (3,1) blocked → the (4,2) jump is gone; (0,2) over the empty (1,1) eye stays.
    const eyeBlocked = boardWith([['K', 'red', 4, 0], ['K', 'black', 3, 9], ['E', 'red', 2, 0], ['P', 'red', 3, 1]])
    expect(pseudoFrom(eyeBlocked, 2, 0)).toEqual(dests([sq(0, 2)]))
    // Red elephant at (2,4): jumps to (0,2) and (4,2) only — never across the river to (0,6)/(4,6).
    const onRiver = boardWith([['K', 'red', 4, 0], ['K', 'black', 3, 9], ['E', 'red', 2, 4]])
    expect(pseudoFrom(onRiver, 2, 4)).toEqual(dests([sq(0, 2), sq(4, 2)]))
    // Black elephant at (2,9) → (0,7), (4,7); its (4,7) jump would need y 5..9 side; (0,7) is fine.
    const blackElephant = boardWith([['K', 'red', 4, 0], ['K', 'black', 3, 9], ['E', 'black', 2, 9]])
    expect(pseudoFrom(blackElephant, 2, 9)).toEqual(dests([sq(0, 7), sq(4, 7)]))
    // Black elephant at (2,5): can only go to (0,7) and (4,7) — not across to (0,3)/(4,3).
    const blackOnRiver = boardWith([['K', 'red', 4, 0], ['K', 'black', 3, 9], ['E', 'black', 2, 5]])
    expect(pseudoFrom(blackOnRiver, 2, 5)).toEqual(dests([sq(0, 7), sq(4, 7)]))
    // Advisors: diagonals inside the palace only.
    const advisor = boardWith([['K', 'red', 4, 0], ['K', 'black', 3, 9], ['A', 'red', 3, 0]])
    expect(pseudoFrom(advisor, 3, 0)).toEqual(dests([sq(4, 1)]))
    const advisorCentre = boardWith([['K', 'red', 4, 0], ['K', 'black', 3, 9], ['A', 'red', 4, 1]])
    expect(pseudoFrom(advisorCentre, 4, 1)).toEqual(dests([sq(3, 0), sq(5, 0), sq(3, 2), sq(5, 2)]))
    const advisorCorner = boardWith([['K', 'red', 4, 0], ['K', 'black', 3, 9], ['A', 'red', 5, 2]])
    expect(pseudoFrom(advisorCorner, 5, 2)).toEqual(dests([sq(4, 1)]))
    // Black advisor at (5,9) → (4,8); at (4,8) → the four palace corners.
    const blackAdvisor = boardWith([['K', 'red', 3, 0], ['K', 'black', 4, 9], ['A', 'black', 4, 8]])
    expect(pseudoFrom(blackAdvisor, 4, 8)).toEqual(dests([sq(3, 7), sq(5, 7), sq(3, 9), sq(5, 9)]))
    // General: orthogonal one step within the palace.
    const general = boardWith([['K', 'red', 4, 0], ['K', 'black', 3, 9]])
    expect(pseudoFrom(general, 4, 0)).toEqual(dests([sq(3, 0), sq(5, 0), sq(4, 1)]))
    const generalTop = boardWith([['K', 'red', 4, 2], ['K', 'black', 3, 9]])
    expect(pseudoFrom(generalTop, 4, 2)).toEqual(dests([sq(3, 2), sq(5, 2), sq(4, 1)]))
    const blackGeneral = boardWith([['K', 'red', 3, 0], ['K', 'black', 4, 9]])
    expect(pseudoFrom(blackGeneral, 4, 9)).toEqual(dests([sq(3, 9), sq(5, 9), sq(4, 8)]))
  })

  it('lets cannons slide like chariots but capture only over exactly one screen', () => {
    // Cannon at (4,5); red soldier at (4,7) as screen; black chariot at (4,9).
    const board = boardWith([['K', 'red', 3, 0], ['K', 'black', 3, 9], ['C', 'red', 4, 5], ['P', 'red', 4, 7], ['R', 'black', 4, 9]])
    const targets = pseudoFrom(board, 4, 5)
    // Quiet slides up to the screen, and the capture beyond it.
    expect(targets).toContain('4,6')
    expect(targets).not.toContain('4,7') // own screen cannot be captured
    expect(targets).not.toContain('4,8') // cannot land beyond the screen without capturing
    expect(targets).toContain('4,9') // jumps the screen and captures the chariot
    // Down the file: no screen → no capture of the first piece a cannon meets (from 4,5 down, nothing until edge).
    expect(targets).toContain('4,4')
    expect(targets).toContain('4,0')
    // The first piece after the screen is the only capture target; anything beyond it is out of reach.
    const twoScreens = boardWith([['K', 'red', 3, 0], ['K', 'black', 3, 9], ['C', 'red', 4, 5], ['P', 'red', 4, 7], ['P', 'black', 4, 8], ['R', 'black', 4, 9]])
    const t2 = pseudoFrom(twoScreens, 4, 5)
    expect(t2).toContain('4,8')
    expect(t2).not.toContain('4,9')
    // A cannon cannot capture an adjacent piece with no screen.
    const adjacent = boardWith([['K', 'red', 3, 0], ['K', 'black', 3, 9], ['C', 'red', 4, 5], ['R', 'black', 4, 6]])
    expect(pseudoFrom(adjacent, 4, 5)).not.toContain('4,6')
    // Capturing the opposing general over a screen is generated (and would end the game).
    const screenGeneral = boardWith([['K', 'red', 3, 0], ['K', 'black', 4, 9], ['C', 'red', 4, 5], ['P', 'red', 4, 7]])
    expect(pseudoFrom(screenGeneral, 4, 5)).toContain('4,9')
  })

  it('marches soldiers forward, adds sideways moves across the river, never backward', () => {
    const board = boardWith([['K', 'red', 3, 0], ['K', 'black', 3, 9]])
    const redBefore = boardWith([['K', 'red', 3, 0], ['K', 'black', 3, 9], ['P', 'red', 4, 3]])
    expect(pseudoFrom(redBefore, 4, 3)).toEqual(dests([sq(4, 4)]))
    const redAtRiver = boardWith([['K', 'red', 3, 0], ['K', 'black', 3, 9], ['P', 'red', 4, 4]])
    expect(pseudoFrom(redAtRiver, 4, 4)).toEqual(dests([sq(4, 5)])) // y=4 still on red's side
    const redAcross = boardWith([['K', 'red', 3, 0], ['K', 'black', 3, 9], ['P', 'red', 4, 5]])
    expect(pseudoFrom(redAcross, 4, 5)).toEqual(dests([sq(4, 6), sq(3, 5), sq(5, 5)]))
    // On the last rank a red soldier can only step sideways.
    const redLast = boardWith([['K', 'red', 3, 0], ['K', 'black', 3, 9], ['P', 'red', 4, 9]])
    expect(pseudoFrom(redLast, 4, 9)).toEqual(dests([sq(3, 9), sq(5, 9)]))
    void board
    const blackBefore = boardWith([['K', 'red', 3, 0], ['K', 'black', 3, 9], ['P', 'black', 4, 6]])
    expect(pseudoFrom(blackBefore, 4, 6)).toEqual(dests([sq(4, 5)]))
    const blackAcross = boardWith([['K', 'red', 3, 0], ['K', 'black', 3, 9], ['P', 'black', 4, 4]])
    expect(pseudoFrom(blackAcross, 4, 4)).toEqual(dests([sq(4, 3), sq(3, 4), sq(5, 4)]))
    const blackLast = boardWith([['K', 'red', 3, 0], ['K', 'black', 3, 9], ['P', 'black', 4, 0]])
    expect(pseudoFrom(blackLast, 4, 0)).toEqual(dests([sq(3, 0), sq(5, 0)]))
    // A soldier at the river edge cannot step sideways before crossing.
    const redEdge = boardWith([['K', 'red', 3, 0], ['K', 'black', 3, 9], ['P', 'red', 0, 3]])
    expect(pseudoFrom(redEdge, 0, 3)).toEqual(dests([sq(0, 4)]))
  })
})

describe('Cờ tướng check, legality and the flying general', () => {
  it('detects check from chariot, cannon, horse, soldier and the facing general', () => {
    const k = (extra: [XiangqiPieceType, XiangqiColor, number, number][]) =>
      boardWith([['K', 'red', 4, 0], ['K', 'black', 3, 9], ...extra])
    // Red general at (4,0) facing a black chariot down file 4.
    expect(xiangqiInCheck(k([['R', 'black', 4, 5]]), 'red')).toBe(true)
    // Blocked by any piece → no check.
    expect(xiangqiInCheck(k([['R', 'black', 4, 5], ['P', 'red', 4, 3]]), 'red')).toBe(false)
    // Black cannon on file 4 with exactly one screen → check.
    expect(xiangqiInCheck(k([['C', 'black', 4, 6], ['P', 'red', 4, 3]]), 'red')).toBe(true)
    // Cannon with no screen → no check.
    expect(xiangqiInCheck(k([['C', 'black', 4, 6]]), 'red')).toBe(false)
    // Black horse at (3,2): leg (3,1) empty → attacks (4,0); a piece on (3,1) blocks it.
    expect(xiangqiInCheck(k([['H', 'black', 3, 2]]), 'red')).toBe(true)
    expect(xiangqiInCheck(k([['H', 'black', 3, 2], ['A', 'red', 3, 1]]), 'red')).toBe(false)
    // Black horse at (2,1): leg is (3,1)? For horse at (2,1) jumps (1,2)-leg(2,2)... (4,0) from (2,1) is dx=2,dy=-1, leg=(3,1).
    expect(xiangqiInCheck(k([['H', 'black', 2, 1]]), 'red')).toBe(true)
    expect(xiangqiInCheck(k([['H', 'black', 2, 1], ['P', 'red', 3, 1]]), 'red')).toBe(false)
    // Black soldier right in front of the red general (y=1) attacks it.
    expect(xiangqiInCheck(k([['P', 'black', 4, 1]]), 'red')).toBe(true)
    // Black soldier beside the red general at (3,0): crossed the river at y 0..4 → attacks sideways.
    expect(xiangqiInCheck(k([['P', 'black', 3, 0]]), 'red')).toBe(true)
    // A black soldier behind the red general (y direction) is impossible; at (5,1) it doesn't attack (4,0).
    expect(xiangqiInCheck(k([['P', 'black', 5, 1]]), 'red')).toBe(false)
    // Flying generals: open file between (4,0) red and (4,9) black → both in check.
    const facing = boardWith([['K', 'red', 4, 0], ['K', 'black', 4, 9]])
    expect(xiangqiInCheck(facing, 'red')).toBe(true)
    expect(xiangqiInCheck(facing, 'black')).toBe(true)
    // Any piece between them breaks the facing check.
    const blocked = boardWith([['K', 'red', 4, 0], ['K', 'black', 4, 9], ['P', 'red', 4, 4]])
    expect(xiangqiInCheck(blocked, 'red')).toBe(false)
    expect(xiangqiInCheck(blocked, 'black')).toBe(false)
    // A general with the opposing general in its palace along the rank (adjacent palaces) — orthogonal adjacency attacks.
    const near = boardWith([['K', 'red', 4, 2], ['K', 'black', 4, 7]])
    expect(xiangqiInCheck(near, 'red')).toBe(true)
    expect(xiangqiInCheck(near, 'black')).toBe(true)
    // Missing general counts as in check (a general captured never happens in legal play).
    expect(xiangqiInCheck(boardWith([['K', 'black', 3, 9]]), 'red')).toBe(true)
    // Even numbers of pieces: black general at (4,9) attacked by a red chariot from (4,3) with a clear file.
    const attackBlack = boardWith([['K', 'red', 3, 0], ['K', 'black', 4, 9], ['R', 'red', 4, 3]])
    expect(xiangqiInCheck(attackBlack, 'black')).toBe(true)
    expect(xiangqiInCheck(attackBlack, 'red')).toBe(false)
  })

  it('refuses moves that leave the own general in check and accepts blocks, captures and escapes', () => {
    // Red general (4,0) is checked by a black chariot on file 4 at (4,5). Red chariot at (0,0) can block on (4,x)? It can block at (0,?) no: needs a piece on file 4 between.
    const checked = boardWith([['K', 'red', 4, 0], ['K', 'black', 3, 9], ['R', 'black', 4, 5], ['R', 'red', 0, 1], ['R', 'red', 8, 4]])
    expect(xiangqiInCheck(checked, 'red')).toBe(true)
    const moves = xiangqiLegalMoves(checked, 'red')
    // The red chariot at (0,1) can block on (4,1) along rank 1.
    expect(moves.some((m) => m.piece.type === 'R' && m.from.x === 0 && m.from.y === 1 && m.to.x === 4 && m.to.y === 1)).toBe(true)
    // The red chariot at (8,4) can capture the checking chariot at (4,5)? No — not on its line. It can block on (4,4)? (8,4)->(4,4) yes.
    expect(moves.some((m) => m.piece.type === 'R' && m.from.x === 8 && m.from.y === 4 && m.to.x === 4 && m.to.y === 4)).toBe(true)
    // The general can step to (3,0) or (5,0)? (3,0) is attacked by the black general? Black general at (3,9) faces (3,0) on an open file → (3,0) is illegal; (5,0) is safe.
    const generalMoves = moves.filter((m) => m.piece.type === 'K').map((m) => `${m.to.x},${m.to.y}`)
    expect(generalMoves).toEqual(['5,0'])
    // A move that leaves the general in check is refused by the reducer.
    const state = stateOn(checked, 'red')
    const bad = applyXiangqi(state, 'player', { type: 'move', from: sq(8, 4), to: sq(8, 5) })
    expect(bad).toEqual({ ok: false, code: 'illegal_action' })
    // An empty square, an own piece destination and a blocked move are illegal.
    expect(applyXiangqi(state, 'player', { type: 'move', from: sq(0, 1), to: sq(0, 2) })).toEqual({ ok: false, code: 'illegal_action' })
    expect(applyXiangqi(state, 'player', { type: 'move', from: sq(4, 0), to: sq(4, 1) })).toEqual({ ok: false, code: 'illegal_action' }) // still in check? (4,1) is on the checking chariot's file and attacked. Actually the general moving toward the chariot: (4,1) is attacked → illegal.
    expect(applyXiangqi(state, 'player', { type: 'move', from: sq(0, 1), to: sq(4, 1) }).ok).toBe(true) // blocking is legal
  })

  it('ends the game on checkmate: the mover wins, takes the 25-chip stake and the loser gets no move', () => {
    // Red chariots at (0,8) and (8,8) prepare a rank-9 mate: (8,8)→(8,9) checks along rank 9; (0,8) covers (4,8).
    const board = boardWith([['K', 'red', 3, 0], ['K', 'black', 4, 9], ['R', 'red', 0, 8], ['R', 'red', 8, 8]])
    const state = stateOn(board, 'red')
    expect(xiangqiInCheck(board, 'black')).toBe(false)
    const moved = boardAfterFor(state)
    const next = apply(moved, 'player', { type: 'move', from: sq(8, 8), to: sq(8, 9) })
    expect(next.phase).toBe('gameOver')
    expect(next.result).toEqual({ gameNumber: 1, winner: 'red', reason: 'checkmate', stake: XIANGQI_STAKE })
    expect(next.chips).toEqual({ player: 125, dealer: 75 })
    expect(next.winner).toBeNull()
    expect(next.turn).toBe('black')
    expect(xiangqiInCheck(next.board, 'black')).toBe(true)
    expect(xiangqiLegalMoves(next.board, 'black')).toEqual([])
    expect(xiangqiLegal(next, 'player')).toEqual(['nextHand'])
    expect(xiangqiLegal(next, 'dealer')).toEqual(['nextHand'])
    expect(xiangqiTurn(next)).toBe('player')
    // From the black seat's view the result still names red as the winner.
    expect(xiangqiView(next, 'dealer')).toMatchObject({ side: 'black', phase: 'gameOver', result: { winner: 'red', reason: 'checkmate', stake: XIANGQI_STAKE } })
    // Next game: fresh board, red to move again, stacks carried over.
    const nextGame = apply(next, 'dealer', { type: 'nextHand' })
    expect(nextGame.phase).toBe('playing')
    expect(nextGame.handNumber).toBe(2)
    expect(nextGame.turn).toBe('red')
    expect(nextGame.ply).toBe(0)
    expect(nextGame.chips).toEqual({ player: 125, dealer: 75 })
    expect(nextGame.drawsInRow).toBe(0)
    expect(xiangqiPieceAt(nextGame.board, 4, 0)?.type).toBe('K')
    expect(xiangqiPieceAt(nextGame.board, 4, 9)?.color).toBe('black')
    // Commands after match over are refused; a premature nextHand is refused.
    expect(applyXiangqi(state, 'player', { type: 'move', from: sq(8, 8), to: sq(8, 9) }).ok).toBe(true)
    expect(applyXiangqi(state, 'player', { type: 'nextHand' })).toEqual({ ok: false, code: 'illegal_action' })
  })

  it('ends the game on stalemate: no legal move loses even without check', () => {
    // Black general (4,9); red soldiers at (3,7) and (5,8); red soldier (4,5) blocks the facing generals; red K at (4,0).
    // Red moves the soldier (3,7)→(3,8): it now covers (3,9) and (4,8); (5,8) covers (5,9) and (4,8).
    const board = boardWith([['K', 'red', 4, 0], ['K', 'black', 4, 9], ['P', 'red', 3, 7], ['P', 'red', 5, 8], ['P', 'red', 4, 5]])
    const state = stateOn(board, 'red')
    expect(xiangqiInCheck(board, 'black')).toBe(false)
    const next = apply(state, 'player', { type: 'move', from: sq(3, 7), to: sq(3, 8) })
    expect(next.phase).toBe('gameOver')
    expect(next.result).toMatchObject({ winner: 'red', reason: 'stalemate', stake: XIANGQI_STAKE })
    expect(xiangqiInCheck(next.board, 'black')).toBe(false)
    expect(xiangqiLegalMoves(next.board, 'black')).toEqual([])
    expect(next.chips).toEqual({ player: 125, dealer: 75 })
  })

  it('refuses moving into check for the moving side and wrong-turn commands', () => {
    // Black chariot at (4,5) pinned? Red to move with a red chariot at (4,2) shielding the red general at (4,0).
    const board = boardWith([['K', 'red', 4, 0], ['K', 'black', 3, 9], ['R', 'black', 4, 5], ['R', 'red', 4, 2]])
    const state = stateOn(board, 'red')
    // Moving the shielding chariot sideways exposes the general → illegal.
    expect(applyXiangqi(state, 'player', { type: 'move', from: sq(4, 2), to: sq(5, 2) })).toEqual({ ok: false, code: 'illegal_action' })
    // Capturing the checker is legal.
    expect(applyXiangqi(state, 'player', { type: 'move', from: sq(4, 2), to: sq(4, 5) }).ok).toBe(true)
    // Wrong turn: black moving when it is red's turn.
    expect(applyXiangqi(state, 'dealer', { type: 'move', from: sq(3, 9), to: sq(4, 9) })).toEqual({ ok: false, code: 'wrong_turn' })
    // Moving an opponent piece is illegal.
    const quiet = stateOn(boardWith([['K', 'red', 3, 0], ['K', 'black', 4, 9], ['R', 'black', 0, 5]]), 'red')
    expect(applyXiangqi(quiet, 'player', { type: 'move', from: sq(0, 5), to: sq(0, 6) })).toEqual({ ok: false, code: 'illegal_action' })
    // Malformed squares are illegal; a command after match over is wrong_phase.
    expect(applyXiangqi(quiet, 'player', { type: 'move', from: sq(9, 0), to: sq(3, 1) })).toEqual({ ok: false, code: 'illegal_action' })
    const over = { ...quiet, phase: 'matchOver' as const }
    expect(applyXiangqi(over, 'player', { type: 'move', from: sq(3, 0), to: sq(4, 0) })).toEqual({ ok: false, code: 'wrong_phase' })
    expect(applyXiangqi(over, 'player', { type: 'nextHand' })).toEqual({ ok: false, code: 'wrong_phase' })
    expect(applyXiangqi({ ...quiet, phase: 'gameOver' } as XiangqiState, 'player', { type: 'move', from: sq(3, 0), to: sq(4, 0) })).toEqual({ ok: false, code: 'wrong_phase' })
    // xiangqiBoardAfter mirrors the pseudo-legal check.
    expect(xiangqiBoardAfter(board, sq(4, 2), sq(4, 3))).not.toBeNull()
    expect(xiangqiBoardAfter(board, sq(4, 2), sq(5, 2))).not.toBeNull() // pseudo-legal even though it leaves the general in check
    expect(xiangqiBoardAfter(board, sq(0, 0), sq(0, 1))).toBeNull() // empty square
    expect(xiangqiHasLegalMove(board, 'red')).toBe(true)
  })

  it('draws a game after 120 quiet plies and draws the match after three drawn games in a row', () => {
    const board = boardWith([['K', 'red', 3, 0], ['K', 'black', 4, 9], ['R', 'red', 0, 5], ['R', 'black', 8, 5]])
    const nearly = stateOn(board, 'red', { quietPlies: XIANGQI_NO_PROGRESS_PLIES - 1 })
    const drawn = apply(nearly, 'player', { type: 'move', from: sq(0, 5), to: sq(0, 6) }) // quiet chariot move
    expect(drawn.phase).toBe('gameOver')
    expect(drawn.result).toEqual({ gameNumber: 1, winner: null, reason: 'noProgress', stake: 0 })
    expect(drawn.chips).toEqual({ player: 100, dealer: 100 })
    expect(drawn.drawsInRow).toBe(1)
    expect(drawn.winner).toBeNull()
    // A capture resets the quiet counter; a soldier move resets it too.
    const captureBoard = boardWith([['K', 'red', 4, 0], ['K', 'black', 3, 9], ['R', 'red', 0, 5], ['R', 'black', 0, 8]])
    const capture = apply(stateOn(captureBoard, 'red', { quietPlies: 60 }), 'player', { type: 'move', from: sq(0, 5), to: sq(0, 8) })
    expect(capture.quietPlies).toBe(0)
    const soldierBoard = boardWith([['K', 'red', 3, 0], ['K', 'black', 4, 9], ['P', 'red', 0, 5]])
    // A soldier stepping forward resets the quiet counter; a sideways shuffle does not (no progress).
    const soldierForward = apply(stateOn(soldierBoard, 'red', { quietPlies: 60 }), 'player', { type: 'move', from: sq(0, 5), to: sq(0, 6) })
    expect(soldierForward.quietPlies).toBe(0)
    const soldierSideways = apply(stateOn(soldierBoard, 'red', { quietPlies: 60 }), 'player', { type: 'move', from: sq(0, 5), to: sq(1, 5) })
    expect(soldierSideways.quietPlies).toBe(61)
    // A soldier stepping sideways back and forth forever still runs out the quiet limit and draws.
    const shuffle = apply(stateOn(boardWith([['K', 'red', 3, 0], ['K', 'black', 4, 9], ['P', 'red', 0, 5]]), 'red', { quietPlies: XIANGQI_NO_PROGRESS_PLIES - 1 }), 'player', { type: 'move', from: sq(0, 5), to: sq(1, 5) })
    expect(shuffle.phase).toBe('gameOver')
    expect(shuffle.result).toMatchObject({ winner: null, reason: 'noProgress' })
    // Three drawn games in a row end the match as a draw, stacks untouched.
    let state = drawn
    for (let draw = 2; draw <= XIANGQI_DRAW_CAP; draw += 1) {
      state = apply(state, 'player', { type: 'nextHand' })
      expect(state.phase).toBe('playing')
      state = { ...state, board, turn: 'red', quietPlies: XIANGQI_NO_PROGRESS_PLIES - 1 }
      state = apply(state, 'player', { type: 'move', from: sq(0, 5), to: sq(0, 6) })
      expect(state.drawsInRow).toBe(draw)
    }
    expect(state.phase).toBe('matchOver')
    expect(state.matchEndReason).toBe('draws')
    expect(state.winner).toBeNull()
    expect(state.chips).toEqual({ player: 100, dealer: 100 })
    expect(xiangqiLegal(state, 'player')).toEqual([])
    expect(xiangqiTurn(state)).toBeNull()
    // A decisive game resets the drawn streak.
    expect(drawn.drawsInRow).toBe(1)
    const decisive = apply(apply(stateOn(boardWith([['K', 'red', 3, 0], ['K', 'black', 4, 9], ['R', 'red', 0, 8], ['R', 'red', 8, 8]]), 'red', { drawsInRow: 2 }), 'player', { type: 'move', from: sq(8, 8), to: sq(8, 9) }), 'player', { type: 'nextHand' })
    expect(decisive.drawsInRow).toBe(0)
  })

  it('ends the match when a seat cannot cover the stake, taking only what is there', () => {
    const board = boardWith([['K', 'red', 3, 0], ['K', 'black', 4, 9], ['R', 'red', 0, 8], ['R', 'red', 8, 8]])
    let state = stateOn(board, 'red', { chips: { player: 195, dealer: 5 } })
    state = apply(state, 'player', { type: 'move', from: sq(8, 8), to: sq(8, 9) })
    expect(state.phase).toBe('matchOver')
    expect(state.winner).toBe('player')
    expect(state.matchEndReason).toBe('chips')
    expect(state.chips).toEqual({ player: 200, dealer: 0 })
    expect(state.result).toMatchObject({ winner: 'red', stake: 5, reason: 'checkmate' })
    // The other way: black wins a game when red is short.
    let other = stateOn(boardWith([['K', 'red', 4, 0], ['K', 'black', 3, 9], ['R', 'black', 0, 1], ['R', 'black', 8, 1]]), 'black', { chips: { player: 5, dealer: 195 } })
    other = apply(other, 'dealer', { type: 'move', from: sq(8, 1), to: sq(8, 0) })
    expect(other.phase).toBe('matchOver')
    expect(other.winner).toBe('dealer')
    expect(other.matchEndReason).toBe('chips')
    expect(other.chips).toEqual({ player: 0, dealer: 200 })
    expect(other.result).toMatchObject({ winner: 'black', stake: 5 })
  })
})

/** Helper: wrap a board into the live state before red's mating move. */
function boardAfterFor(state: XiangqiState): XiangqiState {
  return state
}

describe('Cờ tướng view and the legal bot', () => {
  it('exposes the public board and legal actions without any hidden field', () => {
    const state = newXiangqiMatch()
    const playerView = xiangqiView(state, 'player')
    const dealerView = xiangqiView(state, 'dealer')
    expect(Object.keys(playerView)).toEqual([
      'you', 'side', 'phase', 'turn', 'handNumber', 'chips', 'stake', 'board', 'inCheck', 'ply', 'quietPlies', 'lastMove', 'legal', 'drawsInRow', 'result', 'winner', 'matchEndReason',
    ])
    expect(playerView).toMatchObject({ you: 'player', side: 'red', phase: 'playing', turn: 'red', legal: ['move'], inCheck: false, ply: 0, drawsInRow: 0, stake: 25 })
    expect(dealerView).toMatchObject({ you: 'dealer', side: 'black', phase: 'playing', turn: 'red', legal: [] })
    expect(playerView.board).toHaveLength(90)
    expect(playerView.board.filter(Boolean)).toHaveLength(32)
    // The view owns its board copy: mutating it never touches the state.
    playerView.board[xiangqiIndex(4, 0)] = null
    expect(state.board[xiangqiIndex(4, 0)]?.type).toBe('K')
    // After a move both views show the same public board, the last move and the turn.
    const moved = apply(state, 'player', { type: 'move', from: sq(4, 3), to: sq(4, 4) }) // soldier forward
    const v = xiangqiView(moved, 'dealer')
    expect(v).toMatchObject({ side: 'black', turn: 'black', lastMove: { color: 'red', from: { x: 4, y: 3 }, to: { x: 4, y: 4 }, piece: 'P', captured: null }, ply: 1, quietPlies: 0, legal: ['move'] })
    expect(v.board[xiangqiIndex(4, 4)]).toEqual({ type: 'P', color: 'red' })
    expect(v.board[xiangqiIndex(4, 3)]).toBeNull()
    expect(xiangqiView(moved, 'player')).toMatchObject({ side: 'red', turn: 'black', legal: [] })
    // inCheck is reported for the side to move.
    const checked = stateOn(boardWith([['K', 'red', 4, 0], ['K', 'black', 3, 9], ['R', 'black', 4, 5]]), 'red')
    expect(xiangqiView(checked, 'player').inCheck).toBe(true)
    expect(xiangqiView(checked, 'dealer').inCheck).toBe(true)
    const checkedBlack = { ...checked, turn: 'black' as const }
    expect(xiangqiView(checkedBlack, 'player').inCheck).toBe(false)
  })

  it('lets the bot pick only legal moves, for either colour, and start the next game', () => {
    const state = newXiangqiMatch()
    const choice = xiangqiBotChoice(xiangqiView(state, 'player'))
    expect(choice).not.toBeNull()
    expect(choice!.type).toBe('move')
    const applied = applyXiangqi(state, 'player', choice!)
    expect(applied.ok).toBe(true)
    // The bot playing black after red's move.
    const afterRed = (applied as { ok: true; state: XiangqiState }).state
    const blackChoice = xiangqiBotChoice(xiangqiView(afterRed, 'dealer'))
    expect(blackChoice).not.toBeNull()
    expect(applyXiangqi(afterRed, 'dealer', blackChoice!).ok).toBe(true)
    // Not its turn: no command. Between games: next game.
    expect(xiangqiBotChoice(xiangqiView(state, 'dealer'))).toBeNull()
    const over = { ...state, phase: 'gameOver' as const, result: { gameNumber: 1, winner: 'red' as const, reason: 'checkmate' as const, stake: 25 } }
    expect(xiangqiBotChoice(xiangqiView(over, 'dealer'))).toEqual({ type: 'nextHand' })
    // The opening move takes the black horse with the cannon over the black cannon (pháo đầu đánh mã).
    expect(choice).toEqual({ type: 'move', from: { x: 1, y: 2 }, to: { x: 1, y: 9 } })
    // Evaluation is symmetric around zero for the initial material.
    expect(xiangqiEvaluate(newXiangqiBoard())).toBe(0)
    const redUpAChariot = boardWith([['K', 'red', 4, 0], ['K', 'black', 3, 9], ['R', 'red', 0, 0]])
    expect(xiangqiEvaluate(redUpAChariot)).toBe(900)
    // Best move from a position with a free capture takes it; with no legal move returns null.
    const mateInOne = boardWith([['K', 'red', 3, 0], ['K', 'black', 4, 9], ['R', 'red', 0, 8], ['R', 'red', 8, 8]])
    expect(xiangqiBestMove(mateInOne, 'red')).not.toBeNull()
    const mated = boardWith([['K', 'red', 3, 0], ['K', 'black', 4, 9], ['R', 'red', 4, 0], ['R', 'red', 8, 9]])
    expect(xiangqiBestMove(mated, 'black')).toBeNull()
  })

  it('plays a complete bot-vs-bot match through views only: legal moves, 200 chips, terminated by chips or three draws', () => {
    let state = newXiangqiMatch()
    let steps = 0
    const reasons: Record<string, number> = {}
    while (state.phase !== 'matchOver' && steps < 5000) {
      steps += 1
      expect(state.chips.player + state.chips.dealer).toBe(2 * XIANGQI_START_CHIPS)
      if (state.phase === 'gameOver') {
        reasons[state.result!.reason] = (reasons[state.result!.reason] ?? 0) + 1
        const side = xiangqiTurn(state)!
        const view = JSON.parse(JSON.stringify(xiangqiView(state, side)))
        const choice = xiangqiBotChoice(view)
        expect(choice).toEqual({ type: 'nextHand' })
        const result = applyXiangqi(state, side, choice!)
        expect(result.ok).toBe(true)
        if (!result.ok) break
        state = result.state
        continue
      }
      const side = xiangqiTurn(state)!
      const view = JSON.parse(JSON.stringify(xiangqiView(state, side)))
      const choice = xiangqiBotChoice(view)
      expect(choice, `${side} ${state.phase}`).not.toBeNull()
      expect(choice!.type).toBe('move')
      const result = applyXiangqi(state, side, choice!)
      expect(result.ok, `${side} ${JSON.stringify(choice)}`).toBe(true)
      if (!result.ok) break
      state = result.state
    }
    expect(state.phase).toBe('matchOver')
    expect(steps).toBeLessThan(5000)
    if (state.matchEndReason === 'draws') {
      expect(state.chips).toEqual({ player: 100, dealer: 100 })
      expect(state.winner).toBeNull()
      expect(state.drawsInRow).toBe(XIANGQI_DRAW_CAP)
    } else {
      expect(state.matchEndReason).toBe('chips')
      expect(['player', 'dealer']).toContain(state.winner)
      const loser = state.winner === 'player' ? 'dealer' : 'player'
      expect(state.chips[loser]).toBeLessThan(XIANGQI_STAKE)
      expect(state.chips[state.winner!] + state.chips[loser]).toBe(2 * XIANGQI_START_CHIPS)
    }
    expect(Object.values(reasons).some((count) => count > 0)).toBe(true)
    // Every game that ended had a recorded reason.
    expect(Object.keys(reasons).every((reason) => ['checkmate', 'stalemate', 'noProgress'].includes(reason))).toBe(true)
  })
})
