import type { Splash } from './splash'
/** Recompute from elapsed motion time so resize does not change particle trajectories. */
export function updateSplash(pool: Splash, now: number): void {
  if (!pool.active) return
  const age = Math.max(0, now - pool.started)
  let alive = age < 300
  for (let i = 0; i < pool.count; i++) {
    const p = pool.particles[i]
    const landing = -2 * p.vy / 360
    const t = Math.min(age / 1000, landing)
    p.x = pool.originX + p.vx * t
    p.y = p.vy * t + 180 * t * t
    p.landed = age / 1000 >= landing
    p.rippleAt = p.landed ? landing * 1000 : -1
    if (!p.landed || age - p.rippleAt < 300) alive = true
  }
  pool.active = alive
}
/** surface is current projected waterline. Draw behind line and fish. */
export function drawSplash(ctx: CanvasRenderingContext2D, pool: Splash, now: number, surface: number): void {
  if (!pool.active) return
  const age = Math.max(0, now - pool.started)
  ctx.save()
  if (age < 300) {
    ctx.globalAlpha = (1 - age / 300) * (pool.reduced ? 0.35 : 0.7)
    ctx.strokeStyle = '#D9FFF9'; ctx.beginPath(); ctx.ellipse(pool.originX, surface, pool.reduced ? 6 : 4 + age / 30, 2, 0, 0, Math.PI * 2); ctx.stroke()
  }
  for (let i = 0; i < pool.count; i++) {
    const p = pool.particles[i]
    if (p.landed) {
      const elapsed = age - p.rippleAt
      if (elapsed >= 0 && elapsed < 300) {
        ctx.globalAlpha = 0.5 * (1 - elapsed / 300); ctx.strokeStyle = '#B9FFEC'; ctx.beginPath(); ctx.ellipse(p.x, surface, 2 + elapsed / 75, 1, 0, 0, Math.PI * 2); ctx.stroke()
      }
    } else {
      const y = surface + p.y; const s = p.size
      ctx.globalAlpha = 1
      ctx.fillStyle = '#D9FFF9'
      ctx.beginPath(); ctx.moveTo(p.x, y); ctx.lineTo(p.x+s*.6,y-s*.35); ctx.lineTo(p.x+s*1.2,y); ctx.lineTo(p.x+s*.6,y+s*.35); ctx.closePath(); ctx.fill()
      ctx.fillStyle = '#70CFC7'
      ctx.beginPath(); ctx.moveTo(p.x,y); ctx.lineTo(p.x+s*.6,y+s*.35); ctx.lineTo(p.x+s*.6,y+s*1.05); ctx.lineTo(p.x,y+s*.7); ctx.closePath(); ctx.fill()
      ctx.fillStyle = '#328B9D'
      ctx.beginPath(); ctx.moveTo(p.x+s*.6,y+s*.35); ctx.lineTo(p.x+s*1.2,y); ctx.lineTo(p.x+s*1.2,y+s*.7); ctx.lineTo(p.x+s*.6,y+s*1.05); ctx.closePath(); ctx.fill()
    }
  }
  ctx.restore()
}

/** Track the projected fish center after the landing arc, once per fish identity. */
export function splashCrossed(pool: Splash, fish: object | null, y: number, surface: number): boolean {
  if (!fish) { pool.previousY = undefined; return false }
  if (pool.tracked !== fish) { pool.tracked = fish; pool.previousY = undefined; pool.crossed = false }
  const crossed = !!fish && !pool.crossed && pool.previousY !== undefined && pool.previousY >= surface && y < surface
  pool.previousY = y
  if (crossed) pool.crossed = true
  return crossed
}
