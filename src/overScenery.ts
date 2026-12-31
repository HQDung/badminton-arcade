import { lead } from './otherMaps'
// The ground of the other world's map: the garden at dusk, the street with its empty
// houses, and the house without its roofs, from the same numbers one walks among. SVG
// markup built once, all of it written here. No DOM or Babylon.
import { gateBlocks } from './gateLayout'
import { onOverSheet, overSheet } from './overMap'
import { allWays, blocksOf, cart, garden, hallWalls, ruinBox, gardenFountain, gardenWalls, hedges, house, houseWalls, layouts, nestSpots, otherGate, otherX, phoThings, porch, shopRows, shops, street, type Area, type MapId, type OpenMap } from './otherSide'
import { arcs, ruins } from './brokenGarden'
import { damFoot, floodEnds, mounds, moundWide } from './flood'
import { blockBox } from './shutWays'
import type { Point, Rect } from './walkmap'

const n = (value: number) => value.toFixed(1)
const metre = 12.8
const at = ({ x, z }: Point, art: string, turn = 0) => { const p = onOverSheet({ x, z }); return `<g transform="translate(${n(p.x)} ${n(p.y)})${turn ? ` rotate(${turn})` : ''}">${art}</g>` }
const plate = (r: Rect, paint: string, round = 0, grow = 0, dy = 0) => {
  const a = onOverSheet({ x: r.x1, z: r.z1 }), b = onOverSheet({ x: r.x0, z: r.z0 })
  return `<rect x="${n(a.x - grow)}" y="${n(a.y - grow + dy)}" width="${n(b.x - a.x + grow * 2)}" height="${n(b.y - a.y + grow * 2)}" rx="${round}" ${paint}/>`
}
const fill = (color: string) => `fill="${color}"`
const long = ({ x, z, long, turned }: { x: number; z: number; long: number; turned: boolean }, half: number): Rect => turned ? { x0: x - half, x1: x + half, z0: z - long / 2, z1: z + long / 2 } : { x0: x - long / 2, x1: x + long / 2, z0: z - half, z1: z + half }
const line = (way: readonly Point[], color: string, width: number) => `<polyline points="${way.map((p) => { const { x, y } = onOverSheet(p); return `${n(x)},${n(y)}` }).join(' ')}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"/>`

// Only what one finds the way by: the street, the lawn and its ways, what stands in the
// way, and the house. Smaller things would hide who is about.
const outside = `<rect x="-2000" y="-2000" width="5000" height="5000" fill="#2f4a45"/>`
  + plate({ ...street, x0: otherX - 200, x1: otherX + 200 }, fill('#4c575c'))

type Shown = readonly number[] | undefined
const only = <T>(all: readonly T[], ways: Shown) => all.filter((_, i) => ways ? ways.includes(i) : i < 3)
const paths = allWays(1).map((way) => way.filter(({ x, z }) => z > garden.z0 - 8 && Math.abs(x - otherX) < 36))
const lawn = plate(garden, fill('#5d8f69'), 8), trodden = (ways: Shown) => only(paths, ways).map((way) => line(way, '#cdbf9f', 30)).join('')
const wall = gardenWalls.map((w) => plate(long(w, 0.42), fill('#d9d3c4'), 3)).join('')
const green = hedges.map((row) => plate(long(row, 0.6), fill('#3f7a55'), 8)).join('')
const fountain = at(gardenFountain, `<circle r="31" fill="#cfc8ba"/><circle r="23" fill="#5fc3d2"/>`)

// --- The house without its roofs: one floor, and the walls with their doors. ---
const rooms = plate(porch, fill('#cfc8ba'), 3) + house.rooms.map((r) => plate(r, fill('#e6cfa4'), 0, 3)).join('')
  + houseWalls.map((r) => plate(r, fill('#8a5448'), 1, 1)).join('')

// --- The arch, on its round of old stones. ---
const arch = at({ x: otherGate.x, z: -1 }, `<ellipse rx="40" ry="24" fill="#8b857f"/><ellipse rx="33" ry="18" fill="#a19a92"/>`) + gateBlocks(otherGate, -1).map((r) => plate(r, fill('#5f5b59'), 3, 2)).join('')

// --- The pho street: roofs in their colours, the paving between them, the dark way through it. ---
const roofs = ['#b5604f', '#c98a5a', '#9d5348', '#b9774f']
const shopRoofs = shopRows.map(({ faces, from, to }, i) => {
  const across = faces === 'north' || faces === 'south', many = Math.max(1, Math.round((to - from) / 5.2)), wide = (to - from) / many, r = shops[i]
  return Array.from({ length: many }, (_, k) => {
    const a = otherX * Number(across) + from + k * wide, one: Rect = across ? { ...r, x0: a, x1: a + wide } : { ...r, z0: a, z1: a + wide }
    const p = onOverSheet({ x: (one.x0 + one.x1) / 2, z: (one.z0 + one.z1) / 2 }), h = across ? wide / 2 * metre - 3 : 0, v = across ? 0 : wide / 2 * metre - 3
    return plate(one, fill(roofs[(k * 5 + i) % 4]), 5, -1.5) + `<path d="M${n(p.x - h)} ${n(p.y - v)}L${n(p.x + h)} ${n(p.y + v)}" stroke="#7d3f38" stroke-width="4" opacity=".5"/>`
  }).join('')
}).join('')
const stands = { pot: '#5c9a5f', planter: '#5c9a5f', table: '#c98a5a', parasol: '#d8534a', scooter: '#4c8f86', bicycle: '#4c8f86', crates: '#a9704a' } as const
const pho = (ways: Shown) => `<rect x="-2000" y="-2000" width="5000" height="5000" fill="#7a4f4c"/>` + plate({ x0: otherX - 38, x1: otherX + 38, z0: -78, z1: 1.8 }, fill('#dcc19b'))
  + only(allWays(2), ways).map((way) => line(way, '#94848a', 34)).join('') + shopRoofs + phoThings.map(({ kind, x, z }) => at({ x, z }, `<circle r="${kind === 'parasol' ? 15 : 8}" fill="${stands[kind]}"/>`)).join('')
  + plate(cart, fill('#c8453c'), 5, 4) + arch

// What never moves. A soft dark edge holds the eye on the middle.
const sheet = (ground: string) => `<defs><radialGradient id="over-atlas-dusk" cx=".5" cy=".42" r=".72"><stop offset=".62" stop-color="#1b2f33" stop-opacity="0"/><stop offset="1" stop-color="#1b2f33" stop-opacity=".62"/></radialGradient><radialGradient id="over-atlas-glow"><stop offset="0" stop-color="#ffe3a0" stop-opacity=".75"/><stop offset="1" stop-color="#ffd58a" stop-opacity="0"/></radialGradient></defs>`
  + ground
  + `<rect width="${overSheet.w}" height="${overSheet.h}" fill="url(#over-atlas-dusk)"/>`
// --- The open lands: water, ways and whatever stands in the way. ---
const land = (map: OpenMap, earth: string, path: string) => (ways: Shown) => {
  const { water, things, stones } = layouts[map], nests = map === 5 ? nestSpots : []
  const stands = { tree: '#3f7a4a', rock: '#9a9486', grave: '#8a8494', post: '#a8443c', mill: '#efe6d2', hut: '#a8553f', boat: '#8a5a36', cactus: '#4f8a52', palm: '#3f7a4a', bamboo: '#8fae4a', culm: '#c3d96a', giant: '#2c662f' } as const
  return sheet(`<rect x="-2000" y="-2000" width="5000" height="5000" fill="${earth}"/>` + water.map((r) => plate(r, fill('#5fb0c0'), 40)).join('')
    + only(allWays(map), ways).map((w) => [lead(w), ...w]).map((way) => line(way, path, 30)).join('') + things.map(({ x, z, half, kind }) => at({ x, z }, `<circle r="${n((half + 0.35) * metre)}" fill="${stands[kind]}"/>`)).join('')
    + stones.map((stone) => at(stone, '<circle r="8" fill="#ffd97a"/>')).join('') + nests.filter((_, i) => ways?.length ? ways.includes(i) : i < 3).map((nest) => at(nest, '<circle r="28" fill="#6d3f5f"/><circle r="9" fill="#c6e06a"/>')).join('') + arch)
}
const drawings: Record<MapId, (ways: Shown) => string> = { 0: land(0, '#6b9a62', '#cdbf9c'), 1: (ways) => sheet(outside + lawn + trodden(ways) + wall + green + fountain + arch + rooms), 2: (ways) => sheet(pho(ways)), 3: land(3, '#6fa05a', '#d6c49c'), 4: land(4, '#454f5c', '#77728a'), 5: land(5, '#c9a05c', '#a87f48'), 6: land(6, '#86b34e', '#d9c58e'), 7: land(7, '#b98d6a', '#a89a92'), 8: land(8, '#7f9a72', '#a9774c'), 9: land(9, '#e3bd74', '#c9985a'), 10: land(10, '#a9b368', '#cdb98a'), 11: land(11, '#527f52', '#a98a62') }
const drawn = new Map<string, string>()
const ruinHex = { chunk: '#c9c2ac', stub: '#d9d3c4', heap: '#8f887c', trunk: '#4b423f', roof: '#7d4a40' } as const
/** The first map in ruins: no wall, no lane and no wing left, and the arcs round the gate. */
const brokenSheet = () => {
  const { x, y } = onOverSheet({ x: otherX, z: 0 }), arc = arcs.map((r) => `<path d="M${n(x - r * metre)} ${n(y)}A${r * metre} ${r * metre} 0 0 0 ${n(x + r * metre)} ${n(y)}" fill="#ffd45c" fill-opacity=".08" stroke="#ffd45c" stroke-width="5" stroke-dasharray="3 14" stroke-linecap="round"/>`).join('')
  const [hall, ...wings] = house.rooms
  return sheet(outside + plate({ x0: otherX - 200, x1: otherX + 200, z0: street.z1, z1: 40 }, fill('#4f7358')) + arc + fountain + wings.map((r) => plate(r, fill('#a58c69'), 0, 3)).join('') + plate(porch, fill('#cfc8ba'), 3) + plate(hall, fill('#e6cfa4'), 0, 3)
    + hallWalls.map((r) => plate(r, fill('#8a5448'), 1, 1)).join('') + ruins.map((ruin) => plate(ruinBox(ruin), fill(ruinHex[ruin.kind]), ruin.kind === 'heap' ? 10 : 3, 2)).join('') + arch)
}
const blockHex = { wall: '#d9d3c4', doors: '#5b4436', bed: '#c77f8f', fence: '#b39550', tree: '#3f7a4a', rock: '#9a9486', grave: '#8a8494', cactus: '#4f8a52', palm: '#3f7a4a', bamboo: '#8fae4a', culm: '#c3d96a', giant: '#2c662f', post: '#a8443c', mill: '#efe6d2', hut: '#a8553f', boat: '#8a5a36' } as const
/** What shuts the ways a level does not come by. */
const shutBy = (map: MapId, shut: readonly number[]) => blocksOf(map).filter(({ way }) => shut.includes(way)).map((block) => block.long === undefined ? at(block, `<circle r="${n((block.half + 0.35) * metre)}" fill="${blockHex[block.kind]}"/>`) : plate(blockBox(block), fill(blockHex[block.kind]), 3, 2)).join('')
/** The water of the burst dam so far, the line it comes to next, and the mounds that stay dry. */
const flooded = (risen: number) => {
  const to = (z1: number) => ({ x0: otherX - 38, x1: otherX + 38, z0: damFoot, z1 })
  const next = risen < floodEnds.length ? [onOverSheet({ x: otherX + 38, z: floodEnds[risen] }), onOverSheet({ x: otherX - 38, z: floodEnds[risen] })] : null
  return (risen ? plate(to(floodEnds[risen - 1]), fill('#5fb0c0')) : '') + (next ? `<path d="M${n(next[0].x)} ${n(next[0].y)}L${n(next[1].x)} ${n(next[1].y)}" stroke="#e2f9ff" stroke-width="7" stroke-dasharray="20 14"/>` : '')
    + mounds.map((m) => at(m, `<circle r="${n(moundWide * metre)}" fill="#7fae62" stroke="#d6c08a" stroke-width="8"/>`)).join('')
    + [-1, 1].map((s) => plate({ x0: otherX + (s < 0 ? -38 : 8), x1: otherX + (s < 0 ? -8 : 38), z0: damFoot - 1, z1: damFoot + 0.6 }, fill('#b3ada2'), 3)).join('')
}
/** The ground of a map from above, with only those `ways` that a level comes by, all of them when none are named, with those shut that it never comes by, or in ruins. */
export function overScenery(map: MapId, ways?: Shown, shut: readonly number[] = [], broken = false, risen = -1): string {
  const key = `${map} ${ways?.join() ?? 'all'} ${shut.join()} ${broken} ${risen}`
  if (!drawn.has(key)) drawn.set(key, broken ? brokenSheet() : drawings[map](ways) + shutBy(map, shut) + (risen < 0 ? '' : flooded(risen)))
  return drawn.get(key)!
}

/** The light of a place that holds, or the dark over one that was taken. */
export const overLight = ({ lamp: l, land }: Area, dark: boolean) => dark
  ? land.map((r) => plate(r, 'fill="#170f2b" opacity=".66"', 6)).join('') + at(l, '<circle r="9" fill="#e2573f" stroke="#fff" stroke-width="3"/>')
  : at(l, `<circle r="${n(metre * 3)}" fill="url(#over-atlas-glow)"/><circle r="9" fill="#ffd45c" stroke="#fff" stroke-width="3"/>`)
