// Guarding the house together: the waiting room, and the line to the room behind it, which stays open for as long as one is in it.
// The fight itself is drawn by the world and the HUD; here one meets, picks a level, presses Start and leaves.
import { useEffect, useEffectEvent, useRef, useState, type CSSProperties } from 'react'
import { encodeAppearance, type Appearance } from '../../../characterAppearance'
import { readMeta, synchronize } from '../../../cloudSave/client'
import { playerNameKey, profileName } from '../../../cloudSave/schema'
import type { Copy } from '../../../i18n'
import { CheckIcon } from '../../../icons'
import type { RaceParkLobby } from '../../../ParkSession'
import type { mountRow } from '../../../rowStage'
import { Sheet } from '../../../Sheet'
import { connectHouse, type HouseClient } from '../app/houseClient'
import type { HouseLink } from '../app/houseMirror'
import { roomLevels } from '../gameplay/forMany'
import { mostPeople } from '../gameplay/guard'
import { levels } from '../gameplay/levels'
import { seatColors, type Brought, type HouseEntry, type HouseError, type HouseLaid, type HouseRoomEvent, type HouseState } from '../gameplay/houseProtocol'
import { backKey, type HouseInvite, type HouseRoomNow } from './houseRoomNow'
import './houseRoom.css'

type Props = {
  text: Copy
  invite?: HouseInvite
  /** Opens a room for this level at once. */
  level?: number
  appearance?: Appearance
  /** Whom one brings along and the highest level open to one. */
  mates: Brought[]; open: number
  parkLobby?: RaceParkLobby
  /** The sheet is asked for in the middle of a level. */
  shown: boolean
  /** The level is on, but its map is not there yet. */
  arriving?: boolean
  onHide: () => void
  onRoom: (room: HouseRoomNow | null) => void
  onLaid: (laid: HouseLaid | null, seat: string, link: HouseLink | null) => void
  onState: (state: HouseState) => void
  onLost: (level: number, seed: number) => void
  /** Out of the room; `gone` when it was not one's own doing. */
  onClose: (gone: boolean) => void
}

export default function HouseRoomPanel(props: Props) {
  const { text, invite, parkLobby, shown, arriving, onHide, onClose } = props, copy = text.houseRoom
  const client = useRef<HouseClient | null>(null), token = useRef(''), alive = useRef(true)
  const [ready, setReady] = useState(false), [busy, setBusy] = useState(true), [error, setError] = useState<HouseError | null>(null)
  const [typed, setTyped] = useState(''), [code, setCode] = useState(''), [me, setMe] = useState(''), [room, setRoom] = useState<HouseRoomEvent | null>(null), [copied, setCopied] = useState(false)
  const seat = useRef(''), codeNow = useRef(''), phase = useRef<HouseRoomEvent['phase']>('lobby')

  const heard = useEffectEvent((event: Parameters<Parameters<typeof connectHouse>[1]['heard']>[0]) => {
    if (event.type === 'house_state') return props.onState(event)
    if (event.type === 'house_joined') {
      const first = !seat.current
      seat.current = event.seat
      codeNow.current = event.code
      setMe(event.seat)
      setCode(event.code)
      setBusy(false)
      if (first && props.level && !invite) client.current?.send({ type: 'house_level', level: props.level })
      setError(null)
    } else if (event.type === 'house_room') {
      setRoom(event)
      // Past the last level a room can play: everybody is back here.
      if (phase.current === 'play' && event.phase === 'lobby') props.onLaid(null, '', null)
      phase.current = event.phase
      props.onRoom({ phase: event.phase, level: event.level, seats: event.seats, me: seat.current })
    } else if (event.type === 'house_laid') {
      phase.current = 'play'
      // Whoever has no name yet is called by their seat, over their head as in the list.
      props.onLaid({ ...event, people: event.people.map((one, i) => ({ ...one, name: one.name ?? copy.guest(i + 1) })) }, seat.current, client.current)
    } else if (event.type === 'house_lost') props.onLost(event.level, event.seed)
    else setError(event.code)
  })
  const closed = useEffectEvent(() => {
    const was = seat.current
    client.current = null
    seat.current = codeNow.current = ''
    setBusy(false)
    setRoom(null)
    setCode('')
    // In the middle of a level there is no room to stay in.
    if (phase.current === 'play' || invite?.resume) return onClose(true)
    props.onRoom(null)
    if (was) setError('unavailable')
  })
  function connect(entry: { type: 'house_create' } | { type: 'house_join'; code: string; ticket?: string; resume?: string }) {
    if (!token.current || client.current) return
    setBusy(true)
    setError(null)
    const guest = { token: token.current, name: profileName(localStorage.getItem(playerNameKey) ?? '') ?? undefined, look: props.appearance ? encodeAppearance(props.appearance) : undefined, mates: props.mates, open: props.open }
    client.current = connectHouse({ ...guest, ...entry } as HouseEntry, { heard, closed: () => closed(), waiting: () => setBusy(true) })
  }
  const begin = useEffectEvent(async () => {
    try {
      if (!readMeta()?.profile) await synchronize()
    } catch { /* Said below. */ }
    if (!alive.current) return
    const meta = readMeta()
    if (!meta?.profile) {
      setBusy(false)
      return setError('unavailable')
    }
    token.current = meta.token
    setReady(true)
    if (invite) connect({ type: 'house_join', ...invite })
    else if (props.level) connect({ type: 'house_create' })
    else setBusy(false)
  })
  useEffect(() => {
    alive.current = true
    void begin()
    // A page that is loaded anew comes back to the same seat.
    const keep = () => { if (seat.current) try { sessionStorage.setItem(backKey, JSON.stringify({ code: codeNow.current, seat: seat.current, at: Date.now() })) } catch { /* Then not. */ } }
    window.addEventListener('pagehide', keep)
    return () => {
      alive.current = false
      window.removeEventListener('pagehide', keep)
      client.current?.leave()
      client.current = null
    }
  }, [])

  /** An empty place: the phone's own way of sending the code, or a copy of it. */
  function share() {
    if (!navigator.share) return copyCode()
    void navigator.share({ title: copy.title, text: `${copy.title}. ${copy.code}: ${code}`, url: location.origin }).catch(() => {})
  }
  function copyCode() {
    void navigator.clipboard?.writeText(code).then(() => {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    }).catch(() => {})
  }

  const mine = room?.seats.find(({ id }) => id === me), host = room?.seats[0]?.id === me, lobby = room?.phase !== 'play', alone = (room?.seats.length ?? 0) < 2
  if (!lobby && !shown) return null
  const event = parkLobby?.event
  const said = event?.kind === 'invite' && event.activity === 'house' && !event.player ? copy.invited
    : event?.kind === 'accepted' || event?.kind === 'declined' || event?.kind === 'expired' || event?.kind === 'withdrawn' || event?.kind === 'failed' || event?.kind === 'busy' ? text.parkOnline.events[event.kind] : null
  const leave = <button type="button" className="mode-secondary" data-leave onClick={() => onClose(false)}>{copy.leave}</button>
  const free = mostPeople - (room?.seats.length ?? 0) - (room?.reserved ?? 0)
  return (
    <Sheet open className="house-sheet house-room" title={copy.title} closeLabel={lobby || arriving ? copy.leave : text.house.close} onClose={lobby || arriving ? () => onClose(false) : onHide}
      footer={room && (lobby ? <>
        {!alone && <button type="button" className="primary" data-ready={mine?.ready || undefined} disabled={busy || room.reserved > 0} onClick={() => client.current?.send({ type: 'house_ready', ready: !mine?.ready })}>{mine?.ready ? copy.unready : text.house.start}</button>}
        {leave}
      </> : leave)}>
      {error && <p className="room-alert" role="alert">{copy.errors[error]}</p>}
      {busy && <p role="status">{text.parkOnline.presence.connecting}</p>}
      {!room && !invite?.resume && (
        <div className="room-live">
          <button type="button" className="primary" data-create disabled={!ready || busy} onClick={() => connect({ type: 'house_create' })}>{copy.create}</button>
          <label className="room-field">{copy.code}
            <input className="room-code-input" autoComplete="off" autoCapitalize="characters" maxLength={6} value={typed} onChange={({ target }) => setTyped(target.value.toUpperCase())} />
          </label>
          <button type="button" className="mode-secondary" data-join disabled={!ready || busy || !/^[A-Z0-9]{6}$/.test(typed)} onClick={() => connect({ type: 'house_join', code: typed })}>{copy.join}</button>
        </div>
      )}
      {room && <>
        {lobby && <button type="button" className="house-code" aria-label={`${copy.code} ${code}. ${copy.copy}`} onClick={copyCode}><b>{code}</b><span>{copied ? <><CheckIcon />{copy.copied}</> : copy.copy}</span></button>}
        {arriving && <p className="house-hint" role="status">{copy.arriving}</p>}
        <Seats room={room} me={me} text={text} onShare={share} />
        {lobby && alone && <p className="house-hint">{copy.share}</p>}
        {lobby && <>
          <Levels now={room.level} open={room.open} text={text} onPick={host && !busy ? (level) => client.current?.send({ type: 'house_level', level }) : undefined} />
          {parkLobby && free > 0 && parkLobby.friends.length > 0 && <div className="house-invites">
            {parkLobby.friends.map(({ playerId, name }) => <button key={playerId} type="button" className="mode-secondary" onClick={() => parkLobby.invite(playerId, code, 'house')}>{copy.invite(name)}</button>)}
          </div>}
          {said && <p role="status">{said}</p>}
        </>}
      </>}
    </Sheet>
  )
}

/** Which level is played: every one open to the host, on one line that is swiped along; the others only see which it is. */
function Levels({ now, open, text, onPick }: { now: number; open: number; text: Copy; onPick?: (level: number) => void }) {
  const line = useRef<HTMLDivElement>(null), can = roomLevels.filter((level) => level <= open), { map } = levels[now - 1]
  useEffect(() => {
    const row = line.current, one = row?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (row && one) row.scrollLeft = one.offsetLeft - (row.clientWidth - one.clientWidth) / 2
  }, [now, !!onPick])
  return (
    <div className="house-level">
      <p><b>{text.door.level(now)}</b><span>{text.door.maps[map - 1]}</span></p>
      {onPick ? can.length > 1 && (
        <div ref={line} className="house-levels" role="group" aria-label={text.house.levels}>
          {can.map((level) => <button key={level} type="button" data-level={level} aria-label={text.door.level(level)} aria-pressed={now === level} onClick={() => onPick(level)}>{level}</button>)}
        </div>
      ) : <small>{text.houseRoom.hostPicks}</small>}
    </div>
  )
}

/** How many stand side by side. */
const inRow = 4
/** Everybody as they look in the game, side by side on a ring of their colour; a place that is free is a button that sends the code. */
function Seats({ room, me, text, onShare }: { room: HouseRoomEvent; me: string; text: Copy; onShare: () => void }) {
  const copy = text.houseRoom, lobby = room.phase === 'lobby', canvas = useRef<HTMLCanvasElement>(null), stage = useRef<ReturnType<typeof mountRow> | null>(null)
  const people = room.seats.map(({ id, look, ready, start }) => ({ id, look, ready: lobby ? ready : start })), latest = useRef(people)
  latest.current = people
  // A second row once the first is full.
  const places = room.seats.length + room.reserved < inRow && lobby || !lobby && room.seats.length <= inRow ? inRow : mostPeople
  useEffect(() => {
    let here = true
    // Without WebGL or the file the rings and the names still say all there is to know.
    import('../../../rowStage').then(({ mountRow }) => {
      if (!here || !canvas.current) return
      stage.current = mountRow(canvas.current, inRow, mostPeople / inRow, !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
      stage.current.show(latest.current)
    }).catch(() => {})
    return () => {
      here = false
      stage.current?.dispose()
      stage.current = null
    }
  }, [])
  useEffect(() => { stage.current?.show(latest.current) }, [room])
  return (
    <div className="house-stage" data-rows={places / inRow}>
      <ol className="house-seats">
        {room.seats.map((one, i) => {
          const set = one.here && (lobby ? one.ready : one.start)
          return (
            <li key={one.id} data-me={one.id === me || undefined} data-away={!one.here || undefined} style={{ '--seat': seatColors[i % seatColors.length] } as CSSProperties}>
              <i aria-hidden="true" />
              <span>{one.id === me ? copy.you : one.name ?? copy.guest(i + 1)}</span>
              <b data-ready={set || undefined}>{!one.here ? copy.away : set ? <><CheckIcon />{copy.ready}</> : lobby ? copy.waiting : ''}</b>
            </li>
          )
        })}
        {Array.from({ length: Math.max(0, places - room.seats.length) }, (_, i) => (
          <li key={i} data-free>
            {lobby && i >= room.reserved ? <button type="button" data-invite aria-label={copy.call} onClick={onShare}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v16M4 12h16" /></svg></button> : <i aria-hidden="true" />}
            <span>{!lobby ? copy.free : i < room.reserved ? copy.coming : copy.call}</span>
          </li>
        ))}
      </ol>
      <canvas ref={canvas} aria-hidden="true" />
    </div>
  )
}
