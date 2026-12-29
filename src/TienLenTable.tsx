// Casilô's Tiến lên miền Nam table. Offline it runs the shared Tiến lên
// reducer with the bot reading only its own redacted view; online it renders
// the server's per-seat redacted views from the versioned Casilô session
// protocol. The shared wallet is debited per hand and settled only once.
// Every visible string comes from the locale dictionary.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import {
  TIEN_LEN_STAKE, TIEN_LEN_START_CHIPS,
  applyTienLen, classifyTienLen, newTienLenMatch, randomTienLenSeed, shuffledTienLenDeck,
  tienLenBeats, tienLenBotChoice, tienLenCardId, tienLenHasOpeningCard, tienLenLegalPlays, tienLenOther,
  tienLenRankLabel, tienLenSuitRed, tienLenSuitSymbol, tienLenTurn, tienLenView,
  type TienLenAction, type TienLenCard, type TienLenCommand, type TienLenState,
  type TienLenView,
} from './casiloTienLen'
import { connectCasilo, type CasiloConnection, type CasiloFailure, type CasiloSeatView, type CasiloStatus, type CasiloRequest } from './multiplayer/casiloClient'
import { isValidCasiloCode, normalizeCasiloCode } from './multiplayer/casiloProtocol'
import { RoomCodeBox, RoomCodeField } from './RoomSheet'
import { Sheet } from './Sheet'
import type { Copy } from './i18n'
import { type CasiloEscrow, type CasiloWalletProps } from './casiloWallet'
import { clearCasiloRoundRecovery, saveCasiloOnlineRound, saveCasiloOnlineSeat } from './casiloResume'
import { useCasiloCardScreen, useLocalCasiloRound, useOnlineCasiloRound } from './useCasiloRound'
import './casiloTable.css'

type TienLenCopy = Copy['casilo']['tienLen']

const BOT_PAUSE_MS = 650

function TienLenCardFace({ card, copy }: { card: TienLenCard; copy: TienLenCopy }) {
  const label = tienLenRankLabel(card.rank)
  const suit = copy.cardSuits[card.suit] ?? ''
  return (
    <span className="tl-card" role="img" aria-label={copy.cardAria(label, suit)} data-red={tienLenSuitRed(card.suit) || undefined}>
      <span className="tl-rank" aria-hidden="true">{label}</span>
      <span className="tl-suit" aria-hidden="true">{tienLenSuitSymbol(card.suit)}</span>
    </span>
  )
}

export type TienLenBoardProps = {
  copy: TienLenCopy
  view: TienLenView
  onCommand: (command: TienLenCommand) => void
  /** Loop text while the bot or the network is thinking. */
  busyText?: string
  commandsDisabled?: boolean
  wallet?: CasiloEscrow
  footer?: ReactNode
}

export function TienLenBoard({ copy, view, onCommand, busyText, commandsDisabled, wallet, footer }: TienLenBoardProps) {
  const [picked, setPicked] = useState<Set<number>>(() => new Set())
  const other = tienLenOther(view.you)
  const mine = view.you
  const opponentName = copy.opponent
  const isPlaying = view.phase === 'playing'
  const fundsLocked = Boolean(wallet && !wallet.entered(view.handNumber) && !wallet.canDebit(TIEN_LEN_STAKE))
  const myTurn = view.turn === mine && isPlaying && !commandsDisabled && !fundsLocked
  const opened = view.phase === 'handOver' || view.phase === 'matchOver'
  const selectionKey = `${view.handNumber}:${view.yourHand.length}:${view.trick?.by ?? '-'}:${view.trick?.high ?? '-'}:${view.trick?.length ?? '-'}:${view.phase}`

  // Any change in the public position clears the selection: a card that left the
  // hand, a new trick or a settled hand can never leave a stale selection behind.
  useEffect(() => { setPicked(new Set()) }, [selectionKey])

  const selectedCards = useMemo(
    () => view.yourHand.filter((card) => picked.has(tienLenCardId(card))),
    [view.yourHand, picked],
  )
  const combo = selectedCards.length > 0 ? classifyTienLen(selectedCards) : null
  const comboLegal = combo !== null
    && (!view.opening || tienLenHasOpeningCard(selectedCards))
    && (!view.trick || tienLenBeats(combo, view.trick))
  const canPlay = myTurn && comboLegal && view.legal.includes('play')
  const canPass = myTurn && view.legal.includes('pass')
  const canNext = view.legal.includes('nextHand') && !commandsDisabled && !fundsLocked
  const rejectedSelection = selectedCards.length > 0 && (!combo || !comboLegal)

  const toggle = (card: TienLenCard) => {
    if (!myTurn) return
    const id = tienLenCardId(card)
    setPicked((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }
  const submitPlay = () => {
    if (!canPlay) return
    onCommand({ type: 'play', cards: selectedCards.map((card) => ({ rank: card.rank, suit: card.suit })) })
    setPicked(new Set())
  }
  const hint = () => {
    if (!myTurn) return
    // The hint comes from the same legal-play search the bot uses, read from this view.
    const plays = tienLenLegalPlays(view.yourHand, view.trick, view.opening)
    if (plays.length === 0) { setPicked(new Set()); return }
    const weakest = plays[0]!
    setPicked(new Set(weakest.cards.map(tienLenCardId)))
  }

  // Once the hand is settled the opponent's remaining cards are shown face-up.
  const revealedOther = view.reveal ? view.reveal[other] : null

  const statusText = (): string => {
    if (busyText) return busyText
    if (view.phase === 'matchOver') return `${copy.matchOver} — ${view.winner === mine ? copy.youWinMatch : copy.youLoseMatch}`
    if (view.phase === 'handOver') return view.result?.winner === mine ? copy.handWon : copy.handLost
    if (view.turn === mine) return copy.yourTurn
    return copy.waitingFor(opponentName)
  }
  const trickKind = view.trick ? (copy.kinds[view.trick.kind] ?? '') : ''

  return (
    <section className="tl-board" aria-label={copy.tableAria}>
      <section className="tl-seat tl-opponent" aria-label={copy.seatAria(opponentName)}>
        <header className="tl-seat-head">
          <strong>{opponentName}</strong>
          <span className="tl-badge">{copy.cardsLeft(view.opponentCards)}</span>
          <span className="tl-chips">{copy.table(view.chips[other])}</span>
        </header>
        <div className="tl-backs" aria-label={revealedOther ? copy.cardsLeft(revealedOther.length) : copy.hiddenCards(view.opponentCards)}>
          {revealedOther
            ? revealedOther.map((card, index) => <TienLenCardFace key={index} card={card} copy={copy} />)
            : Array.from({ length: view.opponentCards }, (_, index) => (
              <span key={index} className="tl-card tl-back" aria-hidden="true" />
            ))}
        </div>
      </section>

      <div className="tl-middle">
        <p className="tl-info">
          <span>{copy.handLabel(view.handNumber)}</span>
          <span className="tl-stake">{copy.stakeLabel(view.stake)}</span>
        </p>
        <div className="tl-trick" role="group" aria-label={copy.trickLabel}>
          {view.trick ? (
            <>
              <p className="tl-trick-label">
                {trickKind} · {copy.trickFrom(view.trick.by === mine ? copy.you : opponentName)}
              </p>
              {view.trick.cards.map((card, index) => <TienLenCardFace key={index} card={card} copy={copy} />)}
            </>
          ) : (
            <p className="tl-trick-empty">{isPlaying ? copy.newTrick : copy.revealNote}</p>
          )}
        </div>
        {view.opening && isPlaying && <p className="tl-hint-line">{copy.openingHint}</p>}
        <p className="tl-status" role="status" aria-live="polite">{statusText()}</p>
        {fundsLocked && <p className="xd-problem" role="alert">{copy.walletError(TIEN_LEN_STAKE)}</p>}
        {opened && (
          <div className="tl-result">
            {view.phase === 'handOver' && view.result && (
              <>
                <strong>{view.result.winner === mine ? copy.handWon : copy.handLost}</strong>
                <span>
                  {view.result.winner === mine
                    ? copy.handWonNote(view.result.stake)
                    : copy.handLostNote(view.result.stake)}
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

      <section className="tl-seat tl-own" aria-label={copy.seatAria(copy.you)}>
        <header className="tl-seat-head">
          <strong>{copy.you}</strong>
          {view.opening && isPlaying && <span className="tl-badge">{copy.openingBadge}</span>}
          <span className="tl-chips">{copy.table(view.chips[mine])}</span>
        </header>
        <div className="tl-own-hand" role="group" aria-label={copy.yourHand}>
          {view.yourHand.map((card) => {
            const id = tienLenCardId(card)
            const label = tienLenRankLabel(card.rank)
            const suit = copy.cardSuits[card.suit] ?? ''
            return (
              <button
                key={id}
                type="button"
                className="tl-hand-card"
                data-red={tienLenSuitRed(card.suit) || undefined}
                aria-label={copy.cardAria(label, suit)}
                aria-pressed={picked.has(id)}
                disabled={!myTurn}
                onClick={() => toggle(card)}
              >
                <span className="tl-rank" aria-hidden="true">{label}</span>
                <span className="tl-suit" aria-hidden="true">{tienLenSuitSymbol(card.suit)}</span>
              </button>
            )
          })}
        </div>
      </section>

      <div className="tl-actions">
        {myTurn && view.legal.includes('play') && (
          <button type="button" className="xd-primary tl-play" disabled={!canPlay} onClick={submitPlay}>
            {copy.playLabel}
          </button>
        )}
        {canPass && (
          <button type="button" className="xd-secondary tl-pass" onClick={() => { onCommand({ type: 'pass' }); setPicked(new Set()) }}>
            {copy.passLabel}
          </button>
        )}
        {myTurn && view.legal.includes('play') && (
          <>
            <button type="button" className="xd-secondary tl-hint" onClick={hint}>{copy.hintLabel}</button>
            <button type="button" className="xd-secondary tl-clear" disabled={picked.size === 0} onClick={() => setPicked(new Set())}>
              {copy.clearLabel}
            </button>
          </>
        )}
        {canNext && (
          <button type="button" className="xd-primary tl-next" onClick={() => onCommand({ type: 'nextHand' })}>
            {copy.nextHand}
          </button>
        )}
      </div>
      {rejectedSelection && myTurn && <p className="xd-problem" role="alert">{copy.illegalSelection}</p>}
      {footer && <div className="tl-footer">{footer}</div>}

      <details className="tl-help">
        <summary>{copy.rules}</summary>
        <ul>
          <li>{copy.ruleGoal}</li>
          <li>{copy.ruleOrder}</li>
          <li>{copy.ruleCombos}</li>
          <li>{copy.ruleBeating}</li>
          <li>{copy.rulePass}</li>
          <li>{copy.ruleOpening}</li>
          <li>{copy.ruleChips(TIEN_LEN_STAKE, TIEN_LEN_START_CHIPS)}</li>
        </ul>
      </details>
    </section>
  )
}

function LocalTable({ copy, onBack, wallet, onActive }: { copy: TienLenCopy; onBack: () => void; wallet: CasiloEscrow; onActive: (active: boolean) => void }) {
  const [state, setState, locked] = useLocalCasiloRound('tien-len', () => newTienLenMatch(shuffledTienLenDeck(randomTienLenSeed())), wallet, onActive)
  // The opening deal already commits this hand, before its first play.
  useEffect(() => {
    if (state.phase === 'playing' && !wallet.entered(state.handNumber)) wallet.beginHand(state.handNumber, TIEN_LEN_STAKE)
  }, [state.phase, state.handNumber, wallet])
  useEffect(() => () => wallet.reset(), [wallet])
  const advance = (actor: 'player' | 'dealer', action: TienLenAction): void => {
    if (!wallet.beginHand(state.handNumber, TIEN_LEN_STAKE)) return
    const applied = applyTienLen(state, actor, action)
    if (!applied.ok) return
    if (applied.state.result) wallet.settle(applied.state.handNumber, applied.state.result.winner === 'player' ? applied.state.result.stake * 2 : 0)
    setState(applied.state)
  }
  const actor = tienLenTurn(state)
  const botTurn = actor === 'dealer'
  const fundsLocked = !wallet.entered(state.handNumber) && !wallet.canDebit(TIEN_LEN_STAKE)

  useEffect(() => {
    if (!botTurn || state.phase === 'matchOver' || fundsLocked) return
    const timer = setTimeout(() => {
      if (tienLenTurn(state) !== 'dealer') return
      if (!wallet.canDebit(TIEN_LEN_STAKE) && !wallet.entered(state.handNumber)) return
      // The bot receives only its own redacted view, never the player's hand or the shoe.
      const choice = tienLenBotChoice(tienLenView(state, 'dealer'))
      if (!choice) return
      const action: TienLenAction = choice.type === 'nextHand'
        ? { type: 'nextHand', deck: shuffledTienLenDeck(randomTienLenSeed()) }
        : choice
      advance('dealer', action)
    }, BOT_PAUSE_MS)
    return () => clearTimeout(timer)
  }, [botTurn, state, fundsLocked, wallet])

  const play = (command: TienLenCommand) => {
    const action: TienLenAction = command.type === 'nextHand'
      ? { type: 'nextHand', deck: shuffledTienLenDeck(randomTienLenSeed()) }
      : command
    advance('player', action)
  }
  const view = tienLenView(state, 'player')
  const restart = () => { wallet.reset(); setState(newTienLenMatch(shuffledTienLenDeck(randomTienLenSeed()))) }

  return (
    <>
      <p className="xd-hint">{copy.offlineHint}</p>
      <TienLenBoard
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

function OnlineTable({ copy, onBack, endpoint, wallet, onActive, initialRequest, initialView, finishHint, guardExit }: { copy: TienLenCopy; onBack: () => void; endpoint?: string; wallet: CasiloEscrow; onActive: (active: boolean) => void; initialRequest: CasiloRequest | null; initialView: TienLenView | null; finishHint: string; guardExit: (request: (() => void) | null) => void }) {
  const connection = useRef<CasiloConnection | null>(null)
  const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const [status, setStatus] = useState<CasiloStatus | null>(null)
  const [seat, setSeat] = useState<(Omit<CasiloSeatView, 'view'> & { view: TienLenView }) | null>(null)
  const [problem, setProblem] = useState('')
  const [notice, setNotice] = useState('')
  const [code, setCode] = useState('')
  const [copied, setCopied] = useState(false)
  const previous = useRef<TienLenView | null>(initialView)
  const attempted = useRef<TienLenView | null>(null)
  const [navigationPending, setNavigationPending] = useState(false)
  const leaving = useRef(false)
  const accept = (next: Omit<CasiloSeatView, 'view'> & { view: TienLenView }) => {
    leaving.current = false
    wallet.reserveTable(next.matchId, next.view.handNumber)
    if (next.inheritedHand) {
      // The replacement's receipt is free; the former occupant owns its wager.
      wallet.acknowledgeFree(next.view.handNumber)
    } else if (!next.view.result && !next.view.matchEndReason && !wallet.entered(next.view.handNumber)) {
      if (!wallet.beginHand(next.view.handNumber, TIEN_LEN_STAKE)) { setSeat(next); return }
    }
    if (!next.inheritedHand && (next.view.result || next.view.matchEndReason === 'forfeit')) wallet.syncFixed(next.view)
    previous.current = next.view
    saveCasiloOnlineRound('tien-len', next.code, reconnectToken.current, next.view, wallet.recovery, undefined, false, undefined, next.matchId)
    attempted.current = next.view
    setNavigationPending(false)
    if (next.view.phase === 'handOver' || next.view.phase === 'matchOver') {
      connection.current?.acknowledgeSettlement(next.view.handNumber)
    }
    setSeat(next)
  }
  const reconnectToken = useRef(initialRequest?.type === 'join' ? initialRequest.reconnectToken ?? '' : '')
  const locked = useOnlineCasiloRound('tien-len', status, wallet, onActive, seat?.view === attempted.current, seat?.view ?? null, navigationPending)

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
      clearCasiloRoundRecovery('tien-len')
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
        // This table only ever runs Tiến lên rooms; the protocol also carries other games' views.
        if ('trick' in next.view && 'yourHand' in next.view) accept({ ...next, view: next.view as TienLenView })
        setNotice('')
      },
      status: (next) => {
        setStatus(next)
        if (next.state !== 'connecting' && typeof next.reconnectToken === 'string') reconnectToken.current = next.reconnectToken
        if (next.state === 'waiting' && next.reconnectToken) {
          saveCasiloOnlineSeat('tien-len', next.code, next.reconnectToken, wallet.recovery, next.matchId ?? undefined)
        }
      },
      error: (failure) => { setNotice(errorText(failure)) },
      closed: (failure) => {
        connection.current = null
        setStatus(null)
        setSeat(null)
        setProblem(errorText(failure))
        clearCasiloRoundRecovery('tien-len')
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
      clearCasiloRoundRecovery('tien-len')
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
          if (isValidCasiloCode(code)) start({ type: 'join', code, game: 'tien-len' })
        }}>
          <button type="button" className="xd-primary" onClick={() => start({ type: 'create', game: 'tien-len' })}>{copy.createRoom}</button>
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
      <TienLenBoard
        copy={copy}
        view={view}
        onCommand={(command) => {
          if (command.type !== 'nextHand' && !wallet.beginHand(view.handNumber, TIEN_LEN_STAKE)) return
          if (command.type === 'nextHand' && reconnectToken.current) {
            saveCasiloOnlineRound('tien-len', seat.code, reconnectToken.current, view, wallet.recovery, undefined, false, seat.matchId, seat.matchId)
            setNavigationPending(true)
          }
          connection.current?.act(command)
        }}
        busyText={busyText}
        wallet={wallet}
        commandsDisabled={reconnecting || navigationPending}
        footer={over ? (
          <>
            <button type="button" className="xd-primary" disabled={rematchAsked || reconnecting || navigationPending || !opponent?.connected}
              onClick={() => {
                if (reconnectToken.current) saveCasiloOnlineRound('tien-len', seat.code, reconnectToken.current, view, wallet.recovery, undefined, false, seat.matchId, seat.matchId)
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

function ModeMenu({ copy, onLocal, onOnline }: { copy: TienLenCopy; onLocal: () => void; onOnline: () => void }) {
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

export type TienLenTableProps = CasiloWalletProps & {
  text: Copy
  onClose: () => void
  /** WebSocket base override for tests and local rooms. */
  endpoint?: string
  onRoundLockChange?: (active: boolean) => void
}

export function TienLenTable({ text, onClose, endpoint, onRoundLockChange, ...money }: TienLenTableProps) {
  const copy = text.casilo.tienLen
  const table = useCasiloCardScreen('tien-len', money.wallet, onClose, onRoundLockChange)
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
          <ModeMenu copy={copy} onLocal={() => { clearCasiloRoundRecovery('tien-len'); table.setLocked(false); setScreen('local') }} onOnline={() => setScreen('online')} />
        )}
        {screen === 'local' && <LocalTable copy={copy} onBack={() => setScreen('menu')} wallet={wallet} onActive={table.setLocked} />}
        {screen === 'online' && <OnlineTable copy={copy} finishHint={text.casilo.finishRoundHint} onBack={() => setScreen('menu')} endpoint={endpoint} wallet={wallet} onActive={table.setLocked} initialRequest={table.request} guardExit={table.guardExit} initialView={table.recovery?.mode === 'online' ? table.recovery.view as TienLenView ?? null : null} />}
      </div>
    </Sheet>
  )
}

// Re-exported helpers used by the UI tests for readable card labels.
export const tienLenUiHelpers = { tienLenRankLabel, tienLenSuitSymbol, tienLenOther, tienLenBotChoice }
