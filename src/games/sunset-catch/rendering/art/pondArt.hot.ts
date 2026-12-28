import { oval, mark } from './softPen.hot'
import type { PondLight } from '../lagoon/pondLight'

export function lightWater(ctx: CanvasRenderingContext2D, pass: PondLight, y: number, height: number, time: number, currentFlow = -1, reduced = false, lowQuality = false) {
  if (!pass || pass.lost || !pass.program || pass.gl.isContextLost()) return
  if (currentFlow >= 0 && pass.currentLoc && pass.currentValue !== currentFlow) {
    pass.currentValue = currentFlow
    pass.gl.useProgram(pass.program)
    pass.gl.uniform1f(pass.currentLoc, currentFlow)
    pass.updated = -Infinity
  }
  const quality=lowQuality ? .35 : 1
  if (pass.depthValue !== height || pass.qualityValue !== quality) {
    pass.gl.useProgram(pass.program)
    pass.gl.uniform1f(pass.depthLoc,height)
    pass.gl.uniform1f(pass.qualityLoc,quality)
    pass.depthValue=height;pass.qualityValue=quality;pass.updated=-Infinity
  }
  if (reduced) time=0
  // The light field changes slowly. Keep the hook and silhouettes at display rate.
  if (time < pass.updated || time - pass.updated >= 1 / 30) {
    pass.gl.useProgram(pass.program)
    pass.gl.uniform1f(pass.time, time)
    pass.gl.drawArrays(pass.gl.TRIANGLES, 0, 3)
    pass.updated = time
  }
  ctx.save()
  ctx.imageSmoothingEnabled = true
  ctx.drawImage(pass.canvas, 0, y, 640, height)
  ctx.restore()
}

export function koi(ctx: CanvasRenderingContext2D, direction: number, time: number, unit: number, warn = 0) {
  ctx.save()
  ctx.scale(direction * unit, unit)
  const wave = Math.sin(time * (warn ? 11 : 6)) * (warn ? 1.45 : 1)
  if (warn) ctx.rotate(-0.14 * Math.abs(wave))
  // The tail sways first, so the body covers its root.
  ctx.save()
  ctx.translate(-20, 0)
  ctx.rotate(wave * 0.42)
  ctx.fillStyle = '#ff7438'
  ctx.beginPath()
  ctx.moveTo(5, -4)
  ctx.bezierCurveTo(-6, -7, -14, -18, -25, -17)
  ctx.bezierCurveTo(-20, -9, -18, -4, -17, 0)
  ctx.bezierCurveTo(-18, 5, -20, 10, -25, 17)
  ctx.bezierCurveTo(-13, 17, -6, 7, 5, 4)
  ctx.fill()
  ctx.fillStyle = '#fff1b0'
  ctx.beginPath()
  ctx.moveTo(-12, -9)
  ctx.quadraticCurveTo(-18, -15, -25, -17)
  ctx.quadraticCurveTo(-21, -10, -18, -5)
  ctx.moveTo(-12, 9)
  ctx.quadraticCurveTo(-18, 15, -25, 17)
  ctx.quadraticCurveTo(-21, 10, -18, 5)
  ctx.fill()
  ctx.restore()
  // Back fin, then the body: one long drop with a lit belly.
  ctx.fillStyle = '#ff7336'
  ctx.beginPath()
  ctx.moveTo(-14, -11)
  ctx.bezierCurveTo(-10, -22, 4, -23, 11, -13)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#fff2cf'
  ctx.beginPath()
  ctx.moveTo(-26, 0)
  ctx.bezierCurveTo(-18, -13, -6, -17, 7, -16)
  ctx.bezierCurveTo(20, -14, 29, -7, 30, 1)
  ctx.bezierCurveTo(28, 9, 18, 15, 6, 16)
  ctx.bezierCurveTo(-8, 16, -18, 12, -26, 0)
  ctx.fill()
  ctx.save()
  ctx.clip()
  ctx.fillStyle = '#e9cfae'
  ctx.beginPath()
  ctx.ellipse(-3, 19, 32, 11, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#ec462c'
  ctx.beginPath()
  ctx.ellipse(-10, -9, 9, 10, 0.4, 0, Math.PI * 2)
  ctx.moveTo(24, -13)
  ctx.ellipse(13, -14, 11, 8, 0, 0, Math.PI * 2)
  ctx.moveTo(6, 8)
  ctx.ellipse(-1, 8, 7, 5, -0.3, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  oval(ctx, '#291f3b', 18.5, -2.5, 3.9)
  oval(ctx, '#ffffff', 19.6, -4, 1.4)
  ctx.strokeStyle = '#ffac56'
  ctx.lineWidth = 2
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(26, 6)
  ctx.quadraticCurveTo(30, 8, 29, 14)
  ctx.moveTo(23, 8)
  ctx.quadraticCurveTo(25, 11, 23, 15)
  ctx.stroke()
  ctx.fillStyle = '#ff8a45'
  ctx.beginPath()
  ctx.moveTo(6, 6)
  ctx.bezierCurveTo(1, 5, -8, 9 + wave * 2, -10, 17 + wave * 2)
  ctx.bezierCurveTo(-2, 19 + wave * 2, 6, 14, 6, 6)
  ctx.fill()
  ctx.restore()
}

// Local sprite coordinates, facing right. The whiskers and fins move independently.
export function riverBeast(ctx: CanvasRenderingContext2D, direction: number, time: number, unit: number) {
  ctx.save()
  ctx.scale(direction * unit, unit)
  const kick = Math.sin(time * 8)
  ctx.save()
  ctx.translate(-24, 1)
  ctx.rotate(0.48 * kick)
  ctx.fillStyle = '#41dec3'
  ctx.beginPath()
  ctx.moveTo(6, -5)
  ctx.bezierCurveTo(-4, -4, -10, -9, -17, -13)
  ctx.bezierCurveTo(-21, -5, -21, 7, -17, 14)
  ctx.bezierCurveTo(-10, 9, -4, 6, 6, 6)
  ctx.fill()
  ctx.restore()
  // Fins of the back: three flames.
  for (let i = 0; i < 3; i++) {
    const x = i * 11 - 14
    ctx.fillStyle = '#ffb746'
    ctx.beginPath()
    ctx.moveTo(x - 6, -8)
    ctx.quadraticCurveTo(x - 5, -20 + 2 * Math.sin(i + time * 6), x - 9, -24 + 2 * Math.sin(i + time * 6))
    ctx.quadraticCurveTo(x + 6, -21, x + 6, -8)
    ctx.fill()
  }
  ctx.fillStyle = '#176a88'
  ctx.beginPath()
  ctx.moveTo(-29, 1)
  ctx.bezierCurveTo(-20, -9, -8, -16, 8, -16)
  ctx.bezierCurveTo(22, -16, 32, -7, 32, 3)
  ctx.bezierCurveTo(30, 12, 18, 16, 4, 15)
  ctx.bezierCurveTo(-10, 14, -20, 9, -29, 1)
  ctx.fill()
  ctx.save()
  ctx.clip()
  oval(ctx, '#83f1d9', 8, 17, 27, 10)
  for (let i = 0; i < 3; i++) oval(ctx, '#43cfc2', i * 11 - 15, -11, 3.4, 4.4)
  ctx.restore()
  oval(ctx, '#13213a', 17, -5, 5.4)
  oval(ctx, '#fff3c3', 18.6, -7, 1.9)
  oval(ctx, '#ff826c', 12, 3.6, 3.6, 1.9)
  ctx.lineCap = 'round'
  ctx.strokeStyle = '#13213a'
  ctx.lineWidth = 1.8
  ctx.beginPath()
  ctx.moveTo(29, 5)
  ctx.quadraticCurveTo(25, 8, 20, 7)
  ctx.stroke()
  ctx.strokeStyle = '#fecc6c'
  ctx.lineWidth = 2.5
  ctx.beginPath()
  ctx.moveTo(23, 7)
  ctx.quadraticCurveTo(37, 9, 34 + 3 * kick, 17)
  ctx.moveTo(17, 6)
  ctx.quadraticCurveTo(19, 17, 6, 16 + 4 * kick)
  ctx.stroke()
  ctx.fillStyle = '#27b698'
  ctx.beginPath()
  ctx.moveTo(4, 4)
  ctx.bezierCurveTo(-3, 3, -10, 7 + 3 * kick, -13, 15 + 3 * kick)
  ctx.bezierCurveTo(-4, 16 + 3 * kick, 4, 12, 4, 4)
  ctx.fill()
  ctx.restore()
}

// Tail turbulence expands as a startled fish accelerates.
export function swimWake(ctx: CanvasRenderingContext2D, direction: number, unit: number,
  phase: number, giant: boolean, burst: boolean) {
  ctx.save()
  ctx.scale(-direction * unit, unit)
  const tail = giant ? 33 : 17
  const spread = burst ? 19 : giant ? 12 : 7
  ctx.strokeStyle = burst ? '#dcffffab' : '#baffff61'
  ctx.lineWidth = burst ? 1.8 : 1
  ctx.beginPath()
  for (let i = 0; i < (giant || burst ? 7 : 3); i++) {
    const cycle = phase * 0.12 + i * 0.38
    const age = cycle - Math.floor(cycle)
    const x = tail + (burst ? 40 : 23) * age
    const y = Math.sin(phase - i * 2) * spread * age - 6 * age
    const radius = (1 - age) * (giant ? 3 : 1.7)
    ctx.moveTo(x + radius, y)
    ctx.arc(x, y, radius, 0, 2 * Math.PI)
  }
  ctx.stroke()
  ctx.restore()
}

// Distinguish hazards and bonuses even without their colors or the model atlas.
export function itemBadge(ctx: CanvasRenderingContext2D, x: number, y: number, unit: number, danger: boolean) {
  ctx.save()
  ctx.translate(x + (x > 570 ? -17 : 17) * unit, y - 15 * unit)
  ctx.scale(unit, unit)
  ctx.fillStyle = danger ? '#ae2441' : '#086056'
  ctx.strokeStyle = danger ? '#ffca99' : '#a0ffcb'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  if (danger) {
    ctx.moveTo(0, -10)
    ctx.lineTo(9, 7)
    ctx.lineTo(-9, 7)
    ctx.closePath()
  } else ctx.arc(0, 0, 8, 0, 2 * Math.PI)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = '#fff9db'
  mark(ctx, -1.4, -4, 2.8, danger ? 5 : 9)
  if (danger) mark(ctx, -1.4, 3, 2.8, 2.5)
  else mark(ctx, -4.5, -1, 9, 2.8)
  ctx.restore()
}

export function powerTag(ctx: CanvasRenderingContext2D, x: number, y: number, unit: number, label: string) {
  ctx.save()
  ctx.translate(x, y + 24 * unit)
  ctx.scale(unit, unit)
  ctx.fillStyle = '#071b2fe6'
  ctx.strokeStyle = '#9cfce2'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.roundRect(-15, -8, 30, 16, 7)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = '#fff4c2'
  ctx.font = '800 10px system-ui'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(label, 0, 0.5)
  ctx.restore()
}

export function toolHalo(ctx: CanvasRenderingContext2D, x: number, y: number, unit: number, time: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(time * 1.4)
  ctx.scale(unit, unit)
  ctx.strokeStyle = '#ffe27a'
  ctx.lineWidth = 1.8
  // A ring in four parts, turning.
  ctx.lineCap = 'round'
  ctx.beginPath()
  for (let i = 0; i < 4; i++) {
    const from = i * Math.PI / 2 + 0.22
    ctx.moveTo(Math.cos(from) * 21, Math.sin(from) * 21)
    ctx.arc(0, 0, 21, from, from + Math.PI / 2 - 0.44)
  }
  ctx.stroke()
  ctx.restore()
}
