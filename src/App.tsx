import { useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { guidedReceive, hasFireSmashCue, missReason, openingServe, oppositeSide } from './rally'
import type { MatchReview, MissAttempt, Opponent, RallyState } from './rally'
import { gripSettingKey, legacyGripQuestKey, lilacGrip, readGrip } from './grip'
import type { Grip } from './grip'
import { MissFeedback, missTip, reasonLabel } from './ShotReview'
import type { Side } from './game'
import { canDragCourtX, resolveCourtGesture } from './courtGesture'
import { computeJoystick } from './joystick'
import { finePointerQuery, hoverQuery, lookDelta, lookTakesClick, resolveInputMode, shouldRequestLook } from './inputMode'
import type { InputMode } from './inputMode'
import { initialCourtMenu, type CourtMenuState } from './courtMenu'
import { canTapRetry } from './feel'
import type { GameController, ReceiverGuide, TimingCue } from './court'
import { PvpClient } from './multiplayer/client'
import { pvpCountdownLabel } from './multiplayer/pvpScene'
import {
  isValidRoomCode4,
  normalizeRoomCode4,
  type MatchEndReason,
  type NextShot,
  type PlayerRole,
  type RoomPhase,
  type PvpVenue,
  type RoomPlayerInfo,
  type ServerMessage,
} from './multiplayer/protocol'

type PvpState = {
  active: boolean
  roomCode: string
  role: PlayerRole | null
  reconnectToken: string
  venue: PvpVenue
  roomState: RoomPhase
  players: RoomPlayerInfo[]
  streak: number
  serverStartAt: number | null
  currentShot: NextShot | null
  lastResult: Extract<ServerMessage, { type: 'shot_result' }> | null
  matchEnd: { winner: PlayerRole; reason: MatchEndReason; streak: number } | null
  rttMs: number | null
  copied: boolean
}

const initialPvpState: PvpState = {
  active: false,
  roomCode: '',
  role: null,
  reconnectToken: '',
  venue: 'stadium',
  roomState: 'waiting',
  players: [],
  streak: 0,
  serverStartAt: null,
  currentShot: null,
  lastResult: null,
  matchEnd: null,
  rttMs: null,
  copied: false,
}

const movementKey = 'badminton-arcade.movement'
const bestScoreKey = 'badminton-arcade.best-score'
const bestStreakKey = 'badminton-arcade.best-streak'
const walkKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'])
const motionQuery = '(prefers-reduced-motion: reduce)'

function readSetting(key: string) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function saveSetting(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // The current session can still keep scores and settings.
  }
}

function readBestNumber(key: string) {
  const raw = readSetting(key)
  if (!raw) return 0
  const parsed = Number.parseInt(raw, 10)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 0
}

function keepBestNumber(key: string, previous: number, current: number) {
  if (current > previous) {
    saveSetting(key, String(current))
    return { best: current, isNew: true }
  }
  return { best: previous, isNew: false }
}

function useInputMode(): InputMode {
  const [mode, setMode] = useState<InputMode>(() => resolveInputMode(
    matchMedia(finePointerQuery).matches,
    matchMedia(hoverQuery).matches,
  ))
  useEffect(() => {
    const fine = matchMedia(finePointerQuery)
    const hover = matchMedia(hoverQuery)
    function sync() {
      setMode(resolveInputMode(fine.matches, hover.matches))
    }
    fine.addEventListener('change', sync)
    hover.addEventListener('change', sync)
    return () => {
      fine.removeEventListener('change', sync)
      hover.removeEventListener('change', sync)
    }
  }, [])
  return mode
}

function rallyMessage(state: RallyState) {
  switch (state.phase) {
    case 'incoming':
      if (state.reply === 'drive') return `Fast drive! · ${state.receive < 0 ? 'left' : state.receive > 0 ? 'right' : 'center'}`
      if (state.reply === 'short') return 'Kiki plays a drop shot!'
      if (state.reply === 'cross') return `Kiki plays crosscourt · ${state.receive < 0 ? 'left' : 'right'}`
      if (state.reply === 'lift') return 'Kiki plays deep!'
      return ''
    case 'return':
      if (state.fireSmash) return `🔥 FIRE SMASH! +${state.lastPointsDelta ?? 2}`
      if (state.clutchSave) return '⚡ Last-second save!'
      if (state.openCorner) return '+2 Perfect · Open corner!'
      if (state.depth === 'short') return 'Short return · Kiki moves in!'
      return ''
    case 'drop':
      return reasonLabel(missReason(state))
    case 'finished':
      return 'Run over!'
    default:
      return ''
  }
}

export function App() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const controller = useRef<GameController | null>(null)
  const preparing = useRef(false)
  const joystickPointer = useRef<{ id: number; originX: number; originY: number } | null>(null)
  const orbitPointer = useRef<{ id: number; lastX: number; lastY: number; travel: number; lookRequested: boolean } | null>(null)
  const courtGesture = useRef<{ id: number; x: number; y: number; lastX: number; maxTravel: number; draggedX: boolean } | null>(null)
  const [joystickKnob, setJoystickKnob] = useState<{ x: number; y: number; active: boolean }>({ x: 0, y: 0, active: false })
  const enterButton = useRef<HTMLButtonElement>(null)
  const leftButton = useRef<HTMLButtonElement>(null)
  const resultButton = useRef<HTMLButtonElement>(null)
  const finishedAtRef = useRef(0)
  const settings = useRef({
    mute: readSetting('badminton-arcade.mute') === 'true',
    reduce: readSetting('badminton-arcade.reduce-motion') === 'true' || matchMedia(motionQuery).matches,
  })
  const [muted, setMuted] = useState(settings.current.mute)
  const [reduced, setReduced] = useState(settings.current.reduce)
  const [systemReduced, setSystemReduced] = useState(() => matchMedia(motionQuery).matches)
  const inputMode = useInputMode()
  const desktop = inputMode === 'desktop'
  const [lobbyLook, setLobbyLook] = useState(false)
  const lookRetryAt = useRef(0)
  const lookDenied = useRef(false)
  const [phase, setPhase] = useState<'loading' | 'preparing' | 'entering' | 'walking' | 'playing' | 'finished' | 'failed'>('loading')
  const [movement, setMovement] = useState(() => readSetting(movementKey) === 'drag' ? 'drag' : 'swipe')
  const [inHall, setInHall] = useState(false)
  const [onDeck, setOnDeck] = useState(false)
  const [atStringCounter, setAtStringCounter] = useState(false)
  const [atJuiceCounter, setAtJuiceCounter] = useState(false)
  const [courtMenu, setCourtMenu] = useState<CourtMenuState>(() => initialCourtMenu(location.search))
  const pvpClientRef = useRef<PvpClient | null>(null)
  const [pvp, setPvp] = useState<PvpState>(initialPvpState)
  const pvpRef = useRef<PvpState>(initialPvpState)
  const [pvpCountdown, setPvpCountdown] = useState<string | null>(null)
  const [swingMiss, setSwingMiss] = useState<MissAttempt['reason']>()
  const [timingCue, setTimingCue] = useState<TimingCue>('closed')
  const [guide, setGuide] = useState<ReceiverGuide>({ inPosition: false })
  const [rally, setRally] = useState<RallyState>()
  const [review, setReview] = useState<MatchReview>()
  const [bestScore, setBestScore] = useState(() => readBestNumber(bestScoreKey))
  const bestScoreRef = useRef(bestScore)
  const [newScoreRecord, setNewScoreRecord] = useState(false)
  const [bestStreak, setBestStreak] = useState(() => readBestNumber(bestStreakKey))
  const bestStreakRef = useRef(bestStreak)
  const [newStreakRecord, setNewStreakRecord] = useState(false)
  const [grip, setGrip] = useState(() => readGrip(readSetting(gripSettingKey), readSetting(legacyGripQuestKey)))
  const gripRef = useRef(grip)
  const shownPoints = rally?.points ?? 0
  const shownStreak = pvp.active ? pvp.streak : rally?.streak ?? 0
  const shownBestStreak = Math.max(bestStreak, rally?.bestStreak ?? 0)
  const canSwing = phase === 'playing'
  const timingWindow = timingCue !== 'closed'
  const walking = phase === 'walking'
  const menuOpen = walking && courtMenu.step !== 'closed'
  const roomMenuOpen = walking && courtMenu.step === 'pvp'
  const missed = review?.miss
  const incoming = !pvp.active && rally?.phase === 'incoming' ? rally : undefined
  const receive = incoming?.receive
  const needsMove = incoming && !guide.inPosition && !guidedReceive(incoming)
  const moveVerb = movement === 'swipe' ? 'SWIPE' : 'DRAG'
  const laneHint = receive === 0 ? 'BACK TO CENTER'
    : receive === -1 ? `⬅ ${moveVerb} LEFT`
      : `${moveVerb} RIGHT ➔`
  const moveHint = guide.adjustX ? laneHint : ''
  const moveDir = needsMove && guide.adjustX ? (receive === -1 ? 'left' : receive === 1 ? 'right' : 'center') : undefined
  const breakReason = review?.lastBreakReason ?? (missed ? missReason(missed.drop) : undefined)
  const openCorner = incoming && guide.showCorner ? oppositeSide(incoming.cover) : undefined
  const cornerHint = openCorner ? `Open ${openCorner} corner` : ''
  const movementCue = needsMove ? moveHint : ''
  const rallyNotice = !pvp.active && rally && (rally.phase !== 'return' || !rally.openCorner) ? rallyMessage(rally) : ''
  const tutorial = incoming?.feedNumber !== undefined && incoming.feedNumber <= 3
  const showGesture = tutorial && incoming.feedNumber === 2
  const showFireSmash = !pvp.active && phase === 'playing' && rally?.phase === 'return' && rally.fireSmash
  const showClutchSave = !pvp.active && phase === 'playing' && rally?.phase === 'return' && rally.clutchSave
  const showPerfectBonus = !pvp.active && phase === 'playing' && rally?.phase === 'return' && !rally.fireSmash && !rally.clutchSave && rally.perfectCharge > 0
  const showArenaStreak = pvp.active && shownStreak >= 2
  const perfectCharge = !pvp.active && phase === 'playing' ? (rally?.perfectCharge ?? 0) : 0
  const fireReady = perfectCharge === 2 && rally !== undefined && hasFireSmashCue(rally)
  const showCharge = perfectCharge === 1 || fireReady
  const pvpResult = pvp.lastResult
  const pvpFeedback = pvpResult?.hitter === pvp.role && pvpResult?.nextShot
    ? pvpResult.quality === 'perfect' ? 'Perfect!' : 'Good hit!'
    : ''
  const playCue = pvp.active ? timingWindow ? 'TAP!' : pvpFeedback
    : swingMiss ? reasonLabel(swingMiss)
    : timingWindow ? (incoming && openingServe(incoming) ? 'TAP TO HIT!' : 'TAP!')
      : guide.positionLesson === 'confirm' ? 'IN POSITION ✓'
        : (tutorial && cornerHint) || movementCue || rallyNotice || ''
  const cueDir = !pvp.active && !swingMiss && !timingWindow && guide.positionLesson !== 'confirm' && !(tutorial && cornerHint) ? moveDir : undefined


  useEffect(() => {
    let mounted = true
    const surface = canvas.current!
    import('./court').then(async ({ mountCourt }) => {
      if (!mounted) return
      const game = mountCourt(surface, {
        onRally: setRally,
        onTimingWindow: setTimingCue,
        onGuide: setGuide,
        onSwingMiss: setSwingMiss,
        onHall: setInHall,
        onDeck: setOnDeck,
        onStringCounter: setAtStringCounter,
        onJuiceCounter: setAtJuiceCounter,
        onGateApproach: (near) => {
          if (!near) return
          joystickPointer.current = null
          orbitPointer.current = null
          setJoystickKnob({ x: 0, y: 0, active: false })
          controller.current?.clearLobbyKeys()
          controller.current?.setLobbyMove(0, 0)
          setCourtMenu((prev) => prev.step === 'closed' ? { ...prev, step: 'mode', pvpStatus: 'idle', pvpMessage: '' } : prev)
        },
        onEntered: () => setPhase('playing'),
        onPaused: () => {
          courtGesture.current = null
          joystickPointer.current = null
          orbitPointer.current = null
          setJoystickKnob({ x: 0, y: 0, active: false })
          controller.current?.setLobbyMove(0, 0)
        },
        onFinish: (result) => {
          setReview(result)
          const nextScore = keepBestNumber(bestScoreKey, bestScoreRef.current, result.points)
          bestScoreRef.current = nextScore.best
          setBestScore(nextScore.best)
          setNewScoreRecord(nextScore.isNew)
          const nextStreak = keepBestNumber(bestStreakKey, bestStreakRef.current, result.bestStreak)
          bestStreakRef.current = nextStreak.best
          setBestStreak(nextStreak.best)
          setNewStreakRecord(nextStreak.isNew)
          controller.current?.setBestStreak(nextStreak.best)
          finishedAtRef.current = performance.now()
          setPhase('finished')
        },
      })
      controller.current = game
      game.setMuted(settings.current.mute)
      game.setReducedMotion(settings.current.reduce)
      game.setBestStreak(bestStreakRef.current)
      await game.ready
      if (mounted) {
        if (gripRef.current === 'lilac') game.setGripColor(lilacGrip)
        game.returnToHall('outside')
        setPhase('walking')
      }
    }).catch(() => {
      if (!mounted) return
      controller.current?.dispose()
      controller.current = null
      setPhase('failed')
    })
    return () => {
      mounted = false
      releaseLobbyLook()
      pvpClientRef.current?.disconnect()
      pvpClientRef.current = null
      controller.current?.dispose()
      controller.current = null
    }
  }, [])

  useEffect(() => {
    const media = matchMedia(motionQuery)
    function sync() {
      const value = media.matches || readSetting('badminton-arcade.reduce-motion') === 'true'
      setSystemReduced(media.matches)
      setReduced(value)
      settings.current.reduce = value
      controller.current?.setReducedMotion(value)
    }
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [])

  useEffect(() => {
    function change() {
      const surface = canvas.current
      const locked = !!surface && document.pointerLockElement === surface
      if (locked) orbitPointer.current = null
      setLobbyLook(locked)
    }
    function fail() {
      // Some browsers refuse a lock right after Esc; the next click drags and walks
      // again instead of repeatedly asking.
      lookRetryAt.current = performance.now() + 1200
      lookDenied.current = true
      setLobbyLook(false)
    }
    document.addEventListener('pointerlockchange', change)
    document.addEventListener('pointerlockerror', fail)
    return () => {
      document.removeEventListener('pointerlockchange', change)
      document.removeEventListener('pointerlockerror', fail)
    }
  }, [])

  useEffect(() => {
    if (!walking || menuOpen) releaseLobbyLook()
  }, [walking, menuOpen])

  useEffect(() => {
    if (!desktop) return
    joystickPointer.current = null
    setJoystickKnob({ x: 0, y: 0, active: false })
    controller.current?.setLobbyMove(0, 0)
  }, [desktop])

  useEffect(() => {
    if (phase === 'playing') leftButton.current?.focus({ preventScroll: true })
    if (phase === 'finished') resultButton.current?.focus({ preventScroll: true })
  }, [phase])

  useEffect(() => {
    if (!walking || menuOpen) return
    const surface = canvas.current!
    function keyDown(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      if (event.code === 'KeyE') {
        if (!event.repeat) enterButton.current?.click()
      } else if (walkKeys.has(event.code)) {
        event.preventDefault()
        controller.current?.setLobbyKey(event.code, true)
      }
    }
    function keyUp(event: KeyboardEvent) {
      if (walkKeys.has(event.code)) controller.current?.setLobbyKey(event.code, false)
    }
    function clear() {
      controller.current?.clearLobbyKeys()
      joystickPointer.current = null
      orbitPointer.current = null
      setJoystickKnob({ x: 0, y: 0, active: false })
    }
    function wheel(event: WheelEvent) {
      if (event.ctrlKey) return
      event.preventDefault()
      const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? surface.clientHeight : 1
      controller.current?.zoomLobby(event.deltaY * scale)
    }
    window.addEventListener('keydown', keyDown)
    window.addEventListener('keyup', keyUp)
    window.addEventListener('blur', clear)
    document.addEventListener('visibilitychange', clear)
    surface.addEventListener('wheel', wheel, { passive: false })
    return () => {
      clear()
      window.removeEventListener('keydown', keyDown)
      window.removeEventListener('keyup', keyUp)
      window.removeEventListener('blur', clear)
      document.removeEventListener('visibilitychange', clear)
      surface.removeEventListener('wheel', wheel)
    }
  }, [walking, menuOpen])

  useEffect(() => {
    courtGesture.current = null
    if (!canSwing || pvp.active) return
    function move(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
        (event.code !== 'ArrowLeft' && event.code !== 'ArrowRight')) return
      event.preventDefault()
      if (event.repeat) return
      controller.current?.unlockAudio()
      controller.current?.stepReceiver(event.code === 'ArrowLeft' ? -1 : 1)
    }
    window.addEventListener('keydown', move)
    return () => window.removeEventListener('keydown', move)
  }, [phase, movement, canSwing, pvp.active])

  async function start(rival: Opponent = 'kiki', enter = false, unlockAudio = true) {
    const game = controller.current
    if (!game || preparing.current) return
    if (unlockAudio) game.unlockAudio()
    const pending = game.prepare(rival)
    if (pending) {
      preparing.current = true
      setPhase('preparing')
      try {
        await pending
      } catch {
        if (controller.current === game) setPhase('failed')
        return
      } finally {
        preparing.current = false
      }
      if (controller.current !== game) return
    }
    setReview(undefined)
    setNewScoreRecord(false)
    setNewStreakRecord(false)
    setSwingMiss(undefined)
    setTimingCue('closed')
    setPhase(enter ? 'entering' : 'playing')
    game.start(rival, enter)
  }

  function switchGrip() {
    const next: Grip = gripRef.current === 'lilac' ? 'original' : 'lilac'
    gripRef.current = next
    saveSetting(gripSettingKey, next)
    setGrip(next)
    controller.current?.setGripColor(next === 'lilac' ? lilacGrip : undefined)
  }

  function updatePvpState(updater: (prev: PvpState) => PvpState) {
    setPvp((prev) => {
      const next = updater(prev)
      pvpRef.current = next
      return next
    })
  }

  useEffect(() => {
    if (!pvp.active || pvp.roomState !== 'playing' || pvp.serverStartAt === null) {
      setPvpCountdown(null)
      return
    }
    const tick = () => {
      const client = pvpClientRef.current
      if (!client) return
      const label = pvpCountdownLabel(pvp.serverStartAt, client.getServerNow())
      setPvpCountdown(label)
    }
    tick()
    const timer = window.setInterval(tick, 100)
    return () => window.clearInterval(timer)
  }, [pvp.active, pvp.roomState, pvp.serverStartAt])

  function syncPvpCourt(next: PvpState, startNew = false) {
    const client = pvpClientRef.current
    if (!next.role || !client) return
    const opponentPresent = next.players.some((p) => p.role !== next.role)
    const view = {
      localRole: next.role,
      opponentPresent,
      currentShot: next.currentShot,
      lastResult: next.lastResult,
      ended: next.matchEnd !== null,
      streak: next.streak,
      getServerNow: () => client.getServerNow(),
    }
    if (startNew) {
      controller.current?.selectShipCourt(next.venue === 'ship')
      controller.current?.startPvp(view)
    } else controller.current?.updatePvp(view)
  }

  function ensurePvpClient(): PvpClient {
    if (pvpClientRef.current) return pvpClientRef.current
    const client = new PvpClient()
    client.onMessage((msg) => {
      if (msg.type === 'pong') {
        const metrics = client.getMetrics()
        updatePvpState((prev) => ({ ...prev, rttMs: metrics.rttMs }))
        return
      }
      if (msg.type === 'error') {
        setCourtMenu((prev) => ({ ...prev, pvpStatus: 'idle', pvpMessage: msg.message }))
        return
      }
      if (msg.type === 'room_created') {
        updatePvpState((prev) => {
          const next: PvpState = {
            ...prev,
            active: true,
            roomCode: msg.roomCode,
            role: msg.role,
            venue: prev.roomCode === msg.roomCode ? prev.venue : 'stadium',
            reconnectToken: msg.reconnectToken,
            roomState: 'waiting',
            serverStartAt: null,
            currentShot: null,
            matchEnd: null,
            copied: false,
          }
          syncPvpCourt(next, true)
          return next
        })
        setCourtMenu((prev) => ({ ...prev, step: 'pvp', roomCode: msg.roomCode, pvpStatus: 'idle', pvpMessage: '' }))
        return
      }
      if (msg.type === 'room_joined') {
        updatePvpState((prev) => {
          const next: PvpState = {
            ...prev,
            active: true,
            roomCode: msg.roomCode,
            role: msg.role,
            venue: prev.roomCode === msg.roomCode ? prev.venue : 'stadium',
            reconnectToken: msg.reconnectToken,
            serverStartAt: null,
            currentShot: null,
            matchEnd: null,
            copied: false,
          }
          syncPvpCourt(next, true)
          return next
        })
        setCourtMenu((prev) => ({ ...prev, step: 'pvp', roomCode: msg.roomCode, pvpStatus: 'idle', pvpMessage: '' }))
        return
      }
      if (msg.type === 'room_state') {
        updatePvpState((prev) => {
          const next: PvpState = {
            ...prev,
            roomCode: msg.roomCode,
            venue: msg.venue ?? prev.venue,
            roomState: msg.state,
            players: msg.players,
            streak: msg.streak,
            currentShot: msg.currentShot,
          }
          if (next.active) syncPvpCourt(next, next.venue !== prev.venue)
          return next
        })
        if (msg.state === 'playing') {
          setCourtMenu((prev) => ({ ...prev, step: 'closed' }))
          setPhase('playing')
        }
        return
      }
      if (msg.type === 'match_start') {
        setCourtMenu((prev) => ({ ...prev, step: 'closed', pvpStatus: 'idle', pvpMessage: '' }))
        setReview(undefined)
        setSwingMiss(undefined)
        setTimingCue('closed')
        updatePvpState((prev) => {
          const next: PvpState = {
            ...prev,
            active: true,
            roomCode: msg.roomCode,
            venue: msg.venue ?? prev.venue,
            roomState: 'playing',
            streak: 0,
            serverStartAt: msg.serverStartAt,
            currentShot: msg.firstShot,
            lastResult: null,
            matchEnd: null,
          }
          syncPvpCourt(next, true)
          return next
        })
        setPhase('playing')
        return
      }
      if (msg.type === 'shot_result') {
        updatePvpState((prev) => {
          const next: PvpState = {
            ...prev,
            streak: msg.streak,
            currentShot: msg.nextShot,
            lastResult: msg,
          }
          syncPvpCourt(next, false)
          return next
        })
        return
      }
      if (msg.type === 'match_end') {
        updatePvpState((prev) => {
          const next: PvpState = {
            ...prev,
            roomState: 'finished',
            currentShot: null,
            streak: msg.streak,
            matchEnd: { winner: msg.winner, reason: msg.reason, streak: msg.streak },
          }
          syncPvpCourt(next, false)
          return next
        })
        setPhase('finished')
      }
    })
    pvpClientRef.current = client
    return client
  }

  function returnToHall() {
    if (pvpRef.current.active) {
      pvpClientRef.current?.leaveRoom()
      pvpClientRef.current?.disconnect()
      pvpClientRef.current = null
      updatePvpState(() => initialPvpState)
      controller.current?.stopPvp()
    }
    setCourtMenu((prev) => ({ ...prev, step: 'closed', pvpStatus: 'idle', pvpMessage: '' }))
    controller.current?.selectShipCourt(onDeck)
    controller.current?.returnToHall('inside')
    setPhase('walking')
  }

  function openCourtMenu() {
    controller.current?.selectShipCourt(onDeck)
    joystickPointer.current = null
    orbitPointer.current = null
    setJoystickKnob({ x: 0, y: 0, active: false })
    controller.current?.clearLobbyKeys()
    controller.current?.setLobbyMove(0, 0)
    setCourtMenu((prev) => ({ ...prev, step: 'mode', pvpStatus: 'idle', pvpMessage: '' }))
  }

  function closeCourtMenu() {
    if (pvpRef.current.active && pvpRef.current.roomState !== 'playing') {
      pvpClientRef.current?.leaveRoom()
      pvpClientRef.current?.disconnect()
      pvpClientRef.current = null
      updatePvpState(() => initialPvpState)
      controller.current?.stopPvp()
      controller.current?.returnToHall('inside')
    }
    setCourtMenu((prev) => ({ ...prev, step: 'closed', pvpStatus: 'idle', pvpMessage: '' }))
  }

  async function requestCreateRoom() {
    setCourtMenu((prev) => ({ ...prev, pvpStatus: 'creating', pvpMessage: 'Connecting to the online server…' }))
    try {
      const client = ensurePvpClient()
      await client.connect()
      client.createRoom(undefined, onDeck ? 'ship' : 'stadium')
    } catch {
      setCourtMenu((prev) => ({
        ...prev,
        pvpStatus: 'idle',
        pvpMessage: 'Could not connect to the online server.',
      }))
    }
  }

  async function requestJoinRoom() {
    const code = normalizeRoomCode4(courtMenu.roomCode)
    if (!isValidRoomCode4(code)) {
      setCourtMenu((prev) => ({
        ...prev,
        roomCode: code,
        pvpStatus: 'idle',
        pvpMessage: 'Enter a 4-character room code (no 0, O, 1, or I).',
      }))
      return
    }
    setCourtMenu((prev) => ({ ...prev, roomCode: code, pvpStatus: 'joining', pvpMessage: `Joining room ${code}…` }))
    try {
      const client = ensurePvpClient()
      await client.connect()
      client.joinRoom(code)
    } catch {
      setCourtMenu((prev) => ({
        ...prev,
        roomCode: code,
        pvpStatus: 'idle',
        pvpMessage: 'Could not connect to the online server.',
      }))
    }
  }

  async function copyInviteLink() {
    if (!pvp.roomCode) return
    const inviteUrl = `${location.origin}${location.pathname}?room=${pvp.roomCode}`
    try {
      await navigator.clipboard.writeText(inviteUrl)
      updatePvpState((prev) => ({ ...prev, copied: true }))
    } catch {
      setCourtMenu((prev) => ({ ...prev, pvpMessage: `Invite link: ${inviteUrl}` }))
    }
  }

  function togglePvpReady() {
    const me = pvp.players.find((p) => p.role === pvp.role)
    pvpClientRef.current?.setReady(!(me?.ready ?? false))
  }

  function requestPvpRematch() {
    pvpClientRef.current?.requestRematch()
  }

  function sendPvpOrAiSwing(side: Side, timestamp?: number) {
    if (pvpRef.current.active) {
      const shot = pvpRef.current.currentShot
      if (shot && shot.targetPlayer === pvpRef.current.role) {
        const client = pvpClientRef.current
        if (client && client.getServerNow() >= shot.launchedAt && client.sendSwing(shot.shotId, side)) {
          controller.current?.previewPvpSwing(shot.shotId, side)
        }
      }
      return
    }
    controller.current?.swing(side, timestamp)
  }

  function beginJoystick(event: PointerEvent<HTMLDivElement>) {
    if (!walking || roomMenuOpen || event.button !== 0 || joystickPointer.current) return
    event.preventDefault()
    event.stopPropagation()
    const rect = event.currentTarget.getBoundingClientRect()
    const originX = rect.left + rect.width / 2
    const originY = rect.top + rect.height / 2
    joystickPointer.current = { id: event.pointerId, originX, originY }
    const sample = computeJoystick(originX, originY, event.clientX, event.clientY)
    setJoystickKnob({ x: sample.knobX, y: sample.knobY, active: true })
    controller.current?.setLobbyMove(sample.vector.x, sample.vector.y, true)
    try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* synthetic QA pointers may not be active in browser */ }
  }

  function moveJoystick(event: PointerEvent<HTMLDivElement>) {
    const stick = joystickPointer.current
    if (roomMenuOpen || !stick || stick.id !== event.pointerId) return
    const sample = computeJoystick(stick.originX, stick.originY, event.clientX, event.clientY)
    setJoystickKnob({ x: sample.knobX, y: sample.knobY, active: true })
    controller.current?.setLobbyMove(sample.vector.x, sample.vector.y)
  }

  function endJoystick(event: PointerEvent<HTMLDivElement>) {
    if (joystickPointer.current?.id !== event.pointerId) return
    joystickPointer.current = null
    setJoystickKnob({ x: 0, y: 0, active: false })
    controller.current?.setLobbyMove(0, 0)
  }

  function releaseLobbyLook() {
    const surface = canvas.current
    if (!surface || document.pointerLockElement !== surface) return
    try { document.exitPointerLock() } catch { /* browsers without pointer lock keep dragging */ }
  }

  function requestLobbyLook(surface: HTMLCanvasElement) {
    if (!shouldRequestLook(inputMode, menuOpen, lobbyLook,
      typeof surface.requestPointerLock === 'function', lookRetryAt.current, performance.now())) return false
    lookDenied.current = false
    try {
      // Refused inside an iframe without allow="pointer-lock", or for a moment
      // after Esc: drag-to-orbit and click-to-walk stay available then.
      void surface.requestPointerLock().catch(() => { lookDenied.current = true })
      return true
    } catch {
      // Unsupported or refused: the existing drag and tap gestures remain.
      lookDenied.current = true
      return false
    }
  }

  function beginLobbyGesture(event: PointerEvent<HTMLCanvasElement>) {
    if (!walking || roomMenuOpen || event.button !== 0 || orbitPointer.current) return
    event.preventDefault()
    if (lobbyLook) return
    const orbit = { id: event.pointerId, lastX: event.clientX, lastY: event.clientY, travel: 0, lookRequested: false }
    orbitPointer.current = orbit
    try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* synthetic QA pointers may not be active in browser */ }
    orbit.lookRequested = requestLobbyLook(event.currentTarget)
  }

  function moveLobbyGesture(event: PointerEvent<HTMLCanvasElement>) {
    if (lobbyLook) {
      const look = lookDelta(event.movementX, event.movementY)
      if (look.dx !== 0 || look.dy !== 0) controller.current?.rotateLobby(look.dx, look.dy)
      return
    }
    const orbit = orbitPointer.current
    if (!orbit || orbit.id !== event.pointerId) return
    const dx = event.clientX - orbit.lastX
    const dy = event.clientY - orbit.lastY
    orbit.travel += Math.hypot(dx, dy)
    if (orbit.travel > 6) controller.current?.rotateLobby(dx, dy)
    orbit.lastX = event.clientX
    orbit.lastY = event.clientY
  }

  function endLobbyGesture(event: PointerEvent<HTMLCanvasElement>) {
    const orbit = orbitPointer.current
    if (!orbit || orbit.id !== event.pointerId) return
    orbitPointer.current = null
    // Only a lock that was actually requested and has not failed takes the click:
    // otherwise this click walks the avatar, as it always did.
    if (lookTakesClick(lobbyLook, orbit.lookRequested, lookDenied.current)) return
    if (event.pointerType !== 'mouse' || menuOpen || orbit.travel + Math.hypot(event.clientX - orbit.lastX, event.clientY - orbit.lastY) > 6) return
    const rect = event.currentTarget.getBoundingClientRect()
    const x = (event.clientX - rect.left) / rect.width
    const y = (event.clientY - rect.top) / rect.height
    if (x >= 0 && x <= 1 && y >= 0 && y <= 1) controller.current?.tapLobby(x, y)
  }

  function cancelLobbyGesture(event: PointerEvent<HTMLCanvasElement>) {
    if (orbitPointer.current?.id === event.pointerId) orbitPointer.current = null
  }

  function beginCourtGesture(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0 || courtGesture.current) return
    controller.current?.unlockAudio()
    const { clientX: x, clientY: y, pointerId: id } = event
    courtGesture.current = { id, x, y, lastX: x, maxTravel: 0, draggedX: false }
    try { event.currentTarget.setPointerCapture(id) } catch { /* synthetic QA pointers may not be active in browser */ }
  }

  function moveCourtGesture(event: PointerEvent<HTMLDivElement>) {
    const active = courtGesture.current
    if (!active || active.id !== event.pointerId) return
    const dx = event.clientX - active.x
    const dy = event.clientY - active.y
    active.maxTravel = Math.max(active.maxTravel, Math.hypot(dx, dy))
    if (!pvpRef.current.active && movement === 'drag' && (active.draggedX || canDragCourtX(dx, dy, active.maxTravel))) {
      active.draggedX = true
      const distance = (event.clientX - active.lastX) / event.currentTarget.clientWidth
      controller.current?.dragReceiver(distance)
      active.lastX = event.clientX
    }
  }

  function endCourtGesture(event: PointerEvent<HTMLDivElement>) {
    const active = courtGesture.current
    if (!active || active.id !== event.pointerId) return
    moveCourtGesture(event)
    courtGesture.current = null
    const dx = event.clientX - active.x
    const dy = event.clientY - active.y
    const outcome = resolveCourtGesture(dx, dy, active.maxTravel)
    if (outcome.kind === 'swipe') {
      if (!pvpRef.current.active && movement === 'swipe' && outcome.x) controller.current?.stepReceiver(outcome.x)
      return
    }
    if (outcome.kind === 'cancel' || active.draggedX) return
    const bounds = event.currentTarget.getBoundingClientRect()
    sendPvpOrAiSwing(active.x < bounds.left + bounds.width / 2 ? 'left' : 'right', event.timeStamp)
  }

  function cancelCourtGesture(event: PointerEvent<HTMLDivElement>) {
    if (courtGesture.current?.id === event.pointerId) courtGesture.current = null
  }

  function toggleMovement() {
    const next = movement === 'swipe' ? 'drag' : 'swipe'
    saveSetting(movementKey, next)
    setMovement(next)
  }

  function toggleAudio() {
    const value = !muted
    settings.current.mute = value
    saveSetting('badminton-arcade.mute', String(value))
    controller.current?.setMuted(value)
    setMuted(value)
  }

  function toggleMotion() {
    const value = !reduced
    settings.current.reduce = value
    saveSetting('badminton-arcade.reduce-motion', String(value))
    controller.current?.setReducedMotion(value)
    setReduced(value)
  }

  return (
    <main className="arcade" data-reduced={reduced} data-lobby={walking}>
      <header className="masthead">
        <div className="brand">
          <span className="brand-icon" aria-hidden="true"><i /><i /><i /></span>
          <div><h1>BADMINTON</h1><span className="subtitle">ARCADE</span></div>
        </div>
        {(phase === 'playing' || phase === 'finished') && (pvp.active ? (
          <div className="score pvp-hud" aria-label="1v1 match status">
            <div className="score-col"><span>1vs1</span><b>{pvp.roomCode}</b></div>
            <div className="score-col"><span>PING</span><b>{pvp.rttMs !== null ? `${pvp.rttMs}ms` : '…'}</b></div>
            <div className="score-col"><span>OPPONENT</span><b>{pvp.players.find((p) => p.role !== pvp.role)?.connected ? 'Online' : 'Disconnected'}</b></div>
            <div className="score-col"><span>STREAK</span><b className="score-streak">×{pvp.streak}</b></div>
          </div>
        ) : (
          <div className="score solo-score">
            <div className="score-col"><span>STREAK</span><output aria-label="Current streak">×{shownStreak}</output></div>
            <div className="score-col"><span>BEST STREAK</span><b className="score-best">×{shownBestStreak}</b></div>
            <div className="score-col"><span>POINTS</span><b className="solo-points">{shownPoints}</b></div>
          </div>
        ))}
      </header>

      <section className="arena" aria-label={walking ? '3D badminton club' : '3D badminton court'}>
        <canvas ref={canvas} aria-hidden="true" onPointerDown={beginLobbyGesture} onPointerMove={moveLobbyGesture}
          onPointerUp={endLobbyGesture} onPointerCancel={cancelLobbyGesture} onLostPointerCapture={cancelLobbyGesture} />
        {phase === 'playing' && pvp.active && pvpCountdown && (
          <div className="pvp-countdown" role="status" aria-live="assertive">
            <span key={pvpCountdown} className="pvp-countdown-value">{pvpCountdown}</span>
          </div>
        )}
        {phase === 'playing' && (showFireSmash || showClutchSave || showPerfectBonus || showCharge || showArenaStreak) && <div className="arena-header">
          {showFireSmash && <span key={`fire-${rally!.points}`} className="fire-badge" aria-live="polite">🔥 FIRE SMASH! +{rally!.lastPointsDelta}</span>}
          {showClutchSave && <span key={`clutch-${rally!.points}`} className="clutch-badge" aria-live="polite">⚡ Last-second save!</span>}
          {showPerfectBonus && <span key={`bonus-${rally!.points}`} className="bonus-badge" aria-live="polite">{rally!.lastPointsDelta === 2 ? '+2 Perfect!' : 'Perfect!'}</span>}
          {showCharge && <span className="charge-badge" data-ready={fireReady} aria-label={`Fire Smash charge: ${perfectCharge} out of 3`}>
            🔥 {perfectCharge}/3
          </span>}
          {showArenaStreak && <span key={shownStreak} className="streak-badge" aria-live="polite">
            Streak <b>×{shownStreak}</b>
          </span>}
        </div>}
        {walking && (
          <div className="lobby">
            {!roomMenuOpen && !desktop && <div
              className="virtual-joystick"
              data-active={joystickKnob.active}
              aria-hidden="true"
              onPointerDown={beginJoystick}
              onPointerMove={moveJoystick}
              onPointerUp={endJoystick}
              onPointerCancel={endJoystick}
              onLostPointerCapture={endJoystick}
            >
              <span
                className="virtual-joystick-knob"
                style={{ transform: `translate(${joystickKnob.x}px, ${joystickKnob.y}px)` }}
              />
            </div>}
            {desktop && !roomMenuOpen && <p className="lobby-hint" role="status" data-locked={lobbyLook}>
              {lobbyLook ? 'Mouse steers · WASD walks · Esc releases' : 'Click to look around · WASD walks'}
            </p>}
            <div className="lobby-zoom" aria-label="Camera zoom">
              <button className="view-button" type="button" aria-label="Zoom out" onClick={() => controller.current?.zoomLobby(190)}>−</button>
              <button className="view-button" type="button" aria-label="Zoom in" onClick={() => controller.current?.zoomLobby(-190)}>+</button>
            </div>
            <div className="lobby-controls">
              {atStringCounter && <button type="button" className="primary" onClick={switchGrip}>
                {grip === 'lilac' ? 'Use Original Grip' : 'Use Lilac Grip'}
              </button>}
              {atJuiceCounter && <button type="button" className="primary" onClick={() => {
                controller.current?.unlockAudio()
                controller.current?.sipJuice()
              }}>
                Drink Orange Juice
              </button>}
              <div className="view-controls">
                {!inHall && !onDeck && <button className="view-button" type="button" onClick={() => controller.current?.walkToShip()}>Go to the Dock</button>}
                {(inHall || onDeck) && <button ref={enterButton} className="primary" type="button" onClick={openCourtMenu}>{onDeck ? 'Enter Ship Court' : 'Enter Court'}</button>}
              </div>
            </div>
          </div>
        )}
        {menuOpen && (
          <div className="overlay" role="dialog" aria-modal="true" aria-label="Choose a game mode">
            <div className="panel court-mode-panel">
              {courtMenu.step === 'mode' ? (
                <>
                  <h2>Enter the Court</h2>
                  <p>Choose how you want to play.</p>
                  <div className="mode-actions">
                    <button className="primary" type="button" onClick={() => {
                      closeCourtMenu()
                      void start('kiki', !onDeck)
                    }}>
                      Play Kiki
                    </button>
                    <button className="mode-secondary" type="button" onClick={() => setCourtMenu((prev) => ({
                      ...prev,
                      step: 'pvp',
                      pvpStatus: 'idle',
                      pvpMessage: '',
                    }))}>
                      Play 1v1
                    </button>
                    <button className="mode-back" type="button" onClick={closeCourtMenu}>Back</button>
                  </div>
                </>
              ) : (
                <>
                  <h2>Play 1v1</h2>
                  {pvp.active && pvp.roomCode ? (
                    <div className="pvp-room-box">
                      <p className="pvp-room-label">Room Code</p>
                      <div className="pvp-room-code" aria-label="1v1 room code">{pvp.roomCode}</div>
                      <button className="mode-secondary" type="button" onClick={copyInviteLink}>
                        {pvp.copied ? 'Invite Link Copied ✓' : 'Copy Invite Link'}
                      </button>
                      <p className="pvp-status" role="status">
                        {pvp.roomState === 'waiting'
                          ? 'Waiting for an opponent…'
                          : pvp.players.find((p) => p.role !== pvp.role)?.ready
                            ? 'Your opponent is ready!'
                            : 'Both players are here. Select Ready to start.'}
                      </p>
                      {pvp.roomState === 'ready' && (
                        <button className="primary" type="button" onClick={togglePvpReady}>
                          {pvp.players.find((p) => p.role === pvp.role)?.ready ? 'Ready ✓' : 'Ready'}
                        </button>
                      )}
                      <div className="mode-actions">
                        <button className="mode-back" type="button" onClick={closeCourtMenu}>Leave Room</button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p>Create a room or enter a code to play with a friend.</p>
                      <div className="pvp-section">
                        <button className="primary" type="button" onClick={requestCreateRoom}>
                          Create Room
                        </button>
                      </div>
                      <form className="pvp-join-form" onSubmit={(event) => {
                        event.preventDefault()
                        void requestJoinRoom()
                      }}>
                        <label className="visually-hidden" htmlFor="room-code-input">Room Code</label>
                        <input
                          id="room-code-input"
                          className="room-code-input"
                          type="text"
                          inputMode="text"
                          autoCapitalize="characters"
                          autoComplete="off"
                          maxLength={4}
                          placeholder="Room code (e.g. AB23)"
                          value={courtMenu.roomCode}
                          onChange={(event) => setCourtMenu((prev) => ({
                            ...prev,
                            roomCode: normalizeRoomCode4(event.target.value),
                            pvpStatus: 'idle',
                          }))}
                        />
                        <button className="mode-secondary" type="submit">Join Room</button>
                      </form>
                      {courtMenu.pvpMessage && (
                        <p className="pvp-status" role="status" data-status={courtMenu.pvpStatus}>{courtMenu.pvpMessage}</p>
                      )}
                      <div className="mode-actions">
                        <button className="mode-back" type="button" onClick={() => setCourtMenu((prev) => ({
                          ...prev,
                          step: 'mode',
                          pvpStatus: 'idle',
                          pvpMessage: '',
                        }))}>Back</button>
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
          </div>
        )}
        {phase === 'playing' && <div className="lesson-cue" role="status">
          {playCue && <span className={`lesson-timing${timingWindow ? ' timing-open' : ''}${timingCue === 'precise' ? ' precision-open' : ''}`}
            data-dir={cueDir}>
            {playCue}
          </span>}
          {showGesture && <span className="receive-gesture" data-visible={guide.positionLesson === 'move'} aria-hidden="true">☝</span>}
        </div>}
        {canSwing && <p id="receive-controls" className="visually-hidden">
          {pvp.active ? 'You move into position automatically. When the ring lights up, tap left or right to aim there.'
            : 'Swipe or use the left and right arrow keys to change lanes. Tap left or right to hit to that corner.'}
        </p>}
        {canSwing && <div className="tap-zones" onPointerDown={beginCourtGesture} onPointerMove={moveCourtGesture}
          onPointerUp={endCourtGesture} onPointerCancel={cancelCourtGesture} onLostPointerCapture={cancelCourtGesture}>
          {(['left', 'right'] as const).map((side) => (
            <button key={side} ref={side === 'left' ? leftButton : undefined} className="tap-zone" type="button"
              aria-label={side === 'left' ? 'Hit to the left corner' : 'Hit to the right corner'} aria-describedby="receive-controls"
              onClick={(event) => {
                if (event.detail === 0) {
                  controller.current?.unlockAudio()
                  sendPvpOrAiSwing(side)
                }
              }}>
              <span className="tap-label">Hit <span aria-hidden="true">{side === 'left' ? '↖' : '↗'}</span></span>
            </button>
          ))}
        </div>}
        {(phase === 'loading' || phase === 'preparing' || phase === 'failed' || phase === 'finished') && (
          <div className="overlay" onPointerUp={(event) => {
            if (phase !== 'finished' || pvp.active) return
            if ((event.target as HTMLElement).closest('button')) return
            if (canTapRetry(finishedAtRef.current, performance.now())) void start('kiki', false)
          }}>
            <div className={`panel${phase === 'finished' ? ' results' : ''}`}>
              {phase === 'finished' && pvp.active && pvp.matchEnd ? (
                <>
                  <div className="result-summary">
                    <h2>{pvp.matchEnd.winner === pvp.role ? 'You win!' : 'You lose!'}</h2>
                    <p className="total">×{pvp.matchEnd.streak} <span>rally streak</span></p>
                    <p className="miss-reason">
                      {pvp.matchEnd.reason === 'disconnect'
                        ? (pvp.matchEnd.winner === pvp.role ? 'Your opponent left or lost connection.' : 'You lost connection.')
                        : `${pvp.matchEnd.winner === pvp.role ? 'Your opponent' : 'You'} ${
                          pvp.lastResult?.quality === 'early' ? 'hit too early.'
                            : pvp.lastResult?.quality === 'late' ? 'hit too late.' : 'missed the shuttle.'
                        }`}
                    </p>
                  </div>
                  <div className="result-actions">
                    <button className="primary" ref={resultButton} onClick={requestPvpRematch}>
                      {pvp.players.find((p) => p.role === pvp.role)?.rematch ? 'Waiting for your opponent…' : 'Rematch'}
                    </button>
                    <button className="mode-back" onClick={returnToHall}>Back to Lobby</button>
                  </div>
                </>
              ) : phase === 'finished' && rally ? (
                <>
                  <div className="result-summary">
                    <h2>{newStreakRecord ? 'New streak record!' : 'Run over!'}</h2>
                    <div className="solo-result-streak">
                      <p className="total">×{review?.bestStreak ?? rally.bestStreak} <span>best streak this run</span></p>
                      <p className="record">Best streak <b>×{bestStreak}</b></p>
                    </div>
                    {review && <div className="round-stats solo-result-stats">
                      <span>Perfect <b>{review.perfectCount}</b></span>
                      <span>Points <b>{review.points}</b></span>
                      <span>{newScoreRecord ? 'New high score' : 'High score'} <b>{bestScore}</b></span>
                    </div>}
                    {breakReason && <p className="miss-reason">
                      Miss: {missed && missReason(missed.drop) === breakReason
                        ? <MissFeedback replay={missed} />
                        : <><strong>{reasonLabel(breakReason)}</strong> · {missTip(breakReason)}</>}
                    </p>}
                  </div>
                  <div className="result-actions">
                    <button className="primary" ref={resultButton}
                      onClick={() => start('kiki', false)}>Play Again</button>
                    <button className="mode-back" onClick={returnToHall}>{onDeck ? 'Back to Deck' : 'Back to Club'}</button>
                  </div>
                  <p className="tap-retry-hint">Tap anywhere to play again</p>
                </>
              ) : phase === 'failed' ? (
                <p role="alert">The 3D court couldn't load. Check that WebGL is enabled, then reload the page.</p>
              ) : (
                <h2 role="status">{phase === 'preparing' ? 'Preparing the court…' : 'Loading the court…'}</h2>
              )}
            </div>
          </div>
        )}
      </section>
      <footer className="settings" aria-label="Game settings">
        <button type="button" onClick={toggleMovement} aria-label={`Movement: ${movement === 'swipe' ? 'swipe between lanes' : 'free drag'}`}>
          Movement <b>{movement === 'swipe' ? 'Swipe' : 'Drag'}</b>
        </button>
        <button type="button" onClick={toggleAudio} aria-pressed={!muted}>Sound <b>{muted ? 'Off' : 'On'}</b></button>
        <button type="button" onClick={toggleMotion} aria-pressed={!reduced} disabled={systemReduced}
          title={systemReduced ? 'Off because your device has reduced motion enabled' : undefined}>
          Effects <b>{reduced ? 'Off' : 'On'}</b>
        </button>
      </footer>
    </main>
  )
}
