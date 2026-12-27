// The mirrors that lead the light: a beam comes in at the side, and a tap turns a mirror over, until the light
// falls into the crystal ball. A lamp burns down meanwhile.
import type { Act, Part } from './show'

/** `/` or `\` */
export type Lean = 1 | -1
export type Mirror = { cell: number; lean: Lean; /** How it has to stand, for one on the way; null for one that only stands there. */ need: Lean | null; at: number }
export type Beams = Act & {
  clock: number
  part: Part
  mirrors: Mirror[]
  /** The row the light comes in at, from the left; where it has to leave: a side and the place along it. */ entry: number
  goal: { side: 'right' | 'top' | 'bottom'; at: number }
  since: number
  solvedAt: number
  /** Seconds the lamp has left, of how many; Infinity while learning. */ left: number
  long: number
  cursor: number
  keyed: boolean
  lost: number | null
  /** Where a cell is, -1 to 1 each way. */ spot(cell: number): [number, number]
}
export const size = 3
const step = 0.62, shine = 1.2
const spot = (cell: number): [number, number] => [(cell % size - 1) * step, (1 - Math.floor(cell / size)) * step]

/** The way of the light: every cell it crosses, and where it leaves the board. Rows count from the top. */
export function follow(entry: number, mirrors: Mirror[]): { cells: number[]; side: 'left' | 'right' | 'top' | 'bottom'; at: number } {
  let col = 0, row = entry, dx = 1, dy = 0
  const cells: number[] = []
  while (col >= 0 && col < size && row >= 0 && row < size && cells.length < 20) {
    const cell = row * size + col
    cells.push(cell)
    const m = mirrors.find((one) => one.cell === cell)
    // `/` sends a beam going right upwards.
    if (m) [dx, dy] = m.lean === 1 ? [-dy, -dx] : [dy, dx]
    col += dx
    row += dy
  }
  return col >= size ? { cells, side: 'right', at: row } : col < 0 ? { cells, side: 'left', at: row } : row < 0 ? { cells, side: 'top', at: col } : { cells, side: 'bottom', at: col }
}
export const traced = (act: Beams): number[] => follow(act.entry, act.mirrors).cells
export const lit = (act: Beams): boolean => { const way = follow(act.entry, act.mirrors); return way.side === act.goal.side && way.at === act.goal.at }

export function createBeams(seed = 1): Beams {
  let bulbs = 0, ease = 1, random = seed >>> 0, boards = 0
  const chance = () => { random = random * 1664525 + 1013904223 >>> 0; return random / 4294967296 }
  const pick = <T,>(all: readonly T[]) => all[Math.floor(chance() * all.length)]
  /** A way of light with `turns` mirrors on it, then each of them put wrong or right so that it is not lit yet. */
  function deal(turns: number, extra: number) {
    for (let tries = 0; ; tries++) {
      const entry = Math.floor(chance() * size), way: Mirror[] = []
      let col = 0, row = entry, dx = 1, dy = 0
      const seen = new Set<number>()
      while (col >= 0 && col < size && row >= 0 && row < size) {
        const cell = row * size + col
        if (seen.has(cell)) break
        seen.add(cell)
        if (way.length < turns && chance() < 0.55) {
          const lean = pick([1, -1] as const)
          way.push({ cell, lean, need: lean, at: -9 })
          ;[dx, dy] = lean === 1 ? [-dy, -dx] : [dy, dx]
        }
        col += dx
        row += dy
      }
      const out = col >= size ? { side: 'right' as const, at: row } : row < 0 ? { side: 'top' as const, at: col } : row >= size ? { side: 'bottom' as const, at: col } : null
      if (!out || way.length !== turns || seen.size < 2) continue
      const free = Array.from({ length: size * size }, (_, i) => i).filter((c) => !seen.has(c))
      for (let i = 0; i < extra && free.length; i++) way.push({ cell: free.splice(Math.floor(chance() * free.length), 1)[0], lean: pick([1, -1] as const), need: null, at: -9 })
      act.entry = entry
      act.goal = out
      act.mirrors = way
      for (const m of way) if (m.need !== null && chance() < 0.6) m.lean = -m.need as Lean
      if (lit(act)) way[0].lean = -way[0].lean as Lean
      if (!lit(act) || tries > 200) break
    }
    act.since = act.clock
    act.solvedAt = -1
    act.cursor = 0
    act.left = act.long
  }
  const next = () => {
    const turns = act.part === 'learn' ? (boards < 2 ? 1 : 2) : act.part === 'rush' ? (boards < 1 ? 2 : 3) : 3
    deal(turns, act.part === 'learn' ? 0 : act.part === 'rush' ? 1 : 2)
  }
  const turn = (i: number) => {
    const m = act.mirrors[i]
    if (!m || act.solvedAt >= 0) return
    m.lean = -m.lean as Lean
    m.at = act.clock
  }
  const act: Beams = {
    clock: 0, part: 'learn', mirrors: [], entry: 1, goal: { side: 'right', at: 0 }, since: 0, solvedAt: -1, left: Infinity, long: Infinity, cursor: 0, keyed: false, lost: null, spot,
    begin(part, easier, lit_) {
      Object.assign(act, { clock: 0, part, lost: null, keyed: false })
      bulbs = lit_
      ease = easier
      boards = part === 'learn' ? bulbs : 0
      act.long = part === 'learn' ? Infinity : (part === 'rush' ? 14 : 15) * ease
      next()
    },
    input({ kind, x, y = 0 }) {
      if (kind === 'key') {
        act.keyed = true
        if (!x && !y) turn(act.cursor)
        else act.cursor = (act.cursor + (x || -y) + act.mirrors.length) % act.mirrors.length
      } else if (kind === 'down') turn(act.mirrors.findIndex((m) => { const [a, b] = spot(m.cell); return Math.abs(x - a) < step / 2 && Math.abs(y - b) < step / 2 }))
    },
    step(seconds, tell) {
      act.clock += seconds
      if (act.solvedAt >= 0) {
        if (act.clock - act.solvedAt < shine) return
        if (act.part === 'breath') { act.solvedAt = Infinity; tell('won'); return }
        // While learning a board is a bulb; in the rush it is two.
        const worth = act.part === 'learn' ? 1 : 2
        boards++
        for (let i = 0; i < worth; i++) { bulbs++; tell('bulb') }
        if (bulbs !== 3 && bulbs !== 9) next()
        return
      }
      if (lit(act)) { act.solvedAt = act.clock; tell('good'); return }
      act.left -= seconds
      if (act.left <= 0) { act.lost = 0; act.left = Infinity; tell('miss') }
    },
  }
  next()
  return act
}
