import { useEffect, useRef, useState } from 'react'
import { CloseIcon } from '../../../icons'
import { Sheet } from '../../../Sheet'
import { encodeAppearance, type Appearance } from '../../../characterAppearance'
import { playerNameKey, profileName } from '../../../cloudSave/schema'
import { readMeta, synchronize } from '../../../cloudSave/client'
import type { RaceParkLobby } from '../../../ParkSession'
import type { Copy } from '../../../i18n'
import { computeKiteSegment, kiteSpeedCue, type GlideSpeedCue } from '../gameplay/raceKite'
import { trackLength } from '../track/grandPrix'
import { raceTickMs } from '../gameplay/raceSimulation'
import { RaceRoomClient, type RaceRoomState } from '../gameplay/raceRoomClient'
import type { OnlineRaceRound } from '../gameplay/onlineRaceRound'
import type { PaceClass } from '../gameplay/raceRules'
import { raceRoomCapacity, type RaceRoomError } from '../gameplay/raceRoomProtocol'

export type RaceInvite = { code: string; ticket: string }

type Props = {
  text: Copy
  appearance?: Appearance
  initialInvite?: RaceInvite
  parkLobby?: RaceParkLobby
  onClose: () => void
  onReward?: (id: string, xu: number) => void
  onRound: (round: OnlineRaceRound | null) => void
}

const paces: PaceClass[] = ['stroll', 'brisk', 'express']

const kiteSegment = computeKiteSegment()
const length = trackLength()

function racerIdentity(appearance?: Appearance) {
  return {
    name: profileName(localStorage.getItem(playerNameKey) ?? '') ?? undefined,
    look: appearance ? encodeAppearance(appearance) : undefined,
  }
}

export function RaceMultiplayerPanel({ text, appearance, initialInvite, parkLobby, onClose, onRound, onReward }: Props) {
  const copy = text.raceOnline
  const clientRef = useRef<RaceRoomClient | null>(null)
  const round = useRef<OnlineRaceRound | null>(null)
  const appearanceRef = useRef(appearance)
  appearanceRef.current = appearance
  const onRoundRef = useRef(onRound)
  const onRewardRef = useRef(onReward)
  onRewardRef.current = onReward
  onRoundRef.current = onRound
  const [token, setToken] = useState<string>()
  const [codeInput, setCodeInput] = useState(initialInvite?.code ?? '')
  const [roomCode, setRoomCode] = useState('')
  const [mySeat, setMySeat] = useState('')
  const [state, setState] = useState<RaceRoomState>()
  const [heldItem, setHeldItem] = useState<{ name: keyof Copy['race']['items']; usable: boolean; charges: number }>()
  const [rank, setRank] = useState(0)
  const [glideCue, setGlideCue] = useState<GlideSpeedCue>('none')
  const [lap, setLap] = useState(1)
  const [connecting, setConnecting] = useState(true)
  const [error, setError] = useState<RaceRoomError>()

  useEffect(() => {
    let disposed = false
    function endRound() {
      if (!round.current) return
      round.current.active = false
      round.current = null
      onRoundRef.current(null)
    }

    const client = new RaceRoomClient({
      onJoined: (code, seat) => {
        setError(undefined)
        setCodeInput(code)
        setRoomCode(code)
        setMySeat(seat)
        setConnecting(false)
      },
      onState: (next, seat) => {
        const player = next.phase === 'running' ? next.cars.find(car => car.id === seat) : undefined
        if (next.result && Object.hasOwn(next.result.rewards, seat)) onRewardRef.current?.(next.result.id, next.result.rewards[seat])
        if (player) {
          const name = player.item
          const usable = (player.itemReadyAt ?? 0) <= next.tick * raceTickMs && player.finishTick === null
          const charges = player.charges ?? 0
          setHeldItem(previous => !name ? undefined
            : previous?.name === name && previous.usable === usable && previous.charges === charges ? previous
            : { name, usable, charges })
          if (round.current?.snapshot.round === next.round) {
            round.current.snapshot = next
          } else {
            endRound()
            const live = {
              active: true, seat, snapshot: next,
              useItem: () => client.useItem(next.round),
              steer: (value: number, now: number) => client.steer(next.round, value, now),
            }
            round.current = live
            setState(next)
            onRoundRef.current(live)
          }
          const pace = next.seats.find(item => item.id === seat)?.pace
          setGlideCue(player.total < 0 || player.finishTick !== null || player.kite
            ? 'none' : kiteSpeedCue(player.total % length, player.speed, pace ?? 'brisk', kiteSegment))
          setRank(next.order.indexOf(seat) + 1)
          setLap(Math.max(1, player.lap + Number(player.finishTick === null)))
        } else {
          if (round.current && next.phase === 'finished') round.current.snapshot = next
          endRound()
          setState(next)
        }
      },
      onReconnecting: () => { setConnecting(true) },
      onError: code => { setError(code); setConnecting(false) },
      onClose: () => {
        endRound()
        setRoomCode('')
        setMySeat('')
        setState(undefined)
        setError('unavailable')
        setConnecting(false)
      },
    })
    clientRef.current = client
    async function start() {
      if (!readMeta()?.profile) await synchronize()
      if (disposed) return
      const meta = readMeta()
      if (!meta?.profile) {
        setError('unavailable')
        setConnecting(false)
        return
      }
      setToken(meta.token)
      if (initialInvite) client.connect({ type: 'race_join', token: meta.token, ...initialInvite, ...racerIdentity(appearanceRef.current) })
      else setConnecting(false)
    }
    void start().catch(() => {
      if (!disposed) { setError('unavailable'); setConnecting(false) }
    })
    return () => {
      disposed = true
      client.leave()
      clientRef.current = null
      endRound()
    }
  }, [initialInvite])

  function enter(create: boolean) {
    if (!token || connecting) return
    setError(undefined)
    setConnecting(true)
    const identity = racerIdentity(appearance)
    clientRef.current?.connect(create ? { type: 'race_create', token, ...identity }
      : { type: 'race_join', token, code: codeInput.trim(), ticket: initialInvite?.code === codeInput ? initialInvite.ticket : undefined, ...identity })
  }

  const event = parkLobby?.event
  const inviteStatus = event?.kind === 'invite' && event.activity === 'race' && !event.player ? copy.inviteSent
    : event?.kind === 'accepted' || event?.kind === 'declined' || event?.kind === 'expired'
      || event?.kind === 'withdrawn' || event?.kind === 'failed' || event?.kind === 'busy'
      ? text.parkOnline.events[event.kind] : undefined
  const me = state?.seats.find(seat => seat.id === mySeat)
  const leave = <button type="button" className="mode-secondary" onClick={onClose}>{copy.leave}</button>
  if (state?.phase === 'running') {
    return <div className="race-hud online-race-hud">
      <div className="race-hudbar">
        <strong>{copy.position(rank, state.cars.length)}</strong>
        <span>{text.race.lap(lap)}</span>
        {connecting && <span role="status">{text.parkOnline.presence.connecting}</span>}
        {heldItem && <button type="button" className="mode-secondary online-race-item" disabled={!heldItem.usable || connecting}
          onClick={() => round.current?.useItem()}>{text.race.items[heldItem.name]} ×{heldItem.charges}</button>}
        <button type="button" className="race-quit gta-sq-btn" aria-label={copy.leave} onClick={onClose}>
          <CloseIcon />
        </button>
      </div>
      {glideCue !== 'none' && <div className="race-pills gta-race-pills">
        <span className="race-pill" data-kind={glideCue === 'ready' ? 'glide-ready' : 'glide-low'} role="status">
          {glideCue === 'ready' ? text.race.glideReady : text.race.glideLow}
        </span>
      </div>}
    </div>
  }

  return <Sheet onClose={onClose} closeLabel={copy.leave} title={roomCode ? copy.room(roomCode) : copy.title}
    className="race-entry-sheet" footer={roomCode ? <div className="room-tabs">{leave}</div> : undefined}>
    {error && <p role="alert">{copy.errors[error]}</p>}
    {connecting && <p role="status">{text.parkOnline.presence.connecting}</p>}
    {!roomCode && <div className="room-live">
      <button type="button" className="primary" disabled={!token || connecting} onClick={() => enter(true)}>{copy.create}</button>
      <label>{copy.code}
        <input autoComplete="off" maxLength={6} value={codeInput}
          onChange={event => setCodeInput(event.target.value.toUpperCase())} />
      </label>
      <button type="button" className="mode-secondary" disabled={!token || connecting || !/^[A-Z0-9]{6}$/.test(codeInput)}
        onClick={() => enter(false)}>{copy.join}</button>
    </div>}
    {roomCode && state?.phase === 'finished' && <>
      <h3>{copy.results}</h3>
      {!!state.result?.rewards[mySeat] && <p>{copy.reward(state.result.rewards[mySeat])}</p>}
      <ol>
        {state.order.map(id => {
          const car = state.cars.find(item => item.id === id)
          return <li key={id}>{id === mySeat ? copy.you : state.seats.find(item => item.id === id)?.name ?? (car?.bot ? copy.bot : copy.seat(state.seats.findIndex(item => item.id === id) + 1))}</li>
        })}
      </ol>
      <button type="button" className="primary" disabled={connecting} onClick={() => clientRef.current?.rematch()}>{text.race.playAgain}</button>
    </>}
    {roomCode && state && (state.phase === 'lobby' || state.phase === 'countdown') && <>
      <p role="status">{state.phase === 'countdown' ? copy.starts(Math.ceil(state.countdownMs / 1000)) : copy.players(state.seats.length, raceRoomCapacity)}</p>
      {!!state.reservedSeats && <p role="status">{copy.waitingForInvite}</p>}
      <ol>
        {state.seats.map((seat, index) => <li key={seat.id}>
          {seat.id === mySeat ? copy.you : seat.name ?? copy.seat(index + 1)} · {text.race.paces[seat.pace]} · {seat.connected ? seat.ready ? copy.ready : copy.waiting : copy.disconnected}
        </li>)}
      </ol>
      <div className="room-tabs">
        {paces.map(pace => <button key={pace} type="button" aria-pressed={me?.pace === pace}
          disabled={state.phase !== 'lobby'} onClick={() => clientRef.current?.selectCar(pace)}>{text.race.paces[pace]}</button>)}
      </div>
      {parkLobby && state.phase === 'lobby' && state.seats.length + (state.reservedSeats ?? 0) < raceRoomCapacity && !connecting && <div>
        {parkLobby.friends.map(friend => <button type="button" key={friend.playerId} className="mode-secondary"
          onClick={() => parkLobby.invite(friend.playerId, roomCode)}>{copy.inviteFriend(friend.name)}</button>)}
        {inviteStatus && <p role="status">{inviteStatus}</p>}
      </div>}
      <button type="button" className="primary" disabled={!me || state.phase !== 'lobby' || connecting || !!state.reservedSeats}
        onClick={() => clientRef.current?.setReady(!me?.ready)}>{me?.ready ? copy.unready : copy.ready}</button>
    </>}
  </Sheet>
}
