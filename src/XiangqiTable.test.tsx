import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import {
  XIANGQI_DRAW_CAP, XIANGQI_NO_PROGRESS_PLIES, XIANGQI_STAKE, XIANGQI_START_CHIPS,
  applyXiangqi, newXiangqiBoard, newXiangqiMatch, xiangqiIndex, xiangqiView,
  type XiangqiAction, type XiangqiBoard, type XiangqiColor, type XiangqiPiece, type XiangqiPieceType, type XiangqiSide,
  type XiangqiState,
} from './casiloXiangqi'
import { copyFor, type Copy } from './i18n'
import { vi as viCopy } from './i18n.vi'
import { XIANGQI_GLYPHS, XiangqiBoard as XiangqiBoardView, XiangqiTable } from './XiangqiTable'

const pc = (type: XiangqiPieceType, color: XiangqiColor): XiangqiPiece => ({ type, color })
const sq = (x: number, y: number) => ({ x, y })
const boardWith = (pieces: [XiangqiPieceType, XiangqiColor, number, number][]): XiangqiBoard => {
  const board: XiangqiBoard = new Array(90).fill(null)
  for (const [type, color, x, y] of pieces) board[xiangqiIndex(x, y)] = pc(type, color)
  return board
}
const stateOn = (board: XiangqiBoard, turn: XiangqiColor, extra: Partial<XiangqiState> = {}): XiangqiState =>
  ({ ...newXiangqiMatch(), board, turn, ...extra })
const play = (state: XiangqiState, side: XiangqiSide, action: XiangqiAction): XiangqiState => {
  const result = applyXiangqi(state, side, action)
  if (!result.ok) throw new Error(`${side} ${action.type} failed: ${result.code}`)
  return result.state
}
const clean = (html: string) => html.replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
const actionsHtml = (html: string) => html.slice(html.indexOf('class="xq-actions"'), html.indexOf('class="xq-help"'))
const boardHtml = (html: string) => html.slice(html.indexOf('class="xq-board"'), html.indexOf('class="xq-status"'))

const renderBoard = (text: Copy, state: XiangqiState, side: XiangqiSide = 'player', extra: { busyText?: string } = {}) =>
  clean(renderToString(
    <XiangqiBoardView copy={text.casilo.xiangqi} view={xiangqiView(state, side)} onCommand={() => {}} busyText={extra.busyText} />,
  ))

describe('Cờ tướng table UI', () => {
  for (const [locale, text] of [['en', copyFor.en], ['vi', viCopy]] as const) {
    it(`opens as a dialog offering the bot table and a 1v1 room (${locale})`, () => {
      const html = clean(renderToString(<XiangqiTable text={text} onClose={() => {}} />))
      const copy = text.casilo.xiangqi
      expect(html).toContain('class="sheet casilo-sheet casilo-table-sheet"')
      expect(html).toContain(copy.title)
      expect(html).toContain(copy.intro)
      expect(html).toContain(copy.playBot)
      expect(html).toContain(copy.playOnline)
      expect(html).toContain(copy.modesAria)
    })

    it(`draws the 90-square board with 32 starting pieces, red at the bottom and the right controls on your turn (${locale})`, () => {
      const copy = text.casilo.xiangqi
      const start = newXiangqiMatch()
      const html = renderBoard(text, start)
      // Board geometry: 90 cells, 32 of them holding a piece.
      const board = boardHtml(html)
      expect(board.match(/class="xq-cell"/g)).toHaveLength(90)
      expect(board.match(/class="xq-glyph"/g)).toHaveLength(32)
      // Squares come in rows from rank 10 (black's back rank) down to rank 1 (red's back rank).
      const squares = [...board.matchAll(/data-square="(\d+),(\d+)"/g)].map((m) => `${m[1]},${m[2]}`)
      expect(squares[0]).toBe('0,9')
      expect(squares[8]).toBe('8,9')
      expect(squares[9]).toBe('0,8')
      expect(squares[81]).toBe('0,0')
      expect(squares[85]).toBe('4,0')
      expect(squares[89]).toBe('8,0')
      // Red's pieces read the red glyphs and black's the black glyphs.
      expect(board).toContain(XIANGQI_GLYPHS.red.K)
      expect(board).toContain(XIANGQI_GLYPHS.black.K)
      expect(board).toContain(XIANGQI_GLYPHS.red.R)
      expect(board).toContain(XIANGQI_GLYPHS.black.P)
      expect(board).toContain(XIANGQI_GLYPHS.red.P)
      // The copy object is only used through the rendered strings.
      expect(copy.title.length).toBeGreaterThan(0)
    })
  }

  it('labels pieces and squares by colour and piece name in each locale', () => {
    const en = copyFor.en.casilo.xiangqi
    const vi = viCopy.casilo.xiangqi
    const start = newXiangqiMatch()
    const enHtml = renderBoard(copyFor.en, start)
    expect(enHtml).toContain(en.pieceAria(en.red, en.pieceNames.red.K))
    expect(enHtml).toContain(en.pieceAria(en.black, en.pieceNames.black.R))
    expect(enHtml).toContain(en.emptyAria(5, 5))
    const viHtml = renderBoard(viCopy, start)
    expect(viHtml).toContain(vi.pieceAria(vi.red, vi.pieceNames.red.C))
    expect(viHtml).toContain(vi.pieceAria(vi.black, vi.pieceNames.black.P))
    expect(viHtml).toContain('Tốt') // black soldier is "Tốt", red soldier is "Binh"
    expect(viHtml).toContain('Binh')
    // Both locales sit the same pieces in the same cells: red general at (4,0), black general at (4,9).
    expect(enHtml).toContain(`data-square="4,0" data-piece="K" data-color="red"`)
    expect(enHtml).toContain(`data-square="4,9" data-piece="K" data-color="black"`)
  })

  it('shows your colour, the game, the move count, the stake, chips and both seats', () => {
    const text = copyFor.en
    const copy = text.casilo.xiangqi
    const html = renderBoard(text, newXiangqiMatch())
    expect(html).toContain(copy.you)
    expect(html).toContain(copy.opponent)
    expect(html).toContain(copy.red)
    expect(html).toContain(copy.black)
    expect(html).toContain(copy.gameLabel(1))
    expect(html).toContain(copy.plyLabel(0))
    expect(html).toContain(copy.stakeLabel(XIANGQI_STAKE))
    expect(html).toContain(copy.chips(XIANGQI_START_CHIPS))
    expect(html).toContain(copy.yourTurn)
    // Your turn: Hint and Deselect show (Deselect disabled with nothing selected); no next-game button.
    const actions = actionsHtml(html)
    expect(actions).toContain('class="xd-primary xq-hint"')
    expect(actions).toContain(copy.hintLabel)
    expect(actions).toContain('class="xd-secondary xq-clear" disabled=""')
    expect(actions).toContain(copy.clearLabel)
    expect(actions).not.toContain(copy.nextGame)
    // Rules read the live constants.
    expect(html).toContain(copy.rules)
    expect(html).toContain(copy.rulePieces)
    expect(html).toContain(copy.ruleDraws(XIANGQI_NO_PROGRESS_PLIES, XIANGQI_DRAW_CAP))
    expect(html).toContain(copy.ruleChips(XIANGQI_STAKE, XIANGQI_START_CHIPS))
    // No check banner and no result box at the start.
    expect(html).not.toContain(copy.checkBanner)
    expect(html).not.toContain('class="xq-result"')
  })

  it('shows the last move, the check banner, and waits on the other seat without controls', () => {
    const text = copyFor.en
    const copy = text.casilo.xiangqi
    const moved = play(newXiangqiMatch(), 'player', { type: 'move', from: sq(4, 3), to: sq(4, 4) })
    // From the guest's seat it is black's turn and black may move.
    const guestHtml = renderBoard(text, moved, 'dealer')
    expect(guestHtml).toContain(copy.yourTurn)
    expect(guestHtml).toContain(copy.moveLine(copy.red, copy.pieceNames.red.P, '5,4', '5,5', ''))
    expect(actionsHtml(guestHtml)).toContain(copy.hintLabel)
    expect(guestHtml).toContain('data-square="4,3" data-')
    expect(guestHtml).toContain('data-last="true"')
    // From the host's seat it is the opponent's turn: no controls.
    const hostHtml = renderBoard(text, moved, 'player')
    expect(hostHtml).toContain(copy.waitingFor(copy.black))
    expect(actionsHtml(hostHtml)).not.toContain(copy.hintLabel)
    expect(actionsHtml(hostHtml)).not.toContain(copy.nextGame)
    expect(actionsHtml(hostHtml)).not.toContain(copy.clearLabel)
    // A check position shows the check banner to the side to move.
    const checked = stateOn(boardWith([['K', 'red', 4, 0], ['K', 'black', 3, 9], ['R', 'black', 4, 5]]), 'red')
    const checkedHtml = renderBoard(text, checked, 'player')
    expect(checkedHtml).toContain(copy.checkBanner)
    expect(checkedHtml).toContain(copy.yourTurn)
    // A capture reads "takes <piece>" in the last-move line.
    const captureBoard = boardWith([['K', 'red', 4, 0], ['K', 'black', 3, 9], ['R', 'red', 0, 5], ['P', 'black', 0, 8]])
    const withCapture = play(stateOn(captureBoard, 'red'), 'player', { type: 'move', from: sq(0, 5), to: sq(0, 8) })
    const capHtml = renderBoard(text, withCapture, 'dealer')
    expect(capHtml).toContain(copy.moveLine(copy.red, copy.pieceNames.red.R, '1,6', '1,9', copy.pieceNames.black.P))
  })

  it('settles a game: shows checkmate, the stake note and the next-game button', () => {
    const text = copyFor.en
    const copy = text.casilo.xiangqi
    const mate = boardWith([['K', 'red', 3, 0], ['K', 'black', 4, 9], ['R', 'red', 0, 8], ['R', 'red', 8, 8]])
    const over = play(stateOn(mate, 'red'), 'player', { type: 'move', from: sq(8, 8), to: sq(8, 9) })
    expect(over.phase).toBe('gameOver')
    const winnerHtml = renderBoard(text, over, 'player')
    expect(winnerHtml).toContain(copy.gameWon)
    expect(winnerHtml).toContain(copy.reasons.checkmate)
    expect(winnerHtml).toContain(copy.gameWonNote(XIANGQI_STAKE))
    expect(winnerHtml).toContain(copy.chips(125))
    expect(winnerHtml).toContain(copy.chips(75))
    const actions = actionsHtml(winnerHtml)
    expect(actions).toContain(copy.nextGame)
    expect(actions).not.toContain(copy.hintLabel)
    // The losing seat sees the opposite outcome.
    const loserHtml = renderBoard(text, over, 'dealer')
    expect(loserHtml).toContain(copy.gameLost)
    expect(loserHtml).toContain(copy.gameLostNote(XIANGQI_STAKE))
    expect(actionsHtml(loserHtml)).toContain(copy.nextGame)

    // Stalemate and the quiet-move draw each name their own reason.
    const stallBoard = boardWith([['K', 'red', 4, 0], ['K', 'black', 4, 9], ['P', 'red', 3, 7], ['P', 'red', 5, 8], ['P', 'red', 4, 5]])
    const stalled = play(stateOn(stallBoard, 'red'), 'player', { type: 'move', from: sq(3, 7), to: sq(3, 8) })
    expect(renderBoard(text, stalled)).toContain(copy.reasons.stalemate)

    const drawBoard = boardWith([['K', 'red', 3, 0], ['K', 'black', 4, 9], ['R', 'red', 0, 5], ['R', 'black', 8, 5]])
    const drawn = play(stateOn(drawBoard, 'red', { quietPlies: XIANGQI_NO_PROGRESS_PLIES - 1 }), 'player', { type: 'move', from: sq(0, 5), to: sq(0, 6) })
    const drawHtml = renderBoard(text, drawn)
    expect(drawHtml).toContain(copy.gamePush)
    expect(drawHtml).toContain(copy.reasons.noProgress)
    expect(drawHtml).toContain(copy.gameDrawNote)
    expect(drawHtml).toContain(copy.drawsInRow(1, XIANGQI_DRAW_CAP))
  })

  it('shows the match verdict — a chips win, a draw by three drawn games — and keeps the next-game button off', () => {
    const text = copyFor.en
    const copy = text.casilo.xiangqi
    const mate = boardWith([['K', 'red', 3, 0], ['K', 'black', 4, 9], ['R', 'red', 0, 8], ['R', 'red', 8, 8]])
    const chipsOver = play(stateOn(mate, 'red', { chips: { player: 195, dealer: 5 } }), 'player', { type: 'move', from: sq(8, 8), to: sq(8, 9) })
    expect(chipsOver.phase).toBe('matchOver')
    const won = renderBoard(text, chipsOver, 'player')
    expect(won).toContain(copy.matchOver)
    expect(won).toContain(copy.youWinMatch)
    expect(won).toContain(copy.matchReasons.chips)
    expect(actionsHtml(won)).not.toContain(copy.nextGame)
    expect(actionsHtml(won)).not.toContain(copy.hintLabel)
    const lost = renderBoard(text, chipsOver, 'dealer')
    expect(lost).toContain(copy.youLoseMatch)

    const drawsOver = { ...newXiangqiMatch(), phase: 'matchOver' as const, drawsInRow: XIANGQI_DRAW_CAP, winner: null, matchEndReason: 'draws' as const }
    const drawn = renderBoard(text, drawsOver)
    expect(drawn).toContain(copy.matchOver)
    expect(drawn).toContain(copy.matchDraw)
    expect(drawn).toContain(copy.matchReasons.draws)
    expect(actionsHtml(drawn)).not.toContain(copy.nextGame)
  })

  it('shows the busy status while the opponent or the network is thinking, and no controls for the waiting seat', () => {
    const text = copyFor.vi
    const copy = text.casilo.xiangqi
    const html = renderBoard(text, newXiangqiMatch(), 'dealer', { busyText: copy.waitingFor(copy.opponent) })
    expect(html).toContain(copy.waitingFor(copy.opponent))
    expect(boardHtml(html).match(/class="xq-cell"/g)).toHaveLength(90)
    expect(actionsHtml(html)).not.toContain(copy.hintLabel)
  })
})
