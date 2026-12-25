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
  ctx.fillStyle = '#39243e'
  ctx.fillRect(-26, -13, 54, 26)
  ctx.fillRect(-19, -19, 36, 38)
  ctx.fillStyle = '#ff7336'
  ctx.fillRect(-17, -17, 30, 34)
  ctx.fillStyle = '#fff2cf'
  ctx.fillRect(-24, -10, 50, 20)
  ctx.fillRect(-14, -14, 30, 28)
  ctx.fillStyle = '#ec462c'
  ctx.fillRect(-14, -12, 10, 16)
  ctx.fillRect(6, -14, 12, 9)
  ctx.fillRect(-4, 4, 9, 10)
  ctx.fillStyle = '#291f3b'
  ctx.fillRect(14, -6, 8, 9)
  ctx.fillStyle = '#fff'
  ctx.fillRect(15, -5, 3, 3)
  ctx.fillStyle = '#ffac56'
  ctx.fillRect(21, 6, 9, 3)
  ctx.fillRect(28, 8, 3, 6)
  ctx.fillRect(-7, 6 + wave * 2, 13, 7)
  ctx.translate(-23, 0)
  ctx.rotate(wave * 0.5)
  ctx.fillStyle = '#ff7438'
  ctx.fillRect(-13, -7, 14, 14)
  ctx.fillRect(-20, -13, 10, 26)
  ctx.fillStyle = '#fff1b0'
  ctx.fillRect(-21, -14, 6, 9)
  ctx.fillRect(-21, 5, 6, 9)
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
  ctx.fillStyle = '#171d42'
  ctx.fillRect(-17, -11, 13, 23)
  ctx.fillRect(-10, -6, 16, 13)
  ctx.fillStyle = '#41dec3'
  ctx.fillRect(-14, -9, 6, 18)
  ctx.fillRect(-8, -4, 10, 9)
  ctx.restore()
  ctx.fillStyle = '#171d42'
  ctx.fillRect(-27, -10, 58, 20)
  ctx.fillRect(-17, -17, 42, 33)
  ctx.fillStyle = '#176a88'
  ctx.fillRect(-25, -8, 53, 16)
  ctx.fillRect(-14, -14, 36, 26)
  ctx.fillStyle = '#83f1d9'
  ctx.fillRect(-10, 5, 34, 8)
  for (let i = 0; i < 3; i++) {
    const x = i * 9 - 16
    ctx.fillStyle = '#ffb746'
    ctx.fillRect(x, -20 + 2 * Math.sin(i + time * 6), 6, 7)
    ctx.fillStyle = '#43cfc2'
    ctx.fillRect(x, -12, 4, 9)
  }
  ctx.fillStyle = '#13213a'
  ctx.fillRect(10, -10, 11, 10)
  ctx.fillRect(20, 4, 9, 4)
  ctx.fillStyle = '#fff3c3'
  ctx.fillRect(15, -8, 4, 4)
  ctx.fillRect(21, 4, 3, 3)
  ctx.fillStyle = '#ff826c'
  ctx.fillRect(9, 1, 7, 3)
  ctx.strokeStyle = '#fecc6c'
  ctx.lineWidth = 2.5
  ctx.beginPath()
  ctx.moveTo(23, 7)
  ctx.quadraticCurveTo(37, 9, 34 + 3 * kick, 17)
  ctx.moveTo(17, 6)
  ctx.quadraticCurveTo(19, 17, 6, 16 + 4 * kick)
  ctx.stroke()
  ctx.fillStyle = '#27b698'
  ctx.fillRect(-9, 4 + 3 * kick, 13, 8)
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
  ctx.fillRect(-1.4, -4, 2.8, danger ? 5 : 9)
  if (danger) ctx.fillRect(-1.4, 3, 2.8, 2.5)
  else ctx.fillRect(-4.5, -1, 9, 2.8)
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
  ctx.strokeRect(-18, -18, 36, 36)
  ctx.restore()
}
