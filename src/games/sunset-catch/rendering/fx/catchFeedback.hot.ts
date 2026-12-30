export function catchFeedbackKind(landed: boolean, perfect: boolean, feedback: string | null): number {
  return landed ? (perfect ? 2 : 1) : (feedback === 'miss' || feedback === 'escaped' || feedback === 'splash' ? 3 : 0)
}

/** A short, bounded surface cue; age follows the paused game clock. */
export function drawCatchFeedback(ctx: CanvasRenderingContext2D, kind: number, age: number, x: number, y: number, unit: number, reduced: boolean, milestone: boolean) {
  if (!kind || age < 0 || age >= 700) return
  const t = reduced ? 0 : Math.min(1, age / 700)
  const pulse = reduced ? 0 : Math.max(0, 1 - age / 120)
  const radius = kind === 3 ? 12 : kind === 2 ? 25 : 18
  ctx.save()
  ctx.globalAlpha = reduced ? 0.9 : Math.min(1, (1 - t) * 1.4)
  ctx.strokeStyle = kind === 3 ? '#ffb69e' : kind === 2 ? '#ffe389' : '#d9fff9'
  ctx.lineWidth = (kind === 2 ? 3 : 2) * unit
  ctx.beginPath()
  ctx.ellipse(x, y, (radius + t * 14 + pulse * 3) * unit, (4 + t * 3) * unit, 0, 0, Math.PI * 2)
  ctx.stroke()
  if (kind === 2 || milestone) {
    ctx.beginPath()
    ctx.ellipse(x, y, (radius + 8 + t * 14) * unit, (7 + t * 3) * unit, 0, 0, Math.PI * 2)
    ctx.stroke()
  }
  if (kind === 2 && milestone) {
    ctx.beginPath()
    ctx.ellipse(x, y, (radius + 16 + t * 14) * unit, (10 + t * 3) * unit, 0, 0, Math.PI * 2)
    ctx.stroke()
  }
  if (kind === 3) {
    ctx.beginPath()
    ctx.moveTo(x - 5 * unit, y - 7 * unit)
    ctx.lineTo(x + 5 * unit, y + 3 * unit)
    ctx.moveTo(x + 5 * unit, y - 7 * unit)
    ctx.lineTo(x - 5 * unit, y + 3 * unit)
    ctx.stroke()
  }
  ctx.restore()
}
