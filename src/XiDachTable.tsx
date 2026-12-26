// Casilô's playable Xì dách table. Offline it runs the shared reducer with the
// dealer bot reading only its own redacted view; online it renders the
// server's per-seat redacted views from the versioned Casilô session protocol.
// The component owns no rules, keeps no persistent chips or Xu, and every
// visible string or accessible label comes from the locale dictionary.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  XI_DACH_POLICY, applyXiDach, newXiDachState, randomXiDachSeed, shuffledXiDachDeck,
  xiDachBotChoice, xiDachRankLabel, xiDachSuitRed, xiDachSuitSymbol, xiDachTurn, xiDachView,
  type XiDachAction, type XiDachCard, type XiDachCommand, type XiDachRole, type XiDachState, type XiDachView,
} from './casiloXiDach'
import { connectCasilo, type CasiloConnection, type CasiloFailure, type CasiloSeatView, type CasiloStatus, type CasiloRequest } from './multiplayer/casiloClient'
import { isValidCasiloCode, normalizeCasiloCode, type CasiloErrorCode } from './multiplayer/casiloProtocol'
import { RoomCodeBox, RoomCodeField } from './RoomSheet'
import type { Copy } from './i18n'
import './casiloTable.css'

type XiDachCopy = Copy['casilo']['xiDach']

const BOT_PAUSE_MS = 650

const seatName = (role: XiDachRole, copy: XiDachCopy): string => (role === 'player' ? copy.player : copy.dealer)

function CardFace({ card, copy }: { card: XiDachCard; copy: XiDachCopy }) {
  const label = xiDachRankLabel(card.rank)
  const suit = copy.cardSuits[card.suit] ?? ''
  return (
    <span className="xd-card" role="img" aria-label={copy.cardAria(label, suit)} data-red={xiDachSuitRed(card.suit) || undefined}>
      <span className="xd-rank" aria-hidden="true">{label}</span>
      <span className="xd-suit" aria-hidden="true">{xiDachSuitSymbol(card.suit)}</span>
    </span>
  )
}

export type XiDachBoardProps = {
  copy: XiDachCopy
  view: XiDachView
  onCommand: (command: XiDachCommand) => void
  /** Loop text when the table is waiting on the bot or the network. */
  busyText?: string
  commandsDisabled?: boolean
  footer?: ReactNode
}

export function XiDachBoard({ copy, view, onCommand, busyText, commandsDisabled, footer }: XiDachBoardProps) {
  const other: XiDachRole = view.you === 'player' ? 'dealer' : 'player'
  const myTurn = view.turn === view.you && view.legal.length > 0 && !commandsDisabled
  const revealedOpponent = view.reveal ? view.reveal[other] : null
  const revealedMine = view.reveal ? view.reveal[view.you] : null
  const ownTotal = revealedMine ? revealedMine.score.total : view.yourScore.total
  const ownHand = view.yourHand
  const otherName = seatName(other, copy)
  const ownName = seatName(view.you, copy)

  const loopText = (): string => {
    if (busyText) return busyText
    if (view.phase === 'matchOver') return view.winner === view.you ? copy.youWinMatch : copy.youLoseMatch
    if (view.phase === 'handOver') return view.result ? copy.outcomes[view.result.outcome] : copy.yourTurn
    if (view.phase === 'betting') return view.you === 'dealer' ? copy.waitBet : copy.yourTurn
    if (view.turn === view.you) return copy.yourTurn
    return copy.waitTurn(seatName(view.turn ?? other, copy))
  }

  return (
    <section className="xd-board" aria-label={copy.tableAria}>
      <section className="xd-seat xd-opponent" aria-label={copy.seatAria(otherName)}>
        <header className="xd-seat-head">
          <strong>{otherName}</strong>
          <span className="xd-chips">{copy.chips(view.chips[other])}</span>
        </header>
        <div className="xd-hand">
          {revealedOpponent
            ? revealedOpponent.cards.map((card, index) => <CardFace key={index} card={card} copy={copy} />)
            : Array.from({ length: view.opponentCards }, (_, index) => (
              <span key={index} className="xd-card xd-back" aria-hidden="true" />
            ))}
        </div>
        <p className="xd-total">
          {revealedOpponent ? `${copy.handTotal(revealedOpponent.score.total)} · ${copy.kindNames[revealedOpponent.kind]}` : copy.hiddenCards(view.opponentCards)}
        </p>
      </section>

      <div className="xd-middle">
        <p className="xd-info">
          <span>{copy.handLabel(view.handNumber)}</span>
          {view.stake > 0 && <span>{copy.stakeLabel(view.stake)}</span>}
        </p>
        <p className="xd-status" role="status" aria-live="polite">{loopText()}</p>
        {(view.phase === 'handOver' || view.phase === 'matchOver') && (
          <div className="xd-result">
            {view.phase === 'handOver' && view.result && (
              <>
                <strong>{copy.outcomes[view.result.outcome]}</strong>
                <span>{copy.reasons[view.result.reason]}</span>
              </>
            )}
            {view.phase === 'matchOver' && (
              <>
                <strong>{copy.matchOver} — {view.winner === view.you ? copy.youWinMatch : copy.youLoseMatch}</strong>
                <span>{copy.matchReasons[view.matchEndReason ?? 'chips']}</span>
              </>
            )}
          </div>
        )}
      </div>

      <section className="xd-seat xd-own" aria-label={copy.seatAria(`${ownName} · ${copy.you}`)}>
        <header className="xd-seat-head">
          <strong>{ownName} <em>{copy.you}</em></strong>
          <span className="xd-chips">{copy.chips(view.chips[view.you])}</span>
        </header>
        <div className="xd-hand">
          {ownHand.map((card, index) => <CardFace key={index} card={card} copy={copy} />)}
        </div>
        {ownHand.length > 0 && (
          <p className="xd-total">{`${copy.handTotal(ownTotal)} · ${copy.kindNames[revealedMine?.kind ?? view.yourKind]}`}</p>
        )}
      </section>

      <div className="xd-actions">
        {myTurn && view.legal.includes('bet') && (
          <>
            <p className="xd-action-hint">{copy.placeBet}</p>
            {view.allowedStakes.map((stake) => (
              <button key={stake} type="button" className="xd-primary xd-stake"
                onClick={() => onCommand({ type: 'bet', stake })}>{copy.stakeButton(stake)}</button>
            ))}
          </>
        )}
        {myTurn && view.legal.includes('hit') && (
          <button type="button" className="xd-primary" onClick={() => onCommand({ type: 'hit' })}>{copy.draw}</button>
        )}
        {myTurn && view.legal.includes('stand') && (
          <button type="button" className="xd-secondary" onClick={() => onCommand({ type: 'stand' })}>{copy.stand}</button>
        )}
        {myTurn && view.legal.includes('nextHand') && (
          <button type="button" className="xd-primary" onClick={() => onCommand({ type: 'nextHand' })}>{copy.nextHand}</button>
        )}
      </div>
      {footer && <div className="xd-footer">{footer}</div>}

      <details className="xd-help">
        <summary>{copy.rules}</summary>
        <ul>
          <li>{copy.ruleGoal}</li>
          <li>{copy.ruleDraw}</li>
          <li>{copy.ruleDealer(XI_DACH_POLICY.dealerDrawBelow)}</li>
          <li>{copy.ruleRanking[XI_DACH_POLICY.ranking]}</li>
          <li>{copy.ruleTies[XI_DACH_POLICY.ties]}</li>
          <li>{copy.ruleChips}</li>
        </ul>
      </details>
    </section>
  )
}

function LocalTable({ copy, onBack }: { copy: XiDachCopy; onBack: () => void }) {
  const [state, setState] = useState<XiDachState>(() => newXiDachState())
  const turn = xiDachTurn(state)
  const botTurn = turn === 'dealer' && state.phase !== 'matchOver'
  const dealerCards = state.hands.dealer.length

  useEffect(() => {
    if (!botTurn) return
    const timer = setTimeout(() => {
      setState((current) => {
        if (xiDachTurn(current) !== 'dealer' || current.phase === 'matchOver') return current
        // The bot receives only its own redacted view, never the player's cards or the shoe.
        const view = xiDachView(current, 'dealer')
        const choice = xiDachBotChoice(view)
        if (!choice) return current
        const action: XiDachAction = choice.type === 'bet'
          ? { type: 'bet', stake: choice.stake, deck: shuffledXiDachDeck(randomXiDachSeed()) }
          : choice
        const applied = applyXiDach(current, 'dealer', action)
        return applied.ok ? applied.state : current
      })
    }, BOT_PAUSE_MS)
    return () => clearTimeout(timer)
  }, [botTurn, state.handNumber, state.phase, dealerCards])

  const play = (command: XiDachCommand) => {
    const action: XiDachAction = command.type === 'bet'
      ? { type: 'bet', stake: command.stake, deck: shuffledXiDachDeck(randomXiDachSeed()) }
      : command
    setState((current) => {
      const applied = applyXiDach(current, 'player', action)
      return applied.ok ? applied.state : current
    })
  }
  const view = xiDachView(state, 'player')
  const restart = () => setState(newXiDachState())

  return (
    <>
      <p className="xd-hint">{copy.offlineHint}</p>
      <XiDachBoard
        copy={copy}
        view={view}
        onCommand={play}
        busyText={botTurn ? copy.dealerThinking : undefined}
        footer={view.phase === 'matchOver' ? (
          <button type="button" className="xd-primary" onClick={restart}>{copy.playAgain}</button>
        ) : undefined}
      />
      <button type="button" className="xd-secondary xd-back" onClick={onBack}>{copy.back}</button>
    </>
  )
}

function OnlineTable({ copy, onBack, endpoint }: { copy: XiDachCopy; onBack: () => void; endpoint?: string }) {
  const connection = useRef<CasiloConnection | null>(null)
  const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const [status, setStatus] = useState<CasiloStatus | null>(null)
  const [seat, setSeat] = useState<(Omit<CasiloSeatView, 'view'> & { view: XiDachView }) | null>(null)
  const [problem, setProblem] = useState('')
  const [notice, setNotice] = useState('')
  const [code, setCode] = useState('')
  const [copied, setCopied] = useState(false)

  useEffect(() => () => {
    clearTimeout(copyTimer.current)
    connection.current?.leave()
    connection.current = null
  }, [])

  const errorText = (failure: CasiloFailure): string => {
    const key = failure.code as keyof typeof copy.errors | undefined
    return (key && copy.errors[key]) || copy.errors.connectionLost
  }

  const start = (request: CasiloRequest) => {
    connection.current?.leave()
    setProblem('')
    setNotice('')
    setSeat(null)
    setCopied(false)
    setStatus({ state: 'connecting' })
    connection.current = connectCasilo(request, {
      view: (next) => {
        // This table only ever runs Xì dách rooms; the protocol also carries other games' views.
        if ('yourScore' in next.view) setSeat({ ...next, view: next.view })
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
    connection.current = null
    setStatus(null)
    setSeat(null)
    setNotice('')
  }
  const leaveAndBack = () => {
    connection.current?.leave()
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
          if (isValidCasiloCode(code)) start({ type: 'join', code })
        }}>
          <button type="button" className="xd-primary" onClick={() => start({ type: 'create' })}>{copy.createRoom}</button>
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
  const others = seat.players.filter((player) => player.seat !== status.seat)
  const opponent = others[0]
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
        {notice && <span className="xd-notice" role="alert">{notice}</span>}
      </p>
      <XiDachBoard
        copy={copy}
        view={view}
        onCommand={(command) => { connection.current?.act(command) }}
        busyText={busyText}
        commandsDisabled={reconnecting}
        footer={over ? (
          <>
            <button type="button" className="xd-primary" disabled={rematchAsked || reconnecting || !opponent?.connected}
              onClick={() => { connection.current?.rematch() }}>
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

function ModeMenu({ copy, onLocal, onOnline }: { copy: XiDachCopy; onLocal: () => void; onOnline: () => void }) {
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

export type XiDachTableProps = {
  text: Copy
  onClose: () => void
  /** WebSocket base override for tests and local rooms. */
  endpoint?: string
}

export function XiDachTable({ text, onClose, endpoint }: XiDachTableProps) {
  const copy = text.casilo.xiDach
  const dialog = useRef<HTMLDialogElement>(null)
  const [screen, setScreen] = useState<'menu' | 'local' | 'online'>('menu')

  useEffect(() => {
    const panel = dialog.current!
    panel.showModal()
    return () => panel.close()
  }, [])

  return (
    <dialog ref={dialog} className="casilo-table-dialog xi-dach-dialog" aria-labelledby="xi-dach-title"
      onCancel={(event) => { event.preventDefault(); onClose() }}>
      <header className="xd-header">
        <div>
          <p>{copy.kicker}</p>
          <h2 id="xi-dach-title">{copy.title}</h2>
        </div>
        <button type="button" className="xd-close" aria-label={copy.close} onClick={onClose}>×</button>
      </header>
      <div className="xd-body">
        {screen === 'menu' && (
          <ModeMenu copy={copy} onLocal={() => setScreen('local')} onOnline={() => setScreen('online')} />
        )}
        {screen === 'local' && <LocalTable copy={copy} onBack={() => setScreen('menu')} />}
        {screen === 'online' && <OnlineTable copy={copy} onBack={() => setScreen('menu')} endpoint={endpoint} />}
      </div>
    </dialog>
  )
}
