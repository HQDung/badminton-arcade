// Everything on the city map between the places: the islands standing in the
// sea, the walks, the race bowl, trees, graves, boats and passers-by. SVG
// markup built once, all of it written here. No DOM or Babylon.
import { cityGround, type Ground, type GroundKind } from './cityGround'
import { shade, treeArt } from './cityPlaceArt'
import { onSheet, placePoint, sheetSize, type PlaceId } from './cityPlaces'
import { ARENA } from './grandPrix'
import { computeCityGpsRoute } from './gtaMap'
import { cemeteryBanyan, cemeteryGraves, cemeteryPond, cemeterySpots, cityProps, type Point } from './walkmap'

const n = (value: number) => value.toFixed(1)
export const drawn = (shape: readonly Point[]) => shape.map((point) => {
  const { x, y } = onSheet(point)
  return `${n(x)},${n(y)}`
}).join(' ')

const pieces = (...kinds: GroundKind[]) => cityGround.filter(({ kind }) => kinds.includes(kind))
const polygons = (list: readonly Ground[], paint: string, dy = 0) => (
  `<g ${paint}${dy ? ` transform="translate(0 ${dy})"` : ''}>${list.map(({ shape }) => `<polygon points="${drawn(shape)}"/>`).join('')}</g>`
)
const soft = (color: string, edge: number) => `fill="${color}" stroke="${color}" stroke-width="${edge}" stroke-linejoin="round"`
const put = (at: { x: number; y: number }, scale: number, art: string, dx = 0, dy = 0) => (
  `<g transform="translate(${n(at.x + dx)} ${n(at.y + dy)}) scale(${scale})">${art}</g>`
)
const shadow = (rx: number, ry: number) => `<ellipse cx="6" cy="4" rx="${rx}" ry="${ry}" fill="#1d2b36" opacity=".18"/>`
const planted = (x: number, z: number, scale: number) => put(onSheet({ x, z }), scale, shadow(26, 12) + treeArt)

// --- The walks: the ways the visitor is really led between the places. ---
const walks: readonly (readonly [PlaceId, PlaceId])[] = [
  ['court', 'ship'], ['court', 'fish'], ['fish', 'square'], ['square', 'pho'], ['square', 'grocery'], ['square', 'garden'],
  ['square', 'race'], ['race', 'park'], ['square', 'cho'], ['square', 'am-thuc'], ['cho', 'san-khau'], ['san-khau', 'vuon-rau'],
  ['cho', 'the-thao'], ['the-thao', 'khu-dan-cu'], ['am-thuc', 'khu-dan-cu'], ['am-thuc', 'nghia-trang'], ['khu-dan-cu', 'nghia-trang'],
]
const walkPoints = walks.map(([from, to]) => drawn(computeCityGpsRoute(placePoint(from), placePoint(to))))
const paths = (paint: string) => `<g fill="none" stroke-linecap="round" stroke-linejoin="round" ${paint}>${walkPoints.map((points) => `<polyline points="${points}"/>`).join('')}</g>`

// --- The race bowl: stands with a crowd, a floor with lanes. ---
const west = onSheet({ x: ARENA.x - ARENA.foundationRx, z: ARENA.z + ARENA.foundationRz })
const east = onSheet({ x: ARENA.x + ARENA.foundationRx, z: ARENA.z - ARENA.foundationRz })
const bowl = { x: (west.x + east.x) / 2, y: (west.y + east.y) / 2, rx: (west.x - east.x) / 2, ry: (east.y - west.y) / 2 }
const ring = (k: number, paint: string, dy = 0) => `<ellipse cx="${n(bowl.x)}" cy="${n(bowl.y + dy)}" rx="${n(bowl.rx * k)}" ry="${n(bowl.ry * k)}" ${paint}/>`
const onRing = (k: number, turn: number) => ({ x: bowl.x + Math.cos(turn) * bowl.rx * k, y: bowl.y + Math.sin(turn) * bowl.ry * k })
const shirts = ['#e8513a', '#ffcf4d', '#3f7fb0', '#fff', '#6cbb6d', '#f08c9c']
const crowd = [0.95, 0.865].map((k, row) => Array.from({ length: 44 }, (_, i) => {
  const turn = (i + row * 0.5) * Math.PI / 22
  // The way in, on the side of the square.
  if (turn > 1.3 && turn < 1.84) return ''
  const { x, y } = onRing(k, turn)
  return `<circle cx="${n(x)}" cy="${n(y - 5)}" r="4.2" fill="${shirts[(i * 5 + row) % 6]}"/>`
}).join('')).join('')
const arena = ring(1, 'fill="#1d2b36" opacity=".2"', 14) + ring(1, 'fill="#c79a63"', 8) + ring(1, 'fill="#ffe9bd"')
  + ring(0.915, 'fill="none" stroke="#e6c48c" stroke-width="3"') + crowd
  + ring(0.82, 'fill="#8f6a4a"') + ring(0.81, 'fill="#d8694c"', 5)
  + ring(0.735, 'fill="none" stroke="#fff" stroke-width="2.5" stroke-dasharray="12 10" opacity=".85"', 5)
  + ring(0.655, 'fill="#fff"', 5) + ring(0.64, 'fill="#7cc26a"', 5) + ring(0.5, 'fill="#8fd07a"', 5) + ring(0.3, 'fill="#7cc26a"', 5)
const flags = [3.5, 4.1, 4.71, 5.32, 5.93].map((turn, i) => {
  const { x, y } = onRing(1, turn)
  return `<g transform="translate(${n(x)} ${n(y)})"><path d="M0 4V-30" stroke="#6b4a35" stroke-width="3"/><path class="city-atlas-sway" d="M0-30L24-23 0-15Z" fill="${shirts[i % 3]}"/></g>`
}).join('')
export const lap = `M${n(bowl.x)} ${n(bowl.y + 5 - bowl.ry * 0.735)}A${n(bowl.rx * 0.735)} ${n(bowl.ry * 0.735)} 0 1 1 ${n(bowl.x - 0.1)} ${n(bowl.y + 5 - bowl.ry * 0.735)}Z`

// --- Graveyard: stones, dark trees, the pond with its lotus. ---
const stone = '<path d="M-5 6V-5A5 6 0 0 1 5-5V6Z" fill="#c3cbc4"/><path d="M2 6V-9A5 6 0 0 1 5-5V6Z" fill="#8f9a94"/>'
const graves = cemeteryGraves.map(({ x, z }) => put(onSheet({ x, z }), 0.9, stone)).join('')
const darkTree = (x: number, z: number, scale: number) => put(onSheet({ x, z }), scale, '<path d="M-4 8V-18H4V8Z" fill="#4a3a30"/><circle cy="-34" r="25" fill="#1f3d35"/><circle cx="-8" cy="-42" r="15" fill="#2f5a4b"/>')
const pond = onSheet(cemeteryPond)
const lotus = [[-6, -5], [5, 3], [-2, 11]].map(([x, y]) => `<circle cx="${n(pond.x + x)}" cy="${n(pond.y + y)}" r="3.4" fill="#f59ab5"/>`).join('')

// --- The sea: shallows round every shore, a reef, small waves. ---
const land = pieces('paving')
const quay = cityGround.filter(({ kind }) => kind === 'grass').slice(0, 1)
const night = pieces('night')
const shores = [...land, ...quay, ...night]
const lawns = pieces('grass')
const wave = (x: number, y: number) => `<path d="M${x} ${y}q7-8 14 0t14 0" />`
const reef = '<ellipse rx="62" ry="26" fill="#8fe0dc" opacity=".6"/><ellipse cy="6" rx="42" ry="16" fill="#c99a5f"/><ellipse rx="42" ry="16" fill="#ffe2a0"/><path d="M4 0Q0-28 10-48" fill="none" stroke="#9a6b45" stroke-width="6"/><path d="M10-48Q-14-60-24-40Q-6-48 10-48Q0-70 22-72Q14-60 10-48Q34-62 42-40Q26-50 10-48Z" fill="#4fae5f"/><circle cx="-20" cy="-3" r="6" fill="#e8513a"/><circle cx="24" cy="2" r="4" fill="#fff"/>'

// What never moves; drawn once on a sheet of its own.
export const stillScenery = `<defs><radialGradient id="city-atlas-sea" cx=".5" cy=".4" r=".8"><stop offset="0" stop-color="#3cc0cf"/><stop offset="1" stop-color="#1b86ab"/></radialGradient></defs>
<rect width="${sheetSize.w}" height="${sheetSize.h}" fill="url(#city-atlas-sea)"/>`
  + polygons(shores, `${soft('#7ee0dc', 74)} opacity=".35"`, 10) + polygons(shores, `${soft('#a5f0e4', 44)} opacity=".5"`, 12) + polygons(shores, soft('#fff', 26), 14)
  + polygons([...land, ...quay], soft('#a8693f', 16), 16) + polygons([...land, ...quay], soft('#c98a55', 16), 8)
  + polygons(land, soft('#ffe7b3', 18)) + polygons(land, soft('#f6c78f', 4))
  + polygons(night, soft('#1b2a2b', 14), 16) + polygons(night, soft('#6d8179', 14)) + polygons(night, soft('#35564b', 2))
  + polygons(lawns, soft('#5da552', 8), 3) + polygons(lawns, soft('#84cb6a', 8))
  + paths('stroke="#d99b62" stroke-width="19"') + paths('stroke="#fff3d6" stroke-width="14"')
  + polygons(pieces('deck'), soft('#8a5a35', 3), 5) + polygons(pieces('deck'), soft('#d19a62', 3))
  + arena
  + polygons(pieces('soil'), soft('#8a5a38', 4))
  + polygons(pieces('nightWalk'), soft('#8d968c', 2))
  + polygons(pieces('water'), soft('#fff3d6', 12)) + polygons(pieces('water'), soft('#45c4d6', 2))
  + lotus + graves
  + darkTree(cemeteryBanyan.x, cemeteryBanyan.z, 1) + darkTree(cemeterySpots.grove.x, cemeterySpots.grove.z, 0.9) + darkTree(-108, -88, 0.8) + darkTree(-150, -90, 0.7) + darkTree(-172, -24, 0.6)
  // The lawns before the club, the park, and green corners out of everyone's way.
  + ([[-13, 31], [-6, 26.5], [13, 31], [6, 26.5], [-23, 38], [-23, 20], [-23, 10], [-23, -2], [-79, 44], [-65, 35],
    [-39, 75], [-39, 68], [-38.5, 58], [-39, 46], [-48, 76], [-80, 66], [-105, 75], [-118, 75], [-131, 74], [-146, 73], [-162, 74], [-164, 62], [-165, 48], [-165, 14], [-162, -5], [-145, -6],
    [-125, 10], [-112, 0], [-96, -5], [-84, 8], [-72, 6], [-49, 5], [-39, 4], [-120, 30], [-125, 45]] as const).map(([x, z], i) => planted(x, z, 0.42 + (i % 3) * 0.07)).join('')
  + cityProps.trees.map(({ x, z, size }) => planted(x, z, size * 0.7)).join('')
  + cityProps.lamps.map((lamp) => put(onSheet(lamp), 1, '<circle cy="-24" r="10" fill="#ffe27a" opacity=".45"/><path d="M0 2V-22" stroke="#2f5a55" stroke-width="3"/><circle cy="-24" r="4.5" fill="#fff3b0"/>')).join('')
  + put({ x: 330, y: 955 }, 1, reef)
  + `<g fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".5">${[[40, 60], [150, 120], [30, 210], [110, 260], [210, 40], [60, 800], [190, 840], [420, 830], [520, 900], [90, 980], [230, 1000], [470, 1000], [540, 800]].map(([x, y]) => wave(x, y)).join('')}</g>`

// --- What moves. CSS does the moving, so it stops for reduced motion. ---
const person = (shirt: string, hat: string) => `<ellipse cy="1" rx="8" ry="3.5" fill="#1d2b36" opacity=".25"/><g class="city-atlas-step"><path d="M-5-2h4v-8h-4zM1-2h4v-8h-4z" fill="#2b3a48"/><path d="M-7-9h14v-13h-14z" fill="${shirt}"/><path d="M-6-22h12v-11h-12z" fill="#f2c79c"/><path d="M-7-32h14v-5h-14z" fill="${hat}"/></g>`
const racer = (color: string) => `<g transform="scale(.8)"><circle r="9" fill="#1d2b36"/><circle r="6" fill="#dfe6e8"/><path d="M-6-22h12v18h-12z" fill="${color}"/><circle cy="-27" r="6.5" fill="#f2c79c"/><path d="M-7-28a7 7 0 0 1 14 0z" fill="${shade(color, 0.7)}"/></g>`
const follow = (kind: string, path: string, seconds: number, late: number, art: string) => `<g class="city-atlas-${kind}" style="offset-path:path('${path}');animation-duration:${seconds}s;animation-delay:${late}s">${art}</g>`
const walkOf = (from: PlaceId, to: PlaceId) => {
  const points = walkPoints[walks.findIndex(([a, b]) => a === from && b === to)]
  return `M${points.split(' ').join('L')}`
}
const boat = (sail: string) => `<g class="city-atlas-bob"><path d="M-44 14q20 9 44 6t48-8" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".7"/><path d="M-32-4H36L24 14H-22Z" fill="#fff8ea"/><path d="M-28 3H31L28 8H-25Z" fill="#e8513a"/><path d="M0-4V-62" stroke="#6b4a35" stroke-width="4"/><path d="M4-60Q38-34 32-10H4Z" fill="${sail}"/><path d="M-4-52Q-26-30-24-10H-4Z" fill="#fff"/></g>`
const basket = '<g class="city-atlas-bob"><ellipse cy="6" rx="26" ry="9" fill="#fff" opacity=".5"/><path d="M-20-4A20 8 0 0 0 20-4L14 8H-14Z" fill="#a9704a"/><ellipse cy="-4" rx="20" ry="7" fill="#d9a262"/><path d="M-5-4h10v-14h-10z" fill="#3f7fb0"/><circle cy="-23" r="6" fill="#f2c79c"/><path d="M-13-23L0-35 13-23Z" fill="#ffe2a0"/></g>'
const whale = '<g class="city-atlas-bob"><path class="city-atlas-spray" d="M-14-28q-2-20-14-22M-14-28q2-20 14-22" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M-50 4Q-48-28-10-28Q24-28 38-6Q48-10 46-26Q58-20 64-28Q66-4 44 8Q20 14-50 4Z" fill="#355f8f"/><path d="M-50 4Q-20 10 20 6Q0 18-50 4Z" fill="#cfe6ee"/><circle cx="-32" cy="-8" r="3.5" fill="#fff"/><path d="M-62 10q30 10 62 4t62 0" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".8"/></g>'
const gull = '<path d="M-16-4Q-8-14 0-2Q8-14 16-4" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round"/>'
const cloud = '<path d="M-60 14a18 18 0 0 1 4-36a28 28 0 0 1 52-10a22 22 0 0 1 38 12a18 18 0 0 1 8 34Z" fill="#fff" opacity=".92"/><path d="M-60 14a18 18 0 0 1-12-10q50 8 124-2a18 18 0 0 1-10 12Z" fill="#cfeaf0"/>'
const ghost = '<path d="M-10 10V-8A10 11 0 0 1 10-8V10L5 5 0 10-5 5Z" fill="#eafff6"/><circle cx="-4" cy="-7" r="2" fill="#24382f"/><circle cx="4" cy="-7" r="2" fill="#24382f"/>'
const smoke = [0, 1, 2].map((i) => `<circle class="city-atlas-smoke" style="animation-delay:${-i}s" cx="${i * 5 - 5}" r="7" fill="#fff"/>`).join('')
const at = (x: number, z: number, dx: number, dy: number, art: string) => put(onSheet({ x, z }), 1, art, dx, dy)

// Behind the places: boats, racers, passers-by.
export const livingScenery = put({ x: 120, y: 895 }, 1.15, whale) + put({ x: 500, y: 860 }, 1, boat('#ffcf4d')) + put({ x: 95, y: 190 }, 1.05, boat('#ff8f6b'))
  + put({ x: 250, y: 800 }, 1, basket) + put({ x: 445, y: 975 }, 0.8, basket) + flags
  + shirts.slice(0, 3).map((color, i) => follow('lap', lap, 15 + i, -i * 4 - 1, racer(color))).join('')
  + follow('stroll', walkOf('court', 'fish'), 16, -4, person('#f08c9c', '#6b3f2a')) + follow('stroll', walkOf('fish', 'square'), 20, -9, person('#ffcf4d', '#33261f'))
  + follow('stroll', walkOf('cho', 'the-thao'), 22, -6, person('#3f7fb0', '#d8b24a')) + follow('stroll', walkOf('am-thuc', 'nghia-trang'), 26, -8, person('#7b4fa0', '#33261f'))
  + follow('stroll', walkOf('cho', 'san-khau'), 18, -2, person('#6cbb6d', '#e8513a')) + follow('stroll', walkOf('am-thuc', 'khu-dan-cu'), 19, -13, person('#e8513a', '#d8b24a'))

// Over the places: smoke, spirits, gulls and clouds. Clouds keep to the sea.
export const airScenery = at(-97, 22.5, 0, -34, smoke) + at(-41.5, 19, -6, -52, smoke)
  + [[-120, -70, 0], [-160, -78, 1.4], [-128, -48, 2.3]].map(([x, z, late]) => at(x, z, 0, 0, `<g class="city-atlas-ghost" style="animation-delay:-${late}s">${ghost}</g>`)).join('')
  + `<g transform="translate(180 90)"><g class="city-atlas-drift">${cloud}</g></g><g transform="translate(60 310) scale(.7)"><g class="city-atlas-drift" style="animation-delay:-9s">${cloud}</g></g><g transform="translate(540 1000) scale(.8)"><g class="city-atlas-drift" style="animation-delay:-5s">${cloud}</g></g>`
  + `<g transform="translate(330 860)"><g class="city-atlas-drift" style="animation-duration:14s">${gull}<g transform="translate(34 16) scale(.7)">${gull}</g></g></g>`
