import { useCallback, useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import type { Copy } from '../../../i18n'
import { Sheet } from '../../../Sheet'
import { ActionIcon } from '../../../actionIcons'
import { computeJoystick } from '../../../joystick'
import { tellPlayed } from '../../../plays'
import {
  BOXING_DEFAULT_FIGHTERS,
  BOXING_DT,
  BOXING_MAX_FIGHTERS,
  BOXING_MIN_FIGHTERS,
  aliveCount,
  boxingRewardXu,
  createBoxingMatch,
  createSoloRoster,
  type BoxingDifficulty,
  type BoxingMatch,
} from '../gameplay/boxingRules'
import { stepBoxingTick } from '../gameplay/boxingSim.hot'
import { stepBoxingBots } from '../gameplay/boxingBot'
import {
  boxingSocketUrl,
  type BoxingRoomError,
  type BoxingRoomEvent,
  type BoxingSeatView,
} from '../gameplay/boxingRoomProtocol'
import { createBoxingAudio } from '../rendering/boxingAudio'
import { mountBoxingStage, type BoxingStageController } from '../rendering/boxingStage'
import { boxingStorageKey, readBoxingSave, recordBoxingMatch, type BoxingSave } from '../save/boxingSave'
import './boxing.css'

export type BoxingGameProps = {
  text: Copy
  playerName: string
  playerLook?: string | null
  muted: boolean
  onEarnXu: (amount: number) => void
  onClose: () => void
}

type ModeTab = 'solo' | 'online'
type Screen = 'menu' | 'room-lobby' | 'playing' | 'result'

type HudSnapshot = {
  phase: 'countdown' | 'fighting' | 'finished'
  countdownSec: number
  suddenDeath: boolean
  alive: number
  winnerIndex: number
  fighters: { id: string; name: string; color: string; daze: number; alive: boolean; kos: number }[]
}

const FIGHTER_COUNTS = [2, 3, 4, 5, 6] as const
const DIFFICULTIES: readonly BoxingDifficulty[] = ['chill', 'brawl', 'pro']

export function BoxingGame({ text, playerName, playerLook, muted, onEarnXu, onClose }: BoxingGameProps) {
  const bText = text.boxing
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const stageRef = useRef<BoxingStageController | null>(null)
  const audioRef = useRef<ReturnType<typeof createBoxingAudio> | null>(null)

  const [screen, setScreen] = useState<Screen>('menu')
  const [modeTab, setModeTab] = useState<ModeTab>('solo')
  const [fighterCount, setFighterCount] = useState<number>(BOXING_DEFAULT_FIGHTERS)
  const [difficulty, setDifficulty] = useState<BoxingDifficulty>('brawl')
  const [fillBots, setFillBots] = useState<boolean>(true)
  const [joinCode, setJoinCode] = useState('')
  const [roomCode, setRoomCode] = useState('')
  const [isHost, setIsHost] = useState(false)
  const [seats, setSeats] = useState<BoxingSeatView[]>([])
  const [netError, setNetError] = useState<BoxingRoomError | 'disconnected' | null>(null)
  const [koBanner, setKoBanner] = useState<string | null>(null)
  const [chargingUi, setChargingUi] = useState(false)
  const [stickOffset, setStickOffset] = useState({ x: 0, y: 0 })
  const [hud, setHud] = useState<HudSnapshot | null>(null)
  const [save, setSave] = useState<BoxingSave>(() => readBoxingSave(localStorage.getItem(boxingStorageKey)))
  const [lastReward, setLastReward] = useState(0)

  const matchRef = useRef<BoxingMatch | null>(null)
  const localIndexRef = useRef(0)
  const localSeatIdRef = useRef('player')
  const onlineRef = useRef(false)
  const wsRef = useRef<WebSocket | null>(null)
  const settledRef = useRef(false)

  // Live player input state
  const inputRef = useRef({ moveX: 0, moveZ: 0, punchHeld: false, dash: false })
  const keysRef = useRef<Set<string>>(new Set())
  const stickRef = useRef<{ id: number | null; ox: number; oy: number }>({ id: null, ox: 0, oy: 0 })
  const koTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const flashKo = useCallback((msg: string) => {
    setKoBanner(msg)
    if (koTimerRef.current) clearTimeout(koTimerRef.current)
    koTimerRef.current = setTimeout(() => setKoBanner(null), 1800)
  }, [])

  // Mount 3D stage & audio once
  useEffect(() => {
    const audio = createBoxingAudio(muted)
    audioRef.current = audio
    const canvas = canvasRef.current
    if (canvas) {
      const stage = mountBoxingStage(canvas)
      stageRef.current = stage
      // Show an idle preview ring with 4 fighters standing in corners
      const preview = createBoxingMatch(createSoloRoster(playerName, BOXING_DEFAULT_FIGHTERS, playerLook), 'brawl')
      stage.syncRoster(preview, 0)
      stage.stepVisuals(preview, 0, 0)
      const onResize = () => stage.resize()
      window.addEventListener('resize', onResize)
      return () => {
        window.removeEventListener('resize', onResize)
        stage.dispose()
        stageRef.current = null
        audio.dispose()
        audioRef.current = null
      }
    }
    return () => {
      audio.dispose()
      audioRef.current = null
    }
  }, [playerLook, playerName])

  useEffect(() => {
    audioRef.current?.setMuted(muted)
  }, [muted])

  const closeSocket = useCallback(() => {
    const ws = wsRef.current
    wsRef.current = null
    if (ws) {
      try {
        if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'boxing_leave' }))
        ws.close()
      } catch { /* ignore */ }
    }
  }, [])

  useEffect(() => () => {
    closeSocket()
    if (koTimerRef.current) clearTimeout(koTimerRef.current)
  }, [closeSocket])

  const publishHud = useCallback((match: BoxingMatch) => {
    setHud({
      phase: match.phase,
      countdownSec: match.countdownSec,
      suddenDeath: match.suddenDeath,
      alive: aliveCount(match),
      winnerIndex: match.winnerIndex,
      fighters: match.fighters.map((f) => ({
        id: f.id,
        name: f.name,
        color: f.color,
        daze: Math.round(f.daze),
        alive: f.alive,
        kos: f.kos,
      })),
    })
  }, [])

  const settleMatch = useCallback((match: BoxingMatch) => {
    if (settledRef.current) return
    settledRef.current = true
    const idx = localIndexRef.current
    const won = match.winnerIndex === idx && idx >= 0
    const kos = idx >= 0 && idx < match.fighters.length ? match.fighters[idx].kos : 0
    const reward = boxingRewardXu(won, kos, match.fighters.length)
    setLastReward(reward)
    onEarnXu(reward)
    tellPlayed()
    const nextSave = recordBoxingMatch(save, won, kos)
    setSave(nextSave)
    try { localStorage.setItem(boxingStorageKey, JSON.stringify(nextSave)) } catch { /* ignore */ }
    if (won) audioRef.current?.victory()
    else audioRef.current?.bell(3)
    setScreen('result')
  }, [onEarnXu, save])

  const startSolo = useCallback(() => {
    closeSocket()
    onlineRef.current = false
    settledRef.current = false
    localIndexRef.current = 0
    localSeatIdRef.current = 'player'
    const seed = (Date.now() ^ 73129) >>> 0
    const match = createBoxingMatch(createSoloRoster(playerName, fighterCount, playerLook), difficulty, seed)
    matchRef.current = match
    stageRef.current?.syncRoster(match, 0)
    publishHud(match)
    audioRef.current?.bell(2)
    setScreen('playing')
  }, [closeSocket, difficulty, fighterCount, playerLook, playerName, publishHud])

  const connectOnline = useCallback((action: 'create' | 'join') => {
    closeSocket()
    setNetError(null)
    const ws = new WebSocket(boxingSocketUrl())
    wsRef.current = ws
    onlineRef.current = true

    ws.addEventListener('open', () => {
      if (action === 'create') {
        ws.send(JSON.stringify({
          type: 'boxing_create',
          name: playerName,
          look: playerLook ?? null,
          maxFighters: fighterCount,
          fillBots,
        }))
      } else {
        ws.send(JSON.stringify({
          type: 'boxing_join',
          code: joinCode.trim().toUpperCase(),
          name: playerName,
          look: playerLook ?? null,
        }))
      }
    })

    ws.addEventListener('message', (ev) => {
      let msg: BoxingRoomEvent
      try { msg = JSON.parse(String(ev.data)) as BoxingRoomEvent } catch { return }
      if (msg.type === 'boxing_error') {
        setNetError(msg.code)
        return
      }
      if (msg.type === 'boxing_joined') {
        setRoomCode(msg.code)
        localSeatIdRef.current = msg.seat
        setIsHost(msg.host)
        setScreen('room-lobby')
        return
      }
      if (msg.type === 'boxing_state') {
        setRoomCode(msg.code)
        setSeats(msg.seats)
        const meSeat = msg.seats.find((s) => s.id === localSeatIdRef.current)
        if (meSeat) setIsHost(meSeat.host)

        if (msg.phase === 'lobby') {
          setScreen('room-lobby')
          return
        }

        // Hydrate / update match state from authoritative server snapshot
        let m = matchRef.current
        if (!m || m.fighters.length !== msg.fighters.length || m.fighters[0]?.id !== msg.fighters[0]?.id) {
          m = createBoxingMatch(
            msg.fighters.map((f) => ({ id: f.id, name: f.name, color: f.color, look: f.look, bot: f.bot })),
            'brawl',
          )
          matchRef.current = m
          settledRef.current = false
          localIndexRef.current = Math.max(0, msg.fighters.findIndex((f) => f.id === localSeatIdRef.current))
          stageRef.current?.syncRoster(m, localIndexRef.current)
          audioRef.current?.bell(2)
        }
        const prevPhase = m.phase
        m.phase = msg.phase
        m.countdownSec = msg.countdownSec
        m.elapsedSec = msg.elapsedSec
        m.suddenDeath = msg.suddenDeath
        m.winnerIndex = msg.winnerIndex
        m.lastKoVictim = msg.lastKoVictim
        m.lastKoAttacker = msg.lastKoAttacker
        m.lastHitPower = msg.lastHitPower
        for (let i = 0; i < msg.fighters.length; i++) {
          const src = msg.fighters[i]
          const dst = m.fighters[i]
          dst.x = src.x
          dst.y = src.y
          dst.z = src.z
          dst.vx = src.vx
          dst.vy = src.vy
          dst.vz = src.vz
          dst.yaw = src.yaw
          dst.daze = src.daze
          dst.alive = src.alive
          dst.stunSec = src.stunSec
          dst.punchActiveSec = src.punchActiveSec
          dst.chargeSec = src.chargeSec
          dst.kos = src.kos
        }
        if (msg.lastHitPower > 6) audioRef.current?.punch(msg.lastHitPower)
        if (msg.lastKoVictim >= 0 && msg.lastKoVictim < msg.fighters.length) {
          audioRef.current?.ko()
          flashKo(bText.koNotice(msg.fighters[msg.lastKoVictim].name))
        }
        if (prevPhase !== 'fighting' && msg.phase === 'fighting') audioRef.current?.bell(1)
        publishHud(m)
        if (msg.phase === 'finished') {
          settleMatch(m)
        } else {
          setScreen('playing')
        }
      }
    })

    ws.addEventListener('close', () => {
      if (wsRef.current === ws) {
        wsRef.current = null
        setNetError('disconnected')
      }
    })
  }, [bText, closeSocket, fighterCount, fillBots, flashKo, joinCode, playerLook, playerName, publishHud, settleMatch])

  // Keyboard controls (desktop)
  useEffect(() => {
    if (screen !== 'playing') return
    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code
      keysRef.current.add(code)
      if (code === 'Space' || code === 'KeyJ') {
        e.preventDefault()
        inputRef.current.punchHeld = true
        setChargingUi(true)
      } else if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyK') {
        e.preventDefault()
        inputRef.current.dash = true
        audioRef.current?.dash()
      }
    }
    const onKeyUp = (e: KeyboardEvent) => {
      const code = e.code
      keysRef.current.delete(code)
      if (code === 'Space' || code === 'KeyJ') {
        inputRef.current.punchHeld = false
        setChargingUi(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      keysRef.current.clear()
    }
  }, [screen])

  // Main render + simulation loop
  useEffect(() => {
    if (screen !== 'playing' && screen !== 'result') return
    let raf = 0
    let last = performance.now()
    let acc = 0
    let hudSkip = 0
    let netSkip = 0

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const match = matchRef.current
      if (match) {
        // Combine keyboard + touch joystick
        const keys = keysRef.current
        let kx = 0
        let kz = 0
        // Right-handed scene with camera on -Z looking +Z: screen-left is +X, screen-right is -X, screen-up is +Z.
        if (keys.has('KeyA') || keys.has('ArrowLeft')) kx += 1
        if (keys.has('KeyD') || keys.has('ArrowRight')) kx -= 1
        if (keys.has('KeyW') || keys.has('ArrowUp')) kz += 1
        if (keys.has('KeyS') || keys.has('ArrowDown')) kz -= 1
        const mx = Math.abs(kx) > 0.05 ? kx : inputRef.current.moveX
        const mz = Math.abs(kz) > 0.05 ? kz : inputRef.current.moveZ

        if (!onlineRef.current) {
          // Local authoritative 60Hz loop
          const local = match.fighters[localIndexRef.current]
          if (local) {
            local.inputX = mx
            local.inputZ = mz
            local.inputPunchHeld = inputRef.current.punchHeld
            if (inputRef.current.dash) {
              local.inputDash = true
              inputRef.current.dash = false
            }
          }
          acc += dt
          let prevPhase = match.phase
          while (acc >= BOXING_DT) {
            acc -= BOXING_DT
            stepBoxingBots(match)
            stepBoxingTick(match, BOXING_DT)
            if (prevPhase === 'countdown' && match.phase === 'fighting') audioRef.current?.bell(1)
            prevPhase = match.phase
            if (match.lastHitPower > 6) audioRef.current?.punch(match.lastHitPower)
            if (match.lastKoVictim >= 0) {
              audioRef.current?.ko()
              flashKo(bText.koNotice(match.fighters[match.lastKoVictim].name))
            }
            if (match.phase === 'finished') {
              settleMatch(match)
              break
            }
          }
          hudSkip += 1
          if (hudSkip >= 4 || match.phase === 'finished') {
            hudSkip = 0
            publishHud(match)
          }
        } else {
          // Send player input to server at ~30Hz
          netSkip += 1
          const ws = wsRef.current
          if (ws && ws.readyState === WebSocket.OPEN && (netSkip >= 2 || inputRef.current.dash)) {
            netSkip = 0
            ws.send(JSON.stringify({
              type: 'boxing_input',
              moveX: mx,
              moveZ: mz,
              punchHeld: inputRef.current.punchHeld,
              dash: inputRef.current.dash,
            }))
            inputRef.current.dash = false
          }
        }

        stageRef.current?.stepVisuals(match, localIndexRef.current, dt)
      }
      raf = requestAnimationFrame(loop)
    }

    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [bText, flashKo, publishHud, screen, settleMatch])

  // Touch virtual joystick handlers
  const onStickDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (stickRef.current.id !== null) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const rect = e.currentTarget.getBoundingClientRect()
    stickRef.current = { id: e.pointerId, ox: rect.left + rect.width / 2, oy: rect.top + rect.height / 2 }
    const j = computeJoystick(stickRef.current.ox, stickRef.current.oy, e.clientX, e.clientY, 52)
    inputRef.current.moveX = -j.vector.x
    inputRef.current.moveZ = -j.vector.y
    setStickOffset({ x: j.knobX, y: j.knobY })
  }

  const onStickMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (stickRef.current.id !== e.pointerId) return
    const j = computeJoystick(stickRef.current.ox, stickRef.current.oy, e.clientX, e.clientY, 52)
    inputRef.current.moveX = -j.vector.x
    inputRef.current.moveZ = -j.vector.y
    setStickOffset({ x: j.knobX, y: j.knobY })
  }

  const onStickUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (stickRef.current.id !== e.pointerId) return
    stickRef.current.id = null
    inputRef.current.moveX = 0
    inputRef.current.moveZ = 0
    setStickOffset({ x: 0, y: 0 })
  }

  const onPunchDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    inputRef.current.punchHeld = true
    setChargingUi(true)
  }

  const onPunchUp = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.preventDefault()
    inputRef.current.punchHeld = false
    setChargingUi(false)
  }

  const onDashTap = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.preventDefault()
    inputRef.current.dash = true
    audioRef.current?.dash()
  }

  const handleExit = () => {
    closeSocket()
    onClose()
  }

  const handleRematch = () => {
    if (onlineRef.current && wsRef.current?.readyState === WebSocket.OPEN) {
      settledRef.current = false
      wsRef.current.send(JSON.stringify({ type: 'boxing_rematch' }))
    } else {
      startSolo()
    }
  }

  const winnerName = hud && hud.winnerIndex >= 0 && hud.fighters[hud.winnerIndex]
    ? hud.fighters[hud.winnerIndex].name
    : bText.draw
  const localWon = hud !== null && hud.winnerIndex === localIndexRef.current
  const localKos = hud && hud.fighters[localIndexRef.current] ? hud.fighters[localIndexRef.current].kos : 0

  return (
    <div className="boxing-overlay">
      <canvas ref={canvasRef} className="boxing-canvas" />

      <div className="boxing-topbar">
        <button type="button" className="boxing-pill" onClick={handleExit}>
          {bText.leave}
        </button>
        {hud && screen === 'playing' && (
          <div className={hud.suddenDeath ? 'boxing-pill boxing-pill--danger' : 'boxing-pill'}>
            {hud.suddenDeath ? bText.suddenDeath : bText.aliveCount(hud.alive)}
          </div>
        )}
      </div>

      {/* One column: what is said comes under the cards, however many rows they take. */}
      <div className="boxing-heads">
        {hud && screen === 'playing' && (
          <div className="boxing-roster">
            {hud.fighters.map((f, idx) => {
              const isMe = idx === localIndexRef.current
              const heatPct = Math.min(100, Math.round((f.daze / 160) * 100))
              const barColor = f.daze >= 100 ? '#ff5c47' : f.daze >= 50 ? '#ffc53d' : f.color
              return (
                <div
                  key={f.id}
                  className={
                    !f.alive
                      ? 'boxing-card boxing-card--out'
                      : isMe
                        ? 'boxing-card boxing-card--me'
                        : 'boxing-card'
                  }
                >
                  <div className="boxing-card-head">
                    <span className="boxing-card-name">
                      <span className="boxing-chip-dot" style={{ background: f.color }} />
                      <span>{f.name}</span>
                    </span>
                    <span
                      className={
                        f.daze >= 100
                          ? 'boxing-card-daze boxing-card-daze--crit'
                          : f.daze >= 50
                            ? 'boxing-card-daze boxing-card-daze--hot'
                            : 'boxing-card-daze'
                      }
                    >
                      {f.daze}%
                    </span>
                  </div>
                  <div className="boxing-card-bar">
                    <div className="boxing-card-fill" style={{ width: `${heatPct}%`, background: barColor }} />
                  </div>
                </div>
              )
            })}
          </div>
        )}
        {koBanner && screen === 'playing' && <div className="boxing-ko-toast">{koBanner}</div>}
      </div>

      {hud && screen === 'playing' && hud.phase === 'countdown' && (
        <div className="boxing-banner">
          {Math.max(1, Math.ceil(hud.countdownSec))}
        </div>
      )}

      {screen === 'playing' && (
        <div className="boxing-controls">
          <div
            className="boxing-stick-zone"
            onPointerDown={onStickDown}
            onPointerMove={onStickMove}
            onPointerUp={onStickUp}
            onPointerCancel={onStickUp}
            aria-label={bText.moveAria}
          >
            <div
              className="boxing-stick-knob"
              style={{ transform: `translate(${stickOffset.x}px, ${stickOffset.y}px)` }}
            />
          </div>

          <div className="boxing-actions">
            <button type="button" className="boxing-btn-dash" onPointerDown={onDashTap}>
              {bText.dash}
            </button>
            <button
              type="button"
              className={chargingUi ? 'boxing-btn-punch boxing-btn-punch--charging' : 'boxing-btn-punch'}
              onPointerDown={onPunchDown}
              onPointerUp={onPunchUp}
              onPointerCancel={onPunchUp}
            >
              <ActionIcon kind="glove" />
              <span>{bText.punch}</span>
            </button>
          </div>
        </div>
      )}

      <Sheet open={screen === 'menu'} title={bText.title} closeLabel={bText.leave} onClose={handleExit}>
        <div className="boxing-panel">
          <p className="boxing-hint">{bText.rules}</p>

          <div className="boxing-tabs">
            <button
              type="button"
              className={modeTab === 'solo' ? 'boxing-choice boxing-choice--active' : 'boxing-choice'}
              onClick={() => setModeTab('solo')}
            >
              {bText.soloTab}
            </button>
            <button
              type="button"
              className={modeTab === 'online' ? 'boxing-choice boxing-choice--active' : 'boxing-choice'}
              onClick={() => setModeTab('online')}
            >
              {bText.onlineTab}
            </button>
          </div>

          <div className="boxing-section-title">{bText.fightersLabel}</div>
          <div className="boxing-row">
            {FIGHTER_COUNTS.map((n) => (
              <button
                key={n}
                type="button"
                className={fighterCount === n ? 'boxing-choice boxing-choice--active' : 'boxing-choice'}
                onClick={() => setFighterCount(n)}
              >
                {n}
              </button>
            ))}
          </div>

          {modeTab === 'solo' ? (
            <>
              <div className="boxing-section-title">{bText.difficultyLabel}</div>
              <div className="boxing-row">
                {DIFFICULTIES.map((d) => (
                  <button
                    key={d}
                    type="button"
                    className={difficulty === d ? 'boxing-choice boxing-choice--active' : 'boxing-choice'}
                    onClick={() => setDifficulty(d)}
                  >
                    {bText.difficulties[d]}
                  </button>
                ))}
              </div>
              <button type="button" className="boxing-cta" onClick={startSolo}>
                {bText.startSolo}
              </button>
            </>
          ) : (
            <>
              <div className="boxing-row">
                <button
                  type="button"
                  className={fillBots ? 'boxing-choice boxing-choice--active' : 'boxing-choice'}
                  onClick={() => setFillBots((v) => !v)}
                >
                  {fillBots ? bText.fillBotsOn : bText.fillBotsOff}
                </button>
              </div>
              <button type="button" className="boxing-cta" onClick={() => connectOnline('create')}>
                {bText.createRoom}
              </button>
              <div className="boxing-row">
                <input
                  type="text"
                  maxLength={6}
                  className="boxing-code-input"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder={bText.codePlaceholder}
                  aria-label={bText.codePlaceholder}
                />
                <button
                  type="button"
                  className="boxing-choice boxing-choice--active"
                  disabled={joinCode.trim().length !== 6}
                  onClick={() => connectOnline('join')}
                >
                  {bText.joinRoom}
                </button>
              </div>
              {netError && <p className="boxing-error">{bText.errors[netError]}</p>}
            </>
          )}

          {save.matches > 0 && (
            <p className="boxing-hint">{bText.record(save.wins, save.totalKos, save.bestStreak)}</p>
          )}
        </div>
      </Sheet>

      <Sheet open={screen === 'room-lobby'} title={bText.roomTitle} closeLabel={bText.leave} onClose={() => { closeSocket(); setScreen('menu') }}>
        <div className="boxing-panel">
          <div className="boxing-code-badge">{roomCode}</div>
          <div className="boxing-row">
            {seats.map((s) => (
              <div key={s.id} className="boxing-chip">
                <span className="boxing-chip-dot" style={{ background: s.color }} />
                <span>{s.name}</span>
              </div>
            ))}
          </div>
          {netError && <p className="boxing-error">{bText.errors[netError]}</p>}
          {isHost ? (
            <button
              type="button"
              className="boxing-cta"
              disabled={!fillBots && seats.length < BOXING_MIN_FIGHTERS}
              onClick={() => wsRef.current?.send(JSON.stringify({ type: 'boxing_start' }))}
            >
              {bText.startMatch}
            </button>
          ) : (
            <p className="boxing-hint">{bText.waitingHost}</p>
          )}
          <button
            type="button"
            className="boxing-cta boxing-cta--secondary"
            onClick={() => { closeSocket(); setScreen('menu') }}
          >
            {bText.leave}
          </button>
        </div>
      </Sheet>

      <Sheet open={screen === 'result'} title={localWon ? bText.youWin : bText.matchOver} closeLabel={bText.leave} onClose={handleExit}>
        <div className="boxing-panel">
          <p className="boxing-hint">{bText.winnerLine(winnerName)}</p>
          <p className="boxing-hint">{bText.statsLine(localKos, lastReward)}</p>
          <button type="button" className="boxing-cta" onClick={handleRematch}>
            {bText.rematch}
          </button>
          <button type="button" className="boxing-cta boxing-cta--secondary" onClick={handleExit}>
            {bText.backToCity}
          </button>
        </div>
      </Sheet>
    </div>
  )
}

export { BOXING_MAX_FIGHTERS }
