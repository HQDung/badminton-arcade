import type { Voyage } from '../../modes/voyage/voyage.hot'
import type { Tool } from '../../modes/voyage/voyage'

// Fallback while Forma loads or WebGL is unavailable. Bake only the current coast. A cell is 32 × 24 blocks, with two animation frames.
export function paintCoastAtlas(atlas: HTMLCanvasElement, v: Pick<Voyage, 'coast'>) {
  atlas.width = 256
  atlas.height = 384
  const context = atlas.getContext('2d')
  if (!context) return false
  const c = context
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.clearRect(0, 0, 256, 384)
  c.scale(4, 4)
  const ink = '#192448', white = '#fffad4', gold = '#ffc43b', red = '#ff594d', mint = '#7cffe5'
  function box(x: number, y: number, w: number, h: number, color: string) {
    c.fillStyle = ink
    c.fillRect(x - 0.5, y - 0.5, w + 1, h + 1)
    c.fillStyle = color
    c.fillRect(x, y, w, h)
    c.fillStyle = '#ffffff60'
    c.fillRect(x, y, w, 0.6)
    c.fillStyle = '#19244855'
    c.fillRect(x, y + h - 0.65, w, 0.65)
  }
  function eye(x: number, y: number) {
    box(x, y, 3, 3, white)
    c.fillStyle = ink
    c.fillRect(x + 1, y + 1, 2, 2)
  }
  function creature(name: string, flap: number, boss: boolean) {
    const body = name === 'Jellyfish' ? '#f6acff' : boss ? gold : v.coast.color
    const fin = boss ? v.coast.color : '#ff8154'
    switch (name) {
      case 'Jellyfish': case 'Moon Jelly': case 'Glow Squid': case 'Abyss Kraken':
        for (let i = -2; i <= 2; i++) {
          box(i * 3, 0, 1, 5 + i % 2, body)
          box(i * 3 + flap, 5 + i % 2, 1, 3, mint)
        }
        box(-6, -7, 12, 8, body)
        box(-9, -4, 18, 6, fin)
        box(-8, 1, 16, 2, mint)
        eye(-5, -3); eye(3, -3)
        break
      case 'Seahorse': case 'Leaf Dragon': case 'Crystal Eel':
        box(-3, 4, 3, 6, body); box(-1, 8, 5, 2, body); box(3, 6, 2, 3, body)
        box(-5, -4, 7, 10, body); box(-8, -3 + flap, 4, 5, fin)
        box(-4, -8, 9, 7, body); box(4, -5, 6, 3, body)
        eye(1, -7)
        if (boss) for (let i = 0; i < 4; i++) box(-10 + i, -8 + 4 * i, 5, 2, mint)
        break
      case 'Red Shrimp': case 'Ember Lobster':
        for (let i = 0; i < 5; i++) {
          box(i * 3 - 8, 2, 1, 4 + flap, white)
          box(i * 3 - 9, Math.abs(i - 2) - 4, 4, 6, i % 2 ? red : body)
        }
        box(-12, 2 + 2 * flap, 5, 4, red)
        box(6, -5, 5, 7, body); eye(7, -5); box(9, -7, 6, 1, white)
        if (boss) { box(9, 2, 6, 4, red); box(12, flap, 3, 3, red) }
        break
      case 'Hermit Crab': case 'Anchor Crab': case 'Wreck Guardian':
        for (const side of [-1, 1]) {
          box(side * 6 - 2, 2, 4, 5 + flap, red)
          box(side * 10 - 2, -2, 5, 5, red)
          box(side * 10 - 2, -6 + flap, 2, 5, red)
          box(side * 10 + 1, -5 - flap, 2, 4, red)
        }
        box(-7, -5, 14, 10, body)
        box(-4, -8, 8, 5, boss ? '#577c99' : '#c06a56')
        eye(-5, -3); eye(2, -3)
        if (boss) { box(-1, 0, 2, 6, ink); box(-3, 4, 6, 2, ink) }
        break
      case 'Celestial Ray':
      case 'Phantom Manta':
        box(-15, flap, 14, 1, mint)
        for (let i = 0; i < 5; i++) box(-7 + 2 * i, -10 + i * 2, 4, 20 - i * 4, i % 2 ? '#af7dfa' : '#6362ce')
        box(-5, -4, 14, 8, '#797df0'); eye(4, -3)
        box(-3, -1, 6, 2, gold); box(-1, -3, 2, 6, gold)
        break
      case 'Chrono Nautilus':
        box(-9, -8, 18, 16, '#f6ecc9')
        box(-6, -5, 11, 10, '#c67c3a')
        box(-2, -2, 5, 4, '#f6ecc9')
        box(5 + flap, -1, 4, 3, '#6e83a6')
        box(8, -2, 5, 5, '#c67c3a'); eye(9, -2)
        break
      case 'Magma Coelacanth':
        box(-12, -5 + flap, 5, 10, '#d87a38')
        box(-8, -6, 17, 12, '#241e3c')
        box(-4, -8, 5, 4, '#e68c44')
        box(6, -4, 6, 8, '#4e5d78'); box(10, -1, 4, 3, '#fff5d6'); eye(8, -3)
        break
      case 'Astral Kraken':
        box(-8, -8, 16, 10, '#6228a8')
        for (const px of [-6, -1, 4]) box(px, -7, 3, 5, '#fff7dc')
        for (let i = -3; i <= 3; i++) box(i * 2 + (Math.abs(i) > 1 ? flap : 0), 2, 2, 7, '#a552f0')
        box(2, -5, 3, 3, '#ffe259'); eye(5, -3)
        break
      default: {
        const flat = name === 'Mudskipper' || name === 'Glacier Halibut' || name === 'Salmon' || name === 'Polar Sturgeon'
        const round = name === 'Moondrop' || name === 'Fan Butterfly' || name === 'Discus' || name === 'Lantern Maw'
        const h = flat ? 3 : round ? 8 : 5
        box(-12, -5 + flap, 4, 10, fin); box(-9, -3, 5, 6, body)
        if (name === 'Thunder Marlin' || name === 'Gale Mackerel' || name === 'Sailfin' || name === 'Flying Fish') {
          box(-10, -9 + flap, 10, 7, mint); box(-7, -10 + flap, 4, 6, '#408cec')
        } else box(-4, -h - 2, 7, 3, fin)
        box(-6, -h, 13, h * 2, body)
        box(5, -h + 1, 6, h * 2 - 2, body)
        box(-4, h - 2, 13, 2, white)
        if (name === 'Clownfish' || name === 'Crown Wrasse' || name === 'Twin Carp')
          for (const x of [-5, 2]) box(x, -h, 2, h * 2 - 1, name === 'Twin Carp' ? red : white)
        if (name === 'Salmon' || name === 'Cod' || name === 'Polar Sturgeon' || name === 'Glacier Halibut')
          for (let i = 0; i < 4; i++) box(-6 + i * 3, -h - (i % 2), 2, 2, '#507d95')
        if (name === 'Catfish' || name === 'Thunder Catfish' || name === 'Bamboo Catfish') {
          box(8, 1, 7, 1, white); box(10, 3, 4, 1, white); box(13, 4, 1, 3 + flap, white)
        }
        if (name === 'Lanternfish' || name === 'Lantern Maw') {
          box(9, -9, 1, 6, mint); box(9, -10, 5, 1, mint); box(12, -9, 3, 3, gold)
          if (boss) for (let i = 0; i < 3; i++) box(9, 1 + i * 2, 3, 1, white)
        }
        box(-4, flap, 5, 3, fin)
        eye(6, name === 'Mudskipper' || name === 'Mud King' ? -h - 2 : -h + 1)
        if (name === 'Meteor Fish' || name === 'Golden Leviathan' || name === 'Sun Skipper') { box(-2, -4, 2, 6, white); box(-4, -2, 6, 2, white) }
      }
    }
    if (boss && name !== 'Celestial Ray') {
      box(-3, -9, 7, 2, gold)
      for (const x of [-3, 0, 3]) box(x, -11, 1, 2, gold)
    }
  }
  function icon(tool: Tool) {
    box(-8, -8, 16, 16, '#186276')
    switch (tool) {
      case 'bell': box(-1, -6, 2, 2, gold); box(-4, -4, 8, 7, gold); box(-6, 2, 12, 2, gold); box(-1, 4, 2, 2, white); break
      case 'lens': box(-5, -5, 8, 8, mint); box(-3, -3, 4, 4, '#298ccd'); box(3, 3, 3, 3, white); break
      case 'float': box(-1, -7, 2, 14, white); box(-4, -4, 8, 4, red); box(-4, 0, 8, 4, white); break
      case 'pin': box(-1, -1, 2, 8, white); box(-4, -6, 8, 7, red); box(-3, -5, 3, 2, white); break
      case 'knot': for (const x of [-6, 0]) { box(x, -3, 6, 6, gold); box(x + 2, -1, 2, 2, ink) } break
      case 'orb': box(-5, -5, 10, 10, mint); box(-1, -4, 2, 8, white); box(-4, -1, 8, 2, white); break
      case 'sinker': box(-2, -6, 4, 4, white); box(-3, -3, 6, 8, '#91acce'); box(-5, 2, 10, 4, white); break
      case 'pearl': box(-5, -4, 10, 8, '#f6acff'); box(-3, -6, 6, 12, '#f6acff'); box(-3, -4, 4, 3, white); break
      case 'key': box(-6, -5, 7, 7, gold); box(-4, -3, 3, 3, ink); box(0, -1, 7, 2, gold); box(4, 0, 2, 4, gold); break
      case 'flag': box(-4, -6, 2, 13, white); box(-2, -6, 8, 5, red); box(3, -1, 4, 2, gold); break
    }
  }
  for (let row = 0; row < 4; row++) for (let frame = 0; frame < 2; frame++) {
    c.save()
    c.translate(16 + frame * 32, 12 + row * 24)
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
