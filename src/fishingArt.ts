import { fishingHeight, fishingWidth, waterline } from './fishing.hot'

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
  ctx.fillStyle = '#ffdb8c'
  ctx.fillRect(438, 38, 56, 56)
  ctx.fillStyle = '#82546b'
  ctx.fillRect(0, 122, fishingWidth, 15)
  ctx.fillRect(541, 114, 73, 9)
  ctx.fillRect(559, 106, 34, 8)
  ctx.fillRect(569, 87, 3, 20)
  const sea = ctx.createLinearGradient(0, waterline, 0, fishingHeight)
  sea.addColorStop(0, '#297f88')
  sea.addColorStop(0.45, '#225d6d')
  sea.addColorStop(1, '#172a48')
  ctx.fillStyle = sea
  ctx.fillRect(0, waterline, fishingWidth, fishingHeight - waterline)
  ctx.fillStyle = '#8dd5be'
  ctx.fillRect(0, waterline, fishingWidth, 3)
  ctx.fillStyle = '#72c1b071'
  for (let i = 0; i < 16; i++) ctx.fillRect(i * 41 + 4, waterline + i % 4 * 8, 14 + i % 3 * 8, 3)
  ctx.fillStyle = '#275261'
  for (let i = 0; i < 22; i++) {
    const x = i * 30
    const height = 19 + i * 17 % 68
    ctx.fillRect(x, 520 - height, 6, height)
    ctx.fillRect(x + 6, 530 - height, 9, 7)
    ctx.fillRect(x - 8, 543 - height, 9, 7)
  }
  ctx.fillStyle = '#4b3e52'
  ctx.fillRect(0, 136, 288, 15)
  ctx.fillRect(84, 149, 13, 63)
  ctx.fillRect(215, 149, 13, 54)
  ctx.fillStyle = '#ad6959'
  for (let x = 0; x < 261; x += 29) ctx.fillRect(x, 133, 27, 8)
}

// Bake the soft light once. The water and sky have separate projections on tall phones.
export function makeFishingLight() {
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
  const depth = ctx.createLinearGradient(0, waterline, 0, fishingHeight)
  depth.addColorStop(0, '#62ffda6b')
  depth.addColorStop(0.34, '#008fa740')
  depth.addColorStop(0.78, '#16305e40')
  depth.addColorStop(1, '#26194588')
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
