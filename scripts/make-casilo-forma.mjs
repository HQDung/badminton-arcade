// Authors the editable Forma sources and model specs of Casilô.
// World/GLB axes: +X east, +Y up, +Z north; the entrance faces -Z.
// Forma axes: +X right, +Y forward (world +Z), +Z up (world +Y).
import { execFile } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import {
  casiloBuildingTopY, casiloFloors, casiloGame, casiloGameIds, casiloGamesOnFloor, casiloLedHex,
  casiloModelIds, casiloRoofY, casiloRoom, casiloRooms, casiloShell,
} from '../src/casiloLayout.ts'

const repo = new URL('..', import.meta.url).pathname.replace(/\/$/, '')
const out = join(repo, 'src/assets/casilo')
const run = promisify(execFile)
const SHELL_W = casiloShell.width
const SHELL_D = casiloShell.depth
const WALL = casiloShell.wall
const DOOR_W = casiloShell.door.width
const DOOR_H = casiloShell.door.height
const palette = {
  navy: '#152b3d', teal: '#1d5360', cream: '#f2dfb8', gold: '#dca846', brightGold: '#ffd66b', wood: '#5e3523', darkWood: '#321f19',
  felt: '#176447', feltBlue: '#225a87', red: '#bd3644', black: '#15161d', white: '#f5f0e3', paper: '#fff9e9', glass: '#76b5cf',
  stone: '#b7ad9e', carpet: '#603345', carpetGold: '#9a7046', lane: '#d49a54', laneMark: '#c48545', pin: '#f9f4e7', pinRed: '#dc3c39',
  poolGreen: '#1e7654', rail: '#3c2015', ballYellow: '#f4cc33', ballBlue: '#2c67c9', ballRed: '#db3e3e', ballOrange: '#ef8128', ballPurple: '#6d3f99', ballBlack: '#16161b',
  blue: '#3676c4', lightBlue: '#72c7e6', steel: '#8c98a4', emerald: '#218168', skin: '#e2b38e', purple: '#68275a', ivory: '#e8dbb8', dominoBlack: '#23242c',
  glassLit: '#ffcf7a', glassDeep: '#2c6280',
  ...casiloLedHex,
}
const rgb = (hex) => [1, 3, 5].map((i) => {
  const v = parseInt(hex.slice(i, i + 2), 16) / 255
  return Number((v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).toFixed(5))
}).map((v, i) => Math.min(1, Math.max(0, v)))
const linear = Object.fromEntries(Object.entries(palette).map(([name, hex]) => [name, rgb(hex)]))
const roughness = { gold: 0.32, brightGold: 0.3, glass: 0.2, glassLit: 0.28, glassDeep: 0.24, steel: 0.38, felt: 0.9, feltBlue: 0.86, poolGreen: 0.8, carpet: 0.95, carpetGold: 0.92 }
for (const name of Object.keys(casiloLedHex)) roughness[name] = 0.35

class Builder {
  constructor(name, docs) { this.name = name; this.docs = docs; this.parts = [] }
  // w along x, h along y (up), d along z (north). Position is the box centre.
  box(mat, x, y, z, w, h, d) {
    if (w <= 0 || h <= 0 || d <= 0) return this
    if (!linear[mat]) throw new Error(`Unknown material ${String(mat)} on ${this.name}`)
    // Each box is its own watertight Forma solid. The final model unions them
    // pairwise so overlapping furniture stays strict-valid; Forma keeps one
    // material primitive per named finish.
    this.parts.push({ mat, x, y, z, w, h, d })
    return this
  }
  // A floor-standing box whose base is y.
  standing(mat, x, y, z, w, h, d) { return this.box(mat, x, y + h / 2, z, w, h, d) }
  // Tiny repeated dots / cards, kept inside a rect.
  cards(mat, x, y, z, count, gap, w = 0.1, h = 0.012, d = 0.14) {
    for (let i = 0; i < count; i++) this.box(mat, x + (i - (count - 1) / 2) * gap, y + (i % 2) * 0.003, z, w, h, d)
    return this
  }
  build(meta = {}) {
    // Every box is its own watertight Forma solid. Canonical Forma `add`
    // joins separate solids/shells without the strict manifold-union overlap
    // rule, while keeping one mesh and one primitive per material. Solids are
    // accumulated into small chunks so no expression nears Forma's nesting
    // limit, then joined in a second level.
    const used = [...new Set(this.parts.map((p) => p.mat))]
    let low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity]
    const cells = []
    const lines = [
      `# Casilô ${this.name} | metres, Forma +Y forward, +Z up; GLB +Z north, +Y up`,
      '# Generated from scripts/make-casilo-forma.mjs; edit freely and re-export.',
      '# Canonical export: forma-3d@0.4.2 eval --strict --out, packed by scripts/pack-forma-stall.py',
    ]
    const byMat = new Map()
    this.parts.forEach((p, i) => {
      const col = linear[p.mat]
      const r = roughness[p.mat] ?? 0.82
      // Forma is +Y forward / +Z up; glTF turns that into +Y up / -Z forward,
      // so -p.z puts the model's south front on glTF -Z as the city expects.
      // A 0.8 mm inset keeps adjacent solids from sharing coplanar faces or
      // edges; Forma's strict validator rejects merged meshes at that boundary.
      const inset = 0.0008
      const [bw, bh, bd] = [p.w - inset, p.h - inset, p.d - inset].map((v) => Number(Math.max(v, 0.0002).toFixed(5)))
      lines.push(`P${i} = box(${bw},${bd},${bh}) | move(${p.x},${-p.z},${p.y}) | mat("${p.mat}", color=(${col[0]},${col[1]},${col[2]}), metallic=0, roughness=${r})`)
      if (!byMat.has(p.mat)) byMat.set(p.mat, [])
      byMat.get(p.mat).push(i)
      const cmin = [p.x - p.w / 2, p.y - p.h / 2, p.z - p.d / 2]
      const cmax = [p.x + p.w / 2, p.y + p.h / 2, p.z + p.d / 2]
      cells.push({ min: cmin, max: cmax, material: p.mat, name: `part-${i}` })
      low = low.map((v, k) => Math.min(v, cmin[k])); high = high.map((v, k) => Math.max(v, cmax[k]))
    })
    const CHUNK = 40
    const chunks = []
    for (const [mat, indices] of byMat) {
      for (let start = 0; start < indices.length; start += CHUNK) {
        const name = `C${chunks.length}`
        const members = indices.slice(start, start + CHUNK).map((i) => `P${i}`)
        lines.push(`${name} = ${members.join(' | add(')}${')'.repeat(members.length - 1)}`)
        chunks.push({ name, mat })
      }
    }
    // Second level: chunks grouped per material so each material stays one
    // primitive in the GLB (material inheritance is preserved through add).
    const solids = []
    for (const mat of used) {
      const members = chunks.filter((chunk) => chunk.mat === mat).map((chunk) => chunk.name)
      const name = `S${solids.length}`
      lines.push(`${name} = ${members.join(' | add(')}${')'.repeat(members.length - 1)}`)
      solids.push(name)
    }
    lines.push(`model = ${solids.join(' | add(')}${')'.repeat(solids.length - 1)}`)
    this.docs.push({ name: this.name, forma: lines.join('\n') + '\n', spec: {
      name: `Casilô ${this.name}`, kind: 'casiloForma', libraryOnly: false, units: 'm', forward: '-Z (entrance)', up: '+Y',
      sceneOrigin: [0, 0, 0], source: 'Badminton Arcade original design; authored via scripts/make-casilo-forma.mjs', license: 'Project-owned original asset (Badminton Arcade)',
      verified: '2026-12-25', glb: `${this.name}.glb`, forma: `forma/${this.name}.forma`, textures: 0,
      instances: this.parts.length, formaExport: 'forma-3d@0.4.2 eval --strict --out',
      materials: used.map((name) => ({ name, color: linear[name], metallic: 0, roughness: roughness[name] ?? 0.82 })),
      triangles: 0, bounds: { min: low, max: high }, anchors: {}, surfaceProbes: [],
      ...meta, cells,
    } })
  }
}

const docs = []
const shell = (b, { floorMat = 'stone', ceilingY = 4.2, baseY = 0, wallHeight = 4.2, southDoor = true, accent = 'teal' } = {}) => {
  const top = baseY + wallHeight
  const hw = SHELL_W / 2
  const hd = SHELL_D / 2
  const wallX = hw - WALL / 2
  const wallZ = hd - WALL / 2
  // Slab floor and ceiling (the roof above stays intact in the viewer).
  b.box(floorMat, 0, baseY - 0.09, 0, SHELL_W, 0.18, SHELL_D)
  b.box('navy', 0, ceilingY + 0.08, 0, SHELL_W, 0.16, SHELL_D)
  // Perimeter walls, 0.4 m thick; a 3.2 m opening in the south facade.
  for (const x of [-wallX, wallX]) b.box(accent, x, baseY + wallHeight / 2, 0, WALL, wallHeight, SHELL_D)
  b.box(accent, 0, baseY + wallHeight / 2, wallZ, SHELL_W, wallHeight, WALL)
  if (southDoor) {
    const doorHalf = DOOR_W / 2
    for (const [x0, x1] of [[-hw, -doorHalf], [doorHalf, hw]]) b.box(accent, (x0 + x1) / 2, baseY + wallHeight / 2, -wallZ, x1 - x0, wallHeight, WALL)
    b.box(accent, 0, top - (wallHeight - DOOR_H) / 2, -wallZ, DOOR_W, wallHeight - DOOR_H, WALL)
  } else b.box(accent, 0, baseY + wallHeight / 2, -wallZ, SHELL_W, wallHeight, WALL)
  // Skirting trim at the foot of the walls.
  for (const z of [-hd + WALL + 0.05, hd - WALL - 0.05]) b.box('gold', 0, baseY + 0.09, z, SHELL_W - 0.9, 0.18, 0.08)
  for (const x of [-hw + WALL + 0.05, hw - WALL - 0.05]) b.box('gold', x, baseY + 0.09, 0, 0.08, 0.18, SHELL_D - 0.9)
}

// ── Exterior: glazed four-storey casino house with glass curtain walls,
// blinking LED trim and poker signage on the sign pylon and roof ──
{
  const b = new Builder('exterior', docs)
  // Base plinth, storey bands and cornice, aligned with the real floors.
  b.box('stone', 0, 0.16, 0, 27.6, 0.32, 13.6)
  for (const y of [4.35, 8.25, 12.15]) b.box('cream', 0, y, 0, 27.4, 0.32, 13.4)
  b.box('cream', 0, 16.05, 0, 27.8, 0.3, 13.8)
  // Corner piers carry the glazing and the floor bands.
  for (const x of [-13.17, 13.17]) for (const z of [-6.37, 6.37]) b.box('cream', x, 8.1, z, 0.66, 15.6, 0.66)

  // Glass curtain walls replace the closed masonry box: every storey lets
  // light through on all four sides, held by gold mullions and a transom.
  const glassMat = (seed, warm) => {
    const pick = seed % 10
    if (pick < warm) return 'glassLit'
    return pick < warm + 4 ? 'glass' : 'glassDeep'
  }
  const curtain = (alongX, side, from, to, y0, y1, panes, seed, warm) => {
    const pitch = (to - from) / panes
    const cy = (y0 + y1) / 2
    const h = y1 - y0
    for (let i = 0; i < panes; i++) {
      const at = from + (i + 0.5) * pitch
      const mat = glassMat(seed + i * 7 + Math.round(y0 * 3), warm)
      if (alongX) b.box(mat, at, cy, side * 6.45, pitch - 0.16, h, 0.18)
      else b.box(mat, side * 13.12, cy, at, 0.18, h, pitch - 0.16)
    }
    for (let i = 0; i <= panes; i++) {
      const at = from + i * pitch
      if (alongX) b.box('gold', at, cy, side * 6.48, 0.14, h, 0.26)
      else b.box('gold', side * 13.15, cy, at, 0.26, h, 0.14)
    }
    const mid = (from + to) / 2
    const ty = y1 - 0.9
    if (alongX) b.box('brightGold', mid, ty, side * 6.66, to - from, 0.1, 0.1)
    else b.box('brightGold', side * 13.33, ty, mid, 0.1, 0.1, to - from)
  }
  const storeys = [[0.45, 4.18], [4.52, 8.08], [8.42, 11.98], [12.32, 15.88]]
  for (let f = 0; f < storeys.length; f++) {
    const [y0, y1] = storeys[f]
    const warm = f === 0 ? 4 : 3
    // South: two glazed bays either side of the pylon and entrance.
    const inner = f === 0 ? 4.2 : 4.15
    for (const side of [-1, 1]) {
      const a = side < 0 ? -12.84 : inner
      const c = side < 0 ? -inner : 12.84
      curtain(true, -1, a, c, y0, y1, 4, 11 + f * 5 + side, warm)
    }
    // East and west curtain walls.
    for (const side of [-1, 1]) curtain(false, side, -6.04, 6.04, y0, y1, 4, 31 + f * 7 + side * 3, warm)
    // North elevation, mostly cool glass with a few lit rooms.
    curtain(true, 1, -12.84, 12.84, y0, y1, 8, 53 + f * 9, 2)
  }

  // Ground portal: gold pilasters support the pylon, warm lobby lights
  // beside the double glass doors.
  for (const x of [-3.95, 3.95]) {
    b.box('gold', x, 1.785, -6.62, 0.45, 2.93, 0.46)
    b.box('ledGold', x, 2.55, -6.87, 0.1, 0.55, 0.06)
  }
  for (const x of [-3.05, 3.05]) b.box('glassLit', x, 1.72, -6.45, 1.1, 2.55, 0.18)

  // Central sign pylon from the entrance canopy to the crown.
  b.box('teal', 0, 10.91, -6.85, 8.1, 15.38, 0.45)
  b.box('gold', 0, 18.58, -6.88, 8.4, 0.22, 0.22)
  for (const x of [-4.0, 4.0]) b.box('brightGold', x, 11.0, -7.1, 0.08, 14.7, 0.05)
  // Opposing LED tubes down the two outer edges of the pylon.
  b.box('ledAmber', 3.88, 10.95, -7.11, 0.09, 14.85, 0.07)
  b.box('ledWhite', -3.88, 10.95, -7.11, 0.09, 14.85, 0.07)

  // Marquee lettering: block-built capitals on the pylon (existing glyphs).
  // Seen from -Z in the right-handed scene, screen-left is +X: glyphs are
  // drawn mirrored in X so each capital reads normally from the plaza.
  const letter = (glyph, cx, cy, size = 0.22, mat = 'ledGold') => {
    const strokes = {
      C: [[0, 1.3, 2.4, 0.6], [0, -1.3, 2.4, 0.6], [-0.9, 0, 0.6, 3.2]],
      A: [[0, 1.3, 2.4, 0.6], [-0.9, 0, 0.6, 3.2], [0.9, 0, 0.6, 3.2], [0, -0.2, 1.8, 0.5]],
      S: [[0, 1.3, 2.4, 0.6], [-0.9, 0.65, 0.6, 1.3], [0, 0, 2.4, 0.6], [0.9, -0.65, 0.6, 1.3], [0, -1.3, 2.4, 0.6]],
      I: [[0, 0, 0.6, 3.2]],
      L: [[-0.9, 0, 0.6, 3.2], [0, -1.3, 2.4, 0.6]],
      O: [[0, 1.3, 2.4, 0.6], [0, -1.3, 2.4, 0.6], [-0.9, 0, 0.6, 3.2], [0.9, 0, 0.6, 3.2]],
      Ô: [[0, 1.3, 2.4, 0.6], [0, -1.3, 2.4, 0.6], [-0.9, 0, 0.6, 3.2], [0.9, 0, 0.6, 3.2]],
    }
    for (const [sx, sy, w, h] of strokes[glyph] ?? []) b.box(mat, cx - sx * size, cy + sy * size, -7.13, w * size, h * size, 0.16)
    // Circumflex: a wide flat bar above the O, matching the block lettering.
    if (glyph === 'Ô') b.box(mat, cx, cy + 2.15 * size, -7.13, 1.8 * size, 0.5 * size, 0.16)
  }
  // Dot-matrix LED lettering for the gambling signs (5 x 7 cells).
  const font = {
    C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
    A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
    S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
    I: ['111', '010', '010', '010', '010', '010', '111'],
    N: ['10001', '11001', '10101', '10101', '10011', '10001', '10001'],
    O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
    L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
    U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
    K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
    Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
    7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  }
  const pixel = (mat, rows, cx, cy, z, cell, depth = 0.075) => {
    const cols = rows[0].length
    for (let r = 0; r < rows.length; r++) for (let c = 0; c < cols; c++) {
      if (rows[r][c] !== '1') continue
      b.box(mat, cx - (c - (cols - 1) / 2) * cell, cy + ((rows.length - 1) / 2 - r) * cell, z, cell * 0.88, cell * 0.88, depth)
    }
  }
  const pixelText = (mat, word, cx, cy, z, cell, depth = 0.075) => {
    const glyphs = [...word].map((ch) => font[ch])
    const widths = glyphs.map((g) => g[0].length * cell)
    const gap = cell
    const total = widths.reduce((sum, w) => sum + w, 0) + gap * (glyphs.length - 1)
    let x = cx + total / 2 // screen-left is +X: the word starts at its +X edge
    for (let i = 0; i < glyphs.length; i++) {
      pixel(mat, glyphs[i], x - widths[i] / 2, cy, z, cell, depth)
      x -= widths[i] + gap
    }
  }
  const suit = {
    spade: ['0001000', '0011100', '0111110', '1111111', '1111111', '0011100', '0001000'],
    heart: ['0110110', '1111111', '1111111', '1111111', '0111110', '0011100', '0001000'],
    diamond: ['0001000', '0011100', '0111110', '1111111', '0111110', '0011100', '0001000'],
    club: ['0011100', '0011100', '1111111', '1111111', '0111110', '0011100', '0001000'],
  }
  const die = ['10001', '00000', '00100', '00000', '10001']

  const title = 'CASILÔ'
  for (let i = 0; i < title.length; i++) letter(title[i], (2.5 - i) * 0.82, 15.35, 0.22)
  // Sign rows on the pylon: card suits, jackpot 777 with dice, LUCKY, CASINO.
  for (const [glyph, x, mat] of [['spade', 2.4, 'ledCyan'], ['heart', 0.8, 'ledPink'], ['diamond', -0.8, 'ledAmber'], ['club', -2.4, 'ledGreen']]) {
    pixel(mat, suit[glyph], x, 13.45, -7.16, 0.105, 0.07)
  }
  b.box('navy', 0, 11.15, -7.1, 5.6, 2.24, 0.08)
  pixelText('ledRed', '777', 0, 11.15, -7.17, 0.22, 0.07)
  for (const x of [2.95, -2.95]) {
    b.box('navy', x, 11.15, -7.15, 0.72, 0.72, 0.06)
    pixel('ledWhite', die, x, 11.15, -7.19, 0.115, 0.06)
  }
  pixelText('ledCyan', 'LUCKY', 0, 8.5, -7.16, 0.15, 0.07)
  b.box('navy', 0, 6.0, -7.1, 6.4, 1.6, 0.08)
  pixelText('ledPink', 'CASINO', 0, 6.0, -7.17, 0.17, 0.07)
  for (const y of [12.62, 9.9, 7.42, 4.9]) b.box('brightGold', 0, y, -7.11, 5.2, 0.07, 0.06)
  // Marquee bulbs over the canopy (amber and white light in turn).
  for (let i = 0; i < 9; i++) b.box(i % 2 ? 'ledAmber' : 'ledWhite', -3.2 + i * 0.8, 4.2, -7.14, 0.16, 0.16, 0.08)

  // Entrance: gold canopy, double glass doors, brass handles, marble steps.
  b.box('gold', 0, 3.13, -6.98, 5.5, 0.24, 0.4)
  b.box('brightGold', 0, 3.28, -7.14, 4.9, 0.06, 0.12)
  for (const x of [-1.55, 1.55]) b.standing('glass', x, 0.12, -6.95, 1.47, 2.65, 0.12)
  for (const x of [-2.35, -0.77, 0.77, 2.35]) b.standing('gold', x, 0.08, -7.02, 0.14, 2.8, 0.16)
  for (const x of [-0.12, 0.12]) b.standing('brightGold', x, 1.15, -7.08, 0.05, 0.7, 0.06)
  for (const [y, w] of [[0.05, 5.2], [0.12, 4.7], [0.19, 4.2]]) b.box('stone', 0, y, -6.98, w, 0.12, 0.68)
  for (const x of [-1.9, 1.9]) b.box('stone', x, 0.5, -6.75, 0.42, 0.95, 0.42)
  for (const x of [-2.7, 2.7]) { b.standing('gold', x, 0.22, -7.2, 0.1, 0.85, 0.1); b.box('gold', x, 1.09, -7.2, 0.18, 0.1, 0.18) }
  b.box('red', 0, 0.96, -7.2, 5.2, 0.035, 0.035)
  // Wall lanterns on the glazing, planted urns and pavement step lights.
  for (const x of [-5.7, 5.7]) { b.box('gold', x, 2.35, -6.62, 0.28, 0.5, 0.22); b.box('ledGold', x, 2.35, -6.74, 0.19, 0.36, 0.12) }
  for (const x of [-12.6, 12.6]) { b.standing('stone', x, 0.35, -7.05, 0.58, 0.7, 0.58) }
  for (const x of [-12.6, 12.6]) { b.box('emerald', x, 1.36, -7.06, 0.72, 0.78, 0.72); b.box('navy', x, 1.68, -7.08, 0.95, 0.15, 0.95) }
  for (const x of [-11, -8, 8, 11]) { b.box('gold', x, 0.08, -6.86, 0.5, 0.16, 0.28); b.box('brightGold', x, 0.22, -6.86, 0.38, 0.035, 0.22) }

  // Roof slab, gold parapet rails and the two lit marquee boards.
  b.box('teal', 0, 16.35, 0, 27.8, 0.34, 13.8)
  for (const x of [-13.1, 13.1]) b.box('gold', x, 17.15, 0, 0.2, 1.4, 13.1)
  for (const z of [-6.5, 6.5]) b.box('gold', 0, 17.15, z, 27.4, 1.4, 0.2)
  const board = (cx) => {
    b.box('navy', cx, 17.61, -6.82, 8.3, 1.88, 0.14)
    b.box('gold', cx, 18.53, -6.83, 8.36, 0.08, 0.18)
    b.box('gold', cx, 16.69, -6.83, 8.36, 0.08, 0.18)
    for (const dx of [-4.14, 4.14]) b.box('gold', cx + dx, 17.61, -6.83, 0.08, 1.8, 0.18)
    for (let i = 0; i < 9; i++) {
      const x = cx - 3.52 + i * 0.88
      b.box(i % 2 ? 'ledAmber' : 'ledWhite', x, 18.4, -6.92, 0.14, 0.14, 0.07)
      b.box(i % 2 ? 'ledWhite' : 'ledAmber', x, 16.82, -6.92, 0.14, 0.14, 0.07)
    }
  }
  board(8.55)
  board(-8.55)
  pixelText('ledPink', 'CASINO', 8.55, 17.6, -6.93, 0.19, 0.07)
  pixelText('ledRed', '777', -8.55, 17.6, -6.93, 0.2, 0.07)
  pixel('ledCyan', suit.spade, -6.2, 17.6, -6.93, 0.115, 0.07)
  pixel('ledPink', suit.heart, -10.9, 17.6, -6.93, 0.115, 0.07)

  // Blinking LED lines under every storey band and along the roofline.
  for (const y of [4.17, 8.07, 11.97, 15.88]) {
    for (const z of [-6.71, 6.71]) b.box('ledCyan', 0, y, z, 26.6, 0.07, 0.07)
    for (const x of [-13.43, 13.43]) b.box('ledCyan', x, y, 0, 0.07, 0.07, 12.6)
  }
  for (const z of [-6.61, 6.61]) b.box('ledCyan', 0, 17.72, z, 26.4, 0.07, 0.06)
  for (const x of [-13.22, 13.22]) b.box('ledCyan', x, 17.72, 0, 0.06, 0.07, 12.9)
  // Tall warm LED boxes on the north wall, facing the back street.
  for (const x of [-8.2, 8.2]) for (const y of [5.2, 9.0, 12.8, 15.3]) b.box('ledGold', x, y, 6.58, 0.55, 1.35, 0.14)

  b.build({ floor: 'exterior', rooms: [], roomBounds: [], games: [], front: '-Z', collision: `solid site footprint ${SHELL_W}x${SHELL_D}, entrance south center ${DOOR_W}m` })
}

// ── Floor 0: Sảnh Mơ — reception lobby, bar lounge, elevator and directory ──
{
  const b = new Builder('lobby', docs)
  const lobbyStorey = casiloFloors[0]
  shell(b, { floorMat: 'stone', ceilingY: lobbyStorey.ceilingY, baseY: lobbyStorey.floorY, wallHeight: lobbyStorey.clearHeight, southDoor: true, accent: 'teal' })
  // Runner carpets through the central atrium to reception and the elevator.
  b.box('carpet', 0, 0.018, 1.4, 4.4, 0.035, 7.8)
  b.box('carpetGold', 0, 0.042, 1.4, 3.7, 0.015, 7.1)
  b.box('carpet', 3.25, 0.018, 1.2, 1.8, 0.035, 8.5)
  // Reception desk and back wall with key cubbies and monogram.
  b.standing('darkWood', 0, 0.3, -3.5, 3.05, 0.95, 0.58)
  b.box('gold', 0, 1.28, -3.5, 3.2, 0.11, 0.72)
  b.box('felt', 0, 1.36, -3.42, 2.45, 0.025, 0.38)
  b.box('black', -0.85, 1.54, -3.6, 0.42, 0.32, 0.08)
  b.box('lightBlue', -0.85, 1.54, -3.645, 0.34, 0.24, 0.025)
  b.box('brightGold', 0.55, 1.45, -3.4, 0.16, 0.12, 0.16)
  b.box('paper', 1.02, 1.4, -3.42, 0.28, 0.06, 0.21)
  b.box('navy', 0, 2.25, -3.96, 4.2, 2.1, 0.25)
  for (let i = 0; i < 9; i++) { b.box('gold', -1.7 + i * 0.42, 2.72, -3.8, 0.24, 0.34, 0.08); b.box('brightGold', -1.7 + i * 0.42, 2.92, -3.84, 0.14, 0.04, 0.03) }
  for (const x of [-1.35, 1.35]) b.box('gold', x, 1.45, -3.63, 0.28, 0.8, 0.3)
  // Elevator and floor-directory podium.
  b.box('teal', 3.25, 2.0, -2.75, 1.55, 3.45, 0.42)
  b.box('gold', 3.25, 2.0, -2.99, 1.76, 3.68, 0.16)
  for (const x of [2.86, 3.64]) b.box('steel', x, 1.92, -3.09, 0.62, 2.78, 0.08)
  b.box('navy', 3.25, 3.74, -3.08, 1.3, 0.24, 0.08)
  b.box('brightGold', 3.25, 3.74, -3.13, 0.78, 0.08, 0.04)
  b.standing('darkWood', 3.25, 0, -2.13, 1.05, 1.05, 0.42)
  b.box('brightGold', 3.25, 1.02, -2.36, 0.88, 0.42, 0.06, 0.18)
  b.box('cream', 3.25, 1.31, -2.22, 0.72, 0.05, 0.32)
  // Atrium staircase exhibit, blocked from walking.
  for (let i = 0; i < 11; i++) b.box('cream', 0, 0.12 + i * 0.17, 4.35 + i * 0.16, 2.75 - i * 0.05, 0.15, 0.34)
  for (const x of [-1.45, 1.45]) {
    for (let i = 0; i < 9; i++) b.standing('gold', x, 0.34 + i * 0.17, 4.42 + i * 0.18, 0.09, 0.98, 0.09)
    b.box('darkWood', x, 1.28, 4.35, 0.12, 0.14, 2.2)
    b.box('darkWood', x, 1.45, 5.2, 0.12, 0.14, 2.2)
  }
  // Bar: long timber and gold counter, stools, backbar shelves full of bottles and glasses.
  b.standing('darkWood', -13, 0, -4.0, 1.0, 1.05, 5.1)
  b.box('gold', -13, 1.11, -4.0, 1.24, 0.1, 5.3)
  b.box('brightGold', -12.5, 0.72, -4.0, 0.08, 0.08, 4.9)
  for (let i = 0; i < 6; i++) {
    const z = -6.0 + i * 0.8
    b.standing('steel', -12.28, 0.18, z, 0.1, 0.62, 0.1); b.box('purple', -12.28, 0.85, z, 0.48, 0.14, 0.48)
  }
  for (const y of [1.7, 2.25, 2.8]) {
    b.box('darkWood', -13.2, y, -4.0, 0.42, 0.11, 4.5)
    for (let i = 0; i < 14; i++) {
      const z = -6.1 + i * 0.31
      b.standing(['emerald', 'gold', 'red', 'glass'][i % 4], -13.2, y + 0.06, z, 0.16, 0.28, 0.16)
      b.box('white', -13.2, y + 0.35, z, 0.08, 0.06, 0.08)
    }
  }
  // Lounge sofas and low tables beside the bar, plus eastern wait seating.
  for (const x of [-9.2, -6.6]) {
    b.standing('purple', x, 0.18, -5.2, 2.15, 0.52, 0.92)
    b.standing('purple', x, 0.7, -5.61, 2.15, 0.48, 0.25)
    b.standing('gold', x - 1.05, 0.18, -5.2, 0.2, 0.68, 1.0)
    b.standing('gold', x + 1.05, 0.18, -5.2, 0.2, 0.68, 1.0)
  }
  b.standing('darkWood', -7.9, 0.05, -4.35, 1.9, 0.42, 0.78)
  b.box('gold', -7.9, 0.5, -4.35, 2.05, 0.08, 0.9)
  b.box('paper', -8.25, 0.56, -4.35, 0.32, 0.06, 0.24); b.box('red', -7.7, 0.56, -4.35, 0.3, 0.08, 0.22)
  for (const x of [-8.2, -5.9]) {
    b.standing('teal', x, 0.2, 2.6, 1.9, 0.5, 0.85)
    b.standing('teal', x, 0.68, 2.14, 1.9, 0.46, 0.24)
  }
  b.standing('gold', -7.05, 0.38, 2.6, 1.1, 0.08, 0.6)
  for (const z of [4.2, 5.5]) { b.standing('carpet', -9.3, 0.12, z, 1.4, 0.5, 0.5); b.box('gold', -9.3, 0.4, z, 1.5, 0.08, 0.56) }
  // Bar pendants, atrium chandeliers and lobby wall sconces.
  for (let i = 0; i < 5; i++) { b.box('brightGold', -11.65, 3.23, -5.8 + i * 0.9, 0.42, 0.16, 0.42); b.box('navy', -11.65, 3.66, -5.8 + i * 0.9, 0.05, 0.75, 0.05) }
  for (const z of [0.5, 4.0]) { b.box('gold', 0, 4.01, z, 1.35, 0.1, 1.35); b.box('brightGold', 0, 3.88, z, 0.9, 0.17, 0.9); b.box('navy', 0, 4.1, z, 0.08, 0.14, 0.08) }
  for (const [x, z] of [[-4.2, 3.2], [7.2, 4.6], [10.0, 4.6], [-4.2, -1.2]]) {
    b.box('gold', x, 2.9, z, 0.3, 0.58, 0.18); b.box('brightGold', x, 2.9, z - 0.11, 0.2, 0.4, 0.08)
  }
  const lobbyRooms = casiloRooms.filter((room) => room.floor === 0)
  b.build({
    floor: 0, floorY: lobbyStorey.floorY, ceilingY: lobbyStorey.ceilingY,
    rooms: lobbyRooms.map((room) => room.id), roomBounds: lobbyRooms,
    games: casiloGamesOnFloor(0).map((game) => game.id),
    collision: `walls and furniture per casiloLayout rooms; south door ${DOOR_W}m`,
  })
}

// Shared partitions/rugs/signage for a game floor, so each floor is a complete furnished room set.
const gameFloor = (name, floor, rooms, partitions) => {
  const b = new Builder(name, docs)
  const storey = casiloFloors[floor]
  const baseY = storey.floorY
  const ceilingY = storey.ceilingY
  shell(b, { floorMat: floor === 1 ? 'wood' : 'stone', ceilingY, baseY, wallHeight: storey.clearHeight, southDoor: false, accent: floor === 1 ? 'navy' : 'teal' })
  for (const part of partitions) b.box(part.mat ?? 'teal', part.x, baseY + 1.8, part.z, part.w, 3.6, part.d)
  // gallery runner and elevator/gallery signage
  b.box('carpet', 0, baseY + 0.025, floor === 3 ? -0.05 : -5.5, 27.0, 0.035, 1.35)
  // Portal pieces step inward from the wall face (z -6.6) so none is buried in the wall or in each other.
  b.box('gold', 0, baseY + 1.2, -6.5, 2.2, 2.4, 0.16)
  for (const x of [-0.55, 0.55]) b.box('steel', x, baseY + 1.15, -6.4, 0.9, 2.2, 0.06)
  b.box('navy', 0, baseY + 2.72, -6.5, 1.7, 0.32, 0.08)
  b.box('brightGold', 0, baseY + 2.72, -6.44, 1.1, 0.09, 0.04)
  // elevator directory board beside the lobby doors
  b.standing('darkWood', -2.3, baseY, -6.42, 1.25, 1.05, 0.35)
  b.box('cream', -2.3, baseY + 1.09, -6.62, 1.05, 0.5, 0.05)
  for (const room of rooms) {
    const cx = (room.x0 + room.x1) / 2, cz = (room.z0 + room.z1) / 2
    const w = room.x1 - room.x0, d = room.z1 - room.z0
    const accent = room.accent ?? 'carpet'
    b.box(accent, cx, baseY + 0.024, cz, w - 0.9, 0.035, d - 0.9)
    b.box('carpetGold', cx, baseY + 0.05, cz, w - 1.6, 0.015, d - 1.5)
    for (const dx of [-w * 0.27, w * 0.27]) for (const dz of [-d * 0.27, d * 0.27]) {
      b.box('gold', cx + dx, baseY + 3.46, cz + dz, 0.32, 0.06, 0.32)
      b.box('brightGold', cx + dx, baseY + 3.37, cz + dz, 0.22, 0.14, 0.22)
    }
    // suspended room title board over its doorway
    b.box(accent === 'carpet' ? 'gold' : accent, cx, baseY + 3.05, room.doorZ ?? -4.2, Math.min(w - 1.2, 2.4), 0.36, 0.08)
    for (let i = 0; i < 3; i++) b.box('brightGold', cx - 0.65 + i * 0.65, baseY + 3.05, (room.doorZ ?? -4.2) - 0.05, 0.42, 0.08, 0.03)
    // wall sconces along side walls
    for (const dz of [-d * 0.22, d * 0.22]) for (const x of [room.x0 + 0.15, room.x1 - 0.15]) {
      b.box('gold', x, baseY + 2.35, cz + dz, 0.22, 0.48, 0.2)
      b.box('brightGold', x + (x < room.x0 + 0.5 ? 0.1 : -0.1), baseY + 2.35, cz + dz, 0.08, 0.34, 0.13)
    }
  }
  const floorRooms = casiloRooms.filter((room) => room.floor === floor)
  b.build({
    floor, floorY: baseY, ceilingY,
    rooms: floorRooms.map((room) => room.id), roomBounds: floorRooms,
    games: casiloGamesOnFloor(floor).map((game) => game.id),
    collision: 'furniture and partitions per casiloLayout rooms', partitions,
  })
  return b
}

// ── Floor 1: Tầng Bạn — Xì dách, Hold'em and Tiến lên card salons ──
{
  const rooms = ['tien-len', 'holdem', 'xi-dach'].map((id, i) => ({
    ...casiloRoom(id, 1).rect, accent: ['carpet', 'teal', 'carpet'][i], doorZ: -4.2,
  }))
  // gallery partitions at z=-4.2 with 2.4m door gaps at each room centre, and room dividers
  const partitions = []
  for (const cx of [-9.2, 0, 9.2]) {
    const a = cx === -9.2 ? -13.8 : cx === 0 ? -4.35 : 4.4
    const c = cx === -9.2 ? -4.4 : cx === 0 ? 4.35 : 13.8
    if (cx - 1.2 > a) partitions.push({ x: (a + cx - 1.2) / 2, w: cx - 1.2 - a, z: -4.2, d: 0.26 })
    if (c > cx + 1.2) partitions.push({ x: (cx + 1.2 + c) / 2, w: c - cx - 1.2, z: -4.2, d: 0.26 })
  }
  for (const x of [-4.4, 4.4]) partitions.push({ x, w: 0.26, z: 1.3, d: 10.9 })
  gameFloor('floor-1', 1, rooms, partitions)
}

// ── Floor 2: Tầng Thẩm — chess, Cờ tướng and compact ten-pin bowling ──
{
  const rooms = ['chess', 'xiangqi', 'bowling'].map((id, i) => ({
    ...casiloRoom(id, 2).rect, accent: ['emerald', 'carpet', 'feltBlue'][i], doorZ: -4.2,
  }))
  const partitions = []
  for (const cx of [-9.2, 0, 9.2]) {
    const a = cx === -9.2 ? -13.8 : cx === 0 ? -4.35 : 4.4
    const c = cx === -9.2 ? -4.4 : cx === 0 ? 4.35 : 13.8
    if (cx - 1.2 > a) partitions.push({ x: (a + cx - 1.2) / 2, w: cx - 1.2 - a, z: -4.2, d: 0.26 })
    if (c > cx + 1.2) partitions.push({ x: (cx + 1.2 + c) / 2, w: c - cx - 1.2, z: -4.2, d: 0.26 })
  }
  for (const x of [-4.4, 4.4]) partitions.push({ x, w: 0.26, z: 1.3, d: 10.9 })
  gameFloor('floor-2', 2, rooms, partitions)
}

// ── Floor 3: Tầng Động — pool, darts, dominoes, carrom and air hockey ──
{
  const roomStyles = [
    ['pool', 'feltBlue', -0.9], ['landing', 'carpet', -0.9], ['darts', 'feltBlue', -0.9],
    ['dominoes', 'carpet', 0.8], ['carrom', 'emerald', 0.8], ['air-hockey', 'teal', 0.8],
  ]
  const rooms = roomStyles.map(([id, accent, doorZ]) => ({
    ...casiloRoom(id, 3).rect, accent, doorZ,
  }))
  const partitions = []
  // south partitions z=-0.9: pool [x -13.8..-4.9] with door at cx -9.2; landing [x -4.85..1] door at x -1.9; darts [x 1..13.8] door at 7.4
  for (const [a, c, cx] of [[-13.8, -4.9, -9.2], [-4.85, 1.0, -1.9], [1.0, 13.8, 7.4]]) {
    if (cx - 1.1 > a) partitions.push({ x: (a + cx - 1.1) / 2, w: cx - 1.1 - a, z: -0.9, d: 0.26 })
    if (c > cx + 1.1) partitions.push({ x: (cx + 1.1 + c) / 2, w: c - cx - 1.1, z: -0.9, d: 0.26 })
  }
  for (const x of [-4.875, 1.0]) partitions.push({ x, w: 0.25, z: -3.85, d: 5.9 })
  // north partitions z=0.8: dominoes [-13.8..-4.6] door at -9.2; carrom [-4.4..4.6] door at 0.1; air hockey [4.8..13.8] door at 9.3
  for (const [a, c, cx] of [[-13.8, -4.6, -9.2], [-4.4, 4.6, 0.1], [4.8, 13.8, 9.3]]) {
    if (cx - 1.1 > a) partitions.push({ x: (a + cx - 1.1) / 2, w: cx - 1.1 - a, z: 0.8, d: 0.26 })
    if (c > cx + 1.1) partitions.push({ x: (cx + 1.1 + c) / 2, w: c - cx - 1.1, z: 0.8, d: 0.26 })
  }
  for (const x of [-4.5, 4.7]) partitions.push({ x, w: 0.3, z: 3.8, d: 6.0 })
  // rooms order matches the rects above: pool (SW), landing (S centre elevator), darts (SE),
  // dominoes (NW), carrom (N centre), air hockey (NE).
  gameFloor('floor-3', 3, rooms, partitions)
}

// ── Game props. Each local origin is at its floor station, base at y=0, front +Z. ──
const games = {
  'xi-dach': (b) => {
    // Xì dách salon table: green baize, dark timber apron, dealer tray, shoe, faced-down hands and chips.
    b.standing('darkWood', 0, 0, 0, 3.1, 0.68, 1.58)
    b.box('felt', 0, 0.81, 0, 2.96, 0.18, 1.44)
    b.box('gold', 0, 0.67, 0, 3.28, 0.1, 1.7)
    b.box('darkWood', 0, 0.97, -0.64, 1.25, 0.07, 0.28)
    for (const x of [-0.45, 0, 0.45]) b.box('black', x, 0.94, -0.62, 0.24, 0.06, 0.18)
    b.standing('gold', -1.35, 0.9, -0.55, 0.24, 0.28, 0.16)
    b.box('paper', -1.35, 1.17, -0.55, 0.18, 0.08, 0.12)
    // Six player spots around the table with two facedown cards each, plus visible player's cards.
    for (const [x, z] of [[-1.18, 0.15], [-0.78, 0.5], [0.78, 0.5], [1.18, 0.15], [0.78, -0.18], [-0.78, -0.18]]) {
      b.box('paper', x, 0.929, z, 0.22, 0.012, 0.31)
      b.box('red', x, 0.936, z, 0.18, 0.006, 0.27)
      b.box('white', x + 0.12, 0.932, z - 0.03, 0.08, 0.01, 0.13)
    }
    for (const x of [-1.34, 1.34]) for (const z of [-0.4, 0.3]) {
      for (let i = 0; i < 4; i++) b.standing(i % 2 ? 'gold' : 'red', x, 0.92 + i * 0.035, z, 0.16, 0.03, 0.16)
    }
    // Four chairs: seat, back, brass legs, all readable.
    for (const [x, z, side] of [[-1.0, 1.25, 1], [1.0, 1.25, 1], [-1.0, -1.0, 1], [1.0, -1.0, 1]]) {
      b.standing('red', x, 0.38, z, 0.55, 0.16, 0.55)
      b.standing('gold', x, 0.52, z + 0.24 * side, 0.55, 0.62, 0.12)
      for (const dx of [-0.2, 0.2]) for (const dz of [-0.2, 0.2]) b.standing('darkWood', x + dx, 0, z + dz, 0.07, 0.4, 0.07)
    }
    return b
  },
  holdem: (b) => {
    // Heads-up / short-handed no-limit hold'em table with oval-ended rail, nine seats, community cards.
    b.standing('darkWood', 0, 0.1, 0, 2.9, 0.62, 1.7)
    b.box('gold', 0, 0.75, 0, 3.15, 0.14, 1.94)
    b.box('felt', 0, 0.835, 0, 2.96, 0.07, 1.7)
    b.box('cream', 0, 0.874, 0.02, 1.88, 0.012, 0.055)
    for (let i = 0; i < 5; i++) { b.box('paper', -0.42 + i * 0.21, 0.886, 0.05, 0.17, 0.01, 0.24); b.box(i === 4 ? 'red' : 'black', -0.42 + i * 0.21, 0.892, 0.05, 0.08, 0.008, 0.1) }
    for (const [x, z] of [[-0.98, 0.02], [-0.72, -0.1], [0.72, -0.1], [0.98, 0.02]]) { b.box('paper', x, 0.882, z, 0.18, 0.01, 0.26); b.box('navy', x, 0.888, z, 0.14, 0.008, 0.2) }
    b.box('darkWood', -0.35, 0.86, -0.55, 0.58, 0.07, 0.13)
    for (const [i, x] of [-0.19, -0.08, 0.03, 0.14, 0.25].map((x, i) => [i, x])) {
      for (let k = 0; k < (i % 3) + 1; k++) b.standing(['gold', 'red', 'blue', 'white'][i % 4], x, 0.88 + k * 0.05, -0.55, 0.13, 0.04, 0.13)
    }
    // Ten chairs around the table.
    const seats = [[-1.38, 0], [-1.05, 0.82], [-0.35, 1.0], [0.35, 1.0], [1.05, 0.82], [1.38, 0], [1.05, -0.82], [0.35, -1.0], [-0.35, -1.0], [-1.05, -0.82]]
    for (const [x, z] of seats) {
      b.standing('teal', x, 0.38, z, 0.5, 0.15, 0.5)
      b.standing('gold', x, 0.53, z + (z >= 0 ? 0.22 : -0.22), 0.5, 0.55, 0.1)
      for (const dx of [-0.17, 0.17]) b.standing('darkWood', x + dx, 0, z, 0.06, 0.4, 0.38)
    }
    // Overhead brass chandelier and side drink cart.
    b.box('darkWood', 0, 2.62, 0, 0.06, 0.55, 0.06)
    b.box('gold', 0, 2.3, 0, 2.0, 0.14, 0.55)
    for (const x of [-0.7, 0, 0.7]) b.box('brightGold', x, 2.2, 0, 0.22, 0.12, 0.22)
    return b
  },
  'tien-len': (b) => {
    // Vietnamese Tiến lên card table with four stools, fan of cards, deck, chips, score board.
    b.standing('darkWood', 0, 0, 0, 2.65, 0.74, 2.25)
    b.box('felt', 0, 0.85, 0, 2.5, 0.16, 2.1)
    b.box('gold', 0, 0.73, 0, 2.8, 0.09, 2.39)
    // Fan of cards across the centre, face-up red/black pips and discard stacks.
    for (let i = 0; i < 8; i++) {
      const x = -0.72 + i * 0.2
      b.box(i % 3 ? 'paper' : 'red', x, 0.944, 0.1 + (i % 2) * 0.02, 0.17, 0.012, 0.25)
      b.box('red', x, 0.951, 0.1 + (i % 2) * 0.02, 0.08, 0.006, 0.1)
    }
    for (const x of [-0.55, 0.1, 0.65]) for (let i = 0; i < 5; i++) b.box(i % 2 ? 'black' : 'red', x, 0.945 + i * 0.006, -0.52, 0.19, 0.01, 0.28)
    b.standing('gold', 0.82, 0.93, -0.5, 0.22, 0.13, 0.16)
    // Stools sit clear of the table timber (which spans z +-1.125) so CSG union keeps every seat.
    for (const [x, z, mat] of [[-0.92, 1.42, 'blue'], [0.92, 1.42, 'red'], [-0.92, -1.42, 'emerald'], [0.92, -1.42, 'gold']]) {
      b.standing(mat, x, 0.38, z, 0.52, 0.16, 0.52)
      b.standing('wood', x, 0.53, z + (z > 0 ? 0.22 : -0.22), 0.5, 0.52, 0.1)
      for (const dx of [-0.17, 0.17]) b.standing('gold', x + dx, 0, z, 0.06, 0.39, 0.36)
    }
    for (const [x, z] of [[-0.55, 0.5], [0.55, 0.5], [-0.55, -0.5], [0.55, -0.5]]) { for (let i = 0; i < 3; i++) b.standing(i % 2 ? 'red' : 'white', x, 0.94 + i * 0.04, z, 0.14, 0.035, 0.14) }
    return b
  },
  chess: (b) => {
    // Chess table, inlaid 8x8 board, correctly coloured 32-piece set, two chairs and clock.
    b.standing('darkWood', 0, 0, 0, 1.55, 0.68, 1.2)
    b.box('gold', 0, 0.75, 0, 1.66, 0.08, 1.31)
    const unit = 0.125
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) b.box((r + c) % 2 ? 'cream' : 'darkWood', (c - 3.5) * unit, 0.795, (r - 3.5) * unit, unit, 0.025, unit)
    for (let c = 0; c < 8; c++) {
      for (const [r, side] of [[0, 'white'], [1, 'white'], [6, 'black'], [7, 'black']]) {
        const x = (c - 3.5) * unit, z = (r - 3.5) * unit
        const kind = r === 0 || r === 7 ? 'rook' : r === 1 || r === 6 ? 'pawn' : 'piece'
        const w = kind === 'pawn' ? 0.055 : 0.075, h = kind === 'pawn' ? 0.13 : kind === 'rook' ? 0.19 : 0.23
        b.standing(side === 'white' ? 'ivory' : 'black', x, 0.815, z, w, h, w)
        if (kind !== 'pawn') b.standing(side === 'white' ? 'ivory' : 'black', x, 0.815 + h, z, w * 0.62, 0.035, w * 0.62)
      }
    }
    // A couple of pieces moved into the centre for readability.
    b.standing('white', -0.06, 0.815, 0.19, 0.07, 0.17, 0.07); b.standing('black', 0.19, 0.815, -0.06, 0.07, 0.17, 0.07)
    b.standing('gold', 0.58, 0.79, 0.25, 0.18, 0.22, 0.15); b.box('black', 0.58, 1.06, 0.25, 0.12, 0.07, 0.08)
    for (const z of [-0.83, 0.83]) {
      b.standing('emerald', 0, 0.38, z, 0.62, 0.14, 0.4); b.standing('emerald', 0, 0.5, z + (z > 0 ? 0.18 : -0.18), 0.62, 0.48, 0.09)
      for (const dx of [-0.22, 0.22]) b.standing('darkWood', dx, 0, z, 0.07, 0.38, 0.32)
    }
    return b
  },
  xiangqi: (b) => {
    // Cờ tướng table: 9x10 grid on wood, river gap, red and black round pieces, stools and clock.
    b.standing('darkWood', 0, 0, 0, 1.55, 0.68, 1.32)
    b.box('gold', 0, 0.75, 0, 1.66, 0.08, 1.43)
    b.box('ivory', 0, 0.8, 0, 1.34, 0.025, 1.18)
    for (let r = 0; r < 10; r++) b.box('darkWood', 0, 0.816, -0.51 + r * 0.113, 1.16, 0.012, 0.015)
    for (let c = 0; c < 9; c++) b.box('darkWood', -0.52 + c * 0.13, 0.816, 0, 0.015, 0.012, 1.14)
    b.box('cream', 0, 0.83, 0, 1.06, 0.016, 0.1)
    const piece = (x, z, red) => { b.standing(red ? 'red' : 'emerald', x, 0.826, z, 0.102, 0.036, 0.102); b.box('ivory', x, 0.868, z, 0.066, 0.02, 0.066) }
    const rows = [-0.51, -0.34, 0.34, 0.51]
    for (const z of rows) for (const c of [0, 1, 2, 3, 4, 5, 6, 7, 8]) if ((z === -0.51 || z === 0.51) || (c === 0 || c === 1 || c === 7 || c === 8)) piece(-0.52 + c * 0.13, z, z < 0)
    for (const c of [2, 6]) for (const z of [-0.065, 0.065]) piece(-0.52 + c * 0.13, z, z > 0)
    piece(-0.26, 0.17, true); piece(0.0, -0.11, false)
    b.standing('gold', 0.58, 0.79, 0.28, 0.17, 0.22, 0.15)
    for (const z of [-0.88, 0.88]) {
      b.standing('wood', 0, 0.36, z, 0.55, 0.14, 0.55); b.standing('red', 0, 0.5, z + (z > 0 ? 0.23 : -0.23), 0.55, 0.42, 0.09)
      for (const dx of [-0.21, 0.21]) b.standing('gold', dx, 0, z, 0.065, 0.36, 0.45)
    }
    return b
  },
  dominoes: (b) => {
    // Dominoes table with four racks of face-down tiles and a laid-out chain showing black pips.
    b.standing('darkWood', 0, 0, 0, 1.48, 0.66, 1.48)
    b.box('gold', 0, 0.73, 0, 1.62, 0.08, 1.62)
    b.box('poolGreen', 0, 0.79, 0, 1.44, 0.07, 1.44)
    const tile = (x, z, w, d, f = 0) => { b.box('ivory', x, 0.835, z, w, 0.04, d); b.box('dominoBlack', x, 0.86, z, w * 0.82, 0.008, d * 0.82, f); }
    // Chain snakes gently across the baize.
    const spots = [[-0.44, 0.2], [-0.22, 0.2], [0, 0.2], [0.22, 0.2], [0.22, -0.02], [0, -0.02], [-0.22, -0.02], [-0.22, -0.24], [0, -0.24], [0.22, -0.24]]
    for (const [x, z] of spots) {
      b.box('ivory', x, 0.835, z, 0.1, 0.045, 0.2); b.box('dominoBlack', x, 0.86, z, 0.075, 0.01, 0.17)
      b.box('dominoBlack', x - 0.02, 0.87, z - 0.035, 0.025, 0.01, 0.025); b.box('dominoBlack', x + 0.02, 0.87, z + 0.035, 0.025, 0.01, 0.025)
    }
    // Four tile studs/racks around the table.
    for (const x of [-0.55, 0, 0.55]) b.standing('darkWood', x, 0.83, 0.55, 0.09, 0.02, 0.31)
    for (const x of [-0.55, 0, 0.55]) for (let i = 0; i < 3; i++) b.standing('ivory', x + 0.03, 0.86 + i * 0.006, 0.55, 0.25 - i * 0.04, 0.055, 0.095)
    for (const [x, z] of [[-0.88, 0.83], [0.88, 0.83], [-0.88, -0.83], [0.88, -0.83]]) {
      b.standing('emerald', x, 0.38, z, 0.52, 0.15, 0.52); b.standing('darkWood', x, 0.53, z + (z > 0 ? 0.23 : -0.23), 0.52, 0.52, 0.09)
      for (const dx of [-0.18, 0.18]) b.standing('gold', x + dx, 0, z, 0.06, 0.39, 0.35)
    }
    return b
  },
  carrom: (b) => {
    // Carrom board: wooden frame, pale ply playing surface, four corner pockets, centre ring, coins, striker.
    b.standing('darkWood', 0, 0.28, 0, 1.3, 0.32, 1.3)
    b.box('wood', 0, 0.72, 0, 1.4, 0.15, 1.4)
    b.box('ivory', 0, 0.805, 0, 1.2, 0.03, 1.2)
    b.box('red', 0, 0.826, 0, 0.42, 0.008, 0.42)
    b.box('gold', 0, 0.827, 0, 0.3, 0.008, 0.3)
    b.box('ivory', 0, 0.831, 0, 0.21, 0.008, 0.21)
    for (const [dx, dz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
      b.box('black', dx * 0.56, 0.83, dz * 0.56, 0.16, 0.025, 0.16)
      const mat = dx * dz > 0 ? 'red' : 'gold'
      for (let i = 0; i < 3; i++) b.standing(mat, -0.06 + i * 0.06, 0.828, -0.035 + (i % 2) * 0.07, 0.065, 0.025, 0.065)
    }
    b.box('steel', 0.21, 0.842, 0.32, 0.13, 0.04, 0.13)
    b.box('blue', 0.32, 0.842, 0.12, 0.1, 0.03, 0.1)
    for (const [x, z] of [[-0.84, 0.84], [0.84, 0.84], [-0.84, -0.84], [0.84, -0.84]]) {
      b.standing('wood', x, 0.34, z, 0.42, 0.13, 0.42); b.standing('red', x, 0.47, z + (z > 0 ? 0.19 : -0.19), 0.42, 0.42, 0.08)
      for (const dx of [-0.15, 0.15]) b.standing('darkWood', x + dx, 0, z, 0.06, 0.34, 0.34)
    }
    return b
  },
  'air-hockey': (b) => {
    // Air hockey table with blue playfield, goal slots, two mallets, two pucks and overhead lamps.
    b.standing('navy', 0, 0.25, 0, 2.35, 0.6, 1.25)
    b.box('red', 0, 0.78, 0, 2.56, 0.14, 1.47)
    b.box('lightBlue', 0, 0.865, 0, 2.36, 0.03, 1.25)
    b.box('white', 0, 0.885, 0, 0.07, 0.01, 1.18)
    b.box('cream', 0, 0.885, 0, 0.09, 0.012, 0.09)
    for (const x of [-1.19, 1.19]) { b.box('black', x, 0.825, 0, 0.07, 0.07, 0.48); b.box('gold', x - Math.sign(x) * 0.04, 0.78, 0, 0.1, 0.18, 0.54) }
    for (const [x, z] of [[-0.84, 0.28], [0.84, -0.16]]) { b.box('red', x, 0.905, z, 0.22, 0.035, 0.22); b.standing('black', x, 0.915, z, 0.11, 0.07, 0.11) }
    for (const [x, z] of [[0.12, 0.22], [-0.3, -0.2]]) b.standing('black', x, 0.88, z, 0.1, 0.025, 0.1)
    for (const x of [-0.85, 0.85]) for (const z of [-0.44, 0.44]) b.standing('steel', x, 0, z, 0.08, 0.27, 0.08)
    for (const x of [-0.9, 0.9]) { b.box('navy', x, 2.68, 0, 0.07, 0.8, 0.07); b.box('brightGold', x, 2.31, 0, 0.28, 0.12, 0.84) }
    for (const z of [-0.85, 0.85]) {
      b.standing('red', 0, 0.38, z, 0.55, 0.14, 0.34); b.standing('red', 0, 0.52, z + Math.sign(z) * 0.17, 0.55, 0.52, 0.08)
      for (const dx of [-0.19, 0.19]) b.standing('steel', dx, 0, z, 0.06, 0.38, 0.28)
    }
    return b
  },
  bowling: (b) => {
    // Compact stylised two-lane ten-pin bowling (non-regulation): maple lanes, gutters, foul line, 10 pins per lane, ball returns.
    for (const lx of [-1.7, 1.7]) {
      b.standing('lane', lx, 0.08, 0, 1.25, 0.16, 3.1)
      b.box('laneMark', lx, 0.242, 0, 1.1, 0.015, 3.0)
      for (const dx of [-0.68, 0.68]) { b.standing('steel', lx + dx, 0.06, 0, 0.11, 0.19, 3.1); b.box('black', lx + dx, 0.23, 0, 0.09, 0.07, 3.0) }
      // Foul line and six lane arrows near the bowler.
      b.box('red', lx, 0.254, 1.28, 1.08, 0.015, 0.08)
      for (const [dx, dz] of [[0, -0.5], [-0.28, -0.2], [0.28, -0.2], [-0.5, 0.1], [0.5, 0.1]]) b.box('cream', lx + dx, 0.257, dz, 0.1, 0.01, 0.15)
      // Pin deck, ten pins in triangle: rows 1-2-3-4.
      b.box('black', lx, 0.25, -1.38, 1.12, 0.015, 0.55)
      for (let row = 0; row < 4; row++) for (let c = 0; c < row + 1; c++) {
        const x = lx + (c - row / 2) * 0.22, z = -1.52 + row * 0.16
        b.standing('pin', x, 0.255, z, 0.12, 0.36, 0.12)
        b.box('pinRed', x, 0.635, z, 0.13, 0.055, 0.13)
        b.box('white', x, 0.68, z, 0.075, 0.055, 0.075)
      }
      // Ball return rack at the front and three coloured balls sitting ready.
      b.standing('darkWood', lx, 0.05, 1.43, 0.82, 0.42, 0.34)
      b.box('steel', lx, 0.48, 1.43, 0.88, 0.07, 0.4)
      for (const [i, mat] of ['blue', 'red', 'purple'].entries()) b.box(mat, lx - 0.25 + i * 0.25, 0.6, 1.43, 0.2, 0.2, 0.2)
    }
    // Shared pin masking backdrop and overhead ball-return screen.
    b.box('navy', 0, 1.35, -1.62, 5.9, 2.35, 0.18)
    b.box('gold', 0, 2.45, -1.73, 6.0, 0.16, 0.1)
    b.box('brightGold', 0, 2.75, 0, 0.27, 0.09, 0.27)
    b.box('black', 0, 2.8, -1.59, 2.1, 0.6, 0.1)
    for (let i = 0; i < 8; i++) b.box(i % 2 ? 'brightGold' : 'lightBlue', -0.7 + i * 0.2, 2.8, -1.66, 0.11, 0.28, 0.04)
    for (const x of [-2.95, 2.95]) b.standing('gold', x, 0, -1.5, 0.18, 2.75, 0.18)
    for (const x of [-1.7, 1.7]) b.box('brightGold', x, 2.92, 0.65, 1.2, 0.07, 0.75)
    return b
  },
  pool: (b) => {
    // 8-ball pool table: green baize, wood rails, 6 pockets, triangle of balls, cue ball, two cues, overhead lamp.
    b.standing('darkWood', 0, 0, 0, 2.45, 0.62, 1.28)
    b.box('rail', 0, 0.72, 0, 2.62, 0.14, 1.45)
    b.box('poolGreen', 0, 0.805, 0, 2.36, 0.06, 1.17)
    for (const x of [-1.1, 0, 1.1]) for (const z of [-0.57, 0.57]) b.box('black', x, 0.83, z, 0.2, 0.09, 0.14)
    for (const z of [-0.57, 0.57]) b.box('gold', 0, 0.86, z, 0.65, 0.05, 0.04)
    // Triangle of 15 balls, apex toward the break end (negative z), cue ball near positive z.
    const cols = ['ballYellow', 'ballBlue', 'ballRed', 'ballOrange', 'ballPurple', 'ballBlack']
    let n = 0
    for (let row = 0; row < 5; row++) for (let c = 0; c < row + 1; c++) {
      const x = 0.55 + (c - row / 2) * 0.092, z = -0.12 + row * 0.082
      b.standing(cols[n++ % cols.length], x, 0.835, z, 0.078, 0.078, 0.078)
    }
    b.standing('white', -0.75, 0.835, 0.25, 0.078, 0.078, 0.078)
    // Cues lying along the rail and a triangle rack hung at the side.
    for (const z of [-0.79, 0.79]) { b.box('wood', 0, 0.36, z, 2.3, 0.045, 0.045); b.box('cream', 0, 0.36, z, 0.18, 0.055, 0.055) }
    // Two chairs, wall cue rack, score bead strings and three-shade lamp.
    b.standing('wood', 0, 0.4, 0.94, 0.62, 0.14, 0.38); b.standing('red', 0, 0.54, 1.11, 0.62, 0.5, 0.08)
    for (const dx of [-0.23, 0.23]) b.standing('darkWood', dx, 0, 0.94, 0.07, 0.4, 0.32)
    b.box('darkWood', 0, 1.82, 0, 0.06, 1.1, 0.06)
    for (const x of [-0.65, 0, 0.65]) { b.box('gold', x, 2.3, 0, 1.1, 0.13, 0.33); b.box('brightGold', x, 2.22, 0, 0.48, 0.12, 0.22) }
    return b
  },
  darts: (b) => {
    // Darts 501 bay: bristle board on cabinet, oche line, three darts, scoreboard and brass lamps.
    // Board is mounted on the north wall side (-z), face toward the visitor (+z).
    b.standing('darkWood', 0, 0, -1.28, 2.8, 2.28, 0.24)
    b.box('navy', 0, 2.34, -1.38, 3.0, 0.14, 0.3)
    b.box('gold', 0, 2.46, -1.22, 2.84, 0.08, 0.16)
    for (const x of [-0.87, 0, 0.87]) { b.box('brightGold', x, 2.59, -1.1, 0.26, 0.12, 0.28); b.box('gold', x, 2.31, -1.18, 0.07, 0.42, 0.07) }
    // Dartboard concentric square approximations of rings (readable at game scale).
    // Each smaller ring steps 6 mm forward (+z) so the union keeps every coloured ring.
    for (const [i, [s, mat]] of [[1.03, 'black'], [0.91, 'cream'], [0.8, 'black'], [0.68, 'cream'], [0.56, 'red'], [0.43, 'emerald'], [0.3, 'red'], [0.16, 'feltBlue']].entries()) {
      b.box(mat, 0, 1.62, -1.13 + i * 0.006, s, s, 0.025)
    }
    // Eight red/cream wedges around the face, in front of the ring stack.
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4
      b.box(i % 2 ? 'cream' : 'black', Math.cos(a) * 0.38, 1.62 + Math.sin(a) * 0.38, -1.06, 0.19, 0.19, 0.03, i)
      b.box(i % 2 ? 'red' : 'emerald', Math.cos(a + Math.PI / 8) * 0.24, 1.62 + Math.sin(a + Math.PI / 8) * 0.24, -1.055, 0.11, 0.11, 0.03)
    }
    // Three darts lodged at the bull and trebles.
    for (const [x, y] of [[0.06, 1.67], [-0.26, 1.82], [0.3, 1.46]]) {
      b.box('steel', x, y, -1.05, 0.035, 0.035, 0.18)
      b.box('red', x, y, -0.94, 0.075, 0.075, 0.11)
      b.box('cream', x, y, -0.84, 0.13, 0.13, 0.035)
    }
    // Oche mat (toe line), wall scoreboard and chalk ledge.
    b.box('black', 0, 0.018, 0.27, 2.8, 0.035, 0.48)
    b.box('cream', 0, 0.042, 0.51, 2.6, 0.012, 0.045)
    b.box('black', -1.55, 1.86, 0.08, 0.2, 1.48, 0.12)
    b.box('paper', -1.55, 1.86, 0.02, 0.17, 1.24, 0.04)
    b.box('darkWood', 1.55, 1.5, 0.2, 0.66, 1.35, 0.4)
    for (let i = 0; i < 3; i++) b.box('red', 1.45 + i * 0.12, 1.64, 0.41, 0.08, 0.18, 0.05)
    b.box('paper', 1.55, 1.16, 0.41, 0.48, 0.48, 0.035)
    return b
  },
}
for (const name of casiloGameIds) {
  const build = games[name]
  if (!build) throw new Error(`Missing Casilô game builder: ${name}`)
  const b = new Builder(name, docs)
  build(b)
  const layoutGame = casiloGame(name)
  b.build({
    floor: layoutGame.floor, room: layoutGame.room, station: layoutGame.station,
    yaw: layoutGame.yaw, viewSpot: layoutGame.viewSpot, half: layoutGame.half, playable: layoutGame.playable,
    role: 'casilo-game-prop',
  })
}
// Keep the intended footprint honest: every game prop fits inside its layout half extent.
for (const d of docs) {
  const layoutGame = (casiloGameIds.includes(d.name)) ? casiloGame(d.name) : undefined
  if (!layoutGame) continue
  const { min, max } = d.spec.bounds
  const h = [layoutGame.half.x, layoutGame.half.z]
  if (min[0] < -h[0] - 0.05 || max[0] > h[0] + 0.05 || min[2] < -h[1] - 0.05 || max[2] > h[1] + 0.05) console.warn('overshoot', d.name, min, max, h)
}
if (casiloBuildingTopY < casiloFloors.at(-1).ceilingY + 0.16 || casiloRoofY < casiloFloors.at(-1).ceilingY) {
  throw new Error('Casilô roof must stay above the top ceiling slab')
}
const orderedDocs = casiloModelIds.map((name) => {
  const doc = docs.find((candidate) => candidate.name === name)
  if (!doc) throw new Error(`Missing Casilô model: ${name}`)
  return doc
})
if (docs.length !== orderedDocs.length) {
  throw new Error(`Unexpected extra Casilô models: ${docs.map((d) => d.name).join(', ')}`)
}
async function measure(path) {
  const bytes = await readFile(path)
  const model = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)))
  const primitives = model.meshes.flatMap((mesh) => mesh.primitives)
  const ends = primitives.map((primitive) => model.accessors[primitive.attributes.POSITION])
  const over = (pick, key) => [0, 1, 2].map((axis) => pick(...ends.map((accessor) => accessor[key][axis])))
  return {
    min: over(Math.min, 'min'),
    max: over(Math.max, 'max'),
    triangles: primitives.reduce((sum, { indices }) => sum + model.accessors[indices].count / 3, 0),
    materials: primitives.map((primitive) => model.materials[primitive.material]?.name),
  }
}

async function exportOne({ name, forma, spec }, work, writeSpec) {
  const source = join(out, 'forma', `${name}.forma`)
  const raw = join(work, `${name}.raw.glb`)
  const packed = join(out, `${name}.glb`)
  await run('npx', ['--yes', 'forma-3d@0.4.2', 'eval', '--strict', '--out', raw, source], { cwd: repo, maxBuffer: 1e8 })
  await run('python3', [join(repo, 'scripts/pack-forma-stall.py'), raw, packed, join(out, `${name}.json`)], { cwd: repo })
  const { min, max, triangles, materials } = await measure(packed)
  const wanted = spec.materials.map((material) => material.name)
  const missing = wanted.filter((material) => !materials.includes(material))
  const extra = materials.filter((material) => !wanted.includes(material))
  if (missing.length || extra.length) {
    throw new Error(`${name}: Forma union dropped or changed materials (missing ${missing.join(', ') || '-'}, unexpected ${extra.join(', ') || '-'})`)
  }
  spec.materials = wanted.map((material) => spec.materials.find((entry) => entry.name === material))
  spec.bounds = { min, max }
  spec.triangles = triangles
  if (writeSpec) await writeFile(join(out, `${name}.json`), JSON.stringify(spec, null, 2) + '\n')
  return { name, triangles, boxes: spec.cells.length, bytes: (await readFile(packed)).length }
}

await mkdir(join(out, 'forma'), { recursive: true })
for (const d of orderedDocs) {
  await writeFile(join(out, 'forma', `${d.name}.forma`), d.forma)
  await writeFile(join(out, `${d.name}.json`), JSON.stringify(d.spec, null, 2) + '\n')
}
const work = await mkdtemp(join(tmpdir(), 'casilo-forma-'))
try {
  const queue = [...orderedDocs].map((d) => ({ ...d, spec: structuredClone(d.spec) }))
  const done = []
  await Promise.all([0, 1, 2].map(async () => {
    while (queue.length) done.push(await exportOne(queue.shift(), work, true))
  }))
  done.sort((a, b) => casiloModelIds.indexOf(a.name) - casiloModelIds.indexOf(b.name))
  for (const d of done) console.log(`${d.name}: ${d.boxes} boxes, ${d.triangles} triangles, ${d.bytes} bytes`)
} finally {
  await rm(work, { recursive: true, force: true })
}
