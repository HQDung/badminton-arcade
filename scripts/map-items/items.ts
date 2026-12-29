// One item per place, each a single thing with few parts and few colours, so it
// still reads at 40 px. +x is right, +y up, +z towards the viewer.
import { arc, ball, bend, block, ring, rod, turned, type V } from './shapes'

const white = '#fffaf0', red = '#e8503a', dark = '#3a3440', wood = '#b9793f', gold = '#ffc23d'
const { PI, sin, cos } = Math

// A pitched roof: a block whose top is drawn in to a ridge along x.
const roof = (w: number, h: number, d: number, colour: string, at: V, round = .1) =>
  block([w, h, d], colour, at, undefined, round, (p) => { p.z *= 1 - .9 * (p.y / h + .5); p.x *= 1 - .08 * (p.y / h + .5) })

export const items: Record<string, () => void> = {
  // A fat shuttlecock, tipped over.
  court() {
    const tilt: V = [-.3, 0, -.5]
    const lift = (y: number): V => [sin(.5) * y, cos(.5) * y * .955, -y * .26]
    ball([1.15, 1.05, 1.15], '#f2e2c4', lift(-.62), tilt)
    turned([[.57, -.16], [.6, -.1], [.6, .1], [.57, .16]], red, lift(-.5), tilt)
    const skirt = turned(arc(24, (t) => [.5 + .56 * t, t * 1.75, 0]).map(([r, y]) => [r, y] as const), white, lift(-.36), tilt)
    bend(skirt, (p) => { const a = Math.atan2(p.z, p.x), k = 1 + .07 * cos(a * 10) * (p.y / 1.75); p.x *= k; p.z *= k; p.y += .16 * (p.y / 1.75) ** 4 * cos(a * 10) })
    for (const y of [.55, 1.05]) turned([[.51 + .32 * y, y - .06], [.57 + .32 * y, y], [.53 + .32 * y, y + .06]], '#3fae8b', lift(-.36), tilt)
  },
  // A stout liner.
  ship() {
    block([3.3, 1, 1.35], red, [0, 0, 0], undefined, .16, (p) => { const t = p.x / 1.65; p.z *= 1 - .75 * Math.max(0, t) ** 2.2; p.x += .3 * Math.max(0, t) * (p.y + .5); p.z *= .8 + .2 * (p.y + .5); p.y += .16 * Math.max(0, t) ** 2 })
    block([2.9, .2, 1.3], white, [-.1, .5, 0], undefined, .09, (p) => { const t = p.x / 1.45; p.z *= 1 - .6 * Math.max(0, t) ** 2.2 })
    block([1.9, .62, .95], white, [-.35, .9, 0], undefined, .14)
    block([1.25, .5, .8], white, [-.4, 1.4, 0], undefined, .14)
    for (const x of [-.95, -.4, .15]) ball([.3, .3, .1], '#3f8fc0', [x, .92, .47])
    turned([[0, 0], [.3, 0], [.3, .8], [0, .8]], gold, [-.45, 1.6, 0], [0, 0, .12])
    turned([[.31, .52], [.34, .54], [.34, .8], [.3, .84], [0, .84]], dark, [-.45, 1.6, 0], [0, 0, .12])
  },
  // A round goldfish.
  fish() {
    const o = '#ff8a35', fin = '#ffb13d'
    ball([2.5, 1.85, 1.3], o, [0, 0, 0])
    ball([1.5, .9, 1.2], '#ffe0b0', [.25, -.42, .06])
    for (const s of [1, -1]) ball([1.15, .62, .3], fin, [-1.5, .36 * s, 0], [0, 0, -.75 * s])
    ball([1.05, .75, .24], fin, [-.15, .95, 0], [0, 0, -.35])
    ball([.62, .4, .2], fin, [-.1, -.2, .72], [.3, .3, -.6])
    ball([.5, .5, .24], '#ffffff', [.72, .22, .5], [0, .5, 0])
    ball([.28, .3, .16], dark, [.8, .23, .61], [0, .5, 0])
  },
  // The old gate: two stone pillars, an arch, iron leaves standing open, dusk beyond.
  gate() {
    const old = '#8b857f', cap = '#a19a92', iron = '#2f323a'
    for (const s of [1, -1]) {
      block([.86, .2, .86], '#6f6a68', [s * 1.12, -1.15, 0], undefined, .06)
      for (const [y, w] of [[-.82, .66], [-.36, .64], [.1, .66], [.54, .64]]) block([w, .43, .66], y === -.36 || y === .54 ? '#7d7772' : old, [s * 1.12, y, 0], undefined, .07)
      block([.82, .16, .82], cap, [s * 1.12, .84, 0], undefined, .05)
      block([.07, 1.75, .62], iron, [s * .8, -.33, .62], [0, s * .32, 0], .03)
      for (const y of [-.9, .3]) block([.1, .09, .66], '#454954', [s * .8, y, .62], [0, s * .32, 0], .03)
      turned([[0, -.14], [.12, -.12], [.15, .02], [.1, .15], [0, .18]], '#ffcf7a', [s * 1.12, .3, .46])
      block([.22, .06, .22], iron, [s * 1.12, .5, .46], undefined, .02)
    }
    for (let i = 0; i < 9; i++) { const a = (i + .5) / 9 * PI, key = i === 4; block([key ? .66 : .52, .41, key ? .74 : .62], key ? cap : i % 2 ? '#7d7772' : old, [cos(a) * 1.12, .92 + sin(a) * 1.12, 0], [0, 0, a], .06) }
    // The other side, seen through it.
    turned([[0, 0], [.86, 0]], '#4f8286', [0, .92, -.12], [PI / 2, 0, 0])
    block([1.72, 2.1, .06], '#4f8286', [0, -.13, -.15], undefined, .02)
    ball([.34, .34, .06], '#e9efd2', [.3, 1.1, -.06])
    for (const [x, w, h] of [[-.5, .5, .8], [.02, .42, .56], [.52, .5, .72]]) block([w, h, .06], '#2f5359', [x, -1.18 + h / 2, -.08], undefined, .03)
  },
  // Noodle soup and chopsticks.
  pho() {
    turned([[0, -.75], [.62, -.75], [.66, -.55], [1.05, -.3], [1.42, .15], [1.58, .62], [1.5, .66], [1.42, .5], [1, .1], [0, .1]], '#3f7fc0')
    ring(3.06, .16, white, [0, .64, 0])
    turned([[0, .5], [1.45, .5]], '#e9a94e')
    for (const [x, z, s] of [[-.45, .25, 1.1], [.2, .5, .9], [-.15, -.4, 1], [.35, 0, .75]]) for (const k of [1, .68, .36]) ring(s * k, .15, '#fff0c4', [x, .6 + .1 * (1 - k), z])
    for (const [x, z, t] of [[.85, .3, .2], [.75, -.35, -.3]]) ball([.72, .16, .5], '#c25b48', [x, .64, z], [0, t, .1])
    for (const [x, z] of [[-.95, .55], [.35, .98], [-.85, -.4], [0, .05]]) ball([.3, .14, .24], '#58b35a', [x, .72, z])
    for (const z of [-.42, -.12]) rod([[-.5, .75, z], [1.35, 2.05, z - .5]], .075, '#8a4a2c')
  },
  // A little shop under a striped awning.
  grocery() {
    block([2.5, 1.7, 1.5], '#fff0d2', [0, 0, -.2], undefined, .1)
    block([2.75, .22, 1.7], '#2f8f7f', [0, .95, -.2], undefined, .09)
    for (let i = 0; i < 6; i++) block([.47, .14, 1.1], i % 2 ? white : '#36a08d', [-1.15 + i * .46, .48, .84], [.5, 0, 0], .06)
    block([1.05, 1, .1], '#7fc7d9', [-.55, -.25, .55], undefined, .05)
    block([.62, 1.25, .1], '#8a5a38', [.7, -.2, .55], undefined, .05)
    block([1.3, .42, .55], wood, [-.5, -.68, .98], undefined, .07)
    for (const [x, c] of [[-.92, '#ff9a2e'], [-.5, '#6cc05c'], [-.08, red]] as const) ball(.44, c, [x, -.42, 1])
  },
  // A city bus.
  bus() {
    block([3, 1.45, 1.35], gold, [0, .2, 0], undefined, .26)
    block([3.04, .2, 1.39], white, [0, -.18, 0], undefined, .09)
    block([2.55, .2, 1.05], white, [0, .95, 0], undefined, .1)
    for (const x of [-1.05, -.38, .29]) block([.56, .52, .1], '#4b8fb5', [x, .42, .66], undefined, .05)
    block([.42, .95, .1], '#4b8fb5', [1, .2, .66], undefined, .05)
    block([.1, .62, 1.05], '#4b8fb5', [1.49, .42, 0], undefined, .05)
    for (const z of [-.42, .42]) ball([.1, .2, .24], '#fff6cf', [1.52, -.22, z])
    for (const x of [-.85, .85]) for (const z of [-.6, .62]) {
      turned([[0, -.13], [.3, -.13], [.36, -.06], [.36, .06], [.3, .13], [0, .13]], dark, [x, -.55, z], [PI / 2, 0, 0])
      turned([[0, -.15], [.15, -.15], [.15, .15], [0, .15]], '#dfe3e6', [x, -.55, z], [PI / 2, 0, 0])
    }
  },
  // A fountain in two tiers.
  square() {
    const stone = '#efe4d2', water = '#4cc3e6'
    turned([[0, -.9], [1.55, -.9], [1.62, -.8], [1.62, -.35], [1.55, -.26], [1.38, -.26], [1.32, -.34], [1.32, -.5], [0, -.5]], stone)
    turned([[0, -.4], [1.34, -.4]], water)
    turned([[.36, -.5], [.24, -.2], [.2, .3], [.3, .45], [.78, .62], [.86, .74], [.76, .78], [0, .7]], stone)
    turned([[0, .75], [.76, .75]], water)
    turned([[0, .7], [.17, .7], [.13, 1.1], [0, 1.1]], stone)
    for (let i = 0; i < 6; i++) { const a = i * PI / 3 + .3; rod(arc(16, (t) => [cos(a) * t * 1.05, 1.12 + 1.5 * t - 2.95 * t * t, sin(a) * t * 1.05]), .085, '#a9ecff') }
    ball(.36, '#d8f7ff', [0, 1.3, 0])
  },
  // A big chequered flag.
  race() {
    rod([[-1.2, -1.75, 0], [-1.2, 1.5, 0]], .1, '#8d8791')
    ball(.38, gold, [-1.2, 1.6, 0])
    for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) {
      const x0 = -.86 + i * .52
      block([.53, .48, .14], (i + j) % 2 ? white : dark, [x0, 1.18 - j * .47, 0], undefined, .02, (p) => {
        const t = (p.x + x0 + 1.12) / 2.6
        p.z += .3 * sin(t * 6.5); p.y += .13 * sin(t * 6.5 + .6) - .1 * t
      })
    }
  },
  // A home with a heart over its door.
  nursing() {
    block([2.3, 1.5, 1.7], white, [0, -.4, 0], undefined, .1)
    // The gable faces the viewer.
    block([2.9, 1.25, 2.1], '#9a78d6', [0, .9, 0], undefined, .1, (p) => { p.x *= 1 - .93 * (p.y / 1.25 + .5) })
    block([.6, .9, .1], '#8a5a38', [0, -.7, .87], undefined, .05)
    for (const x of [-.78, .78]) block([.42, .5, .1], '#7fc7d9', [x, -.38, .87], undefined, .05)
    for (const s of [-1, 1]) ball([.5, .82, .3], red, [.16 * s, .74, 1.06], [0, 0, -.68 * s])
  },
  // Two tall, narrow town houses, side by side.
  'khu-dan-cu'() {
    for (const [x, h, wall, top] of [[-.68, 2.1, '#ffd98f', '#d8573f'], [.68, 2.75, '#8fc4e8', '#3f6fb5']] as const) {
      block([1.3, h, 1.4], wall, [x, h / 2 - 1.4, 0], undefined, .08)
      roof(1.5, .75, 1.75, top, [x, h - 1.08, 0])
      block([.42, .72, .1], '#8a5a38', [x - .28, -1, .7], undefined, .05)
      block([.36, .4, .1], white, [x + .3, -.9, .7], undefined, .05)
      for (let y = -.1; y < h - 1.6; y += .68) {
        for (const k of [-.29, .29]) block([.36, .42, .1], white, [x + k, y, .7], undefined, .05)
      }
    }
  },
  // The lighthouse, red and white.
  garden() {
    turned([[0, -1.75], [1, -1.75], [1.05, -1.65], [.95, -1.4], [0, -1.4]], '#a99a8c')
    const r = (y: number) => .8 - .11 * (y + 1.4)
    for (let i = 0; i < 4; i++) { const y = -1.4 + i * .58; turned([[0, y], [r(y), y], [r(y + .58), y + .58], [0, y + .58]], i % 2 ? white : red) }
    turned([[0, .92], [.72, .92], [.76, 1], [.72, 1.08], [0, 1.08]], dark)
    turned([[0, 1.08], [.4, 1.08], [.4, 1.55], [0, 1.55]], '#ffe27a')
    turned([[.58, 1.5], [.56, 1.6], [.3, 1.9], [0, 2.02]], red)
    ball(.2, gold, [0, 2.05, 0])
  },
  // A kite with bows on its tail.
  park() {
    const corner = [[0, 1.5], [1.05, .45], [0, -1.15], [-1.05, .45]] as const
    const colours = ['#ffcf45', red, '#ffcf45', red]
    const at = (x: number, y: number): V => [x * cos(.45) + y * sin(.45) + .3, y * cos(.45) - x * sin(.45) + .4, 0]
    const middle = at(0, .45)
    corner.forEach((a, i) => {
      const b = corner[(i + 1) % 4], p = at(...a), q = at(...b)
      // One quarter of the kite, drawn from a flat block.
      block([2, 2, .16], colours[i], [0, 0, 0], undefined, .05, (o) => {
        const s = (o.x + 1) / 2, t = (o.y + 1) / 2, k = Math.max(s, t) || 1, sum = s + t || 1
        const [u, w] = [s / sum * k, t / sum * k]
        o.x = middle[0] + (p[0] - middle[0]) * u + (q[0] - middle[0]) * w
        o.y = middle[1] + (p[1] - middle[1]) * u + (q[1] - middle[1]) * w
      })
      rod([middle, p].map((c) => [c[0], c[1], .1]) as V[], .05, white)
    })
    const end = at(0, -1.15)
    const tail = arc(24, (t) => [end[0] - .15 - 1.15 * t, end[1] - .95 * t + .22 * sin(t * 7), 0])
    rod(tail, .06, dark)
    for (const [i, c] of [[8, '#3f9fd8'], [16, '#58b35a'], [24, '#3f9fd8']] as const) for (const s of [-1, 1]) ball([.36, .26, .16], c, [tail[i][0] + .1 * s, tail[i][1] + .15 * s, .06], [0, 0, 1])
  },
  // A young giraffe looking round.
  safari() {
    const coat = '#f6b73c', patch = '#b9652a', cream = '#fff0cc'
    ball([1.5, 1, .95], coat, [-.35, 0, 0])
    for (const [x, z] of [[-.85, .28], [-.85, -.28], [.12, .28], [.12, -.28]]) { rod([[x, -.1, z], [x, -1.05, z]], .13, coat); rod([[x, -1.02, z], [x, -1.2, z]], .15, dark) }
    rod([[.1, .1, 0], [.42, .9, 0], [.6, 1.7, 0]], .24, coat)
    ball([.95, .62, .62], coat, [.82, 1.92, 0], [0, 0, -.18])
    ball([.5, .42, .5], cream, [1.18, 1.82, 0])
    for (const s of [1, -1]) {
      ball([.17, .2, .12], dark, [.86, 2.02, .29 * s])
      ball([.34, .18, .14], coat, [.48, 2.12, .36 * s], [.5 * s, 0, .4])
      rod([[.62, 2.12, .14 * s], [.56, 2.5, .16 * s]], .05, coat); ball(.17, patch, [.56, 2.54, .16 * s])
    }
    for (const [x, y, z, s] of [[-.75, .2, .38, 1], [-.3, .02, .46, 1.1], [.1, .2, .4, .9], [-.5, -.22, .4, .8], [.36, .78, .2, .7], [.5, 1.25, .2, .65]]) ball([.3 * s, .28 * s, .14], patch, [x, y, z])
    rod([[-1.05, .15, 0], [-1.3, -.35, 0]], .05, coat); ball(.17, patch, [-1.32, -.42, 0])
  },
  // A friendly ghost with a red lantern.
  'nghia-trang'() {
    const body = turned([[0, 1.45], ...arc(16, (t) => [1.02 * sin(t * PI / 2), .45 + cos(t * PI / 2), 0]).map(([r, y]) => [r, y] as const), ...arc(16, (t) => [1.02 + .16 * t, .45 - 1.75 * t, 0]).map(([r, y]) => [r, y] as const)], '#f3f6ff')
    bend(body, (p) => { const a = Math.atan2(p.z, p.x), k = Math.max(0, (.45 - p.y) / 1.75); p.y -= .17 * k ** 3 * cos(a * 7); const s = 1 + .07 * k * k * cos(a * 7); p.x *= s; p.z *= s })
    for (const x of [-.12, .62]) ball([.3, .44, .14], dark, [x, .52, x > 0 ? .8 : 1], [0, x > 0 ? .62 : 0, 0])
    ball([.24, .2, .12], '#c96a7c', [.27, .17, 1.01], [0, .3, 0])
    for (const [x, z] of [[-.42, .93], [.85, .6]]) ball([.26, .15, .08], '#ffb7c0', [x, .22, z], [0, x > 0 ? 1 : -.4, 0])
    ball([.62, .38, .42], '#f3f6ff', [1.12, -.15, .45], [0, 0, .3])
    rod([[1.4, -.05, .5], [1.75, .1, .5]], .05, wood)
    rod([[1.75, .1, .5], [1.75, -.2, .5]], .03, dark)
    ball([.72, .82, .72], '#ff5a3c', [1.75, -.6, .5])
    for (const y of [-.2, -1]) turned([[0, -.06], [.22, -.06], [.22, .06], [0, .06]], gold, [1.75, y, .5])
  },
  // The circus tent: striped cloth up to one pole, a row of bulbs at the eaves, a velvet door and a flag.
  'rap-xiec'() {
    const n = 12, share = PI * 2 / n, velvet = '#8f2f3a'
    const cloth = (i: number, colour: string, wide: number, at: (v: number) => readonly [r: number, y: number], thick = .06) =>
      block([1, 1, thick], colour, [0, 0, 0], undefined, .02, (p) => { const a = (i + p.x * wide) * share, [r, y] = at(p.y + .5); const out = r + p.z; p.x = sin(a) * out; p.z = cos(a) * out; p.y = y })
    for (let i = 0; i < n; i++) {
      const colour = i % 2 ? white : red
      if (i) cloth(i, colour, 1, (v) => [1.22, -1.05 + v])
      cloth(i, colour, 1, (v) => [1.42 * (1 - v) + .05 * v, -.02 + 1.42 * v ** 1.5])
      cloth(i, i % 2 ? red : white, 1, (v) => [1.45, -.2 + v * .2])
      for (const half of [-.25, .25]) ball(.13, gold, [sin((i + half) * share) * 1.52, -.21, cos((i + half) * share) * 1.52])
    }
    // Two halves of the curtain, a little open on the dark inside.
    turned([[0, -1.05], [1.02, -1.05], [1.02, -.1], [0, -.1]], '#3a1c2c')
    for (const s of [-1, 1]) { cloth(0, velvet, .3, (v) => [1.2, -1.05 + v * .95]).rotation.y = s * share * .37; rod([[s * .42, -1.05, 1.42], [s * .42, -.12, 1.42]], .06, gold); ball(.2, gold, [s * .42, -.06, 1.42]) }
    rod([[0, 1.3, 0], [0, 2, 0]], .04, gold); ball(.15, gold, [0, 2.05, 0])
    block([.72, .4, .07], red, [.4, 1.78, 0], undefined, .035, (p) => { const t = p.x / .72 + .5; p.y *= 1 - .75 * t; p.z += .07 * sin(t * 5) })
  },
  // The ring flight: a green ring on its post, and the yellow bird coming through.
  'vong-bay'() {
    const green = '#2f9a5a', yellow = '#ffc53d'
    rod([[0, -2, 0], [0, -1.2, 0]], .15, '#1f7a45')
    ring(2.5, .34, green, [0, 0, 0], [PI / 2, 0, 0])
    ball([1.35, 1.35, 1.35], yellow, [0, 0, .25])
    for (const s of [-1, 1]) { ball([.72, .14, .5], '#e9a527', [s * .85, .02, .2], [0, 0, s * .35]); ball(.38, white, [s * .27, .4, .72]); ball(.18, dark, [s * .28, .42, .9]) }
    turned([[0, 0], [.2, 0], [.03, .42], [0, .44]], red, [0, .06, .86], [PI / 2, 0, 0])
  },
  // A concert stage: a round-nosed deck, a bright wall between two towers, a singer and the first row.
  'tuan-tour'() {
    const deck = '#8b5cf6', iron = '#3a3350', cyan = '#4fd8f0', pink = '#ff5f9e', steel = '#9aa2b8'
    block([2.9, .3, 1.1], iron, [0, -.6, -.25], undefined, .12)
    block([2.7, .16, 1], deck, [0, -.4, -.25], undefined, .08)
    // The walkway ends in a round nose.
    turned([[0, -.75], [.5, -.75], [.52, -.68], [.52, -.4], [.46, -.34], [0, -.34]], deck, [0, 0, .95])
    block([.8, .42, .9], deck, [0, -.55, .5], undefined, .06)
    block([2, 1.4, .16], '#241a3d', [0, .5, -.62], undefined, .08)
    for (const [x, c] of [[-.47, pink], [.47, cyan]] as const) block([.8, 1.05, .08], c, [x, .5, -.53], undefined, .06)
    for (const x of [-.47, .47]) turned([[0, 0], [.2, 0], [.22, .02], [.2, .05], [0, .05]], white, [x, .5, -.5], [PI / 2, 0, 0])
    for (const x of [-1.25, 1.25]) {
      rod([[x, -.45, -.55], [x, 1.45, -.55]], .075, steel)
      block([.4, .75, .36], iron, [x, .02, -.1], undefined, .1)
      for (const y of [-.14, .2]) ball([.24, .24, .08], steel, [x, y, .08])
    }
    rod([[-1.25, 1.45, -.55], [1.25, 1.45, -.55]], .075, steel)
    for (const [x, c] of [[-.8, pink], [0, gold], [.8, cyan]] as const) { ball([.26, .3, .26], iron, [x, 1.26, -.45]); ball([.2, .14, .2], c, [x, 1.12, -.4]) }
    // The singer, one arm up.
    turned([[0, -.34], [.2, -.34], [.22, -.2], [.13, .12], [0, .16]], red, [0, 0, .85]); ball(.27, '#f0c795', [0, .28, .85]); ball([.3, .2, .3], dark, [0, .36, .83])
    rod([[.1, .06, .88], [.3, .3, .9]], .05, '#f0c795')
    for (const [x, z, c] of [[-1.15, .75, pink], [-.75, 1.1, cyan], [.75, 1.1, gold], [1.15, .75, pink]] as const) {
      ball([.3, .34, .28], iron, [x, -.62, z]); ball(.22, '#e8b98c', [x, -.38, z]); rod([[x + .1, -.5, z], [x + .2, -.12, z]], .035, c)
    }
  },
  // --- The house on the other side of the gate, for the map over there. ---
  // The lamp of a lane: a lantern among flowers.
  'over-lamp'() {
    const iron = '#33463f'
    turned([[0, -1.4], [.42, -1.4], [.4, -1.28], [.16, -1.18], [.09, -1], [.08, .55], [.2, .66], [0, .68]], iron)
    turned([[0, .66], [.28, .68], [.42, 1.3], [0, 1.32]], '#ffd77c')
    turned([[.5, 1.28], [.52, 1.36], [.2, 1.62], [.06, 1.7], [0, 1.86]], iron); ring(.6, .06, iron, [0, .7, 0])
    for (const s of [0, 1, 2, 3]) { const a = s * PI / 2 + .4; rod([[cos(a) * .3, .7, sin(a) * .3], [cos(a) * .44, 1.3, sin(a) * .44]], .035, iron) }
    for (const [x, z, s, c] of [[-1, .1, 1, '#ff8fa3'], [.95, .2, 1.05, '#ffd24a'], [-.45, .85, .8, '#ffffff'], [.5, .9, .8, '#ff8fa3'], [-.7, -.65, .8, '#ffd24a'], [.75, -.6, .85, '#ffffff']] as const) {
      ball([.8 * s, .62 * s, .7 * s], '#5a9a58', [x, -1.2, z])
      for (const [dx, dy, dz] of [[-.2, .26, .1], [.18, .3, .06], [0, .14, .32]]) ball([.26, .22, .26], c, [x + dx * s, -1.2 + dy * s, z + dz * s])
    }
  },
  // The mansion itself, for the way home to it.
  'over-hall'() {
    const wall = '#f0d9a8', tile = '#b5523c', green = '#3f7f6c'
    for (const s of [1, -1]) { block([1.35, 1.15, 1.6], wall, [s * 1.25, -.55, 0], undefined, .05); roof(1.55, .6, 1.9, tile, [s * 1.25, .32, 0]); for (const x of [-.28, .28]) block([.3, .58, .06], green, [s * 1.25 + x, -.5, .81], undefined, .03) }
    block([1.5, 1.95, 1.8], '#f7e4ba', [0, -.15, .05], undefined, .05); roof(1.85, .75, 2.2, '#c4604a', [0, 1.18, .05])
    block([.62, 1, .08], '#7d4a34', [0, -.62, .97], undefined, .04); for (const x of [-.42, 0, .42]) block([.24, .42, .06], green, [x, .42, .96], undefined, .03)
    for (const x of [-.68, .68]) rod([[x, -1.1, 1.35], [x, 0, 1.35]], .08, white)
    block([1.7, .14, .75], tile, [0, .06, 1.2], undefined, .05); block([1.8, .14, .8], '#cfc8ba', [0, -1.1, 1.2], undefined, .04)
  },
  // A wine-red and gold games house with a lit marquee and a diamond sign.
  casilo() {
    const gold = '#e8b23c', bright = '#ffe08a', wine = '#7a2238', deep = '#4a1324', glass = '#ffd768'
    block([2.5, 1.35, 1.45], wine, [0, -.18, -.15], undefined, .12)
    block([2.72, .2, 1.62], gold, [0, .52, -.15], undefined, .07)
    block([1.5, .34, 1.05], deep, [0, .78, -.2], undefined, .08)
    // Glowing marquee over the doorway, held by two gold columns.
    block([1.5, .34, .32], bright, [0, .16, .58], undefined, .08)
    for (const x of [-.86, .86]) block([.16, 1.0, .22], gold, [x, .03, .58], undefined, .05)
    block([.78, .92, .12], glass, [0, -.17, .56], undefined, .06)
    block([.34, .8, .12], deep, [0, -.21, .62], undefined, .04)
    // The sign tower: a diamond crown on a gold mast.
    block([.2, .42, .2], gold, [0, 1.05, -.2], undefined, .05)
    ball([.66, .66, .34], bright, [0, 1.42, -.2], [0, 0, PI / 4])
    ball([.28, .28, .36], wine, [0, 1.42, -.12], [0, 0, PI / 4])
    for (const x of [-1.18, 1.18]) ball(.13, glass, [x, .66, .52])
  },
}
