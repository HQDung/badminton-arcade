import { glint, mark, markFrame } from './softPen.hot'
import type { Lagoon } from '../lagoon/lagoon'
import { drawThief } from '../lagoon/lagoon.hot'
import { tugGoal } from '../../modes/pond/pond.hot'
import { dodgeMs, rescueMs, retreatMs, rodX, stealMs, waterline, type FishingRun } from '../../gameplay/fishing.hot'
import { cannonShiftX, cannonShiftY, rodBody, rodEnd, rodLine, rodLayout } from './rodArt.hot'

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
  // The head band and the glasses follow the round head.
  c.lineCap = 'round'
  c.strokeStyle = '#ff65bd'
  c.lineWidth = 5
  c.beginPath()
  c.moveTo(-15, -11)
  c.quadraticCurveTo(6, -15, 29, -8)
  c.stroke()
  c.strokeStyle = ink
  c.lineWidth = 3
  c.beginPath()
  c.moveTo(-11, -8)
  c.lineTo(30, -7)
  c.stroke()
  for (let i = 0; i < 2; i++) {
    const x = i * 17
    oval(c, x + 7, -6, 8, 6, ink)
    oval(c, x + 4.5 + frame * 2, -7.4, 2, 2, '#67ffed')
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
      glint(c, lights[i], x + 5, y + 2, 7)
    }
  }
  oval(c, 0, 0, 28, 28, ink)
  for (let i = -2; i <= 2; i++) {
    for (let j = -2; j <= 2; j++) {
      if (i * i + j * j > 5) continue
      c.fillStyle = lights[(i + j + 4 + Math.floor(ms / 200)) % 4]
      mark(c, i * 9 - 4, j * 9 - 4, 8, 8)
    }
  }
  oval(c, -10, -13, 6, 3.4, '#ffffff66')
  c.restore()
}

export function spray(c: Ink, x: number, y: number, t: number) {
  if (t < 0 || t >= 1) return
  c.save()
  c.globalAlpha = 1 - t * t
  for (let i = -10; i <= 10; i++) {
    const rise = (65 + 52 * Math.cos(i * 4)) * 4 * t * (1 - t)
    const width = 6 - 3.5 * t
    oval(c, x + i * (3 + t * 13) + width, y - rise + width * 1.6, width, width * 1.5, i % 2 ? '#fffcea' : '#8ef6fb')
  }
  c.strokeStyle = '#b9ffff'
  c.lineWidth = 5
  c.beginPath()
  c.ellipse(x, y + 6, 30 + t * 150, 4 + t * 15, 0, 0, Math.PI * 2)
  c.stroke()
  c.restore()
}

// The left tentacle lifts the handle (or hull) and the right one catches the
// working end. Offsets are measured from the thief for a 200-unit model.
const stolenTipX = [78, 88, 74, 77, 12, 94, 78, 78]
const stolenTipY = [-119, -146, -111, -101, -83, -132, -108, -118]
const leftGripY = [-62, -61, -85, -74, -120, -82, -74, -74]

function stolenGear(c: Ink, atlas: HTMLCanvasElement, id: number, x: number, y: number, size: number,
  sky: number, travel: number, time: number, left: number, right: number, endY: number, angler?: HTMLCanvasElement) {
  const zoom = Math.max(1, sky)
  const rig = rodLayout[id]
  const grip = rodX + (rig.gripX - rodX) * zoom
  // Pirate Cannon (#6): keep carriage & Corgi fixed on the pier; shoot only the anchor
  // down to bonk the octopus head at 25%, show bump + 3 spinning stars (30-75%), then ink.
  if (id === 6) {
    const p = travel
    const bonk = Math.min(1, p / 0.25)
    const ax = rodX + (x - rodX) * bonk
    const ay = rig.originY * sky + (y - 36 * size - rig.originY * sky) * bonk
    const recoilAge = p < 0.32 ? p : -1
    const mx = rodX + cannonShiftX(0, recoilAge) * zoom
    const my = rig.originY * sky + cannonShiftY(0, recoilAge) * sky
    c.save()
    c.translate(rodX, rig.originY * sky)
    c.scale(zoom, sky)
    rodBody(c, atlas, 6, rig.size, time, 0, false, 0, 0, 0, 0, recoilAge > 0 ? recoilAge : 0)
    c.restore()
    rodLine(c, atlas, 6, zoom, time, mx, my, ax, ay, 22, false)
    rodEnd(c, atlas, 6, ax, ay, zoom, time, 0, true, false, 1)
    if (p >= 0.3 && p <= 0.75) {
      c.save()
      c.translate(x, y - 38 * size)
      c.fillStyle = '#ff98b4'
      c.beginPath()
      c.arc(0, 0, 9 * size, 0, 6.29)
      c.fill()
      c.fillStyle = '#ffe45e'
      for (let i = 0; i < 3; i++) {
        const a = time * 8 + i * 2.094
        c.beginPath()
        c.arc(Math.cos(a) * 18 * size, Math.sin(a) * 8 * size - 10 * size, 4 * size, 0, 6.29)
        c.fill()
      }
      c.restore()
    }
    return
  }
  // Seagull Squadron (#7): keep control tower fixed on the pier; octopus grabs lead gull's feet,
  // squadron pulls upward during first 75% of scene, then ink spray.
  if (id === 7) {
    const liftT = Math.min(1, travel / 0.75)
    c.save()
    c.translate(rodX, rig.originY * sky)
    c.scale(zoom, sky)
    rodBody(c, atlas, 7, rig.size, time, 0, false, 0, 0, 0, 0, 0, angler)
    c.restore()
    const gx = x
    const gy = y - (24 + liftT * 42) * size
    rodEnd(c, atlas, 7, gx, gy, zoom, time, 0, true, true, 1)
    return
  }
  const tipX = rodX + (x + stolenTipX[id] * size - rodX) * travel
  const tipY = rig.originY * sky * (1 - travel) + (y + stolenTipY[id] * size) * travel
  if (!rig.seated && travel > 0) {
    c.strokeStyle = '#fff2a5'
    c.lineWidth = 3
    c.beginPath()
    c.moveTo(grip, 95 * sky)
    c.lineTo(grip + (x + left * size - grip) * travel, 95 * sky * (1 - travel) + (y + leftGripY[id] * size) * travel)
    c.stroke()
  }
  c.save()
  c.translate(tipX, tipY)
  const base = rig.size * (1 - travel)
  c.scale((base * zoom + 200 * size * travel) / 200, (base * sky + 200 * size * travel) / 200)
  if (travel > 0) {
    const hx = (right - stolenTipX[id]) * travel
    const hy = (endY - stolenTipY[id]) * travel
    rodLine(c, atlas, id, travel, time, 0, 0, hx, hy, 22, false)
    rodEnd(c, atlas, id, hx, hy, travel, time, 0, true, false, 1)
  }
  c.rotate(.055 * travel * Math.sin(time * 6))
  rodBody(c, atlas, id, 200, time, 0, travel > 0, Math.min(1, travel * 4))
  c.restore()
}

export function rodThief(c: Ink, run: FishingRun, surface: number, depth: number, reduced: boolean, actors: Lagoon | null = null, atlas?: HTMLCanvasElement, angler?: HTMLCanvasElement) {
  const ms = reduced ? 0 : run.motion
  const age = run.motion - run.tugAt
  const progress = reduced ? 1 : Math.min(1, age / 420)
  const tugs = run.tugs ? run.tugs - 1 + progress : 0
  const retreat = run.tugs === tugGoal(run) ? (reduced ? 1 : Math.min(1, age / retreatMs)) : 0
  const intro = reduced ? 1 : Math.min(1, (run.motion - run.feedbackAt) / stealMs)
  const dive = intro * intro * (3 - 2 * intro)
  const x = 320 + dive * 64 * Math.sin(ms / 730) * (1 - tugs / tugGoal(run))
  const y = surface + depth * (0.72 - tugs * 0.075) * dive
  const size = Math.min(1.15, depth / 320) * (0.8 + 0.2 * dive)
  const lift = Math.min(1, retreat * 2)
  const id = atlas && run.gear ? run.gear.rodId : -1
  const left = id === 4 ? -72 : -65
  const right = id === 4 ? 58 : 90
  const endY = id === 4 ? -27 : -46
  c.save()
  if (atlas && id >= 0) {
    // Close the short gap to the pier first, then descend with the tentacles.
    const reach = Math.min(1, intro * 3)
    stolenGear(c, atlas, id, x, y, size, surface / waterline, reach * (1 - lift), ms / 1000, left, right, endY, angler)
  } else {
    const gripY = y - (actors?.loaded ? 66 : 44) * size
    const rodY = gripY + (surface - 42 - gripY) * lift
    stolenPole(c, x, rodY, surface, size, ms)
  }
  if (!reduced) spray(c, x, surface + depth * 0.78, (retreat - 0.52) / 0.48)
  const bodyY = y + depth * retreat * retreat - 55 * Math.sin(retreat * Math.PI)
  // The thief charges at the end of the safe window. A late rescue still releases ink.
  const rescued = run.tugs === tugGoal(run)
  const late = run.tugAt - run.feedbackAt > stealMs + dodgeMs
  const charge = rescued ? retreat : (run.motion - run.feedbackAt - stealMs - dodgeMs) / (rescueMs - dodgeMs)
  if (run.stage && charge > 0 && (!rescued || late)) {
    const travel = reduced ? 0.5 : Math.min(1, charge)
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4
      const distance = (40 + i * 13) * travel
      const px = x + Math.cos(a) * distance
      const py = bodyY + Math.sin(a) * distance - travel * travel * depth * 0.28
      const r = (6 + i * 1.6) * travel
      oval(c, px, py, r, r * 1.25, '#190f32')
      oval(c, px - r * 0.2, py - r * 0.6, r * 0.45, r * 0.24, '#855492')
    }
  }
  c.translate(x, bodyY)
  c.scale(size, size)
  for (let i = 0; i < 8; i++) {
    // The Forma body already has animated lower arms. Only extend its gripping pair.
    if (actors?.loaded && i > 0 && i < 7) continue
    const gripping = id >= 0 && (i === 0 || i === 7)
    const dx = gripping ? (i === 0 ? left : right) : (i - 3.5) * 24
    const dy = gripping ? (i === 0 ? leftGripY[id] : endY) : actors?.loaded ? (i === 0 ? -33 : -94) :
      i === 0 ? -15 : i === 7 ? -76 : 49 + 15 * Math.sin(ms / 125 + i)
    c.lineCap = 'round'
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
  if (actors?.loaded) {
    drawThief(c, actors, 204)
    c.restore()
    return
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

function stolenPole(c: Ink, x: number, rodY: number, surface: number, size: number, ms: number) {
  c.lineWidth = 5
  c.lineCap = 'round'
  c.strokeStyle = '#fff2a5'
  c.beginPath()
  c.moveTo(265, surface - 42)
  c.lineTo(x, rodY)
  c.stroke()
  c.save()
  c.translate(x, rodY)
  c.scale(size, size)
  c.rotate(-0.38 + 0.13 * Math.sin(ms / 230))
  // Thick at the grip, thin at the tip.
  c.fillStyle = '#ffc550'
  c.beginPath()
  c.moveTo(-84, -6)
  c.quadraticCurveTo(0, -5, 88, -1.4)
  c.quadraticCurveTo(91, 0, 88, 1.4)
  c.quadraticCurveTo(0, 5, -84, 6)
  c.quadraticCurveTo(-90, 0, -84, -6)
  c.fill()
  c.fillStyle = '#8b5a3a'
  c.beginPath()
  c.roundRect(-86, -7, 30, 14, 6)
  c.fill()
  oval(c, -51, 11, 13, 13, ink)
  oval(c, -51, 11, 8, 8, '#6df3da')
  c.restore()
}

export function paintItem(c: Ink, kind: 'bomb' | 'shield' | 'can' | 'tire', time: number) {
  c.save()
  if (kind === 'bomb') {
    oval(c, 0, 0, 27 + 2 * Math.sin(time * 7), 27, '#ff33335c')
    c.fillStyle = ink
    mark(c, -7, -24, 14, 9)
    c.lineCap = 'round'
    c.strokeStyle = '#ffc269'
    c.lineWidth = 3
    c.beginPath()
    c.moveTo(0, -22)
    c.quadraticCurveTo(-3, -27, 1, -30)
    c.stroke()
    const flash = 5 + 2 * Math.cos(time * 13)
    oval(c, 1, -30, flash, flash, '#ff5739')
    oval(c, 0, 0, 21, 21, '#ff8764')
    oval(c, 0, 0, 18, 18, '#48142e')
    oval(c, -1, -2, 16, 14, '#d52040')
    oval(c, -10, -9, 4, 3, '#ffa47e')
    c.fillStyle = '#fff1b5'
    mark(c, -3, -11, 6, 13)
    mark(c, -3, 6, 6, 5)
  } else if (kind === 'shield') {
    oval(c, 0, 0, 24, 24, '#67ffeb48')
    c.fillStyle = '#067ca1'
    c.strokeStyle = '#9affed'
    c.lineWidth = 4
    c.beginPath()
    c.moveTo(0, -19)
    c.lineTo(17, -13)
    c.quadraticCurveTo(17, 11, 0, 21)
    c.quadraticCurveTo(-17, 11, -17, -13)
    c.closePath()
    c.fill()
    c.stroke()
    c.fillStyle = 'white'
    mark(c, -3, -9, 6, 17)
    mark(c, -9, -4, 18, 6)
  } else if (kind === 'can') {
    c.rotate(0.42)
    c.fillStyle = '#ba5542'
    c.beginPath()
    c.moveTo(-10, -14)
    c.bezierCurveTo(-11, -5, -9, 5, -10, 14)
    c.quadraticCurveTo(0, 19, 10, 14)
    c.bezierCurveTo(9, 5, 11, -5, 10, -14)
    c.closePath()
    c.fill()
    c.fillStyle = '#e3e5ce'
    c.beginPath()
    c.moveTo(-10, -4)
    c.quadraticCurveTo(0, 1, 10, -4)
    c.lineTo(10, 4)
    c.quadraticCurveTo(0, 9, -10, 4)
    c.closePath()
    c.fill()
    oval(c, 0, -14, 10, 3.6, '#f4f5e4')
    oval(c, 0.6, -13.4, 7, 2.3, '#773041')
  } else {
    c.rotate(time * 1.6)
    c.lineWidth = 16
    c.strokeStyle = '#ffa877'
    c.beginPath()
    c.arc(0, 0, 15, 0, 2 * Math.PI)
    c.stroke()
    c.lineWidth = 12
    c.strokeStyle = '#25233d'
    c.beginPath()
    c.arc(0, 0, 15, 0, 2 * Math.PI)
    c.stroke()
    c.strokeStyle = '#63627a'
    c.lineWidth = 3
    for (let i = 0; i < 10; i++) {
      c.rotate(Math.PI / 5)
      markFrame(c, -2, -19, 3, 4)
    }
  }
  c.restore()
}

export function paintBlast(c: Ink, x: number, y: number, age: number, reduced: boolean) {
  const t = reduced ? 0.35 : age / 700
  c.save()
  c.translate(x, y)
  c.globalAlpha = 1 - age / 700
  c.lineWidth = 7 * (1 - t)
  c.strokeStyle = '#fff6ca'
  c.beginPath()
  c.arc(0, 0, 25 + 118 * t, 0, Math.PI * 2)
  c.stroke()
  for (let i = 0; i < 14; i++) {
    c.rotate(Math.PI / 7)
    oval(c, 0, 25 + t * (85 + i % 4 * 22), 4, 6, '#afffff')
    oval(c, 0, 38 * t, 14 * (1 - t), (33 + i % 2 * 24) * (1 - t), '#ff7431')
  }
  oval(c, 0, 0, 34 * (1 - t), 34 * (1 - t), '#fff397')
  c.restore()
}

export function paintInk(c: Ink, run: FishingRun, surface: number, depth: number, reduced: boolean, scale = 1) {
  c.save()
  c.scale(scale, 1)
  c.beginPath()
  c.rect(0, surface, 640, depth)
  c.clip()
  c.translate(320, surface)
  c.scale(run.inkSide, 1)
  if (run.squidIn <= 800 && run.motion >= run.safeUntil && (run.phase === 'aim' || run.phase === 'cast' || run.phase === 'reel')) {
    const t = reduced ? 1 : 1 - run.squidIn / 800
    c.translate(-265 + t * 100, depth * 0.38)
    c.scale(1 + t * 0.4, 1 + t * 0.4)
    for (let i = -2; i <= 2; i++) {
      oval(c, i * 8, 16 + 4 * Math.sin(i + t * 9), 4, 13, '#be73ef')
    }
    oval(c, 0, -8, 21, 27, ink)
    oval(c, 0, -8, 18, 24, '#e597ff')
    oval(c, 0, 0, 16, 9, ink)
    oval(c, -7, -1, 4, 5, '#fff')
    oval(c, 7, -1, 4, 5, '#fff')
    c.fillStyle = '#ffdc6a'
    mark(c, -4, -64, 8, 15)
    mark(c, -4, -45, 8, 5)
  }
  if (run.inkLeft > 0) {
    c.scale(1, depth / 384)
    const t = reduced ? 0.5 : 1 - run.inkLeft / (run.stage ? 4000 : 3000)
    c.translate(0, 178)
    const spread = Math.min(1, t * 19 + 0.15)
    c.scale(spread, spread)
    c.translate(0, -178)
    c.globalAlpha = Math.min(0.96, run.inkLeft / 800)
    // Uneven radial splashes connect the wet pool to its outer droplets.
    c.fillStyle = '#180f31'
    c.beginPath()
    for (let k = 0; k < 96; k++) {
      const angle = k * Math.PI / 48
      const reach = 1 + 0.15 * Math.sin(k * 2.68) + (k % 7 === 0 ? 0.38 : 0)
      c.lineTo(Math.cos(angle) * 224 * reach, 165 + Math.sin(angle) * 115 * reach + t * 36)
    }
    c.closePath()
    c.fill()
    for (let j = 0; j < 36; j++) {
      const x = 258 * Math.sin(j * 7.3)
      const y = 158 + 131 * Math.cos(j * 3.4) + 44 * t * t
      const r = 5 + j % 6 * 3
      oval(c, x, y, r, r, '#180f31')
      oval(c, x - r / 3, y - r / 2, r / 3, r / 6, '#8468a2')
    }
    for (let i = 0; i < 5; i++) {
      const x = 200 - i * 98
      const y = 134 + Math.sin(i * 3.8) * 65 + t * 46
      oval(c, x, y, 111 - i * 4, 103, '#180f31')
      for (let j = 0; j < 5; j++) {
        const drop = (35 + 94 * t * t) * (1 + 0.45 * Math.sin(i * 3 + j))
        const dripX = x - 62 + j * 30
        oval(c, dripX, y + 72, 7 + j, drop, '#180f31')
        oval(c, dripX, y + 70 + drop, 6, 8, '#180f31')
        oval(c, dripX - 3, y + 68 + drop, 1.5, 3, '#614783')
      }
      oval(c, x - 46, y - 72, 25, 5, '#604785')
      oval(c, x - 21, y + 68, 12, 30 + t * 38, '#211538')
      oval(c, x + 58, y - 83, 13, 12, '#211538')
      oval(c, x + 12, y - 55, 22, 6, '#49305e')
    }
  }
  c.restore()
}
