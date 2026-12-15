import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import type { GameController } from './court'
import { resolveWsUrl } from './multiplayer/client'
import { npcRoster } from './cityGame'
import { allowed, defaults, load, mapped, save, type Keys, type Mode } from './controls'
import { gestures, type Gesture, type Pair } from './skyline'
import './arcadeHub.css'
const Board = lazy(() => import('./FiveBoard'))
// On case-insensitive filesystems, an extensionless import can resolve to skyline.ts.
const Skyline = lazy(() => import('./SkylineRound'))
export const arcadeGames = [
  { mode: 'solo', label: 'Skyline · Solo' },
  { mode: 'duel', label: 'Skyline · 1v1' },
  { mode: 'board', label: 'Five in a Row' },
] as const
export type ArcadeGame = (typeof arcadeGames)[number]['mode']
type Page = 'home' | 'actions' | 'controls' | 'city' | 'match' | '' | ArcadeGame
function Settings({ keys, update }: { keys: Keys; update: (value: Keys) => void }) {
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
      <h2>Controls</h2>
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
            {m}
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
          {name}
          <kbd>{edit === name ? 'Press key…' : keys[mode][name].replace('Key', '')}</kbd>
        </button>
      ))}
      {swap && (
        <button onClick={() => change(keys[mode][swap], swap)}>
          Swap {edit} with {swap}?
        </button>
      )}
      <button
        onClick={() => {
          update(defaults)
          capture('')
          conflict('')
        }}
      >
        Restore defaults
      </button>
    </>
  )
}
const replies = ['Whoa!', 'Hey!', 'Ouch!', 'Let’s dance!', 'Dizzy!', 'One, two, three…', 'Not cool.']
export function ArcadeHub({
  game,
  keys,
  update,
  lock,
  launch,
  shortcutsBlocked,
}: {
  game: GameController
  shortcutsBlocked: boolean
  keys: Keys
  update: (value: Keys) => void
  lock: (on: boolean) => void
  launch: React.RefObject<((mode: ArcadeGame) => void) | null>
}) {
  const [page, open] = useState<Page>(''),
    [pair, setPair] = useState<Pair | null>(null),
    [seat, index] = useState(0)
  const [status, report] = useState(''),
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
    report(token ? 'Reconnecting…' : 'Connecting…')
    const ws = new WebSocket(resolveWsUrl())
    socket.current = ws
    let initial = true
    ws.onopen = () => {
      if (ws === socket.current) send({ op: id ? 'join' : 'create', kind, code: id, token: token || undefined })
    }
    ws.onmessage = (e) => {
      if (ws !== socket.current) return
      const m = JSON.parse(e.data)
      if (m.end || m.type === 'error') {
        disconnect()
        setPair(null)
        report(m.end || m.message)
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
        if (m.pose.seq !== lastSeq.current && m.pose.action) say(`Friend · ${m.pose.action}`)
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
        report('Reconnecting…')
        retry.current = window.setTimeout(() => connect(kind, id, token, until || Date.now() + 13000), 700)
      } else {
        disconnect()
        setPair(null)
        report('Connection lost. Try again.')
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
      lock(false)
    }
  }, [game])
  useEffect(() => {
    if (toast) {
      const id = setTimeout(() => say(''), 1800)
      return () => clearTimeout(id)
    }
  }, [toast])
  useEffect(() => {
    lock(!!page)
    if (page) {
      document.exitPointerLock?.()
      game.clearLobbyKeys()
      game.setLobbyMove(0, 0)
      dialog.current?.showModal()
      dialog.current?.querySelector<HTMLElement>('button:not(:disabled)')?.focus({ preventScroll: true })
    } else dialog.current?.close()
  }, [page])
  function perform(a: Gesture) {
    const who = game.social.perform(a)
    say(who ? `${who} · ${replies[gestures.indexOf(a)]}` : a === 'Middle finger' ? '🖕' : a)
    open('')
  }
  const npc = npcRoster.find((n) => n.name === target)
  function interact() {
    if (target === 'Friend') open('home')
    else if (npc) say(`${npc.name}: ${npc.lines[Math.floor(Math.random() * 2)]}`)
  }
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (
        page || shortcutsBlocked ||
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
  }, [page, keys, game, target, shortcutsBlocked])
  function back() {
    if (page === 'match' || page === 'city' || page === 'duel') {
      if (pair?.kind === 'city' && pair.phase === 'result') send({ op: 'city' })
      else leave()
    } else open(page === 'home' || page === 'actions' ? '' : 'home')
  }
  return (
    <>
      <div className="hub-launch">
        <button onClick={() => open('home')}>Arcade</button>
        <button onClick={() => open('actions')}>Actions</button>
        <button onClick={() => perform('Jump')}>Jump</button>
      </div>
      {(toast || target || pair?.phase === 'city') && (
        <div className="hub-notice" role="status">
          {toast ||
            status ||
            (target ? (
              <button onClick={interact}>{target === 'Friend' ? 'Friend · Invite' : `Talk · ${target}`}</button>
            ) : (
              `${pair?.code} · ${pair?.online.filter(Boolean).length}/2`
            ))}
          {pair?.phase === 'city' && pair.invite !== -1 && (
            <>
              {pair.invite !== seat && <button onClick={() => send({ op: 'ready' })}>Accept duel</button>}
              <button onClick={() => send({ op: 'city' })}>
                {pair.invite === seat ? 'Cancel invite' : 'Decline'}
              </button>
            </>
          )}
        </div>
      )}
      <dialog
        ref={dialog}
        className="hub"
        aria-label="Bình Minh Arcade"
        onCancel={(e) => {
          e.preventDefault()
          back()
        }}
      >
        <div className="hub-inner">
          <Suspense fallback={<p>Loading…</p>}>
            {page === 'home' && (
              <>
                <h2>Bình Minh Arcade</h2>
                {pair ? (
                  <>
                    <p>
                      Shared city · {pair.code} · {seat ? 'Guest' : 'Host'}
                    </p>
                    <button
                      disabled={!pair.online[1 - seat]}
                      onClick={() => {
                        send({ op: 'ready' })
                        open('')
                      }}
                    >
                      Invite to Skyline Duel
                    </button>
                    <button onClick={leave}>Leave room</button>
                  </>
                ) : (
                  <>
                    {arcadeGames.map(({ mode, label }) => (
                      <button key={mode} onClick={() => open(mode)}>{label}</button>
                    ))}
                    <button onClick={() => open('city')}>Shared city</button>
                  </>
                )}
                <button onClick={() => open('controls')}>Keyboard settings</button>
                <button
                  aria-pressed={hidden}
                  onClick={() => {
                    hide(!hidden)
                    save('hideGestures', !hidden)
                  }}
                >
                  Hide rude gestures: {hidden ? 'On' : 'Off'}
                </button>
              </>
            )}
            {page === 'actions' && (
              <>
                <h2>{target || 'Actions'}</h2>
                <div>
                  {gestures.map((a) => (
                    <button key={a} onClick={() => perform(a)}>
                      {a} · {keys.City[a].replace('Key', '')}
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => {
                    game.social.perform(null)
                    open('')
                  }}
                >
                  Stop
                </button>
              </>
            )}
            {page === 'controls' && <Settings keys={keys} update={update} />}
            {page === 'board' && <Board keys={keys} />}
            {page === 'solo' && <Skyline keys={keys} pair={null} seat={0} send={send} clock={clock} />}
            {(page === 'duel' || page === 'city') && (
              <>
                <h2>{page === 'city' ? 'Shared city' : 'Skyline Duel'}</h2>
                <p>{status || 'Share a four-character code with a friend.'}</p>
                <button disabled={status.endsWith('…')} onClick={() => connect(page)}>
                  Create room
                </button>
                <input
                  placeholder="Room code"
                  aria-label="Room code"
                  maxLength={4}
                  value={code}
                  onChange={(e) => type(e.target.value.toUpperCase().trim())}
                />
                <button disabled={code.length !== 4 || status.endsWith('…')} onClick={() => connect(page, code)}>
                  Join
                </button>
              </>
            )}
            {page === 'match' && pair && (
              <>
                <small>
                  {status || `${pair.code} · ${seat ? 'Guest' : 'Host'} · ${pair.online.filter(Boolean).length}/2`}
                </small>
                {pair.phase === 'ready' ? (
                  <>
                    <h2>Skyline Duel</h2>
                    <p>20 drops · four seconds each. Center floors to score combos.</p>
                    <button disabled={pair.ready[seat]} onClick={() => send({ op: 'ready' })}>
                      {pair.ready[seat] ? 'Waiting for friend…' : 'Ready'}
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
              ? 'Leave & forfeit'
              : page === 'home'
                ? 'Close'
                : 'Back'}
          </button>
        </div>
      </dialog>
    </>
  )
}
