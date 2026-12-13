import type { FishingRun } from './fishing.hot'

type Ink = CanvasRenderingContext2D
const ink = '#241b46'
const lights = ['#ff74bb', '#5bffe6', '#ffda56', '#bf96ff']

function oval(c: Ink, x: number, y: number, w: number, h: number, color: string) {
  c.fillStyle = color
  c.beginPath()
  c.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
  c.fill()
}

export function discoShark(c: Ink, frame: number) {
  // Facing right, in local sprite coordinates.
  c.fillStyle = ink
  c.beginPath()
  c.moveTo(-26, 0)
  c.lineTo(-42, -18 + frame * 6)
  c.lineTo(-39, 0)
  c.lineTo(-43, 14 + frame * 4)
  c.closePath()
  c.moveTo(-18, -9)
  c.lineTo(-16, -29)
  c.lineTo(7, -10)
  c.fill()
  oval(c, 0, 0, 35, 18, ink)
  oval(c, 0, 0, 32, 15, '#7990ff')
  oval(c, 8, 7, 23, 8, '#ddfbff')
  oval(c, 15, 7, 12, 6, ink)
  oval(c, 16, 10, 6, 2, '#ff739a')
  for (let i = 0; i < 4; i++) {
    const x = 5 + i * 5
    c.fillStyle = 'white'
    c.beginPath()
    c.moveTo(x, 3)
    c.lineTo(x + 2, 7)
    c.lineTo(x + 5, 3)
    c.fill()
  }
  c.fillStyle = '#ff65bd'
  c.fillRect(-17, -12, 49, 5)
  c.fillStyle = ink
  c.fillRect(-13, -10, 46, 3)
  for (let i = 0; i < 2; i++) {
    const x = i * 17
    oval(c, x + 7, -6, 8, 6, ink)
    c.fillStyle = '#67ffed'
    c.fillRect(x + 3 + frame * 2, -9, 3, 4)
  }
  oval(c, -15, 7 + frame * 4, 8, 5, '#42468c')
  oval(c, -25, -6, 4, 7, '#ffca43')
}

export function danceFloor(c: Ink, surface: number, depth: number, ms: number) {
  c.save()
  c.translate(320, surface)
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 175 + 90 * Math.sin(ms / 370 + i)
    c.globalAlpha = 0.18
    c.fillStyle = lights[i]
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(x - 95, depth)
    c.lineTo(x + 95, depth)
    c.fill()
    c.globalAlpha = 0.9
    for (let j = 0; j < 5; j++) {
      const y = depth - (ms / 6 + j * depth / 5 + i * 32) % depth
      c.fillRect(x, y, 10, 4)
      c.fillRect(x + 3, y - 3, 4, 10)
    }
  }
  oval(c, 0, 0, 28, 28, ink)
  for (let i = -2; i <= 2; i++) {
    for (let j = -2; j <= 2; j++) {
      if (i * i + j * j > 5) continue
      c.fillStyle = lights[(i + j + 4 + Math.floor(ms / 200)) % 4]
      c.fillRect(i * 9 - 4, j * 9 - 4, 8, 8)
    }
  }
  c.restore()
}

export function rodThief(c: Ink, run: FishingRun, surface: number, depth: number, reduced: boolean) {
  const ms = reduced ? 0 : run.motion
  const age = run.motion - run.tugAt
  const progress = reduced ? 1 : Math.min(1, age / 310)
  const tugs = run.tugs ? run.tugs - 1 + progress : 0
  const retreat = run.tugs === 3 ? (reduced ? 1 : Math.min(1, age / 600)) : 0
  const dive = reduced ? 1 : Math.min(1, (run.motion - run.feedbackAt) / 540)
  const x = 320 + dive * 100 * Math.sin(ms / 480) * (1 - tugs / 3)
  const y = surface + depth * (0.57 - tugs * 0.12) * dive
  c.save()
  c.translate(x, y)
  c.lineWidth = 5
  c.lineCap = 'round'
  c.strokeStyle = '#fff2a5'
  c.beginPath()
  c.moveTo(265 - x, surface - 42 - y)
  c.lineTo(0, -44)
  c.stroke()
  c.save()
  c.translate(0, -44 - retreat * (y - surface + 5))
  c.rotate(-0.38 + 0.13 * Math.sin(ms / 130))
  c.fillStyle = ink
  c.fillRect(-86, -8, 176, 16)
  c.fillStyle = '#ffc550'
  c.fillRect(-84, -4, 170, 8)
  oval(c, -51, 11, 13, 13, ink)
  oval(c, -51, 11, 8, 8, '#6df3da')
  c.restore()
  c.translate(0, retreat * depth)
  for (let i = 0; i < 8; i++) {
    const dx = (i - 3.5) * 24
    const dy = i === 0 ? -15 : i === 7 ? -76 : 49 + 15 * Math.sin(ms / 125 + i)
    c.beginPath()
    c.moveTo(0, 0)
    c.quadraticCurveTo(dx * 0.85, 69, dx, dy)
    c.strokeStyle = ink
    c.lineWidth = 21
    c.stroke()
    c.strokeStyle = '#fc769d'
    c.lineWidth = 14
    c.stroke()
    oval(c, dx, dy, 5, 5, '#ffdda7')
  }
  oval(c, 0, 0, 51, 45, ink)
  oval(c, 0, 0, 46, 40, '#ff83ac')
  oval(c, -15, -24, 15, 6, '#ffb5cc')
  oval(c, 0, -3, 42, 16, ink)
  for (let i = -1; i <= 1; i += 2) {
    oval(c, i * 18, -4, 11, 10, 'white')
    oval(c, i * 18 + 4 * Math.sin(ms / 210), -3, 5, 7, ink)
  }
  oval(c, 0, 21, 14, 11, '#ffe3ac')
  oval(c, 0, 21, 7, 6, ink)
  c.restore()
}
