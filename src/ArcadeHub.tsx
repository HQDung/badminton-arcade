import { useEffect, useRef, useState, type ReactNode } from 'react'
import { MenuIcon } from './menuIcons'
import type { GameController } from './court'
import { resolveWsUrl } from './multiplayer/client'
import { arcadeStatusText, copyFor, defaultLocale, type ArcadeStatus, type Copy } from './i18n'
import { defaults, load, mapped, save, type Keys } from './controls'
import { RoomCodeBox, RoomCodeField, roomKindLabel, type RoomKind } from './RoomSheet'
import { LazyChunk } from './LazyChunk'
import { gestures, type Gesture, type Pair } from './skyline'
import './arcadeHub.css'
const loadBoard = () => import('./FiveBoard')
// On case-insensitive filesystems, an extensionless import can resolve to skyline.ts.
const loadSkyline = () => import('./SkylineRound')
// Labels come from the locale dictionary (arcade.games); only the modes live here.
export const arcadeGames = [
  { mode: 'solo' },
  { mode: 'duel' },
  { mode: 'board' },
] as const
export type ArcadeGame = (typeof arcadeGames)[number]['mode']
export type ArcadePage = 'city' | 'match' | 'duel' | '' | ArcadeGame

// The Arcade session lives for the whole walk, so an online Shared City room
// keeps syncing behind the Menu and every other sheet. The Menu's Arcade tab
// renders `pageBody`; the badge notice stays on the walking HUD.
export type ArcadeHubView = {
  page: ArcadePage
  open: (page: ArcadePage) => void
  back: () => void
  leave: () => void
  reset: () => void
  perform: (a: Gesture) => void
  hidden: boolean
  setHidden: (on: boolean) => void
  pageBody: ReactNode
  notice: ReactNode
  title: string
  pendingRoom: boolean
  canInviteDuel: boolean
  sendReady: () => void
  /** Live Shared City room card shown on the Arcade tab while walking the city. */
  sessionCard: ReactNode
  /** The live room (if any) so the Menu sheet can show the shared room header. */
  room?: { kind: RoomKind; code: string }
}

export function useArcadeHub({
  game,
  keys,
  enabled,
  text = copyFor[defaultLocale],
  onAction,
  onOpenArcade,
  onClose,
}: {
  game: GameController | null
  keys: Keys
  /** True while walking with no race: shortcuts and notices follow the shell. */
  enabled: boolean
  text?: Copy
  /** Called after a gesture so the Menu can get out of the way. */
  onAction?: () => void
  onOpenArcade?: () => void
  /** Leaves an Arcade page (a game list tap closes the Menu when it is closed). */
  onClose?: () => void
}): ArcadeHubView {
  const [page, open] = useState<ArcadePage>(''),
    [pair, setPair] = useState<Pair | null>(null),
    [seat, index] = useState(0)
  const [status, report] = useState<ArcadeStatus>(''),
    [code, type] = useState(''),
    [target, aim] = useState(''),
    [toast, say] = useState('')
  const [hidden, hide] = useState(() => load('hideGestures', false))
  const muted = useRef(hidden)
  muted.current = hidden
  const socket = useRef<WebSocket | null>(null),
    retry = useRef(0),
    offset = useRef(0)
  const room = useRef<Pair | null>(null),
    lastSeq = useRef(-1)
  const clock = () => Date.now() + offset.current
  function send(m: object) {
    if (socket.current?.readyState === 1) socket.current.send('pair1:' + JSON.stringify(m))
  }
  function disconnect() {
    clearTimeout(retry.current)
    send({ op: 'leave' })
    const ws = socket.current
    socket.current = null
    ws?.close()
    room.current = null
    game?.social.receive(null)
    lastSeq.current = -1
  }
  function leave() {
    disconnect()
    setPair(null)
    report('')
    open('')
  }
  function reset() {
    // Session pages (a looked-for room, Shared City) stay open while the Menu
    // is put down; plain game pages close with it.
    if (page && page !== 'match' && page !== 'city' && page !== 'duel') open('')
  }
  function connect(kind: 'city' | 'duel', id = '', token = '', until = 0) {
    if (!game) return
    report(token ? { kind: 'reconnecting' } : { kind: 'connecting' })
    const ws = new WebSocket(resolveWsUrl())
    socket.current = ws
    let initial = true
    ws.onopen = () => {
      if (ws === socket.current) send({ op: id ? 'join' : 'create', kind, code: id, token: token || undefined })
    }
    ws.onmessage = (e) => {
      if (ws !== socket.current) return
      const m = JSON.parse(e.data)
      const end = typeof m.end === 'string' ? m.end : ''
      if (end || m.type === 'error') {
        disconnect()
        setPair(null)
        report(end
          ? { kind: 'end', text: end }
          : {
              kind: 'error',
              code: typeof m.code === 'string' ? m.code : '',
              message: typeof m.message === 'string' ? m.message : '',
              ...(typeof m.reason === 'string' ? { reason: m.reason } : {}),
            })
        open(kind)
        onOpenArcade?.()
        return
      }
      if (m.token) {
        token = m.token
        id = m.code
        index(m.seat)
        until = 0
        report('')
        send({ op: 'ping', time: Date.now() })
        return
      }
      if (m.pong) {
        offset.current = m.now - (Date.now() + m.pong) / 2
        return
      }
      if (m.pose) {
        if (muted.current && ['Middle finger', 'Slap', 'Punch'].includes(m.pose.action)) m.pose.action = null
        game?.social.receive(m.pose)
        if (m.pose.seq !== lastSeq.current && m.pose.action) say(text.arcade.performed(text.arcade.friend, text.arcade.gestures[m.pose.action] ?? m.pose.action))
        lastSeq.current = m.pose.seq
        return
      }
      if (m.state) {
        const next: Pair = m.state
        if (initial) offset.current = m.now - Date.now()
        if (next.phase !== 'city' || !next.online.every(Boolean)) game?.social.receive(null)
        if (initial || room.current?.phase !== next.phase) {
          open(next.phase === 'city' ? '' : 'match')
          if (next.phase !== 'city') onOpenArcade?.()
        }
        initial = false
        room.current = next
        setPair(next)
      }
    }
    ws.onclose = () => {
      if (ws !== socket.current) return
      if (token && (!until || Date.now() < until)) {
        report({ kind: 'reconnecting' })
        retry.current = window.setTimeout(() => connect(kind, id, token, until || Date.now() + 13000), 700)
      } else {
        disconnect()
        setPair(null)
        report({ kind: 'connectionLost' })
        open(kind)
        onOpenArcade?.()
      }
    }
  }
  useEffect(() => {
    if (!game) return
    const sync = setInterval(() => {
      if (room.current?.phase === 'city') send({ op: 'pose', ...game.social.pose() })
    }, 100)
    const ping = setInterval(() => {
      if (room.current) send({ op: 'ping', time: Date.now() })
    }, 3000)
    const focus = setInterval(() => aim(game.social.target() ?? ''), 350)
    return () => {
      clearInterval(sync)
      clearInterval(ping)
      clearInterval(focus)
      disconnect()
      game.social.perform(null)
    }
  }, [game])
  // Leaving the walk for a race or a court match drops the Arcade room.
  // Opening or closing the Menu does not: a live room keeps syncing behind
  // every sheet and comes back from the chip at the top-left.
  useEffect(() => {
    if (!enabled) {
      disconnect()
      setPair(null)
      report('')
      open('')
    }
  }, [enabled])
  useEffect(() => {
    if (toast) {
      const id = setTimeout(() => say(''), 1800)
      return () => clearTimeout(id)
    }
  }, [toast])
  function perform(a: Gesture) {
    if (!game) return
    const who = game.social.perform(a)
    say(who ? text.arcade.performed(who, text.arcade.reply[gestures.indexOf(a)] ?? text.arcade.gestures[a] ?? a)
      : a === 'Middle finger' ? '🖕' : text.arcade.gestures[a] ?? a)
    onAction?.()
  }
  // Only the Friend target is reachable: the social target names a neighbour
  // node, and the lobby creates none today.
  function interact() {
    if (target === 'Friend') onOpenArcade?.()
  }
  useEffect(() => {
    if (!enabled) return
    function shortcut(e: KeyboardEvent) {
      if (
        page ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.target instanceof HTMLInputElement ||
        document.querySelector('dialog[open], main [role="dialog"]')
      )
        return
      const key = mapped(keys, 'City', e.code)
      const action = gestures.find((a) => defaults.City[a] === key)
      if (!action) return
      if (e.code === 'Space' && e.target instanceof HTMLButtonElement && e.target.matches(':focus-visible')) return
      e.preventDefault()
      if (!e.repeat) perform(action)
    }
    window.addEventListener('keydown', shortcut, true)
    return () => window.removeEventListener('keydown', shortcut, true)
  }, [enabled, page, keys, game])
  function back() {
    if (page === 'match' || page === 'city' || page === 'duel') {
      if (pair?.kind === 'city' && pair.phase === 'result') send({ op: 'city' })
      else leave()
    } else open('')
  }
  const statusLine = arcadeStatusText(status, text)
  const pendingRoom = status !== '' && (status.kind === 'connecting' || status.kind === 'reconnecting')
  const notice = enabled ? (
    (toast || target || pair?.phase === 'city') ? (
      <div className="hub-notice" role="status">
        {toast ||
          statusLine ||
          (target ? (
            <button onClick={interact}>{target === 'Friend' ? text.arcade.friendInvite : text.arcade.talk(target)}</button>
          ) : (
            text.arcade.pairLine(pair?.code ?? '', pair?.online.filter(Boolean).length ?? 0)
          ))}
        {pair?.phase === 'city' && pair.invite !== -1 && (
          <>
            {pair.invite !== seat && <button onClick={() => send({ op: 'ready' })}>{text.arcade.acceptDuel}</button>}
            <button onClick={() => send({ op: 'city' })}>
              {pair.invite === seat ? text.arcade.cancelInvite : text.arcade.decline}
            </button>
          </>
        )}
      </div>
    ) : null
  ) : null
  // A live Shared City room keeps syncing while the player walks; its card
  // sits at the top of the Arcade tab whenever no other room page is open.
  const sessionCard = pair ? (
    <div className="room-live room-panel room-home">
      <p className="room-intro">{roomKindLabel(pair.kind, text)} · {pair.code} · {seat ? text.arcade.guest : text.arcade.host}</p>
      <RoomCodeBox code={pair.code} label={text.pvp.roomCode} copyLabel={text.arcade.inviteDuel}
        disabled={!pair.online[1 - seat]} onCopy={() => { send({ op: 'ready' }); open('') }} />
      <button className="mode-back" type="button" onClick={leave}>{text.arcade.leaveRoom}</button>
    </div>
  ) : null
  // Board and Skyline are deferred chunks; each page body keeps its own retryable
  // boundary, so one failed download never blanks the whole Arcade tab.
  const loadingChunk = <p>{text.arcade.loading}</p>
  const pageBody = (
    <div className="arcade-page">
      {page === 'board' && (
        <LazyChunk load={loadBoard} fallback={loadingChunk} text={text}>
          {(Board) => <Board keys={keys} text={text} />}
        </LazyChunk>
      )}
      {page === 'solo' && (
        <LazyChunk load={loadSkyline} fallback={loadingChunk} text={text}>
          {(Skyline) => <Skyline keys={keys} pair={null} seat={0} send={send} clock={clock} text={text} />}
        </LazyChunk>
      )}
      {(page === 'duel' || page === 'city') && (
        pair ? (
          <div className="room-live room-panel">
            <RoomCodeBox code={pair.code} label={text.pvp.roomCode} copyLabel={text.arcade.inviteDuel}
              disabled={!pair.online[1 - seat]} onCopy={() => { send({ op: 'ready' }); open('') }} />
            <p className="pvp-status" role="status">
              {statusLine || text.arcade.matchLine(pair.code, seat ? text.arcade.guest : text.arcade.host, pair.online.filter(Boolean).length)}
            </p>
            <button className="mode-back" type="button" onClick={leave}>{text.arcade.leaveRoom}</button>
          </div>
        ) : (
          <div className="room-form room-panel">
            <p className="room-intro">{statusLine || text.arcade.share}</p>
            <button className="primary" disabled={pendingRoom} onClick={() => connect(page)}>
              {text.arcade.createRoom}
            </button>
            <form className="room-join" onSubmit={(e) => { e.preventDefault(); if (code.length === 4 && !pendingRoom) connect(page, code) }}>
              <RoomCodeField label={text.arcade.roomCode} placeholder={text.arcade.roomCode}
                value={code} onChange={(value) => type(value.toUpperCase().trim())} />
              <button className="mode-secondary" type="submit" disabled={code.length !== 4 || pendingRoom}>
                {text.arcade.join}
              </button>
            </form>
          </div>
        )
      )}
      {page === 'match' && pair && (
        <>
          {pair.phase === 'ready' && (
            <div className="room-live room-panel">
              <small>
                {statusLine || text.arcade.matchLine(pair.code, seat ? text.arcade.guest : text.arcade.host, pair.online.filter(Boolean).length)}
              </small>
              <p className="room-intro">{text.arcade.duelIntro}</p>
              <button className="primary" disabled={pair.ready[seat]} onClick={() => send({ op: 'ready' })}>
                {pair.ready[seat] ? text.arcade.waitingFriend : text.arcade.ready}
              </button>
              <button className="mode-back" onClick={leave}>{text.arcade.leaveRoom}</button>
            </div>
          )}
          {pair.phase !== 'ready' && (
            <>
              <small>
                {statusLine || text.arcade.matchLine(pair.code, seat ? text.arcade.guest : text.arcade.host, pair.online.filter(Boolean).length)}
              </small>
              <LazyChunk load={loadSkyline} fallback={loadingChunk} text={text}>
                {(Skyline) => <Skyline keys={keys} pair={pair} seat={seat} send={send} clock={clock} text={text} />}
              </LazyChunk>
            </>
          )}
        </>
      )}
    </div>
  )
  return {
    page, open, back, leave, reset, perform,
    hidden,
    setHidden(on) {
      hide(on)
      save('hideGestures', on)
    },
    pageBody,
    notice,
    title: page === 'board' ? text.arcade.games.board : page === 'solo' ? text.arcade.games.solo
      : page === 'city' ? text.arcade.sharedCity : page === 'duel' || page === 'match' ? text.arcade.duel : '',
    room: pair ? { kind: pair.kind === 'city' ? 'city' : 'duel', code: pair.code } : undefined,
    pendingRoom,
    sessionCard,
    canInviteDuel: !!pair && pair.online[1 - seat] === true,
    sendReady: () => send({ op: 'ready' }),
  }
}

// The Arcade tab of the Menu when no game page is open: the game list, the
// live Shared City room (if any) and the gesture shortcuts.
export function ArcadeHome({ arcade, keys, text, onOpen, onClub, onCourtPvp }: {
  arcade: ArcadeHubView; keys: Keys; text: Copy; onOpen: (page: ArcadePage) => void
  /** The walking Club Room sheet. */
  onClub?: () => void
  /** The badminton 1v1 room form in the Play tab. */
  onCourtPvp?: () => void
}) {
  if (arcade.page) {
    return (
      <>
        {arcade.page === 'solo' || arcade.page === 'board' ? arcade.sessionCard : null}
        {arcade.page === 'match' && arcade.canInviteDuel && (
          <div className="arcade-row">
            <button type="button" onClick={arcade.sendReady}>{text.arcade.inviteDuel}</button>
          </div>
        )}
        {arcade.pageBody}
      </>
    )
  }
  return (
    <div className="arcade-page arcade-home">
      {arcade.sessionCard}
      {/* Solo games, then every way to play with a friend in one place. */}
      <h3>{text.arcade.soloHeading}</h3>
      <div className="arcade-list">
        {arcadeGames.filter(({ mode }) => mode !== 'duel').map(({ mode }) => (
          <button key={mode} type="button" onClick={() => onOpen(mode)}><MenuIcon kind={mode === 'board' ? 'blocks' : 'towers'} />{text.arcade.games[mode]}</button>
        ))}
      </div>
      <h3>{text.arcade.friendsHeading}</h3>
      <div className="arcade-list arcade-friends">
        {onCourtPvp && <button type="button" onClick={onCourtPvp}>
          <MenuIcon kind="friends" /><span>{text.menu.playPvp}<small>{text.arcade.friendHints.court}</small></span>
        </button>}
        <button type="button" onClick={() => onOpen('duel')}>
          <MenuIcon kind="towers" /><span>{text.arcade.games.duel}<small>{text.arcade.friendHints.duel}</small></span>
        </button>
        <button type="button" onClick={() => onOpen('city')}>
          <MenuIcon kind="city" /><span>{text.arcade.sharedCity}<small>{text.arcade.friendHints.city}</small></span>
        </button>
        {onClub && <button type="button" onClick={onClub}>
          <MenuIcon kind="music" /><span>{text.club.open}<small>{text.arcade.friendHints.club}</small></span>
        </button>}
      </div>
      <h3>{text.arcade.actions}</h3>
      <div className="arcade-gestures">
        {gestures.map((a) => (
          <button key={a} type="button" onClick={() => arcade.perform(a)}>
            {text.arcade.gestures[a] ?? a} · {keys.City[a].replace('Key', '')}
          </button>
        ))}
      </div>
    </div>
  )
}

// Walking-HUD badge for Arcade toasts, friend invites and a live Shared City
// room. Rendered outside <main>; it has no dialog of its own any more.
export function ArcadeNotice({ arcade, chrome }: { arcade: ArcadeHubView; chrome?: { lobby: boolean }; text?: Copy }) {
  return <>{chrome?.lobby ? arcade.notice : null}</>
}
