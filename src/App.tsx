import { useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { guidedReceive, missReason, openingServe, oppositeSide } from './rally'
import type { MatchReview, MissAttempt, Opponent, RallyState } from './rally'
import { acceptOrEquip, finishGripMatch, gripQuestKey, lilacGrip, readGripQuest, switchUnlockedGrip } from './gripQuest'
import type { GripQuest } from './gripQuest'
import { MissFeedback, missTip, reasonLabel } from './ShotReview'
import type { Side } from './game'
import { canDragCourtX, resolveCourtGesture } from './courtGesture'
import { computeJoystick } from './joystick'
import { initialCourtMenu, type CourtMenuState } from './courtMenu'
import { canTapRetry } from './feel'
import type { GameController, ReceiverGuide, TimingCue } from './court'
import { CityUi } from './cityUi'
import {
  advanceQuest, buyItem, collectStamp, createPassport, createWallet, earn, foodItemIds, localDay, newQuest,
  questRewardXu, resetQuestIfNewDay, spend, walletDelta,
  type Owned, type Passport, type PhoChoice, type QuestState, type QuestStepId, type ShopItem, type StampId, type Wallet, xuStorageKey,
} from './cityGame'
import { formatBestTime, grandPrixBestKey, parseBestTime, raceReward, serializeBestTime, type GrandPrixBest } from './grandPrix'
import { cityStops, type CityStop } from './walkmap'
import { PvpClient } from './multiplayer/client'
import { StreetRun } from './StreetRun'
import { pvpCountdownLabel } from './multiplayer/pvpScene'
import {
  isValidRoomCode4,
  normalizeRoomCode4,
  type MatchEndReason,
  type NextShot,
  type PlayerRole,
  type RoomPhase,
  type RoomPlayerInfo,
  type ServerMessage,
} from './multiplayer/protocol'

type PvpState = {
  active: boolean
  roomCode: string
  role: PlayerRole | null
  reconnectToken: string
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

function rallyMessage(state: RallyState) {
  switch (state.phase) {
    case 'incoming':
      if (state.reply === 'drive') return `Drive nhanh! · ${state.receive < 0 ? 'trái' : state.receive > 0 ? 'phải' : 'giữa'}`
      if (state.reply === 'short') return 'Kiki bỏ nhỏ!'
      if (state.reply === 'cross') return `Kiki đánh chéo · ${state.receive < 0 ? 'trái' : 'phải'}`
      if (state.reply === 'lift') return 'Kiki đánh sâu!'
      return ''
    case 'return':
      if (state.fireSmash) return `🔥 FIRE SMASH! +${state.lastPointsDelta ?? 2}`
      if (state.clutchSave) return '⚡ Cứu cầu sát nút!'
      if (state.openCorner) return '+2 Perfect · Góc trống!'
      if (state.depth === 'short') return 'Trả ngắn · Kiki ép sân!'
      return ''
    case 'drop':
      return reasonLabel(missReason(state))
    case 'finished':
      return 'Hết lượt!'
    default:
      return ''
  }
}

function cornerProgress(corners: readonly Side[]) {
  return `Trái ${corners.includes('left') ? '✓' : '○'} · Phải ${corners.includes('right') ? '✓' : '○'}`
}

export function App() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const controller = useRef<GameController | null>(null)
  const preparing = useRef(false)
  const joystickPointer = useRef<{ id: number; originX: number; originY: number } | null>(null)
  const orbitPointer = useRef<{ id: number; lastX: number; lastY: number; travel: number } | null>(null)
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
  const [phase, setPhase] = useState<'loading' | 'preparing' | 'entering' | 'walking' | 'playing' | 'finished' | 'failed'>('loading')
  const [movement, setMovement] = useState(() => readSetting(movementKey) === 'drag' ? 'drag' : 'swipe')
  const [inHall, setInHall] = useState(false)
  const [onDeck, setOnDeck] = useState(false)
  const [atStringCounter, setAtStringCounter] = useState(false)
  const [atJuiceCounter, setAtJuiceCounter] = useState(false)
  const [atNursingHome, setAtNursingHome] = useState(false)
  const [cityStop, setCityStop] = useState<CityStop | null>(null)
  const [wallet, setWallet] = useState<Wallet>(() => {
    const saved = readSetting(xuStorageKey)
    return createWallet(saved === null ? undefined : Number(saved))
  })
  const [owned, setOwned] = useState<Owned>(() => {
    try {
      const raw = readSetting('badminton-arcade.owned')
      return raw ? JSON.parse(raw) as Owned : {}
    } catch {
      return {}
    }
  })
  const [cityQuest, setCityQuest] = useState<QuestState>(() => {
    try {
      const raw = readSetting('badminton-arcade.quest')
      return raw ? resetQuestIfNewDay(JSON.parse(raw) as QuestState, localDay()) : newQuest(localDay())
    } catch {
      return newQuest(localDay())
    }
  })
  const prevXu = useRef(wallet.xu)
  const [coinDelta, setCoinDelta] = useState<{ value: number; id: number } | null>(null)
  const [walletOpen, setWalletOpen] = useState(false)
  const [passport, setPassport] = useState<Passport>(() => {
    try {
      const raw = readSetting('badminton-arcade.passport')
      return raw ? createPassport(JSON.parse(raw) as StampId[]) : createPassport()
    } catch {
      return createPassport()
    }
  })
  const [nursingOpen, setNursingOpen] = useState(false)
  const [atWheelchairRace, setAtWheelchairRace] = useState(false)
  const [raceCard, setRaceCard] = useState(false)
  const [raceRunning, setRaceRunning] = useState(false)
  const [raceResult, setRaceResult] = useState<{ seconds: number; place: number; total: number; bestLap?: number; coins?: number; offTrack?: boolean; bots?: { racer: number; seconds: number }[] } | null>(null)
  const [gpBest, setGpBest] = useState<GrandPrixBest | null>(() => parseBestTime(readSetting(grandPrixBestKey)))
  const [raceHud, setRaceHud] = useState<{ lap: number; place: number; sector: number; progress: number[]; edge: boolean } | null>(null)
  const [streetOpen, setStreetOpen] = useState(false)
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
  const [quest, setQuest] = useState(() => readGripQuest(readSetting(gripQuestKey)))
  const questRef = useRef(quest)
  const shownPoints = rally?.points ?? 0
  const shownStreak = rally?.streak ?? 0
  const shownBestStreak = Math.max(bestStreak, rally?.bestStreak ?? 0)
  const canSwing = phase === 'playing'
  const timingWindow = timingCue !== 'closed'
  const walking = phase === 'walking'
  const menuOpen = walking && courtMenu.step !== 'closed'
  const missed = review?.miss
  const incoming = rally?.phase === 'incoming' ? rally : undefined
  const receive = incoming?.receive
  const needsMove = incoming && !guide.inPosition && !guidedReceive(incoming)
  const moveVerb = movement === 'swipe' ? 'VUỐT' : 'KÉO'
  const laneHint = receive === 0 ? 'VỀ GIỮA'
    : receive === -1 ? `⬅ ${moveVerb} TRÁI`
      : `${moveVerb} PHẢI ➔`
  const moveHint = guide.adjustX ? laneHint : ''
  const moveDir = needsMove && guide.adjustX ? (receive === -1 ? 'left' : receive === 1 ? 'right' : 'center') : undefined
  const breakReason = review?.lastBreakReason ?? (missed ? missReason(missed.drop) : undefined)
  const openCorner = incoming && guide.showCorner ? oppositeSide(incoming.cover) : undefined
  const cornerHint = openCorner ? `Góc ${openCorner === 'left' ? 'trái' : 'phải'} trống` : ''
  const movementCue = needsMove ? moveHint : ''
  const rallyNotice = rally && (pvp.active || rally.phase !== 'return' || !rally.openCorner) ? rallyMessage(rally) : ''
  const tutorial = incoming?.feedNumber !== undefined && incoming.feedNumber <= 3
  const showGesture = tutorial && incoming.feedNumber === 2
  const showFireSmash = phase === 'playing' && rally?.phase === 'return' && rally.fireSmash
  const showClutchSave = phase === 'playing' && rally?.phase === 'return' && rally.clutchSave
  const showPerfectBonus = phase === 'playing' && rally?.phase === 'return' && !rally.fireSmash && !rally.clutchSave && (pvp.active ? rally.lastPointsDelta === 2 : rally.perfectCharge > 0)
  const showArenaStreak = pvp.active && shownStreak >= 2
  const perfectCharge = phase === 'playing' ? (rally?.perfectCharge ?? 0) : 0
  const playCue = swingMiss ? reasonLabel(swingMiss)
    : timingWindow ? (incoming && openingServe(incoming) ? 'CHẠM ĐỂ ĐÁNH!' : 'CHẠM!')
      : guide.positionLesson === 'confirm' ? 'ĐÃ VÀO LÀN ✓'
        : (tutorial && cornerHint) || movementCue || rallyNotice || ''
  const cueDir = !swingMiss && !timingWindow && guide.positionLesson !== 'confirm' && !(tutorial && cornerHint) ? moveDir : undefined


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
        onNursingHome: setAtNursingHome,
        onWheelchairRace: setAtWheelchairRace,
        onCityStop: setCityStop,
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
          updateQuest(finishGripMatch(questRef.current, result.corners))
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
        if (questRef.current.status === 'equipped') game.setGripColor(lilacGrip)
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
    if (phase === 'playing') leftButton.current?.focus({ preventScroll: true })
    if (phase === 'finished') resultButton.current?.focus({ preventScroll: true })
  }, [phase])

  useEffect(() => {
    if (!walking || menuOpen || streetOpen) return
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
  }, [walking, menuOpen, streetOpen])

  useEffect(() => {
    courtGesture.current = null
    if (!canSwing) return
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
  }, [phase, movement, canSwing])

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

  function updateQuest(next: GripQuest) {
    if (questRef.current === next) return
    questRef.current = next
    saveSetting(gripQuestKey, JSON.stringify(next))
    setQuest(next)
    controller.current?.setGripColor(next.status === 'equipped' ? lilacGrip : undefined)
  }

  // Coin HUD: float the signed change and pulse the pill whenever the wallet moves.
  useEffect(() => {
    const delta = walletDelta({ xu: prevXu.current }, wallet)
    prevXu.current = wallet.xu
    if (!delta) return
    setCoinDelta({ value: delta, id: Date.now() })
    const id = window.setTimeout(() => setCoinDelta(null), 900)
    return () => window.clearTimeout(id)
  }, [wallet])

  function handleBuyItem(item: ShopItem) {
    const result = buyItem(wallet, owned, item)
    if (!result.ok) return
    setWallet(result.wallet)
    setOwned(result.owned)
    saveSetting(xuStorageKey, String(result.wallet.xu))
    saveSetting('badminton-arcade.owned', JSON.stringify(result.owned))
    if (item.id === 'banh-mi') advanceCity('bread')
    grantStamp(foodItemIds.includes(item.id) ? 'eat' : 'shop')
  }

  function handleSpend(price: number) {
    const paid = spend(wallet, price)
    if (!paid.ok) return
    setWallet(paid.wallet)
    saveSetting(xuStorageKey, String(paid.wallet.xu))
  }

  // Earns through the prevXu mirror so rapid race-coin pickups never go stale.
  function earnXu(amount: number) {
    if (amount <= 0) return
    const next = earn({ xu: prevXu.current }, amount)
    prevXu.current = next.xu
    setWallet(next)
    saveSetting(xuStorageKey, String(next.xu))
  }

  function startGrandPrix() {
    if (raceRunning) return
    controller.current?.unlockAudio()
    advanceCity('race')
    grantStamp('race')
    controller.current?.setRaceCoinListener(earnXu)
    setRaceCard(true)
    setRaceResult(null)
    setRaceHud(null)
    setRaceRunning(true)
    controller.current?.startWheelchairRace().then((result) => {
      setRaceRunning(false)
      setRaceResult(result)
      // Off the street: no placement prize and no best-time record.
      if (result.offTrack) return
      const prize = raceReward(result.place, result.coins ?? 0)
      if (prize > 0) earnXu(prize)
      const candLap = result.bestLap ?? result.seconds
      const cur = parseBestTime(readSetting(grandPrixBestKey))
      const nextBest = cur
        ? { lap: Math.min(cur.lap, candLap), total: Math.min(cur.total, result.seconds) }
        : { lap: candLap, total: result.seconds }
      if (!cur || nextBest.lap !== cur.lap || nextBest.total !== cur.total) {
        saveSetting(grandPrixBestKey, serializeBestTime(nextBest))
        setGpBest(nextBest)
      }
    }).catch(() => setRaceRunning(false))
  }

  useEffect(() => {
    if (!raceRunning) return
    const id = window.setInterval(() => {
      const h = controller.current?.raceHud()
      if (h) setRaceHud({ lap: h.lap, place: h.place, sector: h.sector, progress: [...h.progress], edge: h.edge })
    }, 120)
    return () => window.clearInterval(id)
  }, [raceRunning])

  function grantStamp(id: StampId) {
    const next = collectStamp(passport, id)
    if (next === passport) return
    setPassport(next)
    saveSetting('badminton-arcade.passport', JSON.stringify(next.stamps))
  }

  function advanceCity(step: QuestStepId) {
    const next = advanceQuest(cityQuest, step)
    if (next === cityQuest) return
    setCityQuest(next)
    saveSetting('badminton-arcade.quest', JSON.stringify(next))
    if (next.done) {
      const paid = earn(wallet, questRewardXu)
      setWallet(paid)
      saveSetting(xuStorageKey, String(paid.xu))
    }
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
    if (startNew) controller.current?.startPvp(view)
    else controller.current?.updatePvp(view)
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
            roomState: msg.state,
            players: msg.players,
            streak: msg.streak,
            currentShot: msg.currentShot,
          }
          if (next.active) syncPvpCourt(next, false)
          return next
        })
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
    setCourtMenu((prev) => ({ ...prev, pvpStatus: 'creating', pvpMessage: 'Đang kết nối server 1vs1…' }))
    try {
      const client = ensurePvpClient()
      await client.connect()
      client.createRoom()
    } catch {
      setCourtMenu((prev) => ({
        ...prev,
        pvpStatus: 'idle',
        pvpMessage: 'Không kết nối được server 1vs1. Hãy chạy `npm run server` trước.',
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
        pvpMessage: 'Mã phòng cần đúng 4 ký tự hợp lệ (không dùng 0, O, 1, I).',
      }))
      return
    }
    setCourtMenu((prev) => ({ ...prev, roomCode: code, pvpStatus: 'joining', pvpMessage: `Đang vào phòng ${code}…` }))
    try {
      const client = ensurePvpClient()
      await client.connect()
      client.joinRoom(code)
    } catch {
      setCourtMenu((prev) => ({
        ...prev,
        roomCode: code,
        pvpStatus: 'idle',
        pvpMessage: 'Không kết nối được server 1vs1. Hãy chạy `npm run server` trước.',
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
      setCourtMenu((prev) => ({ ...prev, pvpMessage: `Link mời: ${inviteUrl}` }))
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
        pvpClientRef.current?.sendSwing(shot.shotId, side)
      }
      return
    }
    controller.current?.swing(side, timestamp)
  }

  function beginJoystick(event: PointerEvent<HTMLDivElement>) {
    if (!walking || event.button !== 0 || joystickPointer.current) return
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
    if (!stick || stick.id !== event.pointerId) return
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

  function beginLobbyGesture(event: PointerEvent<HTMLCanvasElement>) {
    if (!walking || event.button !== 0 || orbitPointer.current) return
    event.preventDefault()
    orbitPointer.current = { id: event.pointerId, lastX: event.clientX, lastY: event.clientY, travel: 0 }
    try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* synthetic QA pointers may not be active in browser */ }
  }

  function moveLobbyGesture(event: PointerEvent<HTMLCanvasElement>) {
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
    if (menuOpen || orbit.travel + Math.hypot(event.clientX - orbit.lastX, event.clientY - orbit.lastY) > 6) return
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
    if (movement === 'drag' && (active.draggedX || canDragCourtX(dx, dy, active.maxTravel))) {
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
      if (movement === 'swipe' && outcome.x) controller.current?.stepReceiver(outcome.x)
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
          <div className="score pvp-hud" aria-label="Thông tin trận 1vs1">
            <div className="score-col"><span>1vs1</span><b>{pvp.roomCode}</b></div>
            <div className="score-col"><span>PING</span><b>{pvp.rttMs !== null ? `${pvp.rttMs}ms` : '…'}</b></div>
            <div className="score-col"><span>ĐỐI THỦ</span><b>{pvp.players.find((p) => p.role !== pvp.role)?.connected ? 'Online' : 'Rớt mạng'}</b></div>
            <div className="score-col"><span>CHUỖI</span><b className="score-streak">×{pvp.streak}</b></div>
          </div>
        ) : (
          <div className="score solo-score">
            <div className="score-col"><span>CHUỖI</span><output aria-label="Chuỗi hiện tại">×{shownStreak}</output></div>
            <div className="score-col"><span>KỶ LỤC CHUỖI</span><b className="score-best">×{shownBestStreak}</b></div>
            <div className="score-col"><span>ĐIỂM</span><b className="solo-points">{shownPoints}</b></div>
          </div>
        ))}
      </header>

      <section className="arena" aria-label={walking ? 'Nhà thi đấu 3D' : 'Sân cầu lông 3D'}>
        <canvas ref={canvas} aria-hidden="true" onPointerDown={beginLobbyGesture} onPointerMove={moveLobbyGesture}
          onPointerUp={endLobbyGesture} onPointerCancel={cancelLobbyGesture} onLostPointerCapture={cancelLobbyGesture} />
        {walking && (
          <div className="coin-hud">
            <button className="wallet-pill" type="button" onClick={() => setWalletOpen(true)} aria-label={`Ví ${wallet.xu} Xu`}>
              <span aria-hidden="true">🪙</span>
              <b>{wallet.xu}</b>
              {coinDelta && <span key={coinDelta.id} className="wallet-pulse" aria-hidden="true" />}
            </button>
            {coinDelta && (
              <span key={coinDelta.id} className="wallet-floater" data-sign={coinDelta.value > 0 ? 'up' : 'down'} aria-live="polite">
                {coinDelta.value > 0 ? '+' : ''}{coinDelta.value}
              </span>
            )}
          </div>
        )}
        {phase === 'playing' && pvp.active && pvpCountdown && (
          <div className="pvp-countdown" role="status" aria-live="assertive">
            <span key={pvpCountdown} className="pvp-countdown-value">{pvpCountdown}</span>
          </div>
        )}
        {phase === 'playing' && (showFireSmash || showClutchSave || showPerfectBonus || perfectCharge > 0 || showArenaStreak) && <div className="arena-header">
          {showFireSmash && <span key={`fire-${rally!.points}`} className="fire-badge" aria-live="polite">🔥 FIRE SMASH! +{rally!.lastPointsDelta}</span>}
          {showClutchSave && <span key={`clutch-${rally!.points}`} className="clutch-badge" aria-live="polite">⚡ Cứu cầu sát nút!</span>}
          {showPerfectBonus && <span key={`bonus-${rally!.points}`} className="bonus-badge" aria-live="polite">{rally!.lastPointsDelta === 2 ? '+2 Perfect!' : 'Perfect!'}</span>}
          {!showFireSmash && perfectCharge > 0 && <span className="charge-badge" data-ready={perfectCharge === 2} aria-label={`Tích lửa ${perfectCharge} trên 3`}>
            🔥 {perfectCharge}/3
          </span>}
          {showArenaStreak && <span key={shownStreak} className="streak-badge" aria-live="polite">
            Chuỗi <b>×{shownStreak}</b>
          </span>}
        </div>}
        {walking && (
          <div className="lobby">
            <div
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
            </div>
            <CityUi stop={cityStop} wallet={wallet} owned={owned} quest={cityQuest} passport={passport} hideChrome={raceRunning}
              onBuy={handleBuyItem}
              onPho={(_choice: PhoChoice, price: number) => { handleSpend(price); grantStamp('eat') }}
              onCafe={(item: ShopItem) => { handleSpend(item.price); grantStamp('eat') }}
              onAdvance={advanceCity}
              onStamp={grantStamp}
              onWish={() => handleSpend(1)}
              onNavigate={(place: CityStop) => controller.current?.walkToCity(cityStops[place].x, cityStops[place].z) ?? false}
              onFish={(xu: number) => { const paid = earn(wallet, xu); setWallet(paid); saveSetting(xuStorageKey, String(paid.xu)) }} />
            <div className="lobby-zoom" aria-label="Thu phóng camera">
              <button className="view-button" type="button" aria-label="Thu nhỏ" onClick={() => controller.current?.zoomLobby(190)}>−</button>
              <button className="view-button" type="button" aria-label="Phóng to" onClick={() => controller.current?.zoomLobby(-190)}>+</button>
            </div>
            <div className="lobby-controls">
              {atStringCounter && (quest.status === 'active'
                ? <p className="counter-instruction" role="status">Trúng cả hai góc để mở cán tím</p>
                : <button type="button" className="primary" onClick={() => updateQuest(quest.status === 'available'
                    ? acceptOrEquip(quest) : switchUnlockedGrip(quest))}>
                    {quest.status === 'available' ? 'Nhận thử thách hai góc' : quest.status === 'ready' ? 'Gắn cán tím' : 'Dùng cán gốc'}
                  </button>)}
              {atJuiceCounter && <button type="button" className="primary" onClick={() => {
                controller.current?.unlockAudio()
                controller.current?.sipJuice()
              }}>
                Uống nước cam
              </button>}
              {atNursingHome && <button type="button" className="primary" onClick={() => {
                setNursingOpen(true)
                advanceCity('deliver')
                grantStamp('visit')
              }}>
                Thăm viện dưỡng lão
              </button>}
              {atWheelchairRace && <button type="button" className="primary" onClick={() => {
                controller.current?.unlockAudio()
                setRaceCard(true)
              }}>
                Đua xe lăn cùng các cụ
              </button>}
              <div className="view-controls">
                <button className="view-button" type="button" onClick={() => controller.current?.resetLobbyCamera()}>Sau lưng</button>
                {!inHall && !onDeck && <button className="view-button" type="button" onClick={() => controller.current?.walkToShip()}>Đến bến tàu</button>}
                {(inHall || onDeck) && <button ref={enterButton} className="primary" type="button" onClick={openCourtMenu}>{onDeck ? 'Vào sân trên tàu' : 'Vào sân'}</button>}
              </div>
            </div>
            {atNursingHome && nursingOpen && (
              <div className="nursing-card" role="dialog" aria-label="Viện dưỡng lão Bình Minh">
                <p className="nursing-kicker">Khu phố Bình Minh</p>
                <h2>Viện dưỡng lão Bình Minh</h2>
                <p>34 cụ đang an cư nơi cuối phố. Sân vườn có ghế đá, giàn hoa và một cụ đang ngồi hóng nắng, vẫy tay chào bạn.</p>
                <ul>
                  <li>6:00 — Lớp dưỡng sinh ngoài vườn</li>
                  <li>15:00 — Tiệc trà, nghe nhạc xưa</li>
                  <li>17:30 — Cả viện ra sân ngắm hoàng hôn</li>
                </ul>
                <button type="button" className="primary" onClick={() => setNursingOpen(false)}>Chào các cụ, hẹn gặp lại</button>
                <button type="button" className="primary" onClick={() => {
                  controller.current?.unlockAudio()
                  setNursingOpen(false)
                  setRaceCard(true)
                }}>Đua xe lăn cùng các cụ</button>
              </div>
            )}
            {raceCard && (
              <div className="nursing-card race-card" role="dialog" aria-label="Đường đua xe lăn Bình Minh">
                <p className="nursing-kicker">Vườn thiền · Khu phố Bình Minh</p>
                <h2>Đường đua xe lăn</h2>
                {raceRunning ? (
                  <p>Ba tay đua đang lao qua đường đua xuyên thành phố. Dùng ◀ ▶ để lái, giữ Đạp mạnh! để tăng tốc!</p>
                ) : raceResult ? (
                  raceResult.offTrack ? (
                    <>
                      <p>Bạn đã <strong>lái ra ngoài đường đua</strong> sau {raceResult.seconds.toFixed(1)} giây nên bị loại khỏi Grand Prix. Bạn chỉ còn xem được kết quả của các tay đua máy:</p>
                      <ol className="city-quest-list">
                        {(raceResult.bots ?? []).map((bot, rank) => (
                          <li key={bot.racer} data-state={rank === 0 ? 'done' : 'todo'}>Hạng {rank + 1}: tay đua #{bot.racer} · {bot.seconds.toFixed(1)} giây</li>
                        ))}
                      </ol>
                    </>
                  ) : (
                    <p>Bạn về <strong>{['nhất', 'nhì', 'ba'][raceResult.place - 1]}</strong> sau {raceResult.seconds.toFixed(1)} giây cho hai vòng đua Grand Prix. Các cụ vỗ tay rần rần và rủ bạn ở lại ăn chè sen.</p>
                  )
                ) : (
                  <p>Grand Prix Bình Minh: hai vòng xuyên thành phố, qua cầu trên cao và khúc cua gấp phía tây. Vô địch nhận +30 Xu, nhặt xu dọc đường tính riêng.</p>
                )}
                <ul>
                  <li>Đường đua có cổng xuất phát kẻ ô và cầu trên cao</li>
                  <li>Lái bằng ◀ ▶ hoặc phím A/D · giữ Đạp mạnh! / W để tăng tốc</li>
                  <li>Xe tự chạy thẳng: phải lái vào cua để bám đường, ra ngoài mép là bị loại ngay</li>
                  <li>Hai vòng, đích đến ngay dưới cổng vườn</li>
                </ul>
                {raceResult && (
                  <p className="race-result-meta">
                    {raceResult.offTrack ? (
                      <>Nhặt {raceResult.coins ?? 0} xu · Không có thưởng hạng khi ra ngoài đường đua</>
                    ) : (
                      <>
                        Vòng nhanh nhất {raceResult.bestLap?.toFixed(1) ?? '—'} giây · Nhặt {raceResult.coins ?? 0} xu ·
                        Thưởng +{raceReward(raceResult.place, raceResult.coins ?? 0)} Xu
                        {gpBest ? ` · Kỷ lục: ${formatBestTime(gpBest)}` : ''}
                      </>
                    )}
                  </p>
                )}
                {!raceRunning && !raceResult && gpBest && (
                  <p className="race-result-meta">Kỷ lục của bạn: {formatBestTime(gpBest)}</p>
                )}
                {raceRunning && raceHud && (
                  <div className="race-hud" role="status">
                    <span className="race-hud-title">🏁 Grand Prix Bình Minh</span>
                    <span>Vòng {raceHud.lap}/2 · Hạng {raceHud.place}/3 · Chặng {raceHud.sector + 1}/4{raceHud.edge ? ' · ⚠ Gần mép đường!' : ''}</span>
                    <div className="race-progress">
                      {raceHud.progress.map((p, i) => (
                        <span key={i} className="race-dot" data-player={i === 0} style={{ left: `${Math.min(100, Math.max(0, p * 100))}%` }} />
                      ))}
                    </div>
                  </div>
                )}
                {raceRunning && (
                  <div className="race-pads">
                    <button type="button" className="race-pad" aria-label="Lái sang trái"
                      onPointerDown={() => controller.current?.setRaceSteer(-1)}
                      onPointerUp={() => controller.current?.setRaceSteer(0)}
                      onPointerLeave={() => controller.current?.setRaceSteer(0)}
                      onPointerCancel={() => controller.current?.setRaceSteer(0)}>◀</button>
                    <button type="button" className="primary" aria-label="Giữ để tăng tốc"
                      onPointerDown={() => controller.current?.setRaceBoost(true)}
                      onPointerUp={() => controller.current?.setRaceBoost(false)}
                      onPointerLeave={() => controller.current?.setRaceBoost(false)}
                      onPointerCancel={() => controller.current?.setRaceBoost(false)}>
                      Đạp mạnh!
                    </button>
                    <button type="button" className="race-pad" aria-label="Lái sang phải"
                      onPointerDown={() => controller.current?.setRaceSteer(1)}
                      onPointerUp={() => controller.current?.setRaceSteer(0)}
                      onPointerLeave={() => controller.current?.setRaceSteer(0)}
                      onPointerCancel={() => controller.current?.setRaceSteer(0)}>▶</button>
                  </div>
                )}
                {!raceRunning && !raceResult && (
                  <>
                    <button type="button" className="primary" onClick={startGrandPrix}>Vào đua ngay</button>
                    <button type="button" className="mode-secondary" onClick={() => { setRaceCard(false); setStreetOpen(true) }}>Đường phố mới</button>
                  </>
                )}
                {!raceRunning && raceResult && (
                  <button type="button" className="primary" onClick={startGrandPrix}>Chơi lại</button>
                )}
                <button type="button" className="primary" onClick={() => setRaceCard(false)}>
                  {raceRunning ? 'Cổ vũ thôi' : 'Cảm ơn các cụ'}
                </button>
              </div>
            )}
          </div>
        )}
        {menuOpen && (
          <div className="overlay" role="dialog" aria-modal="true" aria-label="Chọn chế độ vào sân">
            <div className="panel court-mode-panel">
              {courtMenu.step === 'mode' ? (
                <>
                  <h2>Vào sân đấu</h2>
                  <p>Chọn chế độ thi đấu trên sân cầu lông.</p>
                  <div className="mode-actions">
                    <button className="primary" type="button" onClick={() => {
                      closeCourtMenu()
                      void start('kiki', !onDeck)
                    }}>
                      Đấu với AI
                    </button>
                    <button className="mode-secondary" type="button" onClick={() => setCourtMenu((prev) => ({
                      ...prev,
                      step: 'pvp',
                      pvpStatus: 'idle',
                      pvpMessage: '',
                    }))}>
                      Đấu 1vs1
                    </button>
                    <button className="mode-back" type="button" onClick={closeCourtMenu}>Quay lại</button>
                  </div>
                </>
              ) : (
                <>
                  <h2>Đấu 1vs1</h2>
                  {pvp.active && pvp.roomCode ? (
                    <div className="pvp-room-box">
                      <p className="pvp-room-label">Mã phòng</p>
                      <div className="pvp-room-code" aria-label="Mã phòng 1vs1">{pvp.roomCode}</div>
                      <button className="mode-secondary" type="button" onClick={copyInviteLink}>
                        {pvp.copied ? 'Đã sao chép link mời ✓' : 'Sao chép link mời'}
                      </button>
                      <p className="pvp-status" role="status">
                        {pvp.roomState === 'waiting'
                          ? 'Đang chờ đối thủ vào phòng…'
                          : pvp.players.find((p) => p.role !== pvp.role)?.ready
                            ? 'Đối thủ đã sẵn sàng!'
                            : 'Đủ 2 người · Bấm Sẵn sàng để bắt đầu.'}
                      </p>
                      {pvp.roomState === 'ready' && (
                        <button className="primary" type="button" onClick={togglePvpReady}>
                          {pvp.players.find((p) => p.role === pvp.role)?.ready ? 'Đã sẵn sàng ✓' : 'Sẵn sàng'}
                        </button>
                      )}
                      <div className="mode-actions">
                        <button className="mode-back" type="button" onClick={closeCourtMenu}>Rời phòng</button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p>Tạo phòng mới hoặc nhập mã để đấu trực tiếp cùng bạn bè.</p>
                      <div className="pvp-section">
                        <button className="primary" type="button" onClick={requestCreateRoom}>
                          Tạo phòng
                        </button>
                      </div>
                      <form className="pvp-join-form" onSubmit={(event) => {
                        event.preventDefault()
                        void requestJoinRoom()
                      }}>
                        <label className="visually-hidden" htmlFor="room-code-input">Mã phòng</label>
                        <input
                          id="room-code-input"
                          className="room-code-input"
                          type="text"
                          inputMode="text"
                          autoCapitalize="characters"
                          autoComplete="off"
                          maxLength={4}
                          placeholder="Nhập mã phòng (VD: AB23)"
                          value={courtMenu.roomCode}
                          onChange={(event) => setCourtMenu((prev) => ({
                            ...prev,
                            roomCode: normalizeRoomCode4(event.target.value),
                            pvpStatus: 'idle',
                          }))}
                        />
                        <button className="mode-secondary" type="submit">Vào phòng</button>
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
                        }))}>Quay lại</button>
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
          Vuốt trái hoặc phải hoặc dùng phím mũi tên trái, phải để đổi làn. Chạm trái hoặc phải để đánh vào góc đó.
        </p>}
        {canSwing && <div className="tap-zones" onPointerDown={beginCourtGesture} onPointerMove={moveCourtGesture}
          onPointerUp={endCourtGesture} onPointerCancel={cancelCourtGesture} onLostPointerCapture={cancelCourtGesture}>
          {(['left', 'right'] as const).map((side) => (
            <button key={side} ref={side === 'left' ? leftButton : undefined} className="tap-zone" type="button"
              aria-label={side === 'left' ? 'Đánh góc trái' : 'Đánh góc phải'} aria-describedby="receive-controls"
              onClick={(event) => {
                if (event.detail === 0) {
                  controller.current?.unlockAudio()
                  sendPvpOrAiSwing(side)
                }
              }}>
              <span className="tap-label">Đánh <span aria-hidden="true">{side === 'left' ? '↖' : '↗'}</span></span>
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
                    <h2>{pvp.matchEnd.winner === pvp.role ? 'Bạn thắng!' : 'Bạn thua!'}</h2>
                    <p className="total">×{pvp.matchEnd.streak} <span>chuỗi rally</span></p>
                    <p className="miss-reason">
                      {pvp.matchEnd.reason === 'disconnect'
                        ? (pvp.matchEnd.winner === pvp.role ? 'Đối thủ đã rời phòng hoặc mất kết nối.' : 'Bạn đã mất kết nối.')
                        : (pvp.matchEnd.winner === pvp.role ? 'Đối thủ đánh hụt cầu!' : 'Bạn đánh hụt cầu!')}
                    </p>
                  </div>
                  <div className="result-actions">
                    <button className="primary" ref={resultButton} onClick={requestPvpRematch}>
                      {pvp.players.find((p) => p.role === pvp.role)?.rematch ? 'Đang chờ đối thủ tái đấu…' : 'Tái đấu'}
                    </button>
                    <button className="mode-back" onClick={returnToHall}>Về sảnh</button>
                  </div>
                </>
              ) : phase === 'finished' && rally ? (
                <>
                  <div className="result-summary">
                    <h2>{newStreakRecord ? 'Kỷ lục chuỗi mới!' : 'Hết lượt!'}</h2>
                    <div className="solo-result-streak">
                      <p className="total">×{review?.bestStreak ?? rally.bestStreak} <span>chuỗi lượt này</span></p>
                      <p className="record">Kỷ lục chuỗi <b>×{bestStreak}</b></p>
                    </div>
                    {review && <div className="round-stats solo-result-stats">
                      <span>Perfect <b>{review.perfectCount}</b></span>
                      <span>Điểm <b>{review.points}</b></span>
                      <span>{newScoreRecord ? 'Kỷ lục điểm mới' : 'Kỷ lục điểm'} <b>{bestScore}</b></span>
                    </div>}
                    {breakReason && <p className="miss-reason">
                      Trượt cầu: {missed && missReason(missed.drop) === breakReason
                        ? <MissFeedback replay={missed} />
                        : <><strong>{reasonLabel(breakReason)}</strong> · {missTip(breakReason)}</>}
                    </p>}
                    {quest.status !== 'available' && review && <p className="record">
                      Nhiệm vụ hai góc <b>{cornerProgress(review.corners)}</b>
                    </p>}
                  </div>
                  <div className="result-actions">
                    <button className="primary" ref={resultButton}
                      onClick={() => start('kiki', false)}>Chơi lại ngay</button>
                    {quest.status === 'ready' && <button className="mode-back" onClick={() => updateQuest(acceptOrEquip(quest))}>Gắn cán tím</button>}
                    <button className="mode-back" onClick={returnToHall}>{onDeck ? 'Về boong tàu' : 'Về nhà thi đấu'}</button>
                  </div>
                  <p className="tap-retry-hint">Chạm bất kỳ đâu để chơi lại ngay</p>
                </>
              ) : phase === 'failed' ? (
                <p role="alert">Sân 3D không tải được. Hãy kiểm tra WebGL rồi tải lại trang.</p>
              ) : (
                <h2 role="status">{phase === 'preparing' ? 'Đang chuẩn bị sân…' : 'Đang mở sân đấu…'}</h2>
              )}
            </div>
          </div>
        )}
      </section>
      <footer className="settings" aria-label="Cài đặt chơi">
        <button type="button" onClick={toggleMovement} aria-label={`Di chuyển, chế độ ${movement === 'swipe' ? 'vuốt ba vùng' : 'kéo tự do'}`}>
          Di chuyển <b>{movement === 'swipe' ? 'Vuốt' : 'Kéo'}</b>
        </button>
        <button type="button" onClick={toggleAudio} aria-pressed={!muted}>Âm thanh <b>{muted ? 'Tắt' : 'Bật'}</b></button>
        <button type="button" onClick={toggleMotion} aria-pressed={!reduced} disabled={systemReduced}
          title={systemReduced ? 'Tắt theo cài đặt giảm chuyển động của thiết bị' : undefined}>
          Hoạt cảnh <b>{reduced ? 'Tắt' : 'Bật'}</b>
        </button>
      </footer>

      {walletOpen && (
        <div className="overlay sheet-overlay" role="dialog" aria-modal="true" aria-label="Ví Bình Minh">
          <div className="panel sheet">
            <div className="sheet-head">
              <h2>Ví Bình Minh</h2>
              <button className="sheet-close" type="button" aria-label="Đóng" onClick={() => setWalletOpen(false)}>✕</button>
            </div>
            <p className="wallet-balance">🪙 <b>{wallet.xu}</b> Xu</p>
            <ul className="wallet-earn">
              <li>Đua xe lăn, câu cá và thả diều có thưởng Xu.</li>
              <li>Hoàn thành “Một ngày ở Bình Minh” được 50 Xu.</li>
              <li>Tiêu Xu ở tạp hoá, quán phở và cà phê.</li>
            </ul>
          </div>
        </div>
      )}      {streetOpen && <StreetRun onClose={() => setStreetOpen(false)} />}

    </main>
  )
}
