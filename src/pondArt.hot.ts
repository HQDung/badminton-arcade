import type { PondLight } from './pondLight'

export function lightWater(ctx: CanvasRenderingContext2D, pass: PondLight, y: number, height: number, time: number) {
  if (!pass || pass.gl.isContextLost()) return
  // The light field changes slowly. Keep the hook and silhouettes at display rate.
  if (time - pass.updated >= 1 / 30) {
    pass.gl.uniform1f(pass.time, time)
    pass.gl.drawArrays(pass.gl.TRIANGLES, 0, 3)
    pass.updated = time
  }
  ctx.save()
  ctx.imageSmoothingEnabled = true
  ctx.drawImage(pass.canvas, 0, y, 640, height)
  ctx.restore()
}

export function koi(ctx: CanvasRenderingContext2D, direction: number, time: number, unit: number) {
  ctx.save()
  ctx.scale(direction * unit, unit)
  const wave = Math.sin(time * 6)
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
