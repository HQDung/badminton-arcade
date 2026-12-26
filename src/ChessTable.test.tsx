import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import {
  CHESS_DRAW_CAP, CHESS_FIFTY_MOVE_PLIES, CHESS_STAKE, CHESS_START_CHIPS,
  applyChess, chessIndex, chessView, newChessMatch,
  type ChessAction, type ChessBoard, type ChessCastling, type ChessColor, type ChessPiece, type ChessPieceType,
  type ChessSide, type ChessState,
} from './casiloChess'
import { copyFor, type Copy } from './i18n'
import { vi as viCopy } from './i18n.vi'
import { CHESS_GLYPHS, ChessBoard as ChessBoardView, ChessTable } from './ChessTable'

const S = (name: string) => ({ x: 'abcdefgh'.indexOf(name[0]!), y: Number(name[1]) - 1 })
const pc = (type: ChessPieceType, color: ChessColor): ChessPiece => ({ type, color })
const NO_CASTLE: ChessCastling = { whiteK: false, whiteQ: false, blackK: false, blackQ: false }
const boardWith = (pieces: [ChessPieceType, ChessColor, string][]): ChessBoard => {
  const board: ChessBoard = new Array(64).fill(null)
  for (const [type, color, name] of pieces) board[S(name).y * 8 + S(name).x] = pc(type, color)
  return board
}
const stateOn = (board: ChessBoard, turn: ChessColor, extra: Partial<ChessState> = {}): ChessState => ({
  ...newChessMatch(), board, turn, castling: NO_CASTLE, ...extra,
})
const play = (state: ChessState, side: ChessSide, action: ChessAction): ChessState => {
  const result = applyChess(state, side, action)
  if (!result.ok) throw new Error(`${side} ${action.type} failed: ${result.code}`)
  return result.state
}
const mv = (from: string, to: string, promotion?: ChessPieceType) => ({
  type: 'move' as const, from: S(from), to: S(to), ...(promotion ? { promotion } : {}),
})
const clean = (html: string) => html.replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
const actionsHtml = (html: string) => html.slice(html.indexOf('class="ch-actions"'), html.indexOf('class="ch-help"'))
const boardHtml = (html: string) => html.slice(html.indexOf('class="ch-board"'), html.indexOf('class="ch-status"'))

const renderBoard = (text: Copy, state: ChessState, side: ChessSide = 'player', extra: { busyText?: string } = {}) =>
  clean(renderToString(
    <ChessBoardView copy={text.casilo.chess} view={chessView(state, side)} onCommand={() => {}} busyText={extra.busyText} />,
  ))

describe('Cờ vua table UI', () => {
  for (const [locale, text] of [['en', copyFor.en], ['vi', viCopy]] as const) {
    it(`opens as a dialog offering the bot table and a 1v1 room (${locale})`, () => {
      const html = clean(renderToString(<ChessTable text={text} onClose={() => {}} />))
      const copy = text.casilo.chess
      expect(html).toContain('class="sheet casilo-sheet casilo-table-sheet"')
      expect(html).toContain(copy.title)
      expect(html).toContain(copy.intro)
      expect(html).toContain(copy.playBot)
      expect(html).toContain(copy.playOnline)
      expect(html).toContain(copy.modesAria)
    })

    it(`draws the 8×8 board with 32 pieces, white at the bottom and the right controls on your turn (${locale})`, () => {
      const copy = text.casilo.chess
      const html = renderBoard(text, newChessMatch())
      const board = boardHtml(html)
      expect(board.match(/class="ch-cell"/g)).toHaveLength(64)
      expect(board.match(/class="ch-glyph"/g)).toHaveLength(32)
      // Rows come from rank 8 (black's back rank) down to rank 1 (white's back rank).
      const squares = [...board.matchAll(/data-square-name="([a-h][1-8])"/g)].map((m) => m[1])
      expect(squares[0]).toBe('a8')
      expect(squares[7]).toBe('h8')
      expect(squares[8]).toBe('a7')
      expect(squares[56]).toBe('a1')
      expect(squares[60]).toBe('e1')
      expect(squares[63]).toBe('h1')
      // 32 dark squares and 32 light squares.
      expect(board.match(/data-dark="true"/g)).toHaveLength(32)
      expect(board.match(/class="ch-cell"/g)).toHaveLength(64)
      // White pieces at the bottom (rank 1) and black at the top (rank 8).
      expect(board).toMatch(/data-square-name="e1"[^>]*data-piece="K" data-color="white"/)
      expect(board).toMatch(/data-square-name="e8"[^>]*data-piece="K" data-color="black"/)
      expect(board).toContain(CHESS_GLYPHS.K)
      expect(board).toContain(CHESS_GLYPHS.Q)
      expect(board).toContain(CHESS_GLYPHS.P)
      // Seat header, game info, stake and turn.
      expect(html).toContain(copy.you)
      expect(html).toContain(copy.opponent)
      expect(html).toContain(copy.white)
      expect(html).toContain(copy.black)
      expect(html).toContain(copy.gameLabel(1))
      expect(html).toContain(copy.plyLabel(0))
      expect(html).toContain(copy.stakeLabel(CHESS_STAKE))
      expect(html).toContain(copy.chips(CHESS_START_CHIPS))
      expect(html).toContain(copy.yourTurn)
      // Hint and Deselect (disabled with nothing selected); no next-game button.
      const actions = actionsHtml(html)
      expect(actions).toContain('class="xd-primary ch-hint"')
      expect(actions).toContain(copy.hintLabel)
      expect(actions).toContain('class="xd-secondary ch-clear" disabled=""')
      expect(actions).toContain(copy.clearLabel)
      expect(actions).not.toContain(copy.nextGame)
      // Rules read the live constants.
      expect(html).toContain(copy.rules)
      expect(html).toContain(copy.ruleSpecial)
      expect(html).toContain(copy.ruleDraws(CHESS_FIFTY_MOVE_PLIES, CHESS_DRAW_CAP))
      expect(html).toContain(copy.ruleChips(CHESS_STAKE, CHESS_START_CHIPS))
      // No check banner or result box at the start; no promotion picker.
      expect(html).not.toContain(copy.checkBanner)
      expect(html).not.toContain('class="ch-result"')
      expect(html).not.toContain('class="ch-promotion"')
    })
  }

  it('labels pieces and squares in each locale', () => {
    const en = copyFor.en.casilo.chess
    const vi = viCopy.casilo.chess
    const start = newChessMatch()
    const enHtml = renderBoard(copyFor.en, start)
    expect(enHtml).toContain(en.pieceAria(en.white, en.pieceNames.white.K, 'e1'))
    expect(enHtml).toContain(en.pieceAria(en.black, en.pieceNames.black.Q, 'd8'))
    expect(enHtml).toContain(en.emptyAria('e4'))
    const viHtml = renderBoard(viCopy, start)
    expect(viHtml).toContain(vi.pieceAria(vi.white, vi.pieceNames.white.N, 'g1'))
    expect(viHtml).toContain(vi.pieceAria(vi.black, vi.pieceNames.black.P, 'd7'))
    expect(viHtml).toContain('Hậu')
    expect(viHtml).toContain('Tốt')
  })

  it('shows the last move, the check banner, and waits on the other seat without controls', () => {
    const text = copyFor.en
    const copy = text.casilo.chess
    const moved = play(newChessMatch(), 'player', mv('e2', 'e4'))
    // From the guest's seat it is black's turn and black may move.
    const guestHtml = renderBoard(text, moved, 'dealer')
    expect(guestHtml).toContain(copy.yourTurn)
    expect(guestHtml).toContain(copy.moveLine(copy.white, copy.pieceNames.white.P, 'e2', 'e4', '', ''))
    expect(actionsHtml(guestHtml)).toContain(copy.hintLabel)
    expect(guestHtml).toContain('data-last="true"')
    // From the host's seat it is the opponent's turn: no controls.
    const hostHtml = renderBoard(text, moved, 'player')
    expect(hostHtml).toContain(copy.waitingFor(copy.black))
    expect(actionsHtml(hostHtml)).not.toContain(copy.hintLabel)
    expect(actionsHtml(hostHtml)).not.toContain(copy.nextGame)
    expect(actionsHtml(hostHtml)).not.toContain(copy.clearLabel)
    // A check position shows the check banner and marks the checked king's square.
    const checked = stateOn(boardWith([['K', 'white', 'e1'], ['K', 'black', 'e8'], ['R', 'black', 'e5']]), 'white')
    const checkedHtml = renderBoard(text, checked, 'player')
    expect(checkedHtml).toContain(copy.checkBanner)
    expect(checkedHtml).toContain('data-square="4,0" data-square-name="e1"')
    expect(checkedHtml).toContain('data-check="true"')
    // A capture reads "takes <piece>" in the last-move line; a promotion names the new piece.
    const captureBoard = boardWith([['K', 'white', 'e1'], ['K', 'black', 'a8'], ['R', 'white', 'a1'], ['P', 'black', 'a7']])
    const captured = play(stateOn(captureBoard, 'white'), 'player', mv('a1', 'a7'))
    expect(renderBoard(text, captured, 'dealer')).toContain(copy.moveLine(copy.white, copy.pieceNames.white.R, 'a1', 'a7', copy.pieceNames.black.P, ''))
    const promoBoard = boardWith([['K', 'white', 'e1'], ['K', 'black', 'h8'], ['P', 'white', 'a7']])
    const promoted = play(stateOn(promoBoard, 'white'), 'player', mv('a7', 'a8', 'Q'))
    expect(renderBoard(text, promoted, 'dealer')).toContain(copy.moveLine(copy.white, copy.pieceNames.white.P, 'a7', 'a8', '', copy.pieceNames.white.Q))
  })

  it('settles a game: shows checkmate, the stake note and the next-game button; draws name their reason', () => {
    const text = copyFor.en
    const copy = text.casilo.chess
    let state = newChessMatch()
    state = play(state, 'player', mv('f2', 'f3'))
    state = play(state, 'dealer', mv('e7', 'e5'))
    state = play(state, 'player', mv('g2', 'g4'))
    state = play(state, 'dealer', mv('d8', 'h4'))
    expect(state.phase).toBe('gameOver')
    const winnerHtml = renderBoard(text, state, 'dealer')
    expect(winnerHtml).toContain(copy.gameWon)
    expect(winnerHtml).toContain(copy.reasons.checkmate)
    expect(winnerHtml).toContain(copy.gameWonNote(CHESS_STAKE))
    expect(winnerHtml).toContain(copy.chips(125))
    expect(winnerHtml).toContain(copy.chips(75))
    expect(winnerHtml).not.toContain(copy.checkBanner) // the banner is only for live play; the result box takes over
    const actions = actionsHtml(winnerHtml)
    expect(actions).toContain(copy.nextGame)
    expect(actions).not.toContain(copy.hintLabel)
    // The losing seat sees the opposite outcome and note.
    const loserHtml = renderBoard(text, state, 'player')
    expect(loserHtml).toContain(copy.gameLost)
    expect(loserHtml).toContain(copy.gameLostNote(CHESS_STAKE))
    expect(actionsHtml(loserHtml)).toContain(copy.nextGame)

    // Stalemate and the three other draws each name their reason.
    const staleBoard = boardWith([['K', 'white', 'f7'], ['Q', 'white', 'f6'], ['K', 'black', 'h8']])
    const stale = play(stateOn(staleBoard, 'white'), 'player', mv('f6', 'g6'))
    const staleHtml = renderBoard(text, stale)
    expect(staleHtml).toContain(copy.gamePush)
    expect(staleHtml).toContain(copy.reasons.stalemate)
    expect(staleHtml).toContain(copy.gameDrawNote)
    expect(staleHtml).toContain(copy.drawsInRow(1, CHESS_DRAW_CAP))

    const fiftyBoard = boardWith([['K', 'white', 'e1'], ['R', 'white', 'a1'], ['K', 'black', 'e8'], ['R', 'black', 'h8']])
    const fifty = play(play(stateOn(fiftyBoard, 'white', { halfmoveClock: 98 }), 'player', mv('a1', 'a2')), 'dealer', mv('h8', 'h7'))
    expect(renderBoard(text, fifty)).toContain(copy.reasons.fiftyMove)

    const repState = { ...newChessMatch(), phase: 'gameOver' as const, result: { gameNumber: 1, winner: null, reason: 'repetition' as const, stake: 0 }, drawsInRow: 1 }
    expect(renderBoard(text, repState)).toContain(copy.reasons.repetition)

    const kBoard = boardWith([['K', 'white', 'e1'], ['B', 'white', 'c1'], ['K', 'black', 'e8'], ['R', 'black', 'b2']])
    const insufficient = play(stateOn(kBoard, 'white'), 'player', mv('c1', 'b2'))
    expect(renderBoard(text, insufficient)).toContain(copy.reasons.insufficientMaterial)
  })

  it('shows the match verdict — a chips win, a draw by three drawn games — and keeps the next-game button off', () => {
    const text = copyFor.en
    const copy = text.casilo.chess
    let state = newChessMatch()
    state = { ...state, chips: { player: 20, dealer: 180 } }
    state = play(state, 'player', mv('f2', 'f3'))
    state = play(state, 'dealer', mv('e7', 'e5'))
    state = play(state, 'player', mv('g2', 'g4'))
    state = play(state, 'dealer', mv('d8', 'h4'))
    expect(state.phase).toBe('matchOver')
    const won = renderBoard(text, state, 'dealer')
    expect(won).toContain(copy.matchOver)
    expect(won).toContain(copy.youWinMatch)
    expect(won).toContain(copy.matchReasons.chips)
    expect(actionsHtml(won)).not.toContain(copy.nextGame)
    expect(actionsHtml(won)).not.toContain(copy.hintLabel)
    const lost = renderBoard(text, state, 'player')
    expect(lost).toContain(copy.youLoseMatch)

    const drawnOver: ChessState = { ...newChessMatch(), phase: 'matchOver', drawsInRow: CHESS_DRAW_CAP, winner: null, matchEndReason: 'draws' }
    const drawn = renderBoard(text, drawnOver)
    expect(drawn).toContain(copy.matchOver)
    expect(drawn).toContain(copy.matchDraw)
    expect(drawn).toContain(copy.matchReasons.draws)
    expect(actionsHtml(drawn)).not.toContain(copy.nextGame)
  })

  it('shows the busy status while the opponent or the network is thinking, and no controls for the waiting seat', () => {
    const text = copyFor.vi
    const copy = text.casilo.chess
    const html = renderBoard(text, newChessMatch(), 'dealer', { busyText: copy.waitingFor(copy.opponent) })
    expect(html).toContain(copy.waitingFor(copy.opponent))
    expect(boardHtml(html).match(/class="ch-cell"/g)).toHaveLength(64)
    expect(actionsHtml(html)).not.toContain(copy.hintLabel)
  })
})

// Keep the helpers referenced for readers of this test file.
export const chessTestHelpers = { chessIndex }
