// The strokes every flat drawing of the fishing game is made of. No corners: a mark is a drop, a pill or a star.
type Pen = CanvasRenderingContext2D

export function oval(c: Pen, color: string, x: number, y: number, rx: number, ry = rx) {
  c.fillStyle = color
  c.beginPath()
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
  c.fill()
}
export function pill(c: Pen, color: string, x: number, y: number, w: number, h: number, r = Math.min(w, h) / 2) {
  c.fillStyle = color
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fill()
}
// A small mark in the colour that is set, where a rectangle would show its corners.
export function mark(c: Pen, x: number, y: number, w: number, h: number) {
  c.beginPath()
  c.roundRect(x, y, w, h, Math.min(Math.abs(w), Math.abs(h)) * 0.45)
  c.fill()
}
export function markFrame(c: Pen, x: number, y: number, w: number, h: number) {
  c.beginPath()
  c.roundRect(x, y, w, h, Math.min(Math.abs(w), Math.abs(h)) * 0.35)
  c.stroke()
}
// A star of four soft points, for every glint and sparkle.
export function glint(c: Pen, color: string, x: number, y: number, rx: number, ry = rx) {
  c.fillStyle = color
  c.beginPath()
  c.moveTo(x, y - ry)
  c.quadraticCurveTo(x, y, x + rx, y)
  c.quadraticCurveTo(x, y, x, y + ry)
  c.quadraticCurveTo(x, y, x - rx, y)
  c.quadraticCurveTo(x, y, x, y - ry)
  c.fill()
}

// A plant is one path, so that a see-through colour stays even where its parts meet.
// It stands at (x, base), rises by `h` and leans to `bend`; every part turns the same way round.
function stem(c: Pen, x: number, base: number, h: number, w: number, bend: number) {
  c.moveTo(x - w / 2, base)
  c.bezierCurveTo(x - w * 0.42 - bend, base - h * 0.34, x - w * 0.3 + bend * 1.6, base - h * 0.68, x + bend, base - h)
  c.bezierCurveTo(x + w * 0.42 + bend * 1.6, base - h * 0.66, x + w * 0.5 - bend, base - h * 0.32, x + w / 2, base)
  c.closePath()
}
const along = (x: number, bend: number, u: number) => x + bend * (-1.4 * u * (1 - u) * (1 - u) * 2 + 1.6 * 3 * u * u * (1 - u) + u * u * u)
function leaf(c: Pen, x: number, y: number, long: number, wide: number, turn: number) {
  const cx = x + Math.cos(turn) * long, cy = y + Math.sin(turn) * long
  c.moveTo(x, y)
  c.ellipse(cx, cy, long, wide, turn, -Math.PI, Math.PI)
}
export function kelp(c: Pen, color: string, light: string, x: number, base: number, h: number, w: number, bend: number) {
  c.fillStyle = color
  c.beginPath()
  stem(c, x, base, h, w, bend)
  const leaves = Math.max(3, Math.round(h / 34))
  for (let i = 1; i <= leaves; i++) {
    const u = i / (leaves + 0.4), side = i % 2 ? 1 : -1
    leaf(c, along(x, bend, u), base - h * u, 13 - 5 * u, 4.6 - 1.4 * u, side > 0 ? -0.72 : -2.42)
  }
  c.fill()
  c.fillStyle = light
  c.beginPath()
  for (let i = 1; i <= leaves; i += 2) {
    const u = i / (leaves + 0.4)
    leaf(c, along(x, bend, u) + 5, base - h * u - 5, 8 - 3 * u, 1.7, -0.72)
  }
  c.fill()
}
// Branches spread from a trunk and end in round, lighter tips.
export function coral(c: Pen, color: string, light: string, x: number, base: number, h: number, w: number, bend: number) {
  const arms = Math.max(3, Math.round(h / 46))
  c.lineCap = c.lineJoin = 'round'
  c.strokeStyle = color
  c.lineWidth = w
  c.beginPath()
  c.moveTo(x, base + w)
  c.bezierCurveTo(x - bend, base - h * 0.34, x + bend * 1.6, base - h * 0.68, x + bend, base - h + w / 2)
  for (let i = 0; i < arms; i++) {
    const u = (i + 0.8) / (arms + 0.6), side = i % 2 ? -1 : 1, px = along(x, bend, u), py = base - h * u, out = 19 - 7 * u
    c.moveTo(px, py)
    c.quadraticCurveTo(px + side * out, py - 2, px + side * out, py - 20)
  }
  c.stroke()
  c.fillStyle = light
  c.beginPath()
  c.moveTo(x + bend + w * 0.36, base - h + w / 2)
  c.arc(x + bend, base - h + w / 2, w * 0.36, 0, Math.PI * 2)
  for (let i = 0; i < arms; i++) {
    const u = (i + 0.8) / (arms + 0.6), px = along(x, bend, u) + (i % 2 ? -1 : 1) * (19 - 7 * u), py = base - h * u - 20
    c.moveTo(px + w * 0.36, py)
    c.arc(px, py, w * 0.36, 0, Math.PI * 2)
  }
  c.fill()
}
export function bamboo(c: Pen, color: string, light: string, x: number, base: number, h: number, w: number) {
  const parts = Math.max(3, Math.round(h / 62)), long = h / parts
  c.fillStyle = color
  c.beginPath()
  for (let i = 0; i < parts; i++) c.roundRect(x, base - h + long * i, w, long - 2.4, w * 0.34)
  for (let i = 1; i < parts; i++) {
    const y = base - h + long * i, side = i % 2 ? 1 : -1, from = side > 0 ? x + w : x
    leaf(c, from, y, 11, 3, side > 0 ? -0.5 : -2.64)
    leaf(c, from, y, 9, 2.6, side > 0 ? 0.35 : 2.8)
  }
  c.fill()
  c.fillStyle = light
  c.beginPath()
  for (let i = 0; i < parts; i++) {
    c.roundRect(x + w * 0.62, base - h + long * i + 6, w * 0.18, long - 16, w * 0.09)
    c.roundRect(x - 1.4, base - h + long * i - 2.6, w + 2.8, 3, 1.5)
  }
  c.fill()
}
// A root, or anything that tapers from a thick foot and throws one thin arm.
export function root(c: Pen, color: string, x: number, base: number, h: number, w: number, bend: number) {
  c.fillStyle = color
  c.beginPath()
  stem(c, x, base, h, w, bend)
  stem(c, along(x, bend, 0.34), base - h * 0.34, h * 0.36, w * 0.44, bend > 0 ? -13 : 13)
  c.fill()
}
// Ice growing from a wall at `x` towards `side`: a long crystal with one bright face.
export function icicle(c: Pen, color: string, light: string, x: number, y: number, long: number, wide: number, side: number) {
  c.lineJoin = 'round'
  c.lineWidth = 3
  c.fillStyle = c.strokeStyle = color
  c.beginPath()
  c.moveTo(x, y - wide * 0.5)
  c.lineTo(x + side * long * 0.72, y - wide * 0.42)
  c.lineTo(x + side * long, y)
  c.lineTo(x + side * long * 0.72, y + wide * 0.42)
  c.lineTo(x, y + wide * 0.5)
  c.closePath()
  c.fill()
  c.stroke()
  c.fillStyle = light
  c.beginPath()
  c.moveTo(x, y - wide * 0.5)
  c.lineTo(x + side * long * 0.72, y - wide * 0.42)
  c.lineTo(x + side * long, y)
  c.lineTo(x + side * long * 0.6, y - wide * 0.08)
  c.lineTo(x, y - wide * 0.12)
  c.closePath()
  c.fill()
}
