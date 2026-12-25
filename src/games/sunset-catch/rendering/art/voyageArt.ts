import type { Voyage } from '../../modes/voyage/voyage.hot'
import type { Tool } from '../../modes/voyage/voyage'

// Drawn while the 3D models load or where WebGL is missing. Only the current coast. A cell is 32 × 24 units, with two animation frames.
export function paintCoastAtlas(atlas: HTMLCanvasElement, v: Pick<Voyage, 'coast'>) {
  atlas.width = 256
  atlas.height = 384
  const context = atlas.getContext('2d')
  if (!context) return false
  const c = context
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.clearRect(0, 0, 256, 384)
  c.scale(4, 4)
  c.lineCap = c.lineJoin = 'round'
  const ink = '#192448', white = '#fffad4', gold = '#ffc43b', red = '#ff594d', mint = '#7cffe5'
  const oval = (x: number, y: number, rx: number, ry: number, color: string, turn = 0) => { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2); c.fill() }
  const pill = (x: number, y: number, w: number, h: number, color: string, r = Math.min(w, h) / 2) => { c.fillStyle = color; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill() }
  // A closed smooth outline through `points`: each one is the corner a curve bends round.
  function blob(color: string, ...points: number[]) {
    const n = points.length / 2, mid = (i: number): [number, number] => { const a = i % n, b = (i + 1) % n; return [(points[a * 2] + points[b * 2]) / 2, (points[a * 2 + 1] + points[b * 2 + 1]) / 2] }
    c.fillStyle = color
    c.beginPath()
    c.moveTo(...mid(n - 1))
    for (let i = 0; i < n; i++) c.quadraticCurveTo(points[i * 2], points[i * 2 + 1], ...mid(i))
    c.fill()
  }
  function line(color: string, width: number, ...points: number[]) {
    c.strokeStyle = color
    c.lineWidth = width
    c.beginPath()
    c.moveTo(points[0], points[1])
    for (let i = 2; i < points.length; i += 4) c.quadraticCurveTo(points[i], points[i + 1], points[i + 2], points[i + 3])
    c.stroke()
  }
  const eye = (x: number, y: number, r = 1.5) => { oval(x, y, r, r, white); oval(x + r * 0.2, y, r * 0.62, r * 0.66, ink); oval(x + r * 0.42, y - r * 0.32, r * 0.2, r * 0.2, '#ffffff') }
  const star = (x: number, y: number, r: number, color: string) => { c.fillStyle = color; c.beginPath(); c.moveTo(x, y - r); for (const [a, b] of [[r, 0], [0, r], [-r, 0], [0, -r]]) c.quadraticCurveTo(x, y, x + a, y + b); c.fill() }
  // The light comes from above: a pale back and a darker belly inside the outline just filled.
  function shade(y: number, reach: number) {
    c.save()
    c.clip()
    oval(0, y + reach * 1.5, 17, reach, '#19244830')
    oval(1, y - reach * 1.55, 14, reach, '#ffffff38')
    c.restore()
  }
  function creature(name: string, flap: number, boss: boolean) {
    const body = name === 'Jellyfish' ? '#f6acff' : boss ? gold : v.coast.color
    const fin = boss ? v.coast.color : '#ff8154'
    switch (name) {
      case 'Jellyfish': case 'Moon Jelly': case 'Glow Squid': case 'Abyss Kraken':
        for (let i = -2; i <= 2; i++) line(i % 2 ? mint : body, 1.5, i * 3, 0, i * 3 + flap * 2, 4, i * 3.2, 6, i * 3.4 - flap * 2, 8, i * 3.4, 9)
        blob(body, -9, 2, -10, -9, 0, -12, 10, -9, 9, 2, 0, 3.4); shade(-3, 5)
        pill(-8.4, 0, 16.8, 2.2, mint); oval(-3.6, -7, 2.4, 1.3, '#ffffff77', -0.5)
        eye(-3, -2.6); eye(3, -2.6)
        break
      case 'Seahorse': case 'Leaf Dragon': case 'Crystal Eel':
        line(body, 2.4, -2, 4, -5, 9, 0, 10, 4, 10, 3, 7)
        blob(fin, -4, -5, -10, -5 + flap, -9, 3 + flap, -4, 3)
        blob(body, -3, -8, 4, -5, 3, 5, -2, 8, -6, 2, -5, -4); shade(0, 5)
        blob(body, -4, -5, -4, -11, 4, -11, 5, -6, 10, -5, 10, -2.6, 3, -3)
        for (let i = 0; i < 3; i++) line('#ffffff66', 0.8, -3.6, -1 + i * 2.4, -0.8, 0 + i * 2.4, 2, -1 + i * 2.4)
        eye(1.6, -6.8)
        if (boss) for (let i = 0; i < 4; i++) blob(mint, -5, -9 + 4 * i, -10 + i, -9 + 4 * i, -5, -6 + 4 * i)
        break
      case 'Red Shrimp': case 'Ember Lobster':
        for (let i = 0; i < 5; i++) line(white, 0.9, i * 3 - 7, 1, i * 3 - 8, 4, i * 3 - 8 + flap, 6)
        blob(red, -8, 0, -14, 0 + flap, -14, 6 + flap, -8, 4)
        for (let i = 0; i < 5; i++) oval(i * 3 - 7, Math.abs(i - 2) * 0.8 - 1, 3, 3.6, i % 2 ? red : body)
        blob(body, 3, -6, 11, -5, 13, -1, 9, 3, 3, 3); eye(8.4, -2.6)
        line(white, 0.8, 11, -4, 14, -9, 4, -10)
        if (boss) for (const y of [1, 6]) { line(red, 1.8, 7, 2, 10, y, 12, y); blob(red, 11, y - 2 + flap, 16, y - 3 + flap, 15, y, 16, y + 2, 11, y + 2) }
        break
      case 'Hermit Crab': case 'Anchor Crab': case 'Wreck Guardian':
        for (const side of [-1, 1]) {
          for (let k = 0; k < 3; k++) line(red, 1.2, side * 5, 2, side * (10 - k * 2), 2 + k, side * (10 - k * 2), 6 + k * 0.6 + flap * 0.5)
          line(red, 1.8, side * 6, 0, side * 10, 0, side * 10, -4)
          c.fillStyle = red; c.beginPath(); c.moveTo(side * 10, -5); c.arc(side * 10, -6, 3.2, -Math.PI / 2 + 0.4 + flap * 0.12, Math.PI * 1.5 - 0.4 - flap * 0.12); c.fill()
        }
        blob(boss ? '#577c99' : '#c06a56', -6, -3, -6, -11, 6, -11, 6, -3)
        line('#ffffff55', 1, -3, -7, 0, -10, 3, -7)
        blob(body, -8, -3, 0, -6.5, 8, -3, 8, 4, 0, 7, -8, 4); shade(0, 4)
        eye(-3, -2.4); eye(3, -2.4)
        if (boss) { line(ink, 1.3, 0, 0, 0, 2, 0, 5); line(ink, 1.3, -3, 3, 0, 7, 3, 3) }
        break
      case 'Celestial Ray': case 'Phantom Manta':
        line(mint, 1, -6, 0, -11, flap * 2, -15, flap)
        blob('#6362ce', 9, 0, 3, -11 - flap, -8, -9 - flap, -5, 0, -8, 9 + flap, 3, 11 + flap)
        blob('#797df0', 11, -3, 4, -7, -6, 0, 4, 7, 11, 3); shade(0, 4)
        eye(6.4, -2.4); star(-1, 0, 3.4, gold)
        break
      case 'Chrono Nautilus':
        for (let i = -1; i <= 1; i++) line('#6e83a6', 1.2, 7, i * 1.5, 11, i * 2 + flap, 14, i * 3 + flap)
        oval(-1, 0, 10, 9, '#f6ecc9'); shade(0, 5)
        line('#c67c3a', 3, 7, 3, 4, 8, -3, 7, -9, 4, -6, -3, -2, -7, 3, -2, 3, 2, -1, 1)
        blob('#c67c3a', 5, -4, 13, -4, 13, 4, 5, 4); eye(9.4, -1)
        break
      case 'Magma Coelacanth':
        blob('#d87a38', -6, -1, -14, -8 + flap, -12, 0, -14, 8 + flap, -6, 1)
        blob('#e68c44', -5, -4, -3, -11, 2, -11, 3, -4)
        blob('#241e3c', -10, 0, -4, -9, 8, -8, 14, 0, 8, 7, -4, 8); shade(0, 5)
        for (let i = 0; i < 3; i++) line('#ff9a3c', 1, -5 + i * 4, -3, -3 + i * 4, 0, -5 + i * 4, 3)
        oval(11, 1, 2, 1, '#fff5d6'); eye(7.6, -2.2)
        break
      case 'Astral Kraken':
        for (let i = -3; i <= 3; i++) line('#a552f0', 2, i * 2, 1, i * 2.6 + flap * 2, 5, i * 3 - flap, 9)
        blob('#6228a8', -9, 3, -9, -9, 0, -12, 9, -9, 9, 3, 0, 4); shade(-3, 5)
        for (const px of [-5, 0, 5]) star(px, -7, 2, '#fff7dc')
        eye(-3, -1.6, 1.8); eye(3, -1.6, 1.8)
        break
      default: {
        const flat = name === 'Mudskipper' || name === 'Glacier Halibut' || name === 'Salmon' || name === 'Polar Sturgeon'
        const round = name === 'Moondrop' || name === 'Fan Butterfly' || name === 'Discus' || name === 'Lantern Maw'
        const h = flat ? 4 : round ? 8.6 : 6
        blob(fin, -7, -1, -14, -7 + flap, -12, flap, -14, 7 + flap, -7, 1)
        if (name === 'Thunder Marlin' || name === 'Gale Mackerel' || name === 'Sailfin' || name === 'Flying Fish') {
          blob(mint, -7, -2, -9, -11 + flap, 0, -13 + flap, 6, -3); line('#408cec', 1, -4, -4, -5, -8, -5, -10 + flap)
        } else blob(fin, -5, -h * 0.5, -4, -h - 4, 3, -h - 4, 5, -h * 0.5)
        blob(body, -10, 0, -5, -h * 1.25, 6, -h * 1.35, 13, -h * 0.3, 12, h * 0.5, 5, h * 1.25, -5, h * 1.15)
        c.save()
        c.clip()
        oval(1, h * 1.05, 12, h * 0.62, white)
        oval(0, -h * 1.15, 11, h * 0.5, '#ffffff38')
        if (name === 'Clownfish' || name === 'Crown Wrasse' || name === 'Twin Carp') for (const x of [-4, 3]) line(name === 'Twin Carp' ? red : white, 2.2, x, -h - 1, x + 1.6, 0, x, h + 1)
        if (name === 'Salmon' || name === 'Cod' || name === 'Polar Sturgeon' || name === 'Glacier Halibut') for (let i = 0; i < 4; i++) oval(-5 + i * 3, -h * 0.55 - (i % 2) * 0.8, 1, 0.8, '#507d95')
        c.restore()
        if (name === 'Catfish' || name === 'Thunder Catfish' || name === 'Bamboo Catfish') { line(white, 0.8, 10, 1, 14, 1, 14, 5 + flap); line(white, 0.8, 9, 2, 11, 4, 9, 7 + flap) }
        if (name === 'Lanternfish' || name === 'Lantern Maw') {
          line(mint, 0.9, 6, -h, 9, -12, 13, -8); oval(13, -7.4, 1.8, 1.8, gold)
          if (boss) for (let i = 0; i < 3; i++) blob(white, 10 - i, 1 + i * 1.6, 12.4 - i, 1.4 + i * 1.6, 10 - i, 2.8 + i * 1.6)
        }
        blob(fin, 1, 0.6, -5, 1 + flap, -5, 4 + flap, 0, 4)
        eye(7, name === 'Mudskipper' || name === 'Mud King' ? -h : -h * 0.28, 1.9)
        line('#19244899', 0.7, 11.4, h * 0.14, 10, h * 0.36, 8.6, h * 0.3)
        if (name === 'Meteor Fish' || name === 'Golden Leviathan' || name === 'Sun Skipper') star(-1, -1, 3.4, white)
      }
    }
    if (boss && name !== 'Celestial Ray') {
      blob(gold, -4, -8, -5, -12, -2, -10.4, 0, -13, 2, -10.4, 5, -12, 4, -8)
      oval(0, -9.2, 0.8, 0.8, red)
    }
  }
  function icon(tool: Tool) {
    oval(0, 0, 9, 9, '#186276')
    oval(0, -1, 7.8, 7.4, '#22788c')
    switch (tool) {
      case 'bell': oval(0, -5.4, 1.3, 1.3, gold); blob(gold, -3, -5, 3, -5, 4, 1, 7, 4, -7, 4, -4, 1); oval(0, 4.6, 1.4, 1.2, white); break
      case 'lens': line(white, 2, 2.6, 2.6, 4, 4, 5.4, 5.4); oval(-1, -1, 4.6, 4.6, mint); oval(-1, -1, 3.2, 3.2, '#298ccd'); oval(-2.2, -2.2, 1, 0.7, '#ffffffaa', -0.7); break
      case 'float': line(white, 1.2, 0, -7, 0, 0, 0, 7); oval(0, 0, 4, 4.6, white); c.fillStyle = red; c.beginPath(); c.ellipse(0, 0, 4, 4.6, 0, Math.PI, 0); c.fill(); break
      case 'pin': line(white, 1.5, 0, 0, 0, 4, 0, 7); oval(0, -2.6, 4, 4, red); oval(-1.3, -4, 1.2, 0.8, '#ffffffaa', -0.5); break
      case 'knot': for (const x of [-2.6, 2.6]) { c.strokeStyle = gold; c.lineWidth = 1.7; c.beginPath(); c.ellipse(x, 0, 3.2, 2.8, 0, 0, Math.PI * 2); c.stroke() } break
      case 'orb': oval(0, 0, 5, 5, mint); star(0, 0, 4, white); break
      case 'sinker': c.strokeStyle = white; c.lineWidth = 1.2; c.beginPath(); c.arc(0, -4.4, 1.6, 0, Math.PI * 2); c.stroke(); blob('#91acce', -1, -4, 1, -4, 5, 4, 3, 6, -3, 6, -5, 4); break
      case 'pearl': blob('#e58bf0', -7, 0, 0, 8, 7, 0, 0, 2); blob('#f6acff', -7, 0, 0, -9, 7, 0, 0, -2); oval(0, 0.4, 2.4, 2.4, white); break
      case 'key': c.strokeStyle = gold; c.lineWidth = 1.7; c.beginPath(); c.arc(-3, -2, 2.8, 0, Math.PI * 2); c.stroke(); line(gold, 1.7, -0.6, -0.4, 3, 1.8, 6, 3.6); line(gold, 1.5, 3.6, 2.4, 3, 4, 2.6, 5); break
      case 'flag': line(white, 1.4, -3.6, -6, -3.6, 0, -3.6, 6.6); blob(red, -3.4, -6, 1, -7, 6, -5, 5, -1, 0, -2, -3.4, -0.6); break
    }
  }
  for (let row = 0; row < 4; row++) for (let frame = 0; frame < 2; frame++) {
    c.save()
    c.translate(16 + frame * 32, 12 + row * 24)
    if (row !== 2) { c.translate(0, 0.8); c.scale(0.88, 0.88) }
    if (row === 2) icon(v.coast.tool)
    else creature(row === 3 ? 'Jellyfish' : row === 1 ? v.coast.boss : v.coast.species, frame ? 1 : -1, row === 1)
    c.restore()
  }
  return true
}

export function bakeCoast(v: Pick<Voyage, 'coast'>) {
  const atlas = document.createElement('canvas')
  return paintCoastAtlas(atlas, v) ? atlas : null
}
