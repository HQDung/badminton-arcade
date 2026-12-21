export interface CatchPopup {
  pointLabels?: string[]
  active: boolean
  started: number
  x: number
  y: number
  text: string
  recordLabel: string
  color: string
  points: number
  displayPoints: number
  alpha: number
  offsetY: number
}
export type CatchPopupPool = [CatchPopup, CatchPopup, CatchPopup]

/** Mutates preallocated slots; renderer reads them without allocating per frame. */
export function updateCatchPopups(pool: CatchPopupPool, now: number, reduced: boolean): void {
  let stack = 0
  for (let i = 0; i < pool.length; i++) {
    const popup = pool[i]
    if (!popup.active) continue
    const age = Math.max(0, now - popup.started)
    if (age >= 900) { popup.active = false; continue }
    popup.displayPoints = reduced ? popup.points : Math.round(popup.points * Math.min(1, age / 400))
    popup.alpha = reduced ? 1 : 1 - age / 900
    popup.offsetY = -stack * 42 - (reduced ? 0 : 36 * age / 900)
    stack++
  }
}

export function drawCatchPopups(ctx: CanvasRenderingContext2D, pool: CatchPopupPool, now: number, reduced: boolean) {
  updateCatchPopups(pool, now, reduced)
  ctx.save()
  ctx.textAlign = 'right'
  ctx.font = 'bold 16px sans-serif'
  for (let i = 0; i < pool.length; i++) {
    const p = pool[i]
    if (!p.active) continue
    ctx.globalAlpha = p.alpha
    ctx.fillStyle = p.color
    ctx.fillText(p.text, p.x, p.y + p.offsetY)
    ctx.fillText(p.pointLabels?.[reduced ? 40 : Math.min(40, Math.floor((now - p.started) / 10))] ?? '', p.x, p.y + p.offsetY + 18)
    ctx.fillText(p.recordLabel, p.x, p.y + p.offsetY - 18)
  }
  ctx.restore()
}
