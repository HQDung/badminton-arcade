import { fishingHeight, fishingWidth, waterline } from './fishing.hot'

const tau = Math.PI * 2

export function paintTide(ctx: CanvasRenderingContext2D, light: HTMLCanvasElement, surface: number,
  scale: number, time: number, voxel = false) {
  const depth = fishingHeight - waterline
  ctx.drawImage(light, 0, waterline, fishingWidth, depth, 0, surface, fishingWidth, depth * scale)
  ctx.save()
  ctx.translate(0, surface)
  // Split light shafts refract together, narrowing and fading into deep water.
  for (let i = 0; i < 9; i++) {
    const x = 44 + i * 71 + Math.sin(time * 0.65 + i) * 12
    const reach = (128 + i * 67 % 210) * scale
    const drift = (x - 492) * 0.32 + Math.sin(time * 0.72 + i) * 21
    ctx.fillStyle = i % 3 ? '#a2fff612' : '#fff6b71c'
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x + 18 + i % 3 * 14, 0)
    ctx.lineTo(x + drift, reach)
    ctx.fill()
  }
  for (let i = 0; i < 22; i++) {
    const wave = Math.sin(i * 13 + time * 1.9)
    const x = 492 + (27 + i * 1.5) * Math.sin(i * 7.4 + time * 0.49)
    ctx.fillStyle = i % 3 ? '#ffefa478' : '#fffbdaba'
    ctx.fillRect(x, (3 + i * 2.7 + wave) * scale, 14 + 11 * wave, 1.7)
  }
  ctx.fillStyle = '#d4fff4c2'
  ctx.fillRect(0, 0, fishingWidth, 2)
  for (let i = 0; i < 28; i++) {
    const phase = (i * 0.618 + time * (0.036 + i % 4 * 0.012)) % 1
    const x = (i * 137 + 29) % fishingWidth + Math.sin(i + time * 1.5) * 6
    const y = depth * scale * (1 - phase)
    const r = 1.8 + i % 4
    ctx.strokeStyle = '#bcfff673'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    if (voxel) ctx.rect(x - r, y - r, 2 * r, 2 * r)
    else ctx.arc(x, y, r, 0, tau)
    ctx.stroke()
    ctx.fillRect(x - r * 0.65, y - r * 0.72, 1.6, 1.6)
  }
  // Two foreground reefs leave the casting lanes clear.
  ctx.translate(0, depth * scale)
  for (let i = 0; i < 20; i++) {
    const side = i < 10 ? 1 : -1
    const x = (side > 0 ? 0 : fishingWidth) + side * (i % 10 * 12)
    const h = (42 + i * 37 % 72) * Math.min(1.3, scale)
    const bend = Math.sin(time * 1.25 + i * 0.47) * 12
    ctx.fillStyle = i % 3 === 0 ? '#228d91' : i % 3 === 1 ? '#12516a' : '#113651'
    if (voxel) {
      for (let j = 0; j < 5; j++) {
        const offset = Math.round(bend * j / 16) * 4
        ctx.fillRect(x + offset - 8 + j, -h * (j + 1) / 5, 16 - j * 2, h / 5 + 1)
      }
      continue
    }
    ctx.beginPath()
    ctx.moveTo(x - 9, 0)
    ctx.quadraticCurveTo(x - 17 + bend, -h * 0.65, x + bend, -h)
    ctx.quadraticCurveTo(x + 11 + bend, -h * 0.48, x + 9, 0)
    ctx.fill()
  }
  ctx.restore()
}

export function paintWake(ctx: CanvasRenderingContext2D, x: number, surface: number, time: number, voxel = false) {
  ctx.lineWidth = 2
  for (let i = 0; i < 2; i++) {
    const phase = (time * 1.4 + i / 2) % 1
    ctx.globalAlpha = 0.8 * (1 - phase)
    ctx.strokeStyle = '#edffdf'
    ctx.beginPath()
    if (voxel) {
      const reach = 6 + 38 * phase
      for (let side = -1; side <= 1; side += 2) {
        ctx.rect(x + side * reach - 5, surface + phase * 7, 10, 2)
        ctx.rect(x + side * reach * 0.55 - 4, surface - phase * 4, 8, 2)
      }
    } else ctx.ellipse(x, surface + 2, 6 + 38 * phase, 2 + 6 * phase, 0, 0, tau)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
}
