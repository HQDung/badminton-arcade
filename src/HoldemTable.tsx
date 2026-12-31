// Casilô's Heads-up No-Limit Texas Hold'em table. Offline it runs the shared
// versioned Casilô session protocol. The shared wallet pays only the local
// seat's real contributions; the existing table rules and protocol stay intact.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { type CasiloEscrow, type CasiloWalletProps, casiloWagers } from './casiloWallet'
import { clearCasiloRoundRecovery, saveCasiloOnlineRound, saveCasiloOnlineSeat } from './casiloResume'
import { useCasiloCardScreen, useLocalCasiloRound, useOnlineCasiloRound } from './useCasiloRound'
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
import { Sheet } from './Sheet'
import type { Copy } from './i18n'
import './casiloTable.css'

type HoldemCopy = Copy['casilo']['holdem']

const BOT_PAUSE_MS = 650
const BOARD_SLOTS = [0, 1, 2, 3, 4] as const

const isBettingPhase = (phase: HoldemPhase): boolean =>
  phase === 'preflop' || phase === 'flop' || phase === 'turn' || phase === 'river'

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
  wallet?: CasiloEscrow
}

export function HoldemBoard({ copy, view, onCommand, busyText, commandsDisabled, footer, wallet }: HoldemBoardProps) {
  const other = holdemOther(view.you)
  const mine = view.you
  const fundsLocked = Boolean(wallet && !wallet.entered(view.handNumber) && !wallet.canDebit(view.committed[mine]))
  const myTurn = view.turn === mine && isBettingPhase(view.phase) && !commandsDisabled && !fundsLocked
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
  const affordableStack = wallet ? view.committed[mine] + wallet.available : view.chips[mine]
  const maxTo = Math.min(legal.maxRaiseTo, affordableStack)
  const canWager = (openingBet || legal.canRaise) && maxTo >= legal.minRaiseTo
  const minTo = Math.max(legal.minRaiseTo, 1)
  const canRequestNextHand = legal.actions.includes('nextHand')

  return (
    <section className="he-board" aria-label={copy.tableAria}>
      <section className="he-seat he-opponent" aria-label={copy.seatAria(opponentName)}>
        <header className="he-seat-head">
          <strong>{opponentName}</strong>
          <span className="he-position">{positionText(other, view.button, copy)}</span>
          <span className="he-chips">{copy.table(view.chips[other])}</span>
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
          <span className="he-chips">{copy.table(view.chips[mine])}</span>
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
        {myTurn && legal.canCall && wallet && wallet.available < legal.callAmount ? (
          <button type="button" className="xd-primary he-call" disabled>{copy.callLabel(legal.callAmount)}</button>
        ) : myTurn && legal.canCall && (
          <button type="button" className="xd-primary he-call" onClick={() => onCommand({ type: 'call' })}>
            {copy.callLabel(legal.callAmount)}
          </button>
        )}
        {myTurn && canWager && (
          <div className="xd-actions he-fibonacci" aria-label={copy.amountAria(minTo, Math.max(minTo, maxTo))}>
            {casiloWagers(minTo, maxTo, affordableStack).map((amount) => (
              <button key={amount} type="button" className="xd-secondary he-wager-submit" onClick={() => onCommand({ type: openingBet ? 'bet' : 'raise', to: amount })}>
                {openingBet ? copy.betLabel(amount) : copy.raiseLabel(amount)}
              </button>
            ))}
          </div>
        )}
        {myTurn && legal.canAllIn && (!wallet || view.chips[mine] <= affordableStack) && (
          <button type="button" className="xd-secondary he-allin" onClick={() => onCommand({ type: 'allIn' })}>
            {copy.allInLabel}
          </button>
        )}
        {canRequestNextHand && !commandsDisabled && !fundsLocked && (
          <button type="button" className="xd-primary he-next" onClick={() => onCommand({ type: 'nextHand' })}>
            {copy.nextHand}
          </button>
        )}
      </div>
      {fundsLocked && <p className="xd-problem" role="alert">{copy.walletError(view.committed[mine])}</p>}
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

function LocalTable({ copy, onBack, wallet, onActive }: { copy: HoldemCopy; onBack: () => void; wallet: CasiloEscrow; onActive: (active: boolean) => void }) {
  const [state, setState, locked] = useLocalCasiloRound('holdem', () => newHoldemMatch(shuffledHoldemDeck(randomHoldemSeed())), wallet, onActive)
  // Opening blinds are already a committed hand: preserve their real stake
  // before the player makes a first action or reloads the page.
  useEffect(() => { wallet.syncHoldem(state, state, 'player') }, [state, wallet])
  useEffect(() => () => wallet.reset(), [wallet])
  // Never change the live purse inside a replayable React state updater.
  const advance = (actor: 'player' | 'dealer', action: HoldemAction): void => {
    const applied = applyHoldem(state, actor, action)
    if (!applied.ok || !wallet.syncHoldem(state, applied.state, 'player')) return
    if (applied.state.result) wallet.settle(applied.state.handNumber, applied.state.result!.awarded.player)
    setState(applied.state)
  }

  const botTurn = holdemToAct(state) === 'dealer'
  const botCards = state.hole.dealer.length
  const handOver = state.phase === 'handOver' || state.phase === 'matchOver'
  const fundsLocked = !wallet.entered(state.handNumber) && !wallet.canDebit(state.committed.player)

  useEffect(() => {
    if (!botTurn || fundsLocked) return
    const timer = setTimeout(() => {
      if (holdemToAct(state) !== 'dealer') return
      // The bot receives only its own redacted view, never the player's hole cards or the shoe.
      const choice = holdemBotChoice(holdemView(state, 'dealer'))
      if (!choice) return
      const action: HoldemAction = choice.type === 'nextHand'
        ? { type: 'nextHand', deck: shuffledHoldemDeck(randomHoldemSeed()) }
        : choice
      advance('dealer', action)
    }, BOT_PAUSE_MS)
    return () => clearTimeout(timer)
  }, [botTurn, state, fundsLocked, wallet])

  const play = (command: HoldemCommand) => {
    const action: HoldemAction = command.type === 'nextHand'
      ? { type: 'nextHand', deck: shuffledHoldemDeck(randomHoldemSeed()) }
      : command
    advance('player', action)
  }
  const view = holdemView(state, 'player')
  const restart = () => { wallet.reset(); setState(newHoldemMatch(shuffledHoldemDeck(randomHoldemSeed()))) }

  return (
    <>
      <p className="xd-hint">{copy.offlineHint}</p>
      <HoldemBoard
        copy={copy}
        view={view}
        onCommand={play}
        wallet={wallet}
        busyText={botTurn ? copy.waitingFor(copy.opponent) : undefined}
        footer={view.phase === 'matchOver' ? (
          <button type="button" className="xd-primary" onClick={restart}>{copy.playAgain}</button>
        ) : undefined}
      />
      <button type="button" className="xd-secondary xd-back" disabled={locked} onClick={onBack}>{copy.back}</button>
    </>
  )
}

function OnlineTable({ copy, onBack, endpoint, wallet, onActive, initialRequest, initialView, finishHint, guardExit }: { copy: HoldemCopy; onBack: () => void; endpoint?: string; wallet: CasiloEscrow; onActive: (active: boolean) => void; initialRequest: CasiloRequest | null; initialView: HoldemView | null; finishHint: string; guardExit: (request: (() => void) | null) => void }) {
  const connection = useRef<CasiloConnection | null>(null)
  const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const [status, setStatus] = useState<CasiloStatus | null>(null)
  const [seat, setSeat] = useState<(Omit<CasiloSeatView, 'view'> & { view: HoldemView }) | null>(null)
  const [problem, setProblem] = useState('')
  const [notice, setNotice] = useState('')
  const [code, setCode] = useState('')
  const [copied, setCopied] = useState(false)

  const previous = useRef<HoldemView | null>(initialView)
  const attempted = useRef<HoldemView | null>(null)
  const [navigationPending, setNavigationPending] = useState(false)
  const leaving = useRef(false)
  const accept = (next: Omit<CasiloSeatView, 'view'> & { view: HoldemView }) => {
    leaving.current = false
    if (wallet.reserveTable(next.matchId, next.view.handNumber)) previous.current = null
    if (next.inheritedHand) {
      // A replacement acknowledges the archived result for room progress, but
      // never inherits the departed occupant's wager, stack or payout.
      wallet.acknowledgeFree(next.view.handNumber)
    } else if (previous.current) {
      if (!wallet.syncHoldem(previous.current, next.view, next.view.you)) { setSeat(next); return }
    } else if (!wallet.syncHoldem(next.view, next.view, next.view.you)) { setSeat(next); return }
    if (next.view.result && next.view.result !== previous.current?.result && !next.inheritedHand && wallet.hasRisk) {
      wallet.settle(next.view.handNumber, next.view.result.awarded[next.view.you])
    }
    if (!next.inheritedHand && !next.view.result && next.view.matchEndReason === 'forfeit') {
      wallet.syncHoldem(next.view, next.view, next.view.you)
    }
    previous.current = next.view
    saveCasiloOnlineRound('holdem', next.code, reconnectToken.current, next.view, wallet.recovery, wallet.startingChips, false, undefined, next.matchId)
    attempted.current = next.view
    setNavigationPending(false)
    if (next.view.phase === 'handOver' || next.view.phase === 'matchOver') {
      connection.current?.acknowledgeSettlement(next.view.handNumber)
    }
    setSeat(next)
  }
  const reconnectToken = useRef(initialRequest?.type === 'join' ? initialRequest.reconnectToken ?? '' : '')
  const locked = useOnlineCasiloRound('holdem', status, wallet, onActive, seat?.view === attempted.current, seat?.view ?? null, navigationPending)

  useEffect(() => () => {
    wallet.reset()
    clearTimeout(copyTimer.current)
    connection.current?.leave()
    connection.current = null
  }, [])

  const errorText = (failure: CasiloFailure): string => {
    const key = failure.code as keyof typeof copy.errors | undefined
    return failure.code === 'round_active' ? finishHint : (key && copy.errors[key]) || copy.errors.connectionLost
  }

  const start = (request: CasiloRequest, recovering = false) => {
    if (!recovering) {
      clearCasiloRoundRecovery('holdem')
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
        // This table only ever runs Hold'em rooms; the protocol also carries Xì dách views.
        if ('yourHole' in next.view) accept({ ...next, view: next.view })
        setNotice('')
      },
      status: (next) => {
        setStatus(next)
        if (next.state !== 'connecting' && typeof next.reconnectToken === 'string') reconnectToken.current = next.reconnectToken
        if (next.state === 'waiting' && next.reconnectToken) {
          saveCasiloOnlineSeat('holdem', next.code, next.reconnectToken, wallet.recovery, next.matchId ?? undefined)
        }
      },
      error: (failure) => { setNotice(errorText(failure)) },
      closed: (failure) => {
        connection.current = null
        setStatus(null)
        setSeat(null)
        setProblem(errorText(failure))
        clearCasiloRoundRecovery('holdem')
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
    // A socket can reply inside this call. Publish the in-flight request first,
    // otherwise batching true -> false leaves only the parent's lock latched.
    flushSync(() => {
      setNavigationPending(true)
      onActive(true)
    })
    current.leave((left) => {
      leaving.current = false
      if (!left) { setNavigationPending(false); onActive(false); return } // Refusal: retain the socket, token and saved hand.
      if (connection.current === current) connection.current = null
      wallet.reset()
      clearCasiloRoundRecovery('holdem')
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
        onCommand={(command) => {
          if (command.type === 'nextHand' && reconnectToken.current) {
            saveCasiloOnlineRound('holdem', seat.code, reconnectToken.current, view, wallet.recovery, wallet.startingChips, undefined, seat.matchId, seat.matchId)
            setNavigationPending(true)
          }
          connection.current?.act(command)
        }}
        wallet={wallet}
        busyText={busyText}
        commandsDisabled={reconnecting || navigationPending}
        footer={over ? (
          <>
            <button type="button" className="xd-primary" disabled={rematchAsked || reconnecting || navigationPending || !opponent?.connected}
              onClick={() => {
                if (reconnectToken.current) saveCasiloOnlineRound('holdem', seat.code, reconnectToken.current, view, wallet.recovery, wallet.startingChips, false, seat.matchId, seat.matchId)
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

export type HoldemTableProps = CasiloWalletProps & {
  text: Copy
  onClose: () => void
  /** WebSocket base override for tests and local rooms. */
  endpoint?: string
  onRoundLockChange?: (active: boolean) => void
}

export function HoldemTable({ text, onClose, endpoint, onRoundLockChange, ...money }: HoldemTableProps) {
  const copy = text.casilo.holdem
  const table = useCasiloCardScreen('holdem', money.wallet, onClose, onRoundLockChange)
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
          <ModeMenu copy={copy} onLocal={() => { clearCasiloRoundRecovery('holdem'); table.setLocked(false); setScreen('local') }} onOnline={() => setScreen('online')} />
        )}
        {screen === 'local' && <LocalTable copy={copy} onBack={() => setScreen('menu')} wallet={wallet} onActive={table.setLocked} />}
        {screen === 'online' && <OnlineTable copy={copy} finishHint={text.casilo.finishRoundHint} onBack={() => setScreen('menu')} endpoint={endpoint} wallet={wallet} onActive={table.setLocked} initialRequest={table.request} guardExit={table.guardExit} initialView={table.recovery?.mode === 'online' ? table.recovery.view as HoldemView ?? null : null} />}
      </div>
    </Sheet>
  )
}

// Re-exported helpers used by the UI tests for readable hand strength labels.
export const holdemUiHelpers = { holdemCategoryRank, holdemPotNow, holdemTurn }
