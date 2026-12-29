// Casilô's playable Xì dách table. Offline it runs the shared reducer with the
// dealer bot reading only its own redacted view; online it renders the
// server's per-seat redacted views from the versioned Casilô session protocol.
// The shared wallet is debited for accepted bets and settled only once. The
// reducer's legacy table stacks never serve as the wallet balance.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import {
  XI_DACH_POLICY, applyXiDach, newXiDachState, randomXiDachSeed, shuffledXiDachDeck,
  xiDachBotChoice, xiDachRankLabel, xiDachSuitRed, xiDachSuitSymbol, xiDachTurn, xiDachView,
  type XiDachAction, type XiDachCard, type XiDachCommand, type XiDachRole, type XiDachState, type XiDachView,
} from './casiloXiDach'
import { connectCasilo, type CasiloConnection, type CasiloFailure, type CasiloSeatView, type CasiloStatus, type CasiloRequest } from './multiplayer/casiloClient'
import { isValidCasiloCode, normalizeCasiloCode, type CasiloErrorCode } from './multiplayer/casiloProtocol'
import { RoomCodeBox, RoomCodeField } from './RoomSheet'
import { Sheet } from './Sheet'
import type { Copy } from './i18n'
import { type CasiloEscrow, type CasiloWalletProps } from './casiloWallet'
import { clearCasiloRoundRecovery, readCasiloRoundRecovery, saveCasiloOnlineRound, saveCasiloOnlineSeat } from './casiloResume'
import { useCasiloCardScreen, useLocalCasiloRound, useOnlineCasiloRound } from './useCasiloRound'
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
  wallet?: CasiloEscrow
  footer?: ReactNode
}

export function XiDachBoard({ copy, view, onCommand, busyText, commandsDisabled, wallet, footer }: XiDachBoardProps) {
  const other: XiDachRole = view.you === 'player' ? 'dealer' : 'player'
  const myTurn = view.turn === view.you && view.legal.length > 0 && !commandsDisabled
  const revealedOpponent = view.reveal ? view.reveal[other] : null
  const revealedMine = view.reveal ? view.reveal[view.you] : null
  const ownTotal = revealedMine ? revealedMine.score.total : view.yourScore.total
  const ownHand = view.yourHand
  const otherName = seatName(other, copy)
  const ownName = seatName(view.you, copy)
  const stakeLocked = Boolean(wallet && view.phase === 'betting' && view.you === 'player' && view.allowedStakes.length > 0 && !view.allowedStakes.some((stake) => stake <= (wallet?.available ?? Infinity)))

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
          <span className="xd-chips">{copy.table(view.chips[other])}</span>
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
          <span className="xd-chips">{copy.table(view.chips[view.you])}</span>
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
              <button key={stake} type="button" className="xd-primary xd-stake" disabled={(wallet?.available ?? Infinity) < stake}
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
      {stakeLocked && <p className="xd-problem" role="alert">{copy.walletError(view.allowedStakes[0]!)}</p>}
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

function LocalTable({ copy, onBack, wallet, onActive }: { copy: XiDachCopy; onBack: () => void; wallet: CasiloEscrow; onActive: (active: boolean) => void }) {
  const [state, setState, locked] = useLocalCasiloRound('xi-dach', newXiDachState, wallet, onActive)
  useEffect(() => () => wallet.reset(), [wallet])
  // Advance from the rendered state, outside a React updater: reducers may
  // replay an updater in Strict Mode, but real Xu must move exactly once.
  const advance = (actor: 'player' | 'dealer', action: XiDachAction): void => {
    const applied = applyXiDach(state, actor, action)
    if (!applied.ok) return
    if (action.type === 'bet' && !wallet.beginHand(applied.state.handNumber, action.stake)) return
    if (applied.state.result) {
      const result = applied.state.result
      wallet.settle(result.handNumber, result.outcome === 'player' ? result.stake * 2 : result.outcome === 'push' ? result.stake : 0)
    }
    setState(applied.state)
  }
  const turn = xiDachTurn(state)
  const botTurn = turn === 'dealer' && state.phase !== 'matchOver'

  useEffect(() => {
    if (!botTurn) return
    const timer = setTimeout(() => {
      if (xiDachTurn(state) !== 'dealer' || state.phase === 'matchOver') return
      // The bot receives only its own redacted view, never the player's cards or the shoe.
      const choice = xiDachBotChoice(xiDachView(state, 'dealer'))
      if (!choice) return
      const action: XiDachAction = choice.type === 'bet'
        ? { type: 'bet', stake: choice.stake, deck: shuffledXiDachDeck(randomXiDachSeed()) }
        : choice
      advance('dealer', action)
    }, BOT_PAUSE_MS)
    return () => clearTimeout(timer)
  }, [botTurn, state, wallet])

  const play = (command: XiDachCommand) => {
    const action: XiDachAction = command.type === 'bet'
      ? { type: 'bet', stake: command.stake, deck: shuffledXiDachDeck(randomXiDachSeed()) }
      : command
    advance('player', action)
  }
  const view = xiDachView(state, 'player')
  const restart = () => { wallet.reset(); setState(newXiDachState()) }

  return (
    <>
      <p className="xd-hint">{copy.offlineHint}</p>
      <XiDachBoard
        copy={copy}
        view={view}
        onCommand={play}
        busyText={botTurn ? copy.dealerThinking : undefined}
        wallet={wallet}
        footer={view.phase === 'matchOver' ? (
          <button type="button" className="xd-primary" onClick={restart}>{copy.playAgain}</button>
        ) : undefined}
      />
      <button type="button" className="xd-secondary xd-back" disabled={locked} onClick={onBack}>{copy.back}</button>
    </>
  )
}

function OnlineTable({ copy, onBack, endpoint, wallet, onActive, initialRequest, initialView, finishHint, guardExit }: { copy: XiDachCopy; onBack: () => void; endpoint?: string; wallet: CasiloEscrow; onActive: (active: boolean) => void; initialRequest: CasiloRequest | null; initialView: XiDachView | null; finishHint: string; guardExit: (request: (() => void) | null) => void }) {
  const connection = useRef<CasiloConnection | null>(null)
  const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const [status, setStatus] = useState<CasiloStatus | null>(null)
  const [seat, setSeat] = useState<(Omit<CasiloSeatView, 'view'> & { view: XiDachView }) | null>(null)
  const [problem, setProblem] = useState('')
  const [notice, setNotice] = useState('')
  const [code, setCode] = useState('')
  const [copied, setCopied] = useState(false)
  const previous = useRef<XiDachView | null>(initialView)
  const attempted = useRef<XiDachView | null>(null)
  const reconnectToken = useRef(initialRequest?.type === 'join' ? initialRequest.reconnectToken ?? '' : '')
  const [pendingBet, setPendingBet] = useState(() => {
    const saved = readCasiloRoundRecovery('xi-dach')
    return saved?.mode === 'online' && saved.pending === true
  })
  const [navigationPending, setNavigationPending] = useState(false)
  const leaving = useRef(false)
  /** A packet writes the ledger before React can discard an intermediate view. */
  const accept = (next: Omit<CasiloSeatView, 'view'> & { view: XiDachView }) => {
    leaving.current = false
    if (wallet.reserveTable(next.matchId, next.view.handNumber)) previous.current = null
    if (next.inheritedHand) wallet.acknowledgeFree(next.view.handNumber)
    if (next.inheritedHand) {
      // The result belongs to the replaced seat; this one only releases its
      // server receipt barrier. The shared Xu purse remains untouched.
    } else if (next.view.phase === 'betting') {
      // An accepted betting screen owns its hand marker before a wager is
      // sent, including hand two after the old settlement was acknowledged.
      wallet.beginView(next.view.handNumber)
    }
    // Fund only an accepted server action, including automatic bets and naturals.
    if (next.inheritedHand) {
      // Observers never fund the previous player's accepted bet.
    } else if (next.view.you === 'player' && next.view.phase !== 'betting' && next.view.stake > 0 && !wallet.entered(next.view.handNumber) && wallet.needsEntry(next.view.handNumber)) {
      wallet.beginView(next.view.handNumber)
      if (!wallet.reserve(next.view.stake, next.view)) {
        setNotice(copy.walletError(next.view.stake))
        return
      }
    }
    if (!next.inheritedHand && next.view.result && next.view.result !== previous.current?.result) {
      wallet.settle(next.view.handNumber, next.view.result.outcome === next.view.you ? next.view.result.stake * 2 : next.view.result.outcome === 'push' ? next.view.result.stake : 0)
    } else if (!next.inheritedHand && next.view.matchEndReason === 'forfeit') {
      wallet.settle(next.view.handNumber, next.view.winner === next.view.you ? next.view.stake * 2 : 0)
    }
    setPendingBet(false)
    setNavigationPending(false)
    previous.current = next.view
    if (next.view.phase === 'handOver' || next.view.phase === 'matchOver') wallet.acknowledgeFree(next.view.handNumber)
    saveCasiloOnlineRound('xi-dach', next.code, reconnectToken.current, next.view, wallet.recovery, undefined, false, undefined, next.matchId)
    attempted.current = next.view
    if (next.view.phase === 'handOver' || next.view.phase === 'matchOver') {
      connection.current?.acknowledgeSettlement(next.view.handNumber)
    }
    setSeat(next)
  }

  useEffect(() => () => {
    clearTimeout(copyTimer.current)
    wallet.reset()
    connection.current?.leave()
    connection.current = null
  }, [])

  const locked = useOnlineCasiloRound('xi-dach', status, wallet, onActive, seat?.view === attempted.current, seat?.view ?? null, pendingBet || navigationPending)

  const errorText = (failure: CasiloFailure): string => {
    const key = failure.code as keyof typeof copy.errors | undefined
    return failure.code === 'round_active' ? finishHint : (key && copy.errors[key]) || copy.errors.connectionLost
  }

  const start = (request: CasiloRequest, recovering = false) => {
    if (!recovering) {
      clearCasiloRoundRecovery('xi-dach')
      previous.current = null
      wallet.reset()
    }
    connection.current?.leave()
    setProblem('')
    setNotice('')
    setSeat(null)
    setCopied(false)
    setStatus({ state: 'connecting' })
    connection.current = connectCasilo(request, {
      view: (next) => {
        // This table only ever runs Xì dách rooms; the protocol also carries other games' views.
        if ('yourScore' in next.view) accept({ ...next, view: next.view })
        setNotice('')
      },
      status: (next) => {
        setStatus(next)
        if (next.state !== 'connecting' && typeof next.reconnectToken === 'string') reconnectToken.current = next.reconnectToken
        if (next.state === 'waiting' && next.reconnectToken) {
          saveCasiloOnlineSeat('xi-dach', next.code, next.reconnectToken, wallet.recovery, next.matchId ?? undefined)
        }
      },
      error: (failure) => { setNotice(errorText(failure)) },
      closed: (failure) => {
        connection.current = null
        setStatus(null)
        setSeat(null)
        setProblem(errorText(failure))
        clearCasiloRoundRecovery('xi-dach')
        onActive(false)
      },
    }, endpoint)
  }
  useEffect(() => {
    if (initialRequest) start(initialRequest, true)
    // A saved room is joined once, when this table is mounted.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const resetToForm = () => finishLeave(true)
  const finishLeave = (toForm = false) => {
    if (locked || navigationPending || leaving.current) return
    leaving.current = true
    const current = connection.current
    if (!current) { leaving.current = false; onBack(); return }
    // The acknowledgement can be synchronous; never batch away its pending transition.
    flushSync(() => {
      setNavigationPending(true)
      onActive(true)
    })
    current.leave((left) => {
      leaving.current = false
      if (!left) { setNavigationPending(false); onActive(false); return } // Refusal: retain the socket, token and saved hand.
      if (connection.current === current) connection.current = null
      wallet.reset()
      clearCasiloRoundRecovery('xi-dach')
      onActive(false)
      if (toForm) { setStatus(null); setSeat(null); setNotice('') }
      else onBack()
    })
  }
  const leaveAndBack = () => finishLeave()
  useEffect(() => {
    if (!status && !seat && initialRequest) return
    guardExit(() => leaveAndBack())
    return () => guardExit(null)
  })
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
        <button type="button" className="xd-secondary xd-back" disabled={locked} onClick={resetToForm}>{copy.back}</button>
      </div>
    )
  }

  if (status.state === 'waiting') {
    return (
      <div className="xd-online-form">
        <RoomCodeBox code={status.code} label={copy.roomCode} copyLabel={copied ? copy.copied : copy.copyCode}
          onCopy={() => copyCode(status.code)} />
        <p className="xd-hint" role="status">{copy.waitingFriend}</p>
        <button type="button" className="xd-secondary xd-back" disabled={locked || navigationPending} onClick={resetToForm}>{copy.leave}</button>
      </div>
    )
  }

  if (!seat) {
    return (
      <div className="xd-online-form">
        <p className="xd-hint" role="status">{status.state === 'reconnecting' ? copy.reconnecting : copy.connecting}</p>
        <button type="button" className="xd-secondary xd-back" disabled={locked} onClick={leaveAndBack}>{copy.leave}</button>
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
        onCommand={(command) => {
          if (command.type === 'bet' && !wallet.canDebit(command.stake)) {
            setNotice(copy.walletError(command.stake))
            return
          }
          if (command.type === 'bet' && status.state === 'seated' && status.reconnectToken) {
            // The server already owns this seat. Preserve a zero-fund pending
            // request so refresh reconnects, without charging an unaccepted bet.
            saveCasiloOnlineRound('xi-dach', status.code, status.reconnectToken, view, wallet.recovery, undefined, true, undefined, status.matchId)
            setPendingBet(true)
            onActive(true)
          }
          if (status.state === 'seated') setNavigationPending(true)
          if (!connection.current?.act(command)) {
            setNotice(copy.errors.connectionLost)
          }
        }}
        busyText={busyText}
        wallet={wallet}
        commandsDisabled={reconnecting || navigationPending}
        footer={over ? (
          <>
            <button type="button" className="xd-primary" disabled={rematchAsked || reconnecting || navigationPending || !opponent?.connected}
              onClick={() => {
              // The accepted rematch packet owns the new escrow marker.
              setNavigationPending(true)
              connection.current?.rematch()
            }}>
              {rematchAsked ? copy.rematchWaiting : copy.rematch}
            </button>
            <button type="button" className="xd-secondary" disabled={locked} onClick={leaveAndBack}>{copy.leave}</button>
          </>
        ) : (
          <button type="button" className="xd-secondary" disabled={locked} onClick={leaveAndBack}>{copy.leave}</button>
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

export type XiDachTableProps = CasiloWalletProps & {
  text: Copy
  onClose: () => void
  /** WebSocket base override for tests and local rooms. */
  endpoint?: string
  onRoundLockChange?: (active: boolean) => void
}

export function XiDachTable({ text, onClose, endpoint, onRoundLockChange, ...money }: XiDachTableProps) {
  const copy = text.casilo.xiDach
  const table = useCasiloCardScreen('xi-dach', money.wallet, onClose, onRoundLockChange)
  const wallet = table.wallet
  const [screen, setScreen] = useState<'menu' | 'local' | 'online'>(table.initialScreen ?? 'menu')

  return (
    <Sheet title={copy.title} closeLabel={copy.close} onClose={table.dismiss} onCancel={table.dismiss} closeDisabled={table.locked} dismissible={!table.locked} placement="center"
      className="casilo-sheet casilo-table-sheet">
      <div className="xd-body">
        {money.wallet && (
          <p className="casilo-wallet">{copy.wallet(wallet.available)}{wallet.committed > 0 ? ` · ${copy.inPlay(wallet.committed)}` : ''}</p>
        )}
        <p className="casilo-kicker">{copy.kicker}</p>
        {table.locked && <p className="xd-problem" role="status">{text.casilo.finishRoundHint}</p>}
        {screen === 'menu' && (
          <ModeMenu copy={copy} onLocal={() => { clearCasiloRoundRecovery('xi-dach'); table.setLocked(false); setScreen('local') }} onOnline={() => setScreen('online')} />
        )}
        {screen === 'local' && <LocalTable copy={copy} onBack={() => setScreen('menu')} wallet={wallet} onActive={table.setLocked} />}
        {screen === 'online' && <OnlineTable copy={copy} finishHint={text.casilo.finishRoundHint} onBack={() => setScreen('menu')} endpoint={endpoint} wallet={wallet} onActive={table.setLocked} initialRequest={table.request} guardExit={table.guardExit} initialView={table.recovery?.mode === 'online' ? table.recovery.view as XiDachView ?? null : null} />}
      </div>
    </Sheet>
  )
}
