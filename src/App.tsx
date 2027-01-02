import { masteryProgress, masterySelectionKey, readMasteryStyle, type MasteryStyle } from './games/badminton/app/mastery'
import { badmintonDailyKey, createDailyTracker, dailySeed } from './games/badminton/app/daily'
import { fishingVisit } from './fishingVisit'
import { useShortRaceTrial } from './games/wheelchair-race/gameplay/shortRace'
import { canPlayActivityNow, lastActivityKey, readLastActivity, type LastActivity } from './lastActivity'
import { safariGateX } from './safariLand'
import { raceHapticCue, snapshotRaceHud } from './games/wheelchair-race/ui/raceHudSnapshot'
import { phoDiscardCost, type PhoShift } from './phoShift'
import { phoLevels, phoLevelUnlocked, type PhoLevel } from './phoLevels'
import { phoProgressKey, readPhoWallet, settlePhoLevel, type CityWallet } from './phoWallet'
import { isPhoConfirmKey } from './phoInput'
import { parkSocketUrl, type ParkActivity } from './multiplayer/park/protocol'
import { biteAfterWin, biteStorageKey, cureOne, flood, floodTogether, readBites, rollBite, seeded, writeBites, type Bite } from './bitten'
import { cityFolk } from './cityFolk'
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import { CheckIcon, CoinIcon, MenuIcon, PauseIcon, StampIcon, TargetIcon } from './icons'
import { MenuIcon as SheetMenuIcon } from './menuIcons'
import { placeItem } from './cityPlaceArt'
import { ActionIcon, questAction, type ActionKind } from './actionIcons'
import type { ArcadeHubView, ArcadePage } from './ArcadeHub'
import type { MenuTab } from './MenuSheet'
import { GtaCityRadar } from './GtaRadar'
import { CemeteryOverlay } from './games/cemetery/ui/CemeteryOverlay'
import { GtaDistrictBanner, GtaStingerHost } from './GtaStingerHud'
import { GtaFeed } from './GtaFeedHud'
import { feedDurationMs, inferFeedTone, nextFeedExpiryMs, pruneExpiredFeed, pushFeedItem, type GtaFeedItem, type GtaFeedTone } from './gtaFeed'
import { districtForState, type DistrictId } from './gtaMap'
import { activeStingerFor, clearResultStingers, enqueueStinger, isResultBlockingStinger, removeStinger, type GtaStinger, type GtaStingerInput, type StingerTone } from './gtaStinger'
import { dispatchWheelSlice, type WheelSliceId } from './gtaWheel'
import { LazyChunk } from './LazyChunk'
import type { CasiloGameId } from './casiloLayout'
import { readCasiloRoundRecovery, type CasiloCardGame } from './casiloResume'
import { useCasiloBeforeUnload } from './useCasiloRound'
import { Sheet } from './Sheet'
import { SplashScreen } from './SplashScreen'
import type { SplashStage } from './bootSplash'
import { bindings,mapped,save } from './controls'
import type { PointerEvent } from 'react'
import { brunoUnlockScore, brunoUnlockStreak, chainGoal, guidedReceive, hasFireSmashCue, livesMax, missReason, openingServe, opponentNames, oppositeSide, quickPlayGoal, rivalUnlocked } from './games/badminton/gameplay/rally'
import { BadmintonArenaHeader, BadmintonPlayOverlay, BadmintonPvpCountdown, BadmintonScoreBar } from './games/badminton/ui/BadmintonHud'
import { BadmintonResultSheet } from './games/badminton/ui/BadmintonResult'
import type { MatchReview, MissAttempt, Opponent, RallyState } from './games/badminton/gameplay/rally'
import type { SoloMatchSnapshot } from './games/badminton/gameplay/soloMatch'
import { careerStorageKey, createCareerTracker } from './games/badminton/app/career'
import { gripSettingKey, legacyGripQuestKey, lilacGrip, readGrip } from './games/badminton/app/grip'
import type { Grip } from './games/badminton/app/grip'
import { reasonLabel } from './games/badminton/ui/ShotReview'
import type { Side } from './games/badminton/gameplay/game'
import { actIds, circusStorageKey, loadCircus, readCircus, useQuietCity, writeCircus, type CircusSave } from './games/circus'
import { flightStorageKey, loadFlight, readBest } from './games/flappy-bird'
import { loadBoxing } from './games/boxing'
import { bgmStorageKey, readBgmSelection, type BgmSelection } from './bgm'
import { createBgmPlayer, type BgmPlayerHandle } from './bgmPlayer'
import { FpsCounter } from './FpsCounter'
import { canDragCourtX, courtReleaseSwings, resolveCourtGesture } from './games/badminton/app/courtGesture'
import { computeJoystick } from './joystick'
import { finePointerQuery, hoverQuery, lookDelta, lookTakesClick, resolveInputMode, shouldRequestLook } from './inputMode'
import type { InputMode } from './inputMode'
import { initialCourtMenu, pvpMessageText, type CourtMenuState } from './games/badminton/app/courtMenu'
import { returnAccent, scoreMultiplier, streakSignTier, streakTierLabel } from './games/badminton/gameplay/feel'
import type { GameController, ReceiverGuide, TimingCue } from './court'
import { cityStopHasAction } from './cityStops'
import { SafariOverlay } from './SafariOverlay'
import { PhoService } from './PhoService'
import { cityMapDistance, questTargetStop } from './cityMap'
import { canCompleteLobbyWalk, canOpenFishing, shellChrome } from './shellUi'
import { loadSunsetCatch } from './games/sunset-catch'
import { currentLevel, doorStorageKey, finishLevel, houseButton, levels as doorLevels, loadGuardHud, loadHouseRoom, loadRaidScreen, makeHouseStore, readDoor, renumber, roomLeftOpen, unlocked, walkOn, writeDoor, type DoorSave, type GuardView, type HouseInvite, type HouseOpening, type HousePanel, type HouseRoomNow, type HouseWon } from './games/zombie-door'
import { type FriendId, type ParkPlantId, broughtBy, chapterOf, friendsStorageKey, countPlay, type Chapter, openHearts, readFriends, writeFriends, type FriendsSave, shakePlant, waterPlant, pleasePlant , parkPlantIds, plantFriend, plantStep } from './friends'
import { friendSpot } from './friendPlaces'
import ParkGuide from './ParkGuide'
import { friendCopyEn } from './friendCopy.en'
import { friendCopyVi } from './friendCopy.vi'
import type { ParkSpot } from './parkStage'
import { playedEvent, tellPlayed } from './plays'
import { appearanceKey, legacyGokuCharacterKey, migrateLegacyGoku, wearsClubShirt, type Appearance } from './characterAppearance'
import { gokuHudActions } from './gokuHud'
import { harryHudActions, type HarryLiveState } from './harryActions'
import { playerNameChanged, playerNameKey } from './cloudSave/schema'
import { copyFor, loadCopy, localeLoaded, localeNames, localeShort, localeStorageKey, readLocale, type Copy, type Locale } from './i18n'
import './gokuGame.css'
import { fullscreenLabel, fullscreenMessage, fullscreenState, type FullscreenDocument, type FullscreenState } from './fullscreen'
import {
  advanceQuest, buyItem, claimStampReward, collectStamp, earn, itemName, localDay, newQuest,
  newStampBook, onboardedStorageKey, parseStampBook, questRewardXu, questSteps, readOnboardStep, restoreQuest, serializeQuest, serializeStampBook, spend,
  stampIds, stampsComplete, stampsStorageKey, walletDelta,
  type OnboardStep, type Owned, type PhoChoice, type QuestState, type QuestStepId, type ShopItem, type StampBook, type StampId, type Wallet, xuStorageKey,
} from './cityGame'
import type { CasiloMoney } from './casiloWallet'
import {
  FESTIVAL_CUP_RACES,
  RACE_HINT_KEY,
  buyChairPart,
  createCupStandings,
  bestTimeForConfig,
  dailyChallengeFor,
  formatRaceClock,
  ghostForConfig,
  isRaceExtraKey,
  loadRaceBestTime,
  loadRaceBestTimes,
  loadRaceDailyState,
  loadRaceGhosts,
  loadRaceParts,
  loadRacePrefs,
  loadRaceProgress,
  raceConfigKey,
  racePaceForStart,
  loadRaceEntrySheet,
  loadRaceHud,
  kiteEnabledFromQuery,
  neonModeFromQuery,
  nextRaceHintSeen,
  parseRaceHintSeen,
  raceStickControls,
  saveRaceBestTime,
  saveRaceBestTimes,
  saveRaceDailyState,
  saveRaceGhosts,
  saveRaceParts,
  saveRacePrefs,
  saveRaceProgress,
  settleRaceOutcome,
  raceRewardsEligible,
  toggleChairPart,
  trialCupIndexFromQuery,
  type ChairPartId,
  type CupStandings,
  type RaceHudState,
  type RaceMode,
  type RacePrefs,
  type RaceRecordSummary,
} from './games/wheelchair-race'
import type { RaceInvite } from './games/wheelchair-race/ui/RaceMultiplayerPanel'
import { PUSH_OFF_WINDOW } from './games/wheelchair-race/gameplay/raceRules'
import { claimRaceResult } from './games/wheelchair-race/gameplay/onlineRaceReward'
import type { OnlineRaceRound } from './games/wheelchair-race/gameplay/onlineRaceRound'
import type { RaceResult } from './city'
import { cityArrival, cityStops, cityZones as cityZonesOf, fishingSpot, shipEntry, singlesGate, type CityStop, type Point } from './walkmap'
import { gateArrival, type GateSpot } from './gateLayout'
import { PvpClient } from './multiplayer/client'
import { pvpCountdownLabel } from './games/badminton/multiplayer/pvpScene'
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
// Whether the gate to hold has been shown to a first visitor.
/** Set once the lesson before the first level has been played or skipped. */
const desktopHintKey = 'badminton-arcade.desktopHint'
const raceCoinTipKey = 'badminton-arcade.raceCoinTipSeen'
// (RACE_HINT_KEY is imported from ./games/wheelchair-race)
type Travel = { id: 'quick' | 'goto' | 'fish'; label: string; target: Point }

const pleaseIcons: Record<ParkPlantId, ActionKind> = { duaHau: 'sun', ot: 'kite', sauRieng: 'hand', chuoi: 'stake', chomChom: 'hand', sen: 'leaf' }
const parkIcon = (spot: ParkSpot): ActionKind => spot.act === 'please' ? pleaseIcons[spot.plant] : spot.act === 'shake' ? 'hand' : 'can'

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

function removeSetting(key: string) {
  try {
    localStorage.removeItem(key)
  } catch {
    // The saved look already holds the choice.
  }
}

function readStoredAppearance() {
  const migrated = migrateLegacyGoku(readSetting(appearanceKey), readSetting(legacyGokuCharacterKey))
  if (migrated.save) saveSetting(appearanceKey, JSON.stringify(migrated.appearance))
  if (migrated.clearLegacy) removeSetting(legacyGokuCharacterKey)
  return migrated.appearance
}

function readBestNumber(key: string) {
  const raw = readSetting(key)
  if (!raw) return 0
  const parsed = Number.parseInt(raw, 10)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 0
}

// A light vibration for Xu and stamps; skipped when motion is reduced.
function tapHaptic(pattern: number | number[], reduced: boolean) {
  if (reduced) return
  try {
    if (typeof navigator.vibrate === 'function') navigator.vibrate(pattern)
  } catch {
    // Vibration is optional polish.
  }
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
// Neon Circuit: the whole-track neon skin is on for every race; `?neon=off`
// is the escape hatch. `?neon=trial` keeps the keep-centre autopilot and boots
// straight into the Festival Cup's Lantern Night race (index 1) so the lap can
// be captured hands-free.
const neonQuery = new URLSearchParams(location.search)
const shortRaceRequested = neonQuery.get('shortRace') === '1'
const neonMode = neonModeFromQuery(neonQuery.get('neon'))
const kiteMode = kiteEnabledFromQuery(neonQuery.get('kite'))
const pushOffWindowMs = PUSH_OFF_WINDOW.maxMs - PUSH_OFF_WINDOW.minMs

function RacePushOffSweep({ closesAt }: { closesAt: number }) {
  const [delay] = useState(() => Math.min(0, closesAt - performance.now() - pushOffWindowMs))
  return (
    <svg className="race-push-sweep" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="46" fill="none" strokeWidth="3" pathLength="1"
        style={{ animationDuration: `${pushOffWindowMs}ms`, animationDelay: `${delay}ms` }} />
    </svg>
  )
}

function RacePushOffPreview({ opensAt }: { opensAt: number }) {
  const [duration] = useState(() => Math.max(0, opensAt - performance.now()))
  return <svg className="race-push-sweep race-push-preview" viewBox="0 0 100 100" aria-hidden="true">
    <circle cx="50" cy="50" r="46" fill="none" strokeWidth="3" pathLength="1" style={{ animationDuration: `${duration}ms` }} />
  </svg>
}

const neonTrial = neonMode === 'trial'
// `&cup=0|1|2` picks the Festival Cup race the trial autopilot boots into.
const neonTrialCup = trialCupIndexFromQuery(neonQuery.get('cup'))
// Comparison switches: `&bloom=0` / `&bounce=0` turn one neon layer off.
const neonTrialBloom = neonQuery.get('bloom') !== '0'
const neonTrialBounce = neonQuery.get('bounce') !== '0'

// Screens the first frame never shows load on demand: the Arcade session,
// the city UI, the club sheet and Sunset Catch stay out of the entry chunk.
// Each one is rendered through LazyChunk, which keeps a failed download from
// blanking the game and can retry it with a fresh lazy component.
const loadArcadeRuntime = () => import('./ArcadeRuntime')
const loadArcadeNotice = () => import('./ArcadeHub').then((module) => ({ default: module.ArcadeNotice }))
const loadCityUi = () => import('./cityUi').then((module) => ({ default: module.CityUi }))
const loadParkSession = () => import('./ParkSession').then((module) => ({ default: module.ParkSession }))
const loadFishing = loadSunsetCatch
// The same rule covers the panels a tap opens: menu, stamps, studio, wheel,
// race sheet and race HUD. None of them can appear on the first frame, so none
// of them belongs in the startup download. They are fetched in one idle slot
// once the lobby is playable, so the first tap still finds them ready.
const loadMenuSheet = () => import('./MenuSheet').then((module) => ({ default: module.MenuSheet }))
const loadFriendBook = () => import('./FriendBook').then((module) => ({ default: module.FriendBook }))
const loadChapterSheet = () => import('./ChapterSheet').then((module) => ({ default: module.ChapterSheet }))
const loadStampsSheet = () => import('./StampsSheet').then((module) => ({ default: module.StampsSheet }))
const loadPairPage = () => import('./cloudSave/PairPage').then(module => ({ default: module.PairPage }))
const loadCharacterStudio = () => import('./CharacterStudio').then((module) => ({ default: module.CharacterStudio }))
const loadCasiloOverlay = () => import('./CasiloOverlay').then((module) => ({ default: module.CasiloOverlay }))
const loadXiDachTable = () => import('./XiDachTable').then((module) => ({ default: module.XiDachTable }))
const loadHoldemTable = () => import('./HoldemTable').then((module) => ({ default: module.HoldemTable }))
const loadTienLenTable = () => import('./TienLenTable').then((module) => ({ default: module.TienLenTable }))
const loadBowlingTable = () => import('./BowlingTable').then((module) => ({ default: module.BowlingTable }))
const loadXiangqiTable = () => import('./XiangqiTable').then((module) => ({ default: module.XiangqiTable }))
const loadChessTable = () => import('./ChessTable').then((module) => ({ default: module.ChessTable }))
const loadGtaWheel = () => import('./GtaWheelOverlay').then((module) => ({ default: module.GtaWheel }))
/** Xu for helping others hold a level that is not open to one yet. */
const helped = 5
const online = import.meta.env.MODE !== 'youtube'
const loadRaceMultiplayerPanel = () => import('./games/wheelchair-race/ui/RaceMultiplayerPanel').then((module) => ({ default: module.RaceMultiplayerPanel }))
const loadRaceResultSheet = () => import('./games/wheelchair-race/ui/RaceResultSheet').then((module) => ({ default: module.RaceResultSheet }))

let screensWarmed = false
// Called once the player can move: warm the tapped panels during the first idle
// slot so the startup download stays lean without costing a tap a round trip.
function warmDeferredScreens() {
  if (screensWarmed) return
  screensWarmed = true
  const load = () => {
    void Promise.all([
      loadMenuSheet(), loadStampsSheet(), loadCharacterStudio(), loadCasiloOverlay(), loadGtaWheel(), loadRaceHud(), loadRaceEntrySheet(),
      // What one can run into on foot: its HUD must already be here on arrival.
      loadGuardHud(), loadRaidScreen(), loadFriendBook(), loadChapterSheet(),
    ]).catch(() => {
      // A failed warmup is not a failure: LazyChunk retries it on the tap.
    })
  }
  const idle = (globalThis as {
    requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number
  }).requestIdleCallback
  if (typeof idle === 'function') idle(load, { timeout: 3000 })
  else window.setTimeout(load, 600)
}

const onboardArt = { play: 'court', city: 'garden', arcade: 'square' } as const

export function casiloRecoveredGame(): CasiloCardGame | null {
  for (const game of ['xi-dach', 'holdem', 'tien-len'] as const) if (readCasiloRoundRecovery(game)) return game
  return null
}
export function App({ fishingReady }: { fishingReady?: Promise<void> }) {
  // One stored choice drives every dictionary lookup below, so a screen never
  // mixes locales. English is the default (AGENTS.md); Vietnamese loads as its
  // own chunk and swaps in once it arrives.
  const [locale, setLocale] = useState<Locale>(() => readLocale(readSetting(localeStorageKey)))
  const [text, setText] = useState<Copy>(() => copyFor[locale])
  useEffect(() => {
    if (localeLoaded(locale)) {
      if (text !== copyFor[locale]) setText(copyFor[locale])
      return
    }
    let live = true
    void loadCopy(locale).then((copy) => {
      if (live) setText(copy)
    })
    return () => { live = false }
  }, [locale])
  // Only the fishing screen reads the save, so it alone waits for the store.
  const [fishingSaved, setFishingSaved] = useState(fishingReady === undefined)
  useEffect(() => {
    if (!fishingReady) return
    let live = true
    void fishingReady.then(() => {
      if (live) setFishingSaved(true)
    })
    return () => { live = false }
  }, [fishingReady])
  const [keys,setKeys]=useState(bindings)
  const [hubOpen,setHubOpen]=useState(false)
  const [studio, setStudio] = useState<{ onParkReady?: (name: string) => void } | null>(null)
  const studioOpen = studio !== null
  const studioOpenRef = useRef(studioOpen)
  studioOpenRef.current = studioOpen
  const [casiloOpen, setCasiloOpen] = useState(() => casiloRecoveredGame() !== null)
  const casiloOpenRef = useRef(casiloOpen)
  casiloOpenRef.current = casiloOpen
  // Which playable Casilô table is open above the floor directory, if any.
  const [casiloGame, setCasiloGame] = useState<'xi-dach' | 'holdem' | 'tien-len' | 'bowling' | 'xiangqi' | 'chess' | null>(() => casiloRecoveredGame())
  const [casiloCardLocked, setCasiloCardLocked] = useState(() => casiloRecoveredGame() !== null)
  const casiloCardLockedRef = useRef(casiloCardLocked)
  casiloCardLockedRef.current = casiloCardLocked
  // Recovery owns this warning immediately; the lazy table needn't finish loading.
  useCasiloBeforeUnload(casiloCardLocked)
  const [appearance, setAppearance] = useState(readStoredAppearance)
  const gokuSelected = appearance.character === 'goku'
  const [gokuForm, setGokuForm] = useState<'base' | 'gold' | 'transforming'>('base')
  const [gokuCasting, setGokuCasting] = useState(false)
  const [gokuAvailable, setGokuAvailable] = useState(false)
  const harrySelected = appearance.character === 'harry'
  const [harryLive, setHarryLive] = useState<HarryLiveState>({ available: false, aiming: false, busy: false })
  const gameRoot = useRef<HTMLDivElement>(null)
  const gameMenuButton = useRef<HTMLButtonElement>(null)
  const [gameMenuOpen, setGameMenuOpen] = useState(false)
  const menuOpenRef = useRef(false)
  menuOpenRef.current = gameMenuOpen
  const [menuTab, setMenuTab] = useState<MenuTab>('play')
  const lastMenuTab = useRef<MenuTab>('play')
  const [desktopHint, setDesktopHint] = useState(() => readSetting(desktopHintKey) !== '1')
  // Stacked GTA V notification feed for walking messages (NPC lines, stops, rewards).
  const [feed, setFeed] = useState<GtaFeedItem[]>([])
  const feedSeq = useRef(0)
  const [radarExpanded, setRadarExpanded] = useState(false)
  const [lobbySprint, setLobbySprint] = useState(false)
  function toggleLobbySprint() {
    setLobbySprint((prev) => {
      const next = !prev
      controller.current?.setLobbySprint?.(next)
      return next
    })
  }
  const [onboard, setOnboard] = useState<OnboardStep>(() => readOnboardStep(readSetting(onboardedStorageKey)))
  const [stampBook, setStampBook] = useState<StampBook>(() => parseStampBook(readSetting(stampsStorageKey)))
  const stampRef = useRef(stampBook)
  const [stampsOpen, setStampsOpen] = useState(false)
  const [friendsOpen, setFriendsOpen] = useState(false)
  const [wheelOpen, setWheelOpen] = useState(false)
  const [lastActivity, setLastActivity] = useState<LastActivity | null>(() => readLastActivity(readSetting(lastActivityKey)))
  const travelGeneration = useRef(0)
  const quickReturnHere = useRef(false)
  const [fishingDirect, setFishingDirect] = useState(false)
  const fishingSession = useRef(fishingVisit())
  function rememberActivity(activity: LastActivity) {
    setLastActivity(activity)
    saveSetting(lastActivityKey, activity)
  }
  const [stingerQueue, setStingerQueue] = useState<GtaStinger[]>([])
  const stingerSeq = useRef(0)
  const [district, setDistrict] = useState<DistrictId>('plaza')
  const [racePill, setRacePill] = useState(false)
  const [, setPositionTick] = useState(0)
  const [fullscreen, setFullscreen] = useState<FullscreenState>('off')
  const [fullscreenBlocked, setFullscreenBlocked] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const controller = useRef<GameController | null>(null)
  const joystickPointer = useRef<{ id: number; originX: number; originY: number } | null>(null)
  const orbitPointer = useRef<{ id: number; lastX: number; lastY: number; travel: number; lookRequested: boolean; parkPlayer?: string } | null>(null)
  const canvasPointers = useRef(new Map<number, { x: number; y: number }>())
  const pinchDistance = useRef(0)
  const courtGesture = useRef<{ id: number; x: number; y: number; lastX: number; maxTravel: number; draggedX: boolean } | null>(null)
  const [joystickKnob, setJoystickKnob] = useState<{ x: number; y: number; active: boolean }>({ x: 0, y: 0, active: false })
  const leftButton = useRef<HTMLButtonElement>(null)
  const resultButton = useRef<HTMLButtonElement>(null)
  const finishedAtRef = useRef(0)
  const settings = useRef({
    mute: readSetting('badminton-arcade.mute') === 'true',
    reduce: readSetting('badminton-arcade.reduce-motion') === 'true' || matchMedia(motionQuery).matches,
  })
  const [muted, setMuted] = useState(settings.current.mute)
  const [bgm, setBgm] = useState<BgmSelection>(() => readBgmSelection(readSetting(bgmStorageKey)))
  const bgmPlayerRef = useRef<BgmPlayerHandle | null>(null)
  const [circusOpen, setCircusOpen] = useState(false)
  const [flightOpen, setFlightOpen] = useState(false)
  const [flightBest, setFlightBest] = useState(() => readBest(readSetting(flightStorageKey)))
  const [boxingOpen, setBoxingOpen] = useState(false)
  const [circus, setCircus] = useState(() => readCircus(readSetting(circusStorageKey)))
  const [reduced, setReduced] = useState(settings.current.reduce)
  const [softFrights, setSoftFrights] = useState(() => readSetting('badminton-arcade.soft-frights') === 'true')
  const [showFps, setShowFps] = useState(() => readSetting('badminton-arcade.show-fps') === 'true')
  const [systemReduced, setSystemReduced] = useState(() => matchMedia(motionQuery).matches)
  const inputMode = useInputMode()
  const desktop = inputMode === 'desktop'
  const [lobbyLook, setLobbyLook] = useState(false)
  const lookRetryAt = useRef(0)
  const lookDenied = useRef(false)
  const [phase, setPhase] = useState<'loading' | 'entering' | 'walking' | 'playing' | 'finished' | 'failed'>('loading')
  const [bootStage, setBootStage] = useState<SplashStage>('chunk')
  const [movement, setMovement] = useState<'drag' | 'swipe'>(() => readSetting(movementKey) === 'drag' ? 'drag' : 'swipe')
  const [inHall, setInHall] = useState(false)
  const [trip, setTrip] = useState<Travel | null>(null)
  const [onDeck, setOnDeck] = useState(false)
  const [atFishingSpot, setAtFishingSpot] = useState(false)
  const [doorSpot, setDoorSpot] = useState<GateSpot | null>(null)
  // The house in the other world: what the rules last said, whether the player is there, and which of its sheets is open.
  const [houseStore] = useState(makeHouseStore)
  const [demoSeen, setDemoSeen] = useState(false)
  const [overThere, setOverThere] = useState(false)
  const [housePanel, setHousePanel] = useState<HousePanel>(null)
  const [houseWon, setHouseWon] = useState<HouseWon | null>(null)
  const raidRef = useRef<'film' | 'guide' | 'trial film' | 'trial' | null>(null)
  // Levels were numbered otherwise before every map had three: what an older visit left is counted anew, once.
  useState(() => {
    const anew = renumber(readSetting(doorStorageKey), readSetting(biteStorageKey))
    if (!anew) return
    saveSetting(doorStorageKey, anew.door)
    saveSetting(biteStorageKey, anew.bites)
  })
  const [bites, setBites] = useState(() => readBites(readSetting(biteStorageKey), cityFolk))
  const bitesRef = useRef(bites)
  const [raid, setRaid] = useState<'film' | 'guide' | 'trial film' | 'trial' | null>(null)
  raidRef.current = raid
  const [nearBitten, setNearBitten] = useState(false)
  const [parkSpot, setParkSpot] = useState<ParkSpot | null>(null)
  // The plant the first friendship is being led to, or 'off' once it has been waved away.
  const [parkGuide, setParkGuide] = useState<ParkPlantId | 'off' | null>(null)
  const [doorSave, setDoorSave] = useState(() => readDoor(readSetting(doorStorageKey)))
  const doorRef = useRef(doorSave)
  // Until level 1 is held, the lesson begins a few steps in from the gate on every visit, unless this one has had it already.
  const fresh = !demoSeen && !doorSave.stars[0], freshRef = useRef(fresh)
  /** A level lost together whose film at the gate is still on: what the city shows comes after it. */
  const lostTogether = useRef<{ level: number; seed: number } | null>(null)
  /** The film of a loss was skipped while it was still at the gate. */
  const lossSkipped = useRef(false)
  const [friends, setFriends] = useState(() => readFriends(readSetting(friendsStorageKey), doorSave.stars.some((stars) => stars > 0), chapterOf(doorSave.stars)))
  const friendsRef = useRef(friends)
  // The chặng that has just opened, until its news is closed.
  const [chapterNews, setChapterNews] = useState<Chapter | null>(null)
  // Over there news waits for the calm, once the level one stands in has been toured.
  const [houseQuiet, setHouseQuiet] = useState(false)
  const [fishingOpen, setFishingOpen] = useState(false)
  const fishingOpenRef = useRef(fishingOpen)
  fishingOpenRef.current = fishingOpen
  const [atStringCounter, setAtStringCounter] = useState(false)
  const [atJuiceCounter, setAtJuiceCounter] = useState(false)
  const [atNursingHome, setAtNursingHome] = useState(false)
  const [phoRun, setPhoRun] = useState<{ level: PhoLevel; tutorial: boolean } | null>(null)
  const [returnToPhoLevels, setReturnToPhoLevels] = useState(false)
  const phoActive = phoRun !== null
  const [cityStop, setCityStop] = useState<CityStop | null>(null)
  const [wallet, setWallet] = useState(() => readPhoWallet(readSetting(xuStorageKey), readSetting(phoProgressKey)))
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
      return raw ? restoreQuest(raw, localDay()) : newQuest(localDay())
    } catch {
      return newQuest(localDay())
    }
  })
  const cityQuestRef = useRef(cityQuest)
  // One ledger for every Xu change. Earn, spend, shop and quest rewards all go
  // through updateWallet, so two events in the same tick add up instead of
  // overwriting each other. prevXu mirrors the committed balance, hudXu feeds
  // the coin floater.
  const walletRef = useRef(wallet)
  // Table actions use this live bridge, never a copy of the opening balance.
  const casiloMoney = useMemo<CasiloMoney>(() => ({
    get xu() { return walletRef.current.xu },
    spend: handleSpend,
    earn: earnXu,
  }), [])
  const prevXu = useRef(wallet.xu)
  const hudXu = useRef(wallet.xu)
  const [coinDelta, setCoinDelta] = useState<{ value: number; id: number } | null>(null)
  const [walletOpen, setWalletOpen] = useState(false)
  const [clubOpen, setClubOpen] = useState(false)
  const [cityOverlay, setCityOverlay] = useState<'shop' | 'board' | null>(null)
  useEffect(() => {
    if (returnToPhoLevels && cityOverlay !== 'shop') setReturnToPhoLevels(false)
  }, [returnToPhoLevels, cityOverlay])
  const [nursingOpen, setNursingOpen] = useState(false)
  const [atWheelchairRace, setAtWheelchairRace] = useState(false)
  const [raceCard, setRaceCard] = useState(false)
  const [raceEntryOpen, setRaceEntryOpen] = useState(false)
  const [raceParkLobby, setRaceParkLobby] = useState<import('./ParkSession').RaceParkLobby>()
  const [raceRoom, setRaceRoom] = useState<{ invite?: RaceInvite } | null>(null)
  // Guarding the house with others: the room one is in, who is in it, and whether its sheet is asked for in the middle of a level.
  const [houseRoom, setHouseRoom] = useState<HouseOpening | null>(null)
  const [houseRoomNow, setHouseRoomNow] = useState<HouseRoomNow | null>(null)
  // A level of the room is on, but the walker still stands in the city while its map is raised.
  const [houseRoomComing, setHouseRoomComing] = useState(false)
  const houseLaying = useRef(0)
  const [houseRoomShown, setHouseRoomShown] = useState(false)
  const onlineRace = useRef<OnlineRaceRound | null>(null)
  const recentRaceResults = useRef(new Set<string>())
  const [raceMode, setRaceMode] = useState<RaceMode>('quick')
  const [racePrefs, setRacePrefs] = useState<RacePrefs>(() => loadRacePrefs(readSetting))
  const [racePlayedPrefs, setRacePlayedPrefs] = useState<RacePrefs>(racePrefs)
  const raceRespectUnlock = useRef(false)
  const [raceProgress, setRaceProgress] = useState(() => loadRaceProgress(readSetting))
  const [raceGhosts, setRaceGhosts] = useState(() => loadRaceGhosts(readSetting))
  const [raceBests, setRaceBests] = useState(() => loadRaceBestTimes(readSetting))
  const [raceDailyState, setRaceDailyState] = useState(() => loadRaceDailyState(readSetting, localDay()))
  const [raceParts, setRaceParts] = useState(() => loadRaceParts(readSetting))
  const [cupStandings, setCupStandings] = useState<CupStandings | null>(null)
  const [raceRunning, setRaceRunning] = useState(false)
  const [raceResult, setRaceResult] = useState<RaceResult | null>(null)
  const [raceShortTrial, setRaceShortTrial] = useState(false)
  const [raceHud, setRaceHud] = useState<RaceHudState | null>(null)
  const [raceRecord, setRaceRecord] = useState<RaceRecordSummary | null>(null)
  // Touch driving hint: shown for the first races, hidden for good once the
  // second race is done or the player has touched the thumbstick.
  const [raceHintSeen, setRaceHintSeen] = useState(() => parseRaceHintSeen(readSetting(RACE_HINT_KEY)))
  const [raceHintTouched, setRaceHintTouched] = useState(false)
  const [raceCoinTipSeen, setRaceCoinTipSeen] = useState(() => readSetting(raceCoinTipKey) === '1')
  const markRaceCoinTipSeen = useCallback(() => {
    saveSetting(raceCoinTipKey, '1')
    setRaceCoinTipSeen(true)
  }, [])
  const [courtMenu, setCourtMenu] = useState<CourtMenuState>(() => initialCourtMenu(location.search))
  const pvpClientRef = useRef<PvpClient | null>(null)
  const [pvp, setPvp] = useState<PvpState>(initialPvpState)
  const pvpRef = useRef<PvpState>(initialPvpState)
  const [pvpCountdown, setPvpCountdown] = useState<string | null>(null)
  const [swingMiss, setSwingMiss] = useState<MissAttempt['reason']>()
  const [timingCue, setTimingCue] = useState<TimingCue>('closed')
  const [guide, setGuide] = useState<ReceiverGuide>({ inPosition: false })
  const [rally, setRally] = useState<RallyState>()
  const [soloMatch, setSoloMatch] = useState<SoloMatchSnapshot>()
  const soloMatchActive = useRef(false)
  const [badmintonDaily] = useState(() => createDailyTracker(readSetting(badmintonDailyKey), raw => saveSetting(badmintonDailyKey, raw)))
  const [, setDailyRevision] = useState(0)
  useEffect(() => {
    const timer = window.setInterval(() => setDailyRevision(n => n + 1), 60_000)
    return () => window.clearInterval(timer)
  }, [])
  const dailyRun = useRef<string | undefined>(undefined)
  const [careerTracker] = useState(() => createCareerTracker(readSetting(careerStorageKey), raw => saveSetting(careerStorageKey, raw)))
  const [careerProgress, setCareerProgress] = useState(() => careerTracker.progress)
  const mastery = masteryProgress(careerProgress, badmintonDaily.anyCompleted)
  const [masteryChoice, setMasteryChoice] = useState(() => readSetting(masterySelectionKey))
  const activeMasteryStyle = readMasteryStyle(masteryChoice, mastery)
  function selectMastery(style: MasteryStyle) {
    if (!mastery[style]) return
    const next = activeMasteryStyle === style ? null : style
    setMasteryChoice(next)
    if (next) saveSetting(masterySelectionKey, next)
    else removeSetting(masterySelectionKey)
  }
  const [review, setReview] = useState<MatchReview>()
  const [bestScore, setBestScore] = useState(() => readBestNumber(bestScoreKey))
  const bestScoreRef = useRef(bestScore)
  const [newScoreRecord, setNewScoreRecord] = useState(false)
  const [bestStreak, setBestStreak] = useState(() => readBestNumber(bestStreakKey))
  const bestStreakRef = useRef(bestStreak)
  const [newStreakRecord, setNewStreakRecord] = useState(false)
  const [newBruno, setNewBruno] = useState(false)
  const rivalRef = useRef<Opponent>('kiki')
  const walkingToQuickCourt = useRef(false)
  const soloChallenge = useRef(false)
  const quickPlayBest = useRef<number | null>(null)
  const quickPlayTarget = useRef<number | null>(null)
  const brunoBeforeRun = useRef(false)
  const [grip, setGrip] = useState(() => readGrip(readSetting(gripSettingKey), readSetting(legacyGripQuestKey)))
  const gripRef = useRef(grip)
  const shownPoints = rally?.points ?? 0
  const shownStreak = soloMatch ? 0 : pvp.active ? pvp.streak : rally?.streak ?? 0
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
  const canSwing = phase === 'playing' && (!soloMatch || soloMatch.phase === 'rally')
  const timingWindow = timingCue !== 'closed'
  const walking = phase === 'walking'
  const courtOpen = walking && courtMenu.step !== 'closed'
  const inRace = raceRunning || raceCard
  // One rule set decides which overlay owns the screen and which lobby
  // controls may show; nothing below keeps its own visibility formula.
  // An Arcade session page (a looked-for room, Shared City) keeps the Menu
  // up by itself on the Play tab, so a remote join always lands there.
  const menuRequested = phase !== 'finished' && phase !== 'failed' && ((gameMenuOpen && !inRace) || (hubOpen && !inRace))
  const menuTabShown: MenuTab = hubOpen && !gameMenuOpen ? 'play' : menuTab
  const chrome = shellChrome({
    walking,
    raceRunning,
    racePaused: gameMenuOpen && inRace,
    raceResult: raceCard && raceResult !== null,
    raceEntry: raceEntryOpen || (!!raceRoom && !raceRunning),
    houseRoom: !!houseRoom && (houseRoomNow?.phase !== 'play' || houseRoomShown || houseRoomComing),
    // First-run welcome: only while simply standing in town — never over a
    // court, race, trip, minigame or sheet. The stamp sheet can still sit
    // above it by priority.
    onboard: walking && onboard === 'welcome' && courtMenu.step === 'closed' && !gameMenuOpen && !hubOpen
      && !wheelOpen && !walletOpen && !stampsOpen && !friendsOpen && !clubOpen && !nursingOpen && !fishingOpen && !overThere && !raid && cityOverlay === null && !raceRunning && !raceCard && !raceEntryOpen && trip === null,
    // The court gate sheet and the Menu share one Sheet; the gate wins while
    // its step is open, and a self-opened pvp step is the same layer.
    courtMenu: courtOpen && !(gameMenuOpen && !inRace),
    pvp: courtOpen && !(gameMenuOpen && !inRace) && courtMenu.step === 'pvp',
    menu: menuRequested,
    wheel: wheelOpen,
    wallet: walletOpen,
    stamps: stampsOpen,
    friends: friendsOpen,
    club: clubOpen,
    nursing: nursingOpen,
    house: housePanel !== null,
    overThere,
    raid: raid !== null,
    fishing: fishingOpen,
    shop: cityOverlay === 'shop',
    board: cityOverlay === 'board',
  })
  const showLobbyChrome = chrome.lobby && !phoActive
  const [pairCode, setPairCode] = useState<string>()
  const canOpenPair = walking && !inRace && !studioOpen && !casiloOpen
    && (chrome.overlay === null || chrome.overlay === 'onboard')
  useEffect(() => {
    if (!canOpenPair) return
    function openPairLink() {
      const code = location.hash.match(/^#arcade-pair=(\d{6})$/)?.[1]
      if (!code) return
      history.replaceState(history.state, '', location.pathname + location.search)
      setPairCode(code)
    }
    openPairLink()
    window.addEventListener('hashchange', openPairLink)
    return () => window.removeEventListener('hashchange', openPairLink)
  }, [canOpenPair])
  const showMenu = chrome.overlay === 'menu'
  const chromeRef = useRef(chrome)
  chromeRef.current = chrome
  const activeStinger = activeStingerFor(stingerQueue, {
    phase,
    overlay: chrome.overlay,
    raceRunning,
    studioOpen: studioOpen || casiloOpen,
  })
  const finishStingerActive = activeStinger !== null && isResultBlockingStinger(activeStinger)
  // The gate sheet shows only the Play pane; the Menu shows the four tabs.
  const gateOnly = courtOpen && !(gameMenuOpen && !inRace)
  const menuTabs = !gateOnly
  const menuVisible = showMenu || chrome.overlay === 'court' || chrome.overlay === 'pvp'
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
  const rallyNotice = soloMatch?.result ? text.menu.matchPoint(soloMatch.result.scorer === 'player') : !pvp.active && rally && !soloMatch ? rallyMessage(rally, text) : ''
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
  const playerRaceColor = wearsClubShirt(appearance) ? '#cbe86b' : (appearance.dress !== 'none' ? appearance.dressColor : appearance.topColor)
  const gokuHud = gokuHudActions({ selected: gokuSelected, form: gokuForm, casting: gokuCasting, available: gokuAvailable })
  const gokuHudVisible = !phoActive && !raceRunning && !studioOpen && chrome.overlay === null && (walking || phase === 'playing')
  const harryHud = harryHudActions({ selected: harrySelected, available: harryLive.available, aiming: harryLive.aiming, busy: harryLive.busy })
  const harryHudVisible = !phoActive && !raceRunning && !studioOpen && chrome.overlay === null && walking && chrome.lobby && !overThere
  const dailyChallenge = dailyChallengeFor(localDay())
  const pvpAccent = pvpFeedback ? (pvpResult?.quality === 'perfect' ? 'perfect' : 'good') : undefined
  const hitAccent = timingWindow ? undefined : pvp.active ? pvpAccent : soloAccent
  const playCue = soloMatch?.result ? text.menu.matchPoint(soloMatch.result.scorer === 'player') : pvp.active ? timingWindow ? text.cue.tap : pvpFeedback
    : swingMiss ? reasonLabel(swingMiss, text)
    : timingWindow ? (incoming && openingServe(incoming) ? text.cue.tapToHit : text.cue.tap)
      : guide.positionLesson === 'confirm' ? text.cue.inPosition
        : cornerHint || movementCue || rallyNotice ||
          (incoming && openingServe(incoming) ? text.cue.ring : '')
  const cueDir = !soloMatch?.result && !pvp.active && !swingMiss && !timingWindow && guide.positionLesson !== 'confirm' && !cornerHint ? moveDir : undefined


  // A game finished anywhere in the city: the watered plants have waited long enough.
  const onHouseView = useEffectEvent(followHouse)
  const onPlayed = useEffectEvent(() => updateFriends(countPlay))
  useEffect(() => {
    const heard = () => onPlayed()
    window.addEventListener(playedEvent, heard)
    return () => window.removeEventListener(playedEvent, heard)
  }, [])
  useEffect(() => {
    let mounted = true
    const surface = canvas.current!
    import('./court').then(async ({ mountCourt }) => {
      if (!mounted) return
      const game = mountCourt(surface, {
        onRally: setRally,
        onSoloMatch: (state) => {
          const progress = careerTracker.finish(state)
          if (progress) setCareerProgress(progress)
          setSoloMatch(state)
        },
        onSoloFinish: (state) => {
          const progress = careerTracker.finish(state)
          if (progress) setCareerProgress(progress)
          setSoloMatch(state)
          finishedAtRef.current = performance.now()
          setGameMenuOpen(false)
          setHubOpen(false)
          setPhase('finished')
        },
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
        onDoorSpot: setDoorSpot,
        onHouse: {
          view: (view) => onHouseView(view),
          kept: (posts) => keepDoor({ ...doorRef.current, posts }),
          happened: () => {},
        },
        onPark: {
          spot: setParkSpot,
          done: (plant, act) => {
            updateFriends((save) => (act === 'shake' ? shakePlant : act === 'water' ? waterPlant : pleasePlant)(save, plant))
            // At once, so that the button for the step just done does not come back for a frame.
            controller.current?.setFriends(friendsRef.current)
          },
          sound: (kind) => { if (kind === 'heart') controller.current?.stingerSound('stamp'); else controller.current?.fishingSound(kind === 'water' || kind === 'fill' ? 'splash' : 'ratchet') },
        },
        onFolk: {
          cured: (id) => keepBites(cureOne(bitesRef.current, id)),
          near: setNearBitten,
          sound: (kind) => { if (kind === 'cure') controller.current?.stingerSound('stamp'); else controller.current?.fishingSound(kind === 'throw' ? 'cast' : 'splash') },
        },
        onGateApproach: (near) => {
          if (!near || walkingToQuickCourt.current || !canCompleteLobbyWalk(chromeRef.current, studioOpenRef.current || casiloOpenRef.current)) return
          joystickPointer.current = null
          orbitPointer.current = null
          setJoystickKnob({ x: 0, y: 0, active: false })
          controller.current?.clearLobbyKeys()
          controller.current?.setLobbyMove(0, 0)
          setCourtMenu((prev) => prev.step === 'closed' ? { ...prev, step: 'mode', pvpStatus: 'idle', pvpMessage: '' } : prev)
        },
        // Going in is all it takes. Whatever has the screen just then goes first, and the button is still there.
        onCircus: () => { if (canOpenFishing(chromeRef.current) && !studioOpenRef.current) openCircusRef.current() },
        onEntered: () => setPhase('playing'),
        onGokuForm: setGokuForm,
        onGokuCast: setGokuCasting,
        onGokuAvailable: setGokuAvailable,
        onHarryState: setHarryLive,
        onPaused: () => {
          courtGesture.current = null
          joystickPointer.current = null
          orbitPointer.current = null
          setJoystickKnob({ x: 0, y: 0, active: false })
          controller.current?.setLobbyMove(0, 0)
        },
        onFinish: (result) => {
          if (dailyRun.current) {
            if (!badmintonDaily.finish(result.bestStreak)) return
            tellPlayed()
            setDailyRevision(n => n + 1)
            setReview(result)
            finishedAtRef.current = performance.now()
            setGameMenuOpen(false)
            setHubOpen(false)
            setPhase('finished')
            return
          }
          tellPlayed()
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
          setGameMenuOpen(false)
          setHubOpen(false)
          const copyNow = textNow.current
          pushStinger({
            kind: nextScore.isNew ? 'matchWin' : 'matchOut',
            title: nextScore.isNew ? copyNow.gta.newRecord : copyNow.gta.matchOut,
            subtitle: copyNow.hud.status.points(result.points),
          })
          setPhase('finished')
        },
      })
      // The court module is down and the engine is up: the splash stops saying
      // it is still downloading the city.
      if (mounted) setBootStage('warm')
      controller.current = game
      game.setMuted(settings.current.mute)
      game.setReducedMotion(settings.current.reduce)
      game.setBestStreak(bestStreakRef.current)
      await game.ready
      if (mounted) {
        game.setAppearance(appearance)
        if (gripRef.current === 'lilac') game.setGripColor(lilacGrip)
        game.returnToHall('outside')
        setPhase('walking')
        // The player can move now: fetch the tapped panels in an idle slot.
        warmDeferredScreens()
        if (catchPreview) {
          const generation = ++travelGeneration.current
          setTrip({ id: 'goto', label: text.lobby.fishingSpot, target: fishingSpot })
          game.walkToFishing(arrived => {
            if (!mounted || generation !== travelGeneration.current) return
            setTrip(null)
            if (!arrived) return
            fishingSession.current.start(false)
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
    if (!walking && phoActive) {
      controller.current?.leavePhoShift()
      setPhoRun(null)
    }
  }, [walking, phoActive])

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
    if (phase === 'finished' && !finishStingerActive) {
      finishedAtRef.current = performance.now()
      resultButton.current?.focus({ preventScroll: true })
    }
  }, [phase, finishStingerActive])

  const phoShopNear = useRef(false)
  phoShopNear.current = cityStop === 'pho' && trip === null

  useEffect(() => {
    if (!chrome.worldInput || studioOpen || casiloOpen) return
    const surface = canvas.current!
    const lobbyMode = chrome.lobby
    function keyDown(event: KeyboardEvent) {
      if (phoActive || event.altKey || event.ctrlKey || event.metaKey) return
      if (event.shiftKey && !(raceRunning && (event.code === 'ShiftLeft' || event.code === 'ShiftRight'))) return
      if (event.defaultPrevented || document.querySelector('dialog[open]') || event.target instanceof HTMLInputElement) return
      if (raceRunning) {
        const code = mapped(keys, 'Race', event.code)
        const activeCode = walkKeys.has(code)
          ? code
          : isRaceExtraKey(event.code)
            ? event.code
            : isRaceExtraKey(code)
              ? code
              : null
        if (activeCode) {
          event.preventDefault()
          controller.current?.setLobbyKey(activeCode, true)
        }
        return
      }
      if (!lobbyMode && event.code === 'KeyE') return
      const code = mapped(keys, 'City', event.code)
      const phoPill = phoShopNear.current && isPhoConfirmKey(event.code)
        ? document.querySelector<HTMLButtonElement>('#city-action-pill[data-pho-entry]') : null
      const focusedControl = event.target instanceof HTMLElement ? event.target.closest('button, input, a[href]') : null
      const openPho = phoPill && (!focusedControl || focusedControl === phoPill)
      if (openPho || (code === 'KeyE' && !phoShopNear.current)) {
        if (openPho) event.preventDefault()
        if (!event.repeat) (phoPill ?? houseButton() ?? document.getElementById('city-action-pill'))?.click()
      } else if (event.code === 'Tab' && lobbyMode && !event.repeat) {
        event.preventDefault()
        openWheel()
      } else if (code === 'KeyM' && lobbyMode && !event.repeat) {
        event.preventDefault()
        openMenu()
      } else if (!code && event.code === 'KeyZ' && lobbyMode && !event.repeat) {
        event.preventDefault()
        setRadarExpanded((open) => !open)
      } else if (walkKeys.has(code)) {
        event.preventDefault()
        controller.current?.setLobbyKey(code, true)
      }
    }
    function keyUp(event: KeyboardEvent) {
      if (phoActive) return
      const code = mapped(keys, raceRunning ? 'Race' : 'City', event.code)
      if (walkKeys.has(code)) {
        controller.current?.setLobbyKey(code, false)
      } else if (raceRunning && (isRaceExtraKey(event.code) || isRaceExtraKey(code))) {
        controller.current?.setLobbyKey(isRaceExtraKey(event.code) ? event.code : code, false)
      }
    }
    function clear() {
      controller.current?.clearLobbyKeys()
      controller.current?.setLobbyMove(0, 0)
      if (raceRunning) {
        controller.current?.setRaceSteer(0)
        controller.current?.setRaceBoost(false)
      }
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
  }, [chrome.worldInput, chrome.lobby, keys, raceRunning, desktop, lobbyLook, studioOpen, casiloOpen, phoActive])

  useEffect(() => {
    courtGesture.current = null
    if (!canSwing || pvp.active || gameMenuOpen) return
    function move(event: KeyboardEvent) {
      if (event.defaultPrevented || document.querySelector('dialog[open]')) return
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

  function clearCityOverlaysForCourt() {
    setTrip(null)
    controller.current?.stopLobbyWalk()
    setWheelOpen(false)
    setRadarExpanded(false)
    setFeed([])
    setWalletOpen(false)
    setStampsOpen(false)
    setFriendsOpen(false)
    setClubOpen(false)
    setNursingOpen(false)
    setRaceEntryOpen(false)
    setCityOverlay(null)
    setGameMenuOpen(false)
    setHubOpen(false)
    setCourtMenu((prev) => prev.step === 'closed' ? prev : { ...prev, step: 'closed', pvpStatus: 'idle', pvpMessage: '' })
    if (fishingOpenRef.current) {
      fishingSession.current.cancel()
      controller.current?.setFishingOpen(false)
      setFishingOpen(false)
    }
    if (raidRef.current) {
      controller.current?.skipFlood()
      setRaid(null)
    }
    setHousePanel(null)
    if (studioOpenRef.current) {
      controller.current?.setStudioOpen(false)
      setStudio(null)
    }
    if (casiloOpenRef.current || casiloCardLocked) {
      controller.current?.setStudioOpen(false)
      if (!casiloCardLockedRef.current) {
        setCasiloGame(null)
        setCasiloOpen(false)
      }
    }
  }

  function start(
    rival: Opponent,
    { enter = false, teachMovement = enter, challenge = false, quickPlay = false, returnHere = false, match = false, daily = false }:
      { enter?: boolean; teachMovement?: boolean; challenge?: boolean; quickPlay?: boolean; returnHere?: boolean; match?: boolean; daily?: boolean } = {},
  ) {
    const game = controller.current
    if (casiloCardLockedRef.current || !game) return
    game.unlockAudio()
    setStingerQueue(clearResultStingers)
    clearCityOverlaysForCourt()
    setReview(undefined)
    dailyRun.current = daily ? localDay() : undefined
    if (dailyRun.current) badmintonDaily.start(dailyRun.current)
    else badmintonDaily.cancel()
    soloMatchActive.current = match
    careerTracker.start(match ? rival : undefined)
    setSoloMatch(undefined)
    setNewScoreRecord(false)
    setNewStreakRecord(false)
    setNewBruno(false)
    rivalRef.current = rival
    quickReturnHere.current = returnHere
    soloChallenge.current = challenge || daily
    if (quickPlay) quickPlayBest.current ??= readBestNumber(quickPlayBestKey)
    quickPlayTarget.current = quickPlay ? quickPlayGoal(quickPlayBest.current ?? 0) : null
    brunoBeforeRun.current = rivalUnlocked('bruno', bestStreakRef.current, bestScoreRef.current)
    setSwingMiss(undefined)
    setTimingCue('closed')
    setPhase(enter ? 'entering' : 'playing')
    const seed = dailyRun.current ? dailySeed(dailyRun.current) : quickPlay ? Math.floor(Math.random() * 0x100000000) : undefined
    game.start(rival, enter, daily ? false : teachMovement, seed, match ? Math.floor(Math.random() * 0x100000000) : undefined)
  }

  function retrySolo() {
    start(rivalRef.current, { daily: !!dailyRun.current, challenge: soloChallenge.current && !dailyRun.current, quickPlay: quickPlayTarget.current !== null, returnHere: quickReturnHere.current, match: soloMatchActive.current })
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
    if (delta > 0) {
      controller.current?.fishingSound('clean')
      tapHaptic(12, settings.current.reduce)
    }
  }, [wallet])

  useEffect(() => {
    if (!coinDelta) return
    const id = window.setTimeout(() => setCoinDelta(null), 900)
    return () => window.clearTimeout(id)
  }, [coinDelta])

  // Collapse the expanded radar automatically after 4.5 s or whenever leaving lobby free-roam.
  useEffect(() => {
    if (!radarExpanded) return
    if (!chrome.lobby || raceRunning || studioOpen || casiloOpen) {
      setRadarExpanded(false)
      return
    }
    const id = window.setTimeout(() => setRadarExpanded(false), 4500)
    return () => window.clearTimeout(id)
  }, [radarExpanded, chrome.lobby, raceRunning, studioOpen, casiloOpen])

  const toggleRadarExpand = useCallback(() => {
    setRadarExpanded((open) => !open)
  }, [])

  const walkingFeedAllowedRef = useRef(false)
  walkingFeedAllowedRef.current = phase === 'walking' && !raceRunning
  const reducedRef = useRef(reduced)
  reducedRef.current = reduced

  useEffect(() => {
    if (feed.length === 0) return
    const delay = nextFeedExpiryMs(feed, Date.now())
    if (delay === null) return
    const id = window.setTimeout(() => {
      setFeed((prev) => pruneExpiredFeed(prev, Date.now()))
    }, delay)
    return () => window.clearTimeout(id)
  }, [feed])

  function notify(message: string, options?: { tone?: GtaFeedTone }) {
    if (!walkingFeedAllowedRef.current) return
    feedSeq.current += 1
    const now = Date.now()
    const item: GtaFeedItem = {
      id: feedSeq.current,
      body: message,
      tone: options?.tone ?? inferFeedTone(message),
      expiresAt: now + feedDurationMs(reducedRef.current),
    }
    setFeed((prev) => pushFeedItem(pruneExpiredFeed(prev, now), item))
  }

  const playStingerSound = useCallback((tone: StingerTone) => {
    controller.current?.stingerSound(tone)
  }, [])

  function pushStinger(entry: GtaStingerInput) {
    stingerSeq.current += 1
    const item: GtaStinger = { ...entry, id: stingerSeq.current }
    setStingerQueue((prev) => enqueueStinger(prev, item))
  }

  const dismissStinger = useCallback((id: number) => {
    setStingerQueue((prev) => removeStinger(prev, id))
  }, [])

  useEffect(() => {
    if (phase === 'playing' && quickPlayTarget.current !== null && !pvp.active) rememberActivity('quickPlay')
  }, [phase, pvp.active])

  useEffect(() => {
    if (raceRunning && !raceRoom && !raceShortTrial && raceHud && !raceHud.flyover && !raceHud.countdown && raceHud.elapsedSec > 0) rememberActivity('race')
  }, [raceRunning, raceRoom, raceShortTrial, raceHud?.countdown, raceHud?.flyover, (raceHud?.elapsedSec ?? 0) > 0])

  function playWheelNow(activity: LastActivity) {
    const game = controller.current
    if (!game || !walking || !canPlayActivityNow(chromeRef.current.overlay, overThere || phoActive, game.getPlayerPosition().x, safariGateX)) return
    travelGeneration.current++
    game.stopLobbyWalk()
    setTrip(null)
    setWheelOpen(false)
    if (chromeRef.current.overlay === 'menu') closeMenuSheet()
    if (activity === 'quickPlay') start('kiki', { quickPlay: true, teachMovement: true, returnHere: true })
    else if (activity === 'race') { setRaceMode('quick'); startGrandPrix('quick', undefined, { skipIntro: true, respectUnlock: true }) }
    else { openFishingNow(true); setFishingDirect(true) }
  }

  function openWheel() {
    travelGeneration.current++
    dismissCoach()
    controller.current?.unlockAudio()
    joystickPointer.current = null
    orbitPointer.current = null
    canvasPointers.current.clear()
    setJoystickKnob({ x: 0, y: 0, active: false })
    controller.current?.clearLobbyKeys()
    controller.current?.setLobbyMove(0, 0)
    releaseLobbyLook()
    if (trip) cancelTravel()
    setWheelOpen(true)
  }

  function pickWheelSlice(slice: WheelSliceId) {
    dispatchWheelSlice(slice, {
      closeWheel: () => setWheelOpen(false),
      getChrome: () => chromeRef.current,
      isStudioOpen: () => studioOpenRef.current || casiloOpenRef.current,
      atQuickPlay: inHall,
      startQuickPlayNow: () => {
        setTrip(null)
        start('kiki', { enter: true, teachMovement: true, quickPlay: true })
      },
      walkToQuickPlay: walkToCourtForQuickPlay,
      atRace: atWheelchairRace,
      openRaceEntry,
      walkToRace: walkToRaceSpot,
      atFishingSpot,
      openFishingNow,
      walkToFishing: walkToFishingSpot,
      openMap: () => openMenu('city'),
      openStudio,
      openStamps,
    })
  }

  useEffect(() => {
    if (!walking || raceRunning) return
    const check = () => {
      const pos = controller.current?.getPlayerPosition() ?? { x: 0, z: 32 }
      const next = districtForState({ stop: cityStop, inHall, onDeck, pos })
      if (next) setDistrict(next)
    }
    check()
    const id = window.setInterval(check, 600)
    return () => window.clearInterval(id)
  }, [walking, raceRunning, cityStop, inHall, onDeck])

  // Coach marks: "Drag to walk" (touch only) while the joystick has not been
  // used yet, then "Tap to enter the court" until the context pill is tapped.
  // Opening a sheet, the Menu or starting a trip also retires them. The flag
  // badminton-arcade.onboarded = 1 is written once, when they are all done.
  const coachJoystick = onboard === 'joystick' && chrome.overlay === null && chrome.pill && !desktop && !raceRunning
  const coachPill = onboard === 'pill' && (chrome.overlay === null || chrome.racing) && (chrome.pill || chrome.racing) && phase === 'walking'
  function finishOnboard() {
    if (onboard === 'done') return
    setOnboard('done')
    saveSetting(onboardedStorageKey, '1')
  }
  function dismissCoach() {
    if (onboard === 'joystick' || onboard === 'pill') finishOnboard()
  }
  // A sheet that opens over the untouched welcome (or the player leaves the
  // walk) retires onboarding for good: it never comes back mid-errand.
  useEffect(() => {
    if (onboard === 'welcome' && phase === 'walking' && chrome.overlay !== null && chrome.overlay !== 'onboard') finishOnboard()
  })
  useEffect(() => {
    if (onboard !== 'welcome' && phase !== 'walking' && onboard !== 'done') finishOnboard()
  }, [onboard, phase])
  // First trip or race started by any route retires the coach marks.
  useEffect(() => {
    if ((coachJoystick || coachPill) && (trip !== null || raceRunning)) finishOnboard()
  }, [coachJoystick, coachPill, trip, raceRunning])

  // Stamps: collect once, persist, and pay the 50 Xu full-book reward once.
  function awardStamp(id: StampId, options?: { silent?: boolean }): GtaStingerInput | null {
    const from = stampRef.current
    if (from.collected.includes(id)) return null
    const next = collectStamp(from, id).book
    const paid = claimStampReward(next)
    stampRef.current = paid.book
    setStampBook(paid.book)
    saveSetting(stampsStorageKey, serializeStampBook(paid.book))
    const text = textNow.current
    let stinger: GtaStingerInput
    if (paid.xu > 0) {
      updateWallet((current) => earn(current, paid.xu))
      stinger = {
        kind: 'questComplete',
        title: text.gta.stampEarned,
        subtitle: text.city.stamps.names[id],
        rewardXu: paid.xu,
      }
      tapHaptic([18, 40, 28], settings.current.reduce)
    } else {
      stinger = {
        kind: 'stamp',
        title: text.gta.stampEarned,
        subtitle: text.city.stamps.names[id],
      }
    }
    if (!options?.silent) pushStinger(stinger)
    controller.current?.unlockAudio()
    return stinger
  }
  const textNow = useRef(text)
  textNow.current = text

  function commitWallet(next: CityWallet) {
    if (next === walletRef.current) return
    const current = walletRef.current
    if (current.phoStars !== next.phoStars || current.phoScores !== next.phoScores || readSetting(phoProgressKey) === null) {
      saveSetting(phoProgressKey, JSON.stringify({ version: 2, phoStars: next.phoStars, phoScores: next.phoScores }))
    }
    saveSetting(xuStorageKey, String(next.xu))
    walletRef.current = next
    prevXu.current = next.xu
    setWallet(next)
  }

  function updateWallet(change: (current: Wallet) => Wallet) {
    const current = walletRef.current
    const { xu } = change(current)
    if (xu !== current.xu) commitWallet({ ...current, xu })
  }

  function finishPhoLevel(shift: PhoShift) {
    const result = settlePhoLevel(walletRef.current, shift)
    commitWallet(result.profile)
    return result.receipt
  }

  function handleBuyItem(item: ShopItem) {
    const result = buyItem(walletRef.current, owned, item)
    if (!result.ok) return
    updateWallet(() => result.wallet)
    setOwned(result.owned)
    saveSetting('badminton-arcade.owned', JSON.stringify(result.owned))
    notify(textNow.current.gta.boughtFeed(itemName(item, textNow.current), item.price), { tone: 'info' })
    if (item.id === 'banh-mi') advanceCity('bread')
    awardStamp('shop')
  }

  function handleSpend(price: number) {
    const paid = spend(walletRef.current, price)
    if (paid.ok) updateWallet(() => paid.wallet)
  }

  function chargePhoDiscard() {
    const cost = Math.min(phoDiscardCost, walletRef.current.xu)
    handleSpend(cost)
    return cost
  }

  // Earns through the ledger so rapid race-coin pickups never go stale.
  function earnXu(amount: number) {
    if (amount <= 0) return
    updateWallet((current) => earn(current, amount))
  }

  function stopPhoInput() {
    joystickPointer.current = null
    orbitPointer.current = null
    canvasPointers.current.clear()
    setJoystickKnob({ x: 0, y: 0, active: false })
    controller.current?.stopLobbyWalk()
    releaseLobbyLook()
  }

  function startPhoService(level: PhoLevel | null) {
    if (phoActive || (level && !phoLevelUnlocked(level.id, walletRef.current.phoStars)) || !controller.current?.enterPhoShift()) return
    stopPhoInput()
    controller.current.phoSound('interact')
    finishOnboard()
    setCityOverlay(null)
    setReturnToPhoLevels(false)
    setPhoRun({ level: level ?? phoLevels[0], tutorial: !level })
  }

  function openPhoLevels() {
    setReturnToPhoLevels(true)
    setCityOverlay('shop')
  }

  function leavePhoService(back = false) {
    stopPhoInput()
    controller.current?.leavePhoShift()
    if (back) openPhoLevels()
    else setReturnToPhoLevels(false)
    setPhoRun(null)
  }

  function updateRacePrefs(next: RacePrefs) {
    setRacePrefs(next)
    saveRacePrefs(saveSetting, next)
  }

  function handleBuyOrEquipPart(id: ChairPartId, price: number) {
    if (raceParts.owned.includes(id)) {
      const next = toggleChairPart(raceParts, id)
      setRaceParts(next)
      saveRaceParts(saveSetting, next)
      controller.current?.setRaceEquippedParts?.(next.equipped)
      return
    }
    let purchased = false
    updateWallet((current) => {
      const res = spend(current, price)
      purchased = res.ok
      return res.wallet
    })
    if (!purchased) return
    const next = buyChairPart(raceParts, id)
    setRaceParts(next)
    saveRaceParts(saveSetting, next)
    controller.current?.setRaceEquippedParts?.(next.equipped)
  }

  function openRaceEntry() {
    if (trip) cancelTravel()
    controller.current?.setRaceEquippedParts?.(raceParts.equipped)
    setRaceEntryOpen(true)
  }

  function startGrandPrix(overrideMode?: RaceMode, overrideCup?: CupStandings, opts?: { skipIntro?: boolean; respectUnlock?: boolean }) {
    if (raceRunning || raceRoom) return
    const paceClass = racePaceForStart(racePrefs.paceClass, raceProgress.unlocked, opts?.respectUnlock ?? false)
    const activeMode = overrideMode ?? raceMode
    const activeCup = activeMode === 'cup'
      ? (overrideCup ?? (cupStandings && cupStandings.raceIndex < 3 ? cupStandings : createCupStandings(6)))
      : null
    if (activeMode === 'cup' && activeCup) setCupStandings(activeCup)
    const cupConfig = activeCup ? FESTIVAL_CUP_RACES[activeCup.raceIndex] : null
    const activeTrackId = cupConfig?.trackId ?? racePrefs.trackId ?? 'city'
    const shortTrial = useShortRaceTrial(shortRaceRequested, activeMode, activeTrackId, paceClass)
    raceRespectUnlock.current = opts?.respectUnlock ?? false
    setRacePlayedPrefs({ ...racePrefs, paceClass, trackId: activeTrackId })
    setRaceShortTrial(shortTrial)
    const startConfigKey = raceConfigKey({
      mode: activeMode,
      variant: cupConfig?.variant ?? 'lanternNight',
      trackId: activeTrackId,
      laps: cupConfig ? cupConfig.laps : 1,
      paceClass,
      classicEdge: racePrefs.classicEdge,
      steadyHands: racePrefs.steadyHands,
    })
    const matchingGhost = ghostForConfig(raceGhosts, startConfigKey)

    controller.current?.unlockAudio()
    setStingerQueue(clearResultStingers)
    setRadarExpanded(false)
    setFeed([])
    let quickCoins = 0
    controller.current?.setRaceCoinListener(shortTrial ? undefined : activeMode === 'quick' ? (amount) => { quickCoins += amount } : earnXu)
    setRaceEntryOpen(false)
    setRaceCard(true)
    setRaceResult(null)
    setRaceRecord(null)
    setRaceHud(null)
    setRaceHintTouched(false)
    setRaceRunning(true)

    const playerColors = wearsClubShirt(appearance)
      ? undefined
      : { jersey: appearance.dress !== 'none' ? appearance.dressColor : appearance.topColor, skin: appearance.skin }

    controller.current?.startWheelchairRace({
      mode: activeMode,
      trackId: activeTrackId,
      paceClass,
      shortTrial,
      laps: cupConfig ? cupConfig.laps : 1,
      nightLighting: cupConfig?.nightLighting,
      extraLanterns: cupConfig?.extraLanterns,
      classicEdge: racePrefs.classicEdge,
      steadyHands: racePrefs.steadyHands,
      flyover: !shortTrial && !reduced && !opts?.skipIntro,
      podium: !reduced && activeMode !== 'timeTrial',
      ghostSamples: activeMode === 'timeTrial' && racePrefs.showGhost ? (matchingGhost?.samples ?? null) : null,
      equippedParts: raceParts.equipped,
      playerColors,
      playerAppearance: appearance,
      seed: 73129 + (cupConfig?.index ?? 0) * 977,
      neon: neonMode !== 'off',
      neonVariant: cupConfig?.variant ?? 'lanternNight',
      trialNeon: neonTrial,
      kite: kiteMode,
      trialBloom: neonTrialBloom,
      trialBounce: neonTrialBounce,
    }).then((result) => {
      setRaceRunning(false)
      setGameMenuOpen(false)
      setRacePill(false)
      controller.current?.setRaceUnderwaterAudio(false)
      if (!shortTrial) {
        const seen = nextRaceHintSeen(raceHintSeen)
        setRaceHintSeen(seen)
        saveSetting(RACE_HINT_KEY, String(seen))
      }
      if (!shortTrial && activeMode === 'quick' && result.playerParticipated === true) earnXu(quickCoins)
      if (result.aborted || result.seconds <= 0) {
        setRaceCard(false)
        setRaceResult(null)
        setRaceHud(null)
        return
      }
      const autoFinish = !raceRewardsEligible(activeMode, result.playerParticipated)
      if (!shortTrial && !autoFinish) tellPlayed()
      setRaceResult(result)
      if (shortTrial || autoFinish) return
      const today = localDay()
      const isTimeTrial = activeMode === 'timeTrial'
      const currentBestMap = loadRaceBestTimes(readSetting)
      const currentBest = isTimeTrial
        ? bestTimeForConfig(currentBestMap, startConfigKey)
        : loadRaceBestTime(readSetting)
      const settlement = settleRaceOutcome({
        result,
        activeMode,
        activeCup,
        paceClass,
        progress: raceProgress,
        ghost: matchingGhost,
        today,
        currentDailyState: loadRaceDailyState(readSetting, today),
        currentBest,
        configKey: startConfigKey,
      })
      if (settlement.prize > 0) earnXu(settlement.prize)
      const pushRaceFinish = (rewardXu: number) => {
        const copyNow = textNow.current
        const totalRacers = activeMode === 'timeTrial' ? 1 : 6
        const place = Math.min(totalRacers, Math.max(1, result.place))
        pushStinger({
          kind: 'raceFinish',
          title: totalRacers > 1 ? copyNow.gta.rankOf(place, totalRacers) : copyNow.gta.missionPassed,
          subtitle: formatRaceClock(result.seconds),
          rewardXu: rewardXu > 0 ? rewardXu : undefined,
        })
        const questStinger = advanceCity('race', { silent: true })
        if (questStinger) pushStinger({ ...questStinger, blocksResult: true })
        const stampStinger = awardStamp('race', { silent: true })
        if (stampStinger) pushStinger({ ...stampStinger, blocksResult: true })
      }
      if (!settlement.recorded || !settlement.record) {
        pushRaceFinish(settlement.prize)
        return
      }

      if (settlement.dailyReward > 0 && settlement.nextDaily) {
        earnXu(settlement.dailyReward)
        setRaceDailyState(settlement.nextDaily)
        saveRaceDailyState(saveSetting, settlement.nextDaily)
      }

      if (settlement.nextGhost && settlement.nextGhost.configKey) {
        const nextMap = { ...raceGhosts, [settlement.nextGhost.configKey]: settlement.nextGhost }
        if (saveRaceGhosts(saveSetting, nextMap)) {
          setRaceGhosts(nextMap)
        }
      }

      let cupChampion: string | null = null
      let unlockedPace: string | null = null
      if (settlement.updatedCup) {
        setCupStandings(settlement.updatedCup)
        if (settlement.nextProgress && settlement.cupChampionClass) {
          setRaceProgress(settlement.nextProgress)
          saveRaceProgress(saveSetting, settlement.nextProgress)
          cupChampion = text.race.paces[settlement.cupChampionClass]
          if (settlement.unlockedClass) unlockedPace = text.race.paces[settlement.unlockedClass]
        }
      }

      if (settlement.newBest && settlement.nextBest) {
        if (isTimeTrial) {
          const nextBestMap = { ...currentBestMap, [startConfigKey]: settlement.nextBest }
          if (saveRaceBestTimes(saveSetting, nextBestMap)) {
            setRaceBests(nextBestMap)
          }
        } else {
          saveRaceBestTime(saveSetting, settlement.nextBest)
        }
      }
      setRaceRecord({ ...settlement.record, cupChampion, unlockedPace })
      pushRaceFinish(settlement.prize + settlement.dailyReward)
    }).catch(() => {
      setRaceRunning(false)
      setRacePill(false)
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

  // `?neon=trial` starts the Lantern Night race as soon as the city is walkable.
  const neonTrialStarted = useRef(false)
  useEffect(() => {
    if (!neonTrial || phase !== 'walking' || neonTrialStarted.current || !controller.current) return
    neonTrialStarted.current = true
    controller.current.skipLobbyIntro()
    setRaceMode('cup')
    startGrandPrix('cup', { ...createCupStandings(6), raceIndex: neonTrialCup })
  }, [phase])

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
    if (!raceRunning || raceRoom) return
    let previousHud: RaceHudState | null = null
    const id = window.setInterval(() => {
      const h = controller.current?.raceHud()
      if (h) {
        const next = snapshotRaceHud(previousHud, h)
        if (raceHapticCue(previousHud, next, menuOpenRef.current || document.hidden)) tapHaptic(12, settings.current.reduce)
        if (next !== previousHud) setRaceHud(next)
        previousHud = next
        controller.current?.setRaceUnderwaterAudio(h.underwater)
      }
    }, 120)
    // Esc opens the pause sheet on key *release*: a modal dialog shown during
    // the Esc keydown would swallow the next Esc's cancel in Chromium. A
    // keydown only arms the release when no sheet is open at that moment.
    let escArmed = false
    const onDown = (event: KeyboardEvent) => {
      escArmed = event.code === 'Escape' && !event.repeat && !event.defaultPrevented &&
        !document.querySelector('dialog[open]')
    }
    const onUp = (event: KeyboardEvent) => {
      if (event.code !== 'Escape' || !escArmed) return
      escArmed = false
      if (document.querySelector('dialog[open]')) return
      setGameMenuOpen(true)
    }
    window.addEventListener('keydown', onDown)
    window.addEventListener('keyup', onUp)
    return () => {
      window.clearInterval(id)
      window.removeEventListener('keydown', onDown)
      window.removeEventListener('keyup', onUp)
      resetRaceStick()
    }
  }, [raceRunning, raceRoom])

  function advanceCity(step: QuestStepId, options?: { silent?: boolean }): GtaStingerInput | null {
    const current = cityQuestRef.current
    const next = advanceQuest(current, step)
    if (next === current) return null
    cityQuestRef.current = next
    setCityQuest(next)
    saveSetting('badminton-arcade.quest', serializeQuest(next))
    const copyNow = textNow.current
    let stinger: GtaStingerInput
    if (next.done) {
      updateWallet((currentWallet) => earn(currentWallet, questRewardXu))
      stinger = {
        kind: 'questComplete',
        title: copyNow.gta.questComplete,
        subtitle: copyNow.city.shortQuests[step],
        rewardXu: questRewardXu,
      }
      tapHaptic([20, 40, 24], settings.current.reduce)
    } else {
      stinger = {
        kind: 'mission',
        title: copyNow.gta.missionPassed,
        subtitle: copyNow.city.shortQuests[step],
      }
    }
    if (!options?.silent) pushStinger(stinger)
    return stinger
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
      controller.current?.startPvp(view)
    } else controller.current?.updatePvp(view)
  }

  function ensurePvpClient(url?: string): PvpClient {
    if (pvpClientRef.current) return pvpClientRef.current
    const client = new PvpClient({ url })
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
          setStingerQueue(clearResultStingers)
          clearCityOverlaysForCourt()
          setPhase('playing')
        }
        return
      }
      if (msg.type === 'match_start') {
        setStingerQueue(clearResultStingers)
        clearCityOverlaysForCourt()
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
        tellPlayed()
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
        setGameMenuOpen(false)
        setHubOpen(false)
        const won = msg.winner === pvpRef.current.role
        const copyNow = textNow.current
        pushStinger({
          kind: won ? 'matchWin' : 'matchOut',
          title: won ? copyNow.gta.matchWon : copyNow.gta.matchOut,
          subtitle: copyNow.result.streakLine(msg.streak),
        })
        setPhase('finished')
      }
    })
    pvpClientRef.current = client
    return client
  }

  const parkMatch = useRef(false)

  function returnToHall() {
    setStingerQueue(clearResultStingers)
    soloChallenge.current = false
    dailyRun.current = undefined
    badmintonDaily.cancel()
    soloMatchActive.current = false
    careerTracker.cancel()
    setSoloMatch(undefined)
    quickPlayTarget.current = null
    if (pvpRef.current.active) {
      pvpClientRef.current?.leaveRoom()
      pvpClientRef.current?.disconnect()
      pvpClientRef.current = null
      updatePvpState(() => initialPvpState)
      controller.current?.stopPvp()
    }
    setCourtMenu((prev) => ({ ...prev, step: 'closed', pvpStatus: 'idle', pvpMessage: '' }))
    controller.current?.returnToHall(parkMatch.current || quickReturnHere.current ? 'park' : 'inside')
    parkMatch.current = false
    quickReturnHere.current = false
    setPhase('walking')
  }

  function openCourtMenu() {
    joystickPointer.current = null
    orbitPointer.current = null
    setJoystickKnob({ x: 0, y: 0, active: false })
    controller.current?.clearLobbyKeys()
    controller.current?.setLobbyMove(0, 0)
    setCourtMenu((prev) => ({ ...prev, step: 'mode', pvpStatus: 'idle', pvpMessage: '' }))
  }

  // Drop a room that has not started yet; a match in progress keeps running.
  function dropWaitingRoom() {
    if (pvpRef.current.active && pvpRef.current.roomState !== 'playing') {
      pvpClientRef.current?.leaveRoom()
      pvpClientRef.current?.disconnect()
      pvpClientRef.current = null
      updatePvpState(() => initialPvpState)
      controller.current?.stopPvp()
      controller.current?.returnToHall(parkMatch.current ? 'park' : 'inside')
      parkMatch.current = false
    }
  }

  function closeCourtMenu(restoreFocus = false) {
    dropWaitingRoom()
    setCourtMenu((prev) => ({ ...prev, step: 'closed', pvpStatus: 'idle', pvpMessage: '' }))
    if (restoreFocus) requestAnimationFrame(() => gameMenuButton.current?.focus({ preventScroll: true }))
  }

  // The 1v1 room screen lives inside the Menu's Play tab once the Menu is
  // open; leaving the room there returns to the mode list, not to the walk.
  function leavePvpRoom() {
    if (menuOpenRef.current) {
      dropWaitingRoom()
      setCourtMenu((prev) => ({ ...prev, step: 'mode', pvpStatus: 'idle', pvpMessage: '' }))
    } else closeCourtMenu(true)
  }

  function openRaceRoom(invite?: RaceInvite) {
    if (trip) cancelTravel()
    releaseLobbyLook()
    controller.current?.clearLobbyKeys()
    controller.current?.setLobbyMove(0, 0)
    setRaceEntryOpen(false)
    setRadarExpanded(false)
    setRaceRoom({ invite })
  }

  function claimOnlineRaceReward(id: string, xu: number) {
    if (!claimRaceResult(id, xu, recentRaceResults.current, key => !!readSetting(key), key => saveSetting(key, '1'))) return
    earnXu(xu)
    tellPlayed()
    advanceCity('race')
    awardStamp('race')
  }

  function syncOnlineRace(round: OnlineRaceRound | null) {
    if (!round) {
      if (!onlineRace.current) return
      onlineRace.current = null
      controller.current?.clearLobbyKeys()
      resetRaceStick()
      controller.current?.quitWheelchairRace()
      setRaceRunning(false)
      return
    }
    const game = controller.current
    if (!game) { setRaceRoom(null); return }
    onlineRace.current = round
    game.unlockAudio()
    game.clearLobbyKeys()
    game.setRaceCoinListener(earnXu)
    resetRaceStick()
    setRaceRunning(true)
    void game.startWheelchairRace({ online: round })
      .finally(() => {
        if (onlineRace.current !== round) return
        onlineRace.current = null
        setRaceRunning(false)
        setRaceRoom(null)
      }).catch(() => {})
  }

  /** The waiting room, or the room one is in already; with a level, a new room for it. */
  function openHouseRoom(invite?: HouseInvite, level?: number) {
    if (houseRoom) {
      setHouseRoomShown(true)
      return true
    }
    if (phase !== 'walking' || inRace || raceRoom || pvpRef.current.active || raid && raid !== 'guide') return false
    if (trip) cancelTravel()
    releaseLobbyLook()
    controller.current?.clearLobbyKeys()
    controller.current?.setLobbyMove(0, 0)
    setRaid(null)
    setHousePanel(null)
    setRadarExpanded(false)
    setHouseRoomNow(null)
    setHouseRoomShown(false)
    setHouseRoom({ invite, level })
    return true
  }
  /** Out of the room and back to where one stood before it; `gone` when that was not one's own doing. */
  function leaveHouseRoom(gone = false) {
    if (!houseRoom) return
    setHouseRoom(null)
    houseLaying.current++
    setHouseRoomComing(false)
    setHouseRoomNow(null)
    setHouseRoomShown(false)
    setHousePanel(null)
    setHouseWon(null)
    void controller.current?.layRoom(null, '', null)
    if (gone) notify(text.houseRoom.gone)
  }

  // The map is raised while everybody still waits in the room, so that nobody has to be near the gate; not for each level that is only passed by.
  const roomLevel = houseRoom && houseRoomNow?.phase === 'lobby' ? houseRoomNow.level : null
  useEffect(() => {
    if (roomLevel === null) return
    const timer = window.setTimeout(() => controller.current?.prepareRoom(roomLevel), 600)
    return () => window.clearTimeout(timer)
  }, [roomLevel])

  async function joinParkMatch(code: string, ticket: string, activity?: ParkActivity) {
    if (phase !== 'walking' || inRace || raceRoom || houseRoom || pvpRef.current.active) return false
    if (activity === 'house') return openHouseRoom({ code, ticket })
    if (activity === 'race') {
      openRaceRoom({ code, ticket })
      return true
    }
    try {
      pvpClientRef.current?.disconnect()
      pvpClientRef.current = null
      const client = ensurePvpClient(parkSocketUrl('/ws'))
      await client.connect()
      setCourtMenu(prev => ({ ...prev, step: 'pvp', roomCode: code, pvpStatus: 'joining', pvpMessage: { kind: 'joining', code } }))
      const joined = await new Promise<boolean>(resolve => {
        function finish(ok: boolean) {
          unsubscribe()
          clearTimeout(timeout)
          resolve(ok)
        }
        const unsubscribe = client.onMessage(message => {
          if (message.type === 'room_joined' && message.roomCode === code) finish(true)
          if (message.type === 'error') finish(false)
        })
        const timeout = setTimeout(() => finish(false), 8000)
        if (!client.joinRoom(code, ticket)) finish(false)
      })
      if (!joined) closeCourtMenu()
      else parkMatch.current = true
      return joined
    } catch { return false }
  }

  async function requestCreateRoom() {
    setCourtMenu((prev) => ({ ...prev, pvpStatus: 'creating', pvpMessage: { kind: 'connecting' } }))
    try {
      const client = ensurePvpClient()
      await client.connect()
      client.createRoom(undefined, 'stadium')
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
    if (trip) { setTrip(null); controller.current?.stopLobbyWalk() }
    const sample = computeJoystick(originX, originY, event.clientX, event.clientY)
    if (raceRunning) {
      tapHaptic(8, settings.current.reduce)
      if (!raceHintTouched) {
        setRaceHintTouched(true)
        saveSetting(RACE_HINT_KEY, '2')
      }
    } else if (onboard === 'joystick') setOnboard('pill')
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
    if (!shouldRequestLook(inputMode, !chrome.lobby || phoActive, lobbyLook,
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

  // Two fingers on the canvas pinch the camera; one finger drags to look
  // around and (with a mouse) taps to walk. The second finger takes the
  // gesture away from the orbit so pinching never turns the camera.
  function pinchSpan(): number {
    const points = [...canvasPointers.current.values()]
    return points.length === 2 ? Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y) : 0
  }

  function trackCanvasPointer(event: PointerEvent<HTMLCanvasElement>) {
    if (event.pointerType !== 'touch') return false
    canvasPointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (canvasPointers.current.size === 1) return false
    if (canvasPointers.current.size === 2) {
      pinchDistance.current = pinchSpan()
      orbitPointer.current = null
    }
    return true
  }

  function forgetCanvasPointer(event: PointerEvent<HTMLCanvasElement>) {
    canvasPointers.current.delete(event.pointerId)
    if (canvasPointers.current.size < 2) pinchDistance.current = 0
  }

  function canvasPoint(event: PointerEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    return { x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / rect.height }
  }

  function beginLobbyGesture(event: PointerEvent<HTMLCanvasElement>) {
    if (!chrome.worldInput || event.button !== 0 || orbitPointer.current) return
    event.preventDefault()
    if (trackCanvasPointer(event)) {
      try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* synthetic pointers */ }
      return
    }
    if (lobbyLook) return
    let parkPlayer: string | undefined
    if (chrome.lobby && document.documentElement.dataset.parkOnline === 'true') {
      const { x, y } = canvasPoint(event)
      parkPlayer = controller.current?.club.pickRemotePlayer(x, y)
    }
    const orbit = { id: event.pointerId, lastX: event.clientX, lastY: event.clientY, travel: 0, lookRequested: false, parkPlayer }
    orbitPointer.current = orbit
    try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* synthetic QA pointers may not be active in browser */ }
    if (event.pointerType === 'mouse' && !parkPlayer) orbit.lookRequested = requestLobbyLook(event.currentTarget)
  }

  function moveLobbyGesture(event: PointerEvent<HTMLCanvasElement>) {
    const point = canvasPointers.current.get(event.pointerId)
    if (point) {
      point.x = event.clientX
      point.y = event.clientY
    }
    if (canvasPointers.current.size >= 2) {
      event.preventDefault()
      if (pinchDistance.current > 0) {
        const span = pinchSpan()
        const delta = span - pinchDistance.current
        pinchDistance.current = span
        if (Math.abs(delta) > 0.5) controller.current?.zoomLobby(-delta * 2.2)
      }
      return
    }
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
    const pinching = canvasPointers.current.size >= 2
    forgetCanvasPointer(event)
    if (pinching) return
    const orbit = orbitPointer.current
    if (!orbit || orbit.id !== event.pointerId) return
    orbitPointer.current = null
    if (chrome.lobby && orbit.parkPlayer
      && orbit.travel + Math.hypot(event.clientX - orbit.lastX, event.clientY - orbit.lastY) <= 6) {
      window.dispatchEvent(new CustomEvent('arcade-park-pick', { detail: orbit.parkPlayer }))
      return
    }
    // Only a lock that was actually requested and has not failed takes the click:
    // otherwise this click walks the avatar, as it always did.
    if (lookTakesClick(lobbyLook, orbit.lookRequested, lookDenied.current)) return
    // A finger walks with the stick, so a tap only means a touch in the cemetery.
    if (event.pointerType !== 'mouse') {
      const { x, y } = canvasPoint(event)
      if (chrome.lobby && orbit.travel <= 6 && controller.current?.throwAt(x, y)) return
      if (haunted && chrome.lobby && orbit.travel <= 6) controller.current?.cemetery?.()?.tap(x, y)
      return
    }
    if (!chrome.lobby || orbit.travel + Math.hypot(event.clientX - orbit.lastX, event.clientY - orbit.lastY) > 6) return
    const rect = event.currentTarget.getBoundingClientRect()
    const x = (event.clientX - rect.left) / rect.width
    const y = (event.clientY - rect.top) / rect.height
    if (x >= 0 && x <= 1 && y >= 0 && y <= 1) controller.current?.tapLobby(x, y)
  }

  function cancelLobbyGesture(event: PointerEvent<HTMLCanvasElement>) {
    forgetCanvasPointer(event)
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
    if (!courtReleaseSwings(dx, dy, active.maxTravel, active.draggedX)) return
    const bounds = event.currentTarget.getBoundingClientRect()
    sendPvpOrAiSwing(active.x < bounds.left + bounds.width / 2 ? 'left' : 'right', event.timeStamp)
  }

  function cancelCourtGesture(event: PointerEvent<HTMLDivElement>) {
    if (courtGesture.current?.id === event.pointerId) courtGesture.current = null
  }

  function openMenu(tab?: MenuTab) {
    if (casiloCardLockedRef.current) return
    dismissCoach()
    controller.current?.unlockAudio()
    joystickPointer.current = null
    orbitPointer.current = null
    canvasPointers.current.clear()
    setJoystickKnob({ x: 0, y: 0, active: false })
    controller.current?.clearLobbyKeys()
    controller.current?.setLobbyMove(0, 0)
    releaseLobbyLook()
    if (trip) cancelTravel()
    const wanted = tab ?? lastMenuTab.current
    setMenuTab(wanted)
    setGameMenuOpen(true)
    // On Play a live room's page reopens itself from the hub state.
    if (wanted !== 'play' && hubOpen) {
      arcade?.reset()
    }
  }

  // The race pause button and Esc during a race open the pause sheet.
  function openGameMenu() {
    dismissCoach()
    if (phase === 'finished' || phase === 'failed') return
    if (raceRunning || raceCard) {
      if (!raceRunning) return
      joystickPointer.current = null
      setJoystickKnob({ x: 0, y: 0, active: false })
      controller.current?.setRaceSteer(0)
      controller.current?.setRaceBoost(false)
      setGameMenuOpen(true)
      return
    }
    openMenu()
  }

  // Called from the Menu button: remembers the last tab and hides the
  // desktop hint for good.
  function openMenuFromButton() {
    if (desktopHint) {
      setDesktopHint(false)
      saveSetting(desktopHintKey, '1')
    }
    openMenu()
  }

  function closeGameMenu() {
    setGameMenuOpen(false)
    setFullscreenBlocked(false)
    arcade?.reset()
    setHubOpen(false)
    if (trip) cancelTravel()
    requestAnimationFrame(() => gameMenuButton.current?.focus({ preventScroll: true }))
  }

  // Closing the one Menu sheet. At the court gate the sheet only holds the
  // Play pane, so the gate closes on its own; the Menu closes itself and any
  // court step or room sheet it carries with it.
  function closeMenuSheet() {
    if (casiloCardLocked) return
    if (courtOpen && !(gameMenuOpen && !inRace)) {
      closeCourtMenu(true)
      return
    }
    if (courtMenu.step !== 'closed') closeCourtMenu()
    closeGameMenu()
  }

  // Esc / Back on the one sheet. An Arcade page, a 1v1 room screen or the 1v1
  // form inside the Menu goes back one step first; the gate closes outright.
  function closeTopSheet() {
    if (courtOpen && !(gameMenuOpen && !inRace)) {
      closeCourtMenu(true)
      return
    }
    if (chrome.overlay === 'menu') {
      if (menuTabShown === 'play' && arcade && arcade.page) { arcade.back(); return }
      if (menuTabs && menuTabShown === 'play' && courtMenu.step === 'pvp') { leavePvpRoom(); return }
    }
    closeMenuSheet()
  }

  // "Resume" puts the sheet down without dropping a live room (court 1v1 or
  // an Arcade room): the room keeps its place in the shell and the chip at
  // the top-left opens it again. A form (no room yet) simply closes as before.
  function resumeMenu() {
    const gate = courtOpen && !(gameMenuOpen && !inRace)
    if (gate) {
      closeCourtMenu(true)
    } else {
      if (courtMenu.step !== 'closed') setCourtMenu((prev) => ({ ...prev, step: 'closed', pvpStatus: 'idle', pvpMessage: '' }))
      closeGameMenu()
    }
    controller.current?.unlockAudio()
    controller.current?.skipLobbyIntro()
  }

  function pickMenuTab(tab: MenuTab) {
    setMenuTab(tab)
    lastMenuTab.current = tab
    if (tab !== 'play' && hubOpen) {
      // Leave an Arcade game page behind; a live room keeps syncing in the
      // background and its card stays on the Play tab.
      arcade?.reset()
      setHubOpen(false)
    }
  }

  // --- Court actions shared by the gate sheet and the Menu's Play tab ------
  function playAtCourt(rival: 'kiki' | 'bruno', opts: { challenge?: boolean; match?: boolean } = {}) {
    if (opts.match && pvpRef.current.active && pvpRef.current.roomState === 'playing') return
    closeCourtMenu()
    if (menuOpenRef.current) closeGameMenu()
    start(rival, { enter: !inHall, challenge: opts.challenge, match: opts.match })
  }

  function dailyAtCourt() {
    closeCourtMenu()
    if (menuOpenRef.current) closeGameMenu()
    start('kiki', { enter: !inHall, daily: true })
  }

  function challengeAtGate() {
    closeCourtMenu()
    if (menuOpenRef.current) closeGameMenu()
    start('kiki', { enter: !inHall, challenge: true })
  }

  function goToCourtGate() {
    if (courtMenu.step !== 'closed') closeCourtMenu()
    if (menuOpenRef.current) closeGameMenu()
    if (trip) cancelTravel()
    const game = controller.current
    if (!game) return
    if (inHall) {
      setCourtMenu((prev) => prev.step === 'closed' ? { ...prev, step: 'mode', pvpStatus: 'idle', pvpMessage: '' } : prev)
      return
    }
    const travel: Travel = { id: 'quick', label: text.lobby.courtPlace, target: singlesGate }
    const generation = ++travelGeneration.current
    setTrip(travel)
    game.walkToStop(singlesGate.x, singlesGate.z, (arrived) => {
      if (generation !== travelGeneration.current) return
      setTrip((current) => current === travel ? null : current)
      // Arriving at the gate opens its sheet from onGateApproach; if the walk
      // stopped just short of that radius, open it here as well.
      if (arrived && canCompleteLobbyWalk(chromeRef.current, studioOpenRef.current || casiloOpenRef.current)) {
        setCourtMenu((prev) => prev.step === 'closed' ? { ...prev, step: 'mode', pvpStatus: 'idle', pvpMessage: '' } : prev)
      }
    })
  }

  function goToShipCourt() {
    if (courtMenu.step !== 'closed') closeCourtMenu()
    if (menuOpenRef.current) closeGameMenu()
    const game = controller.current
    if (!game) return
    const travel: Travel = { id: 'quick', label: text.lobby.shipCourt, target: shipEntry }
    const generation = ++travelGeneration.current
    setTrip(travel)
    game.walkToShip((arrived) => {
      if (generation !== travelGeneration.current) return
      setTrip((current) => current === travel ? null : current)
      if (arrived) setOnDeck(true)
    })
  }

  // Leaving from the race pause sheet has to clear the sheet, the card and
  // the race together so nothing is left behind on the walking view.
  function leaveRace() {
    setStingerQueue(clearResultStingers)
    setGameMenuOpen(false)
    setRaceCard(false)
    setRaceResult(null)
    setRaceHud(null)
    setRaceRecord(null)
    setRacePill(false)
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

  useQuietCity((circusOpen || boxingOpen) && fishingOpen, muted, (value) => controller.current?.setMuted(value))

  useEffect(() => {
    const player = createBgmPlayer({
      muted: settings.current.mute,
      onTrackChange: (track) => {
        if (!track) return
        setBgm((prev) => (prev.station === track.station && prev.trackId !== track.id ? { ...prev, trackId: track.id } : prev))
      },
    })
    bgmPlayerRef.current = player
    return () => {
      player.dispose()
      bgmPlayerRef.current = null
    }
  }, [])

  const inSpecificGame = phase === 'playing' || phase === 'finished' || raceRunning || fishingOpen
    || circusOpen || flightOpen || boxingOpen || casiloGame !== null || phoActive || overThere || raid !== null

  useEffect(() => {
    bgmPlayerRef.current?.apply(inSpecificGame ? { ...bgm, station: 'stage' } : bgm)
    controller.current?.setConcertMuted(inSpecificGame || bgm.station !== 'stage')
  }, [bgm, phase, inSpecificGame])

  useEffect(() => {
    bgmPlayerRef.current?.setMuted(muted)
  }, [muted])

  function updateBgm(next: BgmSelection) {
    setBgm(next)
    saveSetting(bgmStorageKey, JSON.stringify(next))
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
    if (localeLoaded(next)) setText(copyFor[next])
    setLocale(next)
  }

  function toggleMotion() {
    const value = !reduced
    settings.current.reduce = value
    saveSetting('badminton-arcade.reduce-motion', String(value))
    controller.current?.setReducedMotion(value)
    setReduced(value)
  }

  function cancelTravel() {
    travelGeneration.current++
    walkingToQuickCourt.current = false
    if (!trip) return
    setTrip(null)
    controller.current?.stopLobbyWalk()
  }

  function quickPlayFromSheet() {
    if (courtMenu.step !== 'closed') closeCourtMenu()
    if (menuOpenRef.current) closeGameMenu()
    goQuickPlay()
  }

  function walkToCourtForQuickPlay(onArrive: (arrived: boolean) => void) {
    const game = controller.current
    if (!game) return
    if (trip) cancelTravel()
    const travel: Travel = { id: 'quick', label: text.lobby.courtPlace, target: singlesGate }
    const generation = ++travelGeneration.current
    setTrip(travel)
    walkingToQuickCourt.current = true
    game.walkToStop(singlesGate.x, singlesGate.z, (arrived) => {
      if (generation !== travelGeneration.current) return
      walkingToQuickCourt.current = false
      setTrip((current) => current === travel ? null : current)
      onArrive(arrived)
    })
  }

  function goQuickPlay() {
    if (!controller.current) return
    if (inHall) {
      setTrip(null)
      start('kiki', { enter: true, teachMovement: true, quickPlay: true })
      return
    }
    walkToCourtForQuickPlay((arrived) => {
      if (arrived && canCompleteLobbyWalk(chromeRef.current, studioOpenRef.current || casiloOpenRef.current)) {
        start('kiki', { enter: true, teachMovement: true, quickPlay: true })
      }
    })
  }

  function walkToRaceSpot(onArrive: (arrived: boolean) => void) {
    const game = controller.current
    if (!game) return
    if (trip) cancelTravel()
    const target = cityStops.race
    const travel: Travel = { id: 'goto', label: text.city.stops.race.label, target }
    const generation = ++travelGeneration.current
    setTrip(travel)
    game.walkToStop(target.x, target.z, (arrived) => {
      if (generation !== travelGeneration.current) return
      setTrip((current) => current === travel ? null : current)
      onArrive(arrived)
    })
  }

  function openPlayGameAt(place: CityStop | 'gate', closingMenu = false) {
    const busy = studioOpenRef.current || casiloOpenRef.current ||
      (closingMenu ? chromeRef.current.overlay !== null && chromeRef.current.overlay !== 'menu'
        : !canCompleteLobbyWalk(chromeRef.current, false))
    if (busy) return
    if (place === 'race') openRaceEntry()
    else if (place === 'pho') openPhoLevels()
    else if (place === 'boxing') openBoxing()
    else if (place === 'rap-xiec') openCircus()
    else if (place === 'flappy-bird') { openFishingNow(); setFlightOpen(true) }
    else if (place === 'gate') controller.current?.enterHouse(currentLevel(doorRef.current))
    else if (place === 'safari' && closingMenu) setSafariDeskRequest((n) => n + 1)
  }

  function goToPlace(place: CityStop | 'gate', friend?: FriendId, openOnArrive = false) {
    if (casiloCardLockedRef.current) return
    const game = controller.current
    if (!game) return
    // Gone for a walk in the city: the others play on without one.
    leaveHouseRoom()
    if (trip) cancelTravel()
    if (place === 'nghia-trang' && cityStop === place && !friend) return
    if (place === 'tuan-tour' && cityStop === place && !friend) return
    if (openOnArrive && !friend) {
      const alreadyThere =
        (place === 'race' && atWheelchairRace) ||
        (place === 'pho' && cityStop === 'pho') ||
        (place === 'boxing' && cityStop === 'boxing') ||
        (place === 'rap-xiec' && cityStop === 'rap-xiec') ||
        (place === 'flappy-bird' && cityStop === 'flappy-bird') ||
        (place === 'gate' && doorSpot === 'gate') ||
        (place === 'safari' && cityStop === 'safari')
      if (alreadyThere) {
        openPlayGameAt(place, true)
        return
      }
    }
    // A friend is run to right up to where it is.
    const target = friend ? friendSpot(friend) : place === 'gate' ? gateArrival : cityArrival(place)
    const travel: Travel = { id: 'goto', label: place === 'gate' ? text.city.map.places.gate : text.city.stops[place].label, target }
    const generation = ++travelGeneration.current
    setTrip(travel)
    game.walkToStop(target.x, target.z, (arrived) => {
      if (generation !== travelGeneration.current) return
      setTrip((current) => current === travel ? null : current)
      if (!arrived || !openOnArrive || friend) return
      if (!canCompleteLobbyWalk(chromeRef.current, studioOpenRef.current || casiloOpenRef.current)) return
      openPlayGameAt(place, false)
    })
  }

  function goToFishingAndOpen() {
    if (trip) cancelTravel()
    if (atFishingSpot) {
      const busy = studioOpenRef.current || casiloOpenRef.current ||
        (chromeRef.current.overlay !== null && chromeRef.current.overlay !== 'menu')
      if (!busy) openFishingNow()
      return
    }
    walkToFishingSpot((arrived) => {
      if (arrived && canCompleteLobbyWalk(chromeRef.current, studioOpenRef.current || casiloOpenRef.current)) {
        openFishing()
      }
    })
  }

  // Somebody who has only the melon is shown how a friend is made, sent there by the won level or come by themselves.
  const newcomer = friends.open && Object.keys(friends.hearts).length === 1
  const firstPlant = newcomer && parkSpot && 'plant' in parkSpot && parkSpot.act === 'shake' ? parkSpot.plant : null
  // Kept, so that the last step is still told once the friend is made.
  useEffect(() => { if (firstPlant) setParkGuide((now) => now ?? firstPlant) }, [firstPlant])
  const guided = parkGuide === 'off' ? null : parkGuide
  function leadToPark() {
    showHousePanel(null)
    const plant = parkPlantIds.find((id) => plantStep(friendsRef.current, id) === 'shake')
    setParkGuide(plant ?? null)
    goToPlace('park', plant && plantFriend(plant))
  }

  function openWallet() {
    dismissCoach()
    if (trip) cancelTravel()
    setWalletOpen(true)
  }

  function openStamps() {
    dismissCoach()
    if (trip) cancelTravel()
    setStampsOpen(true)
  }

  const handleClubSheet = useCallback((open: boolean) => {
    if (open) {
      setTrip((current) => {
        if (current) controller.current?.stopLobbyWalk()
        return null
      })
    }
    setClubOpen(open)
  }, [])

  function walkToFishingSpot(onArrive: (arrived: boolean) => void) {
    const game = controller.current
    if (!game) return
    const travel: Travel = { id: 'fish', label: text.lobby.fishingSpot, target: fishingSpot }
    const generation = ++travelGeneration.current
    setTrip(travel)
    game.walkToFishing((arrived) => {
      if (generation !== travelGeneration.current) return
      setTrip((current) => current === travel ? null : current)
      onArrive(arrived)
    })
  }

  function keepBites(next: readonly Bite[]) {
    if (next === bitesRef.current) return
    bitesRef.current = next
    setBites(next)
    saveSetting(biteStorageKey, writeBites(next))
  }

  /** The city's part of the film; whoever has skipped the gate's part has skipped it all. */
  function showFlood(who: readonly string[], done: () => void, still: readonly string[]) {
    controller.current?.playFlood(who, done, still)
    if (!lossSkipped.current) return
    lossSkipped.current = false
    controller.current?.skipFlood()
  }

  /** The tour, or the film of a loss from the gate on. */
  function skipOver() {
    lossSkipped.current = houseStore.get()?.look === 2
    controller.current?.guardSkip()
  }

  // A lost level: the zombies come through, and the player only watches.
  function loseDoor(level: number) {
    const next = flood(bitesRef.current, level, cityFolk, Math.random)
    controller.current?.leaveHouse()
    keepBites(next)
    setRaid('film')
    showFlood(next.at(-1)!.who, () => setRaid((now) => now && 'guide'), next.slice(0, -1).flatMap((bite) => bite.who))
  }

  /** A level lost together: the same film for everybody, and each city keeps the victims as it can. */
  function loseTogether(level: number, seed: number) {
    // Whoever is there sees the film at the gate to its end first.
    const now = houseStore.get()
    if (now?.together && now.phase !== 'lost') {
      lostTogether.current = { level, seed }
      return
    }
    lostTogether.current = null
    const own = unlocked(doorRef.current, level) ? level : currentLevel(doorRef.current)
    const { who } = rollBite(level, cityFolk, seeded(seed)), next = floodTogether(bitesRef.current, who, own, cityFolk)
    setHouseRoomShown(false)
    setHousePanel(null)
    controller.current?.stingerSound('fail')
    controller.current?.leaveHouse()
    keepBites(next)
    setRaid('film')
    const ill = next.flatMap((bite) => bite.who)
    showFlood(who, () => {
      controller.current?.setBitten(ill)
      setRaid((now) => now && 'guide')
    }, ill.filter((id) => !who.includes(id)))
  }

  /** The city's part of a level lost together, once the gate has been seen to open. */
  function floodNow() {
    if (lostTogether.current) loseTogether(lostTogether.current.level, lostTogether.current.seed)
  }

  /** Ready to try the lost level again. It is laid out once everybody has seen enough of the film. */
  function againTogether() {
    controller.current?.nextInRoom()
    const missing = houseRoomNow?.seats.flatMap(({ id, name, start, here }, i) => id === houseRoomNow.me || start || !here ? [] : [name ?? text.houseRoom.guest(i + 1)]) ?? []
    if (missing.length) notify(text.houseRoom.waitingOn(missing.join(', ')))
  }

  /** The lesson is lost, as it is meant to be: the very same film, but nobody stays bitten. */
  function loseLesson() {
    const next = flood(bitesRef.current, 1, cityFolk, Math.random).at(-1)!.who, ill = bitesRef.current.flatMap((bite) => bite.who)
    knowDemo()
    controller.current?.stingerSound('fail')
    controller.current?.leaveHouse()
    setRaid('trial film')
    showFlood(next, () => {
      controller.current?.setBitten(ill)
      setRaid((now) => now && 'trial')
    }, ill)
  }

  function knowDemo() {
    freshRef.current = false
    setDemoSeen(true)
  }

  /** The rules spoke: the HUD hears of it at once, the app only when the player comes, goes, wins or loses. */
  function followHouse(view: GuardView | null) {
    const before = houseStore.get()
    houseStore.set(view)
    setOverThere(view !== null)
    setHouseQuiet(false)
    if (view?.phase === 'calm') lossSkipped.current = false
    if (lostTogether.current && !view?.together) window.setTimeout(floodNow, 0)
    if (!view) {
      // Walked out of a real level: the next visit is taught anew, as long as level 1 is not held. Not after the lesson's own
      // film, which leaves from inside the lesson and offers to play it again itself.
      if (before && !before.demo && !doorRef.current.stars[0]) {
        freshRef.current = true
        setDemoSeen(false)
      }
      return setHousePanel(null)
    }
    // The lesson: it earns, costs and bites nothing. Lost, as it is meant to be, it ends on a card.
    if (view.demo) {
      if (view.phase === 'lost' && before?.phase !== 'lost') {
        window.setTimeout(loseLesson, 0)
      }
      return
    }
    if (freshRef.current && !view.together) {
      if (view.yard && view.phase === 'calm') controller.current?.guardDemo()
      return
    }
    // Every level is a map of its own, so each time one is laid out its tour is shown. One that was left waiting is not.
    if (!view.toured && view.phase === 'calm' && !view.look) controller.current?.guardWelcome()
    setHouseQuiet(view.phase === 'calm' && !view.look && !view.down && !view.carrying && view.toured)
    if (view.phase === before?.phase || view.phase === 'calm' || view.phase === 'wave') return
    // A room says itself when all is lost, with whom that costs.
    if (view.together && !view.stars) return void window.setTimeout(floodNow, 0)
    // A breath first, to see the last of it. After a loss that has been seen already: whoever got through was followed to the arch.
    window.setTimeout(() => {
      controller.current?.stingerSound(view.stars ? 'pass' : 'fail')
      if (!view.stars) return loseDoor(view.level)
      if (view.together && !unlocked(doorRef.current, view.level)) {
        // Helped with a level that is not open to one yet: a little for the help, and one's own way stays as it was.
        earnXu(helped)
        setHouseWon({ stars: view.stars, xu: helped, first: false, walk: null })
        if (houseStore.get()?.phase === 'won') setHousePanel('won')
        return
      }
      const first = !doorRef.current.stars.length && !view.together, walk = walkOn(doorRef.current.stars, view.level, doorLevels.length), { save, xu } = finishLevel(doorRef.current, view.level, view.stars)
      keepDoor(save)
      earnXu(xu)
      keepBites(biteAfterWin(bitesRef.current, view.level))
      if (view.level === 1) updateFriends(openHearts)
      setHouseWon({ stars: view.stars, xu, first, walk })
      // Whoever has walked out by now keeps the stars and is shown no card.
      if (houseStore.get()?.phase === 'won') setHousePanel('won')
    }, view.stars ? 900 : 0)
  }

  /** Out of the lesson and into the game. */
  function leaveDemo() {
    knowDemo()
    setHousePanel(null)
    controller.current?.guardReal()
  }

  function doInHouse() {
    controller.current?.unlockAudio()
    const did = controller.current?.guardDo()
    if (did === 'table') showHousePanel('levels')
    else if (did === 'book') showHousePanel('friends')
  }

  function showHousePanel(panel: HousePanel) {
    if (houseStore.get()?.together) {
      if (housePanel === 'won' && panel !== 'won') {
        controller.current?.nextInRoom()
        setHouseWon(null)
        return setHousePanel(null)
      }
      return setHousePanel(panel)
    }
    // Past the stars the next open level waits, and everybody stands where they stood.
    if (housePanel === 'won' && panel !== 'won') controller.current?.startLevel(currentLevel(doorRef.current))
    // The way on is drawn once, straight after the stars.
    if (housePanel !== 'won') setHouseWon(null)
    setHousePanel(panel)
  }

  function updateFriends(change: (save: FriendsSave) => FriendsSave) {
    const next = change(friendsRef.current)
    if (next === friendsRef.current) return
    friendsRef.current = next
    setFriends(next)
    saveSetting(friendsStorageKey, writeFriends(next))
  }

  function keepDoor(next: DoorSave) {
    doorRef.current = next
    setDoorSave(next)
    saveSetting(doorStorageKey, writeDoor(next))
    const chapter = chapterOf(next.stars)
    if (chapter > friendsRef.current.chapter) {
      setChapterNews(chapter)
      updateFriends((save) => ({ ...save, chapter }))
    }
  }

  function openFishingNow(direct = false) {
    fishingSession.current.start(direct)
    setFishingDirect(false)
    setCircusOpen(false)
    setFlightOpen(false)
    setBoxingOpen(false)
    controller.current?.setFishingOpen(true)
    joystickPointer.current = null
    orbitPointer.current = null
    setJoystickKnob({ x: 0, y: 0, active: false })
    setFishingOpen(true)
  }

  function openFishing() {
    if (!canOpenFishing(chromeRef.current)) return
    openFishingNow()
  }

  function closeFishing() {
    controller.current?.setFishingOpen(false)
    setFishingOpen(false)
    if (fishingSession.current.close()) awardStamp('fish')
    requestAnimationFrame(() => document.getElementById('city-action-pill')?.focus({ preventScroll: true }))
  }

  // The circus has the screen to itself like the fishing game: the city stands still behind it in the same way.
  function openCircus() {
    openFishingNow()
    setCircusOpen(true)
  }

  const openCircusRef = useRef(openCircus)
  openCircusRef.current = openCircus
  // Fetched on the way up the carpet, so that the hall is there when they step in.
  useEffect(() => { if (cityStop === 'rap-xiec') void loadCircus().catch(() => {}) }, [cityStop])

  function closeCircus() {
    controller.current?.setFishingOpen(false)
    controller.current?.leaveCircus?.()
    setFishingOpen(false)
    requestAnimationFrame(() => document.getElementById('city-action-pill')?.focus({ preventScroll: true }))
  }

  // Flappy Bird takes the screen in the same way.
  function openFlight() {
    if (!canOpenFishing(chromeRef.current)) return
    openFishingNow()
    setFlightOpen(true)
  }
  useEffect(() => { if (cityStop === 'flappy-bird') void loadFlight().catch(() => {}) }, [cityStop])

  function closeFlight() {
    controller.current?.setFishingOpen(false)
    setFlightOpen(false)
    setFishingOpen(false)
    requestAnimationFrame(() => document.getElementById('city-action-pill')?.focus({ preventScroll: true }))
  }

  function openBoxing() {
    openFishingNow()
    setBoxingOpen(true)
  }

  useEffect(() => { if (cityStop === 'boxing') void loadBoxing().catch(() => {}) }, [cityStop])

  function closeBoxing() {
    controller.current?.setFishingOpen(false)
    setBoxingOpen(false)
    setFishingOpen(false)
    requestAnimationFrame(() => document.getElementById('city-action-pill')?.focus({ preventScroll: true }))
  }

  function keepFlightBest(score: number) {
    setFlightBest(score)
    saveSetting(flightStorageKey, String(score))
  }

  function passCircusAct(next: CircusSave, xu: number) {
    setCircus(next)
    saveSetting(circusStorageKey, writeCircus(next))
    earnXu(xu)
  }

  function openStudio() { openCharacterStudio() }

  function openCharacterStudio(onParkReady?: (name: string) => void) {
    if (casiloCardLockedRef.current) return
    releaseLobbyLook()
    if (trip) cancelTravel()
    setGameMenuOpen(false)
    controller.current?.setStudioOpen(true)
    setStudio({ onParkReady })
  }
  function closeStudio() {
    controller.current?.setStudioOpen(false)
    setStudio(null)
    if (!studio?.onParkReady) requestAnimationFrame(() => gameMenuButton.current?.focus({ preventScroll: true }))
  }
  function openCasilo() {
    releaseLobbyLook()
    if (trip) cancelTravel()
    setGameMenuOpen(false)
    setHubOpen(false)
    controller.current?.setStudioOpen(true)
    setCasiloOpen(true)
  }
  function closeCasilo() {
    if (casiloCardLocked) return
    if (activeCardTable() && casiloGame !== null) { closeCasiloGame(); return }
    setCasiloGame(null)
    controller.current?.setStudioOpen(false)
    setCasiloOpen(false)
    requestAnimationFrame(() => gameMenuButton.current?.focus({ preventScroll: true }))
  }
  // A playable table (Xì dách, Hold'em, Tiến lên, Bowling or Cờ tướng) opens
  // above Casilô's floor directory; the directory stays open behind it, so
  // the world controls keep belonging to the overlay stack.
  function openCasiloGame(game: CasiloGameId) {
    if (casiloCardLocked) return
    if (game === 'xi-dach' || game === 'holdem' || game === 'tien-len' || game === 'bowling' || game === 'xiangqi' || game === 'chess') setCasiloGame(game)
  }
  function activeCardTable(): 'xi-dach' | 'holdem' | 'tien-len' | null {
    return casiloGame === 'xi-dach' || casiloGame === 'holdem' || casiloGame === 'tien-len' ? casiloGame : null
  }
  function closeCasiloGame() {
    if (casiloCardLocked) return
    const active = activeCardTable()
    if (active && readCasiloRoundRecovery(active)) return
    setCasiloGame(null)
    requestAnimationFrame(() => {
      const back = document.querySelector<HTMLElement>('dialog.casilo-viewer .casilo-close')
      if (back) back.focus({ preventScroll: true })
    })
  }
  useEffect(() => {
    function escape(event: KeyboardEvent) {
      if (!casiloCardLocked || event.code !== 'Escape') return
      event.preventDefault()
      event.stopImmediatePropagation()
    }
    window.addEventListener('keydown', escape, true)
    return () => window.removeEventListener('keydown', escape, true)
  }, [casiloCardLocked])

  function saveAppearance(next: Appearance, name: string | null) {
    saveSetting(appearanceKey, JSON.stringify(next))
    controller.current?.setAppearance(next)
    setAppearance(next)
    if (next.character !== 'goku') {
      setGokuForm('base')
      setGokuCasting(false)
      setGokuAvailable(false)
    }
    if (next.character !== 'harry') setHarryLive({ available: false, aiming: false, busy: false })
    if (name) {
      saveSetting(playerNameKey, name)
      window.dispatchEvent(new Event(playerNameChanged))
      studio?.onParkReady?.(name)
    }
    closeStudio()
  }

  // The Arcade session lives in a lazy chunk and mounts for the whole walk so
  // an online Shared City room keeps syncing behind the Menu and other sheets.
  // The parent keeps the latest view (page, live room) for the chip and sheet.
  const arcadeController = walking && !raceRunning && !raceCard && !raceEntryOpen ? controller.current : null
  const [arcade, setArcade] = useState<ArcadeHubView | null>(null)
  const setArcadeView = useCallback((view: ArcadeHubView) => setArcade(view), [])
  const arcadeCallbacks = useRef({ onAction: () => {}, onOpenArcade: () => {} })
  arcadeCallbacks.current = {
    onAction: () => { if (menuOpenRef.current && !inRace) closeGameMenu() },
    onOpenArcade: () => {
      if (phoActive) return
      lastMenuTab.current = 'play'
      setMenuTab('play')
      setGameMenuOpen(true)
    },
  }
  const arcadeOnAction = useCallback(() => arcadeCallbacks.current.onAction(), [])
  const arcadeOnOpen = useCallback(() => arcadeCallbacks.current.onOpenArcade(), [])
  const getRadarPose = useCallback(() =>
    controller.current?.getRadarPose() ?? { x: 0, z: 32, yaw: 0, cameraYaw: 0 }, [])
  const getCrew = useCallback(() => controller.current?.houseSpots().people, [])
  // Inside the cemetery the whole HUD stays; the radar also marks the ghost.
  const haunted = walking && !raceRunning && cityStop === 'nghia-trang'
  const getBlip = useCallback(() => {
    const ghost = controller.current?.cemetery?.()?.state
    return ghost?.blip ? { x: ghost.blipX, z: ghost.blipZ } : null
  }, [])
  const [safariPill, setSafariPill] = useState(false)
  const [safariDeskRequest, setSafariDeskRequest] = useState(0)
  const cityKeyTaken = useCallback((code: string) => mapped(keys, 'City', code) !== '', [keys])
  const getTripWaypoints = useCallback(() => controller.current?.getWalkWaypoints() ?? [], [])
  // Keep park presence mounted during matches after the first walk.
  const [parkMounted, setParkMounted] = useState(false)
  const [musicRequest, setMusicRequest] = useState(0)
  function openMusicFromMenu() {
    closeMenuSheet()
    setMusicRequest((n) => n + 1)
  }
  useEffect(() => {
    if (walking && !parkMounted) setParkMounted(true)
  }, [walking, parkMounted])
  const openArcadePage = (page: ArcadePage) => {
    arcade?.open(page)
    setHubOpen(true)
  }
  // One room chip at the top-left at a time: the court room wins while it is
  // live, then the Arcade room, and otherwise the park control renders itself.
  const courtRoom = pvp.active && pvp.roomCode ? pvp.roomCode : ''
  const arcadeRoom = arcade?.room
  const roomChipPeer = !!courtRoom || !!arcadeRoom
  const roomChip = chrome.roomChip && !phoActive ? (
    courtRoom ? (
      <div className="room-chip-wrap">
        <button type="button" className="room-chip" data-in-room="true" data-room-kind="court"
          aria-label={text.pvp.chipAria(courtRoom)} onClick={() => {
            openMenu('play')
            setCourtMenu((prev) => prev.step === 'closed' || prev.step === 'mode' ? { ...prev, step: 'pvp', pvpStatus: 'idle', pvpMessage: '' } : prev)
          }}>
          <span className="room-chip-dot" aria-hidden="true" />
          <span className="room-chip-name">{text.pvp.chip(courtRoom)}</span>
        </button>
      </div>
    ) : arcadeRoom ? (
      <div className="room-chip-wrap">
        <button type="button" className="room-chip" data-in-room="true" data-room-kind={arcadeRoom.kind}
          aria-label={text.arcade.chipAria(arcadeRoom.code)} onClick={() => {
            openMenu('play')
            setHubOpen(true)
            const roomPage = arcadeRoom.kind === 'city' ? 'city' : 'match'
            if (arcade?.page !== roomPage) arcade?.open(roomPage)
          }}>
          <span className="room-chip-dot" aria-hidden="true" />
          <span className="room-chip-name">{text.arcade.chip(arcadeRoom.code)}</span>
        </button>
      </div>
    ) : null
  ) : null

  // The one context pill: the stop's own action is rendered by CityUi; every
  // other moment gets the right action here, so there is never more than one
  // #city-action-pill in the DOM.
  const shelfPill = doorSpot === 'shelf' && friends.open && !trip
  const stopHasOwnPill = (cityStopHasAction(cityStop) || safariPill) && !trip && doorSpot !== 'gate' && !shelfPill && !parkSpot
  const questStop = questTargetStop(cityQuest)
  const questStepId = questSteps[cityQuest.step]?.id
  const controlZone = cityStop ? cityZonesOf[cityStop] : undefined
  const pillButton = (kind: ActionKind, label: string, extra: string | undefined, onClick: () => void, hint?: string, dataId?: string) => (
    <button id="city-action-pill" className="action-pill gta-prompt" data-zone={controlZone} data-pill={dataId} type="button" title={hint ?? label} onClick={onClick}>
      <span className="gta-prompt-main">
        <span className="city-action-verb">{label}</span>
        {extra && <span className="city-action-place">{extra}</span>}
      </span>
      <span className="gta-keycap" aria-hidden="true"><ActionIcon kind={kind} />{desktop && <kbd>{text.gta.interactKey}</kbd>}</span>
    </button>
  )
  let pill: React.ReactNode = null
  if (chrome.pill && !phoActive && !stopHasOwnPill && !overThere) {
    if (trip) {
      pill = pillButton('cancel', text.lobby.goingTo(trip.label), undefined, cancelTravel, text.lobby.cancelTravel, 'trip')
    } else if (shelfPill) {
      pill = pillButton('friends', text.friends.title, undefined, () => setFriendsOpen(true), undefined, 'friends')
    } else if (parkSpot) {
      pill = pillButton(parkIcon(parkSpot), 'plant' in parkSpot && parkSpot.act === 'please' ? text.park.please[parkSpot.plant] : text.park[parkSpot.act as 'shake' | 'water' | 'pump'], undefined, () => controller.current?.actPark(), undefined, 'park')
    } else if (atFishingSpot) {
      pill = pillButton('rod', text.lobby.fish, text.lobby.fishingSpot, () => openFishing())
    } else if (atStringCounter) {
      pill = pillButton('grip', grip === 'lilac' ? text.lobby.gripOriginal : text.lobby.gripLilac, undefined, switchGrip)
    } else if (atJuiceCounter) {
      pill = pillButton('juice', text.lobby.juice, undefined, () => {
        controller.current?.unlockAudio()
        controller.current?.sipJuice()
      })
    } else if (cityStop === 'rap-xiec') {
      pill = pillButton('tent', text.city.stops['rap-xiec'].pill, text.city.stops['rap-xiec'].label, openCircus, undefined, 'circus')
    } else if (cityStop === 'flappy-bird') {
      pill = pillButton('flight', text.city.stops['flappy-bird'].pill, text.city.stops['flappy-bird'].label, openFlight, undefined, 'flight')
    } else if (cityStop === 'boxing') {
      pill = pillButton('glove', text.city.stops.boxing.pill, text.city.stops.boxing.label, openBoxing, undefined, 'boxing')
    } else if (atNursingHome) {
      pill = pillButton('heart', text.city.stops.nursing.pill, text.city.stops.nursing.label, () => {
        setNursingOpen(true)
        awardStamp('visit')
        advanceCity('deliver')
      }, undefined, 'nursing')
    } else if (atWheelchairRace) {
      pill = pillButton('race', text.city.stops.race.pill, text.city.stops.race.label, openRaceEntry, undefined, 'race')
    } else if (nearBitten) {
      pill = pillButton('throw', text.door.throwAt, undefined, () => controller.current?.throwFruit(), text.door.help, 'cure')
    } else if (cityStop === 'casilo') {
      pill = pillButton('dice', text.city.stops.casilo.pill, text.city.stops.casilo.label, openCasilo, undefined, 'casilo')
    } else if (inHall) {
      pill = pillButton('shuttle', text.menu.enterCourt, undefined, openCourtMenu, undefined, 'court')
    } else if (questStop) {
      const distance = controller.current ? cityMapDistance(controller.current.getPlayerPosition(), questStop) : 0
      pill = pillButton(questAction[questStepId], text.city.shortQuests[questStepId], text.city.map.metres(distance), () => goToPlace(questStop), text.city.chipTitle, 'quest')
    } else {
      pill = pillButton('shuttle', text.lobby.quickPlay, undefined, goQuickPlay, undefined, 'quick')
    }
  }

  // Distances in the pill follow the player while walking; only re-render App
  // when the rounded integer metre distance actually changes (avoids 2 Hz full-tree churn while idle).
  const lastQuestDist = useRef(-1)
  useEffect(() => {
    if (!chrome.pill || phoActive || !questStop || stopHasOwnPill || trip) {
      lastQuestDist.current = -1
      return
    }
    const id = window.setInterval(() => {
      const next = controller.current ? cityMapDistance(controller.current.getPlayerPosition(), questStop) : 0
      if (next !== lastQuestDist.current) {
        lastQuestDist.current = next
        setPositionTick((n) => n + 1)
      }
    }, 500)
    return () => window.clearInterval(id)
  }, [chrome.pill, phoActive, questStop, stopHasOwnPill, trip])

  // The city keeps the door as the saves have it: who stands in the pots, and
  // whether the lamps over it call.
  useEffect(() => {
    if (phase === 'loading' || phase === 'failed') return
    controller.current?.setFriends(friends)
    controller.current?.setHouse(currentLevel(doorSave), doorSave.posts, doorSave.stars.filter(Boolean).length, fresh)
    controller.current?.setDoorLit(doorLevels.some((_, i) => unlocked(doorSave, i + 1) && !doorSave.stars[i]))
  }, [phase, friends, doorSave, fresh])
  useEffect(() => {
    if (phase !== 'loading' && phase !== 'failed') controller.current?.setBitten(bites.flatMap((bite) => bite.who))
  }, [phase, bites])

  // Whatever covers the house makes the fight wait, and nobody is carried under a sheet.
  const houseCovered = overThere && chrome.overlay !== null
  useEffect(() => {
    if (houseCovered) controller.current?.guardDrop()
    controller.current?.setHousePaused(houseCovered)
  }, [houseCovered])

  // Whatever takes one off the streets takes one out of the room too.
  const roomElsewhere = houseRoom !== null && (phase !== 'walking' && phase !== 'loading' || inRace || raceRoom !== null || pvp.active)
  useEffect(() => { if (roomElsewhere) leaveHouseRoom() }, [roomElsewhere])
  // The page was loaded anew in the middle of a level: the seat is still kept for a moment.
  const cameBack = useRef(false)
  useEffect(() => {
    if (phase !== 'walking' || cameBack.current) return
    cameBack.current = true
    const left = roomLeftOpen()
    if (left) openHouseRoom(left)
  }, [phase])

  // The desktop hint shows until the first time the Menu opens.
  useEffect(() => {
    if (!desktop || !desktopHint || !chrome.lobby) return
    const id = window.setTimeout(() => {
      setDesktopHint(false)
      saveSetting(desktopHintKey, '1')
    }, 12000)
    return () => window.clearTimeout(id)
  }, [desktop, desktopHint, chrome.lobby])

  const fishingSessionId = fishingSession.current.id

  return (
    <div ref={gameRoot} className="game-root" data-fullscreen={fullscreen}>
    <main inert={chrome.overlay === 'fishing' || studioOpen || casiloOpen} className="arcade" data-reduced={reduced} data-lobby={walking} data-radar-expanded={radarExpanded || undefined}>
      <h1 className="visually-hidden">{text.brand.name}</h1>
      <div className="visually-hidden" role="status">{phase === 'finished' && !pvp.active && rally && !soloMatch
        ? `${newScoreRecord ? text.hud.status.newHighScore : text.hud.status.runOver} ${text.hud.status.points(review?.points ?? rally.points)}${newStreakRecord ? ' ' + text.hud.status.newStreakRecord : ''}${newBruno ? ' ' + text.hud.status.bruno : ''}` : ''}</div>
      <section className="arena" aria-label={text.hud.arenaAria(walking)}>
        {parkMounted && (
          <LazyChunk load={loadParkSession} text={text}>
            {(ParkSession) => <ParkSession controller={controller} visible={showLobbyChrome} sheet={chrome.overlay === 'club'} text={text}
              onSheet={handleClubSheet} parkAvailable={walking && !inRace && !raceRoom && !houseRoom && !pvp.active && !studioOpen && !casiloOpen}
              onParkMatch={joinParkMatch} onRaceLobby={raceRoom || houseRoom ? setRaceParkLobby : undefined} onCreateCharacter={openCharacterStudio} chip={!roomChipPeer && !overThere && !guided} muted={muted} musicRequest={musicRequest} />}
          </LazyChunk>
        )}
        <canvas ref={canvas} aria-hidden="true" onPointerDown={beginLobbyGesture} onPointerMove={moveLobbyGesture}
          onPointerUp={endLobbyGesture} onPointerCancel={cancelLobbyGesture} onLostPointerCapture={cancelLobbyGesture} />
        {roomChip}
        {!walking && phase !== 'loading' && <header className="masthead">
          <div className="gta-court-tl">
            {phase !== 'finished' && phase !== 'failed' && (
              <button type="button" className="gta-sq-btn" onClick={openGameMenu} aria-label={text.settings.open}>
                <PauseIcon />
              </button>
            )}
          </div>
          {(phase === 'playing' || phase === 'finished') && (
            <BadmintonScoreBar
              text={text}
              pvp={pvp}
              soloMatch={soloMatch}
              masteryStyle={pvp.active ? undefined : activeMasteryStyle}
              shownPoints={shownPoints}
              shownMultiplier={shownMultiplier}
              shownTier={shownTier}
              shownStreak={shownStreak}
              shownLives={shownLives}
              justMissed={rally?.phase === 'drop'}
            />
          )}
        </header>}
        {walking && showLobbyChrome && !raceRunning && (
          <GtaCityRadar
            getPose={getRadarPose}
            quest={cityQuest}
            stamps={stampBook}
            gpsTarget={trip?.target ?? null}
            getTripWaypoints={getTripWaypoints}
            expanded={radarExpanded}
            onToggleExpand={toggleRadarExpand}
            haunted={haunted}
            getBlip={getBlip}
            house={houseStore}
            getCrew={houseRoom && overThere ? getCrew : undefined}
            onOpenMap={() => openMenu('city')}
            text={text}
          />
        )}
        <div className="hud-tools gta-hud-tr">
          {gokuHudVisible && gokuHud.kamehamehaVisible && (
            <div className="goku-actions" data-over={overThere || undefined}>
              {gokuHud.transformVisible && (
                <button type="button" className="goku-transform-btn" disabled={gokuHud.transformDisabled}
                  onClick={() => controller.current?.transformGoku()}>
                  {gokuForm === 'transforming' ? text.goku.transforming : text.goku.transform}
                </button>
              )}
              <button type="button" className="goku-kamehameha-btn" disabled={gokuHud.kamehamehaDisabled}
                onClick={() => controller.current?.kamehamehaGoku()}>
                {gokuCasting ? text.goku.casting : text.goku.kamehameha}
              </button>
            </div>
          )}
          {walking && chrome.wallet && !raceRunning && !overThere && !phoActive && (
            <div className="gta-wallet-stack">
              <button className="wallet-pill gta-cash" type="button" onClick={openWallet} aria-label={text.wallet.aria(wallet.xu)}>
                <CoinIcon />
                <b>{wallet.xu.toLocaleString()}</b>
                <small>{'Xu'}</small>
                {coinDelta && <span key={coinDelta.id} className="wallet-pulse" aria-hidden="true" />}
              </button>
              {coinDelta && (
                <span key={coinDelta.id} className="wallet-floater gta-delta" data-sign={coinDelta.value > 0 ? 'up' : 'down'} aria-live="polite">
                  {coinDelta.value > 0 ? '+' : ''}{coinDelta.value} {'Xu'}
                </span>
              )}
            </div>
          )}
          {chrome.menuButton && !phoActive && (
            <div className="gta-tr-btns">
              <button
                className="lang-toggle-btn gta-sq-btn"
                type="button"
                aria-label={text.settings.languageAria(localeNames[locale])}
                title={text.settings.languageAria(localeNames[locale])}
                onClick={toggleLocale}
              >
                <SheetMenuIcon kind="globe" />
                <span>{localeShort[locale]}</span>
              </button>
              <button ref={gameMenuButton} className="game-menu-button gta-sq-btn" type="button" aria-label={text.settings.open}
                aria-haspopup="dialog" aria-expanded={menuVisible} title={text.settings.open} onClick={openMenuFromButton}>
                <MenuIcon />
                <span>{text.gta.menuButton}</span>
              </button>
            </div>
          )}
        </div>
        {phase === 'playing' && pvp.active && pvpCountdown && (
          <BadmintonPvpCountdown label={pvpCountdown} />
        )}
        {phase === 'playing' && (
          <BadmintonArenaHeader
            text={text}
            pvpActive={pvp.active || !!soloMatch}
            shownTier={shownTier}
            shownTierLabel={shownTierLabel}
            quickTarget={quickTarget}
            quickProgress={quickProgress}
            challenge={challenge}
            rally={rally}
            showCharge={showCharge}
            fireReady={fireReady}
            perfectCharge={perfectCharge}
            showArenaStreak={showArenaStreak}
            shownStreak={shownStreak}
          />
        )}
        {walking && (chrome.city || chrome.joystick) && (
          <div className="lobby" onClickCapture={(event) => {
            if (onboard === 'pill' && (event.target as HTMLElement).closest?.('#city-action-pill')) finishOnboard()
          }}>
            {chrome.joystick && !raceHud?.finish && (!desktop || (chrome.racing && raceRoom)) && <div
              className="virtual-joystick"
              data-compact-only={desktop || undefined}
              data-active={joystickKnob.active}
              data-race={raceRunning ? 'true' : undefined}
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
            {walking && chrome.lobby && !raceRunning && !overThere && !phoActive && !trip && (
              <button
                type="button"
                className="lobby-sprint-btn"
                data-active={lobbySprint ? 'true' : undefined}
                aria-pressed={lobbySprint}
                aria-label={text.lobby.sprintAria(lobbySprint)}
                title={text.lobby.sprintAria(lobbySprint)}
                onPointerDown={(event) => event.stopPropagation()}
                onClick={toggleLobbySprint}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M13 2L4.5 13H11l-1 9 9.5-11H13l0-9Z" fill="currentColor" />
                </svg>
                <span>{text.lobby.sprint}</span>
                {lobbySprint && <small>{'2×'}</small>}
              </button>
            )}
            {harryHudVisible && harryHud.visible && (
              <div className="harry-actions" role="group" aria-label={text.harry.actionsAria}>
                {(['aim', 'fire', 'reload', 'special'] as const).map((action) => (
                  <button key={action} type="button" className="harry-action-btn"
                    aria-label={text.harry.actions[action]} title={text.harry.actions[action]}
                    aria-pressed={action === 'aim' ? harryHud.aimPressed : undefined}
                    disabled={action === 'aim' ? harryHud.aimDisabled : action === 'fire' ? harryHud.fireDisabled
                      : action === 'reload' ? harryHud.reloadDisabled : harryHud.specialDisabled}
                    onClick={() => controller.current?.harryAction(action)}>
                    <ActionIcon kind={action} />
                  </button>
                ))}
              </div>
            )}
            {desktop && desktopHint && showLobbyChrome && !menuVisible && <p className="lobby-hint" role="status" data-locked={lobbyLook}>
              {text.lobby.hint(lobbyLook)}
            </p>}
            {walking && !phoActive && (
              <LazyChunk load={loadCityUi} text={text}>
                {(CityUi) => <CityUi stop={trip ? null : cityStop} wallet={wallet} owned={owned} quest={cityQuest} text={text}
                  visible={chrome.city}
                  chrome={chrome.lobby}
                  suppressPill={trip !== null || overThere || doorSpot === 'gate' || shelfPill || parkSpot !== null}
                  overlay={chrome.overlay === 'shop' || chrome.overlay === 'board' ? chrome.overlay : null}
                  onOverlay={setCityOverlay}
                  onBuy={handleBuyItem}
                  onPhoShift={startPhoService} phoStars={wallet.phoStars}
                  phoScores={wallet.phoScores} initialPhoLevels={returnToPhoLevels}
                  onPho={(choice: PhoChoice, price: number) => {
                    handleSpend(price)
                    notify(textNow.current.gta.boughtFeed(textNow.current.city.pho[choice].name, price), { tone: 'info' })
                  }}
                  onAdvance={advanceCity}
                  onWish={() => { handleSpend(1); awardStamp('wish') }}
                  onStamp={awardStamp}
                  onToast={notify}
                  onEat={() => awardStamp('eat')}
                  onStamps={() => setStampsOpen(true)}
                  stamps={stampBook}
                  desktop={desktop} />}
              </LazyChunk>
            )}
            {phoRun && controller.current && <PhoService game={controller.current} text={text} onEarn={earnXu} onDiscard={chargePhoDiscard}
              level={phoRun.level} practice={phoRun.tutorial} onFinish={finishPhoLevel}
              onExit={leavePhoService} onBlockInput={stopPhoInput} />}
            {/* While a friendship is being led, no other button offers anything else. */}
            {!guided || trip || parkSpot ? pill : null}
            {guided && !overThere && <ParkGuide text={text.park.guide} name={(locale === 'vi' ? friendCopyVi : friendCopyEn)[plantFriend(guided)].name} plant={guided} save={friends}
              near={parkSpot !== null && 'plant' in parkSpot && parkSpot.plant === guided} running={trip !== null}
              onRun={() => { setParkGuide(guided); goToPlace('park', plantFriend(guided)) }} onGate={() => { setParkGuide('off'); goToPlace('gate') }} onClose={() => setParkGuide('off')} />}
            {coachJoystick && (
              <div className="coach coach-joystick" role="status">
                <span className="coach-ring" aria-hidden="true" />
                <span className="coach-tip">{text.onboard.coachJoystick}</span>
              </div>
            )}
            {coachPill && inHall && (
              <div className="coach coach-pill" role="status">
                <span className="coach-tip">{text.onboard.coachPill}</span>
              </div>
            )}
          </div>
        )}
        {walking && chrome.toast && !phoActive && feed.length > 0 && activeStinger === null && (
          <GtaFeed items={feed} reduced={reduced} />
        )}
        {walking && chrome.lobby && !raceRunning && (
          <GtaDistrictBanner district={district} visible={chrome.lobby && !trip && !overThere} text={text} />
        )}
        {walking && !raceRunning && <CemeteryOverlay controller={controller} inside={haunted} active={chrome.lobby && !trip}
          paused={chrome.overlay !== null} soft={softFrights} friends={friends} onFriend={updateFriends} text={text} />}
        {walking && overThere && (
          <LazyChunk load={loadGuardHud} text={text} onDismiss={() => showHousePanel(null)}>
            {(GuardHud) => <GuardHud text={text} locale={locale} desktop={desktop} store={houseStore} fresh={fresh && !houseRoom} hud={chrome.lobby && !trip} panel={chrome.overlay === 'house' ? housePanel : null} door={doorSave} won={houseWon}
              onDo={doInHouse} onSkip={skipOver} onTour={() => controller.current?.guardWelcome()} onDemo={() => { setHousePanel(null); controller.current?.guardDemo() }} onNext={() => controller.current?.guardNext()} onReal={leaveDemo} onStart={() => { controller.current?.unlockAudio(); controller.current?.guardStart() }} onPick={(id) => controller.current?.guardPick(id)} onPull={() => controller.current?.guardPull()} onDrop={() => controller.current?.guardDrop()} onPanel={showHousePanel} mine={friends} onGo={(place, friend) => { showHousePanel(null); goToPlace(place, friend) }}
              onLevel={(level) => controller.current?.startLevel(level)} onPark={leadToPark} room={houseRoomNow} onRoom={online ? (level) => openHouseRoom(undefined, level) : undefined} />}
          </LazyChunk>
        )}
        {walking && !raceRunning && <SafariOverlay controller={controller} atDesk={cityStop === 'safari'} active={chrome.lobby && !trip}
          desktop={desktop} wallet={wallet} onSpend={handleSpend} onRefund={earnXu} onPill={setSafariPill} keyTaken={cityKeyTaken} friends={friends} onFriend={updateFriends} openDeskRequest={safariDeskRequest} text={text} />}
        <GtaStingerHost
          stinger={activeStinger}
          reduced={reduced}
          onDone={dismissStinger}
          onSound={playStingerSound}
          text={text}
        />
        {chrome.overlay === 'wheel' && (
          <LazyChunk load={loadGtaWheel} text={text} onDismiss={() => setWheelOpen(false)}>
            {(Wheel) => <Wheel
              player={controller.current?.getPlayerPosition() ?? { x: 0, z: 32 }}
              quest={cityQuest}
              stamps={stampBook}
              onSelect={pickWheelSlice}
              onPlayNow={playWheelNow}
              lastActivity={lastActivity}
              directEnabled={canPlayActivityNow(chrome.overlay, overThere || phoActive, controller.current?.getPlayerPosition().x ?? NaN, safariGateX)}
              onClose={() => setWheelOpen(false)}
              text={text}
            />}
          </LazyChunk>
        )}
        {chrome.racing && !raceRoom && (
          <>
            {raceHud !== null && (raceHud.countdown ?? 0) > 0 && (
              <div className="race-countdown" role="status" aria-live="assertive">
                <div className="race-countdown-inner" data-push-open={raceHud.pushOffOpen}>
                  <small className="race-countdown-kicker">{text.race.kicker}</small>
                  <span className="race-countdown-mark">
                    <span key={raceHud.countdown} className="race-countdown-value">{raceHud.countdown}</span>
                    {raceHud.pushOffClosesAt !== undefined && raceHud.countdown === 2 && (raceHud.pushOffOpen
                      ? <RacePushOffSweep closesAt={raceHud.pushOffClosesAt} />
                      : performance.now() < raceHud.pushOffClosesAt - pushOffWindowMs && <RacePushOffPreview opensAt={raceHud.pushOffClosesAt - pushOffWindowMs} />)}
                  </span>
                  <span className="race-countdown-dots" aria-hidden="true">
                    {[3, 2, 1].map((n) => (
                      <span key={n} className="race-countdown-dot" data-on={n >= (raceHud.countdown ?? 0)} />
                    ))}
                  </span>
                  <small>{raceHud.pushOffOpen ? text.race.pushOffCue : text.race.countdown}</small>
                </div>
              </div>
            )}
            <LazyChunk load={loadRaceHud} text={text}>
              {(Hud) => <Hud
                text={text}
                hud={raceHud}
                shortTrial={raceShortTrial && !raceRoom}
                hint={(!raceHintTouched && raceHintSeen < 2) || Boolean(raceHud?.item && !raceHud.itemSpinning) || Boolean(raceHud?.glideCue && raceHud.glideCue !== 'none')}
                desktop={desktop}
                coinTipFirstTime={!raceCoinTipSeen}
                coinTipPaused={gameMenuOpen}
                onCoinTipSeen={raceShortTrial && !raceRoom ? undefined : markRaceCoinTipSeen}
                boostKey={keys.Race.Boost}
                leftKey={keys.Race.Left}
                rightKey={keys.Race.Right}
                xu={wallet.xu}
                delta={coinDelta}
                playerColor={playerRaceColor}
                onPause={openGameMenu}
                onUseItem={() => controller.current?.useRaceItem?.()}
                onSkipFlyover={() => controller.current?.skipRaceFlyover?.()}
                onRearView={(down) => controller.current?.setRaceRearView?.(down)}
              />}
            </LazyChunk>
          </>
        )}
        {raceRoom && <LazyChunk load={loadRaceMultiplayerPanel} text={text} onDismiss={() => { syncOnlineRace(null); setRaceRoom(null) }}>
          {(RaceMultiplayerPanel) => <RaceMultiplayerPanel text={text} appearance={appearance} initialInvite={raceRoom.invite} parkLobby={raceParkLobby}
            onClose={() => { syncOnlineRace(null); setRaceRoom(null) }} onRound={syncOnlineRace} onReward={claimOnlineRaceReward} />}
        </LazyChunk>}
        {houseRoom && <LazyChunk load={loadHouseRoom} text={text} onDismiss={() => leaveHouseRoom()}>
          {(HouseRoom) => <HouseRoom text={text} invite={houseRoom.invite} level={houseRoom.level} appearance={appearance} mates={broughtBy(friends)} open={currentLevel(doorSave)} parkLobby={raceParkLobby}
            shown={chrome.overlay === 'houseRoom'} arriving={houseRoomComing} onHide={() => setHouseRoomShown(false)} onRoom={setHouseRoomNow}
            onLaid={(laid, seat, link) => {
              if (laid) {
                setHousePanel(null)
                setHouseWon(null)
                setRaid(null)
                setHouseRoomShown(false)
              }
              const nth = ++houseLaying.current
              setHouseRoomComing(!!laid && !overThere)
              void controller.current?.layRoom(laid, seat, link).finally(() => { if (nth === houseLaying.current) setHouseRoomComing(false) })
            }}
            onState={(state) => controller.current?.hearRoom(state)} onLost={loseTogether} onClose={leaveHouseRoom} />}
        </LazyChunk>}
        {chrome.overlay === 'raceEntry' && raceEntryOpen && (
          <LazyChunk load={loadRaceEntrySheet} text={text} onDismiss={() => setRaceEntryOpen(false)}>
            {(RaceEntry) => {
              const entryConfigKey = raceConfigKey({
                mode: raceMode,
                variant: (raceMode === 'cup' && cupStandings ? FESTIVAL_CUP_RACES[cupStandings.raceIndex]?.variant : null) ?? 'lanternNight',
                laps: (raceMode === 'cup' && cupStandings ? FESTIVAL_CUP_RACES[cupStandings.raceIndex]?.laps : null) ?? 1,
                paceClass: racePrefs.paceClass,
                classicEdge: racePrefs.classicEdge,
                steadyHands: racePrefs.steadyHands,
              })
              return <RaceEntry
              open
              text={text}
              xu={wallet.xu}
              mode={raceMode}
              prefs={racePrefs}
              progress={raceProgress}
              best={raceMode === 'timeTrial' ? bestTimeForConfig(raceBests, entryConfigKey) : loadRaceBestTime(readSetting)}
              ghostSeconds={ghostForConfig(raceGhosts, entryConfigKey)?.seconds ?? null}
              cupStandings={cupStandings}
              daily={dailyChallenge}
              dailyState={raceDailyState}
              parts={raceParts}
              onModeChange={(m) => { setRaceMode(m); if (m === 'cup') setCupStandings(createCupStandings(6)) }}
              onPrefsChange={updateRacePrefs}
              onBuyOrEquipPart={handleBuyOrEquipPart}
              onStart={() => startGrandPrix()}
              onMultiplayer={import.meta.env.MODE !== 'youtube' ? () => openRaceRoom() : undefined}
              onClose={() => setRaceEntryOpen(false)}
            />
            }}
          </LazyChunk>
        )}
        {chrome.overlay === 'nursing' && (
          <Sheet open onClose={() => setNursingOpen(false)} title={text.nursing.title} closeLabel={text.nursing.aria}>
            <p className="nursing-kicker">{text.nursing.kicker}</p>
            <p>{text.nursing.body}</p>
            <ul>
              {text.nursing.schedule.map((line) => <li key={line}>{line}</li>)}
            </ul>
            <button type="button" className="primary" onClick={() => setNursingOpen(false)}>{text.nursing.close}</button>
          </Sheet>
        )}
        {chrome.overlay === 'raceResult' && raceResult && !finishStingerActive && <LazyChunk load={loadRaceResultSheet} text={text} onDismiss={() => { setStingerQueue(clearResultStingers); setRaceCard(false); controller.current?.clearRaceFx?.() }}>
          {(RaceResultSheet) => <RaceResultSheet text={text} raceResult={raceResult} raceRecord={raceRecord} raceMode={raceMode} racePrefs={racePlayedPrefs} cupStandings={cupStandings} raceShortTrial={raceShortTrial} onClose={() => { setStingerQueue(clearResultStingers); setRaceCard(false); controller.current?.clearRaceFx?.() }} onRetry={() => { setStingerQueue(clearResultStingers); setRaceCard(false); startGrandPrix(undefined, undefined, { skipIntro: true, respectUnlock: raceRespectUnlock.current }) }} />}
        </LazyChunk>}
        <BadmintonPlayOverlay
          text={text}
          playing={phase === 'playing'}
          canSwing={canSwing}
          pvpActive={pvp.active}
          playCue={playCue}
          timingWindow={timingWindow}
          timingCue={timingCue}
          swingMiss={swingMiss}
          rally={rally}
          cueDir={cueDir}
          hitAccent={hitAccent}
          reduced={reduced}
          soloAccent={soloAccent}
          shownStreak={shownStreak}
          showGesture={showGesture}
          movement={movement}
          guide={guide}
          leftButton={leftButton}
          onPointerDown={beginCourtGesture}
          onPointerMove={moveCourtGesture}
          onPointerUp={endCourtGesture}
          onPointerCancel={cancelCourtGesture}
          onKeyboardSwing={(side) => {
            controller.current?.unlockAudio()
            sendPvpOrAiSwing(side)
          }}
        />
        {phase === 'loading' && <SplashScreen text={text} stage={bootStage} reduced={reduced} />}
        {(phase === 'failed' || (phase === 'finished' && !finishStingerActive)) && (
          <BadmintonResultSheet
            text={text}
            phase={phase}
            pvp={pvp}
            rally={rally}
            review={review}
            soloMatch={soloMatch}
            career={careerProgress}
            brunoOpen={brunoOpen}
            bestScore={bestScore}
            newScoreRecord={newScoreRecord}
            runHighlight={runHighlight}
            newStreakRecord={newStreakRecord}
            quickTarget={quickTarget}
            quickProgress={quickProgress}
            quickPlayBest={quickPlayBest.current}
            challenge={challenge}
            daily={dailyRun.current ? { day: dailyRun.current, ...badmintonDaily.get(dailyRun.current) } : undefined}
            newBruno={newBruno}
            breakReason={breakReason}
            missed={missed}
            resultButton={resultButton}
            onReturnToHall={returnToHall}
            onRematch={requestPvpRematch}
            onRetrySolo={retrySolo}
          />
        )}
        {chrome.overlay === 'racePause' && (
          <Sheet open onClose={closeGameMenu} title={text.race.pauseTitle} closeLabel={text.race.close} placement="center">
            <div className="mode-actions">
              <button className="primary" type="button" onClick={closeGameMenu}>{text.race.resume}</button>
              <button className="mode-back" type="button" onClick={leaveRace}>{text.race.leave}</button>
            </div>
          </Sheet>
        )}
        {chrome.overlay === 'stamps' && (
          <LazyChunk load={loadStampsSheet} text={text} onDismiss={() => setStampsOpen(false)}>
            {(Stamps) => <Stamps book={stampBook} text={text} onClose={() => setStampsOpen(false)} />}
          </LazyChunk>
        )}
        {chrome.overlay === 'onboard' && (
          <Sheet open onClose={finishOnboard} title={text.onboard.title} closeLabel={text.onboard.start} placement="center" className="onboard-sheet">
            <p className="onboard-intro">{text.onboard.intro}</p>
            <div className="onboard-cards">
              {(['play', 'city', 'arcade'] as const).map((card) => (
                <div key={card} className="onboard-card" data-card={card}>
                  <img src={placeItem(onboardArt[card])} alt="" width="88" height="88" />
                  <div>
                    <h3>{text.onboard.cards[card].title}</h3>
                    <p>{text.onboard.cards[card].body}</p>
                  </div>
                </div>
              ))}
            </div>
            <button type="button" className="primary onboard-start" onClick={() => {
              // Joystick mark first on touch screens, then the pill mark.
              setOnboard(desktop ? 'pill' : 'joystick')
            }}>{text.onboard.start}</button>
          </Sheet>
        )}
        {menuVisible && (
          <LazyChunk load={loadMenuSheet} text={text} onDismiss={closeMenuSheet}>
            {(Menu) => <Menu
              open
              tabs={menuTabs}
              tab={menuTabShown}
              onTab={pickMenuTab}
              onClose={closeMenuSheet}
              onBack={closeTopSheet}
              onResume={resumeMenu}
              xu={wallet.xu}
              directPlay={{ lastActivity, enabled: walking && canPlayActivityNow(chrome.overlay, overThere || phoActive, controller.current?.getPlayerPosition().x ?? NaN, safariGateX), onPlay: playWheelNow }}
              text={text}
              court={{
                step: courtMenu.step === 'pvp' ? 'pvp' : 'mode',
                roomCode: courtMenu.roomCode,
                pvpStatus: courtMenu.pvpStatus,
                pvpMessage: courtMenu.pvpMessage ? pvpMessageText(courtMenu.pvpMessage, text) : '',
                onRoomCode: (roomCode) => setCourtMenu((prev) => ({ ...prev, roomCode, pvpStatus: 'idle' })),
                place: inHall ? 'gate' : 'far',
                onQuickPlay: quickPlayFromSheet,
                onMatchKiki: () => playAtCourt('kiki', { match: true }),
                onMatchBruno: () => playAtCourt('bruno', { match: true }),
                onChallenge: challengeAtGate,
                onDaily: dailyAtCourt,
                daily: { day: localDay(), ...badmintonDaily.get(localDay()) },
                onBruno: () => playAtCourt('bruno'),
                onPvp: () => setCourtMenu((prev) => ({ ...prev, step: 'pvp', pvpStatus: 'idle', pvpMessage: '' })),
                onBackMode: () => setCourtMenu((prev) => ({ ...prev, step: 'mode', pvpStatus: 'idle', pvpMessage: '' })),
                onLeaveRoom: leavePvpRoom,
                onCreateRoom: () => void requestCreateRoom(),
                onJoinRoom: () => void requestJoinRoom(),
                onCopyInvite: () => void copyInviteLink(),
                onToggleReady: togglePvpReady,
                pvp: {
                  active: pvp.active,
                  roomCode: pvp.roomCode,
                  role: pvp.role,
                  roomState: pvp.roomState,
                  players: pvp.players,
                  copied: pvp.copied,
                },
                brunoOpen,
                career: careerProgress,
                mastery, masteryStyle: activeMasteryStyle, onMastery: selectMastery,
                bestStreak,
                bestScore,
              }}
              city={{
                player: () => controller.current?.getPlayerPosition() ?? { x: 0, z: 0 },
                quest: cityQuest,
                onGo: (place) => { closeMenuSheet(); goToPlace(place) },
                onGoGame: (place) => { closeMenuSheet(); goToPlace(place, undefined, true) },
                onCourt: goToCourtGate,
                onShip: goToShipCourt,
                onFish: () => {
                  closeMenuSheet()
                  if (trip) cancelTravel()
                  walkToFishingSpot(() => {})
                },
                onFishGame: () => {
                  closeMenuSheet()
                  goToFishingAndOpen()
                },
                onBoard: () => { closeMenuSheet(); setCityOverlay('board') },
                onCasilo: openCasilo,
                onHouseRoom: online ? () => { closeMenuSheet(); openHouseRoom() } : undefined,
                stamps: stampBook,
                onStamps: () => { closeMenuSheet(); setStampsOpen(true) },
                friends: { have: Object.keys(friends.hearts).length, onOpen: () => { closeMenuSheet(); setFriendsOpen(true) } },
                over: overThere ? {
                  light: houseStore.get()?.light ?? 0,
                  spots: () => controller.current!.houseSpots(),
                  // Like a tap on the ground: the buttons of the fight stay, and the stick takes over at any time.
                  onGo: ({ x, z }, foe) => { closeMenuSheet(); controller.current?.walkToCity(x, z, foe) },
                  onLevels: () => { closeMenuSheet(); showHousePanel('levels') },
                  onFriends: () => { closeMenuSheet(); showHousePanel('friends') },
                } : undefined,
              }}
              arcade={arcade ? { view: arcade, onOpen: openArcadePage } : undefined}
              settings={{
                onlineNote: pvp.active && phase === 'playing',
                movement,
                onMovement: toggleMovement,
                muted,
                onAudio: toggleAudio,
                reduced,
                systemReduced,
                onMotion: toggleMotion,
                softFrights,
                onFrights: () => setSoftFrights((soft) => {
                  saveSetting('badminton-arcade.soft-frights', String(!soft))
                  return !soft
                }),
                showFps,
                onShowFps: () => setShowFps((on) => {
                  saveSetting('badminton-arcade.show-fps', String(!on))
                  return !on
                }),
                fullscreen,
                fullscreenBlocked,
                fullscreenLabel: fullscreenLabel(fullscreen, text),
                fullscreenMessage: fullscreenMessage(fullscreen, fullscreenBlocked, text),
                onFullscreen: () => void toggleFullscreen(),
                locale,
                localeName: localeNames[locale],
                onLocale: toggleLocale,
                onStudio: openStudio,
                onMusic: parkMounted && walking ? openMusicFromMenu : undefined,
                bgm,
                onBgm: updateBgm,
                onBgmNext: () => bgmPlayerRef.current?.next(),
                onResetCamera: () => { controller.current?.resetLobbyCamera(); closeMenuSheet() },
                keys,
                onKeys: (value) => { setKeys(value); save('controls.v1', value) },
                hidden: arcade?.hidden ?? false,
                onHidden: (on) => arcade?.setHidden(on),
              }}
            />}
          </LazyChunk>
        )}
      </section>

      {chrome.overlay === 'wallet' && (
        <Sheet open onClose={() => setWalletOpen(false)} title={text.wallet.title} closeLabel={text.wallet.close}>
          <p className="wallet-balance" aria-label={text.city.xuBalance(wallet.xu)}><CoinIcon /><b>{wallet.xu}</b></p>
          <p className="wallet-earn">{text.wallet.earn}</p>
        </Sheet>
      )}

      {chrome.overlay === 'raid' && (
        <LazyChunk load={loadRaidScreen} text={text} onDismiss={() => setRaid(null)}>
          {(Raid) => <Raid text={text} film={raid === 'film' || raid === 'trial film'} trial={raid === 'trial film' || raid === 'trial'} onFriends={online && !houseRoom && raid === 'guide' && bites.length ? () => openHouseRoom(undefined, bites.at(-1)!.level) : undefined}
            onSkip={() => controller.current?.skipFlood()}
            onGo={() => { setRaid(null); if (houseRoom) return leaveHouseRoom(); if (raid === 'trial' && !controller.current?.enterHouse(currentLevel(doorRef.current))) goToPlace('gate') }}
            onAgain={() => { setRaid(null); if (houseRoom) return againTogether(); if (raid === 'trial') { if (controller.current?.enterHouse(1)) controller.current.guardDemo(); else goToPlace('gate'); return } if (!controller.current?.enterHouse(bites.at(-1)?.level ?? 1)) goToPlace('gate') }} />}
        </LazyChunk>
      )}
      {chapterNews && housePanel === null && (!overThere || houseQuiet) && (
        <LazyChunk load={loadChapterSheet} text={text} onDismiss={() => setChapterNews(null)}>
          {(News) => <News chapter={chapterNews} stay={overThere} save={friends} player={controller.current?.getPlayerPosition() ?? { x: 0, z: 32 }} quest={cityQuest} text={text}
            onClose={() => setChapterNews(null)} onGo={(place) => { setChapterNews(null); goToPlace(place) }} />}
        </LazyChunk>
      )}
      {chrome.overlay === 'friends' && (
        <LazyChunk load={loadFriendBook} text={text} onDismiss={() => setFriendsOpen(false)}>
          {(Book) => <Book save={friends} locale={locale} text={text} onClose={() => setFriendsOpen(false)}
            onGo={(place, friend) => { setFriendsOpen(false); goToPlace(place, friend) }} />}
        </LazyChunk>
      )}
    </main>
    {walking && (
      <LazyChunk load={loadArcadeRuntime} text={text}>
        {(ArcadeRuntime) => <ArcadeRuntime game={arcadeController} keys={keys} enabled={arcadeController !== null && !studioOpen && !casiloOpen && !casiloCardLocked}
          text={text} onAction={arcadeOnAction} onOpenArcade={arcadeOnOpen} onView={setArcadeView} />}
      </LazyChunk>
    )}
    {pairCode && canOpenPair && (
      <LazyChunk load={loadPairPage} text={text} onDismiss={() => setPairCode(undefined)}>
        {(PairPage) => <PairPage code={pairCode} text={text} onClose={() => setPairCode(undefined)} />}
      </LazyChunk>
    )}
    {studioOpen && (
      <LazyChunk load={loadCharacterStudio} text={text} onDismiss={closeStudio}>
        {(Studio) => <Studio creatingForPark={!!studio?.onParkReady} saved={appearance} reduced={reduced} costumes={actIds.filter((id) => circus.levels[id])} text={text} onSave={saveAppearance} onCancel={closeStudio} />}
      </LazyChunk>
    )}
    {casiloOpen && (
      <LazyChunk load={loadCasiloOverlay} text={text} onDismiss={closeCasilo}>
        {(Casilo) => <Casilo text={text} reduced={reduced} onPlay={openCasiloGame} onClose={closeCasilo} closeDisabled={casiloCardLocked} />}
      </LazyChunk>
    )}
    {casiloOpen && casiloGame === 'xi-dach' && (
      <LazyChunk load={loadXiDachTable} text={text} onDismiss={closeCasiloGame}>
        {(XiDach) => <XiDach text={text} onClose={closeCasiloGame} onRoundLockChange={setCasiloCardLocked} wallet={casiloMoney} />}
      </LazyChunk>
    )}
    {casiloOpen && casiloGame === 'holdem' && (
      <LazyChunk load={loadHoldemTable} text={text} onDismiss={closeCasiloGame}>
        {(Holdem) => <Holdem text={text} onClose={closeCasiloGame} onRoundLockChange={setCasiloCardLocked} wallet={casiloMoney} />}
      </LazyChunk>
    )}
    {casiloOpen && casiloGame === 'tien-len' && (
      <LazyChunk load={loadTienLenTable} text={text} onDismiss={closeCasiloGame}>
        {(TienLen) => <TienLen text={text} onClose={closeCasiloGame} onRoundLockChange={setCasiloCardLocked} wallet={casiloMoney} />}
      </LazyChunk>
    )}
    {casiloOpen && casiloGame === 'bowling' && (
      <LazyChunk load={loadBowlingTable} text={text} onDismiss={closeCasiloGame}>
        {(Bowling) => <Bowling text={text} onClose={closeCasiloGame} wallet={casiloMoney} />}
      </LazyChunk>
    )}
    {casiloOpen && casiloGame === 'xiangqi' && (
      <LazyChunk load={loadXiangqiTable} text={text} onDismiss={closeCasiloGame}>
        {(Xiangqi) => <Xiangqi text={text} onClose={closeCasiloGame} wallet={casiloMoney} />}
      </LazyChunk>
    )}
    {casiloOpen && casiloGame === 'chess' && (
      <LazyChunk load={loadChessTable} text={text} onDismiss={closeCasiloGame}>
        {(Chess) => <Chess text={text} onClose={closeCasiloGame} wallet={casiloMoney} />}
      </LazyChunk>
    )}
    {arcade && (
      <LazyChunk load={loadArcadeNotice} text={text}>
        {(ArcadeNotice) => <ArcadeNotice arcade={arcade} chrome={chrome} text={text} />}
      </LazyChunk>
    )}
    {chrome.overlay === 'fishing' && circusOpen && (
      <LazyChunk load={loadCircus} text={text} onDismiss={closeCircus}>
        {(Circus) => <Circus text={text} look={appearance} reduced={reduced} muted={muted} save={circus} onToggleAudio={toggleAudio} onPassed={passCircusAct} onClose={closeCircus} />}
      </LazyChunk>
    )}
    {chrome.overlay === 'fishing' && flightOpen && (
      <LazyChunk load={loadFlight} text={text} onDismiss={closeFlight}>
        {(Flight) => <Flight text={text} reduced={reduced} muted={muted} best={flightBest} onBest={keepFlightBest} onEarnXu={earnXu} onClose={closeFlight} />}
      </LazyChunk>
    )}
    {chrome.overlay === 'fishing' && boxingOpen && (
      <LazyChunk load={loadBoxing} text={text} onDismiss={closeBoxing}>
        {(Boxing) => <Boxing text={text} playerName={readSetting(playerNameKey) ?? ''} muted={muted} onEarnXu={(amount) => updateWallet((current) => earn(current, amount))} onClose={closeBoxing} />}
      </LazyChunk>
    )}
    {chrome.overlay === 'fishing' && !circusOpen && !flightOpen && !boxingOpen && controller.current && fishingSaved && (
      <LazyChunk load={loadFishing} text={text}>
        {(Fishing) => <Fishing muted={muted} onToggleAudio={toggleAudio} preview={catchPreview} onClose={closeFishing}
          onSound={controller.current!.fishingSound} reduced={reduced} locale={locale} startOnPlay={fishingDirect} onPlayed={() => rememberActivity('fishing')} onCast={() => {
            fishingSession.current.markCast(fishingSessionId)
          }} />}
      </LazyChunk>
    )}
    {showFps && <FpsCounter label={text.settings.fps} />}
    </div>)
}
