// Casilô's Tiến lên miền Nam table. Offline it runs the shared Tiến lên
// reducer with the bot reading only its own redacted view; online it renders
// the server's per-seat redacted views from the versioned Casilô session
// protocol. Play chips live only inside a match: no saved balance, no Xu
// change. Every visible string comes from the locale dictionary.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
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
import type { Copy } from './i18n'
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
  footer?: ReactNode
}

export function TienLenBoard({ copy, view, onCommand, busyText, commandsDisabled, footer }: TienLenBoardProps) {
  const [picked, setPicked] = useState<Set<number>>(() => new Set())
  const other = tienLenOther(view.you)
  const mine = view.you
  const opponentName = copy.opponent
  const isPlaying = view.phase === 'playing'
  const myTurn = view.turn === mine && isPlaying && !commandsDisabled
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
  const canNext = view.legal.includes('nextHand') && !commandsDisabled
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
          <span className="tl-chips">{copy.chips(view.chips[other])}</span>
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
          <span className="tl-chips">{copy.chips(view.chips[mine])}</span>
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

function LocalTable({ copy, onBack }: { copy: TienLenCopy; onBack: () => void }) {
  const [state, setState] = useState<TienLenState>(() => newTienLenMatch(shuffledTienLenDeck(randomTienLenSeed())))
  const actor = tienLenTurn(state)
  const botTurn = actor === 'dealer'

  useEffect(() => {
    if (!botTurn) return
    const timer = setTimeout(() => {
      setState((current) => {
        if (tienLenTurn(current) !== 'dealer') return current
        // The bot receives only its own redacted view, never the player's hand or the shoe.
        const view = tienLenView(current, 'dealer')
        const choice = tienLenBotChoice(view)
        if (!choice) return current
        const action: TienLenAction = choice.type === 'nextHand'
          ? { type: 'nextHand', deck: shuffledTienLenDeck(randomTienLenSeed()) }
          : choice
        const applied = applyTienLen(current, 'dealer', action)
        return applied.ok ? applied.state : current
      })
    }, BOT_PAUSE_MS)
    return () => clearTimeout(timer)
  }, [botTurn, state])

  const play = (command: TienLenCommand) => {
    const action: TienLenAction = command.type === 'nextHand'
      ? { type: 'nextHand', deck: shuffledTienLenDeck(randomTienLenSeed()) }
      : command
    setState((current) => {
      const applied = applyTienLen(current, 'player', action)
      return applied.ok ? applied.state : current
    })
  }
  const view = tienLenView(state, 'player')
  const restart = () => setState(newTienLenMatch(shuffledTienLenDeck(randomTienLenSeed())))

  return (
    <>
      <p className="xd-hint">{copy.offlineHint}</p>
      <TienLenBoard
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

function OnlineTable({ copy, onBack, endpoint }: { copy: TienLenCopy; onBack: () => void; endpoint?: string }) {
  const connection = useRef<CasiloConnection | null>(null)
  const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const [status, setStatus] = useState<CasiloStatus | null>(null)
  const [seat, setSeat] = useState<(Omit<CasiloSeatView, 'view'> & { view: TienLenView }) | null>(null)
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
        // This table only ever runs Tiến lên rooms; the protocol also carries other games' views.
        if ('trick' in next.view && 'yourHand' in next.view) setSeat({ ...next, view: next.view as TienLenView })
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
      <TienLenBoard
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

export type TienLenTableProps = {
  text: Copy
  onClose: () => void
  /** WebSocket base override for tests and local rooms. */
  endpoint?: string
}

export function TienLenTable({ text, onClose, endpoint }: TienLenTableProps) {
  const copy = text.casilo.tienLen
  const dialog = useRef<HTMLDialogElement>(null)
  const [screen, setScreen] = useState<'menu' | 'local' | 'online'>('menu')

  useEffect(() => {
    const panel = dialog.current!
    panel.showModal()
    return () => panel.close()
  }, [])

  return (
    <dialog ref={dialog} className="casilo-table-dialog tien-len-dialog" aria-labelledby="tien-len-title"
      onCancel={(event) => { event.preventDefault(); onClose() }}>
      <header className="xd-header">
        <div>
          <p>{copy.kicker}</p>
          <h2 id="tien-len-title">{copy.title}</h2>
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

// Re-exported helpers used by the UI tests for readable card labels.
export const tienLenUiHelpers = { tienLenRankLabel, tienLenSuitSymbol, tienLenOther, tienLenBotChoice }
