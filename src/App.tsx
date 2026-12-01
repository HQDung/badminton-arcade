import { useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { makeFeeds, summarize } from './game'
import type { Shot, Side } from './game'
import { smashLabel } from './highlight'
import type { Smash } from './highlight'
import type { GameController, ShotFeedback, TimingCue } from './court'
import { courts, isBrokenTarget, isGoldTarget, makeTargetFeeds, targetLabel, targetMedal } from './targets'
import type { GameMode, TargetOutcome } from './targets'
import type { CourtLabels, LobbyAction, LobbyView } from './lobby'

const arcadeFeeds = makeFeeds(73129)
const rounds = { arcade: arcadeFeeds, targets: makeTargetFeeds(arcadeFeeds) }
const labels = { early: 'Sớm', late: 'Muộn', hit: 'Đúng nhịp', miss: 'Bỏ lỡ' }
const recordKey = 'badminton-arcade.personal-best'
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

function readRecord() {
  const value = readSetting(recordKey)
  if (value === null) return null
  const score = Number(value)
  return Number.isInteger(score) && score >= 0 && score <= arcadeFeeds.length * 120 ? score : null
}

export function App() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const controller = useRef<GameController | null>(null)
  const gesture = useRef<{ id: number; x: number; y: number; lastX: number; lastY: number; dragged: boolean } | null>(null)
  const board = useRef<HTMLDialogElement>(null)
  const boardTrigger = useRef<HTMLButtonElement>(null)
  const leftButton = useRef<HTMLButtonElement>(null)
  const retryButton = useRef<HTMLButtonElement>(null)
  const sawWalkGuide = useRef(readSetting(walkGuideKey) === 'true')
  const bestScore = useRef(readRecord())
  const settings = useRef({
    mute: readSetting('badminton-arcade.mute') === 'true',
    reduce: readSetting('badminton-arcade.reduce-motion') === 'true' || matchMedia(motionQuery).matches,
  })
  const [muted, setMuted] = useState(settings.current.mute)
  const [reduced, setReduced] = useState(settings.current.reduce)
  const [systemReduced, setSystemReduced] = useState(() => matchMedia(motionQuery).matches)
  const [mode, setMode] = useState<GameMode>('arcade')
  const [phase, setPhase] = useState<'loading' | 'ready' | 'playing' | 'finished' | 'failed'>('loading')
  const [lobbyView, setLobbyView] = useState<LobbyView>('overview')
  const [courtLabels, setCourtLabels] = useState<CourtLabels>([])
  const [nearby, setNearby] = useState<LobbyAction>()
  const [showRecords, setShowRecords] = useState(false)
  const [departing, setDeparting] = useState<GameMode>()
  const [showWalkGuide, setShowWalkGuide] = useState(false)
  const [index, setIndex] = useState(0)
  const [timingCue, setTimingCue] = useState<TimingCue>('closed')
  const [shots, setShots] = useState<Shot[]>([])
  const [targetOutcomes, setTargetOutcomes] = useState<TargetOutcome[]>([])
  const [highlight, setHighlight] = useState<Smash>()
  const [feedback, setFeedback] = useState<ShotFeedback>()
  const [record, setRecord] = useState({ score: bestScore.current ?? 0, improved: false })
  const targetMode = mode === 'targets'
  const feeds = rounds[mode]
  const lesson = feeds[index].lessonWindow !== undefined
  const bonusChoice = lesson && index === 2
  const goldTarget = targetMode && isGoldTarget(index)
  const timingWindow = timingCue !== 'closed'
  const direction = feeds[index].target === 'left' ? 'TRÁI' : 'PHẢI'
  const broken = targetOutcomes.filter(isBrokenTarget).length
  const bonus = targetOutcomes.includes('bonus')
  const score = shots.reduce((total, shot) => total + shot.points, 0)
  const shot = shots[index]
  const summary = phase === 'finished' && !targetMode ? summarize(feeds, shots) : undefined
  const medal = phase === 'finished' && targetMode ? targetMedal(broken) : undefined
  const nearbyCourt = courts.find(({ mode }) => mode === nearby)
  const walking = phase === 'ready' && lobbyView === 'walk'
  const departingCourt = courts.find(({ mode }) => mode === departing)

  useEffect(() => {
    let mounted = true
    const surface = canvas.current!
    import('./court').then(async ({ mountCourt }) => {
      if (!mounted) return
      const game = mountCourt(surface, rounds, {
        onFeed: setIndex,
        onTimingWindow: setTimingCue,
        onHighlight: setHighlight,
        onGate: setNearby,
        onCourtLabels: setCourtLabels,
        onDepart: setDeparting,
        onEnter: start,
        onShot: (result, details) => {
          setShots((previous) => [...previous, result])
          const { target } = details
          if (target) setTargetOutcomes((previous) => [...previous, target])
          setFeedback(details)
        },
        onFinish: (score, finishedMode) => {
          setPhase('finished')
          if (finishedMode === 'targets') return
          const previous = Math.max(bestScore.current ?? -1, readRecord() ?? -1)
          const next = Math.max(previous, score)
          if (score > previous) saveSetting(recordKey, String(next))
          bestScore.current = next
          setRecord({ score: next, improved: score > Math.max(previous, 0) })
        },
      })
      controller.current = game
      game.setMuted(settings.current.mute)
      game.setReducedMotion(settings.current.reduce)
      await game.ready
      if (mounted) setPhase('ready')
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
    if (phase === 'finished') retryButton.current?.focus({ preventScroll: true })
  }, [phase])

  useEffect(() => {
    if (!walking || showRecords) return
    const surface = canvas.current!
    function keyDown(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      if (event.code === 'KeyE') {
        if (!event.repeat) boardTrigger.current?.click()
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
  }, [walking, showRecords])

  function start(nextMode: GameMode) {
    setMode(nextMode)
    setShots([])
    setTargetOutcomes([])
    setHighlight(undefined)
    setFeedback(undefined)
    setIndex(0)
    setTimingCue('closed')
    setDeparting(undefined)
    controller.current?.start(nextMode)
    setPhase('playing')
  }

  function changeCourt() {
    setLobbyView('overview')
    setNearby(undefined)
    setShowWalkGuide(false)
    controller.current?.returnToLobby()
    setPhase('ready')
  }

  function toggleLobbyView() {
    const next = lobbyView === 'overview' ? 'walk' : 'overview'
    if (next === 'walk' && !sawWalkGuide.current) {
      sawWalkGuide.current = true
      saveSetting(walkGuideKey, 'true')
      setShowWalkGuide(true)
    } else {
      setShowWalkGuide(false)
    }
    controller.current?.setLobbyView(next)
    setLobbyView(next)
  }

  function openNearby() {
    if (nearby === 'records') {
      controller.current?.stopLobbyWalk()
      bestScore.current = Math.max(bestScore.current ?? -1, readRecord() ?? -1)
      setShowRecords(true)
      board.current?.showModal()
    } else if (nearby) {
      start(nearby)
    }
  }

  function beginLobbyGesture(event: PointerEvent<HTMLCanvasElement>) {
    if (phase !== 'ready' || departing || !event.isPrimary || event.button !== 0) return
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
    if (walking) controller.current?.rotateLobby(event.clientX - active.lastX, event.clientY - active.lastY)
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

  function press(side: Side, event: PointerEvent<HTMLButtonElement>) {
    if (event.isPrimary && event.button === 0) controller.current?.swing(side, event.timeStamp)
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
    <main className="arcade" data-reduced={reduced} data-lobby={phase === 'ready'}>
      <header className="masthead">
        <div className="brand">
          <span className="brand-icon" aria-hidden="true"><i /><i /><i /></span>
          <div><h1>BADMINTON</h1><span className="subtitle">ARCADE</span></div>
        </div>
        {(phase === 'playing' || phase === 'finished') && <div className="score">
          <span>{targetMode ? 'BIA VỠ' : 'ĐIỂM'}{targetMode && bonus && <small>+1 thưởng</small>}</span>
          <output aria-live="off">{targetMode ? `${broken}/${feeds.length}` : score.toString().padStart(3, '0')}</output>
        </div>}
      </header>

      <section className="arena" aria-label={phase === 'ready' ? 'Nhà thi đấu 3D' : 'Sân cầu lông 3D'}>
        <canvas ref={canvas} aria-hidden="true" onPointerDown={beginLobbyGesture} onPointerMove={moveLobbyGesture}
          onPointerUp={endLobbyGesture} onPointerCancel={cancelLobbyGesture} onLostPointerCapture={cancelLobbyGesture} />
        {highlight && <div className="highlight-light" aria-hidden="true" />}
        {(phase === 'playing' || phase === 'finished') && <div className="arena-header">
          <span className="counter">QUẢ <b>{String(index + 1).padStart(2, '0')}</b> / {feeds.length}</span>
          <ol className="progress" aria-label="Kết quả từng quả">
            {feeds.map((feed, position) => {
              const outcome = targetOutcomes[position]
              const timing = shots[position]?.timing
              const state = outcome ?? timing ?? (position === index ? 'current' : '')
              const special = targetMode && isGoldTarget(position)
              const label = outcome ? targetLabel[outcome] : timing ? labels[timing] : 'đang chờ'
              return <li key={feed.start} className={`${state}${special ? ' gold-slot' : ''}`}
                aria-label={`Quả ${position + 1}${special ? ', bia vàng' : ''}: ${label}`} />
            })}
          </ol>
        </div>}
        {phase === 'ready' && (
          <div className="lobby">
            <div className="lobby-heading">
              <h2>Nhà thi đấu</h2>
              {lobbyView === 'overview' && <p role="status">
                {departingCourt ? `Đang đến sân ${departingCourt.name}…` : 'Chạm một sân để chơi'}
              </p>}
              {lobbyView === 'walk' && showWalkGuide && <p role="status">Bạn đang ở sân trước: chạm sàn hoặc dùng WASD / phím mũi tên để đi qua mái hiên, cửa vào sảnh. Kéo để xoay. Nút «Đi tới Phá bia» tự dẫn đường.</p>}
            </div>
            {lobbyView === 'overview' && courtLabels.map(({ mode, x, y }) => (
              <button key={mode} className="court-label" data-mode={mode} type="button" disabled={Boolean(departing)}
                style={{ left: `${x * 100}%`, top: `${y * 100}%` }} onClick={() => controller.current?.chooseCourt(mode)}>
                {courts.find((court) => court.mode === mode)?.name}
              </button>
            ))}
            <div className="lobby-controls">
              {walking && nearby && (
                <div className="gate-action" key={nearby}>
                  <strong>{nearbyCourt?.name ?? 'Bảng thành tích'}</strong>
                  <button ref={boardTrigger} type="button" className="primary" onClick={openNearby}>
                    {nearby === 'records' ? 'Mở bảng' : 'Vào sân'}
                  </button>
                </div>
              )}
              {walking && <div className="lobby-zoom" aria-label="Thu phóng camera">
                <button className="view-button" type="button" aria-label="Thu nhỏ" onClick={() => controller.current?.zoomLobby(190)}>−</button>
                <button className="view-button" type="button" aria-label="Phóng to" onClick={() => controller.current?.zoomLobby(-190)}>+</button>
              </div>}
              <div className="view-controls">
                {walking && nearby !== 'targets' && <button className="view-button" type="button"
                  onClick={() => controller.current?.walkLobbyTo('targets')}>
                  Đi tới Phá bia
                </button>}
                {walking && <button className="view-button" type="button" onClick={() => controller.current?.resetLobbyCamera()}>
                  Sau lưng
                </button>}
                <button className="view-button" type="button" onClick={toggleLobbyView} disabled={Boolean(departing)}>
                  {walking ? 'Xem toàn sân' : 'Đi dạo'}
                </button>
              </div>
            </div>
          </div>
        )}
        {phase === 'ready' && <dialog ref={board} className="records-dialog" aria-labelledby="records-title"
          onClose={() => { setShowRecords(false); boardTrigger.current?.focus() }}>
          <h2 id="records-title">Bảng thành tích</h2>
          <p>Đập cầu · Kỷ lục cá nhân</p>
          <p className="total">{(bestScore.current ?? -1) >= 0 ? <>{bestScore.current} <span>điểm</span></> : <span>Chưa có kỷ lục</span>}</p>
          <form method="dialog"><button type="submit" className="primary">Đóng</button></form>
        </dialog>}
        {phase === 'playing' && (
          <>
            {highlight
              ? <div className="target highlight-badge" role="status">Hoàn hảo · {smashLabel[highlight]}</div>
              : lesson ? <div className="lesson-cue">
                <span className={`lesson-timing${timingWindow ? ' timing-open' : ''}${timingCue === 'precise' ? ' precision-open' : ''}`}>
                  {bonusChoice
                    ? timingCue === 'precise' ? 'CÚ CHUẨN' : timingWindow ? 'ĐÚNG NHỊP' : 'CHỌN GÓC'
                    : `${timingWindow ? 'CHẠM' : 'BIA'} ${direction}`}
                </span>
                {bonusChoice ? <p className="lesson-choices"><span>Trái · An toàn</span><span>Phải · Chuẩn +1 thưởng</span></p>
                  : <p>Chạm khi vòng đón sáng</p>}
              </div>
              : <div className={`target${timingWindow ? ' timing-open' : ''}${goldTarget ? ' gold-target' : ''}`}>
                {targetMode ? `${goldTarget ? 'BIA VÀNG' : 'BIA'} · ${timingWindow ? 'CHẠM ' : ''}${direction}`
                  : `${timingWindow ? 'CHẠM' : 'GÓC'} ${direction}`}
              </div>}
            <div className="tap-zones">
              {(['left', 'right'] as const).map((side) => (
                <button key={side} ref={side === 'left' ? leftButton : undefined} className="tap-zone" aria-disabled={Boolean(highlight)}
                  onPointerDown={(event) => press(side, event)}
                  onClick={(event) => {
                    if (event.detail === 0) controller.current?.swing(side)
                  }}>
                  <span className="tap-label"><span aria-hidden="true">{side === 'left' ? '↖' : '↗'}</span>
                    {side === 'left' ? 'TRÁI' : 'PHẢI'}</span>
                </button>
              ))}
            </div>
          </>
        )}
        <div className="feedback" aria-live="polite" aria-atomic="true">
          {phase === 'playing' && shot && feedback && !highlight && (
            <div key={index} className={`shot ${feedback.target ?? shot.timing}${feedback.perfect && !feedback.target ? ' perfect' : ''}${goldTarget && feedback.target === 'broken' ? ' gold-break' : ''}`}
              style={{ left: `${feedback.x * 100}%`, top: `${feedback.y * 100}%` }}>
              <strong>{feedback.target ? targetLabel[feedback.target] : labels[shot.timing]}</strong>
              {feedback.target === 'graze' && <span>{bonusChoice ? 'Bia thưởng cần cú chuẩn' : 'Bia vàng cần cú hoàn hảo'}</span>}
              {feedback.target === 'broken' && <span>{lesson ? `${feedback.perfect ? 'Cú chuẩn' : 'Cú thường'} · +1 bia`
                : goldTarget ? 'Bia vàng · +1 bia' : '+1 bia'}</span>}
              {feedback.target === 'bonus' && <span>+1 bia · +1 thưởng</span>}
              {!feedback.target && shot.timing === 'hit' && (
                <>
                  <span>{shot.side === feeds[index].target ? 'Đúng góc · ' : ''}+{shot.points}</span>
                  {(feedback.perfect || feedback.streak > 1) && (
                    <span className="bonus">{[feedback.perfect ? 'Hoàn hảo' : '', feedback.streak > 1
                      ? `${feedback.streak} liên tiếp` : ''].filter(Boolean).join(' · ')}</span>
                  )}
                </>
              )}
            </div>
          )}
        </div>
        {phase !== 'ready' && phase !== 'playing' && (
          <div className="overlay">
            <div className={`panel${phase === 'finished' ? ' results' : ''}`}>
              {summary ? (
                <>
                  <h2>Hết lượt</h2>
                  <p className="total">{score} <span>điểm</span></p>
                  <p className="record">{record.improved ? 'Kỷ lục mới' : 'Kỷ lục cá nhân'} <b>{record.score}</b></p>
                  <p className="round-stats">
                    <span><b>{summary.hits}/{feeds.length}</b> Trúng</span>
                    <span><b>{summary.corners}</b> Đúng góc</span>
                    <span><b>{summary.perfect}</b> Hoàn hảo</span>
                  </p>
                  <p className="round-note">{summary.note}</p>
                  <button className="primary" ref={retryButton} onClick={() => start(mode)}>Thử lại <span aria-hidden="true">↻</span></button>
                  <button className="mode-back" onClick={changeCourt}>Đổi sân</button>
                </>
              ) : medal ? (
                <>
                  <h2>Hết lượt Phá bia</h2>
                  <p className="total">{broken}/{feeds.length} <span>bia vỡ</span></p>
                  {bonus && <p className="record"><b>+1 thưởng</b></p>}
                  <p className="record">{medal.medal ? <>Huy chương <b>{medal.medal}</b></> : 'Chưa có huy chương'}</p>
                  <p className="round-note">{medal.next ? `Còn ${medal.needed} bia để đạt huy chương ${medal.next}.` : 'Đã đạt huy chương cao nhất.'}</p>
                  <button className="primary" ref={retryButton} onClick={() => start(mode)}>Thử lại <span aria-hidden="true">↻</span></button>
                  <button className="mode-back" onClick={changeCourt}>Đổi sân</button>
                </>
              ) : phase === 'failed' ? (
                <p role="alert">Sân 3D không tải được. Hãy kiểm tra WebGL rồi tải lại trang.</p>
              ) : (
                <h2 role="status">Đang mở nhà thi đấu…</h2>
              )}
            </div>
          </div>
        )}
      </section>
      <footer className="settings" aria-label="Cài đặt chơi">
        <button type="button" onClick={toggleAudio} aria-pressed={!muted}>Âm thanh <b>{muted ? 'Tắt' : 'Bật'}</b></button>
        <button type="button" onClick={toggleMotion} aria-pressed={!reduced} disabled={systemReduced}
          title={systemReduced ? 'Tắt theo cài đặt giảm chuyển động của thiết bị' : undefined}>
          Hiệu ứng camera <b>{reduced ? 'Tắt' : 'Bật'}</b>
        </button>
      </footer>
    </main>
  )
}
