export const size = 15
export const count = size * size
export function boardFor(history: number[]) {
  const board = new Uint8Array(count)
  history.forEach((p, i) => (board[p] = 1 + (i % 2)))
  return board
}
const lines = [
  [1, 0],
  [0, 1],
  [1, 1],
  [1, -1],
]
function step(p: number, dx: number, dy: number) {
  const x = (p % size) + dx,
    y = Math.floor(p / size) + dy
  return x < 0 || y < 0 || x >= size || y >= size ? -1 : y * size + x
}
export function winning(board: Uint8Array, p: number) {
  if (!board[p]) return []
  for (const [dx, dy] of lines) {
    const row = [p]
    for (const sign of [-1, 1]) {
      let q = p
      while (board[(q = step(q, dx * sign, dy * sign))] === board[p]) row.push(q)
    }
    if (row.length >= 5) return row
  }
  return []
}
export function validHistory(value: unknown): value is number[] {
  if (!Array.isArray(value) || value.length > count) return false
  const board = new Uint8Array(count)
  return value.every((p, i) => {
    if (!Number.isInteger(p) || p < 0 || p >= count || board[p]) return false
    board[p] = 1 + (i % 2)
    return i === value.length - 1 || !winning(board, p).length
  })
}
function potential(board: Uint8Array, p: number, color: number) {
  let score = 0
  for (const [dx, dy] of lines) {
    let n = 1,
      open = 0
    for (const sign of [-1, 1]) {
      let q = p
      while (board[(q = step(q, dx * sign, dy * sign))] === color) n++
      if (board[q] === 0) open++
    }
    if (n >= 5) return 1000000
    score += open * open * 10 ** (n - 1)
  }
  return score
}
function ranked(board: Uint8Array, color: number) {
  const moves = []
  for (let p = 0; p < count; p++) {
    if (board[p] || !lines.some(([x, y]) => board[step(p, x, y)] || board[step(p, -x, -y)])) continue
    const attack = potential(board, p, color),
      defense = potential(board, p, 3 - color)
    moves.push({ p, score: attack >= 1e6 ? 2e6 : attack + 0.95 * defense })
  }
  return moves.sort((a, b) => b.score - a.score)
}
export function choose(history: number[], level: string) {
  if (!history.length) return 112
  const board = boardFor(history),
    color = (history.length % 2) + 1
  const moves = ranked(board, color)
  if (!moves.length) return -1
  if (moves[0].score >= 950000) return moves[0].p
  if (level === 'Easy') return moves[Math.floor(Math.random() * moves.length)].p
  if (level === 'Hard') {
    const shortlist = moves.slice(0, 12)
    for (const m of shortlist) {
      board[m.p] = color
      m.score -= 0.8 * (ranked(board, 3 - color)[0]?.score ?? 0)
      board[m.p] = 0
    }
    return shortlist.sort((a, b) => b.score - a.score)[0].p
  }
  return moves[0].p
}
