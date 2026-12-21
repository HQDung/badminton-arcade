// The keeper's face at the gate, drawn once and shared by both frights: the
// 3D billboard in the scene and the full-screen overlay in the city UI.
// Everything is laid out on a 512 grid and scaled to the canvas handed in.

export const cemeteryFaceSize = 512

export function paintCemeteryFace(ctx: CanvasRenderingContext2D, size = cemeteryFaceSize): void {
  const k = size / cemeteryFaceSize
  ctx.save()
  ctx.scale(k, k)
  ctx.clearRect(0, 0, 512, 512)
  // A cold grave-light behind the head, then a gaunt face: wide brow,
  // hollow cheeks, a long chin, black eye pits and a screaming mouth.
  const halo = ctx.createRadialGradient(256, 240, 30, 256, 240, 250)
  halo.addColorStop(0, 'rgba(120,152,140,0.55)')
  halo.addColorStop(0.45, 'rgba(52,72,64,0.3)')
  halo.addColorStop(1, 'rgba(6,10,10,0)')
  ctx.fillStyle = halo
  ctx.fillRect(0, 0, 512, 512)
  const skin = ctx.createRadialGradient(256, 210, 24, 256, 260, 215)
  skin.addColorStop(0, 'rgba(242,240,228,0.98)')
  skin.addColorStop(0.55, 'rgba(196,204,186,0.96)')
  skin.addColorStop(1, 'rgba(74,88,78,0.92)')
  ctx.fillStyle = skin
  ctx.beginPath()
  ctx.moveTo(256, 46)
  ctx.bezierCurveTo(352, 46, 396, 128, 390, 214)
  ctx.bezierCurveTo(386, 288, 350, 332, 330, 360)
  ctx.bezierCurveTo(310, 392, 300, 434, 256, 468)
  ctx.bezierCurveTo(212, 434, 202, 392, 182, 360)
  ctx.bezierCurveTo(162, 332, 126, 288, 122, 214)
  ctx.bezierCurveTo(116, 128, 160, 46, 256, 46)
  ctx.closePath()
  ctx.fill()
  // Sunken temples and cheeks.
  ctx.fillStyle = 'rgba(20,28,24,0.22)'
  for (const [cx, cy, rx, ry] of [[168, 300, 40, 74], [344, 300, 40, 74], [256, 330, 70, 40]] as const) {
    ctx.beginPath()
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  // Black eye pits with a faint red pinprick.
  for (const ex of [190, 322]) {
    const socket = ctx.createRadialGradient(ex, 212, 6, ex, 216, 60)
    socket.addColorStop(0, 'rgba(2,3,3,1)')
    socket.addColorStop(0.7, 'rgba(4,6,6,0.98)')
    socket.addColorStop(1, 'rgba(10,16,14,0)')
    ctx.fillStyle = socket
    ctx.beginPath()
    ctx.ellipse(ex, 214, 48, 58, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(196,36,30,0.9)'
    ctx.beginPath()
    ctx.arc(ex + 3, 224, 5, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(255,214,196,0.85)'
    ctx.beginPath()
    ctx.arc(ex + 4, 223, 2, 0, Math.PI * 2)
    ctx.fill()
  }
  // Nose cavity.
  ctx.fillStyle = 'rgba(4,6,6,0.92)'
  ctx.beginPath()
  ctx.moveTo(256, 268)
  ctx.lineTo(238, 312)
  ctx.lineTo(274, 312)
  ctx.closePath()
  ctx.fill()
  // Gaping mouth with broken teeth.
  const mouth = ctx.createRadialGradient(256, 382, 12, 256, 386, 88)
  mouth.addColorStop(0, 'rgba(46,0,5,1)')
  mouth.addColorStop(0.55, 'rgba(12,2,3,1)')
  mouth.addColorStop(1, 'rgba(2,0,1,1)')
  ctx.fillStyle = mouth
  ctx.beginPath()
  ctx.ellipse(256, 386, 64, 78, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = 'rgba(210,202,172,0.92)'
  for (let i = 0; i < 7; i++) {
    const tx = 202 + i * 17
    const th = 16 + (i % 3) * 9
    ctx.beginPath()
    ctx.moveTo(tx, 316)
    ctx.lineTo(tx + 12, 316)
    ctx.lineTo(tx + 6, 316 + th)
    ctx.closePath()
    ctx.fill()
  }
  for (let i = 0; i < 6; i++) {
    const tx = 210 + i * 17
    const th = 14 + ((i + 1) % 3) * 8
    ctx.beginPath()
    ctx.moveTo(tx, 458)
    ctx.lineTo(tx + 12, 458)
    ctx.lineTo(tx + 6, 458 - th)
    ctx.closePath()
    ctx.fill()
  }
  // Dark cracks and blood trails running from the eye pits.
  ctx.strokeStyle = 'rgba(6,10,8,0.7)'
  ctx.lineWidth = 3
  for (const [sx, sway] of [[184, -14], [202, 18], [316, -18], [334, 12]] as const) {
    ctx.beginPath()
    ctx.moveTo(sx, 262)
    ctx.bezierCurveTo(sx + sway, 300, sx - sway, 340, sx + sway * 0.4, 372)
    ctx.stroke()
  }
  ctx.strokeStyle = 'rgba(88,8,10,0.55)'
  ctx.lineWidth = 5
  for (const sx of [188, 318]) {
    ctx.beginPath()
    ctx.moveTo(sx, 254)
    ctx.bezierCurveTo(sx - 8, 292, sx + 10, 318, sx - 2, 344)
    ctx.stroke()
  }
  ctx.restore()
}
