// The nineteen rods and tools of the fishing game in their true shapes. The Forma source gives plates cut
// to eight corners and boxes; here a plate as wide as it is high is a round disc, any other plate has
// round corners, a long box is a bar with round ends. What needs more than that is drawn by hand.
import { around, curved, dome, egg, facing, horseshoe, oval, pipe, puff, turned } from './sea.mjs'

const TAU = Math.PI * 2, mix = (a, b, t) => a + (b - a) * t
/** A rectangle whose corners are quarter circles. */
const plate = (w, h, r, n = r < 0.08 ? 2 : r < 0.2 ? 4 : 6) => [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]].flatMap(([x, y, q]) => Array.from({ length: n + 1 }, (_, i) => { const a = (q + i / n) * Math.PI / 2; return [x * (w - r) + r * Math.cos(a), y * (h - r) + r * Math.sin(a)] }))
const star = (points, r, inner, x = 0, y = 0) => Array.from({ length: points * 2 }, (_, i) => { const a = Math.PI / 2 + i * Math.PI / points, q = i % 2 ? inner : r; return [x + q * Math.cos(a), y + q * Math.sin(a)] })

/** One tool: its solids in, its surfaces out. */
export function tool(list, c, cx, cy) {
  const out = [], put = (mat, ...shapes) => { for (const s of shapes.flat()) out.push({ mat, ...s }) }
  // A solid's own axes are kept, so that a part leans as its source does.
  const place = ({ m }) => (x, y, z) => [m[0] * x + m[1] * y + m[2] * z + m[3] - cx, m[8] * x + m[9] * y + m[10] * z + m[11] - cy, -(m[4] * x + m[5] * y + m[6] * z + m[7])]
  const at = (s) => place(s)(0, 0, 0), color = (name) => list.find((s) => s.mat.name === name).mat, size = (s) => [0, 1].map((k) => Math.max(...s.points.map((p) => p[k])))
  const plain = (s, soft = 0.8) => {
    const to = place(s)
    if (s.kind === 'sheet' && s.points.length === 8) {
      const [w, h] = size(s), t = s.half[2], cut = w - Math.max(...s.points.filter((p) => Math.abs(p[1] - h) < 1e-3).map((p) => p[0])), round = Math.abs(w - h) < 0.12 * w && cut > 0.38 * w, line = round ? oval(0, 0, w, h, w < 0.12 ? 12 : w < 0.4 ? 24 : 40) : plate(w, h, Math.min(w, h, Math.max(cut * 1.7, 0.03)))
      return puff(line, t, Math.min(t, Math.min(w, h) * 0.6) * soft, to)
    }
    if (s.kind === 'sheet') return puff(curved(s.points, 0.14, 2), s.half[2], s.half[2] * 0.7, to)
    // The longest side of a box runs along the bar; a stout one keeps two flat faces.
    const order = [0, 1, 2].sort((a, b) => s.half[b] - s.half[a]), [a, b, q] = order.map((k) => s.half[k]), turn = (x, y, z) => { const v = []; v[order[0]] = x; v[order[1]] = y; v[order[2]] = z; return to(...v) }
    return puff(plate(a, b, b * (a > b * 1.7 ? 1 : 0.55)), q, Math.min(q, b * 0.7) * soft, turn)
  }
  const rest = (test = () => true, soft) => { for (const s of list) if (test(s)) put(s.mat, plain(s, soft)) }
  const badge = (mat) => { put(mat, turned([[0, -0.2], [1.1, -0.2], [1.25, -0.14], [1.3, 0], [1.25, 0.14], [1.16, 0.19], [1.08, 0.15], [0, 0.13]], 48, [0, 0, 0], facing)); put(color('gold'), turned([[0, 1.24], [0.15, 1.24], [0.15, 1.36], [0.3, 1.38], [0.32, 1.44], [0.3, 1.52], [0, 1.54]], 24)) }
  const bar = (mat, x, y, w, h, z = 0.13) => put(mat, puff(plate(w, h, Math.min(w, h)), 0.1, 0.09, (a, b, q) => [x + a, y + b, z + 0.08 + q]))

  if (c === 0) {
    badge(color('mint')); const w = 0.21, l = 0.76, plus = [[-w, l], [w, l], [w, w], [l, w], [l, -w], [w, -w], [w, -l], [-w, -l], [-w, -w], [-l, -w], [-l, w], [-w, w]]
    put(color('ice'), puff(curved(plus, 0.12, 2), 0.1, 0.08, (x, y, z) => [x, y, z + 0.21]))
  } else if (c === 1) {
    const line = curved([[0, 1.04], [0.5, 0.9], [0.96, 0.86], [1.02, 0.36], [0.86, -0.32], [0.46, -0.9], [0, -1.26], [-0.46, -0.9], [-0.86, -0.32], [-1.02, 0.36], [-0.96, 0.86], [-0.5, 0.9]], 0.25, 2)
    put(color('sea'), dome(line, [0, 0], 0.26, undefined, 6), pipe([...line, line[0]].filter((_, i) => i % 2 === 0).map(([x, y]) => [x * 0.97, y * 0.97, 0.03, 0.06]), { sides: 8, smooth: 1 }))
    put(color('mint'), dome(oval(0, 0.1, 0.5, 0.5, 40), [0, 0.1], 0.1, (x, y, z) => [x, y, z + 0.22])); put(color('ice'), egg(0, 0.1, 0.32, 0.22, 0.22, 0.1, 20))
  } else if (c === 2) { const [body, ends] = horseshoe(0.86, -0.32, 0.9, 0.33); put(color('coral'), body); put(color('ice'), ...ends) }
  else if (c === 3) {
    // A snow crystal: six arms, each with two pairs of twigs.
    const ice = color('ice')
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU + 0.12, along = (r, side, z = 0) => [r * Math.cos(a) - side * Math.sin(a), r * Math.sin(a) + side * Math.cos(a), z]
      put(ice, pipe([[...along(0.1, 0), 0.13], [...along(0.8, 0), 0.115], [...along(1.42, 0), 0.1]], { sides: 12, smooth: 1 }))
      for (const [r, l] of [[0.62, 0.36], [0.98, 0.3]]) for (const k of [-1, 1]) put(ice, pipe([[...along(r, 0), 0.085], [...along(r + l * 0.72, k * l), 0.07]], { sides: 10, smooth: 1 }))
    }
    put(color('sea'), dome(around(6, (a) => [0.36 * Math.cos(a + 0.12), 0.36 * Math.sin(a + 0.12)]).flatMap((p, i, l) => { const q = l[(i + 1) % 6]; return [p, [mix(p[0], q[0], 0.33), mix(p[1], q[1], 0.33)], [mix(p[0], q[0], 0.67), mix(p[1], q[1], 0.67)]] }), [0, 0], 0.26))
  } else if (c === 4) {
    const s = list.find((q) => q.points); put(s.mat, puff(curved(s.points, 0.1, 3), 0.2, 0.13, place(s)))
    for (const [x, y, l] of [[-1.0, 0.8, 0.4], [-1.24, 0.36, 0.34], [-1.12, -0.62, 0.28]].slice(0, list.length - 1)) put(color('ice'), pipe([[x - l, y, 0, 0.03], [x, y, 0, 0.08], [x + l, y, 0, 0.09]], { sides: 10 }))
  } else if (c === 5) { badge(color('violet')); for (const x of [-0.4, 0.4]) bar(color('ice'), x, 0, 0.21, 0.72) }
  else if (c === 12 || c === 13) {
    const metal = color(c === 12 ? 'gold' : 'ink'), tip = color(c === 12 ? 'gold' : 'steel')
    // A real hook: a straight shank, a round bend, a point with its barb.
    const line = [[0, 0.66, 0.1, 0.13], [0.01, 0.1, 0.02, 0.135], [0, -0.5, -0.06, 0.14], [-0.08, -0.9, -0.14, 0.145], [-0.3, -1.15, -0.2, 0.15], [-0.6, -1.17, -0.26, 0.145], [-0.86, -0.96, -0.29, 0.135], [-0.95, -0.66, -0.27, 0.12]]
    put(metal, pipe(line, { sides: 16, smooth: 5 })); put(tip, pipe([[-0.95, -0.68, -0.27, 0.125], [-0.95, -0.42, -0.23, 0.1], [-0.9, -0.12, -0.18, 0.02]], { sides: 14, smooth: 4 }), pipe([[-0.92, -0.48, -0.23, 0.07], [-0.78, -0.56, -0.21, 0.05], [-0.64, -0.66, -0.2, 0.015]], { sides: 10, smooth: 3 }))
    if (c === 12) {
      // The float over it is a ball with a white belt.
      put(color('coral'), egg(-0.02, 0.98, 0.15, 0.5, 0.5, 0.5, 32)); put(color('cream'), turned([[0.47, -0.14], [0.5, -0.13], [0.515, 0], [0.5, 0.13], [0.47, 0.14]], 36, [-0.02, 0.98, 0.15])); put(metal, egg(-0.02, 1.5, 0.15, 0.1, 0.09, 0.1, 14))
    } else {
      const [body, a, b, bolt] = list; put(body.mat, puff(plate(0.78, 0.46, 0.2), 0.29, 0.15, place(body))); for (const s of [a, b]) put(s.mat, puff(plate(0.13, 0.4, 0.13), 0.06, 0.05, (x, y, z) => { const q = place(body)(x + (s === a ? -0.36 : 0.36) + y * 0.28, y, z + 0.27); return q })); put(bolt.mat, plain(bolt, 0.9))
    }
  } else if ([14, 19, 20, 23].includes(c)) hand(c)
  else if (c === 15) {
    const heart = around(56, (a) => { const s = Math.sin(a), x = 16 * s ** 3, y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a); return [x * 0.083, y * 0.083 + 0.18] })
    put(color('pink'), dome(heart, [0, 0.1], 0.42, (x, y, z) => [x, y, z + 0.02], 9)); put(color('cream'), dome(oval(-0.72, 0.72, 0.2, 0.11, 20, 0.7), [-0.72, 0.72], 0.06, (x, y, z) => [x, y, z + 0.33]))
  } else if (c === 16) {
    // A ring of light seen at a slant, with four bright beads.
    const ring = Array.from({ length: 65 }, (_, i) => { const a = i / 64 * TAU; return [1.51 * Math.cos(a) + 0.0 * Math.sin(a), 0.59 * Math.sin(a), 0.24 * Math.cos(a) - 0.73 * Math.sin(a), 0.1] })
    put(color('mint'), pipe(ring, { sides: 12, smooth: 1, ends: 0 })); for (const i of [0, 16, 32, 48]) { const [x, y, z] = ring[i]; put(color('ice'), egg(x, y, z, 0.15, 0.13, 0.15, 16)) }
  } else if ([17, 18, 24].includes(c)) {
    // The motor and its two jointed claws; the last link of each is a curved finger.
    rest((s) => s.kind !== 'sheet' || size(s)[0] > 0.3); for (const s of list) if (s.kind === 'sheet' && size(s)[0] <= 0.3) {
      const [w, h] = size(s), round = Math.abs(w - h) < 0.03, to = place(s)
      if (round) { put(s.mat, puff(oval(0, 0, w, h, 32), s.half[2], s.half[2] * 0.8, to)); continue }
      const last = s.mat.name === 'pink' || list.some((q) => q.mat.name === 'pink' && q.kind === 'sheet' && Math.hypot(...[0, 1, 2].map((k) => at(q)[k] - at(s)[k])) < 0.2 && q !== s && size(q)[0] <= 0.3)
      if (!last) { put(s.mat, puff(plate(w, h, w), s.half[2], s.half[2] * 0.7, to)); continue }
      const k = Math.sign(at(s)[0]), low = to(0, h, 0)[1] < to(0, -h, 0)[1] ? 1 : -1
      put(s.mat, puff(Array.from({ length: 42 }, (_, i) => { const t = i < 21 ? i / 20 : (41 - i) / 20, side = i < 21 ? 1 : -1, y = mix(-h, h, t) * low, thin = w * (t < 0.1 ? Math.sqrt(1 - (1 - t / 0.1) ** 2) * 0.96 + 0.04 : Math.max(0.04, 1 - 0.75 * t ** 2.2)); const bow = 0.12 * Math.sin(t * Math.PI) * k * low * (m0(s) > 0 ? 1 : -1); return [bow + side * thin, y] }), s.half[2], s.half[2] * 0.6, to))
    }
  } else if ([9, 21, 22].includes(c)) frog()
  else if (c === 11) { rest((s) => s.points?.length !== 10); const s = list.find((q) => q.points?.length === 10); put(s.mat, puff(curved(star(5, 0.36, 0.17), 0.16, 2), 0.07, 0.055, place(s))) }
  else if (c === 10) {
    // The glass dome is a real dome; the saucer is as round as it looks from here.
    const [ink, sea, glass] = list
    const bubble = (s, w, h, up) => put(s.mat, dome(around(56, (a) => [w * Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.86, h * Math.sin(a) * (Math.sin(a) < 0 ? 0.62 : 1)]), [0, 0], s.half[2] + up, place(s), 7))
    bubble(ink, 1.24, 0.96, -0.06); bubble(sea, 1.15, 0.88, -0.02); bubble(glass, 1.06, 0.8, 0.02)
    rest((s) => ![ink, sea, glass].includes(s) && !(s.mat.name === 'ink' && s.name === 'pilot'))
    for (const s of list) if (s.name === 'pilot' && s.mat.name === 'ink') { const [x, y, z] = at(s); if (s.points) put(s.mat, egg(x, y + 0.02, z, 0.34, 0.36, 0.16, 24), pipe([[x, y - 0.24, z, 0.3, 0.14], [x, y - 0.5, z, 0.44, 0.16]], { sides: 18 })); else put(s.mat, pipe([[x, y - 0.14, z, 0.04], [x, y + 0.12, z, 0.035]])) }
  } else if (c === 7) { rest((s) => s.mat.name !== 'glass'); const s = list.find((q) => q.mat.name === 'glass'); put(s.mat, puff(plate(0.46, 0.41, 0.12), 0.04, 0.03, (x, y, z) => place(s)(x, z, y))) }
  else rest()

  function m0(s) { return s.m[0] * s.m[9] - s.m[1] * s.m[8] }
  function hand() {
    const skin = color('cream'), cuff = color('amber'), gold = list.find((s) => s.mat.name === 'gold')?.mat ?? cuff
    if (c === 20) {
      // Thumb up: four fingers curled in, the thumb standing.
      put(cuff, puff(plate(0.3, 0.66, 0.16), 0.24, 0.16, (x, y, z) => [x - 1.0, y, z - 0.16]), pipe([[-0.76, -0.6, -0.1, 0.09, 0.26], [-0.76, 0.6, -0.1, 0.09, 0.26]], { sides: 14 }))
      put(skin, puff(curved([[-0.78, 0.62], [-0.4, 0.8], [0.3, 0.78], [0.72, 0.62], [0.8, 0], [0.7, -0.66], [0.2, -0.82], [-0.5, -0.78], [-0.78, -0.55]], 0.26, 3), 0.36, 0.28), pipe([[-0.36, 0.42, 0.08, 0.32], [-0.3, 0.86, 0.1, 0.27], [-0.12, 1.22, 0.12, 0.24], [0, 1.42, 0.12, 0.2]], { sides: 18, smooth: 4 }))
      for (const [y, l] of [[0.4, 1.0], [0.06, 1.06], [-0.28, 1.04], [-0.6, 0.94]]) put(skin, pipe([[0.12, y, 0.36, 0.165], [l - 0.24, y, 0.42, 0.175], [l, y - 0.01, 0.28, 0.17]], { sides: 16, smooth: 4 }))
      return
    }
    put(cuff, puff(plate(0.78, 0.25, 0.13), 0.38, 0.2, (x, y, z) => [x - 0.03, y + 1.24, z + 0.16])); put(gold, puff(plate(0.83, 0.075, 0.075), 0.42, 0.06, (x, y, z) => [x - 0.03, y + 0.98, z + 0.16]))
    const palm = curved([[-0.62, 0.96], [0, 1.0], [0.62, 0.96], [0.94, 0.6], [1.0, 0.1], [0.86, -0.3], [0, -0.36], [-0.86, -0.3], [-1.0, 0.1], [-0.94, 0.6]], 0.26, 3)
    put(skin, puff(palm, 0.38, 0.3, (x, y, z) => [x, y, z + 0.08]))
    // Each finger is one soft bar from the knuckle to the tip, a little bent at the joint.
    const open = c === 14, half = c === 23, fingers = open ? [[-0.4, -0.4, -1.38], [0.2, 0.32, -1.4], [0.74, 1.08, -1.24]] : half ? [[-0.36, -0.42, -0.86], [0.22, 0.2, -0.9], [0.74, 0.92, -0.76]] : [[-0.3, -0.24, -0.5], [0.2, 0.2, -0.56], [0.68, 0.6, -0.46]]
    const first = open ? [[-0.86, 0.36, 0.1, 0.32], [-1.16, 0.02, 0.04, 0.27], [-1.3, -0.4, 0, 0.24], [-1.22, -0.92, -0.04, 0.22], [-1.14, -1.24, -0.04, 0.2]] : half ? [[-0.8, 0.44, 0.1, 0.32], [-1.14, 0.16, 0.06, 0.27], [-1.34, -0.08, 0.04, 0.22]] : [[-0.72, 0.3, 0.12, 0.32], [-1.08, 0.02, 0.12, 0.27], [-1.3, -0.12, 0.12, 0.22]]
    put(skin, pipe(first, { sides: 18, smooth: 4 }))
    const more = open ? fingers : [[-0.78, half ? -0.98 : -0.66, half ? -0.72 : -0.42], ...fingers]
    for (const [x, to, y] of more) put(skin, pipe(open || half ? [[x, -0.02, 0.14, 0.27], [mix(x, to, 0.45), mix(-0.1, y, 0.5), 0.2, 0.245], [to, y, 0.08, 0.215]] : [[x, 0.06, 0.24, 0.26], [mix(x, to, 0.6), -0.3, 0.36, 0.255], [to, y, 0.22, 0.23]], { sides: 18, smooth: 4 }))
  }
  function frog() {
    const leaf = color('leaf'), lime = list.find((s) => s.name === 'frog' && s.mat.name === 'lime').mat, cream = list.find((s) => s.name === 'frog' && s.mat.name === 'cream').mat, ink = color('ink'), pink = color('pink')
    rest((s) => s.name === 'perch')
    // Sitting on the rod: a round back, a wide head, eyes on top, long folded legs.
    put(leaf, egg(-0.02, -0.26, 0, 0.86, 0.5, 0.52, 28)); put(lime, egg(0.58, 0.12, 0.14, 0.96, 0.68, 0.6, 34)); put(cream, egg(0.62, -0.36, 0.36, 0.76, 0.3, 0.4, 28))
    const face = (x, y) => 0.14 + 0.6 * Math.sqrt(Math.max(0, 1 - ((x - 0.58) / 0.96) ** 2 - ((y - 0.12) / 0.68) ** 2))
    for (const [x, z] of [[0.2, 0.34], [0.96, 0.42]]) { put(lime, egg(x, 0.72, z, 0.35, 0.34, 0.3, 24)); put(cream, egg(x, 0.74, z + 0.12, 0.25, 0.26, 0.22, 22)); put(ink, egg(x + 0.03, 0.73, z + 0.29, 0.12, 0.17, 0.07, 18)); put(color('ice'), egg(x + 0.07, 0.81, z + 0.36, 0.05, 0.055, 0.02, 10)) }
    // Hind leg: thigh, shin and a foot with three toes.
    put(leaf, egg(-0.38, -0.34, 0.3, 0.36, 0.37, 0.24, 24), pipe([[-0.5, -0.52, 0.4, 0.13], [-0.2, -0.62, 0.48, 0.11]], { sides: 12 }), pipe([[0.66, -0.4, 0.5, 0.13], [0.76, -0.62, 0.6, 0.11]], { sides: 12 })); put(lime, egg(-0.39, -0.35, 0.42, 0.23, 0.24, 0.16, 20))
    for (const [x, z] of [[-0.16, 0.54], [0.74, 0.66]]) for (const k of [-1, 0, 1]) put(lime, pipe([[x, -0.68, z, 0.085], [x + k * 0.13, -0.8, z + 0.06, 0.07], [x + k * 0.17, -0.86, z + 0.06, 0.085]], { sides: 10 }))
    put(pink, dome(oval(0.02, -0.08, 0.11, 0.075, 20), [0.02, -0.08], 0.02, (x, y, z) => [x, y, face(x, y) + 0.01 + z]))
    if (c === 21) put(ink, pipe(Array.from({ length: 11 }, (_, i) => { const a = Math.PI * (1.08 + 0.84 * i / 10), x = 0.74 + 0.5 * Math.cos(a), y = 0.12 + 0.2 * Math.sin(a); return [x, y, face(x, y) + 0.008, 0.035] }), { sides: 8, smooth: 1 }))
    else {
      const h = c === 9 ? 0.21 : 0.13, y0 = c === 9 ? -0.06 : -0.03
      put(ink, dome(around(40, (a) => [0.76 + 0.46 * Math.cos(a), y0 + h * Math.sin(a) * (Math.sin(a) > 0 ? 0.7 : 1.15)]), [0.76, y0], 0.03, (x, y, z) => [x, y, face(x, y) + 0.015 + z], 5, false))
      put(pink, c === 9 ? pipe([[0.72, -0.12, face(0.72, -0.12), 0.1, 0.05], [1.05, -0.12, 0.76, 0.12, 0.05], [1.34, -0.2, 0.84, 0.12, 0.055], [1.5, -0.36, 0.86, 0.13, 0.07], [1.52, -0.52, 0.86, 0.13, 0.09]], { sides: 14, smooth: 4 }) : dome(oval(0.8, y0 - 0.06, 0.28, 0.065, 28), [0.8, y0 - 0.06], 0.02, (x, y, z) => [x, y, face(x, y) + 0.045 + z], 4, false))
    }
  }
  return out
}
