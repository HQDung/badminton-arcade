import { useEffect, useRef, useState } from 'react'
import { CoinIcon } from './icons'
import { ArcadeHub, type ArcadeGame } from './ArcadeHub'
import { bindings,mapped,save } from './controls'
import type { PointerEvent } from 'react'
import { brunoUnlockScore, brunoUnlockStreak, chainGoal, guidedReceive, hasFireSmashCue, livesMax, missReason, openingServe, opponentNames, oppositeSide, quickPlayGoal, rivalUnlocked, runGoals } from './rally'
import type { MatchReview, MissAttempt, Opponent, RallyState } from './rally'
import { gripSettingKey, legacyGripQuestKey, lilacGrip, readGrip } from './grip'
import type { Grip } from './grip'
import { MissFeedback, missTip, reasonLabel } from './ShotReview'
import type { Side } from './game'
import { canDragCourtX, resolveCourtGesture } from './courtGesture'
import { Fishing } from './SunsetCatch'
import { computeJoystick } from './joystick'
import { finePointerQuery, hoverQuery, lookDelta, lookTakesClick, resolveInputMode, shouldRequestLook } from './inputMode'
import type { InputMode } from './inputMode'
import { initialCourtMenu, pvpMessageText, type CourtMenuState } from './courtMenu'
import { returnAccent, canTapRetry, scoreMultiplier, streakSignTier, streakTierLabel } from './feel'
import type { GameController, ReceiverGuide, TimingCue } from './court'
import { CityUi } from './cityUi'
import { shellChrome } from './shellUi'
import { ClubSession } from './ClubSession'
import { copyFor, defaultLocale, localeNames, localeStorageKey, readLocale, type Copy, type Locale, type Place } from './i18n'
import { fullscreenLabel, fullscreenMessage, fullscreenState, type FullscreenDocument, type FullscreenState } from './fullscreen'
import {
  advanceQuest, buyItem, createWallet, earn, localDay, marketItems, newQuest,
  questRewardXu, resetQuestIfNewDay, spend, walletDelta,
  type Owned, type PhoChoice, type QuestState, type QuestStepId, type ShopItem, type Wallet, xuStorageKey,
} from './cityGame'
import { grandPrixBestKey, parseBestTime, racePrizeFor, raceRecorded, raceStickControls, serializeBestTime } from './grandPrix'
import { cityStops, type CityStop } from './walkmap'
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
const quickPlayBestKey = 'badminton-arcade.quick-play-best-streak'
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

function rallyMessage(state: RallyState, text: Copy) {
  const rival = opponentNames[state.opponent]
  const lane = text.lane[state.receive < 0 ? 'left' : state.receive > 0 ? 'right' : 'center']
  switch (state.phase) {
    case 'incoming':
      if (state.reply === 'drive') return text.rally.drive(lane)
      if (state.reply === 'short') return text.rally.drop(rival)
      if (state.reply === 'cross') return text.rally.cross(rival, lane)
      if (state.reply === 'lift') return text.rally.lift(rival)
      return ''
    case 'return': {
      const gain = state.lastPointsDelta ?? 1
      if (state.fireSmash) return text.rally.fireSmash(gain)
      if (state.clutchSave) return text.rally.clutch(gain)
      if (state.openCorner) return text.rally.openCorner(gain)
      if (state.perfectCharge > 0) return text.rally.perfect(gain)
      if (state.depth === 'short') return text.rally.shortReturn(gain)
      return text.rally.good(gain)
    }
    case 'drop': {
      const reason = reasonLabel(missReason(state), text)
      if (state.lives > 0) return text.rally.livesLeft(reason, state.lives)
      return text.rally.rivalWins(reason, rival)
    }
    case 'finished':
      return text.rally.runOver(rival)
    default:
      return ''
  }
}

const catchPreview = new URLSearchParams(location.search).get('catch') === 'voxel'

export function App() {
  // One stored choice drives every dictionary lookup below, so a screen never
  // mixes locales. English is the default (AGENTS.md).
  const [locale, setLocale] = useState<Locale>(() => readLocale(readSetting(localeStorageKey)))
  const text = copyFor[locale]
  const [keys,setKeys]=useState(bindings)
  const [hubOpen,setHubOpen]=useState(false)
  const gameRoot = useRef<HTMLDivElement>(null)
  const gameMenuButton = useRef<HTMLButtonElement>(null)
  const gameMenuDialog = useRef<HTMLDivElement>(null)
  const [gameMenuOpen, setGameMenuOpen] = useState(false)
  const [fullscreen, setFullscreen] = useState<FullscreenState>('off')
  const [fullscreenBlocked, setFullscreenBlocked] = useState(false)
  const launchArcade = useRef<((game: ArcadeGame) => void) | null>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const controller = useRef<GameController | null>(null)
  const preparing = useRef(false)
  const joystickPointer = useRef<{ id: number; originX: number; originY: number } | null>(null)
  const orbitPointer = useRef<{ id: number; lastX: number; lastY: number; travel: number; lookRequested: boolean } | null>(null)
  const courtGesture = useRef<{ id: number; x: number; y: number; lastX: number; maxTravel: number; draggedX: boolean } | null>(null)
  const [joystickKnob, setJoystickKnob] = useState<{ x: number; y: number; active: boolean }>({ x: 0, y: 0, active: false })
  const enterButton = useRef<HTMLButtonElement>(null)
  const courtMenuDialog = useRef<HTMLDivElement>(null)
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
  const [trip, setTrip] = useState<'quick' | 'dock' | 'fish' | 'race' | null>(null)
  const [onDeck, setOnDeck] = useState(false)
  const [atFishingSpot, setAtFishingSpot] = useState(false)
  const [fishingOpen, setFishingOpen] = useState(false)
  const fishButton = useRef<HTMLButtonElement>(null)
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
  // One ledger for every Xu change. Earn, spend, shop and quest rewards all go
  // through updateWallet, so two events in the same tick add up instead of
  // overwriting each other. prevXu mirrors the committed balance, hudXu feeds
  // the coin floater.
  const walletRef = useRef(wallet)
  const prevXu = useRef(wallet.xu)
  const hudXu = useRef(wallet.xu)
  const [coinDelta, setCoinDelta] = useState<{ value: number; id: number } | null>(null)
  const [walletOpen, setWalletOpen] = useState(false)
  const [clubOpen, setClubOpen] = useState(false)
  const [cityOverlay, setCityOverlay] = useState<'shop' | 'board' | null>(null)
  const [nursingOpen, setNursingOpen] = useState(false)
  const [atWheelchairRace, setAtWheelchairRace] = useState(false)
  const [raceCard, setRaceCard] = useState(false)
  const [raceRunning, setRaceRunning] = useState(false)
  const [raceResult, setRaceResult] = useState<{ seconds: number; place: number; total: number; bestLap?: number; coins?: number; aborted?: boolean } | null>(null)
  const [raceHud, setRaceHud] = useState<{ lap: number; place: number; sector: number; progress: number[]; edge: boolean; rock?: boolean; underwater?: boolean; countdown?: number } | null>(null)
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
  const [newBruno, setNewBruno] = useState(false)
  const rivalRef = useRef<Opponent>('kiki')
  const soloShipCourt = useRef(false)
  const soloChallenge = useRef(false)
  const quickPlayBest = useRef<number | null>(null)
  const quickPlayTarget = useRef<number | null>(null)
  const brunoBeforeRun = useRef(false)
  const [grip, setGrip] = useState(() => readGrip(readSetting(gripSettingKey), readSetting(legacyGripQuestKey)))
  const gripRef = useRef(grip)
  const shownPoints = rally?.points ?? 0
  const shownStreak = pvp.active ? pvp.streak : rally?.streak ?? 0
  const shownLives = rally?.lives ?? livesMax
  const shownTier = streakSignTier(shownStreak)
  const shownTierLabel = streakTierLabel(shownStreak, text)
  const shownMultiplier = scoreMultiplier(shownStreak)
  const challenge = !pvp.active && soloChallenge.current ? chainGoal(review?.bestStreak ?? rally?.bestStreak ?? 0, text) : undefined
  const quickTarget = !pvp.active ? quickPlayTarget.current : null
  const quickProgress = review?.bestStreak ?? rally?.bestStreak ?? 0
  const highlightWinner = review?.highlight?.winner
  const highlightPoints = highlightWinner?.lastPointsDelta
  const runHighlight = highlightWinner?.fireSmash
    ? text.rally.fireHighlight(highlightPoints)
    : review?.fireSmashCount ? text.rally.fireCountHighlight(review.fireSmashCount)
      : highlightWinner ? text.rally.cornerHighlight(highlightWinner.shot.side, highlightPoints)
        : review?.clutchCount ? text.rally.clutchHighlight : undefined
  const brunoOpen = rivalUnlocked('bruno', bestStreak, bestScore)
  const canSwing = phase === 'playing'
  const timingWindow = timingCue !== 'closed'
  const walking = phase === 'walking'
  const courtOpen = walking && courtMenu.step !== 'closed'
  // One rule set decides which overlay owns the screen and which lobby
  // controls may show; nothing below keeps its own visibility formula.
  const chrome = shellChrome({
    walking,
    raceRunning,
    racePaused: gameMenuOpen && (raceRunning || raceCard),
    raceResult: raceCard && raceResult !== null,
    courtMenu: courtOpen,
    pvp: courtOpen && courtMenu.step === 'pvp',
    menu: gameMenuOpen && !raceRunning && !raceCard,
    arcade: hubOpen,
    wallet: walletOpen,
    club: clubOpen,
    nursing: nursingOpen,
    fishing: fishingOpen,
    shop: cityOverlay === 'shop',
    board: cityOverlay === 'board',
  })
  const missed = review?.miss
  const incoming = !pvp.active && rally?.phase === 'incoming' ? rally : undefined
  const receive = incoming?.receive
  const needsMove = incoming && !guide.inPosition && !guidedReceive(incoming)
  const moveVerb = movement === 'swipe' ? text.cue.swipe : text.cue.drag
  const laneHint = receive === 0 ? text.cue.backToCenter
    : receive === -1 ? text.cue.left(moveVerb)
      : text.cue.right(moveVerb)
  const moveHint = guide.adjustX ? laneHint : ''
  const moveDir = needsMove && guide.adjustX ? (receive === -1 ? 'left' : receive === 1 ? 'right' : 'center') : undefined
  const breakReason = review?.lastBreakReason ?? (missed ? missReason(missed.drop) : undefined)
  const openCorner = incoming && guide.showCorner ? oppositeSide(incoming.cover) : undefined
  const cornerHint = openCorner ? text.cue.aimCorner(openCorner) : ''
  const movementCue = needsMove ? moveHint : ''
  const rallyNotice = !pvp.active && rally ? rallyMessage(rally, text) : ''
  const showGesture = guide.positionLesson === 'move'
  const showArenaStreak = pvp.active && shownStreak >= 2
  const perfectCharge = !pvp.active && phase === 'playing' ? (rally?.perfectCharge ?? 0) : 0
  const fireReady = perfectCharge === 2 && rally !== undefined && hasFireSmashCue(rally)
  const showCharge = perfectCharge === 1 || fireReady
  const pvpResult = pvp.lastResult
  const pvpFeedback = pvpResult?.hitter === pvp.role && pvpResult?.nextShot
    ? pvpResult.quality === 'perfect' ? text.result.feedback.perfect : text.result.feedback.good
    : ''
  const soloAccent = !swingMiss && rally?.phase === 'return' ? returnAccent(rally) : undefined
  const racePlace: Place = raceResult ? Math.min(3, Math.max(1, raceResult.place)) as Place : 1
  const pvpAccent = pvpFeedback ? (pvpResult?.quality === 'perfect' ? 'perfect' : 'good') : undefined
  const hitAccent = timingWindow ? undefined : pvp.active ? pvpAccent : soloAccent
  const playCue = pvp.active ? timingWindow ? text.cue.tap : pvpFeedback
    : swingMiss ? reasonLabel(swingMiss, text)
    : timingWindow ? (incoming && openingServe(incoming) ? text.cue.tapToHit : text.cue.tap)
      : guide.positionLesson === 'confirm' ? text.cue.inPosition
        : cornerHint || movementCue || rallyNotice ||
          (incoming && openingServe(incoming) ? text.cue.ring : '')
  const cueDir = !pvp.active && !swingMiss && !timingWindow && guide.positionLesson !== 'confirm' && !cornerHint ? moveDir : undefined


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
        onFishingSpot: setAtFishingSpot,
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
          if (quickPlayTarget.current !== null) {
            quickPlayBest.current = keepBestNumber(quickPlayBestKey, quickPlayBest.current ?? 0, result.bestStreak).best
          }
          setReview(result)
          const nextScore = keepBestNumber(bestScoreKey, bestScoreRef.current, result.points)
          bestScoreRef.current = nextScore.best
          setBestScore(nextScore.best)
          setNewScoreRecord(nextScore.isNew)
          const nextStreak = keepBestNumber(bestStreakKey, bestStreakRef.current, result.bestStreak)
          bestStreakRef.current = nextStreak.best
          setBestStreak(nextStreak.best)
          setNewStreakRecord(nextStreak.isNew)
          setNewBruno(rivalUnlocked('bruno', nextStreak.best, nextScore.best) && !brunoBeforeRun.current)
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
        if (catchPreview) {
          setTrip('fish')
          game.walkToFishing(arrived => {
            if (!mounted) return
            setTrip(null)
            if (!arrived) return
            game.setFishingOpen(true)
            setFishingOpen(true)
          })
        }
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

  // Follow the browser's real fullscreen element so Esc, the browser's own exit
  // control and our toggle all leave the menu in the same state.
  useEffect(() => {
    const doc = document as FullscreenDocument
    function sync() {
      const next = fullscreenState(doc, gameRoot.current)
      setFullscreen(next)
      if (next !== 'other') setFullscreenBlocked(false)
    }
    function fail() {
      setFullscreenBlocked(true)
    }
    sync()
    document.addEventListener('fullscreenchange', sync)
    document.addEventListener('webkitfullscreenchange', sync)
    document.addEventListener('fullscreenerror', fail)
    document.addEventListener('webkitfullscreenerror', fail)
    return () => {
      document.removeEventListener('fullscreenchange', sync)
      document.removeEventListener('webkitfullscreenchange', sync)
      document.removeEventListener('fullscreenerror', fail)
      document.removeEventListener('webkitfullscreenerror', fail)
    }
  }, [])

  // The menu freezes solo play; an online match keeps its server clock, so the
  // menu blocks local input but says plainly that the match is still running.
  useEffect(() => {
    controller.current?.setMenuPaused(gameMenuOpen && !pvp.active)
    // Esc during a race opens the same sheet as the pause button; only the
    // sheet's "leave race" action actually quits.
    if (!raceRunning) return
    if (gameMenuOpen) {
      joystickPointer.current = null
      setJoystickKnob({ x: 0, y: 0, active: false })
      controller.current?.setRaceSteer(0)
      controller.current?.setRaceBoost(false)
      controller.current?.setRacePaused?.(true)
    } else {
      controller.current?.setRacePaused?.(false)
    }
  }, [gameMenuOpen, pvp.active, phase, raceRunning])

  useEffect(() => {
    if (!gameMenuOpen) return
    gameMenuDialog.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true })
    function key(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        closeGameMenu()
        return
      }
      if (event.key !== 'Tab') return
      const buttons = gameMenuDialog.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')
      if (!buttons?.length) return
      const first = buttons[0]
      const last = buttons[buttons.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [gameMenuOpen])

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
    if (!chrome.lobby) releaseLobbyLook()
  }, [chrome.lobby])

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
    if (courtMenu.step !== 'closed') courtMenuDialog.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true })
  }, [courtMenu.step])

  // Esc closes the one sheet that owns the screen. Race pause, results and the
  // arcade dialog listen for their own Esc; the rest would otherwise have no
  // keyboard way out when no button holds focus.
  useEffect(() => {
    function onEscape(event: KeyboardEvent) {
      if (event.code !== 'Escape' || event.defaultPrevented) return
      const target = event.target
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return
      if (chrome.overlay === 'wallet') setWalletOpen(false)
      else if (chrome.overlay === 'nursing') setNursingOpen(false)
      else if (chrome.overlay === 'shop' || chrome.overlay === 'board') setCityOverlay(null)
      else if (chrome.overlay === 'club') document.querySelector<HTMLDialogElement>('dialog.club-dialog')?.dispatchEvent(new Event('cancel', { cancelable: true }))
      else if (chrome.overlay === 'court') closeCourtMenu(true)
    }
    window.addEventListener('keydown', onEscape)
    return () => window.removeEventListener('keydown', onEscape)
  }, [chrome.overlay, onDeck])

  useEffect(() => {
    if (!chrome.worldInput) return
    const surface = canvas.current!
    const lobbyMode = chrome.lobby
    function keyDown(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      if (event.defaultPrevented || !lobbyMode && event.code === 'KeyE') return
      if(event.defaultPrevented||document.querySelector('[role="dialog"][aria-modal="true"]')||event.target instanceof HTMLInputElement)return
      const code=mapped(keys,raceRunning?'Race':'City',event.code)
      if (code === 'KeyE') {
        if (!event.repeat) (document.getElementById('city-action-pill')??enterButton.current)?.click()
      } else if (walkKeys.has(code)) {
        event.preventDefault()
        controller.current?.setLobbyKey(code, true)
      }
    }
    function keyUp(event: KeyboardEvent) {
      const code=mapped(keys,raceRunning?'Race':'City',event.code)
      if (walkKeys.has(code)) controller.current?.setLobbyKey(code, false)
    }
    function clear() {
      controller.current?.clearLobbyKeys()
      controller.current?.setLobbyMove(0, 0)
      joystickPointer.current = null
      orbitPointer.current = null
      setJoystickKnob({ x: 0, y: 0, active: false })
    }
    function wheel(event: WheelEvent) {
      if (event.ctrlKey || !lobbyMode) return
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
  }, [chrome.worldInput, chrome.lobby, keys, raceRunning])

  useEffect(() => {
    courtGesture.current = null
    if (!canSwing || pvp.active || gameMenuOpen) return
    function move(event: KeyboardEvent) {
      const code=mapped(keys,'Badminton',event.code)
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
        (code !== 'ArrowLeft' && code !== 'ArrowRight')) return
      event.preventDefault()
      if (event.repeat) return
      controller.current?.unlockAudio()
      controller.current?.stepReceiver(code === 'ArrowLeft' ? -1 : 1)
    }
    window.addEventListener('keydown', move)
    return () => window.removeEventListener('keydown', move)
  }, [phase, movement, canSwing, pvp.active, gameMenuOpen, keys])

  async function start(
    rival: Opponent,
    { enter = false, teachMovement = enter, ship = soloShipCourt.current, challenge = false, quickPlay = false }:
      { enter?: boolean; teachMovement?: boolean; ship?: boolean; challenge?: boolean; quickPlay?: boolean } = {},
  ) {
    const game = controller.current
    if (!game || preparing.current) return
    game.unlockAudio()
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
    setNewBruno(false)
    rivalRef.current = rival
    soloShipCourt.current = ship
    soloChallenge.current = challenge
    if (quickPlay) quickPlayBest.current ??= readBestNumber(quickPlayBestKey)
    quickPlayTarget.current = quickPlay ? quickPlayGoal(quickPlayBest.current ?? 0) : null
    brunoBeforeRun.current = rivalUnlocked('bruno', bestStreakRef.current, bestScoreRef.current)
    setSwingMiss(undefined)
    setTimingCue('closed')
    setPhase(enter ? 'entering' : 'playing')
    game.selectShipCourt(ship)
    const seed = quickPlay ? Math.floor(Math.random() * 0x100000000) : undefined
    game.start(rival, enter, teachMovement, seed)
  }

  function retrySolo() {
    void start(rivalRef.current, { challenge: soloChallenge.current, quickPlay: quickPlayTarget.current !== null })
  }

  function switchGrip() {
    const next: Grip = gripRef.current === 'lilac' ? 'original' : 'lilac'
    gripRef.current = next
    saveSetting(gripSettingKey, next)
    setGrip(next)
    controller.current?.setGripColor(next === 'lilac' ? lilacGrip : undefined)
  }

  // Coin HUD: float the signed change and pulse the pill whenever the wallet moves.
  useEffect(() => {
    const delta = walletDelta({ xu: hudXu.current }, wallet)
    hudXu.current = wallet.xu
    if (!delta) return
    setCoinDelta({ value: delta, id: Date.now() })
    const id = window.setTimeout(() => setCoinDelta(null), 900)
    return () => window.clearTimeout(id)
  }, [wallet])

  function updateWallet(change: (current: Wallet) => Wallet) {
    const next = change(walletRef.current)
    if (next.xu === walletRef.current.xu) return
    walletRef.current = next
    prevXu.current = next.xu
    setWallet(next)
    saveSetting(xuStorageKey, String(next.xu))
  }

  function handleBuyItem(item: ShopItem) {
    const result = buyItem(walletRef.current, owned, item)
    if (!result.ok) return
    updateWallet(() => result.wallet)
    setOwned(result.owned)
    saveSetting('badminton-arcade.owned', JSON.stringify(result.owned))
    if (item.id === 'banh-mi-stall') advanceCity('bread')
    if (marketItems.some((marketItem) => marketItem.id === item.id)) advanceCity('market')
  }

  function handleSpend(price: number) {
    const paid = spend(walletRef.current, price)
    if (paid.ok) updateWallet(() => paid.wallet)
  }

  // Earns through the ledger so rapid race-coin pickups never go stale.
  function earnXu(amount: number) {
    if (amount <= 0) return
    updateWallet((current) => earn(current, amount))
  }

  function startGrandPrix() {
    if (raceRunning) return
    controller.current?.unlockAudio()
    advanceCity('race')
    controller.current?.setRaceCoinListener(earnXu)
    setRaceCard(true)
    setRaceResult(null)
    setRaceHud(null)
    setRaceRunning(true)
    controller.current?.startWheelchairRace().then((result) => {
      setRaceRunning(false)
      controller.current?.setRaceUnderwaterAudio(false)
      if (result.aborted || result.seconds <= 0) {
        // Quit mid-lap or a failed build: coins already picked up stay
        // earned, but no placement prize and no best time are recorded.
        // Close the race card too, so quitting returns straight to the
        // normal walking view instead of leaving the card on screen.
        setRaceCard(false)
        setRaceResult(null)
        setRaceHud(null)
        return
      }
      setRaceResult(result)
      const prize = racePrizeFor(result)
      if (prize > 0) earnXu(prize)
      if (!raceRecorded(result)) return
      const candLap = result.bestLap ?? result.seconds
      const cur = parseBestTime(readSetting(grandPrixBestKey))
      const nextBest = cur
        ? { lap: Math.min(cur.lap, candLap), total: Math.min(cur.total, result.seconds) }
        : { lap: candLap, total: result.seconds }
      if (!cur || nextBest.lap !== cur.lap || nextBest.total !== cur.total) {
        saveSetting(grandPrixBestKey, serializeBestTime(nextBest))
      }
    }).catch(() => {
      setRaceRunning(false)
      setRaceCard(false)
      controller.current?.setRaceUnderwaterAudio(false)
    })
  }

  function quitGrandPrix() {
    if (!raceRunning) return
    controller.current?.setRaceSteer(0)
    controller.current?.setRaceBoost(false)
    controller.current?.quitWheelchairRace()
  }

  useEffect(() => {
    if (!raceRunning) return
    const pageHide = (event: PageTransitionEvent) => {
      if (event.persisted) return
      controller.current?.setRacePaused?.(false)
      controller.current?.quitWheelchairRace()
    }
    window.addEventListener('pagehide', pageHide)
    return () => window.removeEventListener('pagehide', pageHide)
  }, [raceRunning])

  useEffect(() => {
    if (!raceRunning) return
    const id = window.setInterval(() => {
      const h = controller.current?.raceHud()
      if (h) {
        setRaceHud({ lap: h.lap, place: h.place, sector: h.sector, progress: [...h.progress], edge: h.edge, rock: h.rock, underwater: h.underwater, countdown: h.countdown })
        controller.current?.setRaceUnderwaterAudio(h.underwater)
      }
    }, 120)
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== 'Escape' || event.defaultPrevented) return
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return
      setGameMenuOpen(true)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.clearInterval(id)
      window.removeEventListener('keydown', onKey)
      resetRaceStick()
    }
  }, [raceRunning])

  function advanceCity(step: QuestStepId) {
    const next = advanceQuest(cityQuest, step)
    if (next === cityQuest) return
    setCityQuest(next)
    saveSetting('badminton-arcade.quest', JSON.stringify(next))
    if (next.done) updateWallet((current) => earn(current, questRewardXu))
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
      const label = pvpCountdownLabel(pvp.serverStartAt, client.getServerNow(), text.pvp.start)
      setPvpCountdown(label)
    }
    tick()
    const timer = window.setInterval(tick, 100)
    return () => window.clearInterval(timer)
  }, [pvp.active, pvp.roomState, pvp.serverStartAt, text])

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
        setCourtMenu((prev) => ({
          ...prev,
          pvpStatus: 'idle',
          pvpMessage: { kind: 'server', error: { code: msg.code, message: msg.message, reason: msg.reason } },
        }))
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
          setGameMenuOpen(false)
          setPhase('playing')
        }
        return
      }
      if (msg.type === 'match_start') {
        setCourtMenu((prev) => ({ ...prev, step: 'closed', pvpStatus: 'idle', pvpMessage: '' }))
        setGameMenuOpen(false)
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
    const ship = pvpRef.current.active ? onDeck : soloShipCourt.current
    soloChallenge.current = false
    quickPlayTarget.current = null
    if (pvpRef.current.active) {
      pvpClientRef.current?.leaveRoom()
      pvpClientRef.current?.disconnect()
      pvpClientRef.current = null
      updatePvpState(() => initialPvpState)
      controller.current?.stopPvp()
    }
    setCourtMenu((prev) => ({ ...prev, step: 'closed', pvpStatus: 'idle', pvpMessage: '' }))
    controller.current?.selectShipCourt(ship)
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

  function closeCourtMenu(restoreFocus = false) {
    if (pvpRef.current.active && pvpRef.current.roomState !== 'playing') {
      pvpClientRef.current?.leaveRoom()
      pvpClientRef.current?.disconnect()
      pvpClientRef.current = null
      updatePvpState(() => initialPvpState)
      controller.current?.stopPvp()
      controller.current?.returnToHall('inside')
    }
    setCourtMenu((prev) => ({ ...prev, step: 'closed', pvpStatus: 'idle', pvpMessage: '' }))
    if (restoreFocus) requestAnimationFrame(() => enterButton.current?.focus({ preventScroll: true }))
  }

  async function requestCreateRoom() {
    setCourtMenu((prev) => ({ ...prev, pvpStatus: 'creating', pvpMessage: { kind: 'connecting' } }))
    try {
      const client = ensurePvpClient()
      await client.connect()
      client.createRoom(undefined, onDeck ? 'ship' : 'stadium')
    } catch {
      setCourtMenu((prev) => ({
        ...prev,
        pvpStatus: 'idle',
        pvpMessage: { kind: 'connectFailed' },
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
        pvpMessage: { kind: 'invalidCode' },
      }))
      return
    }
    setCourtMenu((prev) => ({ ...prev, roomCode: code, pvpStatus: 'joining', pvpMessage: { kind: 'joining', code } }))
    try {
      const client = ensurePvpClient()
      await client.connect()
      client.joinRoom(code)
    } catch {
      setCourtMenu((prev) => ({
        ...prev,
        roomCode: code,
        pvpStatus: 'idle',
        pvpMessage: { kind: 'connectFailed' },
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
      setCourtMenu((prev) => ({ ...prev, pvpMessage: { kind: 'inviteLink', url: inviteUrl } }))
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
    if (!chrome.worldInput || event.button !== 0 || joystickPointer.current) return
    event.preventDefault()
    event.stopPropagation()
    const rect = event.currentTarget.getBoundingClientRect()
    const originX = rect.left + rect.width / 2
    const originY = rect.top + rect.height / 2
    joystickPointer.current = { id: event.pointerId, originX, originY }
    const sample = computeJoystick(originX, originY, event.clientX, event.clientY)
    setJoystickKnob({ x: sample.knobX, y: sample.knobY, active: true })
    if (raceRunning) applyRaceStick(sample.vector.x, sample.vector.y)
    else controller.current?.setLobbyMove(sample.vector.x, sample.vector.y, true)
    try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* synthetic QA pointers may not be active in browser */ }
  }

  function moveJoystick(event: PointerEvent<HTMLDivElement>) {
    const stick = joystickPointer.current
    if (!chrome.worldInput || !stick || stick.id !== event.pointerId) return
    const sample = computeJoystick(stick.originX, stick.originY, event.clientX, event.clientY)
    setJoystickKnob({ x: sample.knobX, y: sample.knobY, active: true })
    if (raceRunning) applyRaceStick(sample.vector.x, sample.vector.y)
    else controller.current?.setLobbyMove(sample.vector.x, sample.vector.y)
  }

  function endJoystick(event: PointerEvent<HTMLDivElement>) {
    if (joystickPointer.current?.id !== event.pointerId) return
    joystickPointer.current = null
    setJoystickKnob({ x: 0, y: 0, active: false })
    if (raceRunning) {
      controller.current?.setRaceSteer(0)
      controller.current?.setRaceBoost(false)
    } else controller.current?.setLobbyMove(0, 0)
  }

  // During a race the same thumbstick steers: sideways is the wheel,
  // pushed fully up is boost. Phones have no WASD to fall back on.
  function applyRaceStick(x: number, y: number) {
    const controls = raceStickControls(x, y)
    controller.current?.setRaceSteer(controls.steer)
    controller.current?.setRaceBoost(controls.boost)
  }

  function resetRaceStick() {
    joystickPointer.current = null
    setJoystickKnob({ x: 0, y: 0, active: false })
    controller.current?.setRaceSteer(0)
    controller.current?.setRaceBoost(false)
  }

  function releaseLobbyLook() {
    const surface = canvas.current
    if (!surface || document.pointerLockElement !== surface) return
    try { document.exitPointerLock() } catch { /* browsers without pointer lock keep dragging */ }
  }

  function requestLobbyLook(surface: HTMLCanvasElement) {
    if (!shouldRequestLook(inputMode, !chrome.lobby, lobbyLook,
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
    if (!chrome.worldInput || event.button !== 0 || orbitPointer.current) return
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
    if (event.pointerType !== 'mouse' || !chrome.lobby || orbit.travel + Math.hypot(event.clientX - orbit.lastX, event.clientY - orbit.lastY) > 6) return
    const rect = event.currentTarget.getBoundingClientRect()
    const x = (event.clientX - rect.left) / rect.width
    const y = (event.clientY - rect.top) / rect.height
    if (x >= 0 && x <= 1 && y >= 0 && y <= 1) controller.current?.tapLobby(x, y)
  }

  function cancelLobbyGesture(event: PointerEvent<HTMLCanvasElement>) {
    if (orbitPointer.current?.id === event.pointerId) orbitPointer.current = null
  }

  function beginCourtGesture(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0 || courtGesture.current || gameMenuOpen) return
    controller.current?.unlockAudio()
    const { clientX: x, clientY: y, pointerId: id } = event
    courtGesture.current = { id, x, y, lastX: x, maxTravel: 0, draggedX: false }
    try { event.currentTarget.setPointerCapture(id) } catch { /* synthetic QA pointers may not be active in browser */ }
  }

  function moveCourtGesture(event: PointerEvent<HTMLDivElement>) {
    if (gameMenuOpen) return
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
    if (gameMenuOpen) {
      courtGesture.current = null
      return
    }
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

  function openGameMenu() {
    controller.current?.unlockAudio()
    joystickPointer.current = null
    setJoystickKnob({ x: 0, y: 0, active: false })
    controller.current?.clearLobbyKeys()
    controller.current?.setLobbyMove(0, 0)
    setGameMenuOpen(true)
  }

  function closeGameMenu() {
    setGameMenuOpen(false)
    setFullscreenBlocked(false)
    requestAnimationFrame(() => gameMenuButton.current?.focus({ preventScroll: true }))
  }

  // Leaving from the race pause sheet has to clear the sheet, the card and
  // the race together so nothing is left behind on the walking view.
  function leaveRace() {
    setGameMenuOpen(false)
    setRaceCard(false)
    setRaceResult(null)
    setRaceHud(null)
    quitGrandPrix()
  }

  async function toggleFullscreen() {
    const root = gameRoot.current
    if (!root) return
    const doc = document as FullscreenDocument & { webkitExitFullscreen?: () => Promise<void> }
    try {
      if (fullscreen === 'on') {
        if (document.exitFullscreen) await document.exitFullscreen()
        else await doc.webkitExitFullscreen?.()
        return
      }
      const element = root as HTMLDivElement & { webkitRequestFullscreen?: () => Promise<void> | void }
      if (element.requestFullscreen) await element.requestFullscreen({ navigationUI: 'hide' })
      else if (element.webkitRequestFullscreen) await element.webkitRequestFullscreen()
      else throw new Error('Fullscreen unsupported')
    } catch {
      const state = fullscreenState(doc, root)
      setFullscreen(state)
      setFullscreenBlocked(true)
    }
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

  useEffect(() => {
    // Keep assistive tech on the same language as the copy on screen.
    document.documentElement.lang = locale
  }, [locale])

  function toggleLocale() {
    const next: Locale = locale === 'en' ? 'vi' : 'en'
    saveSetting(localeStorageKey, next)
    setLocale(next)
  }

  function toggleMotion() {
    const value = !reduced
    settings.current.reduce = value
    saveSetting('badminton-arcade.reduce-motion', String(value))
    controller.current?.setReducedMotion(value)
    setReduced(value)
  }

  function chooseActivity(id: NonNullable<typeof trip>) {
    const game = controller.current
    if (!game || id === trip) return
    if (id === 'fish' && atFishingSpot) return openFishing()
    if (id === 'race' && atWheelchairRace) return startGrandPrix()
    game.unlockAudio()
    const travel = id === 'fish' ? game.walkToFishing : id === 'race' ? game.walkToRace : game.walkToShip
    setTrip(id)
    travel((arrived) => {
      setTrip(current => current === id ? null : current)
      if (arrived && id === 'quick') void start('kiki', { ship: true, teachMovement: true, quickPlay: true })
      if (arrived && id === 'race') startGrandPrix()
    })
  }

  function openFishing() {
    if (!atFishingSpot || !chrome.lobby) return
    controller.current?.setFishingOpen(true)
    joystickPointer.current = null
    orbitPointer.current = null
    setJoystickKnob({ x: 0, y: 0, active: false })
    setFishingOpen(true)
  }

  function closeFishing() {
    controller.current?.setFishingOpen(false)
    setFishingOpen(false)
    requestAnimationFrame(() => fishButton.current?.focus({ preventScroll: true }))
  }

  // ArcadeHub mounts for the whole walk so an online Shared City session keeps
  // syncing behind the Menu and other sheets; its dialog opens only on its page.
  const arcadeController = walking && !raceRunning && !raceCard ? controller.current : null

  return (
    <div ref={gameRoot} className="game-root" data-fullscreen={fullscreen}>
    <main inert={chrome.overlay === 'fishing' || chrome.overlay === 'arcade'} className="arcade" data-reduced={reduced} data-lobby={walking}>
      <div className="visually-hidden" role="status">{phase === 'finished' && !pvp.active && rally
        ? `${newScoreRecord ? text.hud.status.newHighScore : text.hud.status.runOver} ${text.hud.status.points(review?.points ?? rally.points)}${newStreakRecord ? ' ' + text.hud.status.newStreakRecord : ''}${newBruno ? ' ' + text.hud.status.bruno : ''}` : ''}</div>
      <section className="arena" aria-label={text.hud.arenaAria(walking)}>
        <ClubSession controller={controller} visible={chrome.lobby} sheet={chrome.overlay === 'club'} text={text} onSheet={setClubOpen} />
        <canvas ref={canvas} aria-hidden="true" onPointerDown={beginLobbyGesture} onPointerMove={moveLobbyGesture}
          onPointerUp={endLobbyGesture} onPointerCancel={cancelLobbyGesture} onLostPointerCapture={cancelLobbyGesture} />
        {!walking && phase !== 'loading' && <header className="masthead">
          <div className="brand">
            <span className="brand-icon" aria-hidden="true" />
            <div><h1>{text.brand.name}</h1><span className="subtitle">{text.brand.subtitle}</span></div>
          </div>
          {(phase === 'playing' || phase === 'finished') && (pvp.active ? (
            <div className="score pvp-hud" aria-label={text.hud.matchAria}>
              <div className="score-col"><span>1v1</span><b>{pvp.roomCode}</b></div>
              <div className="score-col"><span>{text.hud.ping}</span><b>{pvp.rttMs !== null ? `${pvp.rttMs}ms` : '…'}</b></div>
              <div className="score-col"><span>{text.hud.opponent}</span><b>{pvp.players.find((p) => p.role !== pvp.role)?.connected ? text.hud.online : text.hud.disconnected}</b></div>
              <div className="score-col"><span>{text.hud.streak}</span><b className="score-streak">×{pvp.streak}</b></div>
            </div>
          ) : (
            <div className="score solo-score">
              <div className="score-col solo-points-col"><span>{text.hud.points}</span><div className="solo-points-row">
                <b key={shownPoints} data-scored={shownPoints > 0} className="solo-points" role="img" aria-label={text.hud.pointsAria(shownPoints)}>{shownPoints}</b>
                {shownMultiplier > 1 && <b className="multiplier-chip">×{shownMultiplier}</b>}
              </div></div>
              <div className="score-col"><span>{text.hud.streak}</span><b className="solo-streak" data-tier={shownTier} role="img" aria-label={text.hud.streakAria(shownStreak)}>×{shownStreak}</b></div>
              <div className="score-col"><span>{text.hud.lives}</span><b className="life-badge" data-low={shownLives <= 1} role="img" aria-label={text.hud.livesAria(shownLives, livesMax)}>
                <span aria-hidden="true">{'♥'.repeat(shownLives)}{'♡'.repeat(livesMax - shownLives)}</span>
              </b></div>
            </div>
          ))}
        </header>}
        {chrome.menuButton && (
          <button ref={gameMenuButton} className="game-menu-button" type="button" aria-label={text.settings.open}
            aria-haspopup="dialog" aria-expanded={gameMenuOpen} title={text.settings.open} onClick={openGameMenu}>
            <span aria-hidden="true">⚙</span>
          </button>
        )}
        {walking && chrome.wallet && (
          <div className="coin-hud">
            <button className="wallet-pill" type="button" onClick={() => setWalletOpen(true)} aria-label={text.wallet.aria(wallet.xu)}>
              <CoinIcon />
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
        {phase === 'playing' && <div className="arena-header">
          {!pvp.active ? (
            <div className="arena-status">
              <span className="tier-badge" data-tier={shownTier} aria-label={text.hud.tierAria(shownTierLabel)}
                title={text.hud.tierTip(shownTier)}>
                {shownTierLabel}
              </span>
              {quickTarget !== null && <span className="tier-badge">
                {text.hud.streakGoal(Math.min(quickProgress, quickTarget), quickTarget)}
              </span>}
              {challenge && <span className="tier-badge">{text.hud.challenge(challenge.progress, challenge.target)}</span>}
            </div>
          ) : <span />}
          <div className="arena-badges">
            {showCharge && <span className="charge-badge" data-ready={fireReady} aria-label={text.hud.chargeAria(perfectCharge)}>
              <span className="charge-icon" aria-hidden="true" /> {perfectCharge}/3
            </span>}
            {showArenaStreak && <span key={shownStreak} className="streak-badge" aria-live="polite">
              {text.hud.arenaStreak} <b>×{shownStreak}</b>
            </span>}
          </div>
        </div>}
        {walking && chrome.joystick && (
          <div className="lobby">
            {!desktop && <div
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
            {desktop && chrome.hint && !atFishingSpot && <p className="lobby-hint" role="status" data-locked={lobbyLook}>
              {text.lobby.hint(lobbyLook)}
            </p>}
            <CityUi stop={cityStop} wallet={wallet} owned={owned} quest={cityQuest} text={text}
              visible={chrome.city}
              chrome={chrome.lobby}
              overlay={chrome.overlay === 'shop' || chrome.overlay === 'board' ? chrome.overlay : null}
              onOverlay={setCityOverlay}
              onBuy={handleBuyItem}
              onPho={(_choice: PhoChoice, price: number) => { handleSpend(price) }}
              onAdvance={advanceCity}
              onWish={() => handleSpend(1)}
              onNavigate={(place: CityStop) => controller.current?.walkToCity(cityStops[place].x, cityStops[place].z) ?? false}
              onFish={(xu: number) => updateWallet((current) => earn(current, xu))} />
            {chrome.zoom && <div className="lobby-zoom" aria-label={text.lobby.zoom}>
              <button className="view-button" type="button" aria-label={text.lobby.recenter} title={text.lobby.recenter} onClick={() => controller.current?.resetLobbyCamera()}>↺</button>
              <button className="view-button" type="button" aria-label={text.lobby.zoomOut} onClick={() => controller.current?.zoomLobby(190)}>−</button>
              <button className="view-button" type="button" aria-label={text.lobby.zoomIn} onClick={() => controller.current?.zoomLobby(-190)}>+</button>
            </div>}
            <div className="lobby-controls">
              {chrome.lobbyControls && atStringCounter && <button type="button" className="primary" onClick={switchGrip}>
                {grip === 'lilac' ? text.lobby.gripOriginal : text.lobby.gripLilac}
              </button>}
              {chrome.lobbyControls && atJuiceCounter && <button type="button" className="primary" onClick={() => {
                controller.current?.unlockAudio()
                controller.current?.sipJuice()
              }}>
                {text.lobby.juice}
              </button>}
              {chrome.lobbyControls && atNursingHome && <button type="button" className="primary" onClick={() => {
                setNursingOpen(true)
                advanceCity('deliver')
              }}>
                {text.lobby.nursing}
              </button>}
              <div className="view-controls">
                {chrome.activities && !inHall && (!onDeck || trip) && <div className="activities" role="group" aria-label={text.lobby.activities}>
                  {([
                    ['quick', text.lobby.quick, text.lobby.quickDetail],
                    ['dock', text.lobby.dock, text.lobby.dockDetail],
                    ['fish', atFishingSpot ? text.lobby.fish : text.lobby.fishingSpot,
                      atFishingSpot ? text.lobby.playNow : text.lobby.fishDetail],
                    ['race', text.lobby.race, atWheelchairRace ? text.lobby.playNow : text.lobby.raceDetail],
                  ] as const).map(([id, label, detail]) => (
                    <button key={id} ref={id === 'fish' && atFishingSpot ? fishButton : undefined}
                      type="button" aria-pressed={trip === id} onClick={() => chooseActivity(id)}>
                      <span aria-hidden="true" className="activity-icon" data-activity={id} />
                      <strong>{label}<small>{trip === id ? text.lobby.onTheWay : detail}</small></strong>
                      <span aria-hidden="true">{trip === id ? '✓' : '›'}</span>
                    </button>
                  ))}
                </div>}
                {chrome.lobbyControls && (inHall || onDeck) && !trip && <button ref={enterButton} className="primary" type="button" onClick={openCourtMenu}>{onDeck ? text.menu.enterShipCourt : text.menu.enterCourt}</button>}
              </div>
            </div>
          </div>
        )}
        {chrome.racing && (
          <>
            {raceHud !== null && (raceHud.countdown ?? 0) > 0 && (
              <div className="race-countdown" role="status" aria-live="assertive">
                <div className="race-countdown-inner">
                  <small className="race-countdown-kicker">{text.race.kicker}</small>
                  <span key={raceHud.countdown} className="race-countdown-value">{raceHud.countdown}</span>
                  <span className="race-countdown-dots" aria-hidden="true">
                    {[3, 2, 1].map((n) => (
                      <span key={n} className="race-countdown-dot" data-on={n >= (raceHud.countdown ?? 0)} />
                    ))}
                  </span>
                  <small>{text.race.countdown}</small>
                </div>
              </div>
            )}
            <div className="race-hudbar" role="status">
              <span>{text.race.hud(raceHud?.place ?? 1, raceHud?.lap ?? 1)}{raceHud?.underwater ? text.race.underwater : ''}{raceHud?.rock ? text.race.rock : raceHud?.edge ? text.race.edge : ''}</span>
              {raceHud && (
                <div className="race-progress">
                  {raceHud.progress.map((p, i) => (
                    <span key={i} className="race-dot" data-player={i === 0} style={{ left: `${Math.min(100, Math.max(0, p * 100))}%` }} />
                  ))}
                </div>
              )}
              <button type="button" className="race-quit" onClick={openGameMenu} aria-label={text.race.quitAria}>{text.race.quit}</button>
            </div>
          </>
        )}
        {chrome.overlay === 'nursing' && (
          <div className="overlay sheet-overlay">
            <div className="panel sheet" role="dialog" aria-modal="true" aria-label={text.nursing.aria}>
              <div className="sheet-head">
                <h2>{text.nursing.title}</h2>
                <button className="sheet-close" type="button" aria-label={text.nursing.close} onClick={() => setNursingOpen(false)}>✕</button>
              </div>
              <p className="nursing-kicker">{text.nursing.kicker}</p>
              <p>{text.nursing.body}</p>
              <ul>
                {text.nursing.schedule.map((line) => <li key={line}>{line}</li>)}
              </ul>
              <button type="button" className="primary" onClick={() => setNursingOpen(false)}>{text.nursing.close}</button>
            </div>
          </div>
        )}
        {chrome.overlay === 'raceResult' && raceResult && (
          <div className="race-result-overlay">
            <div className="race-result-card" role="dialog" aria-modal="true" aria-label={text.race.aria}>
              <p className="race-result-kicker">{text.race.kicker}</p>
              <div className="race-result-place">
                <span className="race-result-rank">{text.race.rank(racePlace)}</span>
                <span className="race-result-coins"><CoinIcon /> {text.race.coins(raceResult.coins ?? 0)}</span>
              </div>
              <p className="race-result-desc">{text.race.desc(racePlace)}</p>
              <div className="race-result-actions">
                <button type="button" className="primary" onClick={() => { setRaceCard(false); startGrandPrix() }}>{text.race.playAgain}</button>
                <button type="button" className="primary" onClick={() => setRaceCard(false)}>
                  {text.race.thanks}
                </button>
              </div>
            </div>
          </div>
        )}
        {chrome.overlay === 'court' && (
          <div className="overlay sheet-overlay">
            <div ref={courtMenuDialog} className="panel sheet court-mode-panel" role="dialog" aria-modal="true" aria-label={text.menu.aria}>
              {courtMenu.step === 'mode' ? (
                <>
                  <div className="sheet-head">
                    <h2 className="sheet-title">{text.menu.title}</h2>
                    <button className="sheet-close" type="button" aria-label={text.menu.back} onClick={() => closeCourtMenu(true)}>✕</button>
                  </div>
                  <p>{text.menu.intro}</p>
                  <div className="mode-actions">
                    <button className="primary" type="button" onClick={() => {
                      closeCourtMenu()
                      void start('kiki', { enter: !onDeck, ship: onDeck })
                    }}>
                      {text.menu.playKiki}
                    </button>
                    {onDeck && <button className="mode-secondary" type="button" onClick={() => {
                      closeCourtMenu()
                      void start('kiki', { ship: true, challenge: true })
                    }}>
                      {text.menu.challenge(chainGoal(0, text).target)}
                    </button>}
                    <button className="mode-secondary" type="button" disabled={!brunoOpen} onClick={() => {
                      closeCourtMenu()
                      void start('bruno', { enter: !onDeck, ship: onDeck })
                    }}>
                      {brunoOpen ? text.menu.playBruno : text.menu.playBrunoLocked}
                    </button>
                    {!brunoOpen && <p className="unlock-hint">
                      {text.menu.unlock(brunoUnlockStreak, brunoUnlockScore)}
                      <span> {text.menu.unlockBest(bestStreak, bestScore)}</span>
                    </p>}
                    <button className="mode-secondary" type="button" onClick={() => setCourtMenu((prev) => ({
                      ...prev,
                      step: 'pvp',
                      pvpStatus: 'idle',
                      pvpMessage: '',
                    }))}>
                      {text.menu.playPvp}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="sheet-head">
                    <h2 className="sheet-title">{text.pvp.title}</h2>
                    <button className="sheet-close" type="button" aria-label={text.menu.back} onClick={() => closeCourtMenu(true)}>✕</button>
                  </div>
                  {pvp.active && pvp.roomCode ? (
                    <div className="pvp-room-box">
                      <p className="pvp-room-label">{text.pvp.roomCode}</p>
                      <div className="pvp-room-code" aria-label={text.pvp.roomCodeAria}>{pvp.roomCode}</div>
                      <button className="mode-secondary" type="button" onClick={copyInviteLink}>
                        {pvp.copied ? text.pvp.copied : text.pvp.invite}
                      </button>
                      <p className="pvp-status" role="status">
                        {pvp.roomState === 'waiting'
                          ? text.pvp.waiting
                          : pvp.players.find((p) => p.role !== pvp.role)?.ready
                            ? text.pvp.opponentReady
                            : text.pvp.bothHere}
                      </p>
                      {pvp.roomState === 'ready' && (
                        <button className="primary" type="button" onClick={togglePvpReady}>
                          {pvp.players.find((p) => p.role === pvp.role)?.ready ? text.pvp.readyDone : text.pvp.ready}
                        </button>
                      )}
                      <div className="mode-actions">
                        <button className="mode-back" type="button" onClick={() => closeCourtMenu(true)}>{text.pvp.leaveRoom}</button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p>{text.pvp.intro}</p>
                      <div className="pvp-section">
                        <button className="primary" type="button" onClick={requestCreateRoom}>
                          {text.pvp.createRoom}
                        </button>
                      </div>
                      <form className="pvp-join-form" onSubmit={(event) => {
                        event.preventDefault()
                        void requestJoinRoom()
                      }}>
                        <label className="room-code-label" htmlFor="room-code-input">{text.pvp.roomLabel}</label>
                        <input
                          id="room-code-input"
                          className="room-code-input"
                          type="text"
                          inputMode="text"
                          autoCapitalize="characters"
                          autoComplete="off"
                          maxLength={4}
                          placeholder={text.pvp.roomPlaceholder}
                          value={courtMenu.roomCode}
                          onChange={(event) => setCourtMenu((prev) => ({
                            ...prev,
                            roomCode: normalizeRoomCode4(event.target.value),
                            pvpStatus: 'idle',
                          }))}
                        />
                        <button className="mode-secondary" type="submit">{text.pvp.joinRoom}</button>
                      </form>
                      {courtMenu.pvpMessage && (
                        <p className="pvp-status" role="status" data-status={courtMenu.pvpStatus}>{pvpMessageText(courtMenu.pvpMessage, text)}</p>
                      )}
                      <div className="mode-actions">
                        <button className="mode-back" type="button" onClick={() => setCourtMenu((prev) => ({
                          ...prev,
                          step: 'mode',
                          pvpStatus: 'idle',
                          pvpMessage: '',
                        }))}>{text.menu.back}</button>
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
          </div>
        )}
        {phase === 'playing' && <div className={`lesson-cue${pvp.active ? ' pvp-cue' : ''}`} role="status">
          {playCue && <span className={`lesson-timing${timingWindow ? ' timing-open' : ''}${timingCue === 'precise' ? ' precision-open' : ''}${!pvp.active && swingMiss ? ' timing-miss' : ''}`}
            key={rally?.phase === 'return' ? rally.shot.at : playCue}
            data-dir={cueDir} data-hit={hitAccent} data-fly={!reduced && !!soloAccent}
            data-compact={!pvp.active && shownStreak >= 3 && !showGesture}>
            {playCue}
          </span>}
          {showGesture && <span className="receive-gesture" data-visible={guide.positionLesson === 'move'} aria-hidden="true" />}
        </div>}
        {canSwing && <p id="receive-controls" className="visually-hidden">
          {pvp.active ? text.hud.receivePvp : text.hud.receive}
        </p>}
        {canSwing && <div className="tap-zones" onPointerDown={beginCourtGesture} onPointerMove={moveCourtGesture}
          onPointerUp={endCourtGesture} onPointerCancel={cancelCourtGesture} onLostPointerCapture={cancelCourtGesture}>
          {(['left', 'right'] as const).map((side) => (
            <button key={side} ref={side === 'left' ? leftButton : undefined} className="tap-zone" type="button"
              aria-label={side === 'left' ? text.hud.hitLeft : text.hud.hitRight} aria-describedby="receive-controls"
              onClick={(event) => {
                if (event.detail === 0) {
                  controller.current?.unlockAudio()
                  sendPvpOrAiSwing(side)
                }
              }}>
              <span className="tap-label" data-timing={pvp.active || swingMiss ? undefined : timingCue}>{text.hud.hit} <span aria-hidden="true">{side === 'left' ? '↖' : '↗'}</span></span>
            </button>
          ))}
        </div>}
        {(phase === 'loading' || phase === 'preparing' || phase === 'failed' || phase === 'finished') && (
          <div className="overlay" onPointerUp={(event) => {
            if (phase !== 'finished' || pvp.active) return
            if ((event.target as HTMLElement).closest('button')) return
            if (canTapRetry(finishedAtRef.current, performance.now())) retrySolo()
          }}>
            <div className={`panel${phase === 'finished' ? ' results' : ''}`}>
              {phase === 'finished' && pvp.active && pvp.matchEnd ? (
                <>
                  <div className="result-summary">
                    <h2>{pvp.matchEnd.winner === pvp.role ? text.result.win : text.result.lose}</h2>
                    <p className="total">{text.result.streakLine(pvp.matchEnd.streak)}</p>
                    <p className="miss-reason">
                      {pvp.matchEnd.reason === 'disconnect'
                        ? text.result.disconnect(pvp.matchEnd.winner === pvp.role)
                        : text.result.missQuality(pvp.matchEnd.winner === pvp.role, pvp.lastResult?.quality ?? '')}
                    </p>
                  </div>
                  <div className="result-actions">
                    <button className="primary" ref={resultButton} onClick={requestPvpRematch}>
                      {pvp.players.find((p) => p.role === pvp.role)?.rematch ? text.result.waitingOpponent : text.result.rematch}
                    </button>
                    <button className="mode-back" onClick={returnToHall}>{text.result.backToLobby}</button>
                  </div>
                </>
              ) : phase === 'finished' && rally ? (
                <>
                  <div className="result-summary solo-result-summary">
                    <h2>{newScoreRecord ? text.result.newHighScore : text.result.runOver}</h2>
                    <p className="total">{review?.points ?? rally.points} <span>{text.result.points}</span></p>
                    <p className="record">{text.result.highScore(bestScore)} {newScoreRecord && <span className="solo-record-badge">{text.result.newBadge}</span>}</p>
                    {runHighlight && <p className="solo-run-highlight">{text.result.runHighlight(runHighlight)}</p>}
                    {newStreakRecord && <p className="solo-streak-record">{text.result.newStreakRecord}</p>}
                  </div>
                  <div className="solo-result-details">
                    {review && <div className="round-stats solo-result-stats">
                      <span>{text.result.bestStreak} <b>×{review.bestStreak}</b></span>
                      <span>{text.result.returns} <b>{review.returns}</b></span>
                      <span>{text.result.perfect} <b>{review.perfectCount}</b></span>
                    </div>}
                    {quickTarget !== null && <p className="solo-run-highlight">
                      {quickProgress >= quickTarget
                        ? text.result.goalReached(quickPlayGoal(quickPlayBest.current ?? 0))
                        : text.result.goalShort(quickTarget, quickTarget - quickProgress)}
                    </p>}
                    {challenge && <p className="solo-run-highlight">
                      {text.result.challengeLine(challenge.done, challenge.progress, challenge.target)}
                    </p>}
                    {review && <ul className="run-goals" aria-label={text.result.runGoals}>
                      {runGoals(review, text).filter((goal) => goal.id !== 'chain' || (!challenge && quickTarget === null)).map((goal) => (
                        <li key={goal.id} data-done={goal.done} title={text.result.goalTitle(goal.label, goal.progress, goal.target)}
                          aria-label={text.result.goalAria(goal.label, goal.done, goal.progress, goal.target)}>
                          {goal.done ? '✓' : '○'} {goal.label}
                        </li>
                      ))}
                    </ul>}
                    {newBruno && <p className="bruno-unlock">{text.result.brunoUnlocked}</p>}
                    {breakReason && <p className="miss-reason">
                      {text.result.miss}{missed && missReason(missed.drop) === breakReason
                        ? <MissFeedback replay={missed} text={text} />
                        : <><strong>{reasonLabel(breakReason, text)}</strong> · {missTip(breakReason, text)}</>}
                    </p>}
                    <div className="result-actions">
                      <button className="primary" ref={resultButton}
                        onClick={retrySolo}>{challenge ? text.result.retryChallenge : text.result.playAgain}</button>
                      <button className="mode-back" onClick={returnToHall}>{soloShipCourt.current ? text.result.backToDeck : text.result.backToClub}</button>
                    </div>
                  </div>
                </>
              ) : phase === 'failed' ? (
                <p role="alert">{text.result.loadFailed}</p>
              ) : (
                <h2 role="status">{phase === 'preparing' ? text.result.preparing : text.result.loading}</h2>
              )}
            </div>
          </div>
        )}
        {chrome.overlay === 'racePause' && (
          <div className="overlay sheet-overlay">
            <div className="panel sheet" role="dialog" aria-modal="true" aria-label={text.race.pauseTitle}>
              <div className="sheet-head">
                <h2>{text.race.pauseTitle}</h2>
                <button className="sheet-close" type="button" aria-label={text.race.close} onClick={closeGameMenu}>✕</button>
              </div>
              <p>{text.race.paused}</p>
              <div className="mode-actions">
                <button className="primary" type="button" onClick={closeGameMenu}>{text.race.resume}</button>
                <button className="mode-back" type="button" onClick={leaveRace}>{text.race.leave}</button>
              </div>
            </div>
          </div>
        )}
        {chrome.overlay === 'menu' && (
          <div ref={gameMenuDialog} className="game-menu-overlay" role="dialog" aria-modal="true"
            aria-labelledby="game-menu-title"
            onClick={(event) => {
              if (event.target === event.currentTarget) closeGameMenu()
            }}>
            <div className="game-menu-panel">
              <div className="game-menu-head">
                <h2 id="game-menu-title">{text.settings.title}</h2>
                <button className="game-menu-close" type="button" aria-label={text.settings.close} onClick={closeGameMenu}>✕</button>
              </div>
              {pvp.active && phase === 'playing' && (
                <p className="game-menu-note" role="status">{text.settings.onlineNote}</p>
              )}
              <div className="game-menu-list">
                <button type="button" onClick={toggleMovement}
                  aria-label={text.settings.movementAria(movement === 'swipe')}>
                  <span>{text.settings.movement}</span><b>{movement === 'swipe' ? text.settings.swipe : text.settings.drag}</b>
                </button>
                <button type="button" onClick={toggleAudio} aria-pressed={!muted}>
                  <span>{text.settings.sound}</span><b>{muted ? text.settings.off : text.settings.on}</b>
                </button>
                <button type="button" onClick={toggleMotion} aria-pressed={!reduced} disabled={systemReduced}
                  title={systemReduced ? text.settings.reduced : undefined}>
                  <span>{text.settings.effects}</span><b>{reduced ? text.settings.off : text.settings.on}</b>
                </button>
                <button type="button" onClick={() => void toggleFullscreen()}
                  disabled={fullscreen === 'unsupported'} aria-pressed={fullscreen === 'on'}
                  aria-label={fullscreenLabel(fullscreen, text)}
                  title={fullscreenMessage(fullscreen, fullscreenBlocked, text) || undefined}>
                  <span>{text.settings.fullscreen}</span>
                  <b>{fullscreen === 'on' ? text.settings.on : fullscreen === 'unsupported' ? text.settings.unavailable : text.settings.off}</b>
                </button>
                <button type="button" onClick={toggleLocale} aria-label={text.settings.languageAria(localeNames[locale])}>
                  <span>{text.settings.language}</span><b>{localeNames[locale]}</b>
                </button>
              </div>
              {(fullscreenBlocked || fullscreen === 'unsupported') && (
                <p className="game-menu-notice" role="status">
                  {fullscreenMessage(fullscreen, fullscreenBlocked, text)}
                </p>
              )}
              <button className="primary game-menu-resume" type="button" onClick={closeGameMenu}>{text.settings.resume}</button>
            </div>
          </div>
        )}
      </section>

      {chrome.overlay === 'wallet' && (
        <div className="overlay sheet-overlay" role="dialog" aria-modal="true" aria-label={text.wallet.title}>
          <div className="panel sheet">
            <div className="sheet-head">
              <h2>{text.wallet.title}</h2>
              <button className="sheet-close" type="button" aria-label={text.wallet.close} onClick={() => setWalletOpen(false)}>✕</button>
            </div>
            <p className="wallet-balance"><CoinIcon /> <b>{wallet.xu}</b> Xu</p>
            <ul className="wallet-earn">
              {text.wallet.earn.map((line) => <li key={line}>{line}</li>)}
            </ul>
          </div>
        </div>
      )}

    </main>
    {arcadeController && <ArcadeHub launch={launchArcade} game={arcadeController} keys={keys} update={value=>{setKeys(value);save('controls.v1',value)}} lock={setHubOpen} chrome={chrome} text={text}/>}
    {chrome.overlay === 'fishing' && controller.current && <Fishing muted={muted} onToggleAudio={toggleAudio} preview={catchPreview} onClose={closeFishing} onSound={controller.current.fishingSound} reduced={reduced} />}
    </div>)
}
