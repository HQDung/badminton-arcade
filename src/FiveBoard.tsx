import { useEffect, useRef, useState } from 'react'
import { boardFor, count, size, validHistory, winning } from './five'
import { load, mapped, save, type Keys } from './controls'

export default function FiveBoard({ keys }: { keys: Keys }) {
  const [level, setLevel] = useState('')
  const [side, setSide] = useState(0)
  const [history, set] = useState<number[]>([])
  const [cursor, select] = useState(112)
  const [zoom, scale] = useState(1)
  const grid = useRef<HTMLDivElement>(null)
  const board = boardFor(history),
    last = history.at(-1) ?? -1,
    win = winning(board, last)
  const end = !!win.length || history.length === count,
    turn = history.length % 2
  const ai = level !== '' && level !== 'Practice' && turn !== side && !end
  const saved = load<unknown>('five.v1', [])
  function start(mode: string, moves: number[] = []) {
    setLevel(mode)
    set(moves)
    select(moves.at(-1) ?? 112)
    scale(1)
  }
  function place(p: number) {
    if (!ai && !end && !board[p]) {
      set([...history, p])
      select(p)
    }
  }
  const undoCount = level === 'Practice' || ai || (end && turn !== side) ? 1 : 2
  function undo() {
    if (history.length >= undoCount) set(history.slice(0, -undoCount))
  }
  useEffect(() => {
    if (level === 'Practice') save('five.v1', history)
    if (!ai) {
      grid.current?.focus({ preventScroll: true })
      return
    }
    const worker = new Worker(new URL('./five.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (e) => {
      if (e.data >= 0) {
        select(e.data)
        set([...history, e.data])
      }
    }
    worker.postMessage({ history, level })
    return () => worker.terminate()
  }, [history, ai, level])
  const fingers = useRef(new Map<number, { x: number; y: number }>())
  const drag = useRef({ distance: 0, zoom: 1, moved: false, x: 0, y: 0 })
  if (!level)
    return (
      <>
        <h2>Five in a Row</h2>
        <p>Black opens. Connect five or more stones in any direction.</p>
        <button onClick={() => start('Practice')}>Practice · both colors</button>
        {validHistory(saved) && saved.length > 0 && (
          <button onClick={() => start('Practice', saved)}>Resume practice</button>
        )}
        <h3>Vs computer</h3>
        <div>
          {['Black', 'White'].map((s, i) => (
            <button key={s} aria-pressed={side === i} onClick={() => setSide(i)}>
              {s}
            </button>
          ))}
        </div>
        <div>
          {['Easy', 'Normal', 'Hard'].map((l) => (
            <button key={l} onClick={() => start(l)}>
              {l}
            </button>
          ))}
        </div>
      </>
    )
  return (
    <>
      <strong aria-live="polite">
        {level} ·{' '}
        {win.length
          ? `${board[last] === 1 ? 'Black' : 'White'} wins!`
          : end
            ? 'Draw'
            : ai
              ? 'Thinking…'
              : `${turn ? 'White' : 'Black'} to play`}
      </strong>
      <div
        className="board-window"
        onPointerDown={(e) => {
          if (e.pointerType === 'mouse') return
          const f = fingers.current
          f.set(e.pointerId, { x: e.clientX, y: e.clientY })
          const [a, b] = [...f.values()]
          drag.current = {
            distance: b ? Math.hypot(a.x - b.x, a.y - b.y) : 0,
            zoom,
            moved: !!b,
            x: e.clientX,
            y: e.clientY,
          }
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          const f = fingers.current,
            d = drag.current,
            p = f.get(e.pointerId)
          if (!p) return
          const dx = p.x - e.clientX,
            dy = p.y - e.clientY
          p.x = e.clientX
          p.y = e.clientY
          const [a, b] = [...f.values()]
          if (b && d.distance)
            scale(Math.max(1, Math.min(3, (d.zoom * Math.hypot(a.x - b.x, a.y - b.y)) / d.distance)))
          else if (d.moved || Math.hypot(p.x - d.x, p.y - d.y) > 5) {
            d.moved = true
            e.currentTarget.scrollBy(dx, dy)
          }
        }}
        onPointerCancel={(e) => fingers.current.delete(e.pointerId)}
        onPointerUp={(e) => {
          if (!fingers.current.delete(e.pointerId) || drag.current.moved) return
          const r = grid.current!.getBoundingClientRect(),
            x = Math.floor(((e.clientX - r.left) * size) / r.width),
            y = Math.floor(((e.clientY - r.top) * size) / r.height)
          if (x >= 0 && x < size && y >= 0 && y < size) select(y * size + x)
        }}
      >
        <div
          ref={grid}
          className="five-grid"
          style={{ width: `${zoom * 100}%` }}
          tabIndex={0}
          role="application"
          aria-label={`Board, row ${1 + Math.floor(cursor / size)}, column ${1 + (cursor % size)}`}
          onKeyDown={(e) => {
            const code = mapped(keys, 'Board', e.code)
            if (!code) return
            e.preventDefault()
            const x = cursor % size
            if (code === 'Enter' && !e.repeat) place(cursor)
            if (code === 'KeyU' && !e.repeat) undo()
            const p =
              cursor +
              (code === 'ArrowUp'
                ? -size
                : code === 'ArrowDown'
                  ? size
                  : code === 'ArrowLeft' && x
                    ? -1
                    : code === 'ArrowRight' && x < size - 1
                      ? 1
                      : 0)
            if (p >= 0 && p < count) {
              select(p)
              grid.current?.children[p].scrollIntoView({ block: 'nearest', inline: 'nearest' })
            }
          }}
        >
          {Array.from(board, (stone, p) => (
            <span
              key={p}
              data-color={stone}
              data-cursor={cursor === p}
              data-win={win.includes(p)}
              data-last={last === p}
              aria-label={`${Math.floor(p / size) + 1},${(p % size) + 1} ${['empty', 'black', 'white'][stone]}`}
              onPointerEnter={(e) => {
                if (e.pointerType === 'mouse') select(p)
              }}
              onPointerUp={(e) => {
                if (e.pointerType === 'mouse' && e.button === 0) place(p)
              }}
            />
          ))}
        </div>
      </div>
      <div>
        <button disabled={ai || end || !!board[cursor]} onClick={() => place(cursor)}>
          Place
        </button>
        <button disabled={history.length < undoCount} onClick={undo}>
          Undo
        </button>
        <button onClick={() => scale(zoom === 1 ? 2 : 1)}>{zoom === 1 ? 'Zoom' : 'Fit board'}</button>
      </div>
      <div>
        <button onClick={() => start(level)}>Restart</button>
        <button onClick={() => setLevel('')}>Modes</button>
      </div>
    </>
  )
}
