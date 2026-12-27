// What each item stands on: the same round base every time, topped with the
// ground of its place and a few small things around it. The top is at y = 0 and
// 2 m from the middle to the rim; +z is towards the viewer.
import { arc, ball, block, ring, rod, turned, type V } from './shapes'

const cream = '#fff6e4', leaf = '#4fae58', light = '#7ccb63', wood = '#9a6338'
const { PI, sin, cos } = Math

const base = (top: string, rim = cream) => {
  turned([[0, -.42], [1.9, -.42], [2.06, -.34], [2.1, -.2], [2.06, -.06], [1.96, 0], [1.86, 0]], rim)
  turned([[0, .02], [1.84, .02], [1.88, -.02]], top)
}
const tree = (x: number, z: number, s = 1) => {
  rod([[x, 0, z], [x, .5 * s, z]], .09 * s, wood)
  ball([.85 * s, .8 * s, .85 * s], leaf, [x, .85 * s, z])
  ball([.58 * s, .55 * s, .58 * s], light, [x - .08 * s, 1.18 * s, z + .1 * s])
}
const bush = (x: number, z: number, s = 1) => { ball([.55 * s, .42 * s, .5 * s], leaf, [x, .15 * s, z]); ball([.36 * s, .3 * s, .34 * s], light, [x + .2 * s, .14 * s, z + .12 * s]) }
const flower = (x: number, z: number, colour: string) => { ball(.17, colour, [x, .12, z]); ball(.08, '#fff3b0', [x, .19, z + .04]) }
// A flat strip on the ground.
const strip = (x: number, z: number, w: number, d: number, colour: string, turn = 0) => block([w, .04, d], colour, [x, .03, z], [0, turn, 0], .02)
const foam = (across: number) => ring(across, .07, '#eafcff', [0, .03, 0])
const wave = (x: number, z: number) => rod(arc(10, (t): V => [x + t * .55, .04 + .03 * sin(t * PI * 2), z + .06 * sin(t * PI * 2)]), .035, '#eafcff')
const stone = (x: number, z: number, s: number, colour = '#b7aea6') => ball([.5 * s, .34 * s, .42 * s], colour, [x, .06, z])

export const grounds: Record<string, () => void> = {
  court() {
    base('#35a873')
    strip(0, 1.05, 2.7, .09, '#ffffff'); strip(0, -1.05, 2.7, .09, '#ffffff'); strip(-1.32, 0, .09, 2.1, '#ffffff'); strip(1.32, 0, .09, 2.1, '#ffffff')
  },
  ship() { base('#3fb6dc'); foam(3.3); wave(-1.35, 1); wave(.7, 1.3) },
  fish() {
    base('#3fb6dc'); ring(1.5, .08, '#eafcff', [0, .03, .1]); ring(2.5, .06, '#a8e8f7', [0, .03, .1])
    for (const [x, y, z, s] of [[-.95, .5, .6, .2], [-.6, .28, .95, .26], [.75, .3, .95, .24], [1.1, .6, .5, .16], [.2, .22, 1.15, .18]]) ball(s, '#d9f8ff', [x, y, z])
  },
  gate() {
    base('#3fb6dc'); foam(3.5); wave(-1.6, .75); wave(1.05, 1.05)
    for (let i = 0; i < 7; i++) strip(0, -1 + i * .4, i > 4 ? 1.25 : 2.9, .37, i % 2 ? '#94775f' : '#7f6654')
  },
  pho() { base('#c98a52'); for (const x of [-1.05, 0, 1.05]) strip(x, 0, .05, 3 - Math.abs(x) * .6, '#a86c3a'); block([2.7, .06, 1.9], '#e85a48', [0, .05, 0], undefined, .03); block([2.4, .07, 1.6], cream, [0, .06, 0], undefined, .03) },
  grocery() { base('#ecd9b8'); tree(1.45, -.55, 1.05); bush(-1.5, .35, .9); flower(1.35, .9, '#ff7a8a'); flower(1.1, 1.15, '#ffd24a') },
  bus() {
    base('#6d6777'); for (const x of [-1.2, -.3, .6]) strip(x + .3, 1.2, .5, .1, '#ffffff')
    rod([[1.5, 0, -.8], [1.5, 1.75, -.8]], .06, '#e8e4ee'); block([.6, .5, .1], '#3f8fd8', [1.5, 1.9, -.8], undefined, .08); block([.34, .2, .04], '#ffffff', [1.5, 1.92, -.73], undefined, .03)
  },
  square() { base('#e8d6bb'); ring(3.35, .08, '#c9a98a', [0, .01, 0]); for (const a of [.6, 2.5, 3.8, 5.6]) flower(1.62 * cos(a), 1.62 * sin(a), '#ff8fa3'); },
  race() {
    base('#e2694f'); ring(3.1, .06, '#ffffff', [0, .02, 0]); turned([[0, .03], [1.15, .03]], light)
    for (const [x, z] of [[.95, 1.05], [-1.15, .85]]) { block([.42, .06, .42], '#ff8a35', [x, .05, z], undefined, .03); turned([[0, .05], [.16, .05], [.05, .5], [0, .52]], '#ff8a35', [x, 0, z]); turned([[.125, .2], [.13, .22], [.1, .31], [.09, .33]], '#ffffff', [x, 0, z]) }
  },
  nursing() { base('#8fd070'); strip(.05, 1.25, .55, 1, '#f3e3c4'); bush(-1.35, .75); bush(1.35, .8, .9); tree(-1.5, -.45, .95); flower(-.55, 1.35, '#ff7a8a'); flower(.7, 1.35, '#ffd24a') },
  'khu-dan-cu'() { base('#8fd070'); strip(0, 1.25, 2.2, .5, '#f3e3c4'); tree(1.5, -.1, .95); bush(-1.5, .35, .95); flower(1.35, .8, '#ff8fa3') },
  garden() { base('#3fb6dc'); foam(3.4); turned([[0, .02], [1.35, .02], [1.3, .18], [1.05, .32], [0, .36]], '#8fd070'); stone(-1.2, .75, 1.1); stone(1.15, .8, .9, '#cfc6bd'); stone(.4, 1.3, .75); bush(.85, .35, .75) },
  park() { base('#8fd070'); tree(1.25, -.5, 1.2); bush(-1.45, -.2); flower(.35, 1.3, '#ff7a8a'); flower(.75, 1.15, '#ffd24a'); flower(-1.25, .95, '#ffffff') },
  safari() {
    base('#eec56a'); strip(0, 1.12, 2.45, .5, '#a9714a')
    rod([[-1.3, 0, -.6], [-1.2, 1.1, -.6]], .09, wood); ball([1.5, .34, 1.2], leaf, [-1.15, 1.2, -.6]); ball([.95, .26, .8], light, [-1.05, 1.38, -.55])
    stone(1.35, .3, 1, '#c98a55'); bush(1.45, -.35, .7)
  },
  'nghia-trang'() {
    base('#3f7a63', '#d9d5cc')
    for (const [x, z, s] of [[-1.3, -.35, 1], [1.3, -.75, .8]]) { block([.72 * s, 1.05 * s, .24], '#a9b5b0', [x, .5 * s, z], [0, 0, x > 0 ? -.06 : .06], .16); block([.4 * s, .1, .05], '#7f8d88', [x, .68 * s, z + .13], undefined, .02) }
    for (const [x, z] of [[-1.15, 1], [1.05, 1.15]]) { ball([.34, .1, .3], '#6fb08d', [x, .05, z]); ball([.2, .16, .2], '#ffb7c8', [x, .13, z]) }
  },
  'rap-xiec'() {
    base('#e0b274'); strip(0, 1.1, .8, 1.3, '#b5423c')
    for (const s of [-1, 1]) { ball([.42, .4, .42], s > 0 ? '#2f9c95' : '#e8503a', [s * 1.15, .18, 1.05]); turned([[0, .17], [.216, .17], [.216, .23], [0, .23]], cream, [s * 1.15, 0, 1.05]) }
  },
  'tuan-tour'() { base('#4a3a56'); turned([[0, .02], [1.5, .02], [1.5, .04], [0, .05]], '#3d3052'); strip(.55, -.2, 1.3, .12, '#ff8fbe'); strip(-.55, -.2, 1.3, .12, '#7fe4f4'); strip(0, .45, .28, 1.5, '#8b5cf6') },
  // The other side of the gate: the same garden at dusk, and the floors of the house.
  'over-bell'() { base('#c0a58c'); for (let i = 0; i < 5; i++) strip(0, -1.1 + i * .55, 3.2 - Math.abs(i - 2) * .5, .06, '#a08a76') },
  'over-front'() { base('#6fa06c'); for (const a of [.7, 2.4, 3.9, 5.5]) bush(1.68 * cos(a), 1.68 * sin(a), .6) },
  'over-west'() { base('#6fa06c') },
  'over-east'() { base('#6fa06c'); strip(.55, 1.15, 2, .5, '#cbbfa4'); flower(-1.2, .9, '#ff8fa3'); flower(-.75, 1.3, '#ffffff') },
  'over-hall'() { base('#6fa06c'); strip(0, 1.5, .8, .7, '#cbbfa4'); bush(-1.4, .95, .7); bush(1.4, .95, .7) },
  'over-left'() { base('#c98a52'); for (const x of [-1.05, 0, 1.05]) strip(x, 0, .05, 3 - Math.abs(x) * .6, '#a86c3a'); block([2.6, .06, 1.5], '#c4604a', [0, .05, .85], undefined, .03) },
  'over-right'() { base('#e3c79a'); for (const x of [-1.05, 0, 1.05]) strip(x, 0, .05, 3 - Math.abs(x) * .6, '#c9a873') },
}
// How large the thing itself is, [widest, tallest], and how high it floats.
export const stands: Record<string, readonly [number, number, number?]> = {
  court: [2.7, 3, .05], ship: [3.3, 2.7, -.22], fish: [2.9, 2.4, .5], gate: [2.9, 3.2, .08], pho: [2.75, 2.7, .08], grocery: [2.75, 2.3], bus: [3.1, 2.3], square: [2.8, 2.6],
  race: [2.7, 3.3], nursing: [2.7, 2.7], 'khu-dan-cu': [2.5, 3.2], garden: [2, 3.5, .3], park: [3, 2.9, .6], safari: [2.6, 3.1], 'nghia-trang': [2.7, 2.7, .1],
  'tuan-tour': [2.9, 3, .1], 'rap-xiec': [3, 3.1],
  'over-bell': [2.7, 2.9, .05], 'over-front': [2.9, 2.6, .04], 'over-west': [2.8, 3.2, .04], 'over-east': [3, 2.7, .05], 'over-hall': [3.3, 2.7, .04], 'over-left': [2.5, 2.4, .06], 'over-right': [3, 2, .06],
}
