import { useEffect, useRef, useState } from 'react'
import type { Appearance } from '../../../characterAppearance'
import type { Copy } from '../../../i18n'
import { CloseIcon } from '../../../icons'
import { makeClassroom } from '../rules/classroom'
import { stepClassroom } from '../rules/classroom.hot'
import { makeTouch } from '../rules/touch'
import { buildClassroomSet } from '../stage/classroomSet'
import { mountStage } from '../stage/stage'
import './phimTruong.css'

export type PhimTruongProps = {
  text: Copy
  reduced: boolean
  look?: Appearance
  onReward(xu: number): void
  onClose(): void
}

const contestants = 24
const afterRoundMs = 1500
// One sleep at least this long, then letting go: the helping hand has done its work.
const learntMs = 600
const spaceBar = -1

export default function PhimTruong({ text, reduced, look, onClose }: PhimTruongProps) {
  const pad = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const close = useRef(onClose)
  close.current = onClose
  const [learnt, setLearnt] = useState(false)
  // What the hand shows: press while he writes, let go when he listens.
  const [press, setPress] = useState(true)

  useEffect(() => {
    let stage: ReturnType<typeof mountStage>
    try {
      stage = mountStage(canvas.current!, reduced)
    } catch {
      close.current()
      return
    }
    const touch = makeTouch(false)
    const area = pad.current!
    let seed = Date.now()
    let round = makeClassroom(seed)
    let over = 0
    let slept = 0
    let pressing = true
    const show = () => stage.show((engine) => buildClassroomSet(engine, round, look))
    show()
    stage.onFrame((deltaMs) => {
      touch.tick(performance.now())
      if (!touch.held && slept >= learntMs) setLearnt(true)
      slept = touch.held ? slept + deltaMs : 0
      stepClassroom(round, deltaMs, touch.held)
      if ((round.watch.phase === 'away') !== pressing) setPress(pressing = !pressing)
      if (round.status === 'playing') return
      over += deltaMs
      if (over < afterRoundMs) return
      over = 0
      round = makeClassroom(++seed)
      touch.release()
      show()
    })

    const down = (event: PointerEvent) => {
      if ((event.target as Element).closest('button')) return
      touch.down(event.pointerId, event.clientX, event.clientY, event.timeStamp)
    }
    const up = (event: PointerEvent) => touch.up(event.pointerId)
    const letGo = () => touch.release()
    const keyDown = (event: KeyboardEvent) => {
      if (event.code === 'Escape' && !event.repeat) {
        event.preventDefault()
        close.current()
      } else if (event.code === 'Space') {
        event.preventDefault()
        if (!event.repeat) touch.down(spaceBar, 0, 0, event.timeStamp)
      }
    }
    const keyUp = (event: KeyboardEvent) => { if (event.code === 'Space') touch.up(spaceBar) }
    const noMenu = (event: Event) => event.preventDefault()
    area.addEventListener('pointerdown', down)
    area.addEventListener('contextmenu', noMenu)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', letGo)
    window.addEventListener('blur', letGo)
    window.addEventListener('keydown', keyDown)
    window.addEventListener('keyup', keyUp)
    document.addEventListener('visibilitychange', letGo)
    return () => {
      area.removeEventListener('pointerdown', down)
      area.removeEventListener('contextmenu', noMenu)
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
      <span className="film-set-left" role="img" aria-label={text.filmSet.left(contestants)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4a3 3 0 1 1 0 6 3 3 0 0 1 0-6Zm7 1.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM3 19c0-4 2.5-7 6-7s6 3 6 7H3Zm13.5 0c0-2.6-.8-4.8-2.200-6.3.5-.1 1-.2 1.7-.2 3 0 5 2.5 5 6.5h-4.500Z" /></svg>
        {contestants}
      </span>
      {!learnt && (
        <svg className="film-set-hand" data-press={press} viewBox="0 0 48 60" aria-hidden="true">
          <circle cx="19" cy="12" r="10" />
          <path d="M15 12a4 4 0 0 1 8 0v18l3-1a4 4 0 0 1 5 2 4 4 0 0 1 5 2c4 0 6 2 6 6v5c0 9-5 14-14 14-7 0-10-3-13-9l-7-13c-2-4 3-7 6-3l1 2V12Z" />
        </svg>
      )}
    </div>
  )
}
