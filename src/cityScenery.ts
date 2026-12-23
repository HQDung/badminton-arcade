// Everything on the city map under the items: the islands standing in the sea,
// the lots, the streets, and what sails and swims around them. SVG
// markup built once, all of it written here. No DOM or Babylon.
import { cityGround, type Ground, type GroundKind } from './cityGround'
import { cityRoundabout } from './cityPlan'
import { lanes, onSheet, sheetSize } from './cityPlaces'
import { ARENA } from './grandPrix'
import { cityProps, type Point } from './walkmap'

const n = (value: number) => value.toFixed(1)
const drawn = (shape: readonly Point[]) => shape.map((point) => {
  const { x, y } = onSheet(point)
  return `${n(x)},${n(y)}`
}).join(' ')
const pieces = (...kinds: GroundKind[]) => cityGround.filter(({ kind }) => kinds.includes(kind))
const polygons = (list: readonly Ground[], paint: string, dy = 0) => (
  `<g ${paint}${dy ? ` transform="translate(0 ${dy})"` : ''}>${list.map(({ shape, color }) => `<polygon points="${drawn(shape)}"${color ? ` fill="${color}"` : ''}/>`).join('')}</g>`
)
// The stroke in the fill's own colour rounds the corners.
const soft = (color: string, edge: number) => `fill="${color}" stroke="${color}" stroke-width="${edge}" stroke-linejoin="round"`
const at = (x: number, z: number, art: string) => {
  const spot = onSheet({ x, z })
  return `<g transform="translate(${n(spot.x)} ${n(spot.y)})">${art}</g>`
}

const land = pieces('paving')
const quay = pieces('grass').slice(0, 1)
const night = pieces('night')
const safari = pieces('safari')
const shores = [...land, ...quay, ...night, ...safari]

// --- The lots, in the pale colour of their area; the free ones stay blank. ---
const lots = ([
  ['play', '#f6cdbf'], ['shopping', '#f6dfa6'], ['care', '#d9cdf0'], ['living', '#c6d5f2'], ['seaside', '#b4dba0'], ['beach', '#f7e4b4'], ['free', '#eee8e2'],
] as const).map(([kind, color]) => polygons(pieces(kind), soft(color, 5))).join('')

// --- The club hall; every other building is shown by its item. ---
const hall = polygons(pieces('building'), 'fill="#2a2430" opacity=".18"', 5) + polygons(pieces('building'), soft('#f3eeea', 2))

// --- A lane from every item to its street, so each place hangs on one network. ---
const laneLines = (color: string, width: number) => `<g fill="none" stroke="${color}" stroke-width="${width}">${lanes.map(([x0, y0, x1, y1]) => `<path d="M${x0} ${y0}L${x1} ${y1}"/>`).join('')}</g>`

const bowl = onSheet({ x: ARENA.x, z: ARENA.z })
const edge = onSheet({ x: ARENA.x - ARENA.foundationRx, z: ARENA.z - ARENA.foundationRz })
const ring = (k: number, paint: string, dy = 0) => `<ellipse cx="${n(bowl.x)}" cy="${n(bowl.y + dy)}" rx="${n((edge.x - bowl.x) * k)}" ry="${n((edge.y - bowl.y) * k)}" ${paint}/>`
const arena = ring(1, 'fill="#2a2430" opacity=".18"', 5) + ring(1, 'fill="#fbf6f0"') + ring(0.86, 'fill="#dd7a63"')
  + ring(0.74, 'fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="9 8" opacity=".8"') + ring(0.6, 'fill="#8cc97c"')

const tree = '<circle cy="3" r="8" fill="#2a2430" opacity=".16"/><circle r="8" fill="#5fa65a"/><circle cx="-2" cy="-2.5" r="4.6" fill="#7fc074"/>'
const trees = [...cityProps.trees.map(({ x, z }) => ({ x, z })), { x: -23, z: 38 }, { x: -23, z: 20 }, { x: -23, z: 8 }, { x: -23, z: -4 }, { x: -13, z: 26 }, { x: 13, z: 26 }]
  .map(({ x, z }) => at(x, z, tree)).join('')

const dash = (a: Point, b: Point) => `<polyline points="${drawn([a, b])}"/>`
const lines = `<g fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="9 9" opacity=".6">${dash({ x: -38, z: cityRoundabout.z }, { x: -64, z: cityRoundabout.z })}${dash({ x: -78, z: cityRoundabout.z }, { x: -169, z: cityRoundabout.z })}</g>`

// What never moves; drawn once on a sheet of its own.
export const stillScenery = `<defs><radialGradient id="city-atlas-sea" cx=".5" cy=".4" r=".8"><stop offset="0" stop-color="#4fbccb"/><stop offset="1" stop-color="#2b8fb0"/></radialGradient></defs>
<rect width="${sheetSize.w}" height="${sheetSize.h}" fill="url(#city-atlas-sea)"/>`
  + polygons(shores, `${soft('#8fe0df', 46)} opacity=".45"`)
  + polygons([...land, ...quay], soft('#a99c95', 12), 8) + polygons(land, soft('#e3dad4', 12)) + polygons(quay, soft('#a5d391', 12))
  + polygons(night, soft('#1b2a2b', 12), 8) + polygons(night, soft('#3d6153', 12))
  + polygons(safari, soft('#b98f55', 4), 6) + polygons(safari, soft('#e8cf94', 4)) + polygons(pieces('habitat'), 'opacity=".9"')
  + hall + lots + polygons(pieces('grass').slice(1), soft('#a5d391', 4))
  + polygons(pieces('street'), soft('#fbf8f5', 7)) + laneLines('#fbf8f5', 16) + polygons(pieces('street'), soft('#6a6470', 1)) + laneLines('#6a6470', 10) + lines
  + polygons(pieces('deck'), soft('#c49a70', 2)) + polygons(pieces('track'), 'fill="#a9714a"')
  + polygons(pieces('water'), soft('#fbf8f5', 6)) + polygons(pieces('water'), soft('#63c3d1', 1))
  + polygons(pieces('nightWalk'), soft('#86988c', 1)) + polygons(pieces('thicket'), soft('#27463c', 6)) + polygons(pieces('stone'), 'fill="#9fb0a6" opacity=".4"')
  + arena + trees

// --- The sea: a few boats, two shoals and slow waves. ---
const waves = [[70, 60], [330, 26], [560, 790], [40, 560], [190, 520], [330, 610], [120, 740], [430, 745]].map(([x, y], i) => (
  `<path class="city-atlas-wave" style="animation-delay:-${(i * 0.7) % 4}s" d="M${x} ${y}q8-8 16 0t16 0" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`
)).join('')
const boat = (sail: string) => `<g class="city-atlas-bob"><path d="M-30 12H30" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".55"/><path d="M-24-2H26L18 11H-17Z" fill="#fffaf2"/><path d="M0-6V-44L24-6Z" fill="${sail}"/><path d="M-5-6V-34L-20-6Z" fill="#fffaf2"/></g>`
const fish = (color: string) => `<path d="M-11 0Q-2-8 7 0Q-2 8-11 0Z" fill="${color}"/><path d="M5 0L14-6V6Z" fill="${color}"/>`
const shoal = (color: string) => `<g>${[[0, 0], [30, -10], [32, 12]].map(([x, y]) => `<g transform="translate(${x} ${y})">${fish(color)}</g>`).join('')}</g>`
const follow = (kind: string, path: string, seconds: number, late: number, art: string) => `<g class="city-atlas-${kind}" style="offset-path:path('${path}');animation-duration:${seconds}s;animation-delay:${late}s">${art}</g>`
export const livingScenery = waves
  + follow('swim', 'M340 560Q240 600 60 550', 18, -7, shoal('#ffb27a')) + follow('swim', 'M90 90Q40 130 30 210', 15, -4, shoal('#ffe08a'))
  + follow('cruise', 'M-60 690Q160 650 420 700T520 860', 46, -14, boat('#e0573f')) + follow('cruise', 'M110 -60Q60 60 60 130T-60 230', 40, -16, boat('#f0b840'))
