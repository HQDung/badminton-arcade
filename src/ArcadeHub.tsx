import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import type { GameController } from './court'
import { resolveWsUrl } from './multiplayer/client'
import { arcadeStatusText, copyFor, defaultLocale, type ArcadeStatus, type Copy } from './i18n'
import { allowed, defaults, load, mapped, save, type Keys, type Mode } from './controls'
import { gestures, type Gesture, type Pair } from './skyline'
import type { ShellChrome } from './shellUi'
import './arcadeHub.css'
const Board = lazy(() => import('./FiveBoard'))
// On case-insensitive filesystems, an extensionless import can resolve to skyline.ts.
const Skyline = lazy(() => import('./SkylineRound'))
// Labels come from the locale dictionary (arcade.games); only the modes live here.
export const arcadeGames = [
  { mode: 'solo' },
  { mode: 'duel' },
  { mode: 'board' },
] as const
export type ArcadeGame = (typeof arcadeGames)[number]['mode']
type Page = 'home' | 'actions' | 'controls' | 'city' | 'match' | '' | ArcadeGame
function Settings({ keys, update, text }: { keys: Keys; update: (value: Keys) => void; text: Copy }) {
  const [mode, choose] = useState<Mode>('City'),
    [edit, capture] = useState(''),
    [swap, conflict] = useState('')
  function change(code: string, other = '') {
    const next = { ...keys[mode], [edit]: code }
    if (other) next[other] = keys[mode][edit]
    update({ ...keys, [mode]: next })
    capture('')
    conflict('')
  }
  return (
    <>
      <h2>{text.arcade.controls}</h2>
      <div>
        {(Object.keys(defaults) as Mode[]).map((m) => (
          <button
            key={m}
            aria-pressed={m === mode}
            onClick={() => {
              choose(m)
              capture('')
              conflict('')
            }}
          >
            {text.arcade.modes[m]}
          </button>
        ))}
      </div>
      {Object.keys(defaults[mode]).map((name) => (
        <button
          key={name}
          className="binding"
          onClick={() => {
            capture(name)
            conflict('')
          }}
          onKeyDown={(e) => {
            if (edit !== name || e.code === 'Tab') return
            e.preventDefault()
            e.stopPropagation()
            if (e.code === 'Escape') {
              capture('')
              conflict('')
              return
            }
            if (!allowed(e.code) || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return
            const other = Object.keys(keys[mode]).find((k) => k !== name && keys[mode][k] === e.code)
            if (other) conflict(other)
            else change(e.code)
          }}
        >
          {text.arcade.bindings[name] ?? name}
          <kbd>{edit === name ? text.arcade.pressKey : keys[mode][name].replace('Key', '')}</kbd>
        </button>
      ))}
      {swap && (
        <button onClick={() => change(keys[mode][swap], swap)}>
          {text.arcade.swap(text.arcade.bindings[edit] ?? edit, text.arcade.bindings[swap] ?? swap)}
        </button>
      )}
      <button
        onClick={() => {
          update(defaults)
          capture('')
          conflict('')
        }}
      >
        {text.arcade.restore}
      </button>
    </>
  )
}
export function ArcadeHub({
  game,
  keys,
  update,
  lock,
  launch,
  chrome,
  text = copyFor[defaultLocale],
}: {
  game: GameController
  keys: Keys
  update: (value: Keys) => void
  lock: (on: boolean) => void
  launch: React.RefObject<((mode: ArcadeGame) => void) | null>
  chrome?: ShellChrome
  text?: Copy
}) {
  const [page, open] = useState<Page>(''),
    [pair, setPair] = useState<Pair | null>(null),
    [seat, index] = useState(0)
  const [status, report] = useState<ArcadeStatus>(''),
    [code, type] = useState(''),
    [target, aim] = useState(''),
    [toast, say] = useState('')
  const [hidden, hide] = useState(() => load('hideGestures', false))
  const muted = useRef(hidden)
  muted.current = hidden
  const dialog = useRef<HTMLDialogElement>(null),
    socket = useRef<WebSocket | null>(null),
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
    game.social.receive(null)
    lastSeq.current = -1
  }
  function leave() {
    disconnect()
    setPair(null)
    report('')
    open('')
  }
  function connect(kind: 'city' | 'duel', id = '', token = '', until = 0) {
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
        game.social.receive(m.pose)
        if (m.pose.seq !== lastSeq.current && m.pose.action) say(text.arcade.performed(text.arcade.friend, text.arcade.gestures[m.pose.action] ?? m.pose.action))
        lastSeq.current = m.pose.seq
        return
      }
      if (m.state) {
        const next: Pair = m.state
        if (initial) offset.current = m.now - Date.now()
        if (next.phase !== 'city' || !next.online.every(Boolean)) game.social.receive(null)
        if (initial || room.current?.phase !== next.phase) open(next.phase === 'city' ? '' : 'match')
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
      }
    }
  }
  useEffect(() => {
    launch.current = (mode) => open(room.current ? 'home' : mode)
    return () => {
      launch.current = null
    }
  }, [launch])
  useEffect(() => {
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
  useEffect(() => {
    if (toast) {
      const id = setTimeout(() => say(''), 1800)
      return () => clearTimeout(id)
    }
  }, [toast])
  useEffect(() => {
    // The page is the source of truth for "the Arcade sheet owns the screen";
    // a remote Shared City sync opens/closes pages on its own, so report every
    // change through lock() and let App decide which overlay wins.
    lock(!!page)
  }, [page])
  // The Arcade dialog is the one overlay `chrome.overlay === 'arcade'` allows:
  // local keys, remote joins and another sheet all resolve through that rule.
  useEffect(() => {
    const element = dialog.current
    if (chrome?.overlay === 'arcade' && page && element) {
      document.exitPointerLock?.()
      game.clearLobbyKeys()
      game.setLobbyMove(0, 0)
      if (!element.open) element.showModal()
      element.querySelector<HTMLElement>('button:not(:disabled)')?.focus({ preventScroll: true })
    } else if (element?.open) element.close()
  }, [chrome?.overlay, !!page])
  function perform(a: Gesture) {
    const who = game.social.perform(a)
    say(who ? text.arcade.performed(who, text.arcade.reply[gestures.indexOf(a)] ?? text.arcade.gestures[a] ?? a)
      : a === 'Middle finger' ? '🖕' : text.arcade.gestures[a] ?? a)
    open('')
  }
  // Only the Friend target is reachable: the social target names a neighbour
  // node, and the lobby creates none today.
  function interact() {
    if (target === 'Friend') open('home')
  }
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (
        page ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.target instanceof HTMLInputElement ||
        document.querySelector('main [role="dialog"]')
      )
        return
      const key = mapped(keys, 'City', e.code)
      if (key === 'KeyE' && target && (target === 'Friend' || !document.getElementById('city-action-pill'))) {
        e.preventDefault()
        if (!e.repeat) interact()
        return
      }
      const action = gestures.find((a) => defaults.City[a] === key)
      if (key !== 'KeyM' && !action) return
      if (e.code === 'Space' && e.target instanceof HTMLButtonElement && e.target.matches(':focus-visible')) return
      e.preventDefault()
      if (!e.repeat) {
        if (action) perform(action)
        else open('home')
      }
    }
    window.addEventListener('keydown', shortcut, true)
    return () => window.removeEventListener('keydown', shortcut, true)
  }, [page, keys, game, target])
  function back() {
    if (page === 'match' || page === 'city' || page === 'duel') {
      if (pair?.kind === 'city' && pair.phase === 'result') send({ op: 'city' })
      else leave()
    } else open(page === 'home' || page === 'actions' ? '' : 'home')
  }
  const statusLine = arcadeStatusText(status, text)
  const pendingRoom = status !== '' && (status.kind === 'connecting' || status.kind === 'reconnecting')
  return (
    <>
      {chrome?.lobby && (
      <div className="hub-launch">
        <button onClick={() => open('home')}>{text.arcade.launch}</button>
        <button onClick={() => open('actions')}>{text.arcade.actions}</button>
        <button onClick={() => perform('Jump')}>{text.arcade.gestures.Jump}</button>
      </div>
      )}
      {chrome?.lobby && (toast || target || pair?.phase === 'city') && (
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
      )}
      <dialog
        ref={dialog}
        className="hub"
        aria-label={text.arcade.aria}
        onCancel={(e) => {
          e.preventDefault()
          back()
        }}
      >
        <div className="hub-inner">
          <Suspense fallback={<p>{text.arcade.loading}</p>}>
            {page === 'home' && (
              <>
                <h2>{text.arcade.title}</h2>
                {pair ? (
                  <>
                    <p>
                      {text.arcade.sharedCity} · {pair.code} · {seat ? text.arcade.guest : text.arcade.host}
                    </p>
                    <button
                      disabled={!pair.online[1 - seat]}
                      onClick={() => {
                        send({ op: 'ready' })
                        open('')
                      }}
                    >
                      {text.arcade.inviteDuel}
                    </button>
                    <button onClick={leave}>{text.arcade.leaveRoom}</button>
                  </>
                ) : (
                  <>
                    {arcadeGames.map(({ mode }) => (
                      <button key={mode} onClick={() => open(mode)}>{text.arcade.games[mode]}</button>
                    ))}
                    <button onClick={() => open('city')}>{text.arcade.sharedCity}</button>
                  </>
                )}
                <button onClick={() => open('controls')}>{text.arcade.keyboard}</button>
                <button
                  aria-pressed={hidden}
                  onClick={() => {
                    hide(!hidden)
                    save('hideGestures', !hidden)
                  }}
                >
                  {text.arcade.hideRude(hidden)}
                </button>
              </>
            )}
            {page === 'actions' && (
              <>
                <h2>{target || text.arcade.actions}</h2>
                <div>
                  {gestures.map((a) => (
                    <button key={a} onClick={() => perform(a)}>
                      {text.arcade.gestures[a] ?? a} · {keys.City[a].replace('Key', '')}
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => {
                    game.social.perform(null)
                    open('')
                  }}
                >
                  {text.arcade.stop}
                </button>
              </>
            )}
            {page === 'controls' && <Settings keys={keys} update={update} text={text} />}
            {page === 'board' && <Board keys={keys} />}
            {page === 'solo' && <Skyline keys={keys} pair={null} seat={0} send={send} clock={clock} />}
            {(page === 'duel' || page === 'city') && (
              <>
                <h2>{page === 'city' ? text.arcade.sharedCity : text.arcade.duel}</h2>
                <p>{statusLine || text.arcade.share}</p>
                <button disabled={pendingRoom} onClick={() => connect(page)}>
                  {text.arcade.createRoom}
                </button>
                <input
                  placeholder={text.arcade.roomCode}
                  aria-label={text.arcade.roomCode}
                  maxLength={4}
                  value={code}
                  onChange={(e) => type(e.target.value.toUpperCase().trim())}
                />
                <button disabled={code.length !== 4 || pendingRoom} onClick={() => connect(page, code)}>
                  {text.arcade.join}
                </button>
              </>
            )}
            {page === 'match' && pair && (
              <>
                <small>
                  {statusLine || text.arcade.matchLine(pair.code, seat ? text.arcade.guest : text.arcade.host, pair.online.filter(Boolean).length)}
                </small>
                {pair.phase === 'ready' ? (
                  <>
                    <h2>{text.arcade.duel}</h2>
                    <p>{text.arcade.duelIntro}</p>
                    <button disabled={pair.ready[seat]} onClick={() => send({ op: 'ready' })}>
                      {pair.ready[seat] ? text.arcade.waitingFriend : text.arcade.ready}
                    </button>
                  </>
                ) : (
                  <Skyline keys={keys} pair={pair} seat={seat} send={send} clock={clock} />
                )}
              </>
            )}
          </Suspense>
          <button className="hub-back" onClick={back}>
            {page === 'match' && pair?.phase === 'playing'
              ? text.arcade.leaveForfeit
              : page === 'home'
                ? text.arcade.close
                : text.arcade.back}
          </button>
        </div>
      </dialog>
    </>
  )
}
