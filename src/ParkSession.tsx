import { useEffect, useRef, useState, type RefObject } from 'react'
import type { GameController } from './court'
import type { Copy } from './i18n'
import { MusicControls, type MusicHandle } from './MusicControls'
import { RoomSheet } from './RoomSheet'
import { CLUB_MAX_PLAYERS, type ClubPlayerSnapshot } from './multiplayer/clubProtocol'
import { ParkControls } from './multiplayer/park/ParkControls'
import type { ParkActivity, ParkCommand, ParkEvent } from './multiplayer/park/protocol'
import { useParkInteraction } from './multiplayer/park/useParkInteraction'
import { useParkPresence } from './multiplayer/park/useParkPresence'

export type RaceParkLobby = {
  friends: Pick<ClubPlayerSnapshot, 'playerId' | 'name'>[]
  event?: ParkEvent
  invite: (target: string, room: string, activity?: ParkActivity) => void
}

export function ParkSession({ controller, visible, sheet, chip, onSheet, muted, musicRequest, parkAvailable, onParkMatch, onCreateCharacter, onRaceLobby, text }: {
  controller: RefObject<GameController | null>
  visible: boolean
  sheet: boolean
  chip: boolean
  onSheet: (open: boolean) => void
  muted: boolean
  musicRequest: number
  parkAvailable: boolean
  onParkMatch: (code: string, ticket: string, activity?: ParkActivity) => Promise<boolean>
  onCreateCharacter: (onReady: (name: string) => void) => void
  onRaceLobby?: (lobby: RaceParkLobby | undefined) => void
  text: Copy
}) {
  const [panel, setPanel] = useState(false)
  const [selected, setSelected] = useState('')
  const music = useRef<MusicHandle>(null)
  const players = useRef<ClubPlayerSnapshot[]>([])
  const [raceFriends, setRaceFriends] = useState<RaceParkLobby['friends']>([])
  const interactions = useParkInteraction()
  const { event, invitation, relationships } = interactions
  const copy = text.parkOnline

  const presence = useParkPresence({
    park: message => {
      if (message.kind === 'race_friends') { setRaceFriends(message.friends ?? []); return }
      if (message.kind === 'match' && message.code && message.ticket) {
        const activity = message.activity ?? 'badminton'
        interactions.clearInvitation()
        setPanel(false)
        void Promise.resolve(parkAvailable && onParkMatch(message.code, message.ticket, activity)).then(started => {
          if (started) return
          presence.connection.current?.park({ type: 'park_busy', busy: false })
          interactions.receive({ type: 'park_event', kind: 'failed' })
          setPanel(true)
        })
        return
      }
      interactions.receive(message)
      if (message.kind === 'friend' && message.target) setSelected(message.target)
      if ((message.kind === 'invite' && message.player) || (message.kind === 'friend' && message.target)) setPanel(true)
    },
    pose: () => parkAvailable ? controller.current?.club.getLocalPlayerPose() : undefined,
    arrive: spot => controller.current?.club.arrive(spot),
    sync: next => {
      players.current = next
      controller.current?.club.syncRemotePlayers(next)
    },
    tracks: others => music.current?.room(others),
    ownMusic: track => music.current?.acknowledge(track),
    joined: () => music.current?.share(),
  })
  const { phase, count } = presence.state

  useEffect(() => {
    onRaceLobby?.(phase === 'online' ? {
      friends: raceFriends,
      event,
      invite: (target, room, activity = 'race') => presence.connection.current?.park({ type: 'park_action', action: 'invite', activity, target, room }),
    } : undefined)
  }, [event, onRaceLobby, phase, raceFriends, presence.connection])
  useEffect(() => () => onRaceLobby?.(undefined), [onRaceLobby])

  useEffect(() => {
    if (phase === 'online') presence.connection.current?.park({ type: 'park_busy', busy: !parkAvailable })
  }, [phase, parkAvailable, presence.connection])
  useEffect(() => {
    if (phase !== 'online') return
    function pick(event: Event) {
      setSelected((event as CustomEvent<string>).detail)
      setPanel(true)
    }
    document.documentElement.dataset.parkOnline = 'true'
    window.addEventListener('arcade-park-pick', pick)
    return () => {
      delete document.documentElement.dataset.parkOnline
      window.removeEventListener('arcade-park-pick', pick)
    }
  }, [phase])
  useEffect(() => { onSheet(panel) }, [panel, onSheet])
  useEffect(() => {
    if (!panel || !sheet) return
    controller.current?.clearLobbyKeys()
    controller.current?.setLobbyMove(0, 0)
    if (document.pointerLockElement) document.exitPointerLock()
  }, [panel, sheet, controller])

  function send(command: ParkCommand) {
    if (command.type === 'park_reply') interactions.clearInvitation()
    presence.connection.current?.park(command)
  }
  function close() {
    if (invitation?.invite) send({ type: 'park_reply', invite: invitation.invite, accept: false })
    setPanel(false)
  }
  function toggle() {
    if (presence.enabled) {
      presence.choose(false)
      interactions.reset()
      setSelected('')
      setPanel(false)
    } else if (presence.name) presence.choose(true)
    else onCreateCharacter(presence.enterWithName)
  }

  return <>
    <MusicControls ref={music} controller={controller} visible={visible && !panel} muted={muted}
      send={track => presence.connection.current?.music(track)} openRequest={musicRequest} text={text} />
    {chip && (visible || !!panel) && <div className={`room-chip-wrap park-presence${panel && sheet ? ' room-chip-quiet' : ''}`}>
      <div className="park-presence-actions">
        <button type="button" className="room-chip" role="switch" aria-checked={presence.enabled}
          aria-label={copy.title} aria-describedby={presence.enabled ? undefined : 'park-privacy'}
          data-in-room={phase === 'online' || undefined} onClick={toggle}>
          <span className="room-chip-dot" data-reconnecting={phase === 'connecting' || undefined} aria-hidden="true" />
          <span role="status">{copy.presence[phase]}</span>
        </button>
        {phase === 'online' && <button type="button" className="room-chip" aria-label={copy.players(count, CLUB_MAX_PLAYERS)}
          onClick={() => setPanel(true)}>{count}/{CLUB_MAX_PLAYERS}</button>}
        {phase === 'error' && <button type="button" className="room-chip" onClick={presence.retry}>{copy.retry}</button>}
      </div>
      {!presence.enabled && <small id="park-privacy">{copy.disclosure}</small>}
    </div>}
    {panel && sheet && <RoomSheet kind="park" text={text} onClose={close}>
      <div className="room-live">
        <p role="status">{phase === 'online' ? copy.players(count, CLUB_MAX_PLAYERS) : copy.presence[phase]}</p>
        <label className="park-meet"><input type="checkbox" checked={presence.meet}
          onChange={event => presence.choose(true, event.target.checked)} />{copy.meet}</label>
        <ParkControls text={copy} selected={relationships[selected] && players.current.find(player => player.playerId === selected)}
          relationship={relationships[selected] ?? 'none'} event={event} invitation={invitation} disabled={phase !== 'online'} send={send} />
      </div>
    </RoomSheet>}
  </>
}
