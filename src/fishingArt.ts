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
