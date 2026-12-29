// Casilô's cờ tướng (xiangqi) table. Offline it runs the shared xiangqi
// reducer with the bot reading only the public board in its view; online it
// renders the server's per-seat views from the versioned Casilô session
// No separate currency: every table stakes the app's Xu through CasiloEscrow.
// Every visible string comes from the locale dictionary.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  XIANGQI_DRAW_CAP, XIANGQI_FILES, XIANGQI_NO_PROGRESS_PLIES, XIANGQI_RANKS, XIANGQI_STAKE, XIANGQI_START_CHIPS,
  applyXiangqi, newXiangqiMatch, xiangqiBestMove, xiangqiBotChoice, xiangqiColorOf, xiangqiIndex, xiangqiLegal,
  xiangqiLegalMoves, xiangqiPieceAt, xiangqiView,
  type XiangqiCommand, type XiangqiPiece, type XiangqiPieceType,
  type XiangqiState, type XiangqiView,
} from './casiloXiangqi'
import { connectCasilo, type CasiloConnection, type CasiloFailure, type CasiloSeatView, type CasiloStatus, type CasiloRequest } from './multiplayer/casiloClient'
import { isValidCasiloCode, normalizeCasiloCode } from './multiplayer/casiloProtocol'
import { RoomCodeBox, RoomCodeField } from './RoomSheet'
import { Sheet } from './Sheet'
import type { Copy } from './i18n'
import { useCasiloEscrow, useCasiloStakeEscrow, type CasiloMoney } from './casiloWallet'
import { isolatedCasiloWallet } from './casiloTestWallet'
import './casiloTable.css'

type XiangqiCopy = Copy['casilo']['xiangqi']

const BOT_PAUSE_MS = 650

/** Piece glyphs: red reads 帥仕相傌俥炮乓-style, black reads 將士象馬車砲卒. */
export const XIANGQI_GLYPHS: Record<'red' | 'black', Record<XiangqiPieceType, string>> = {
  red: { K: '帥', A: '仕', E: '相', H: '傌', R: '俥', C: '炮', P: '兵' },
  black: { K: '將', A: '士', E: '象', H: '馬', R: '車', C: '砲', P: '卒' },
}

export type XiangqiBoardProps = {
  copy: XiangqiCopy
  view: XiangqiView
  onCommand: (command: XiangqiCommand) => void
  /** Loop text while the bot or the network is thinking. */
  busyText?: string
  commandsDisabled?: boolean
  footer?: ReactNode
}

const squareLabel = (copy: XiangqiCopy, x: number, y: number): string => `${x + 1},${y + 1}`

export function XiangqiBoard({ copy, view, onCommand, busyText, commandsDisabled, footer }: XiangqiBoardProps) {
  const [selected, setSelected] = useState<{ x: number; y: number } | null>(null)
  const side = view.side
  const sideName = (color: 'red' | 'black'): string => (color === 'red' ? copy.red : copy.black)
  const isPlaying = view.phase === 'playing'
  const myTurn = isPlaying && view.turn === side && view.legal.includes('move') && !commandsDisabled
  const pieceName = (piece: XiangqiPiece): string => copy.pieceNames[piece.color]?.[piece.type] ?? ''

  // Any change in the public position or turn clears the selection.
  useEffect(() => { setSelected(null) }, [`${view.handNumber}:${view.ply}:${view.phase}:${view.turn}`])

  const legalForSelected = useMemo(() => {
    if (!selected || !myTurn) return new Map<string, boolean>()
    const targets = new Map<string, boolean>()
    for (const move of xiangqiLegalMoves(view.board, side)) {
      if (move.from.x === selected.x && move.from.y === selected.y) targets.set(`${move.to.x},${move.to.y}`, true)
    }
    return targets
  }, [selected, myTurn, view.board, side])

  const lastFrom = view.lastMove ? `${view.lastMove.from.x},${view.lastMove.from.y}` : ''
  const lastTo = view.lastMove ? `${view.lastMove.to.x},${view.lastMove.to.y}` : ''

  const clickSquare = (x: number, y: number) => {
    if (!myTurn) return
    const key = `${x},${y}`
    if (selected) {
      if (legalForSelected.has(key)) {
        const from = selected
        setSelected(null)
        onCommand({ type: 'move', from, to: { x, y } })
        return
      }
      if (x === selected.x && y === selected.y) { setSelected(null); return }
    }
    const target = xiangqiPieceAt(view.board, x, y)
    if (target && target.color === side) { setSelected({ x, y }); return }
    setSelected(null)
  }

  const hint = () => {
    if (!myTurn) return
    // Hint selects the bot's suggested piece; its destination lights up as the only target.
    const move = xiangqiBestMove(view.board, side)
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
    return copy.waitingFor(sideName(view.turn))
  }

  const myChips = view.chips[view.you]
  const otherChips = view.chips[view.you === 'player' ? 'dealer' : 'player']
  const mySideName = view.you === 'player' ? copy.you : copy.opponent
  const otherSideName = view.you === 'player' ? copy.opponent : copy.you
  const canNext = view.legal.includes('nextHand') && !commandsDisabled
  const lastLine = view.lastMove
    ? copy.moveLine(
      sideName(view.lastMove.color),
      copy.pieceNames[view.lastMove.color]?.[view.lastMove.piece] ?? '',
      squareLabel(copy, view.lastMove.from.x, view.lastMove.from.y),
      squareLabel(copy, view.lastMove.to.x, view.lastMove.to.y),
      view.lastMove.captured ? copy.pieceNames[view.lastMove.color === 'red' ? 'black' : 'red']?.[view.lastMove.captured] ?? '' : '',
    )
    : ''
  const rows = Array.from({ length: XIANGQI_RANKS }, (_, index) => XIANGQI_RANKS - 1 - index)

  return (
    <section className="xq-board-wrap" aria-label={copy.tableAria}>
      <header className="xq-seats">
        <div className="xq-seat xq-opponent" aria-label={otherSideName}>
          <strong>{otherSideName}</strong>
          <span className="xq-color">{sideName(side === 'red' ? 'black' : 'red')}</span>
          <span className="xq-chips">{copy.table(otherChips)}</span>
        </div>
        <div className="xq-seat xq-own" aria-label={mySideName}>
          <strong>{mySideName}</strong>
          <span className="xq-color">{sideName(side)}</span>
          <span className="xq-chips">{copy.table(myChips)}</span>
        </div>
      </header>

      <p className="xq-info">
        <span>{copy.gameLabel(view.handNumber)}</span>
        <span>{copy.plyLabel(view.ply)}</span>
        <span className="xq-stake">{copy.stakeLabel(view.stake)}</span>
      </p>

      <div className="xq-board" role="grid" aria-label={copy.boardAria}>
        {rows.map((y) => (
          <div className="xq-row" role="row" key={y}>
            {Array.from({ length: XIANGQI_FILES }, (_, x) => {
              const piece = xiangqiPieceAt(view.board, x, y)
              const key = `${x},${y}`
              const isSelected = selected?.x === x && selected?.y === y
              const isTarget = legalForSelected.has(key)
              const label = piece
                ? copy.pieceAria(sideName(piece.color), pieceName(piece))
                : copy.emptyAria(x + 1, y + 1)
              return (
                <button
                  key={x}
                  type="button"
                  role="gridcell"
                  className="xq-cell"
                  data-square={key}
                  data-piece={piece?.type}
                  data-color={piece?.color}
                  data-target={isTarget ? 'true' : undefined}
                  data-last={key === lastFrom || key === lastTo ? 'true' : undefined}
                  aria-label={label}
                  aria-pressed={piece && piece.color === side ? isSelected : undefined}
                  aria-disabled={!myTurn || undefined}
                  onClick={() => clickSquare(x, y)}
                >
                  {piece && (
                    <span className="xq-glyph" data-color={piece.color} aria-hidden="true">
                      {XIANGQI_GLYPHS[piece.color][piece.type]}
                    </span>
                  )}
                  {isTarget && <span className="xq-dot" aria-hidden="true" />}
                </button>
              )
            })}
          </div>
        ))}
      </div>

      <p className="xq-status" role="status" aria-live="polite">{statusText()}</p>
      {lastLine && <p className="xq-last">{lastLine}</p>}
      {view.phase === 'playing' && view.inCheck && <p className="xq-check" role="alert">{copy.checkBanner}</p>}
      {view.drawsInRow > 0 && view.phase !== 'matchOver' && (
        <p className="xq-draws">{copy.drawsInRow(view.drawsInRow, XIANGQI_DRAW_CAP)}</p>
      )}

      {(view.phase === 'gameOver' || view.phase === 'matchOver') && (
        <div className="xq-result">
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

      <div className="xq-actions">
        {myTurn && (
          <>
            <button type="button" className="xd-primary xq-hint" onClick={hint}>{copy.hintLabel}</button>
            <button type="button" className="xd-secondary xq-clear" disabled={selected === null} onClick={() => setSelected(null)}>
              {copy.clearLabel}
            </button>
          </>
        )}
        {canNext && (
          <button type="button" className="xd-primary xq-next" onClick={() => onCommand({ type: 'nextHand' })}>
            {copy.nextGame}
          </button>
        )}
      </div>
      {footer && <div className="xq-footer">{footer}</div>}

      <details className="xq-help">
        <summary>{copy.rules}</summary>
        <ul>
          <li>{copy.ruleGoal}</li>
          <li>{copy.ruleBoard}</li>
          <li>{copy.rulePieces}</li>
          <li>{copy.ruleCheck}</li>
          <li>{copy.ruleDraws(XIANGQI_NO_PROGRESS_PLIES, XIANGQI_DRAW_CAP)}</li>
          <li>{copy.ruleChips(XIANGQI_STAKE, XIANGQI_START_CHIPS)}</li>
        </ul>
      </details>
    </section>
  )
}

function LocalTable({ copy, onBack, wallet }: { copy: XiangqiCopy; onBack: () => void; wallet: CasiloMoney }) {
  const escrow = useCasiloEscrow(wallet)
  const [state, setState] = useState<XiangqiState>(() => newXiangqiMatch())
  const view = xiangqiView(state, 'player')
  const funds = useCasiloStakeEscrow(view, escrow, XIANGQI_STAKE, view.side)
  const canPlay = funds.funded
  const canStartNext = escrow.canDebit(XIANGQI_STAKE)
  const botColor = 'black' as const
  const botTurn = state.phase === 'playing' && state.turn === botColor

  useEffect(() => {
    if (!botTurn || !canPlay) return
    const timer = setTimeout(() => {
      setState((current) => {
        if (current.phase !== 'playing' || current.turn !== botColor) return current
        // The bot reads only the public board in the black seat's view.
        const view = xiangqiView(current, 'dealer')
        const choice = xiangqiBotChoice(view)
        if (!choice || choice.type !== 'move') return current
        const applied = applyXiangqi(current, 'dealer', choice)
        return applied.ok ? applied.state : current
      })
    }, BOT_PAUSE_MS)
    return () => clearTimeout(timer)
  }, [botTurn, canPlay, escrow, state])

  const play = (command: XiangqiCommand) => {
    setState((current) => {
      const applied = applyXiangqi(current, 'player', command)
      if (applied.ok) escrow.syncFixed(xiangqiView(applied.state, 'player'), 'red')
      return applied.ok ? applied.state : current
    })
  }
  const restart = () => {
    escrow.syncFixed(view, 'red')
    escrow.reset()
    const next = newXiangqiMatch()
    if (!escrow.beginHand(next.handNumber, XIANGQI_STAKE)) return
    setState(next)
  }

  return (
    <>
      <p className="xd-hint">
        <span>{copy.offlineHint}</span>
        <span>{copy.yourColor(copy.red)}</span>
        <span>{copy.wallet(wallet.xu)}</span>
        {funds.shortOfStake && <span className="xd-problem" role="alert">{copy.walletError(XIANGQI_STAKE)}</span>}
      </p>
      <XiangqiBoard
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

function OnlineTable({ copy, onBack, endpoint, wallet }: { copy: XiangqiCopy; onBack: () => void; endpoint?: string; wallet: CasiloMoney }) {
  const escrow = useCasiloEscrow(wallet)
  const connection = useRef<CasiloConnection | null>(null)
  const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const [status, setStatus] = useState<CasiloStatus | null>(null)
  const [seat, setSeat] = useState<(Omit<CasiloSeatView, 'view'> & { view: XiangqiView }) | null>(null)
  const [problem, setProblem] = useState('')
  const [notice, setNotice] = useState('')
  const [code, setCode] = useState('')
  const [copied, setCopied] = useState(false)

  const funds = useCasiloStakeEscrow(seat?.view ?? null, escrow, XIANGQI_STAKE, seat?.view.side, seat?.matchId, seat?.view.you)
  const rematch = () => {
    const view = seat?.view
    if (!view) return
    escrow.syncFixed(view, view.side, view.you)
    if (escrow.canDebit(XIANGQI_STAKE)) connection.current?.rematch()
  }
  const canStart = funds.funded || escrow.canDebit(XIANGQI_STAKE)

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
    if (!escrow.canDebit(XIANGQI_STAKE)) {
      setProblem(copy.walletError(XIANGQI_STAKE))
      return
    }
    setProblem('')
    setNotice('')
    setSeat(null)
    setCopied(false)
    setStatus({ state: 'connecting' })
    connection.current = connectCasilo(request, {
      view: (next) => {
        // This table only ever runs cờ tướng rooms; the protocol also carries other games' views.
        if ('board' in next.view && 'side' in next.view) setSeat({ ...next, view: next.view as XiangqiView })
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
          if (isValidCasiloCode(code)) start({ type: 'join', code, game: 'xiangqi' })
        }}>
          <button type="button" className="xd-primary" onClick={() => start({ type: 'create', game: 'xiangqi' })}>{copy.createRoom}</button>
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
        <span>{copy.yourColor(view.side === 'red' ? copy.red : copy.black)}</span>
        <span>{copy.wallet(wallet.xu)}</span>
        {notice && <span className="xd-notice" role="alert">{notice}</span>}
      </p>
      {funds.shortOfStake && <p className="xd-problem" role="alert">{copy.walletError(XIANGQI_STAKE)}</p>}
      <XiangqiBoard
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

function ModeMenu({ copy, onLocal, onOnline }: { copy: XiangqiCopy; onLocal: () => void; onOnline: () => void }) {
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

export type XiangqiTableProps = {
  text: Copy
  onClose: () => void
  wallet?: CasiloMoney
  /** WebSocket base override for tests and local rooms. */
  endpoint?: string
}

export function XiangqiTable({ text, onClose, endpoint, wallet = isolatedCasiloWallet }: XiangqiTableProps) {
  const copy = text.casilo.xiangqi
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
export const xiangqiUiHelpers = { XIANGQI_GLYPHS, xiangqiColorOf, xiangqiIndex, xiangqiLegal }
