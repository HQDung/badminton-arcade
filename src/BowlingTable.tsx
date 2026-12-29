// Casilô's ten-pin bowling table. Offline it runs the shared bowling reducer
// with the bot reading only its own redacted view; online it renders the
// server's per-seat redacted views from the versioned Casilô session protocol.
// Every stake comes from App's shared Xu wallet. Table stacks are protocol
// game state, and visible copy comes from the locale dictionary.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  BOWLING_DELIVERIES, BOWLING_PINS, BOWLING_PROFILES, BOWLING_STAKE, BOWLING_START_CHIPS,
  applyBowling, bowlingBotChoice, bowlingOther, bowlingRolls, bowlingView, newBowlingMatch, randomBowlingSeed,
  type BowlingAction, type BowlingCommand, type BowlingDelivery, type BowlingFrameCard, type BowlingLastRoll,
  type BowlingState, type BowlingView,
} from './casiloBowling'
import { connectCasilo, type CasiloConnection, type CasiloFailure, type CasiloSeatView, type CasiloStatus, type CasiloRequest } from './multiplayer/casiloClient'
import { isValidCasiloCode, normalizeCasiloCode } from './multiplayer/casiloProtocol'
import { RoomCodeBox, RoomCodeField } from './RoomSheet'
import { Sheet } from './Sheet'
import type { Copy } from './i18n'
import { useCasiloEscrow, useCasiloStakeEscrow, type CasiloMoney } from './casiloWallet'
import { isolatedCasiloWallet } from './casiloTestWallet'
import './casiloTable.css'

type BowlingCopy = Copy['casilo']['bowling']

const BOT_PAUSE_MS = 650

export type BowlingBoardProps = {
  copy: BowlingCopy
  view: BowlingView
  onCommand: (command: BowlingCommand) => void
  /** Loop text while the bot or the network is thinking. */
  busyText?: string
  commandsDisabled?: boolean
  footer?: ReactNode
}

function ScorecardStrip({ cards, activeFrame, copy }: { cards: BowlingFrameCard[]; activeFrame: number | null; copy: BowlingCopy }) {
  return (
    <ol className="bw-card" aria-label={copy.scorecardAria}>
      {cards.map((card, index) => {
        const frame = index + 1
        const rollsText = card.symbols.length > 0 ? card.symbols.join(' ') : '·'
        const shown = card.cumulative ?? card.total
        const scoreText = shown === null ? '—' : String(shown)
        return (
          <li key={frame} className="bw-frame" data-active={frame === activeFrame || undefined}
            aria-label={copy.frameScoreAria(frame, rollsText, scoreText)}>
            <span className="bw-frame-no" aria-hidden="true">{frame}</span>
            <span className="bw-frame-rolls" aria-hidden="true">{rollsText}</span>
            <span className="bw-frame-score" aria-hidden="true">{scoreText}</span>
          </li>
        )
      })}
    </ol>
  )
}

const rollSummary = (roll: BowlingLastRoll, copy: BowlingCopy): string =>
  roll.strike ? copy.rollStrike
    : roll.spare ? copy.rollSpare
      : roll.pins === 0 ? copy.rollGutter
        : copy.rollPins(roll.pins)

function PinRack({ standing, copy }: { standing: number; copy: BowlingCopy }) {
  // Ten pins in the classic triangle: 1 at the front, then 2, 3 and 4. The pins
  // still up are lit; the rest are down. Only the count is public, so the lit
  // pins fill from the head pin outwards.
  const rows = [1, 2, 3, 4]
  let index = 0
  return (
    <div className="bw-rack" role="img" aria-label={copy.standingPins(standing)}>
      {rows.map((count) => (
        <div key={count} className="bw-rack-row" aria-hidden="true">
          {Array.from({ length: count }, () => {
            const pin = index
            index += 1
            return <span key={pin} className="bw-pin" data-up={pin < standing || undefined} />
          })}
        </div>
      ))}
    </div>
  )
}

export function BowlingBoard({ copy, view, onCommand, busyText, commandsDisabled, footer }: BowlingBoardProps) {
  const other = bowlingOther(view.you)
  const mine = view.you
  const isPlaying = view.phase === 'playing'
  const myTurn = isPlaying && view.turn === mine && view.legal.includes('roll') && !commandsDisabled
  const opponentName = copy.opponent
  const seatName = (seat: 'player' | 'dealer'): string => (seat === mine ? copy.you : opponentName)
  const activeFrame = isPlaying && view.current?.seat === mine ? view.current.frame : null
  const opponentFrame = isPlaying && view.current?.seat === other ? view.current.frame : null
  const standing = view.current && isPlaying ? view.current.standing : view.phase === 'playing' ? BOWLING_PINS : 0
  const canNextGame = view.legal.includes('nextHand') && !commandsDisabled
  const totals = view.totals
  const totalText = (seat: 'player' | 'dealer'): string => {
    const total = totals[seat]
    return total === null ? copy.totalNone : copy.totalLabel(total)
  }

  const outcomeText = (): string => {
    if (view.phase !== 'gameOver' || !view.result) return ''
    if (view.result.winner === null) return copy.gamePush
    return view.result.winner === mine ? copy.gameWon : copy.gameLost
  }
  const statusText = (): string => {
    if (busyText) return busyText
    if (view.phase === 'matchOver') return `${copy.matchOver} — ${view.winner === mine ? copy.youWinMatch : copy.youLoseMatch}`
    if (view.phase === 'gameOver') return outcomeText()
    if (view.turn === mine) return copy.yourTurn
    return copy.waitingFor(opponentName)
  }

  return (
    <section className="bw-board" aria-label={copy.tableAria}>
      <section className="bw-seat bw-opponent" aria-label={copy.seatAria(opponentName)}>
        <header className="bw-seat-head">
          <strong>{opponentName}</strong>
          <span className="bw-total">{totalText(other)}</span>
          <span className="bw-chips">{copy.table(view.chips[other])}</span>
        </header>
        <ScorecardStrip cards={view.frames[other]} activeFrame={opponentFrame} copy={copy} />
      </section>

      <div className="bw-middle">
        <p className="bw-info">
          <span>{copy.gameLabel(view.handNumber)}</span>
          <span className="bw-stake">{copy.stakeLabel(view.stake)}</span>
        </p>
        <div className="bw-lane">
          <PinRack standing={standing} copy={copy} />
          <div className="bw-lane-text">
            {isPlaying && view.current && (
              <p className="bw-frame-line">
                {`${copy.frameLabel(view.current.frame)} · ${seatName(view.current.seat)} · ${copy.standingPins(view.current.standing)}`}
              </p>
            )}
            {view.lastRoll && (
              <p className="bw-last-roll">
                {copy.rollLine(seatName(view.lastRoll.seat), view.lastRoll.frame, view.lastRoll.roll, rollSummary(view.lastRoll, copy))}
              </p>
            )}
          </div>
        </div>
        <p className="bw-status" role="status" aria-live="polite">{statusText()}</p>
        {(view.phase === 'gameOver' || view.phase === 'matchOver') && (
          <div className="bw-result">
            {view.phase === 'gameOver' && view.result && (
              <>
                <strong>{outcomeText()}</strong>
                <span>
                  {view.result.winner === null
                    ? copy.gamePushNote
                    : view.result.winner === mine ? copy.gameWonNote(view.result.stake) : copy.gameLostNote(view.result.stake)}
                </span>
                <span>{`${copy.you}: ${mine === 'player' ? view.result.playerTotal : view.result.dealerTotal} · ${opponentName}: ${other === 'player' ? view.result.playerTotal : view.result.dealerTotal}`}</span>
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

      <section className="bw-seat bw-own" aria-label={copy.seatAria(copy.you)}>
        <header className="bw-seat-head">
          <strong>{copy.you}</strong>
          <span className="bw-total">{totalText(mine)}</span>
          <span className="bw-chips">{copy.table(view.chips[mine])}</span>
        </header>
        <ScorecardStrip cards={view.frames[mine]} activeFrame={activeFrame} copy={copy} />
      </section>

      <div className="bw-actions">
        {myTurn && (
          <div className="bw-deliveries" role="group" aria-label={copy.deliveriesAria}>
            <p className="bw-delivery-label">{copy.deliveryLabel}</p>
            {BOWLING_DELIVERIES.map((delivery: BowlingDelivery) => {
              const profile = BOWLING_PROFILES[delivery]
              return (
                <button key={delivery} type="button" className={`xd-primary bw-delivery bw-${delivery}`}
                  onClick={() => onCommand({ type: 'roll', delivery })}>
                  <span className="bw-delivery-name">{copy.deliveries[delivery]}</span>
                  <span className="bw-delivery-stats">{copy.deliveryStrike(profile.strikeBelow)}</span>
                  <span className="bw-delivery-stats">{copy.deliverySpare(profile.spareBelow)}</span>
                </button>
              )
            })}
          </div>
        )}
        {canNextGame && (
          <button type="button" className="xd-primary bw-next" onClick={() => onCommand({ type: 'nextHand' })}>
            {copy.nextGame}
          </button>
        )}
      </div>
      {footer && <div className="bw-footer">{footer}</div>}

      <details className="bw-help">
        <summary>{copy.rules}</summary>
        <ul>
          <li>{copy.ruleGoal}</li>
          <li>{copy.ruleFrames}</li>
          <li>{copy.ruleScoring}</li>
          <li>
            {copy.ruleDeliveries(
              BOWLING_PROFILES.straight.strikeBelow, BOWLING_PROFILES.straight.spareBelow,
              BOWLING_PROFILES.hook.strikeBelow, BOWLING_PROFILES.hook.spareBelow,
              BOWLING_PROFILES.power.strikeBelow, BOWLING_PROFILES.power.spareBelow,
            )}
          </li>
          <li>{copy.ruleChips(BOWLING_STAKE, BOWLING_START_CHIPS)}</li>
        </ul>
      </details>
    </section>
  )
}

function LocalTable({ copy, onBack, wallet }: { copy: BowlingCopy; onBack: () => void; wallet: CasiloMoney }) {
  const escrow = useCasiloEscrow(wallet)
  const [state, setState] = useState<BowlingState>(() => newBowlingMatch(bowlingRolls(randomBowlingSeed())))
  const view = bowlingView(state, 'player')
  const funds = useCasiloStakeEscrow(view, escrow, BOWLING_STAKE)
  const canPlay = funds.funded
  const canStartNext = escrow.canDebit(BOWLING_STAKE)
  // Between games the human seat asks for the next one; the bot only ever bowls its own turns.
  const botTurn = state.phase === 'playing' && state.turn === 'dealer'

  const applyWithWallet = (current: BowlingState, actor: 'player' | 'dealer', action: BowlingAction): BowlingState => {
    if (action.type === 'nextHand') escrow.syncFixed(bowlingView(current, 'player'))
    const applied = applyBowling(current, actor, action)
    if (!applied.ok) return current
    if (applied.state.handNumber !== current.handNumber
      && !escrow.beginHand(applied.state.handNumber, BOWLING_STAKE)) return current
    escrow.syncFixed(bowlingView(applied.state, 'player'))
    return applied.state
  }

  useEffect(() => {
    if (!botTurn || !canPlay) return
    const timer = setTimeout(() => {
      setState((current) => {
        if (current.phase !== 'playing' || current.turn !== 'dealer') return current
        // The bot receives only its own redacted view, never the secret roll stream.
        const view = bowlingView(current, 'dealer')
        const choice = bowlingBotChoice(view)
        if (!choice) return current
        const action: BowlingAction = choice.type === 'nextHand'
          ? { type: 'nextHand', rolls: bowlingRolls(randomBowlingSeed()) }
          : choice
        return applyWithWallet(current, 'dealer', action)
      })
    }, BOT_PAUSE_MS)
    return () => clearTimeout(timer)
  }, [botTurn, canPlay, escrow, state])

  const play = (command: BowlingCommand) => {
    const action: BowlingAction = command.type === 'nextHand'
      ? { type: 'nextHand', rolls: bowlingRolls(randomBowlingSeed()) }
      : command
    setState((current) => {
      return applyWithWallet(current, 'player', action)
    })
  }
  const restart = () => {
    escrow.syncFixed(view)
    escrow.reset()
    const next = newBowlingMatch(bowlingRolls(randomBowlingSeed()))
    if (!escrow.beginHand(next.handNumber, BOWLING_STAKE)) return
    setState(next)
  }

  // While the bot bowls its frame the human seat waits on it.
  const botThinking = botTurn

  return (
    <>
      <p className="xd-hint">{copy.offlineHint}</p>
      <p className="xd-wallet-line">{copy.wallet(wallet.xu)}</p>
      {(view.phase === 'playing' ? !funds.funded : !canStartNext) && <p className="xd-problem" role="alert">{copy.walletError(BOWLING_STAKE)}</p>}
      <BowlingBoard
        copy={copy}
        view={view}
        onCommand={play}
        busyText={botThinking ? copy.waitingFor(copy.opponent) : undefined}
        commandsDisabled={view.phase === 'playing' ? !canPlay : !canStartNext}
        footer={view.phase === 'matchOver' ? (
          <button type="button" className="xd-primary" disabled={!canStartNext} onClick={restart}>{copy.playAgain}</button>
        ) : undefined}
      />
      <button type="button" className="xd-secondary xd-back" onClick={onBack}>{copy.back}</button>
    </>
  )
}

function OnlineTable({ copy, onBack, endpoint, wallet }: { copy: BowlingCopy; onBack: () => void; endpoint?: string; wallet: CasiloMoney }) {
  const escrow = useCasiloEscrow(wallet)
  const connection = useRef<CasiloConnection | null>(null)
  const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const [status, setStatus] = useState<CasiloStatus | null>(null)
  const [seat, setSeat] = useState<(Omit<CasiloSeatView, 'view'> & { view: BowlingView }) | null>(null)
  const [problem, setProblem] = useState('')
  const [notice, setNotice] = useState('')
  const [code, setCode] = useState('')
  const [copied, setCopied] = useState(false)

  const funds = useCasiloStakeEscrow(seat?.view ?? null, escrow, BOWLING_STAKE, seat?.view.you, seat?.matchId, seat?.view.you)
  const rematch = () => {
    const view = seat?.view
    if (!view) return
    escrow.syncFixed(view, view.you, view.you)
    if (escrow.canDebit(BOWLING_STAKE)) connection.current?.rematch()
  }
  const canStart = funds.funded || escrow.canDebit(BOWLING_STAKE)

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
    if (!escrow.canDebit(BOWLING_STAKE)) {
      setProblem(copy.walletError(BOWLING_STAKE))
      return
    }
    setProblem('')
    setNotice('')
    setSeat(null)
    setCopied(false)
    setStatus({ state: 'connecting' })
    connection.current = connectCasilo(request, {
      view: (next) => {
        // This table only ever runs bowling rooms; the protocol also carries other games' views.
        if ('totals' in next.view && 'frames' in next.view) setSeat({ ...next, view: next.view as BowlingView })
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
          if (isValidCasiloCode(code)) start({ type: 'join', code, game: 'bowling' })
        }}>
          <button type="button" className="xd-primary" onClick={() => start({ type: 'create', game: 'bowling' })}>{copy.createRoom}</button>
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
      <p className="xd-hint">{copy.wallet(wallet.xu)}</p>
      {funds.shortOfStake && <p className="xd-problem" role="alert">{copy.walletError(BOWLING_STAKE)}</p>}
      <BowlingBoard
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

function ModeMenu({ copy, onLocal, onOnline }: { copy: BowlingCopy; onLocal: () => void; onOnline: () => void }) {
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

export type BowlingTableProps = {
  text: Copy
  onClose: () => void
  wallet?: CasiloMoney
  /** WebSocket base override for tests and local rooms. */
  endpoint?: string
}

export function BowlingTable({ text, onClose, endpoint, wallet = isolatedCasiloWallet }: BowlingTableProps) {
  const copy = text.casilo.bowling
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

// Re-exported helpers used by the UI tests for readable score labels.
export const bowlingUiHelpers = { BOWLING_PINS, bowlingOther, rollSummary }
