import { useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { isPerfect } from './game'
import { brunoStrokeLimit, guidedReceive, nextOpponent, openingServe, opponentNames, oppositeSide, winningScore } from './rally'
import type { MatchReview, Opponent, RallyState, ShotReplay } from './rally'
import { acceptOrEquip, finishGripMatch, gripQuestKey, lilacGrip, readGripQuest } from './gripQuest'
import type { GripQuest } from './gripQuest'
import { MissFeedback, PracticeFeedback, ShotReview, practiceLabel, receiveLabels } from './ShotReview'
import type { PracticeResult } from './shotPractice'
import type { Side } from './game'
import type { GameController, ReceiverGuide, TimingCue } from './court'

const labels = { early: 'Đánh sớm', late: 'Đánh muộn', hit: 'Đúng nhịp', miss: 'Bỏ lỡ' }
const movementKey = 'badminton-arcade.movement'
const matchRecordKey = 'badminton-arcade.match-best'
const walkGuideKey = 'badminton-arcade.walk-guide'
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

type MatchRecord = { player: number; opponent: number; rival: Opponent }

function readMatchRecord(): MatchRecord | undefined {
  try {
    const value: unknown = JSON.parse(readSetting(matchRecordKey) ?? 'null')
    if (!value || typeof value !== 'object' || !('player' in value) || !('opponent' in value) || !('rival' in value)) return
    const { player, opponent, rival } = value
    const valid = (points: unknown): points is number =>
      typeof points === 'number' && Number.isInteger(points) && points >= 0 && points <= winningScore
    if (valid(player) && valid(opponent) && (player === winningScore) !== (opponent === winningScore) &&
      (rival === 'kiki' || rival === 'bruno')) return { player, opponent, rival }
  } catch {
    // A fresh match can replace unreadable data.
  }
}

function keepMatchRecord(previous: MatchRecord | undefined, score: MatchReview['score'], rival: Opponent) {
  if (previous && (score.player < previous.player ||
    (score.player === previous.player && score.opponent >= previous.opponent))) return previous
  const next = { ...score, rival }
  saveSetting(matchRecordKey, JSON.stringify(next))
  return next
}

function rallyMessage(state: RallyState) {
  const rival = opponentNames[state.opponent]
  switch (state.phase) {
    case 'incoming':
      return state.notice === 'short' ? 'Chưa tới tầm' : state.notice === 'wide' ? 'Sai vị trí' : ''
    case 'return':
      if (state.openCorner) return 'Trúng góc trống'
      if (state.depth === 'short') return 'Trả ngắn · Kiki bước lên'
      if (state.depth === 'deep') return 'Trả sâu · Kiki lùi'
      return isPerfect(state.feed, state.shot) ? `${rival} che góc` : `${rival} đỡ cầu`
    case 'winner':
      return state.opponent === 'kiki' ? 'Kiki đập cầu' : `${rival} đánh kết thúc`
    case 'drop':
      return labels[state.shot.timing]
    case 'point':
    case 'finished':
      return `+1 ${state.result.scorer === 'player' ? 'Zinnia' : rival}`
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
  const gesture = useRef<{ id: number; x: number; y: number; lastX: number; lastY: number; dragged: boolean } | null>(null)
  const courtGesture = useRef<{ id: number; x: number; y: number; lastX: number; moved: boolean; horizontal: boolean } | null>(null)
  const enterButton = useRef<HTMLButtonElement>(null)
  const leftButton = useRef<HTMLButtonElement>(null)
  const resultButton = useRef<HTMLButtonElement>(null)
  const trainButton = useRef<HTMLButtonElement>(null)
  const rematchButton = useRef<HTMLButtonElement>(null)
  const sawWalkGuide = useRef(readSetting(walkGuideKey) === 'true')
  const settings = useRef({
    mute: readSetting('badminton-arcade.mute') === 'true',
    reduce: readSetting('badminton-arcade.reduce-motion') === 'true' || matchMedia(motionQuery).matches,
  })
  const [muted, setMuted] = useState(settings.current.mute)
  const [reduced, setReduced] = useState(settings.current.reduce)
  const [systemReduced, setSystemReduced] = useState(() => matchMedia(motionQuery).matches)
  const [phase, setPhase] = useState<'loading' | 'preparing' | 'entering' | 'walking' | 'playing' | 'finished' | 'review' | 'practice' | 'failed'>('loading')
  const [movement, setMovement] = useState(() => readSetting(movementKey) === 'drag' ? 'drag' : 'swipe')
  const [inHall, setInHall] = useState(false)
  const [showWalkGuide, setShowWalkGuide] = useState(false)
  const [paused, setPaused] = useState(false)
  const [timingCue, setTimingCue] = useState<TimingCue>('closed')
  const [guide, setGuide] = useState<ReceiverGuide>({ inPosition: false })
  const [rally, setRally] = useState<RallyState>()
  const [review, setReview] = useState<MatchReview>()
  const [lastHighlight, setLastHighlight] = useState<MatchReview['highlight']>()
  const [activeReplay, setActiveReplay] = useState<ShotReplay>()
  const [matchRecord, setMatchRecord] = useState(readMatchRecord)
  const matchRecordRef = useRef(matchRecord)
  const [reviewRun, setReviewRun] = useState(0)
  const [reviewPlaying, setReviewPlaying] = useState(false)
  const [practice, setPractice] = useState<PracticeResult>()
  const [quest, setQuest] = useState(() => readGripQuest(readSetting(gripQuestKey)))
  const questRef = useRef(quest)
  const shownScore = phase === 'review' ? activeReplay?.incoming.score : rally?.score
  const rivalName = opponentNames[(phase === 'review' ? activeReplay?.incoming.opponent : rally?.opponent) ?? 'kiki']
  const upcoming = nextOpponent(rally)
  const reviewing = phase === 'review'
  const practicing = phase === 'practice'
  const canSwing = phase === 'playing' || (practicing && !practice)
  const timingWindow = timingCue !== 'closed'
  const walking = phase === 'walking'
  const missed = review?.miss
  const incoming = practicing ? missed?.incoming : rally?.phase === 'incoming' ? rally : undefined
  const receive = incoming?.receive
  const needsMove = incoming && !guide.inPosition && (practicing || !guidedReceive(incoming))
  const receiveHint = receive === undefined ? '' : `Đón cầu ở ${receiveLabels[receive]}`
  const moveHint = `${movement === 'swipe' ? 'Vuốt' : 'Kéo'} ${receive === 0 ? 'về giữa' : `sang ${receive === -1 ? 'trái' : 'phải'}`}`
  const openCorner = incoming && guide.showCorner ? oppositeSide(incoming.cover) : undefined
  const cornerHint = openCorner ? `Góc ${openCorner === 'left' ? 'trái' : 'phải'} trống` : ''
  const matchPoint = shownScore?.player === 3 && shownScore.opponent === 3
  const movementCue = needsMove ? `${receiveHint} · ${moveHint}` : ''
  const rallyNotice = rally?.phase === 'incoming' && rally.notice === 'wide' && needsMove
    ? `Sai vị trí · ${movementCue}` : rally && rallyMessage(rally)
  const tutorial = !practicing && incoming?.opponent === 'kiki' && incoming.feedNumber <= 3
  const showGesture = tutorial && incoming.feedNumber === 2
  const playCue = timingWindow ? (incoming && openingServe(incoming) ? 'Chạm để đánh' : 'Chạm!')
    : tutorial ? (guide.positionLesson === 'confirm' ? '' : needsMove ? moveHint : cornerHint)
      : rallyNotice || movementCue || (matchPoint && incoming?.stroke === 1 ? '3–3 · Điểm quyết định' : '')


  useEffect(() => {
    let mounted = true
    const surface = canvas.current!
    import('./court').then(async ({ mountCourt }) => {
      if (!mounted) return
      const game = mountCourt(surface, {
        onRally: setRally,
        onTimingWindow: setTimingCue,
        onGuide: setGuide,
        onHall: setInHall,
        onEntered: () => setPhase('playing'),
        onPaused: (value) => {
          courtGesture.current = null
          gesture.current = null
          setPaused(value)
        },
        onFinish: (result) => {
          setReview(result)
          if (result.highlight) setLastHighlight(result.highlight)
          const next = keepMatchRecord(matchRecordRef.current, result.score, result.opponent)
          matchRecordRef.current = next
          setMatchRecord(next)
          updateQuest(finishGripMatch(questRef.current, result.corners))
          setPhase('finished')
        },
        onReplayEnd: () => setReviewPlaying(false),
        onPracticeEnd: setPractice,
      })
      controller.current = game
      game.setMuted(settings.current.mute)
      game.setReducedMotion(settings.current.reduce)
      await game.ready
      if (mounted) {
        if (questRef.current.status === 'equipped') game.setGripColor(lilacGrip)
        setShowWalkGuide(!sawWalkGuide.current)
        if (!sawWalkGuide.current) {
          sawWalkGuide.current = true
          saveSetting(walkGuideKey, 'true')
        }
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
    if (phase === 'playing' || phase === 'practice') leftButton.current?.focus({ preventScroll: true })
    if (phase === 'review') trainButton.current?.focus({ preventScroll: true })
    if (phase === 'finished') resultButton.current?.focus({ preventScroll: true })
  }, [phase])

  useEffect(() => {
    if (practicing && practice) rematchButton.current?.focus({ preventScroll: true })
  }, [practicing, practice])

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
      gesture.current = null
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
      if (!event.repeat) controller.current?.stepReceiver(event.code === 'ArrowLeft' ? -1 : 1)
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
    setPractice(undefined)
    setActiveReplay(undefined)
    setReviewPlaying(false)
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

  function playReplay(replay: ShotReplay) {
    setActiveReplay(replay)
    setReviewRun((run) => run + 1)
    setReviewPlaying(true)
    setPhase('review')
    controller.current?.viewReplay(replay)
  }

  function practiceMiss() {
    if (!review?.miss) return
    setPractice(undefined)
    setTimingCue('closed')
    setPhase('practice')
    controller.current?.practiceMiss(review.miss)
  }

  function closeTraining() {
    controller.current?.closeTraining()
    setReviewPlaying(false)
    setPhase('finished')
  }

  function returnToHall() {
    setShowWalkGuide(false)
    controller.current?.returnToHall()
    setPhase('walking')
  }

  function beginLobbyGesture(event: PointerEvent<HTMLCanvasElement>) {
    if (!walking || !event.isPrimary || event.button !== 0) return
    event.preventDefault()
    const { pointerId: id, clientX: x, clientY: y } = event
    gesture.current = { id, x, y, lastX: x, lastY: y, dragged: false }
    event.currentTarget.setPointerCapture(id)
  }

  function moveLobbyGesture(event: PointerEvent<HTMLCanvasElement>) {
    const active = gesture.current
    if (!active || active.id !== event.pointerId) return
    if (!active.dragged && Math.hypot(event.clientX - active.x, event.clientY - active.y) < 8) return
    active.dragged = true
    controller.current?.rotateLobby(event.clientX - active.lastX, event.clientY - active.lastY)
    active.lastX = event.clientX
    active.lastY = event.clientY
  }

  function endLobbyGesture(event: PointerEvent<HTMLCanvasElement>) {
    const active = gesture.current
    if (!active || active.id !== event.pointerId) return
    gesture.current = null
    if (active.dragged || Math.hypot(event.clientX - active.x, event.clientY - active.y) >= 8) return
    const bounds = event.currentTarget.getBoundingClientRect()
    controller.current?.tapLobby((event.clientX - bounds.left) / bounds.width, (event.clientY - bounds.top) / bounds.height)
  }

  function cancelLobbyGesture(event: PointerEvent<HTMLCanvasElement>) {
    if (gesture.current?.id === event.pointerId) gesture.current = null
  }

  function beginCourtGesture(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0 || courtGesture.current) return
    const { clientX: x, clientY: y, pointerId: id } = event
    courtGesture.current = { id, x, y, lastX: x, moved: false, horizontal: false }
    event.currentTarget.setPointerCapture(id)
  }

  function moveCourtGesture(event: PointerEvent<HTMLDivElement>) {
    const active = courtGesture.current
    if (!active || active.id !== event.pointerId) return
    const dx = event.clientX - active.x
    const dy = event.clientY - active.y
    if (!active.moved && Math.hypot(dx, dy) >= 12) {
      active.moved = true
      active.horizontal = Math.abs(dx) > Math.abs(dy)
    }
    if (active.horizontal && movement === 'drag') {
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
    if (active.moved) {
      if (active.horizontal && movement === 'swipe' && Math.abs(dx) >= 24) {
        controller.current?.stepReceiver(dx < 0 ? -1 : 1)
      }
      return
    }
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
        {(phase === 'playing' || phase === 'finished' || reviewing || practicing) && <div className="score" data-match-point={matchPoint}>
          <span>ZINNIA</span>
          <output aria-label={`Tỉ số Zinnia và ${rivalName}`} aria-live="polite">{shownScore?.player ?? 0}–{shownScore?.opponent ?? 0}</output>
          <span>{rivalName.toUpperCase()}</span>
        </div>}
      </header>

      <section className="arena" aria-label={walking ? 'Nhà thi đấu 3D' : 'Sân cầu lông 3D'}>
        <canvas ref={canvas} aria-hidden="true" onPointerDown={beginLobbyGesture} onPointerMove={moveLobbyGesture}
          onPointerUp={endLobbyGesture} onPointerCancel={cancelLobbyGesture} onLostPointerCapture={cancelLobbyGesture} />
        {phase === 'playing' && rally?.opponent === 'bruno' && <div className="arena-header">
          <span className="counter">Cú <b>{rally.stroke}</b> / {brunoStrokeLimit}</span>
        </div>}
        {walking && (
          <div className="lobby">
            <div className="lobby-heading">
              <h2>CLB Cầu lông Khu phố</h2>
              {showWalkGuide && !inHall && <p role="status">Chạm cửa để vào. Chạm lối đi để dạo, kéo để xoay.</p>}
            </div>
            <div className="lobby-zoom" aria-label="Thu phóng camera">
              <button className="view-button" type="button" aria-label="Thu nhỏ" onClick={() => controller.current?.zoomLobby(190)}>−</button>
              <button className="view-button" type="button" aria-label="Phóng to" onClick={() => controller.current?.zoomLobby(-190)}>+</button>
            </div>
            <div className="lobby-controls">
              <div className="view-controls">
                <button className="view-button" type="button" onClick={() => controller.current?.resetLobbyCamera()}>Sau lưng</button>
                {inHall && <button ref={enterButton} className="primary" type="button" onClick={() => start('kiki', true)}>Vào sân</button>}
              </div>
            </div>
          </div>
        )}
        {phase === 'playing' && <div className="lesson-cue" role="status">
          {playCue && <span className={`lesson-timing${timingWindow ? ' timing-open' : ''}${timingCue === 'precise' ? ' precision-open' : ''}`}>
            {playCue}
          </span>}
          {showGesture && <span className="receive-gesture" data-visible={guide.positionLesson === 'move'} aria-hidden="true">☝</span>}
        </div>}
        {reviewing && activeReplay && <ShotReview replay={activeReplay} playing={reviewPlaying} paused={paused} run={reviewRun} />}
        {practicing && <div className="shot-review practice-review" role="status">
          <h2>{missed ? practiceLabel(missed) : 'Luyện cú đánh'}</h2>
          {practice && missed ? <PracticeFeedback result={practice} receive={missed.incoming.receive} />
            : <span className={`lesson-timing${timingWindow ? ' timing-open' : ''}${timingCue === 'precise' ? ' precision-open' : ''}`}>
              {movementCue || (timingWindow ? 'Chạm!' : 'Chạm khi vòng sáng')}
            </span>}
        </div>}
        {canSwing && <p id="receive-controls" className="visually-hidden">
          Dùng mũi tên trái hoặc phải để đổi vị trí. Khi tới tầm, chọn nút đánh vào góc muốn nhắm.
        </p>}
        {canSwing && <div className="tap-zones" onPointerDown={beginCourtGesture} onPointerMove={moveCourtGesture}
          onPointerUp={endCourtGesture} onPointerCancel={cancelCourtGesture} onLostPointerCapture={cancelCourtGesture}>
          {(['left', 'right'] as const).map((side) => (
            <button key={side} ref={side === 'left' ? leftButton : undefined} className="tap-zone" type="button"
              aria-label={side === 'left' ? 'Đánh góc trái' : 'Đánh góc phải'} aria-describedby="receive-controls"
              onClick={(event) => {
                if (event.detail === 0) controller.current?.swing(side)
              }}>
              <span className="tap-label">Đánh <span aria-hidden="true">{side === 'left' ? '↖' : '↗'}</span></span>
            </button>
          ))}
        </div>}
        {(reviewing || (practicing && practice)) && <div className="training-actions">
          {practicing && practice && <button className="primary" ref={rematchButton}
            type="button" onClick={() => start(rally?.opponent)}>Đấu lại với {rivalName}</button>}
          {reviewing && activeReplay && 'drop' in activeReplay &&
            <button className="primary" ref={trainButton} type="button" onClick={practiceMiss}>{practiceLabel(activeReplay)}</button>}
          <div>
            {!reviewPlaying && activeReplay && <button className="view-button" type="button"
              onClick={() => playReplay(activeReplay)}>Phát lại</button>}
            <button className="view-button" ref={reviewing && activeReplay && 'winner' in activeReplay ? trainButton : undefined}
              type="button" onClick={closeTraining}>Về kết quả</button>
            {practicing && <button className="view-button" type="button" onClick={practiceMiss}>Luyện thêm</button>}
            {reviewing && <button className="view-button" type="button"
              onClick={() => start(rally?.opponent)}>Đấu lại với {rivalName}</button>}
          </div>
        </div>}
        {practicing && !practice && <button className="view-button training-exit" type="button"
          onClick={closeTraining}>Về kết quả</button>}
        {(phase === 'loading' || phase === 'preparing' || phase === 'failed' || phase === 'finished') && (
          <div className="overlay">
            <div className={`panel${phase === 'finished' ? ' results' : ''}`}>
              {phase === 'finished' && rally ? (
                <>
                  <div className="result-summary">
                    <h2>{rally.score.player === winningScore ? 'Zinnia thắng!' : `${rivalName} thắng!`}</h2>
                    <p className="total">{rally.score.player}–{rally.score.opponent}</p>
                    {matchRecord && <p className="record">Trận tốt nhất <b>{matchRecord.player}–{matchRecord.opponent} · {opponentNames[matchRecord.rival]}</b></p>}
                    {missed && <p className="miss-reason"><MissFeedback replay={missed} /></p>}
                    {quest.status !== 'available' && review && <p className="record">
                      Nhiệm vụ hai góc <b>{cornerProgress(review.corners)}</b>
                    </p>}
                  </div>
                  <div className="result-actions">
                    {upcoming && <button className="primary" ref={resultButton} onClick={() => start(upcoming)}>
                      Đối thủ tiếp theo <span aria-hidden="true">→</span>
                    </button>}
                    {missed && <button className={upcoming ? 'mode-back' : 'primary'}
                      ref={upcoming ? undefined : resultButton} onClick={practiceMiss}>{practiceLabel(missed)}</button>}
                    <button className={upcoming || missed ? 'mode-back' : 'primary'}
                      ref={upcoming || missed ? undefined : resultButton}
                      onClick={() => start(rally.opponent)}>Đấu lại với {rivalName}</button>
                    {missed && <button className="mode-back" onClick={() => playReplay(missed)}>Xem cú hụt</button>}
                    {quest.status === 'ready' && <button className="mode-back" onClick={() => updateQuest(acceptOrEquip(quest))}>Gắn cán tím</button>}
                    {lastHighlight && <button className="mode-back" onClick={() => playReplay(lastHighlight)}>Xem pha hay</button>}
                    <button className="mode-back" onClick={returnToHall}>Về nhà thi đấu</button>
                  </div>
                </>
              ) : phase === 'failed' ? (
                <p role="alert">Sân 3D không tải được. Hãy kiểm tra WebGL rồi tải lại trang.</p>
              ) : (
                <h2 role="status">{phase === 'preparing' ? 'Đang chuẩn bị sân…' : 'Đang mở nhà thi đấu…'}</h2>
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
