// The ground of the other world's map: the garden at dusk, the street with its empty
// houses, and the house without its roofs, from the same numbers one walks among. SVG
// markup built once, all of it written here. No DOM or Babylon.
import { gateBlocks } from './gateLayout'
import { onOverSheet, overSheet } from './overMap'
import { garden, gardenFountain, gardenWalls, hedges, house, houseWalls, otherGate, otherX, porch, street, ways, type Area } from './otherSide'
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

const paths = ways.map((way) => way.filter(({ x, z }) => z > garden.z0 - 8 && Math.abs(x - otherX) < 36))
const lawn = plate(garden, fill('#5d8f69'), 8) + paths.map((way) => line(way, '#cdbf9f', 30)).join('')
const wall = gardenWalls.map((w) => plate(long(w, 0.42), fill('#d9d3c4'), 3)).join('')
const green = hedges.map((row) => plate(long(row, 0.6), fill('#3f7a55'), 8)).join('')
const fountain = at(gardenFountain, `<circle r="31" fill="#cfc8ba"/><circle r="23" fill="#5fc3d2"/>`)

// --- The house without its roofs: one floor, and the walls with their doors. ---
const rooms = plate(porch, fill('#cfc8ba'), 3) + house.rooms.map((r) => plate(r, fill('#e6cfa4'), 0, 3)).join('')
  + houseWalls.map((r) => plate(r, fill('#8a5448'), 1, 1)).join('')

// --- The arch, on its round of old stones. ---
const arch = at({ x: otherGate.x, z: -1 }, `<ellipse rx="40" ry="24" fill="#8b857f"/><ellipse rx="33" ry="18" fill="#a19a92"/>`) + gateBlocks(otherGate, -1).map((r) => plate(r, fill('#5f5b59'), 3, 2)).join('')

// What never moves. A soft dark edge holds the eye on the garden.
export const overScenery = `<defs><radialGradient id="over-atlas-dusk" cx=".5" cy=".42" r=".72"><stop offset=".62" stop-color="#1b2f33" stop-opacity="0"/><stop offset="1" stop-color="#1b2f33" stop-opacity=".62"/></radialGradient><radialGradient id="over-atlas-glow"><stop offset="0" stop-color="#ffe3a0" stop-opacity=".75"/><stop offset="1" stop-color="#ffd58a" stop-opacity="0"/></radialGradient></defs>`
  + outside + lawn + wall + green + fountain + arch + rooms
  + `<rect width="${overSheet.w}" height="${overSheet.h}" fill="url(#over-atlas-dusk)"/>`

/** The light of a place that holds, or the dark over one that was taken. */
export const overLight = ({ lamp: l, land }: Area, dark: boolean) => dark
  ? land.map((r) => plate(r, 'fill="#170f2b" opacity=".66"', 6)).join('') + at(l, '<circle r="9" fill="#e2573f" stroke="#fff" stroke-width="3"/>')
  : at(l, `<circle r="${n(metre * 3)}" fill="url(#over-atlas-glow)"/><circle r="9" fill="#ffd45c" stroke="#fff" stroke-width="3"/>`)
