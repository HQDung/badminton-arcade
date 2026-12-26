// Procedural Babylon fallback for every Casilô model. The game never depends
// on a GLB arriving: until it loads, or if it fails, these eased solid parts
// keep the four-storey building, its rooms, entrance, roof and all eleven
// furnished game stations (docs/LOOK.md: rounded edges, no raw boxes).
// Replaced (and hidden) as soon as the Forma GLB is ready.
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { easedBoxData } from './boxShapes'
import {
  casiloBuildingTopY, casiloFloor, casiloLedHex, casiloRoofY, casiloRooms, casiloShell,
  type CasiloFloorId, type CasiloGameId, type CasiloModelId,
} from './casiloLayout'

const hex = (value: string): Color3 => Color3.FromHexString(value)

const colors = {
  navy: hex('#152b3d'), teal: hex('#1d5360'), cream: hex('#f2dfb8'), gold: hex('#dca846'),
  brightGold: hex('#ffd66b'), wood: hex('#5e3523'), darkWood: hex('#321f19'), felt: hex('#176447'),
  feltBlue: hex('#225a87'), red: hex('#bd3644'), black: hex('#15161d'), white: hex('#f5f0e3'),
  glass: hex('#76b5cf'), stone: hex('#b7ad9e'), carpet: hex('#603345'), lane: hex('#d49a54'),
  poolGreen: hex('#1e7654'), rail: hex('#3c2015'), emerald: hex('#218168'), purple: hex('#68275a'),
  ivory: hex('#e8dbb8'), lightBlue: hex('#72c7e6'), steel: hex('#8c98a4'), paper: hex('#fff9e9'),
  blue: hex('#3676c4'), glassLit: hex('#ffcf7a'), glassDeep: hex('#2c6280'),
  ledGold: hex(casiloLedHex.ledGold), ledAmber: hex(casiloLedHex.ledAmber), ledWhite: hex(casiloLedHex.ledWhite),
  ledPink: hex(casiloLedHex.ledPink), ledCyan: hex(casiloLedHex.ledCyan), ledRed: hex(casiloLedHex.ledRed),
  ledGreen: hex(casiloLedHex.ledGreen),
}

type Built = { root: TransformNode; piece: (mat: keyof typeof colors, x: number, y: number, z: number, w: number, h: number, d: number) => Mesh }
const materialCache = new WeakMap<Scene, Map<string, StandardMaterial>>()

function materials(scene: Scene) {
  let cache = materialCache.get(scene)
  if (!cache) {
    cache = new Map()
    materialCache.set(scene, cache)
  }
  return (name: keyof typeof colors) => {
    let material = cache!.get(name)
    if (!material) {
      material = new StandardMaterial(`casilo-fallback-${name}`, scene)
      material.diffuseColor = colors[name]
      material.specularColor = new Color3(0.08, 0.08, 0.08)
      if (String(name).startsWith('led')) material.emissiveColor = colors[name].clone()
      cache!.set(name, material)
    }
    return material
  }
}

function builder(scene: Scene, id: CasiloModelId): Built {
  const root = new TransformNode(`casilo-fallback-${id}`, scene)
  root.metadata = { casiloFallback: id }
  const material = materials(scene)
  let serial = 0
  return {
    root,
    piece(name, x, y, z, w, h, d) {
      // Eased edges like every other solid in the city, built straight from
      // the vertex data so the fallback keeps one mesh per part and its own
      // colour material (the LED sweep reads those material names).
      const { positions, normals, uvs, indices } = easedBoxData(w, h, d)
      const data = new VertexData()
      data.positions = positions
      data.normals = normals
      data.uvs = uvs
      data.indices = indices
      const mesh = new Mesh(`casilo-fb-${id}-${serial++}`, scene)
      data.applyToMesh(mesh)
      mesh.parent = root
      mesh.position.set(x, y, z)
      mesh.material = material(name)
      return mesh
    },
  }
}

function shell(b: Built, floorId: CasiloFloorId) {
  const storey = casiloFloor(floorId)
  const base = storey.floorY
  const top = storey.ceilingY
  const hw = casiloShell.width / 2
  const hd = casiloShell.depth / 2
  const wall = casiloShell.wall
  const accent = floorId === 0 || floorId === 3 ? 'teal' : 'navy'
  // Floor and roof slabs keep the room enclosed; the viewer clips only its own
  // cutaway above the ceiling, the city always keeps this roof.
  b.piece(floorId === 1 ? 'wood' : 'stone', 0, base - 0.09, 0, casiloShell.width, 0.18, casiloShell.depth)
  b.piece('navy', 0, top + 0.08, 0, casiloShell.width, 0.16, casiloShell.depth)
  for (const x of [-hw + wall / 2, hw - wall / 2]) b.piece(accent, x, base + storey.clearHeight / 2, 0, wall, storey.clearHeight, casiloShell.depth)
  b.piece(accent, 0, base + storey.clearHeight / 2, hd - wall / 2, casiloShell.width, storey.clearHeight, wall)
  if (floorId === 0) {
    const half = casiloShell.door.width / 2
    const side = hw - half
    for (const signed of [-1, 1]) b.piece(accent, signed * (half + side / 2), base + storey.clearHeight / 2, -hd + wall / 2, side, storey.clearHeight, wall)
    const lintel = storey.clearHeight - casiloShell.door.height
    b.piece(accent, 0, base + casiloShell.door.height + lintel / 2, -hd + wall / 2, casiloShell.door.width, lintel, wall)
    b.piece('brightGold', 0, base + 3.18, -hd - 0.12, 4.8, 0.12, 0.28)
  } else {
    b.piece(accent, 0, base + storey.clearHeight / 2, -hd + wall / 2, casiloShell.width, storey.clearHeight, wall)
  }
  // Room carpets and suspended door boards, derived from the shared layout.
  for (const room of casiloRooms.filter((entry) => entry.floor === floorId)) {
    const cx = (room.rect.x0 + room.rect.x1) / 2
    const cz = (room.rect.z0 + room.rect.z1) / 2
    const w = room.rect.x1 - room.rect.x0
    const d = room.rect.z1 - room.rect.z0
    const tint = room.id === 'bowling' || room.id === 'pool' || room.id === 'darts' ? 'feltBlue'
      : room.id === 'chess' || room.id === 'carrom' ? 'emerald' : 'carpet'
    b.piece(tint, cx, base + 0.024, cz, Math.max(0.2, w - 0.9), 0.035, Math.max(0.2, d - 0.9))
    if (!room.enclosed) continue
    // Partition on the gallery side of each room, leaving a door gap.
    const southGallery = floorId === 1 || floorId === 2
    const gallerySide = floorId === 3 ? (cz < 0 ? room.rect.z1 - 0.12 : room.rect.z0 + 0.12) : room.rect.z0 + 0.12
    const gap = 2.2
    const left = cx - gap / 2 - room.rect.x0
    const right = room.rect.x1 - cx - gap / 2
    if (left > 0.15) b.piece(accent, (room.rect.x0 + cx - gap / 2) / 2, base + 1.8, gallerySide, left, 3.6, 0.26)
    if (right > 0.15) b.piece(accent, (cx + gap / 2 + room.rect.x1) / 2, base + 1.8, gallerySide, right, 3.6, 0.26)
    if (southGallery || floorId === 3) b.piece('gold', cx, base + 3.02, gallerySide, Math.min(w - 1.2, 2.4), 0.32, 0.08)
  }
}

function gameProp(b: Built, id: CasiloGameId) {
  // Built around the prop origin with its base at y=0, like the Forma GLB:
  // the caller places and turns the whole root at the layout station.
  const at = (mat: keyof typeof colors, x: number, h: number, z: number, w: number, dh: number, d: number) =>
    b.piece(mat, x, h, z, w, dh, d)
  const table = (top: keyof typeof colors, w: number, d: number, h = 0.82, thickness = 0.14, legs: keyof typeof colors = 'darkWood') => {
    at(top, 0, h, 0, w, thickness, d)
    at(legs, 0, (h - thickness / 2) / 2, 0, w * 0.78, h - thickness / 2, d * 0.72)
  }
  const chairs = (mat: keyof typeof colors, seats: readonly (readonly [number, number])[]) => {
    for (const [x, z] of seats) {
      at(mat, x, 0.44, z, 0.5, 0.16, 0.5)
      at(mat, x, 0.78, z + (z >= 0 ? 0.22 : -0.22), 0.5, 0.52, 0.1)
    }
  }
  switch (id) {
    case 'xi-dach':
      table('felt', 3.0, 1.5, 0.84, 0.16)
      chairs('red', [[-1, 1.2], [1, 1.2], [-1, -1.1], [1, -1.1]])
      break
    case 'holdem':
      table('felt', 3.0, 1.75, 0.84, 0.16)
      chairs('teal', [[-1.35, 0], [-0.85, 0.85], [0, 1], [0.85, 0.85], [1.35, 0], [0.85, -0.85], [0, -1], [-0.85, -0.85]])
      at('brightGold', 0, 2.35, 0, 1.8, 0.12, 0.5)
      break
    case 'tien-len':
      table('felt', 2.55, 2.1, 0.84, 0.16)
      chairs('blue', [[-0.92, 1.4], [0.92, 1.4]])
      chairs('red', [[-0.92, -1.4], [0.92, -1.4]])
      break
    case 'chess':
      table('gold', 1.5, 1.25, 0.78, 0.08)
      at('cream', 0, 0.84, 0, 1.0, 0.04, 1.0)
      at('black', 0, 0.9, 0, 0.75, 0.08, 0.75)
      chairs('emerald', [[0, -0.84], [0, 0.84]])
      break
    case 'xiangqi':
      table('gold', 1.55, 1.32, 0.78, 0.08)
      at('ivory', 0, 0.84, 0, 1.24, 0.03, 1.12)
      at('red', -0.35, 0.9, 0.3, 0.6, 0.08, 0.4)
      chairs('wood', [[0, -0.86], [0, 0.86]])
      break
    case 'bowling':
      for (const lx of [-1.7, 1.7]) {
        at('lane', lx, 0.16, 0, 1.25, 0.16, 3.1)
        at('black', lx, 0.25, -1.38, 1.12, 0.04, 0.55)
        for (let row = 0; row < 4; row++) for (let c = 0; c <= row; c++) {
          at('white', lx - row / 2 * 0.22 + c * 0.22, 0.5, -1.52 + row * 0.16, 0.12, 0.36, 0.12)
        }
        at('red', lx, 0.55, 1.43, 0.58, 0.36, 0.34)
      }
      at('navy', 0, 1.35, -1.62, 5.9, 2.35, 0.18)
      at('gold', 0, 2.52, -1.68, 5.95, 0.14, 0.12)
      at('brightGold', 0, 2.82, 0, 1.8, 0.12, 0.5)
      break
    case 'pool':
      table('poolGreen', 2.5, 1.4, 0.75, 0.14, 'rail')
      at('gold', -0.3, 2.3, 0, 0.9, 0.12, 0.3)
      at('gold', 0.5, 2.3, 0, 0.9, 0.12, 0.3)
      chairs('red', [[0, 0.95]])
      break
    case 'darts':
      at('darkWood', 0, 1.14, -1.28, 2.8, 2.28, 0.24)
      at('gold', 0, 2.42, -1.2, 2.84, 0.1, 0.16)
      at('cream', 0, 1.62, -1.1, 0.96, 0.96, 0.05)
      at('red', 0, 1.62, -1.07, 0.64, 0.64, 0.04)
      at('emerald', 0, 1.62, -1.05, 0.34, 0.34, 0.03)
      at('black', 0, 0.024, 0.27, 2.8, 0.04, 0.48)
      at('darkWood', 1.55, 1.5, 0.2, 0.66, 1.35, 0.4)
      break
    case 'dominoes':
      table('poolGreen', 1.5, 1.5, 0.8, 0.12)
      chairs('emerald', [[-0.88, 0.83], [0.88, 0.83], [-0.88, -0.83], [0.88, -0.83]])
      at('ivory', 0, 0.88, 0, 1.12, 0.04, 1.12)
      break
    case 'carrom':
      table('ivory', 1.35, 1.35, 0.82, 0.12, 'wood')
      at('red', 0, 0.89, 0, 0.42, 0.02, 0.42)
      chairs('wood', [[-0.84, 0.84], [0.84, 0.84], [-0.84, -0.84], [0.84, -0.84]])
      break
    case 'air-hockey':
      table('lightBlue', 2.35, 1.25, 0.86, 0.12, 'navy')
      at('red', 0, 0.95, 0, 0.3, 0.06, 0.3)
      at('red', -0.55, 0.95, 0.25, 0.3, 0.06, 0.3)
      chairs('red', [[0, -0.86], [0, 0.86]])
      break
  }
}

export function buildCasiloFallback(scene: Scene, id: CasiloModelId): TransformNode {
  const b = builder(scene, id)
  if (id === 'exterior') {
    const part = (mat: keyof typeof colors, x: number, y: number, z: number, w: number, h: number, d: number) =>
      b.piece(mat, x, y, z, w, h, d)
    // Same silhouette as the Forma exterior: glazed storeys held by cream
    // bands and piers, the south sign pylon and two lit roof boards.
    part('stone', 0, 0.16, 0, 27.6, 0.32, 13.6)
    for (const y of [4.35, 8.25, 12.15]) part('cream', 0, y, 0, 27.4, 0.32, 13.4)
    part('cream', 0, 16.05, 0, 27.8, 0.3, 13.8)
    for (const x of [-13.17, 13.17]) for (const z of [-6.37, 6.37]) part('cream', x, 8.1, z, 0.66, 15.6, 0.66)
    const storeys = [[0.45, 4.18], [4.52, 8.08], [8.42, 11.98], [12.32, 15.88]]
    for (let f = 0; f < storeys.length; f++) {
      const [y0, y1] = storeys[f]
      const cy = (y0 + y1) / 2
      const h = y1 - y0
      const warm = f === 0 ? 'glassLit' : 'glass'
      // South glazing bays either side of the pylon (two panes + centre bar).
      const inner = f === 0 ? 4.2 : 4.15
      for (const side of [-1, 1]) {
        const a = side < 0 ? -12.84 : inner
        const c = side < 0 ? -inner : 12.84
        const mid = (a + c) / 2
        part(warm, (a + mid) / 2, cy, -6.45, mid - a - 0.14, h, 0.18)
        part(f === 0 ? 'glass' : 'glassLit', (mid + c) / 2, cy, -6.45, c - mid - 0.14, h, 0.18)
        part('gold', mid, cy, -6.48, 0.14, h, 0.26)
      }
      // East, west and north walls: one long pane per storey with a LED mullion.
      for (const side of [-1, 1]) {
        part(f === 0 ? warm : f % 2 ? 'glassLit' : 'glass', side * 13.12, cy, 0, 0.18, h, 11.9)
        part('gold', side * 13.15, cy, 0, 0.26, h, 0.14)
        part('gold', side * 13.15, cy, -3.9, 0.26, h, 0.14)
        part('gold', side * 13.15, cy, 3.9, 0.26, h, 0.14)
      }
      part(f === 0 ? 'glassLit' : 'glass', -6.3, cy, 6.45, 12.9, h, 0.18)
      part(f === 0 ? 'glass' : 'glassDeep', 6.3, cy, 6.45, 12.9, h, 0.18)
      part('gold', 0, cy, 6.48, 0.14, h, 0.26)
      // LED lines under each storey band.
      for (const z of [-6.71, 6.71]) part('ledCyan', 0, y1 + 0.06, z, 26.6, 0.07, 0.07)
      for (const x of [-13.43, 13.43]) part('ledCyan', x, y1 + 0.06, 0, 0.07, 0.07, 12.6)
    }
    // Portal pillars and lobby sidelights beside the glass doors.
    for (const x of [-3.95, 3.95]) { part('gold', x, 1.785, -6.62, 0.45, 2.93, 0.46); part('ledGold', x, 2.55, -6.87, 0.1, 0.55, 0.06) }
    for (const x of [-3.05, 3.05]) part('glassLit', x, 1.72, -6.45, 1.1, 2.55, 0.18)
    // Sign pylon: CASILÔ plaque, LED tubes, suits, 777 and one LED sign line.
    part('teal', 0, 10.91, -6.85, 8.1, 15.38, 0.45)
    part('gold', 0, 18.58, -6.88, 8.4, 0.22, 0.22)
    for (const x of [-4.0, 4.0]) part('brightGold', x, 11.0, -7.1, 0.08, 14.7, 0.05)
    part('ledAmber', 3.88, 10.95, -7.11, 0.09, 14.85, 0.07)
    part('ledWhite', -3.88, 10.95, -7.11, 0.09, 14.85, 0.07)
    part('brightGold', 0, 15.35, -7.12, 6.0, 0.85, 0.12)
    part('navy', 0, 15.35, -7.2, 6.3, 1.05, 0.06)
    part('brightGold', 0, 15.35, -7.24, 5.6, 0.42, 0.05)
    for (const [x, mat] of [[2.4, 'ledCyan'], [0.8, 'ledPink'], [-0.8, 'ledAmber'], [-2.4, 'ledGreen']] as const) {
      part(mat, x, 13.45, -7.16, 0.5, 0.5, 0.07)
    }
    part('navy', 0, 11.15, -7.1, 5.6, 2.24, 0.08)
    for (const x of [-1.1, 0, 1.1]) {
      part('ledRed', x, 11.75, -7.17, 1.0, 0.13, 0.07)
      part('ledRed', x + 0.32, 11.15, -7.17, 0.13, 0.86, 0.07)
      part('ledRed', x + 0.08, 10.5, -7.17, 0.13, 0.46, 0.07)
    }
    part('ledCyan', 0, 8.5, -7.16, 4.35, 0.18, 0.07)
    part('navy', 0, 6.0, -7.1, 6.4, 1.6, 0.08)
    for (let i = 0; i < 8; i++) part('ledPink', -2.8 + i * 0.8, 6.0, -7.17, 0.52, 0.86, 0.07)
    for (let i = 0; i < 9; i++) part(i % 2 ? 'ledAmber' : 'ledWhite', -3.1 + i * 0.775, 4.2, -7.14, 0.14, 0.14, 0.08)
    // Entrance canopy, doors and steps.
    part('gold', 0, 3.13, -6.98, 5.5, 0.24, 0.4)
    part('brightGold', 0, 3.28, -7.14, 4.9, 0.06, 0.12)
    part('glass', 0, 1.45, -6.95, 3.1, 2.65, 0.12)
    for (const x of [-2.35, -0.77, 0.77, 2.35]) part('gold', x, 1.46, -7.02, 0.14, 2.8, 0.16)
    part('stone', 0, 0.12, -6.98, 5.2, 0.24, 0.68)
    // Roof slab, parapet rails, lit boards with sign strips and bulbs.
    part('teal', 0, 16.35, 0, 27.8, 0.34, 13.8)
    for (const x of [-13.1, 13.1]) part('gold', x, 17.15, 0, 0.2, 1.4, 13.1)
    for (const z of [-6.5, 6.5]) part('gold', 0, 17.15, z, 27.4, 1.4, 0.2)
    for (const side of [-6.61, 6.61]) part('ledCyan', 0, 17.72, side, 26.4, 0.07, 0.06)
    for (const x of [-13.22, 13.22]) part('ledCyan', x, 17.72, 0, 0.06, 0.07, 12.9)
    for (const cx of [8.55, -8.55]) {
      part('navy', cx, 17.61, -6.82, 8.3, 1.88, 0.14)
      part('gold', cx, 18.53, -6.83, 8.36, 0.08, 0.18)
      part('gold', cx, 16.69, -6.83, 8.36, 0.08, 0.18)
      for (let i = 0; i < 9; i++) {
        const x = cx - 3.52 + i * 0.88
        part(i % 2 ? 'ledAmber' : 'ledWhite', x, 18.4, -6.92, 0.12, 0.12, 0.07)
        part(i % 2 ? 'ledWhite' : 'ledAmber', x, 16.82, -6.92, 0.12, 0.12, 0.07)
      }
    }
    for (let i = 0; i < 7; i++) part('ledPink', 5.55 + i * 1.0, 17.6, -6.93, 0.6, 0.9, 0.07)
    for (let i = 0; i < 3; i++) part('ledRed', -9.75 + i * 1.2, 17.6, -6.93, 0.72, 1.1, 0.07)
    if (casiloRoofY < 15.9 || casiloBuildingTopY < casiloRoofY) throw new Error('Casilô fallback roof is below the top floor')
  } else if (id === 'lobby' || id === 'floor-1' || id === 'floor-2' || id === 'floor-3') {
    const floorId = id === 'lobby' ? 0 : id === 'floor-1' ? 1 : id === 'floor-2' ? 2 : 3
    shell(b, floorId)
  } else {
    gameProp(b, id)
  }
  return b.root
}

