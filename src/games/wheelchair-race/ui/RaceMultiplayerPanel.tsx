import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { RaceItemIcon } from '../../../actionIcons'
import { RaceSpeedLines } from './RaceSpeedLines'
import { GtaRaceRadar } from '../../../GtaRadar'
import { CheckIcon, CloseIcon, WindIcon } from '../../../icons'
import { Sheet } from '../../../Sheet'
import { encodeAppearance, type Appearance } from '../../../characterAppearance'
import { playerNameKey, profileName } from '../../../cloudSave/schema'
import { readMeta, synchronize } from '../../../cloudSave/client'
import type { RaceParkLobby } from '../../../ParkSession'
import type { Copy } from '../../../i18n'
import { computeKiteSegment, kiteSpeedCue, type GlideSpeedCue } from '../gameplay/raceKite'
import { formatRaceClock, trackLength } from '../track/grandPrix'
import { RACE_TRACK_IDS, trackPathFor, type RaceTrackId } from '../track/tracks'
import { raceTickMs } from '../gameplay/raceSimulation'
import { RaceRoomClient, type RaceRoomState } from '../gameplay/raceRoomClient'
import { onlineItemUsed, raceRenderOrder, type OnlineRaceRound } from '../gameplay/onlineRaceRound'
import { RACE_JUMP_TUNING } from '../gameplay/raceTuning'
import { XU_SPEED_CAP, type PaceClass, type RaceItemId } from '../gameplay/raceRules'
import { RACE_EMOTES, raceRoomCapacity, type RaceRoomError } from '../gameplay/raceRoomProtocol'

export type RaceInvite = { code: string; ticket: string }

type Props = {
  text: Copy
  appearance?: Appearance
  initialInvite?: RaceInvite
  parkLobby?: RaceParkLobby
  onClose: () => void
  onReward?: (id: string, xu: number) => void
  onRound: (round: OnlineRaceRound | null) => void
  onDrift?: (down: boolean) => void
  onDriftCancel?: () => void
}

const paces: PaceClass[] = ['stroll', 'brisk', 'express']
const lapOptions = [1, 2, 3] as const
const xuArc = 2 * Math.PI * 46 * 0.75

const cityKiteSegment = computeKiteSegment(trackPathFor('city'))
const skyKiteSegment = computeKiteSegment(trackPathFor('skySerpent'))
const cityLength = trackLength(trackPathFor('city'))
const skyLength = trackLength(trackPathFor('skySerpent'))

function racerIdentity(appearance?: Appearance) {
  return {
    name: profileName(localStorage.getItem(playerNameKey) ?? '') ?? undefined,
    look: appearance ? encodeAppearance(appearance) : undefined,
  }
}

function sameLobbyView(a: RaceRoomState | undefined, b: RaceRoomState): boolean {
  if (!a || a.round !== b.round || a.phase !== b.phase || a.trackId !== b.trackId || a.laps !== b.laps
    || a.pace !== b.pace || a.reservedSeats !== b.reservedSeats || a.result?.id !== b.result?.id) return false
  if (a.phase === 'countdown' && Math.ceil(a.countdownMs / 1000) !== Math.ceil(b.countdownMs / 1000)) return false
  if (a.seats.length !== b.seats.length) return false
  for (let i = 0; i < a.seats.length; i++) {
    const sa = a.seats[i], sb = b.seats[i]
    if (sa.id !== sb.id || sa.ready !== sb.ready || sa.connected !== sb.connected
      || sa.pace !== sb.pace || sa.emote !== sb.emote || sa.name !== sb.name) return false
  }
  return true
}

const MemoRaceRadar = memo(GtaRaceRadar)

type OnlineRaceHudProps = {
  state: RaceRoomState
  mySeat: string
  activeTrack: RaceTrackId
  activeLaps: number
  activeLength: number
  rank: number
  lap: number
  glideCue: GlideSpeedCue
  heldItem?: { name: RaceItemId; usable: boolean; charges: number }
  connecting: boolean
  itemUsedCue: boolean
  text: Copy
  onClose: () => void
  onUseItem: () => void
  onDrift?: (down: boolean) => void
  onDriftCancel?: () => void
}

const OnlineRaceHud = memo(function OnlineRaceHud({
  state,
  mySeat,
  activeTrack,
  activeLaps,
  activeLength,
  rank,
  lap,
  glideCue,
  heldItem,
  connecting,
  itemUsedCue,
  text,
  onClose,
  onUseItem,
  onDrift,
  onDriftCancel,
}: OnlineRaceHudProps) {
  const driftPointerRef = useRef<number | null>(null)
  const cancelHeldDrift = useCallback(() => {
    if (driftPointerRef.current === null) return
    driftPointerRef.current = null
    if (onDriftCancel) onDriftCancel()
    else onDrift?.(false)
  }, [onDrift, onDriftCancel])
  useEffect(() => {
    if (state.phase !== 'running') return
    const onBlur = () => {
      driftPointerRef.current = null
      if (onDriftCancel) onDriftCancel()
      else onDrift?.(false)
    }
    const onVisibility = () => {
      if (document.hidden) onBlur()
    }
    window.addEventListener('blur', onBlur)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('blur', onBlur)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [state.phase, onDrift, onDriftCancel])
  const copy = text.raceOnline
  const radarProgress = useMemo(() => {
    const order = raceRenderOrder(state, mySeat)
    return order.map(index => Math.max(0, state.cars[index]?.total ?? 0) / (activeLength * activeLaps))
  }, [state, mySeat, activeLength, activeLaps])
  const liveClock = formatRaceClock((state.tick * raceTickMs) / 1000)
  const myCar = state.cars.find(car => car.id === mySeat)
  const xuPips = myCar?.xuCount === undefined ? undefined : Math.min(XU_SPEED_CAP, Math.max(0, myCar.xuCount))
  const driftLevel = myCar?.carveLevel ?? 0
  const releasedLevel = myCar?.driftReleaseLevel ?? 0
  const driftReleased = releasedLevel > 0 && state.tick - (myCar?.driftReleaseTick ?? 0) < 22
  const trickOpen = !!myCar?.jump?.active && myCar.jump.trickAt < 0 && myCar.jump.elapsed <= RACE_JUMP_TUNING.inputWindowSec

  return (
    <div className="race-hud gta-race-hud online-race-hud" aria-label={copy.position(rank, state.cars.length)}>
      {state.phase === 'running' && myCar && myCar.finishTick === null && (
        <RaceSpeedLines speed={myCar.speed} boost={Boolean(myCar.boost)} />
      )}
      <div className="gta-race-tl">
        <MemoRaceRadar
          progress={radarProgress}
          laps={activeLaps}
          total={state.cars.length}
          playerColor="#cbe86b"
          text={text}
          trackId={activeTrack}
        />
        <button type="button" className="race-quit gta-sq-btn" aria-label={copy.leave} title={copy.leave} onClick={onClose}>
          <CloseIcon />
        </button>
      </div>

      <div className="gta-race-telem">
        <div className="gta-race-pos" aria-hidden="true">
          <strong style={{ color: '#cbe86b' }}>{rank}</strong>
          <span>/{state.cars.length}</span>
        </div>
        <div className="gta-race-clock">
          <span className="gta-race-lap">{text.race.lap(lap, activeLaps)}</span>
          <span className="gta-race-time">{liveClock}</span>
        </div>
        {connecting && <span className="race-pill" data-kind="connecting" role="status">{text.parkOnline.presence.connecting}</span>}
      </div>

      {(itemUsedCue || glideCue !== 'none' || myCar?.drafting || trickOpen || driftLevel > 0 || driftReleased) && (
        <div className="race-pills gta-race-pills">
          {driftLevel > 0 && <span className="race-pill" data-kind="drift" data-tier={driftLevel}>{text.race.driftLevel(driftLevel)}</span>}
          {driftReleased && <span className="race-pill" data-kind="callout">{text.race.driftBoost(releasedLevel)}</span>}
          {itemUsedCue && <span className="race-pill" data-kind="callout">{text.race.itemUsed}</span>}
          {glideCue !== 'none' && (
            <span className="race-pill" data-kind={glideCue === 'ready' ? 'glide-ready' : 'glide-low'} role="status">
              {glideCue === 'ready' ? text.race.glideReady : text.race.glideLow}
            </span>
          )}
          {myCar?.drafting && (
            <span className="race-pill race-draft-cue" data-kind="draft"><WindIcon />{text.race.drafting}</span>
          )}
          {trickOpen && <span className="race-pill" data-kind="trick">{text.race.trickPrompt}</span>}
        </div>
      )}

      <div className="gta-race-br">
        {myCar?.boost && <span className="gta-race-boost-cue">{text.race.boost}</span>}
        <div className="gta-race-item-row">
          {onDrift && myCar && myCar.finishTick === null && (
            <button
              type="button"
              className="race-drift-btn gta-sq-btn"
              data-tier={driftLevel}
              onPointerDown={(event) => {
                driftPointerRef.current = event.pointerId
                event.currentTarget.setPointerCapture?.(event.pointerId)
                onDrift(true)
              }}
              onPointerUp={(event) => {
                if (driftPointerRef.current !== null && driftPointerRef.current !== event.pointerId) return
                driftPointerRef.current = null
                onDrift(false)
              }}
              onPointerCancel={cancelHeldDrift}
              onLostPointerCapture={cancelHeldDrift}
              aria-label={text.race.driftButton}
              title={text.race.driftButton}
            >
              {text.race.driftShort}
            </button>
          )}
          <button
            type="button"
            className="race-item-slot gta-race-item online-race-item"
            data-ready={Boolean(heldItem && heldItem.usable && !connecting)}
            onClick={onUseItem}
            disabled={!heldItem || !heldItem.usable || connecting}
            aria-label={heldItem ? text.race.items[heldItem.name] : text.race.useItem}
            title={heldItem ? text.race.items[heldItem.name] : text.race.useItem}
          >
            <span className="race-item-arrival" aria-hidden="true">
              <span className="race-item-icon"><RaceItemIcon item={heldItem?.name ?? null} /></span>
            </span>
            {heldItem && <span className="race-item-count">×{heldItem.charges}</span>}
          </button>
        </div>
        {xuPips !== undefined && (
          <div className="gta-race-xu" role="img" aria-label={text.race.xuAria(xuPips, XU_SPEED_CAP)}>
            <div className="gta-race-xu-ring" aria-hidden="true">
              <svg viewBox="0 0 100 100">
                <g fill="none" strokeWidth="6" transform="rotate(135 50 50)">
                  <circle cx="50" cy="50" r="46" stroke="#ffc53d55" strokeDasharray={`${xuArc} 999`} />
                  <circle className="gta-race-xu-fill" cx="50" cy="50" r="46" strokeDasharray={`${xuArc * xuPips / XU_SPEED_CAP} 999`} />
                </g>
              </svg>
              <strong>{xuPips}/{XU_SPEED_CAP}</strong>
            </div>
          </div>
        )}
      </div>
    </div>
  )
})

export function RaceMultiplayerPanel({ text, appearance, initialInvite, parkLobby, onClose, onRound, onReward, onDrift, onDriftCancel }: Props) {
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
  const [heldItem, setHeldItem] = useState<{ name: RaceItemId; usable: boolean; charges: number }>()
  const [rank, setRank] = useState(0)
  const [glideCue, setGlideCue] = useState<GlideSpeedCue>('none')
  const [lap, setLap] = useState(1)
  const [connecting, setConnecting] = useState(true)
  const [error, setError] = useState<RaceRoomError>()
  const [copied, setCopied] = useState(false)
  const [itemUsedCue, setItemUsedCue] = useState(false)

  useEffect(() => {
    let disposed = false
    let itemCount: number | undefined
    let itemRound: number | undefined
    let itemCueTimer: ReturnType<typeof setTimeout> | undefined
    let itemBaseline = true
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
        const player = next.phase === 'running' || next.phase === 'countdown' ? next.cars.find(car => car.id === seat) : undefined
        if (next.result && Object.hasOwn(next.result.rewards, seat)) onRewardRef.current?.(next.result.id, next.result.rewards[seat])
        if (player) {
          if (!itemBaseline && itemRound === next.round && onlineItemUsed(itemCount, player.itemUseCount, player.usedItem)) {
            setItemUsedCue(true)
            clearTimeout(itemCueTimer)
            itemCueTimer = setTimeout(() => setItemUsedCue(false), 1100)
          }
          if (round.current && itemBaseline) round.current.itemEventsBaseline = true
          itemCount = player.itemUseCount
          itemRound = next.round
          itemBaseline = false
          const name = player.item
          const usable = (player.itemReadyAt ?? 0) <= next.tick * raceTickMs && player.finishTick === null
          const charges = player.charges ?? 0
          setHeldItem(previous => !name ? undefined
            : previous?.name === name && previous.usable === usable && previous.charges === charges ? previous
            : { name, usable, charges })
          if (round.current?.snapshot.round === next.round) {
            round.current.snapshot = next
            setState(previous => {
              if (!previous || previous.phase !== next.phase) return next
              if (next.phase === 'countdown') return sameLobbyView(previous, next) ? previous : next
              const oldJump = previous.cars.find(car => car.id === seat)?.jump
              const newJump = player.jump
              const cue = (jump: typeof newJump) => !!jump?.active && jump.trickAt < 0 && jump.elapsed <= RACE_JUMP_TUNING.inputWindowSec
              return cue(oldJump) !== cue(newJump) || next.tick - previous.tick >= 5 || next.tick < previous.tick ? next : previous
            })
          } else {
            endRound()
            const live = {
              active: true, seat, snapshot: next,
              useItem: () => client.useItem(next.round),
              trick: () => client.trick(next.round),
              steer: (value: number, now: number, throttle?: number, brake?: number, drift?: boolean, driftCancel?: boolean) => client.steer(next.round, value, now, throttle, brake, drift, driftCancel),
            }
            round.current = live
            setState(next)
            onRoundRef.current(live)
          }
          const activeTrack: RaceTrackId = next.trackId ?? 'city'
          const activeLen = activeTrack === 'skySerpent' ? skyLength : cityLength
          const activeKite = activeTrack === 'skySerpent' ? skyKiteSegment : cityKiteSegment
          const pace = next.pace ?? next.seats.find(item => item.id === seat)?.pace
          setGlideCue(player.total < 0 || player.finishTick !== null || player.kite
            ? 'none' : kiteSpeedCue(player.total % activeLen, player.speed, pace ?? 'brisk', activeKite))
          setRank(next.order.indexOf(seat) + 1)
          setLap(Math.max(1, player.lap + Number(player.finishTick === null)))
        } else {
          itemBaseline = true
          setItemUsedCue(false)
          clearTimeout(itemCueTimer)
          if (round.current && next.phase === 'finished') round.current.snapshot = next
          endRound()
          setState(previous => sameLobbyView(previous, next) ? previous : next)
        }
      },
      onReconnecting: () => { itemBaseline = true; setItemUsedCue(false); clearTimeout(itemCueTimer); setConnecting(true) },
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
      clearTimeout(itemCueTimer)
      client.leave()
      clientRef.current = null
      endRound()
    }
  }, [initialInvite])

  function enter(mode: 'create' | 'join' | 'quick') {
    if (!token || connecting) return
    setError(undefined)
    setConnecting(true)
    const identity = racerIdentity(appearance)
    clientRef.current?.connect(
      mode === 'quick' ? { type: 'race_quick_match', token, ...identity }
        : mode === 'create' ? { type: 'race_create', token, ...identity }
          : { type: 'race_join', token, code: codeInput.trim(), ticket: initialInvite?.code === codeInput ? initialInvite.ticket : undefined, ...identity },
    )
  }

  useEffect(() => {
    if (state?.phase !== 'countdown') return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return
      if (event.code === 'Space' || event.code === 'ArrowUp' || event.code === 'KeyW') {
        clientRef.current?.pushOff()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [state?.phase])

  function copyRoomCode() {
    if (!roomCode) return
    const nav = navigator as Navigator | undefined
    if (nav?.clipboard?.writeText) {
      void nav.clipboard.writeText(roomCode).then(() => {
        setCopied(true)
        setTimeout(() => setCopied(false), 1800)
      }).catch(() => {})
    }
  }

  const handleUseItem = useCallback(() => round.current?.useItem(), [])

  const event = parkLobby?.event
  const inviteStatus = event?.kind === 'invite' && event.activity === 'race' && !event.player ? copy.inviteSent
    : event?.kind === 'accepted' || event?.kind === 'declined' || event?.kind === 'expired'
      || event?.kind === 'withdrawn' || event?.kind === 'failed' || event?.kind === 'busy'
      ? text.parkOnline.events[event.kind] : undefined
  const me = state?.seats.find(seat => seat.id === mySeat)
  const isHost = Boolean(state?.seats.length && state.seats[0].id === mySeat)
  const activeTrack: RaceTrackId = state?.trackId ?? 'city'
  const activeLaps = state?.laps ?? 1
  const activePace: PaceClass = state?.pace ?? me?.pace ?? 'brisk'
  const activeLength = activeTrack === 'skySerpent' ? skyLength : cityLength
  const leave = <button type="button" className="mode-secondary" onClick={onClose}>{copy.leave}</button>
  if (state?.phase === 'running') {
    return (
      <OnlineRaceHud
        state={state}
        mySeat={mySeat}
        activeTrack={activeTrack}
        activeLaps={activeLaps}
        activeLength={activeLength}
        rank={rank}
        lap={lap}
        glideCue={glideCue}
        heldItem={heldItem}
        connecting={connecting}
        itemUsedCue={itemUsedCue}
        text={text}
        onClose={onClose}
        onUseItem={handleUseItem}
        onDrift={onDrift}
        onDriftCancel={onDriftCancel}
      />
    )
  }

  const sheetFooter = roomCode && state?.phase === 'finished' ? (
    <>
      <button type="button" className="primary" disabled={connecting} onClick={() => clientRef.current?.rematch()}>{text.race.playAgain}</button>
      {leave}
    </>
  ) : roomCode && state && (state.phase === 'lobby' || state.phase === 'countdown') ? (
    <>
      <button type="button" className="primary" disabled={!me || state.phase !== 'lobby' || connecting || !!state.reservedSeats}
        onClick={() => clientRef.current?.setReady(!me?.ready)}>{me?.ready ? copy.unready : copy.ready}</button>
      {leave}
    </>
  ) : undefined

  return <Sheet onClose={onClose} closeLabel={copy.leave} title={roomCode ? copy.room(roomCode) : copy.title}
    className="race-entry-sheet race-online-sheet" footer={sheetFooter}>
    {error && <p className="room-alert" role="alert">{copy.errors[error]}</p>}
    {connecting && <p role="status">{text.parkOnline.presence.connecting}</p>}
    {!roomCode && <div className="room-live">
      <button type="button" className="primary" disabled={!token || connecting} onClick={() => enter('quick')}>{copy.quickMatch}</button>
      <button type="button" className="mode-secondary" disabled={!token || connecting} onClick={() => enter('create')}>{copy.create}</button>
      <label className="room-field">{copy.code}
        <input className="room-code-input" autoComplete="off" maxLength={6} placeholder={copy.codePlaceholder} value={codeInput}
          onChange={event => setCodeInput(event.target.value.toUpperCase())} />
      </label>
      <button type="button" className="mode-secondary" disabled={!token || connecting || !/^[A-Z0-9]{6}$/.test(codeInput)}
        onClick={() => enter('join')}>{copy.join}</button>
    </div>}
    {roomCode && state?.phase === 'finished' && <>
      <h3>{copy.results}</h3>
      {!!state.result?.rewards[mySeat] && <p className="race-result-best">{copy.reward(state.result.rewards[mySeat])}</p>}
      <ol className="race-online-list">
        {state.order.map(id => {
          const car = state.cars.find(item => item.id === id)
          const seat = state.seats.find(item => item.id === id)
          const label = id === mySeat ? copy.you : seat?.name ?? (car?.bot ? copy.bot : copy.seat(state.seats.findIndex(item => item.id === id) + 1))
          const finishTime = car?.finishTick ? formatRaceClock((car.finishTick * raceTickMs) / 1000) : '—'
          return <li key={id} data-me={id === mySeat || undefined}>
            <span>{label}</span>
            {seat?.emote && <em className="race-online-emote-tag">{copy.emotes[seat.emote]}</em>}
            <small>{finishTime}</small>
          </li>
        })}
      </ol>
      <div className="race-online-emotes" role="group" aria-label={copy.emotesAria}>
        {RACE_EMOTES.map(emote => (
          <button key={emote} type="button" onClick={() => clientRef.current?.sendEmote(emote)}>{copy.emotes[emote]}</button>
        ))}
      </div>
    </>}
    {roomCode && state && (state.phase === 'lobby' || state.phase === 'countdown') && <>
      <div className="room-code-box">
        <span className="room-code-label">{copy.code}</span>
        <div className="race-online-code-row">
          <strong className="room-code-value">{roomCode}</strong>
          <button type="button" className="race-online-copy" onClick={copyRoomCode}>
            {copied ? <><CheckIcon />{copy.copied}</> : copy.copyCode}
          </button>
        </div>
      </div>
      <p role="status">{state.phase === 'countdown' ? copy.starts(Math.ceil(state.countdownMs / 1000)) : copy.players(state.seats.length, raceRoomCapacity)}</p>
      {state.phase === 'countdown' && (
        <button type="button" className="primary" onClick={() => clientRef.current?.pushOff()}>{copy.pushOffNow}</button>
      )}
      {!!state.reservedSeats && <p className="room-alert" role="status">{copy.waitingForInvite}</p>}
      <ol className="race-online-list">
        {state.seats.map((seat, index) => <li key={seat.id} data-me={seat.id === mySeat || undefined}>
          <span>{seat.id === mySeat ? copy.you : seat.name ?? copy.seat(index + 1)}</span>
          {seat.emote && <em className="race-online-emote-tag">{copy.emotes[seat.emote]}</em>}
          <small>{text.race.paces[seat.pace]}</small>
          <b data-ready={seat.connected && seat.ready}>{seat.connected ? seat.ready ? copy.ready : copy.waiting : copy.disconnected}</b>
        </li>)}
      </ol>
      {state.phase === 'lobby' && (
        <div className="race-online-emotes" role="group" aria-label={copy.emotesAria}>
          {RACE_EMOTES.map(emote => (
            <button key={emote} type="button" onClick={() => clientRef.current?.sendEmote(emote)}>{copy.emotes[emote]}</button>
          ))}
        </div>
      )}
      <div className="room-tabs" role="group" aria-label={text.race.trackLabel}>
        {RACE_TRACK_IDS.map(trackId => <button key={trackId} type="button" aria-pressed={activeTrack === trackId}
          disabled={state.phase !== 'lobby' || !isHost} onClick={() => clientRef.current?.setConfig({ trackId })}>{text.race.tracks[trackId]}</button>)}
      </div>
      <div className="room-tabs" role="group" aria-label={copy.lapsLabel}>
        {lapOptions.map(count => <button key={count} type="button" aria-pressed={activeLaps === count}
          disabled={state.phase !== 'lobby' || !isHost} onClick={() => clientRef.current?.setConfig({ laps: count })}>{copy.laps(count)}</button>)}
      </div>
      <div className="room-tabs" role="group" aria-label={text.race.paceLabel}>
        {paces.map(pace => <button key={pace} type="button" aria-pressed={activePace === pace}
          disabled={state.phase !== 'lobby' || !isHost} onClick={() => clientRef.current?.setConfig({ pace })}>{text.race.paces[pace]}</button>)}
      </div>
      {!isHost && <small className="race-entry-note">{copy.hostOnly}</small>}
      {parkLobby && state.phase === 'lobby' && state.seats.length + (state.reservedSeats ?? 0) < raceRoomCapacity && !connecting && <div className="race-online-invites">
        {parkLobby.friends.map(friend => <button type="button" key={friend.playerId} className="mode-secondary"
          onClick={() => parkLobby.invite(friend.playerId, roomCode)}>{copy.inviteFriend(friend.name)}</button>)}
        {inviteStatus && <p role="status">{inviteStatus}</p>}
      </div>}
    </>}
  </Sheet>
}
