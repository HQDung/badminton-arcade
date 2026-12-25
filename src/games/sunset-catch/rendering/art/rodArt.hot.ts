import { mark } from './softPen.hot'
import { rodCells } from '../../gameplay/fishingRods'

// Ordered like rods. tipX/Z locate the working end in the four-unit Forma
// cell. On the pier it sits at (rodX, originY), with gripX at the hand or cab.
export const rodLayout = [
  { size: 124, head: 36, tipX: 1.54, tipZ: .51, originY: 57, gripX: 233, seated: false, tilt: .52 }, // Bamboo
  { size: 122, head: 33, tipX: 1.56, tipZ: .84, originY: 60, gripX: 260, seated: true, tilt: .26 }, // Crane
  { size: 128, head: 56, tipX: 1.51, tipZ: -.09, originY: 86, gripX: 224, seated: false, tilt: .46 }, // Hand
  { size: 142, head: 29, tipX: 1.47, tipZ: -.36, originY: 77, gripX: 219, seated: false, tilt: .37 }, // Frog
  { size: 146, head: 38, tipX: .32, tipZ: -.9, originY: 102, gripX: 308, seated: true, tilt: .17 }, // UFO
  { size: 143, head: 56, tipX: 1.52, tipZ: .64, originY: 46, gripX: 207, seated: false, tilt: .27 }, // Claw
] as const
const lines = ['#ffd47e', '#8a91a5', '', '#ff5699', '', '#675374']
const dash = [3, 4]
const forkHeight = 30
const effectY = 7 * 128

function model(ctx: CanvasRenderingContext2D, atlas: HTMLCanvasElement, cell: number, x: number, y: number, size: number) {
  ctx.drawImage(atlas, cell % 4 * 128, Math.floor(cell / 4) * 128, 128, 128, x - size / 2, y - size / 2, size, size)
}

function glow(ctx: CanvasRenderingContext2D, atlas: HTMLCanvasElement, x: number, y: number, w: number, h: number) {
  ctx.drawImage(atlas, 128, effectY, 128, 128, x - w / 2, y - h / 2, w, h)
}

// Cell 7: the boom lies right of the cab and above the deck.
const cranePixel = rodLayout[1].size / 128
const craneDx = (64 + 32 * rodLayout[1].tipX - 50) * cranePixel
const craneDy = (64 - 32 * rodLayout[1].tipZ - 66) * cranePixel

export function craneShiftX(angle: number) {
  return craneDx * (Math.cos(angle) - 1) - craneDy * Math.sin(angle)
}

export function craneShiftY(angle: number) {
  return craneDx * Math.sin(angle) + craneDy * (Math.cos(angle) - 1)
}

export function rodBody(ctx: CanvasRenderingContext2D, atlas: HTMLCanvasElement, id: number, size: number, time: number,
  angle: number, pulling: boolean, extension: number, drop = 0, brace = 0, boom = 0, flex = 0) {
  ctx.save()
  const u = size / 4
  const x = -rodLayout[id].tipX * u
  const y = rodLayout[id].tipZ * u
  if (id === 4) ctx.rotate(brace * .09 + angle * .12 + .04 * Math.sin(time * 3))
  // Bend the shaft in contiguous slices, leaving the handle fixed.
  if (id === 0 && (drop || flex)) {
    const left = x - size / 2
    const span = 320 - rodLayout[0].gripX
    // Split at the palm and cable anchor as well as regular atlas strips.
    // Flex is zero outside the shaft, so the grip and both endpoints stay fixed.
    let a = left
    for (let i = 0; i < 35 && a < left + size - .00001; i++) {
      let b = Math.min(left + size, left + (Math.floor((a - left) * 32 / size + .00001) + 1) * size / 32)
      if (a < -span && b > -span) b = -span
      if (a < 0 && b > 0) b = 0
      const t = Math.max(0, 1 + a / span)
      const end = Math.max(0, 1 + b / span)
      ctx.save()
      ctx.translate(a, drop * (t * t - 1) + bambooFlexY(a, -span, flex))
      ctx.transform(1, (drop * (end * end - t * t) + bambooFlexY(b, -span, flex) - bambooFlexY(a, -span, flex)) / (b - a), 0, 1, 0, 0)
      ctx.drawImage(atlas, 256 + (a - left) * 128 / size, 128, (b - a) * 128 / size, 128, 0, y - size / 2, b - a + .35, size)
      ctx.restore()
      a = b
    }
    ctx.restore()
    return
  }
  if (id === 2 && pulling) ctx.rotate(.075 * brace)

  const cell = id === 3 && extension < 1 ? (extension === 0 ? 21 : 22) : rodCells[id]
  if (id === 1 && boom) {
    const px = cranePixel
    ctx.save()
    ctx.translate(-craneDx, -craneDy)
    ctx.save()
    ctx.rotate(boom)
    ctx.drawImage(atlas, 434, 128, 78, 66, 0, -66 * px, 78 * px, 66 * px)
    ctx.restore()
    ctx.drawImage(atlas, 384, 128, 50, 66, -50 * px, -66 * px, 50 * px, 66 * px)
    ctx.drawImage(atlas, 384, 194, 128, 62, -50 * px, 0, 128 * px, 62 * px)
    ctx.restore()
  } else model(ctx, atlas, cell, x, y, size)
  if (id === 4) {
    ctx.globalAlpha = extension ? 1 : .65 + Math.sin(time * 4) * .15
    glow(ctx, atlas, 0, 0, u * 2.2, u * .7)
  }
  if (id === 1 && (brace || boom)) {
    ctx.save()
    ctx.translate(-craneDx, -craneDy)
    ctx.rotate(-brace * 3)
    ctx.fillStyle = '#422e45'
    ctx.beginPath()
    ctx.arc(0, 0, 6, 0, 6.29)
    ctx.fill()
    ctx.fillStyle = '#ffd47e'
    mark(ctx, -5, -1, 10, 2)
    ctx.restore()
  }
  if (id === 1 || id === 5) {
    const lamp = id === 1
    ctx.fillStyle = lamp ? '#ffe48b' : '#fff58a'
    ctx.globalAlpha = .55 + .44 * Math.cos(time * (pulling ? 16 : 6))
    if (lamp) {
      ctx.beginPath()
      ctx.arc(x - 1.18 * u, y - .97 * u, .19 * u, 0, 6.29)
      ctx.fill()
    } else {
      for (let i = 0; i < 7; i++) {
        if (i === 3) continue
        if (time && (i + Math.floor(time * 8)) % 3) continue
        mark(ctx, x + (i * .29 - 1.69) * u, y - 1.22 * u, .12 * u, .12 * u)
      }
    }
  }
  ctx.restore()
}

// Project a continuous helix along the arm. The turns spread as it extends.
// Near coils merge when compressed to avoid a solid column of subpixel strokes.
function spring(ctx: CanvasRenderingContext2D, length: number, u: number, time: number, pulling: boolean, release: boolean) {
  if (length <= 0) return
  const turns = Math.min(22, Math.max(2, Math.floor(length / (5 * u))))
  const pitch = length / turns
  const radius = u * (6.5 - Math.min(2, pitch / (12 * u)))
  const ripple = pulling ? 27 : 11
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (let face = 0; face < 2; face++) {
    ctx.beginPath()
    for (let i = 0; i < turns; i++) {
      const step = i / turns
      const next = (i + 1) / turns
      const from = pitch * (i + .29 * Math.sin(time * ripple - step * 7) * Math.sin(Math.PI * step))
      const to = pitch * (i + 1 + .29 * Math.sin(time * ripple - next * 7) * Math.sin(Math.PI * next))
      const mid = (from + to) / 2
      if (face === 0) {
        ctx.moveTo(i ? -radius : 0, from)
        ctx.bezierCurveTo(-radius, mid + u, radius, mid + u, radius, mid)
      } else {
        ctx.moveTo(radius, mid)
        ctx.bezierCurveTo(radius, mid - u, -radius, mid - u, i + 1 === turns ? 0 : -radius, to)
      }
    }
    ctx.lineWidth = (face ? 3.6 : 3) * u
    ctx.strokeStyle = '#272241'
    ctx.stroke()
    ctx.lineWidth = (face ? 2.1 : 1.55) * u
    ctx.strokeStyle = face ? (release ? '#ff947c' : '#fcf6ee') : '#8693ac'
    ctx.stroke()
  }
}

// The light column, pool and motes are behind the fish. Only the rim overlaps it.
function tractorLight(ctx: CanvasRenderingContext2D, atlas: HTMLCanvasElement, length: number, u: number, time: number,
  radius: number, release: boolean) {
  if (length <= 0) return
  const lit = radius > 0
  const width = (lit ? Math.max(84, radius * 3.8) : 48) * u * (1 + .045 * Math.sin(time * 9))
  const foot = length + (lit ? radius * .68 * u : 0)
  ctx.imageSmoothingEnabled = true
  ctx.globalAlpha = lit ? .9 : .58
  ctx.drawImage(atlas, 0, effectY, 128, 128, -width / 2, 0, width, foot)
  glow(ctx, atlas, 0, foot, width * 1.15, width * .29)
  glow(ctx, atlas, 0, 0, width * .68, 17 * u)
  ctx.fillStyle = release ? '#ff8065' : '#ecffc1'
  for (let i = 0; i < 9; i++) {
    const f = 1 - (time * .92 + i * .37) % 1
    const x = width * (.1 + .21 * f) * Math.cos(i * 4.2 + time * 1.8)
    mark(ctx, x, f * foot, 1.8 * u, u * (2 + f * 2))
  }
}

// Draw from the model's outlet to the projected terminal. Only cables use slack.
export function rodLine(ctx: CanvasRenderingContext2D, atlas: HTMLCanvasElement, id: number, u: number, time: number,
  originX: number, originY: number, x: number, y: number, radius: number, release: boolean,
  entryX = originX, entryY = originY, slack = 0, load = 0) {
  const pulling = radius > 0
  ctx.save()
  if (id === 2 || id === 4) {
    const dy = y - originY - (id === 2 && pulling ? forkHeight * u : 0)
    const length = Math.hypot(x - originX, dy)
    ctx.translate(originX, originY)
    ctx.rotate(-Math.atan2(x - originX, dy))
    if (id === 2) spring(ctx, length - (pulling ? 0 : 17) * u, u, time + load * .08, pulling, release)
    else tractorLight(ctx, atlas, length, u * (1 - .14 * load), time, radius, release)
  } else {
    ctx.beginPath()
    ctx.moveTo(originX, originY)
    ctx.lineTo(entryX, entryY)
    // Attach the cable at the pink motor housing, above the prize.
    const cableEnd = id === 5 ? y - (pulling ? 24 : 20) * u : y
    ctx.quadraticCurveTo((entryX + x) / 2 + slack * (1 - Math.min(1, load)) + (pulling ? Math.sin(time * 150) * (.5 + 2.5 * Math.min(1, load)) * u : 0), (entryY + cableEnd) / 2, x, cableEnd)
    ctx.lineCap = 'round'
    ctx.lineWidth = (id === 3 ? 7 - 2 * load : 4) * u
    ctx.strokeStyle = '#392344'
    ctx.stroke()
    ctx.lineWidth -= 2 * u
    ctx.strokeStyle = load > .85 ? '#ff725e' : load > .45 ? '#ffc16a' : release ? '#ff8c73' : lines[id]
    ctx.stroke()
    if (id === 1 || id === 5) {
      ctx.lineWidth = u
      ctx.strokeStyle = '#251f37'
      ctx.setLineDash(dash)
      ctx.lineDashOffset = time * (pulling ? 48 : 9) - load * 8
      ctx.stroke()
    }
  }
  ctx.restore()
}

// Split the spring just above the fish. The cuffs face outwards and the
// fingertips curl in from either side, leaving the middle of the catch visible.
function grabPair(ctx: CanvasRenderingContext2D, atlas: HTMLCanvasElement, cell: number, unit: number, grip: number, perfect: boolean) {
  ctx.scale(unit, unit)
  const reach = 29 - 10 * grip
  const wrist = reach + 11
  ctx.beginPath()
  for (let side = -1; side <= 1; side += 2) {
    ctx.moveTo(0, -forkHeight)
    ctx.quadraticCurveTo(side * wrist, -forkHeight, side * wrist, -11)
  }
  ctx.lineWidth = 6
  ctx.strokeStyle = '#272241'
  ctx.stroke()
  ctx.lineWidth = 3
  ctx.strokeStyle = perfect ? '#ffdc60' : '#c4e4ff'
  ctx.stroke()
  for (let side = -1; side <= 1; side += 2) {
    ctx.save()
    ctx.translate(side * reach, -3)
    ctx.scale(side, 1)
    ctx.rotate(.88 + grip * .24)
    model(ctx, atlas, cell, 0, 0, 42)
    ctx.restore()
  }
}

export function rodEnd(ctx: CanvasRenderingContext2D, atlas: HTMLCanvasElement, id: number, x: number, y: number,
  unit: number, time: number, angle: number, caught: boolean, perfect: boolean, grip = 0) {
  ctx.save()
  ctx.translate(x, y)
  const size = rodLayout[id].head * unit
  const u = size / 4
  if (!caught && id !== 4 && id !== 5) ctx.rotate(-angle)
  if (id === 0) ctx.translate(0, .16 * u * Math.sin(time * 6))
  if (id === 4) {
    ctx.globalAlpha = .62
    ctx.translate(0, caught ? 1.16 * u : 0)
    ctx.scale(caught ? 1.38 : .83, .8)
    glow(ctx, atlas, 0, 0, size * 1.55, size * .48)
  }
  let cell = 12 + id
  if (id === 2 || id === 5) {
    const claw = id === 5
    if (grip > .7) cell = claw ? 18 : 19
    else if (grip > .24) cell = claw ? 24 : 23
    if (!claw && caught) {
      grabPair(ctx, atlas, cell, unit, grip, perfect)
      ctx.restore()
      return
    }
    const flex = Math.sin(grip * Math.PI)
    ctx.scale(1 + .1 * flex, 1 - .1 * flex)
  }
  if (caught && id === 3) ctx.scale(1 + .24 * Math.sin(grip * Math.PI), 1)
  const lift = id === 5 ? .28 : id === 4 ? 0 : .86
  model(ctx, atlas, cell, 0, caught ? -lift * u : 0, size)
  if (id === 1) {
    ctx.save()
    ctx.translate(0, (caught ? -1.8 : -.94) * u)
    ctx.rotate(time * (caught ? -14 : 4))
    ctx.fillStyle = '#392344'
    ctx.beginPath()
    ctx.arc(0, 0, .32 * u, 0, 6.29)
    ctx.fill()
    ctx.fillStyle = '#d3e0ed'
    mark(ctx, -.26 * u, -.075 * u, .52 * u, .15 * u)
    ctx.restore()
  }
  if (caught && id === 3) {
    for (let i = 0; i < 3; i++) model(ctx, atlas, 15, (i - 1) * u * 1.4, -(2 + (time * 3 + i) % 3) * u, 1.15 * u)
  }
  ctx.restore()
}

// Visual easing only. The landing tick and the hit radius are shared by every rod.
export function catchLift(progress: number, hold: number) {
  const t = Math.min(1, Math.max(0, (progress - hold) / (1 - hold)))
  return t * t * (2 - t)
}

export function previewRod(ctx: CanvasRenderingContext2D, atlas: HTMLCanvasElement, id: number, time: number) {
  ctx.setTransform(2, 0, 0, 2, 0, 0)
  ctx.clearRect(0, 0, 300, 208)
  const beam = id === 4
  const frog = id === 3
  const hand = id === 2 || id === 5
  const cycle = time ? time % 3.6 : 1.5
  const caught = cycle >= 1.55 && cycle < 3.18
  const open = Math.max(0, Math.min(1, (cycle - .55) * 6, (3.32 - cycle) * 7))
  const idle = open === 0
  const grip = caught ? Math.min(1, (cycle - 1.55) * 4.4) : hand ? 1 - open : 0
  const drop = Math.max(0, Math.min(1, (cycle - .58) / .97))
  const lift = catchLift((cycle - 1.55) / 1.63, beam ? .32 : .14)
  const top = beam ? 119 : frog || id === 2 ? 87 : id === 5 ? 56 : 44
  const parked = hand ? 50 : frog || beam ? 0 : 37
  const end = parked + (164 - top - parked) * drop * drop * (1 - lift)
  ctx.translate(beam ? 164 : id === 2 ? 207 : 226, top)
  const showLine = parked > 0 || !idle
  if (showLine) rodLine(ctx, atlas, id, 1.4, time, 0, 0, 0, end, caught ? 20 : 0, false)
  if (cycle > .2 && cycle < 3.18) {
    ctx.save()
    ctx.translate(caught ? 0 : -55 * (1 - drop), caught ? end : 164 - top)
    if (caught) ctx.rotate(Math.sin(time * (beam ? 36 : 13)) * (beam ? .42 : .2))
    ctx.globalAlpha = Math.min(1, (cycle - .2) * 4, (3.18 - cycle) * 5)
    model(ctx, atlas, 30, 0, 0, 84)
    ctx.restore()
  }
  if (showLine && end > 10) rodEnd(ctx, atlas, id, 0, end, 1.45, time, 0, caught, false, grip)
  rodBody(ctx, atlas, id, beam ? 174 : id === 5 ? 184 : id === 1 ? 172 : 208, time, 0, caught, open)
}

export function bambooFlexY(x: number, grip: number, flex: number) {
  if (x <= grip || x >= 0) return 0
  return flex * Math.sin(Math.PI * (x - grip) / -grip)
}
