// Casilô's cờ vua (chess) table. Offline it runs the shared chess reducer
// with the bot reading only the public board in its view; online it renders
// the server's per-seat views from the versioned Casilô session protocol.
// No separate currency: every table stakes the app's Xu through CasiloEscrow.
// Every visible string comes from the locale dictionary.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  CHESS_DRAW_CAP, CHESS_FIFTY_MOVE_PLIES, CHESS_FILES, CHESS_PROMOTIONS, CHESS_RANKS, CHESS_STAKE, CHESS_START_CHIPS,
  applyChess, chessBestMove, chessBotChoice, chessColorOf, chessIndex, chessLegal, chessLegalMoves, chessPieceAt,
  chessPositionOf, chessSquareName, chessView, newChessMatch,
  type ChessAction, type ChessCommand, type ChessPiece, type ChessPieceType, type ChessPosition, type ChessState,
  type ChessView,
} from './casiloChess'
import { connectCasilo, type CasiloConnection, type CasiloFailure, type CasiloSeatView, type CasiloStatus, type CasiloRequest } from './multiplayer/casiloClient'
import { isValidCasiloCode, normalizeCasiloCode } from './multiplayer/casiloProtocol'
import { RoomCodeBox, RoomCodeField } from './RoomSheet'
import { Sheet } from './Sheet'
import type { Copy } from './i18n'
import { useCasiloEscrow, useCasiloStakeEscrow, type CasiloMoney } from './casiloWallet'
import { isolatedCasiloWallet } from './casiloTestWallet'
import './casiloTable.css'

type ChessCopy = Copy['casilo']['chess']

const BOT_PAUSE_MS = 650

/** Solid Unicode chess glyphs shared by both colours; CSS colours them. */
export const CHESS_GLYPHS: Record<ChessPieceType, string> = {
  K: '\u265A', Q: '\u265B', R: '\u265C', B: '\u265D', N: '\u265E', P: '\u265F',
}
const FILES = 'abcdefgh'

export type ChessBoardProps = {
  copy: ChessCopy
  view: ChessView
  onCommand: (command: ChessCommand) => void
  /** Loop text while the bot or the network is thinking. */
  busyText?: string
  commandsDisabled?: boolean
  footer?: ReactNode
}

export function ChessBoard({ copy, view, onCommand, busyText, commandsDisabled, footer }: ChessBoardProps) {
  const [selected, setSelected] = useState<{ x: number; y: number } | null>(null)
  const [promotion, setPromotion] = useState<{ from: { x: number; y: number }; to: { x: number; y: number } } | null>(null)
  const side = view.side
  const colorName = (color: 'white' | 'black'): string => (color === 'white' ? copy.white : copy.black)
  const isPlaying = view.phase === 'playing'
  const myTurn = isPlaying && view.turn === side && view.legal.includes('move') && !commandsDisabled
  const pieceName = (piece: ChessPiece): string => copy.pieceNames[piece.color]?.[piece.type] ?? ''

  const position = useMemo<ChessPosition>(() => ({
    board: view.board, turn: side, castling: view.castling, ep: view.ep,
  }), [view.board, view.castling, view.ep, side])
  const myMoves = useMemo(() => (isPlaying && view.turn === side ? chessLegalMoves(position) : []), [position, isPlaying, view.turn, side])

  // Any change in the public position or turn clears the selection and promotion picker.
  useEffect(() => { setSelected(null); setPromotion(null) }, [`${view.handNumber}:${view.ply}:${view.phase}:${view.turn}`])

  const targetsForSelected = useMemo(() => {
    if (!selected || !myTurn) return new Map<string, { promotion: boolean }>()
    const targets = new Map<string, { promotion: boolean }>()
    for (const move of myMoves) {
      if (move.from.x !== selected.x || move.from.y !== selected.y) continue
      const key = `${move.to.x},${move.to.y}`
      const existing = targets.get(key)
      targets.set(key, { promotion: (existing?.promotion ?? false) || move.promotion !== null })
    }
    return targets
  }, [selected, myTurn, myMoves])

  const inCheckSquare = view.inCheck && isPlaying ? (() => {
    for (let y = 0; y < CHESS_RANKS; y += 1) {
      for (let x = 0; x < CHESS_FILES; x += 1) {
        const entry = view.board[chessIndex(x, y)]
        if (entry && entry.type === 'K' && entry.color === view.turn) return `${x},${y}`
      }
    }
    return ''
  })() : ''
  const lastFrom = view.lastMove ? `${view.lastMove.from.x},${view.lastMove.from.y}` : ''
  const lastTo = view.lastMove ? `${view.lastMove.to.x},${view.lastMove.to.y}` : ''

  const clickSquare = (x: number, y: number) => {
    if (!myTurn) return
    const key = `${x},${y}`
    if (selected) {
      const target = targetsForSelected.get(key)
      if (target) {
        const from = selected
        setSelected(null)
        if (target.promotion) setPromotion({ from, to: { x, y } })
        else onCommand({ type: 'move', from, to: { x, y } })
        return
      }
      if (x === selected.x && y === selected.y) { setSelected(null); return }
    }
    const piece = chessPieceAt(view.board, x, y)
    if (piece && piece.color === side) setSelected({ x, y })
    else setSelected(null)
  }

  const hint = () => {
    if (!myTurn) return
    // Hint selects the bot's suggested piece so its legal destinations light up.
    const move = chessBestMove(position)
    if (move) setSelected(move.from)
  }

  const statusText = (): string => {
    if (busyText) return busyText
    if (view.phase === 'matchOver') {
      if (view.winner === null) return `${copy.matchOver} — ${copy.matchDraw}`
      return `${copy.matchOver} — ${view.winner === view.you ? copy.youWinMatch : copy.youLoseMatch}`
    }
    if (view.phase === 'gameOver') {
      if (!view.result) return ''
      if (view.result.winner === null) return copy.gamePush
      return view.result.winner === side ? copy.gameWon : copy.gameLost
    }
    if (view.turn === side) return view.inCheck ? `${copy.yourTurn} — ${copy.checkBanner}` : copy.yourTurn
    return copy.waitingFor(colorName(view.turn))
  }

  const myChips = view.chips[view.you]
  const otherChips = view.chips[view.you === 'player' ? 'dealer' : 'player']
  const mySeatName = view.you === 'player' ? copy.you : copy.opponent
  const otherSeatName = view.you === 'player' ? copy.opponent : copy.you
  const canNext = view.legal.includes('nextHand') && !commandsDisabled
  const lastLine = view.lastMove
    ? copy.moveLine(
      colorName(view.lastMove.color),
      copy.pieceNames[view.lastMove.color]?.[view.lastMove.piece] ?? '',
      chessSquareName(view.lastMove.from),
      chessSquareName(view.lastMove.to),
      view.lastMove.captured ? copy.pieceNames[view.lastMove.color === 'white' ? 'black' : 'white']?.[view.lastMove.captured] ?? '' : '',
      view.lastMove.promotion ? copy.pieceNames[view.lastMove.color]?.[view.lastMove.promotion] ?? '' : '',
    )
    : ''
  const ranks = Array.from({ length: CHESS_RANKS }, (_, index) => CHESS_RANKS - 1 - index)

  return (
    <section className="ch-board-wrap" aria-label={copy.tableAria}>
      <header className="ch-seats">
        <div className="ch-seat ch-opponent" aria-label={copy.seatAria(otherSeatName)}>
          <strong>{otherSeatName}</strong>
          <span className="ch-color">{colorName(side === 'white' ? 'black' : 'white')}</span>
          <span className="ch-chips">{copy.table(otherChips)}</span>
        </div>
        <div className="ch-seat ch-own" aria-label={copy.seatAria(mySeatName)}>
          <strong>{mySeatName}</strong>
          <span className="ch-color">{colorName(side)}</span>
          <span className="ch-chips">{copy.table(myChips)}</span>
        </div>
      </header>

      <p className="ch-info">
        <span>{copy.gameLabel(view.handNumber)}</span>
        <span>{copy.plyLabel(view.ply)}</span>
        <span className="ch-stake">{copy.stakeLabel(view.stake)}</span>
      </p>

      <div className="ch-board" role="grid" aria-label={copy.boardAria}>
        {ranks.map((y) => (
          <div className="ch-row" role="row" key={y}>
            {Array.from({ length: CHESS_FILES }, (_, x) => {
              const piece = chessPieceAt(view.board, x, y)
              const key = `${x},${y}`
              const isSelected = selected?.x === x && selected?.y === y
              const isTarget = targetsForSelected.has(key)
              const isDark = (x + y) % 2 === 1
              const label = piece ? copy.pieceAria(colorName(piece.color), pieceName(piece), chessSquareName({ x, y })) : copy.emptyAria(chessSquareName({ x, y }))
              return (
                <button
                  key={x}
                  type="button"
                  role="gridcell"
                  className="ch-cell"
                  data-square={key}
                  data-square-name={`${FILES[x]}${y + 1}`}
                  data-dark={isDark ? 'true' : undefined}
                  data-piece={piece?.type}
                  data-color={piece?.color}
                  data-target={isTarget ? 'true' : undefined}
                  data-selected={isSelected ? 'true' : undefined}
                  data-last={key === lastFrom || key === lastTo ? 'true' : undefined}
                  data-check={key === inCheckSquare ? 'true' : undefined}
                  aria-label={label}
                  aria-pressed={piece && piece.color === side ? isSelected : undefined}
                  aria-disabled={!myTurn || undefined}
                  onClick={() => clickSquare(x, y)}
                >
                  {piece && (
                    <span className="ch-glyph" data-color={piece.color} aria-hidden="true">
                      {CHESS_GLYPHS[piece.type]}
                    </span>
                  )}
                  {isTarget && <span className="ch-dot" data-capture={piece ? 'true' : undefined} aria-hidden="true" />}
                  {x === 0 && <span className="ch-rank-label" aria-hidden="true">{y + 1}</span>}
                  {y === 0 && <span className="ch-file-label" aria-hidden="true">{FILES[x]}</span>}
                </button>
              )
            })}
          </div>
        ))}
      </div>

      {promotion && (
        <div className="ch-promotion" role="group" aria-label={copy.promotionTitle}>
          <p className="ch-promotion-title">{copy.promotionTitle}</p>
          {CHESS_PROMOTIONS.map((piece: ChessPieceType) => (
            <button key={piece} type="button" className="ch-promo-choice"
              aria-label={copy.pieceNames[side]?.[piece] ?? ''}
              onClick={() => {
                const choice = promotion
                setPromotion(null)
                onCommand({ type: 'move', from: choice.from, to: choice.to, promotion: piece })
              }}>
              <span className="ch-glyph" data-color={side} aria-hidden="true">{CHESS_GLYPHS[piece]}</span>
            </button>
          ))}
        </div>
      )}

      <p className="ch-status" role="status" aria-live="polite">{statusText()}</p>
      {lastLine && <p className="ch-last">{lastLine}</p>}
      {isPlaying && view.inCheck && <p className="ch-check" role="alert">{copy.checkBanner}</p>}
      {view.drawsInRow > 0 && view.phase !== 'matchOver' && (
        <p className="ch-draws">{copy.drawsInRow(view.drawsInRow, CHESS_DRAW_CAP)}</p>
      )}

      {(view.phase === 'gameOver' || view.phase === 'matchOver') && (
        <div className="ch-result">
          {view.phase === 'gameOver' && view.result && (
            <>
              <strong>{view.result.winner === null ? copy.gamePush : view.result.winner === side ? copy.gameWon : copy.gameLost}</strong>
              <span>{copy.reasons[view.result.reason]}</span>
              <span>
                {view.result.winner === null
                  ? copy.gameDrawNote
                  : view.result.winner === side ? copy.gameWonNote(view.result.stake) : copy.gameLostNote(view.result.stake)}
              </span>
            </>
          )}
          {view.phase === 'matchOver' && (
            <>
              <strong>
                {copy.matchOver} — {view.winner === null ? copy.matchDraw : view.winner === view.you ? copy.youWinMatch : copy.youLoseMatch}
              </strong>
              <span>{copy.matchReasons[view.matchEndReason ?? 'chips']}</span>
            </>
          )}
        </div>
      )}

      <div className="ch-actions">
        {myTurn && !promotion && (
          <>
            <button type="button" className="xd-primary ch-hint" onClick={hint}>{copy.hintLabel}</button>
            <button type="button" className="xd-secondary ch-clear" disabled={selected === null} onClick={() => setSelected(null)}>
              {copy.clearLabel}
            </button>
          </>
        )}
        {canNext && (
          <button type="button" className="xd-primary ch-next" onClick={() => onCommand({ type: 'nextHand' })}>
            {copy.nextGame}
          </button>
        )}
      </div>
      {footer && <div className="ch-footer">{footer}</div>}

      <details className="ch-help">
        <summary>{copy.rules}</summary>
        <ul>
          <li>{copy.ruleGoal}</li>
          <li>{copy.ruleMoves}</li>
          <li>{copy.ruleSpecial}</li>
          <li>{copy.ruleCheck}</li>
          <li>{copy.ruleDraws(CHESS_FIFTY_MOVE_PLIES, CHESS_DRAW_CAP)}</li>
          <li>{copy.ruleChips(CHESS_STAKE, CHESS_START_CHIPS)}</li>
        </ul>
      </details>
    </section>
  )
}

function LocalTable({ copy, onBack, wallet }: { copy: ChessCopy; onBack: () => void; wallet: CasiloMoney }) {
  const escrow = useCasiloEscrow(wallet)
  const [state, setState] = useState<ChessState>(() => newChessMatch())
  const view = chessView(state, 'player')
  const funds = useCasiloStakeEscrow(view, escrow, CHESS_STAKE, view.side)
  const canPlay = funds.funded
  const canStartNext = escrow.canDebit(CHESS_STAKE)
  const botTurn = state.phase === 'playing' && state.turn === 'black'

  useEffect(() => {
    if (!botTurn || !canPlay) return
    const timer = setTimeout(() => {
      setState((current) => {
        if (current.phase !== 'playing' || current.turn !== 'black') return current
        // The bot reads only the public board in the black seat's view.
        const view = chessView(current, 'dealer')
        const choice = chessBotChoice(view)
        if (!choice || choice.type !== 'move') return current
        const applied = applyChess(current, 'dealer', choice)
        return applied.ok ? applied.state : current
      })
    }, BOT_PAUSE_MS)
    return () => clearTimeout(timer)
  }, [botTurn, canPlay, escrow, state])

  const play = (command: ChessCommand) => {
    setState((current) => {
      const applied = applyChess(current, 'player', command)
      if (applied.ok) escrow.syncFixed(chessView(applied.state, 'player'), 'white')
      return applied.ok ? applied.state : current
    })
  }
  const restart = () => {
    const settled = chessView(state, 'player')
    escrow.syncFixed(settled, 'white')
    escrow.reset()
    const next = newChessMatch()
    if (!escrow.beginHand(next.handNumber, CHESS_STAKE)) return
    setState(next)
  }

  return (
    <>
      <p className="xd-hint">
        <span>{copy.offlineHint}</span>
        <span>{copy.yourColor(copy.white)}</span>
        <span>{copy.wallet(wallet.xu)}</span>
        {funds.shortOfStake && <span className="xd-problem" role="alert">{copy.walletError(CHESS_STAKE)}</span>}
      </p>
      <ChessBoard
        copy={copy}
        view={view}
        onCommand={play}
        busyText={botTurn ? copy.waitingFor(copy.opponent) : undefined}
        commandsDisabled={view.phase === 'playing' ? !canPlay : !canStartNext}
        footer={view.phase === 'matchOver' ? (
          <button type="button" className="xd-primary" disabled={!canStartNext} onClick={restart}>{copy.playAgain}</button>
        ) : undefined}
      />
      <button type="button" className="xd-secondary xd-back" onClick={onBack}>{copy.back}</button>
    </>
  )
}

function OnlineTable({ copy, onBack, endpoint, wallet }: { copy: ChessCopy; onBack: () => void; endpoint?: string; wallet: CasiloMoney }) {
  const escrow = useCasiloEscrow(wallet)
  const connection = useRef<CasiloConnection | null>(null)
  const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const [status, setStatus] = useState<CasiloStatus | null>(null)
  const [seat, setSeat] = useState<(Omit<CasiloSeatView, 'view'> & { view: ChessView }) | null>(null)
  const [problem, setProblem] = useState('')
  const [notice, setNotice] = useState('')
  const [code, setCode] = useState('')
  const [copied, setCopied] = useState(false)

  const funds = useCasiloStakeEscrow(seat?.view ?? null, escrow, CHESS_STAKE, seat?.view.side, seat?.matchId, seat?.view.you)
  const rematch = () => {
    const view = seat?.view
    if (!view) return
    escrow.syncFixed(view, view.side, view.you)
    if (escrow.canDebit(CHESS_STAKE)) connection.current?.rematch()
  }
  const canStart = funds.funded || escrow.canDebit(CHESS_STAKE)

  useEffect(() => () => {
    clearTimeout(copyTimer.current)
    connection.current?.leave()
    escrow.reset()
    connection.current = null
  }, [escrow])

  const errorText = (failure: CasiloFailure): string => {
    const key = failure.code as keyof typeof copy.errors | undefined
    return (key && copy.errors[key]) || copy.errors.connectionLost
  }

  const start = (request: CasiloRequest) => {
    connection.current?.leave()
    escrow.reset()
    if (!escrow.canDebit(CHESS_STAKE)) {
      setProblem(copy.walletError(CHESS_STAKE))
      return
    }
    setProblem('')
    setNotice('')
    setSeat(null)
    setCopied(false)
    setStatus({ state: 'connecting' })
    connection.current = connectCasilo(request, {
      view: (next) => {
        // This table only ever runs chess rooms; the protocol also carries other games' views.
        if ('board' in next.view && 'castling' in next.view) setSeat({ ...next, view: next.view as ChessView })
        setNotice('')
      },
      status: (next) => { setStatus(next) },
      error: (failure) => { setNotice(errorText(failure)) },
      closed: (failure) => {
        connection.current = null
        setStatus(null)
        setSeat(null)
        setProblem(errorText(failure))
      },
    }, endpoint)
  }

  const resetToForm = () => {
    connection.current?.leave()
    escrow.reset()
    connection.current = null
    setStatus(null)
    setSeat(null)
    setNotice('')
  }
  const leaveAndBack = () => {
    connection.current?.leave()
    escrow.reset()
    connection.current = null
    onBack()
  }
  const copyCode = (value: string) => {
    void navigator.clipboard?.writeText(value).then(() => {
      setCopied(true)
      clearTimeout(copyTimer.current)
      copyTimer.current = setTimeout(() => setCopied(false), 1600)
    }).catch(() => { /* clipboard blocked: the code stays readable on screen */ })
  }

  if (!status) {
    return (
      <div className="xd-online-form">
        <p className="xd-hint">{copy.onlineHint}</p>
        {problem && <p className="xd-problem" role="alert">{problem}</p>}
        <form className="xd-room-form" onSubmit={(event) => {
          event.preventDefault()
          if (isValidCasiloCode(code)) start({ type: 'join', code, game: 'chess' })
        }}>
          <button type="button" className="xd-primary" onClick={() => start({ type: 'create', game: 'chess' })}>{copy.createRoom}</button>
          <RoomCodeField label={copy.joinCode} placeholder={copy.joinPlaceholder}
            value={code} onChange={(value) => setCode(normalizeCasiloCode(value))} />
          <button type="submit" className="xd-secondary" disabled={!isValidCasiloCode(code)}>{copy.joinRoom}</button>
        </form>
        <button type="button" className="xd-secondary xd-back" onClick={onBack}>{copy.back}</button>
      </div>
    )
  }

  if (status.state === 'connecting') {
    return (
      <div className="xd-online-form">
        <p className="xd-hint" role="status">{copy.connecting}</p>
        <button type="button" className="xd-secondary xd-back" onClick={resetToForm}>{copy.back}</button>
      </div>
    )
  }

  if (status.state === 'waiting') {
    return (
      <div className="xd-online-form">
        <RoomCodeBox code={status.code} label={copy.roomCode} copyLabel={copied ? copy.copied : copy.copyCode}
          onCopy={() => copyCode(status.code)} />
        <p className="xd-hint" role="status">{copy.waitingFriend}</p>
        <button type="button" className="xd-secondary xd-back" onClick={resetToForm}>{copy.leave}</button>
      </div>
    )
  }

  if (!seat) {
    return (
      <div className="xd-online-form">
        <p className="xd-hint" role="status">{status.state === 'reconnecting' ? copy.reconnecting : copy.connecting}</p>
        <button type="button" className="xd-secondary xd-back" onClick={leaveAndBack}>{copy.leave}</button>
      </div>
    )
  }

  const mine = seat.players.find((player) => player.seat === status.seat)
  const opponent = seat.players.find((player) => player.seat !== status.seat)
  const reconnecting = status.state === 'reconnecting'
  const busyText = reconnecting ? copy.reconnecting
    : !opponent ? copy.opponentLeft
      : !opponent.connected ? copy.opponentAway
        : undefined
  const view = seat.view
  const rematchAsked = mine?.rematch ?? false
  const over = view.phase === 'matchOver'

  return (
    <>
      <p className="xd-hint">
        <span>{copy.roomCode} <b className="xd-room-code">{seat.code}</b></span>
        <span>{copy.yourColor(view.side === 'white' ? copy.white : copy.black)}</span>
        <span>{copy.wallet(wallet.xu)}</span>
        {notice && <span className="xd-notice" role="alert">{notice}</span>}
      </p>
      {funds.shortOfStake && <p className="xd-problem" role="alert">{copy.walletError(CHESS_STAKE)}</p>}
      <ChessBoard
        copy={copy}
        view={view}
        onCommand={(command) => { connection.current?.act(command) }}
        busyText={busyText}
        commandsDisabled={reconnecting || !canStart}
        footer={over ? (
          <>
            <button type="button" className="xd-primary" disabled={rematchAsked || reconnecting || !opponent?.connected || !canStart}
              onClick={rematch}>
              {rematchAsked ? copy.rematchWaiting : copy.rematch}
            </button>
            <button type="button" className="xd-secondary" onClick={leaveAndBack}>{copy.leave}</button>
          </>
        ) : (
          <button type="button" className="xd-secondary" onClick={leaveAndBack}>{copy.leave}</button>
        )}
      />
    </>
  )
}

function ModeMenu({ copy, onLocal, onOnline }: { copy: ChessCopy; onLocal: () => void; onOnline: () => void }) {
  return (
    <div className="xd-menu">
      <p className="xd-intro">{copy.intro}</p>
      <div className="xd-modes" role="group" aria-label={copy.modesAria}>
        <button type="button" className="xd-primary" autoFocus onClick={onLocal}>{copy.playBot}</button>
        <button type="button" className="xd-secondary" onClick={onOnline}>{copy.playOnline}</button>
      </div>
    </div>
  )
}

export type ChessTableProps = {
  text: Copy
  onClose: () => void
  wallet?: CasiloMoney
  /** WebSocket base override for tests and local rooms. */
  endpoint?: string
}

export function ChessTable({ text, onClose, endpoint, wallet = isolatedCasiloWallet }: ChessTableProps) {
  const copy = text.casilo.chess
  const [screen, setScreen] = useState<'menu' | 'local' | 'online'>('menu')


  return (
    <Sheet title={copy.title} closeLabel={copy.close} onClose={onClose} placement="center"
      className="casilo-sheet casilo-table-sheet">
      <div className="xd-body">
        <p className="casilo-kicker">{copy.kicker}</p>
        {screen === 'menu' && (
          <ModeMenu copy={copy} onLocal={() => setScreen('local')} onOnline={() => setScreen('online')} />
        )}
        {screen === 'local' && <LocalTable copy={copy} wallet={wallet} onBack={() => setScreen('menu')} />}
        {screen === 'online' && <OnlineTable copy={copy} wallet={wallet} onBack={() => setScreen('menu')} endpoint={endpoint} />}
      </div>
    </Sheet>
  )
}

// Re-exported helpers used by the UI tests for readable labels.
export const chessUiHelpers = { CHESS_GLYPHS, chessColorOf, chessIndex, chessLegal, chessPositionOf, chessSquareName }
