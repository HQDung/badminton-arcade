import { fishingHeight, fishingWidth, waterline } from '../../gameplay/fishing.hot'

export function makeFishingBackdrop(canvas: HTMLCanvasElement) {
  canvas.width = fishingWidth
  canvas.height = fishingHeight
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const sky = ctx.createLinearGradient(0, 0, 0, waterline)
  sky.addColorStop(0, '#775684')
  sky.addColorStop(1, '#f6a57a')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, fishingWidth, waterline)
  const round = (color: string, x: number, y: number, rx: number, ry: number) => {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  round('#ffdb8c', 492, 40, 28, 28)
  for (const [x, w, h] of [[40, 90, 34], [150, 80, 20], [330, 100, 30], [430, 60, 14], [600, 90, 40]]) round('#82546b', x, waterline, w, h)
  const sea = ctx.createLinearGradient(0, waterline, 0, fishingHeight)
  sea.addColorStop(0, '#297f88')
  sea.addColorStop(0.45, '#225d6d')
  sea.addColorStop(1, '#172a48')
  ctx.fillStyle = sea
  ctx.fillRect(0, waterline, fishingWidth, fishingHeight - waterline)
  ctx.fillStyle = '#8dd5be'
  ctx.fillRect(0, waterline, fishingWidth, 3)
  ctx.lineCap = 'round'
  ctx.lineWidth = 2
  ctx.strokeStyle = '#72c1b071'
  for (let i = 0; i < 16; i++) {
    const x = i * 41 + 4, y = waterline + 8 + i % 4 * 8, w = 14 + i % 3 * 8
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(x + w / 2, y - 3, x + w, y)
    ctx.stroke()
  }
  ctx.strokeStyle = '#275261'
  for (let i = 0; i < 22; i++) {
    const x = i * 30, height = 19 + i * 17 % 68
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.moveTo(x, 524)
    ctx.bezierCurveTo(x - 9, 520 - height * 0.4, x + 11, 520 - height * 0.7, x + 2, 520 - height)
    ctx.stroke()
  }
  ctx.fillStyle = '#4b3e52'
  for (const [x, y, w, h] of [[-8, 136, 296, 13], [84, 142, 13, 70], [215, 142, 13, 61]]) { ctx.beginPath(); ctx.roundRect(x, y, w, h, 5); ctx.fill() }
  ctx.fillStyle = '#ad6959'
  for (let x = 0; x < 261; x += 29) { ctx.beginPath(); ctx.roundRect(x, 133, 27, 8, 3); ctx.fill() }
}

// Bake the soft light once. The water and sky have separate projections on tall phones.
export function makeFishingLight(tall = false) {
  const canvas = document.createElement('canvas')
  canvas.width = fishingWidth
  canvas.height = fishingHeight
  const ctx = canvas.getContext('2d')!
  const glow = ctx.createRadialGradient(492, 37, 20, 492, 37, 145)
  glow.addColorStop(0, '#ffeb9ec9')
  glow.addColorStop(0.38, '#ff99596b')
  glow.addColorStop(1, '#ff845000')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, fishingWidth, waterline)
  if (tall) {
    // Blend the sun into the extra strip of sky on tall phones.
    const fade = ctx.createLinearGradient(0, 0, 0, 24)
    fade.addColorStop(0, 'transparent')
    fade.addColorStop(1, 'white')
    ctx.globalCompositeOperation = 'destination-in'
    ctx.fillStyle = fade
    ctx.fillRect(0, 0, fishingWidth, waterline)
    ctx.globalCompositeOperation = 'source-over'
  }
  const depth = ctx.createLinearGradient(0, waterline, 0, fishingHeight)
  depth.addColorStop(0, '#51CDBB55')
  depth.addColorStop(0.45, '#2479A055')
  depth.addColorStop(1, '#252F6570')
  ctx.fillStyle = depth
  ctx.fillRect(0, waterline, fishingWidth, fishingHeight - waterline)
  // Distant reef silhouettes, branching coral and luminous anemones.
  ctx.lineCap = 'round'
  for (const side of [-1, 1]) {
    ctx.save()
    if (side < 0) {
      ctx.translate(fishingWidth, 0)
      ctx.scale(-1, 1)
    }
    for (let i = 0; i < 14; i++) {
      const x = i * 23
      const y = fishingHeight - 46 + 0.16 * x + 8 * Math.sin(i * 8 + side)
      ctx.fillStyle = i % 2 ? '#18314c' : '#162943'
      ctx.beginPath()
      ctx.ellipse(x, y, 32, 17 + i % 3 * 7, -0.32, 0, Math.PI * 2)
      ctx.fill()
    }
    for (let i = 0; i < 3; i++) {
      ctx.save()
      ctx.translate(34 + i * 73, fishingHeight - 58 + i * 24)
      ctx.scale(1 - i * 0.21, 1 - i * 0.21)
      ctx.strokeStyle = i === 1 ? '#db7183' : '#916293'
      ctx.lineWidth = 7
      ctx.beginPath()
      ctx.moveTo(0, 24)
      ctx.quadraticCurveTo(-9, -19, 4, -52)
      for (let j = 0; j < 4; j++) {
        const x = (j % 2 ? 1 : -1) * (29 - j * 3)
        ctx.moveTo(-2, -j * 11)
        ctx.quadraticCurveTo(x, -j * 11 - 4, x, -j * 11 - 23)
      }
      ctx.stroke()
      ctx.fillStyle = '#ffcd94'
      for (let j = 0; j < 4; j++) {
        ctx.beginPath()
        ctx.arc((j % 2 ? 1 : -1) * (29 - j * 3), -j * 11 - 23, 3.5, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
    }
    ctx.restore()
  }
  return canvas
}
