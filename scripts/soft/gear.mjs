// The nineteen rods and tools of the fishing game in their true shapes. The Forma source gives plates cut
// to eight corners and boxes; here a plate as wide as it is high is a round disc, any other plate has
// round corners, a long box is a bar with round ends. What needs more than that is drawn by hand.
import { around, curved, dome, egg, facing, hoop, horseshoe, oval, pipe, puff, sheet, turned } from './sea.mjs'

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
  } else if (c >= 39 && c <= 43) {
    // Hover Carpet (id 8): Aladdin magic carpet silhouette & palette, smooth two-sided woven cloth.
    // 39 = icon (3/4, right nose lifted, mid sag, 4 golden tassels)
    // 40 = flat/wave (~96x48px, centered (0,0), S-wave ends ±7px, no duplicate tassels)
    // 41 = scoop (deep U ~22px, higher rear edge, lower front edge for clear fish framing)
    // 42 = roll (1.25-turn roll exposing dark inner core + trailing curled tail)
    // 43 = flying fringe (single golden tassel ~18x10 ratio, knot anchored at top neck)
    const pick = (n) => (list.find((s) => s.mat.name === n) ?? list[0]).mat
    const blue = pick('carpetBlue'), indigo = pick('carpetIndigo'), wine = pick('carpetWine')
    const gold = pick('gold'), cream = pick('cream'), ink = pick('ink'), navy = pick('navy')

    // Shared parametric carpet surface in normalized (u, v) in [-1, 1] x [-1, 1].
    // Keeps every motif (border, indigo band, wine corners, genie lamp, swirls) locked across poses!
    const carpetSurf = (pose) => (u, v, zOff = 0) => {
      if (pose === 39) {
        // 3/4 view: right nose lifted, gentle center sag, slight perspective taper toward rear (+v)
        const persp = 1 - 0.14 * (v + 1) * 0.5
        const x = u * 1.48 * persp + v * 0.14
        const sag = -0.22 * (1 - u * u) * (1 - 0.35 * v)
        const noseLift = 0.28 * Math.max(0, u) ** 1.35 + 0.08 * u
        const tailLift = 0.12 * Math.max(0, -u) ** 1.4
        const y = v * 0.52 + sag + noseLift + tailLift
        const z = 0.08 * Math.sin(u * 1.4) + 0.05 * v + zOff
        return [x, y, z]
      }
      if (pose === 40) {
        // Flat / S-wave: ~96x48px (3.0 x 1.5 units), centered (0,0), ends ±7px (±0.22u) out of phase
        const x = u * 1.50
        const wave = 0.22 * Math.sin(u * Math.PI * 0.5)
        const bow = -0.08 * (1 - u * u)
        const y = v * 0.54 + wave + bow
        const z = 0.09 * Math.sin(u * Math.PI * 0.5) + zOff
        return [x, y, z]
      }
      // 41 = Scoop: deep U (~22px = 0.69u), higher rear edge (+v), lower front edge (-v)
      const uAbs = Math.abs(u)
      const x = u * 1.52
      const uCurve = 0.69 * (uAbs ** 1.85) - 0.44
      const edgeHeight = v > 0 ? v * 0.48 : v * 0.26
      const y = uCurve + edgeHeight
      const z = -0.14 * (1 - u * u) * (1 - v) + 0.12 * v + zOff
      return [x, y, z]
    }

    const mappedSheet = (surf, pts2d, center, thick, layerZ, rows = 4, both = true) =>
      dome(pts2d, center, thick, (x, y, z) => surf(x, y, layerZ + z), rows, both)

    // Reusable rounded tassel helper (knot at (0,0,0), hangs along -Y)
    const addTassel = (x, y, z, angleDeg, sc = 1) => {
      const a = angleDeg * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a)
      const rot = (px, py, pz) => [x + (px * ca - py * sa) * sc, y + (px * sa + py * ca) * sc, z + pz * sc]
      put(gold, egg(...rot(0, 0, 0), 0.11 * sc, 0.11 * sc, 0.10 * sc, 12))
      put(cream, pipe([rot(-0.08, -0.09, 0), rot(0.08, -0.09, 0)].map((p) => [...p, 0.065 * sc]), { sides: 10 }))
      put(gold,
        pipe([[...rot(-0.03, -0.10, 0), 0.05 * sc], [...rot(-0.14, -0.27, 0), 0.048 * sc], [...rot(-0.22, -0.41, 0), 0.058 * sc]], { sides: 8, smooth: 2 }),
        pipe([[...rot(0, -0.11, 0), 0.052 * sc], [...rot(0, -0.30, 0), 0.052 * sc], [...rot(0, -0.45, 0), 0.062 * sc]], { sides: 8, smooth: 2 }),
        pipe([[...rot(0.03, -0.10, 0), 0.05 * sc], [...rot(0.14, -0.27, 0), 0.048 * sc], [...rot(0.22, -0.41, 0), 0.058 * sc]], { sides: 8, smooth: 2 }),
      )
    }

    if (c === 39 || c === 40 || c === 41) {
      const surf = carpetSurf(c)
      const rect = (u0, v0) => curved([[-u0, -v0], [u0, -v0], [u0, v0], [-u0, v0]], 0.14, 2)
      // Base layers with crisp z separation to eliminate z-fighting on mobile WebGL
      put(ink, mappedSheet(surf, rect(1.00, 1.00), [0, 0], 0.04, -0.045, 3, true))
      put(navy, mappedSheet(surf, rect(0.95, 0.94), [0, 0], 0.03, -0.072, 3, false))
      put(gold, mappedSheet(surf, rect(0.94, 0.92), [0, 0], 0.032, 0.018, 3, true))
      put(indigo, mappedSheet(surf, rect(0.83, 0.78), [0, 0], 0.026, 0.052, 3, false))
      put(blue, mappedSheet(surf, rect(0.71, 0.62), [0, 0], 0.024, 0.086, 3, false))

      // Rounded golden edge trim ropes along all 4 sides for crisp soft cloth silhouette
      const rimPts = (u0, v0, n = 12) => [
        Array.from({ length: n + 1 }, (_, i) => [...surf(-u0 + 2 * u0 * i / n, -v0, 0.046), 0.058]),
        Array.from({ length: n + 1 }, (_, i) => [...surf(-u0 + 2 * u0 * i / n, v0, 0.046), 0.058]),
        Array.from({ length: 7 }, (_, i) => [...surf(-u0, -v0 + 2 * v0 * i / 6, 0.046), 0.052]),
        Array.from({ length: 7 }, (_, i) => [...surf(u0, -v0 + 2 * v0 * i / 6, 0.046), 0.052]),
      ]
      for (const pts of rimPts(0.95, 0.93)) put(gold, pipe(pts, { sides: 8, smooth: 1 }))

      // 4 deep burgundy/wine corner triangles (slightly pulled back so swirls have crisp breathing room)
      const triCorner = (sx, sy) => curved([
        [sx * 0.70, sy * 0.61],
        [sx * 0.46, sy * 0.61],
        [sx * 0.70, sy * 0.24],
      ], 0.10, 2)
      put(wine,
        mappedSheet(surf, triCorner(-1, -1), [-0.62, -0.49], 0.016, 0.114, 2, false),
        mappedSheet(surf, triCorner(1, -1), [0.62, -0.49], 0.016, 0.114, 2, false),
        mappedSheet(surf, triCorner(-1, 1), [-0.62, 0.49], 0.016, 0.114, 2, false),
        mappedSheet(surf, triCorner(1, 1), [0.62, 0.49], 0.016, 0.114, 2, false),
      )

      // Center classic golden genie lamp (tall rounded belly, pedestal, lid knob, separated left handle loop, upward right spout)
      // Locked in UV space so cells 39, 40, 41 stay perfectly synchronized.
      const lampBelly = oval(0.01, -0.02, 0.19, 0.21, 24)
      put(gold, mappedSheet(surf, lampBelly, [0.01, -0.02], 0.028, 0.130, 3, false))
      // Pedestal stem + flared base
      const lampFoot = curved([[-0.13, -0.34], [0.15, -0.34], [0.07, -0.22], [0.06, -0.16], [-0.04, -0.16], [-0.05, -0.22]], 0.12, 2)
      put(gold, mappedSheet(surf, lampFoot, [0.01, -0.25], 0.024, 0.130, 2, false))
      // Lid collar + top finial knob
      const lampLid = curved([[-0.10, 0.16], [0.12, 0.16], [0.08, 0.26], [-0.06, 0.26]], 0.14, 2)
      put(gold, mappedSheet(surf, lampLid, [0.01, 0.21], 0.024, 0.132, 2, false))
      put(gold, mappedSheet(surf, oval(0.01, 0.33, 0.055, 0.065, 14), [0.01, 0.33], 0.024, 0.134, 2, false))
      // Clearly separated left curved handle loop (wide open dark-blue gap inside)
      const handlePts = [
        [-0.14, 0.14], [-0.26, 0.20], [-0.36, 0.10], [-0.35, -0.06], [-0.25, -0.15], [-0.14, -0.09],
      ]
      put(gold, pipe(handlePts.map(([u, v]) => [...surf(u, v, 0.136), 0.036]), { sides: 8, smooth: 2 }))
      // Distinct upward-curved right spout
      const spoutPts = [
        [0.14, -0.03, 0.064], [0.25, 0.02, 0.052], [0.33, 0.15, 0.038], [0.40, 0.28, 0.030],
      ]
      put(gold, pipe(spoutPts.map(([u, v, r]) => [...surf(u, v, 0.136), r]), { sides: 8, smooth: 2 }))

      // Two symmetric open scroll swirls with wide dark-blue negative space inside
      for (const sx of [-1, 1]) {
        const sPts = [
          [sx * 0.45, -0.22],
          [sx * 0.59, -0.20],
          [sx * 0.64, -0.02],
          [sx * 0.60, 0.17],
          [sx * 0.49, 0.22],
          [sx * 0.42, 0.12],
          [sx * 0.45, 0.00],
        ]
        put(gold, pipe(sPts.map(([u, v]) => [...surf(u, v, 0.134), 0.030]), { sides: 8, smooth: 2 }))
      }

      // Only the static icon (cell 39) carries all 4 golden tassels; cell 40 relies on runtime fringe (cell 43)
      if (c === 39) {
        const corners = [
          [-1, -1, -28], [1, -1, 28], [-1, 1, -145], [1, 1, 145],
        ]
        for (const [su, sv, ang] of corners) {
          const [cx_, cy_, cz_] = surf(su * 1.02, sv * 1.00, 0.02)
          addTassel(cx_, cy_, cz_, ang, 0.72)
        }
      }
    } else if (c === 42) {
      // Cell 42: Rolled carpet (1.25-turn open spiral exposing dark hollow core, gold spiral trim, smooth draped tail)
      // Tilted so the right circular end faces slightly toward the +Z camera even in the straight-on atlas view.
      const halfLen = 1.02
      const yaw = -0.56, pitch = 0.22
      const cy_ = Math.cos(yaw), sy_ = Math.sin(yaw)
      const cp_ = Math.cos(pitch), sp_ = Math.sin(pitch)
      const rollXf = (lx, ly, lz) => {
        const rx = lx * cy_ + lz * sy_
        const rz0 = -lx * sy_ + lz * cy_
        const ry = ly * cp_ - rz0 * sp_
        const rz = ly * sp_ + rz0 * cp_
        return [rx, ry + 0.16, rz]
      }
      const rollDir = (dx, dy, dz) => {
        const rx = dx * cy_ + dz * sy_
        const rz0 = -dx * sy_ + dz * cy_
        return [rx, dy * cp_ - rz0 * sp_, dy * sp_ + rz0 * cp_]
      }
      // Cross-section curve in (ly, lz): 1.25-turn Archimedean spiral + C1-continuous unrolled tail
      const curvePts = (s) => {
        if (s <= 1) {
          const r = mix(0.20, 0.58, s)
          // Spiral winds inward-to-outward and ends cleanly at the exact bottom (a = -PI/2)
          const a = (1 - s) * TAU * 1.25 - Math.PI * 0.5
          return [r * Math.sin(a), r * Math.cos(a)]
        }
        // Unrolls smoothly forward (+Z) from the bottom tangent of the roll, with gentle droop
        const u = (s - 1) / 0.35
        return [-0.58 - 0.14 * u * u, 0.56 * u]
      }
      const thick = 0.085
      const curveNrm = (s) => {
        const e = 0.004
        const [y0, z0] = curvePts(Math.max(0, s - e))
        const [y1, z1] = curvePts(Math.min(1.35, s + e))
        const dy = y1 - y0, dz = z1 - z0
        const l = Math.hypot(dy, dz) || 1
        // Outward normal (rotated +90 deg in (z,y) plane)
        return [dz / l, -dy / l]
      }
      // Main spiral carpet cloth (outer + inner faces, deep blue body)
      const steps = 40
      const strip = (sMin, sMax, off, sideSign, mat, x0 = -halfLen, x1 = halfLen) => {
        const srf = sheet((u, v) => {
          const s = mix(sMin, sMax, u)
          const [cy0, cz0] = curvePts(s)
          const [ny, nz] = curveNrm(s)
          const lx = mix(x0, x1, v)
          return rollXf(lx, cy0 + ny * off, cz0 + nz * off)
        }, steps, 2, (u) => {
          const s = mix(sMin, sMax, u)
          const [ny, nz] = curveNrm(s)
          return rollDir(0, ny * sideSign, nz * sideSign)
        })
        put(mat, srf)
      }
      // Outer blue wall & inner navy lining
      strip(0, 1.35, thick * 0.5, 1, blue)
      strip(0, 1.35, -thick * 0.5, -1, navy)
      // Indigo side bands near both roll ends
      strip(0, 1.35, thick * 0.56, 1, indigo, -halfLen + 0.10, -halfLen + 0.30)
      strip(0, 1.35, thick * 0.56, 1, indigo, halfLen - 0.30, halfLen - 0.10)
      // Gold spiral border trim on BOTH ends (unmistakably reads as 1.25-turn spiral around dark core!)
      const edgePts = (xPos, rPad = 0.0) => Array.from({ length: 34 }, (_, i) => {
        const s = (i / 33) * 1.35
        const [cy0, cz0] = curvePts(s)
        const [ny, nz] = curveNrm(s)
        return [...rollXf(xPos, cy0 + ny * rPad, cz0 + nz * rPad), 0.056]
      })
      put(gold,
        pipe(edgePts(halfLen, 0.015), { sides: 10, smooth: 1 }),
        pipe(edgePts(-halfLen, 0.015), { sides: 10, smooth: 1 }),
      )
      // Gold tip rim along the bottom edge of the draped tail
      const tailEndPts = Array.from({ length: 9 }, (_, i) => {
        const lx = mix(-halfLen, halfLen, i / 8)
        const [cy0, cz0] = curvePts(1.35)
        return [...rollXf(lx, cy0, cz0), 0.058]
      })
      put(gold, pipe(tailEndPts, { sides: 8, smooth: 1 }))
      // Gold center stripe wrapping around the outer turn of the roll body
      put(gold, pipe(Array.from({ length: 13 }, (_, i) => {
        const s = mix(0.28, 0.88, i / 12)
        const [cy0, cz0] = curvePts(s)
        const [ny, nz] = curveNrm(s)
        return [...rollXf(0, cy0 + ny * (thick * 0.62), cz0 + nz * (thick * 0.62)), 0.036]
      }), { sides: 8, smooth: 1 }))
      // Dark recessed inner hollow core cylinder inside the spiral (no yellow cap!)
      put(ink, pipe([
        [...rollXf(-halfLen * 0.86, 0, 0), 0.17],
        [...rollXf(halfLen * 0.86, 0, 0), 0.17],
      ], { sides: 16 }))
      // Slightly deeper dark opening disc on the camera-facing right end
      put(ink, dome(oval(0, 0, 0.175, 0.175, 16), [0, 0], 0.02, (y, z, x) => rollXf(halfLen * 0.90 + x, y, z), 2, false))
    } else {
      // Cell 43: Flying Fringe — single golden tassel ~18x10 ratio, knot anchored at top neck (0, 0.65, 0)
      put(gold, egg(0, 0.66, 0, 0.20, 0.19, 0.18, 16))
      put(cream, pipe([[-0.18, 0.42, 0, 0.11], [0.18, 0.42, 0, 0.11]], { sides: 14 }))
      put(gold,
        pipe([[-0.08, 0.36, 0, 0.11], [-0.28, -0.02, 0, 0.12], [-0.46, -0.44, 0, 0.135]], { sides: 12, smooth: 3 }),
        pipe([[0, 0.36, 0, 0.115], [0, -0.06, 0, 0.125], [0, -0.52, 0, 0.145]], { sides: 12, smooth: 3 }),
        pipe([[0.08, 0.36, 0, 0.11], [0.28, -0.02, 0, 0.12], [0.46, -0.44, 0, 0.135]], { sides: 12, smooth: 3 }),
      )
    }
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
