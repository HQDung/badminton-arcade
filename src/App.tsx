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
import { canTapRetry } from './feel'
import type { GameController, ReceiverGuide, TimingCue } from './court'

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
  const orbitPointer = useRef<{ id: number; lastX: number; lastY: number } | null>(null)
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
  const [atStringCounter, setAtStringCounter] = useState(false)
  const [atJuiceCounter, setAtJuiceCounter] = useState(false)
  const [atNursingHome, setAtNursingHome] = useState(false)
  const [nursingOpen, setNursingOpen] = useState(false)
  const [atWheelchairRace, setAtWheelchairRace] = useState(false)
  const [raceCard, setRaceCard] = useState(false)
  const [raceRunning, setRaceRunning] = useState(false)
  const [raceResult, setRaceResult] = useState<{ seconds: number; place: number; total: number } | null>(null)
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
  const [quest, setQuest] = useState(() => readGripQuest(readSetting(gripQuestKey)))
  const questRef = useRef(quest)
  const shownPoints = rally?.points ?? 0
  const shownStreak = rally?.streak ?? 0
  const shownBest = Math.max(bestScore, shownPoints)
  const liveNewRecord = bestScore > 0 && shownPoints > bestScore
  const canSwing = phase === 'playing'
  const timingWindow = timingCue !== 'closed'
  const walking = phase === 'walking'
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
  const rallyNotice = rally && rallyMessage(rally)
  const tutorial = incoming?.feedNumber !== undefined && incoming.feedNumber <= 3
  const showGesture = tutorial && incoming.feedNumber === 2
  const showFireSmash = phase === 'playing' && rally?.phase === 'return' && rally.fireSmash
  const showClutchSave = phase === 'playing' && rally?.phase === 'return' && rally.clutchSave
  const showPerfectBonus = phase === 'playing' && rally?.phase === 'return' && !rally.fireSmash && !rally.clutchSave && rally.lastPointsDelta === 2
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
        onStringCounter: setAtStringCounter,
        onJuiceCounter: setAtJuiceCounter,
        onNursingHome: setAtNursingHome,
        onWheelchairRace: setAtWheelchairRace,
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
        await start('kiki', false)
      }
    }).catch(() => {
      if (!mounted) return
      controller.current?.dispose()
      controller.current = null
      setPhase('failed')
    })
    return () => {
      mounted = false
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
    if (!walking) return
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
  }, [walking])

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

  async function start(rival: Opponent = 'kiki', enter = false) {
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

  function returnToHall() {
    controller.current?.returnToHall()
    setPhase('walking')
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
    orbitPointer.current = { id: event.pointerId, lastX: event.clientX, lastY: event.clientY }
    try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* synthetic QA pointers may not be active in browser */ }
  }

  function moveLobbyGesture(event: PointerEvent<HTMLCanvasElement>) {
    const orbit = orbitPointer.current
    if (orbit && orbit.id === event.pointerId) {
      controller.current?.rotateLobby(event.clientX - orbit.lastX, event.clientY - orbit.lastY)
      orbit.lastX = event.clientX
      orbit.lastY = event.clientY
    }
  }

  function endLobbyGesture(event: PointerEvent<HTMLCanvasElement>) {
    if (orbitPointer.current?.id === event.pointerId) {
      orbitPointer.current = null
    }
  }

  function cancelLobbyGesture(event: PointerEvent<HTMLCanvasElement>) {
    endLobbyGesture(event)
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
    controller.current?.swing(active.x < bounds.left + bounds.width / 2 ? 'left' : 'right', event.timeStamp)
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
        {(phase === 'playing' || phase === 'finished') && <div className="score" data-match-point={liveNewRecord}>
          <div className="score-col"><span>ĐIỂM</span><output aria-label="Điểm hiện tại" aria-live="polite">{shownPoints}</output></div>
          <div className="score-col"><span>KỶ LỤC</span><b className="score-best">{shownBest}</b></div>
          <div className="score-col"><span>CHUỖI</span><b className="score-streak">×{shownStreak}</b></div>
        </div>}
      </header>

      <section className="arena" aria-label={walking ? 'Nhà thi đấu 3D' : 'Sân cầu lông 3D'}>
        <canvas ref={canvas} aria-hidden="true" onPointerDown={beginLobbyGesture} onPointerMove={moveLobbyGesture}
          onPointerUp={endLobbyGesture} onPointerCancel={cancelLobbyGesture} onLostPointerCapture={cancelLobbyGesture} />
        {phase === 'playing' && (showFireSmash || showClutchSave || showPerfectBonus || perfectCharge > 0 || (rally?.streak ?? 0) >= 2) && <div className="arena-header">
          {showFireSmash && <span key={`fire-${rally!.points}`} className="fire-badge" aria-live="polite">🔥 FIRE SMASH! +{rally!.lastPointsDelta}</span>}
          {showClutchSave && <span key={`clutch-${rally!.points}`} className="clutch-badge" aria-live="polite">⚡ Cứu cầu sát nút!</span>}
          {showPerfectBonus && <span key={`bonus-${rally!.points}`} className="bonus-badge" aria-live="polite">+2 Perfect!</span>}
          {!showFireSmash && perfectCharge > 0 && <span className="charge-badge" data-ready={perfectCharge === 2} aria-label={`Tích lửa ${perfectCharge} trên 3`}>
            🔥 {perfectCharge}/3
          </span>}
          {(rally?.streak ?? 0) >= 2 && <span key={rally!.streak} className="streak-badge" aria-live="polite">
            Chuỗi <b>×{rally!.streak}</b>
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
              {atNursingHome && <button type="button" className="primary" onClick={() => setNursingOpen(true)}>
                Thăm viện dưỡng lão
              </button>}
              {atWheelchairRace && <button type="button" className="primary" onClick={() => {
                controller.current?.unlockAudio()
                setRaceCard(true)
                if (raceRunning) return
                setRaceResult(null)
                setRaceRunning(true)
                controller.current?.startWheelchairRace().then((result) => {
                  setRaceRunning(false)
                  setRaceResult(result)
                }).catch(() => setRaceRunning(false))
              }}>
                Đua xe lăn cùng các cụ
              </button>}
              <div className="view-controls">
                <button className="view-button" type="button" onClick={() => controller.current?.resetLobbyCamera()}>Sau lưng</button>
                {inHall && <button ref={enterButton} className="primary" type="button" onClick={() => start('kiki', true)}>Vào sân</button>}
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
                  if (raceRunning) return
                  setRaceResult(null)
                  setRaceRunning(true)
                  controller.current?.startWheelchairRace().then((result) => {
                    setRaceRunning(false)
                    setRaceResult(result)
                  }).catch(() => setRaceRunning(false))
                }}>Đua xe lăn cùng các cụ</button>
              </div>
            )}
            {raceCard && (
              <div className="nursing-card race-card" role="dialog" aria-label="Đường đua xe lăn Bình Minh">
                <p className="nursing-kicker">Vườn thiền · Khu phố Bình Minh</p>
                <h2>Đường đua xe lăn</h2>
                {raceRunning ? (
                  <p>Ba tay đua đã vào vạch xuất phát. Bạn cùng hai cụ đang bon bon quanh vườn — cổ vũ thật to nhé!</p>
                ) : raceResult ? (
                  <p>Bạn về <strong>{['nhất', 'nhì', 'ba'][raceResult.place - 1]}</strong> sau {raceResult.seconds.toFixed(1)} giây cho hai vòng đua. Các cụ vỗ tay rần rần và rủ bạn ở lại ăn chè sen.</p>
                ) : (
                  <p>Vòng đua hai vòng quanh vườn, mỗi làn rộng 1,1 m. Ai về đích trước sẽ được phần chè sen của bếp viện.</p>
                )}
                <ul>
                  <li>Đường đua đất nện, có vạch xuất phát kẻ ô</li>
                  <li>Hai cụ đã ngồi sẵn ở làn trong cổ vũ</li>
                  <li>Đích đến ngay dưới cổng vườn</li>
                </ul>
                {raceRunning && <button type="button" className="primary" onClick={() => controller.current?.boostWheelchairRace()}>
                  Đạp mạnh!
                </button>}
                <button type="button" className="primary" onClick={() => setRaceCard(false)}>
                  {raceRunning ? 'Cổ vũ thôi' : 'Cảm ơn các cụ'}
                </button>
              </div>
            )}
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
                  controller.current?.swing(side)
                }
              }}>
              <span className="tap-label">Đánh <span aria-hidden="true">{side === 'left' ? '↖' : '↗'}</span></span>
            </button>
          ))}
        </div>}
        {(phase === 'loading' || phase === 'preparing' || phase === 'failed' || phase === 'finished') && (
          <div className="overlay" onPointerUp={(event) => {
            if (phase !== 'finished') return
            if ((event.target as HTMLElement).closest('button')) return
            if (canTapRetry(finishedAtRef.current, performance.now())) void start('kiki', false)
          }}>
            <div className={`panel${phase === 'finished' ? ' results' : ''}`}>
              {phase === 'finished' && rally ? (
                <>
                  <div className="result-summary">
                    <h2>{newScoreRecord ? 'Kỷ lục mới!' : 'Hết lượt!'}</h2>
                    <p className="total">{review?.points ?? rally.points} <span>điểm</span></p>
                    {review && <div className="streak-summary">
                      <span>
                        Kỷ lục tốt nhất <b>{bestScore}</b>
                        {newScoreRecord && <em className="streak-new">Kỷ lục mới!</em>}
                      </span>
                      <span>
                        Chuỗi · Perfect
                        <b>{review.returns} · {review.perfectCount}</b>
                        <small>Kỷ lục chuỗi ×{bestStreak}</small>
                      </span>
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
                    <button className="mode-back" onClick={returnToHall}>Về nhà thi đấu</button>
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
    </main>
  )
}
