// Casilô's Heads-up No-Limit Texas Hold'em table. Offline it runs the shared
// Hold'em reducer with the bot reading only its own redacted view; online it
// renders the server's per-seat redacted views from the versioned Casilô
// session protocol. Play chips live only inside a match: no saved balance, no
// Xu change. Every visible string comes from the locale dictionary.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  HOLDEM_BIG_BLIND, HOLDEM_SMALL_BLIND, HOLDEM_START_CHIPS,
  applyHoldem, holdemBotChoice, holdemCategoryRank, holdemOther, holdemPotNow, holdemRankLabel,
  holdemSuitRed, holdemSuitSymbol, holdemToAct, holdemTurn, holdemView, newHoldemMatch, randomHoldemSeed,
  shuffledHoldemDeck,
  type HoldemAction, type HoldemCard, type HoldemCommand, type HoldemHandValue, type HoldemPhase, type HoldemRole,
  type HoldemState, type HoldemView,
} from './casiloHoldem'
import { connectCasilo, type CasiloConnection, type CasiloFailure, type CasiloSeatView, type CasiloStatus, type CasiloRequest } from './multiplayer/casiloClient'
import { isValidCasiloCode, normalizeCasiloCode } from './multiplayer/casiloProtocol'
import { RoomCodeBox, RoomCodeField } from './RoomSheet'
import type { Copy } from './i18n'
import './casiloTable.css'

type HoldemCopy = Copy['casilo']['holdem']

const BOT_PAUSE_MS = 650
const BOARD_SLOTS = [0, 1, 2, 3, 4] as const

const isBettingPhase = (phase: HoldemPhase): boolean =>
  phase === 'preflop' || phase === 'flop' || phase === 'turn' || phase === 'river'

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value))

function HoldemCardFace({ card, copy }: { card: HoldemCard; copy: HoldemCopy }) {
  const label = holdemRankLabel(card.rank)
  const suit = copy.cardSuits[card.suit] ?? ''
  return (
    <span className="he-card" role="img" aria-label={copy.cardAria(label, suit)} data-red={holdemSuitRed(card.suit) || undefined}>
      <span className="he-rank" aria-hidden="true">{label}</span>
      <span className="he-suit" aria-hidden="true">{holdemSuitSymbol(card.suit)}</span>
    </span>
  )
}

const positionText = (role: HoldemRole, button: HoldemRole, copy: HoldemCopy): string =>
  role === button ? copy.positions.button : copy.positions.bigBlind

export type HoldemBoardProps = {
  copy: HoldemCopy
  view: HoldemView
  onCommand: (command: HoldemCommand) => void
  /** Loop text while the bot or the network is thinking. */
  busyText?: string
  commandsDisabled?: boolean
  footer?: ReactNode
}

export function HoldemBoard({ copy, view, onCommand, busyText, commandsDisabled, footer }: HoldemBoardProps) {
  const [wager, setWager] = useState<number | null>(null)
  const other = holdemOther(view.you)
  const mine = view.you
  const myTurn = view.turn === mine && isBettingPhase(view.phase) && !commandsDisabled
  const legal = view.legal
  const opponentName = copy.opponent
  const revealedOther = view.reveal ? view.reveal[other] : null
  const revealedMine = view.reveal ? view.reveal[mine] : null
  const handName = (value: HoldemHandValue): string => copy.handNames[value.category] ?? ''
  const myValue: HoldemHandValue | null = view.board.length >= 3 && view.yourHole.length === 2
    ? (revealedMine?.value ?? view.yourValue)
    : null

  // Once a hand is settled its pot sits in the winner's stack; show the pot
  // that was played for instead of the emptied middle.
  const potShown = (view.phase === 'handOver' || view.phase === 'matchOver') && view.result ? view.result.potTotal : view.pot

  const outcomeText = (): string => {
    if (!view.result) return ''
    if (view.result.outcome === 'split') return copy.splitPot
    return view.result.outcome === mine ? copy.youWinHand : copy.opponentWinsHand
  }
  const statusText = (): string => {
    if (busyText) return busyText
    if (view.phase === 'matchOver') return view.winner === mine ? copy.youWinMatch : copy.youLoseMatch
    if (view.phase === 'handOver') return outcomeText()
    if (view.turn === mine) return copy.yourTurn
    return copy.waitingFor(opponentName)
  }

  const openingBet = legal.canBet && !legal.canRaise
  const canWager = (openingBet || legal.canRaise) && legal.maxRaiseTo >= legal.minRaiseTo
  const minTo = Math.max(legal.minRaiseTo, 1)
  const maxTo = legal.maxRaiseTo
  const defaultTo = Math.min(maxTo, minTo + Math.max(0, Math.round((maxTo - minTo) * 0.25)))
  const wagerTo = clamp(wager ?? defaultTo, minTo, Math.max(minTo, maxTo))
  const submitWager = () => {
    if (!myTurn || !canWager) return
    onCommand({ type: openingBet ? 'bet' : 'raise', to: wagerTo })
    setWager(null)
  }
  const canRequestNextHand = legal.actions.includes('nextHand')

  return (
    <section className="he-board" aria-label={copy.tableAria}>
      <section className="he-seat he-opponent" aria-label={copy.seatAria(opponentName)}>
        <header className="he-seat-head">
          <strong>{opponentName}</strong>
          <span className="he-position">{positionText(other, view.button, copy)}</span>
          <span className="he-chips">{copy.chips(view.chips[other])}</span>
        </header>
        <div className="he-hand">
          {revealedOther
            ? revealedOther.hole.map((card, index) => <HoldemCardFace key={index} card={card} copy={copy} />)
            : Array.from({ length: view.opponentHoleCards }, (_, index) => (
              <span key={index} className="he-card he-back" aria-hidden="true" />
            ))}
        </div>
        <p className="he-total">
          {revealedOther ? copy.bestHand(handName(revealedOther.value)) : copy.hiddenHole(view.opponentHoleCards)}
        </p>
      </section>

      <div className="he-middle">
        <p className="he-info">
          <span>{copy.handLabel(view.handNumber)}</span>
          <span className="he-pot">{copy.potLabel(potShown)}</span>
        </p>
        <div className="he-board-cards" role="group" aria-label={copy.potLabel(potShown)}>
          {BOARD_SLOTS.map((slot) => {
            const card = view.board[slot]
            return card
              ? <HoldemCardFace key={slot} card={card} copy={copy} />
              : <span key={slot} className="he-card he-slot" aria-hidden="true" />
          })}
        </div>
        <p className="he-status" role="status" aria-live="polite">{statusText()}</p>
        {(view.phase === 'handOver' || view.phase === 'matchOver') && (
          <div className="he-result">
            {view.phase === 'handOver' && view.result && (
              <>
                <strong>{outcomeText()}</strong>
                <span>
                  {view.result.reason === 'fold' && view.result.foldedBy
                    ? copy.foldedBy(view.result.foldedBy === mine ? copy.you : opponentName)
                    : copy.showdownNote}
                </span>
              </>
            )}
            {view.phase === 'matchOver' && (
              <>
                <strong>{copy.matchOver} — {view.winner === mine ? copy.youWinMatch : copy.youLoseMatch}</strong>
                <span>{copy.matchReasons[view.matchEndReason ?? 'chips']}</span>
              </>
            )}
          </div>
        )}
      </div>

      <section className="he-seat he-own" aria-label={copy.seatAria(`${copy.you}`)}>
        <header className="he-seat-head">
          <strong>{copy.you}</strong>
          <span className="he-position">{positionText(mine, view.button, copy)}</span>
          <span className="he-chips">{copy.chips(view.chips[mine])}</span>
        </header>
        <div className="he-hand" aria-label={copy.yourHole}>
          {view.yourHole.map((card, index) => <HoldemCardFace key={index} card={card} copy={copy} />)}
        </div>
        {myValue && <p className="he-total">{copy.bestHand(handName(myValue))}</p>}
      </section>

      <div className="he-actions">
        {myTurn && legal.canFold && (
          <button type="button" className="xd-secondary he-fold" onClick={() => onCommand({ type: 'fold' })}>
            {copy.foldLabel}
          </button>
        )}
        {myTurn && legal.canCheck && (
          <button type="button" className="xd-primary he-check" onClick={() => onCommand({ type: 'check' })}>
            {copy.checkLabel}
          </button>
        )}
        {myTurn && legal.canCall && (
          <button type="button" className="xd-primary he-call" onClick={() => onCommand({ type: 'call' })}>
            {copy.callLabel(legal.callAmount)}
          </button>
        )}
        {myTurn && canWager && (
          <div className="he-wager">
            <label className="he-wager-label">
              <span>{copy.amountLabel}</span>
              <output className="he-wager-value" aria-hidden="true">{wagerTo}</output>
            </label>
            <input
              className="he-slider"
              type="range"
              min={minTo}
              max={Math.max(minTo, maxTo)}
              step={1}
              value={wagerTo}
              aria-label={copy.amountAria(minTo, Math.max(minTo, maxTo))}
              onChange={(event) => setWager(Number(event.target.value))}
            />
            <button type="button" className="xd-primary he-wager-submit" onClick={submitWager}>
              {openingBet ? copy.betLabel(wagerTo) : copy.raiseLabel(wagerTo)}
            </button>
          </div>
        )}
        {myTurn && legal.canAllIn && (
          <button type="button" className="xd-secondary he-allin" onClick={() => onCommand({ type: 'allIn' })}>
            {copy.allInLabel}
          </button>
        )}
        {canRequestNextHand && !commandsDisabled && (
          <button type="button" className="xd-primary he-next" onClick={() => onCommand({ type: 'nextHand' })}>
            {copy.nextHand}
          </button>
        )}
      </div>
      {footer && <div className="he-footer">{footer}</div>}

      <details className="he-help">
        <summary>{copy.rules}</summary>
        <ul>
          <li>{copy.ruleGoal}</li>
          <li>{copy.ruleOrder(HOLDEM_SMALL_BLIND, HOLDEM_BIG_BLIND)}</li>
          <li>{copy.ruleBetting}</li>
          <li>{copy.ruleShowdown}</li>
          <li>{copy.ruleChips(HOLDEM_START_CHIPS)}</li>
        </ul>
      </details>
    </section>
  )
}

function LocalTable({ copy, onBack }: { copy: HoldemCopy; onBack: () => void }) {
  const [state, setState] = useState<HoldemState>(() => newHoldemMatch(shuffledHoldemDeck(randomHoldemSeed())))
  const actor = holdemToAct(state)
  const botTurn = actor === 'dealer'
  const botCards = state.hole.dealer.length
  const handOver = state.phase === 'handOver' || state.phase === 'matchOver'

  useEffect(() => {
    if (!botTurn) return
    const timer = setTimeout(() => {
      setState((current) => {
        if (holdemToAct(current) !== 'dealer') return current
        // The bot receives only its own redacted view, never the player's hole cards or the shoe.
        const view = holdemView(current, 'dealer')
        const choice = holdemBotChoice(view)
        if (!choice) return current
        const action: HoldemAction = choice.type === 'nextHand'
          ? { type: 'nextHand', deck: shuffledHoldemDeck(randomHoldemSeed()) }
          : choice
        const applied = applyHoldem(current, 'dealer', action)
        return applied.ok ? applied.state : current
      })
    }, BOT_PAUSE_MS)
    return () => clearTimeout(timer)
  }, [botTurn, state])

  const play = (command: HoldemCommand) => {
    const action: HoldemAction = command.type === 'nextHand'
      ? { type: 'nextHand', deck: shuffledHoldemDeck(randomHoldemSeed()) }
      : command
    setState((current) => {
      const applied = applyHoldem(current, 'player', action)
      return applied.ok ? applied.state : current
    })
  }
  const view = holdemView(state, 'player')
  const restart = () => setState(newHoldemMatch(shuffledHoldemDeck(randomHoldemSeed())))

  return (
    <>
      <p className="xd-hint">{copy.offlineHint}</p>
      <HoldemBoard
        copy={copy}
        view={view}
        onCommand={play}
        busyText={botTurn ? copy.waitingFor(copy.opponent) : undefined}
        footer={view.phase === 'matchOver' ? (
          <button type="button" className="xd-primary" onClick={restart}>{copy.playAgain}</button>
        ) : undefined}
      />
      <button type="button" className="xd-secondary xd-back" onClick={onBack}>{copy.back}</button>
    </>
  )
}

function OnlineTable({ copy, onBack, endpoint }: { copy: HoldemCopy; onBack: () => void; endpoint?: string }) {
  const connection = useRef<CasiloConnection | null>(null)
  const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const [status, setStatus] = useState<CasiloStatus | null>(null)
  const [seat, setSeat] = useState<(Omit<CasiloSeatView, 'view'> & { view: HoldemView }) | null>(null)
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
        // This table only ever runs Hold'em rooms; the protocol also carries Xì dách views.
        if ('yourHole' in next.view) setSeat({ ...next, view: next.view })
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
          if (isValidCasiloCode(code)) start({ type: 'join', code, game: 'holdem' })
        }}>
          <button type="button" className="xd-primary" onClick={() => start({ type: 'create', game: 'holdem' })}>{copy.createRoom}</button>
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
        {notice && <span className="xd-notice" role="alert">{notice}</span>}
      </p>
      <HoldemBoard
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

function ModeMenu({ copy, onLocal, onOnline }: { copy: HoldemCopy; onLocal: () => void; onOnline: () => void }) {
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

export type HoldemTableProps = {
  text: Copy
  onClose: () => void
  /** WebSocket base override for tests and local rooms. */
  endpoint?: string
}

export function HoldemTable({ text, onClose, endpoint }: HoldemTableProps) {
  const copy = text.casilo.holdem
  const dialog = useRef<HTMLDialogElement>(null)
  const [screen, setScreen] = useState<'menu' | 'local' | 'online'>('menu')

  useEffect(() => {
    const panel = dialog.current!
    panel.showModal()
    return () => panel.close()
  }, [])

  return (
    <dialog ref={dialog} className="casilo-table-dialog holdem-dialog" aria-labelledby="holdem-title"
      onCancel={(event) => { event.preventDefault(); onClose() }}>
      <header className="xd-header">
        <div>
          <p>{copy.kicker}</p>
          <h2 id="holdem-title">{copy.title}</h2>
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

// Re-exported helpers used by the UI tests for readable hand strength labels.
export const holdemUiHelpers = { holdemCategoryRank, holdemPotNow, holdemTurn }
