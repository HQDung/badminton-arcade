// The ground of the other world's map: the garden at dusk, the street with its empty
// houses, and the house without its roofs, from the same numbers one walks among. SVG
// markup built once, all of it written here. No DOM or Babylon.
import { gateBlocks } from './gateLayout'
import { onOverSheet, overSheet } from './overMap'
import { benches, deadTrees, emptyHouses, flowerBeds, furniture, garden, gardenFountain, gardenLamps, gardenWalls, hallColumns, hedges, house, houseWalls, otherGate, otherX, porch, porchColumns, street, streetLamps, ways, type Area } from './otherSide'
import type { Point, Rect } from './walkmap'

const n = (value: number) => value.toFixed(1)
const metre = 12.8
const at = ({ x, z }: Point, art: string, turn = 0) => { const p = onOverSheet({ x, z }); return `<g transform="translate(${n(p.x)} ${n(p.y)})${turn ? ` rotate(${turn})` : ''}">${art}</g>` }
const plate = (r: Rect, paint: string, round = 0, grow = 0, dy = 0) => {
  const a = onOverSheet({ x: r.x1, z: r.z1 }), b = onOverSheet({ x: r.x0, z: r.z0 })
  return `<rect x="${n(a.x - grow)}" y="${n(a.y - grow + dy)}" width="${n(b.x - a.x + grow * 2)}" height="${n(b.y - a.y + grow * 2)}" rx="${round}" ${paint}/>`
}
const fill = (color: string) => `fill="${color}"`
const shade = 'fill="#10201f" opacity=".3"'
const long = ({ x, z, long, turned }: { x: number; z: number; long: number; turned: boolean }, half: number): Rect => turned ? { x0: x - half, x1: x + half, z0: z - long / 2, z1: z + long / 2 } : { x0: x - long / 2, x1: x + long / 2, z0: z - half, z1: z + half }
const line = (way: readonly Point[], color: string, width: number) => `<polyline points="${way.map((p) => { const { x, y } = onOverSheet(p); return `${n(x)},${n(y)}` }).join(' ')}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"/>`

// --- Beyond the wall: dark fields, the street and the houses nobody lives in. ---
const roof = (x: number, z: number, turned: boolean) => {
  const r = { x0: x - 3.9, x1: x + 3.9, z0: z - 3.7, z1: z + 3.7 }, half = turned ? { ...r, x1: x } : { ...r, z0: z }
  return plate(r, shade, 6, 0, 7) + plate(r, fill('#4f5f66'), 5) + plate(half, fill('#60727a'), 5)
}
const outside = `<rect x="-2000" y="-2000" width="5000" height="5000" fill="#2f4a45"/>`
  + plate({ ...street, x0: otherX - 200, x1: otherX + 200, z0: street.z0 - 0.9, z1: street.z1 + 0.9 }, fill('#7c8580')) + plate({ ...street, x0: otherX - 200, x1: otherX + 200 }, fill('#4c575c'))
  + `<path d="M-900 ${n(onOverSheet({ x: 0, z: (street.z0 + street.z1) / 2 }).y)}H2000" stroke="#a9b3ae" stroke-width="4" stroke-dasharray="26 22" opacity=".5"/>`
  + emptyHouses.map(({ x, z, yaw }) => roof(x, z, Math.abs(Math.sin(yaw)) > 0.5)).join('')

// --- The garden: lawn, paths, hedges, beds and the fountain. ---
const paths = ways.map((way) => way.filter(({ x, z }) => z > garden.z0 - 8 && Math.abs(x - otherX) < 36))
const lawn = plate(garden, shade, 10, 6, 7) + plate(garden, fill('#5d8f69'), 8)
  + Array.from({ length: 8 }, (_, i) => plate({ x0: garden.x0, x1: garden.x1, z0: garden.z0 + i * 7.75, z1: garden.z0 + i * 7.75 + 3.9 }, 'fill="#669a72"', 0)).join('')
  + paths.map((way) => line(way, '#a99d83', 36)).join('') + paths.map((way) => line(way, '#cdbf9f', 30)).join('')
const wall = gardenWalls.map((w) => plate(long(w, 0.42), shade, 3, 0, 5)).join('') + gardenWalls.map((w) => plate(long(w, 0.42), fill('#b9b3a4'), 3)).join('') + gardenWalls.map((w) => plate(long(w, 0.16), fill('#d9d3c4'), 2)).join('')
const blooms = ['#ff9fb0', '#ffd76a', '#fff6ea', '#e88fd0']
const beds = flowerBeds.map((bed, k) => plate(long(bed, 0.75), fill('#4b7a4f'), 9) + Array.from({ length: Math.round(bed.long * 2) }, (_, i) => {
  const along = -bed.long / 2 + 0.35 + i / (bed.long * 2 - 1) * (bed.long - 0.7), off = i % 2 ? 0.3 : -0.3
  return at(bed.turned ? { x: bed.x + off, z: bed.z + along } : { x: bed.x + along, z: bed.z + off }, `<circle r="4.6" fill="${blooms[(i + k) % 4]}"/>`)
}).join('')).join('')
const green = hedges.map((row) => plate(long(row, 0.6), shade, 8, 0, 4) + plate(long(row, 0.6), fill('#2f6a48'), 8) + plate(long(row, 0.25), fill('#4a8a5e'), 4)).join('')
const fountain = at(gardenFountain, `<circle r="32" cy="5" ${shade}/><circle r="31" fill="#cfc8ba"/><circle r="25" fill="#5fc3d2"/><circle r="17" fill="none" stroke="#c9f1f6" stroke-width="2.4" opacity=".8"/><circle r="9" fill="#cfc8ba"/><circle r="5" fill="#c9f1f6"/>`)
const tree = '<g fill="none" stroke-linecap="round"><path d="M2 4L-11-9M2 4L13-7M2 4L-3-15M2 4L15 9M2 4L-10 13M2 4L4 18" stroke="#10201f" stroke-width="4" opacity=".3"/><path d="M0 0L-13-13M-7-7L-15-4M0 0L11-11M6-6L14-3M0 0L-5-19M0 0L13 5M0 0L-12 9M0 0L2 14" stroke="#7b6355" stroke-width="3.6"/></g><circle r="4.4" fill="#9a7f6c"/>'
const lamp = '<circle r="13" fill="#ffdf94" opacity=".28"/><circle r="4" fill="#ffe9b4"/>'
const bench = `<rect x="-11" y="-4" width="22" height="9" rx="2.500" fill="#b9793f"/><path d="M-10-2.500H10" stroke="#dba067" stroke-width="2"/>`
const things = benches.map((b) => at(b, bench, Math.abs(Math.sin(b.yaw)) > 0.5 ? 90 : 0)).join('') + deadTrees.map((t) => at(t, tree)).join('') + [...gardenLamps, ...streetLamps].map((l) => at(l, lamp)).join('')

// --- The house without its roofs: each room's floor, the walls with their doors, the furniture. ---
const floors = ['#ecd9b2', '#d8a878', '#c99b72', '#e6cfa4', '#dcc096']
const tiles = Array.from({ length: 5 }, (_, i) => plate({ x0: otherX - house.hall, x1: otherX + house.hall, z0: house.outer.z0 + i * 4, z1: house.outer.z0 + i * 4 + 2 }, 'fill="#e0c893" opacity=".55"')).join('')
const f = furniture, pad = (r: Rect, by: number): Rect => ({ x0: r.x0 + by, x1: r.x1 - by, z0: r.z0 + by, z1: r.z1 - by })
const stools = [-1.6, 0, 1.6].flatMap((dx) => [-1.3, 1.3].map((dz) => at({ x: (f.dining.x0 + f.dining.x1) / 2 + dx, z: (f.dining.z0 + f.dining.z1) / 2 + dz }, '<circle r="6" fill="#d9604a"/>'))).join('')
const rooms = plate(house.outer, shade, 6, 8, 9) + plate(porch, fill('#a49d92'), 4) + plate(pad(porch, 0.4), fill('#cfc8ba'), 3)
  + house.rooms.map((r, i) => plate(r, fill(floors[i]), 0, 3)).join('') + tiles
  + plate({ x0: otherX - 1.3, x1: otherX + 1.3, z0: -32.5, z1: -15.5 }, fill('#b5523c'), 5) + plate({ x0: otherX - 1, x1: otherX + 1, z0: -32.1, z1: -15.9 }, 'fill="none" stroke="#e8b46a" stroke-width="2"', 3)
  + plate(f.bed, fill('#8a4f35'), 4) + plate(pad(f.bed, 0.12), fill('#fff6e4'), 4) + plate({ ...pad(f.bed, 0.12), z0: f.bed.z0 + 0.12, z1: f.bed.z1 - 1 }, fill('#4f9a8a'), 4)
  + plate(f.wardrobe, fill('#7d4a34'), 3) + plate(f.table, fill('#a5674a'), 4) + plate(pad(f.table, 0.3), fill('#ffe9a8'), 2) + plate(f.shelf, fill('#7d4a34'), 2)
  + stools + plate(f.dining, fill('#a5674a'), 5) + plate(f.counter, fill('#cfc8ba'), 3) + plate(f.plants, fill('#4a8a5e'), 6) + plate(f.pots, fill('#d9604a'), 5)
  + houseWalls.map((r) => plate(r, fill('#7d4a40'), 1, 1.6)).join('') + houseWalls.map((r) => plate(r, fill('#a86a58'), 1, -0.4)).join('')
  + [...porchColumns, ...hallColumns].map((c) => at(c, '<circle r="6" fill="#fffaf0" stroke="#a49d92" stroke-width="2"/>')).join('')

// --- The arch, on its round of old stones. ---
const arch = at({ x: otherGate.x, z: -1 }, `<ellipse rx="40" ry="24" fill="#8b857f"/><ellipse rx="33" ry="18" fill="#a19a92"/>`) + gateBlocks(otherGate, -1).map((r) => plate(r, fill('#5f5b59'), 3, 2)).join('')

// What never moves. A soft dark edge holds the eye on the garden.
export const overScenery = `<defs><radialGradient id="over-atlas-dusk" cx=".5" cy=".42" r=".72"><stop offset=".62" stop-color="#1b2f33" stop-opacity="0"/><stop offset="1" stop-color="#1b2f33" stop-opacity=".62"/></radialGradient><radialGradient id="over-atlas-glow"><stop offset="0" stop-color="#ffe3a0" stop-opacity=".75"/><stop offset="1" stop-color="#ffd58a" stop-opacity="0"/></radialGradient></defs>`
  + outside + lawn + wall + beds + green + fountain + things + arch + rooms
  + `<rect width="${overSheet.w}" height="${overSheet.h}" fill="url(#over-atlas-dusk)"/>`

/** The light of a place that holds, or the dark over one that was taken. */
export const overLight = ({ lamp: l, land }: Area, dark: boolean) => dark
  ? land.map((r) => plate(r, 'fill="#170f2b" opacity=".66"', 6)).join('') + at(l, '<circle r="9" fill="#e2573f" stroke="#fff" stroke-width="3"/>')
  : at(l, `<circle r="${n(metre * 5)}" fill="url(#over-atlas-glow)"/><circle r="9" fill="#ffd45c" stroke="#fff" stroke-width="3"/>`)
