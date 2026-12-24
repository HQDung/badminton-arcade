import { useEffect, useRef, useState } from 'react'
import type { Appearance } from '../../../characterAppearance'
import type { Copy } from '../../../i18n'
import { CloseIcon } from '../../../icons'
import { makeClassroom, type Classroom } from '../rules/classroom'
import { stepClassroom } from '../rules/classroom.hot'
import { makeMuseum, strikePose, type Museum } from '../rules/museum'
import { nearestStatue, stepMuseum } from '../rules/museum.hot'
import { afterPassage, afterRound, filmSetKey, isRound, readCleared, rewardFor, startShow, type RoundId } from '../rules/show'
import { makeTouch, type Pose } from '../rules/touch'
import { makeCues, passageSounds, type FilmSetSound } from '../sound'
import { buildClassroomSet } from '../stage/classroomSet'
import { buildMuseumSet } from '../stage/museumSet'
import { buildPassage, passageMs } from '../stage/passages'
import { mountStage } from '../stage/stage'
import './phimTruong.css'

export type PhimTruongProps = {
  text: Copy
  reduced: boolean
  look?: Appearance
  onReward(xu: number): void
  onSound(event: FilmSetSound | 'unlock'): void
  onClose(): void
}

const afterRoundMs = 1000
// A passage can be tapped away, but not by the tap that brought it on.
const skipAfterMs = 400
// One sleep at least this long, then letting go: the helping hand has done its work.
const learntMs = 600
const spaceBar = -1
const arrows: Record<string, Pose> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }
// What the helping hand shows: press, let go, or swipe this way.
type Hint = 'press' | 'lift' | Pose

function payFor(round: RoundId): number {
  let saved: string | null = null
  try { saved = localStorage.getItem(filmSetKey) } catch { /* storage may be blocked */ }
  const cleared = readCleared(saved)
  if (!cleared.includes(round)) {
    try { localStorage.setItem(filmSetKey, JSON.stringify([...cleared, round])) } catch { /* as above */ }
  }
  return rewardFor(round, cleared)
}

export default function PhimTruong({ text, reduced, look, onReward, onSound, onClose }: PhimTruongProps) {
  const pad = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const calls = useRef({ onReward, onSound, onClose })
  calls.current = { onReward, onSound, onClose }
  const [left, setLeft] = useState(() => startShow().left)
  const [hint, setHint] = useState<Hint | null>(null)

  useEffect(() => {
    let stage: ReturnType<typeof mountStage>
    try {
      stage = mountStage(canvas.current!, reduced)
    } catch {
      calls.current.onClose()
      return
    }
    const area = pad.current!
    const cue = makeCues((event) => calls.current.onSound(event))
    let seed = Date.now()
    let show = startShow()
    let touch = makeTouch(false)
    let classroom: Classroom | null = null
    let museum: Museum | null = null
    // Time in this passage, or since the round was decided.
    let elapsed = 0
    let sounded = 0
    let slept = 0
    let paid = false
    let skip = false
    let ended = false
    let shown: Hint | null = null
    const learnt = new Set<RoundId>()
    const showHint = (next: Hint | null) => { if (next !== shown) setHint(shown = next) }

    function enter() {
      const { scene, layers } = show
      touch.release()
      touch = makeTouch(scene === 'museum')
      elapsed = sounded = slept = 0
      paid = skip = false
      classroom = museum = null
      setLeft(show.left)
      if (scene === 'classroom') {
        const state = classroom = makeClassroom(seed++, layers)
        stage.show((engine) => buildClassroomSet(engine, state, look))
      } else if (scene === 'museum') {
        const state = museum = makeMuseum(seed++, layers)
        stage.show((engine) => buildMuseumSet(engine, state, look))
      } else stage.show((engine) => buildPassage(engine, scene, look))
      showHint(isRound(scene) && !learnt.has(scene) ? 'press' : null)
    }
    enter()

    function stepPassage(deltaMs: number) {
      const { scene } = show
      if (isRound(scene) || ended) return
      elapsed += deltaMs
      const sounds = passageSounds[scene]
      while (sounded < sounds.length && elapsed >= sounds[sounded][0]) calls.current.onSound(sounds[sounded++][1])
      if (!skip && elapsed < passageMs[scene]) return
      const next = afterPassage(show)
      if (next) {
        show = next
        enter()
      } else {
        ended = true
        calls.current.onClose()
      }
    }

    stage.onFrame((deltaMs) => {
      const state = classroom ?? museum
      if (!state) return stepPassage(deltaMs)
      touch.tick(performance.now())
      if (classroom) {
        if (!touch.held && slept >= learntMs) learnt.add('classroom')
        slept = touch.held ? slept + deltaMs : 0
        stepClassroom(classroom, deltaMs, touch.held)
        showHint(learnt.has('classroom') ? null : classroom.watch.phase === 'away' ? 'press' : 'lift')
      } else if (museum) {
        stepMuseum(museum, deltaMs, touch.held)
        const wanted = museum.statues[nearestStatue(museum)].pose
        if (museum.watch.phase === 'look' && museum.pose === wanted) learnt.add('museum')
        showHint(learnt.has('museum') ? null : museum.watch.phase === 'away' ? 'press' : wanted)
      }
      cue(show.round, state, deltaMs)
      if (state.status === 'playing') return
      // Paid at once, so that leaving during the cheers costs nothing.
      if (state.status === 'won' && !paid) {
        paid = true
        calls.current.onReward(payFor(show.round))
      }
      elapsed += deltaMs
      if (elapsed < afterRoundMs) return
      show = afterRound(show, state.status, state.disguise.layers)
      enter()
    })

    const press = (id: number, x: number, y: number, at: number) => {
      calls.current.onSound('unlock')
      if (isRound(show.scene)) touch.down(id, x, y, at)
      else if (elapsed >= skipAfterMs) skip = true
    }
    const down = (event: PointerEvent) => {
      if ((event.target as Element).closest('button')) return
      press(event.pointerId, event.clientX, event.clientY, event.timeStamp)
    }
    const move = (event: PointerEvent) => {
      const pose = touch.move(event.pointerId, event.clientX, event.clientY, event.timeStamp)
      if (pose && museum) strikePose(museum, pose)
    }
    const up = (event: PointerEvent) => touch.up(event.pointerId)
    const letGo = () => touch.release()
    const keyDown = (event: KeyboardEvent) => {
      if (event.code === 'Escape' && !event.repeat) {
        event.preventDefault()
        calls.current.onClose()
      } else if (event.code === 'Space') {
        if (event.target instanceof HTMLButtonElement) return
        event.preventDefault()
        if (!event.repeat) press(spaceBar, 0, 0, event.timeStamp)
      } else if (arrows[event.code]) {
        event.preventDefault()
        if (event.repeat || !museum) return
        touch.release()
        strikePose(museum, arrows[event.code])
      }
    }
    const keyUp = (event: KeyboardEvent) => { if (event.code === 'Space') touch.up(spaceBar) }
    const noMenu = (event: Event) => event.preventDefault()
    area.addEventListener('pointerdown', down)
    area.addEventListener('contextmenu', noMenu)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', letGo)
    window.addEventListener('blur', letGo)
    window.addEventListener('keydown', keyDown)
    window.addEventListener('keyup', keyUp)
    document.addEventListener('visibilitychange', letGo)
    return () => {
      area.removeEventListener('pointerdown', down)
      area.removeEventListener('contextmenu', noMenu)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', letGo)
      window.removeEventListener('blur', letGo)
      window.removeEventListener('keydown', keyDown)
      window.removeEventListener('keyup', keyUp)
      document.removeEventListener('visibilitychange', letGo)
      stage.dispose()
    }
  }, [reduced, look])

  return (
    <div className="film-set" ref={pad} role="application" aria-label={text.filmSet.game}>
      <canvas ref={canvas} aria-hidden="true" />
      <button type="button" className="film-set-close" aria-label={text.filmSet.close} onClick={onClose}><CloseIcon /></button>
      <span className="film-set-left" role="img" aria-label={text.filmSet.left(left)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4a3 3 0 1 1 0 6 3 3 0 0 1 0-6Zm7 1.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM3 19c0-4 2.5-7 6-7s6 3 6 7H3Zm13.5 0c0-2.6-.8-4.8-2.200-6.3.5-.1 1-.2 1.7-.2 3 0 5 2.5 5 6.5h-4.500Z" /></svg>
        {left}
      </span>
      {hint && (
        <svg className="film-set-hand" data-hint={hint} viewBox="0 0 48 60" aria-hidden="true">
          <circle cx="19" cy="12" r="10" />
          <path d="M15 12a4 4 0 0 1 8 0v18l3-1a4 4 0 0 1 5 2 4 4 0 0 1 5 2c4 0 6 2 6 6v5c0 9-5 14-14 14-7 0-10-3-13-9l-7-13c-2-4 3-7 6-3l1 2V12Z" />
        </svg>
      )}
    </div>
  )
}
