// Parts of buildings and rooms in their real shapes: windows, doors, columns, counters, shelves,
// boards. Each stands round x = z = 0 and faces +z unless it says otherwise. Pure numbers.
import { bar as tube, pebble as egg, spun as turned } from './itemShapes'
import { shade, type Piece } from './peopleShapes'
import { cutData, placed, ringData, roundedRect, slabData } from './roundShapes'
import { sheetData } from './sceneryShapes'

const both = (make: (side: 1 | -1) => Piece[]) => [...make(-1), ...make(1)]
const count = (n: number, make: (i: number) => Piece[]) => Array.from({ length: n }, (_, i) => make(i)).flat()
const pole = (hex: string, a: readonly [number, number, number], b: readonly [number, number, number], r: number, sides = 7): Piece => tube(hex, [[...a, r], [...b, r]], { sides, ends: 0.3 })

type Outline = Parameters<typeof cutData>[0]
/** A panel facing +z, its middle or foot at (x, y), and the same lying on the ground. */
export const panel = (hex: string, outline: Outline, x: number, y: number, z: number, thick: number, turn: readonly [number, number, number] = [0, 0, 0], rim?: number): Piece => ({ hex, shape: placed(cutData(outline, thick, rim), x, y, z, turn) })
export const layer = (hex: string, outline: Outline, x: number, y: number, z: number, thick: number, yaw = 0): Piece => ({ hex, shape: placed(slabData(outline, thick), x, y, z, [0, yaw, 0]) })
export const coin = (r: number, sides = 14): Outline => Array.from({ length: sides }, (_, i) => [Math.cos(i / sides * Math.PI * 2) * r, Math.sin(i / sides * Math.PI * 2) * r] as const)

/** A moulded foot for a column: a square plinth would be a box, this one is turned. */
export const columnFoot = (hex: string, r: number, h: number): Piece => turned(hex, [[0, 0], [r, 0], [r, h * 0.3], [r * 0.9, h * 0.38], [r * 0.98, h * 0.55], [r * 0.9, h * 0.72], [r * 0.72, h * 0.8], [r * 0.68, h], [0, h]], 0, 0, 0, 16)
export const columnHead = (hex: string, r: number, h: number): Piece => turned(hex, [[0, 0], [r * 0.62, 0], [r * 0.66, h * 0.2], [r * 0.6, h * 0.3], [r * 0.8, h * 0.6], [r, h * 0.72], [r, h], [0, h]], 0, 0, 0, 16)
/** Two louvred shutters in a frame, facing +z round (0, 0, 0). */
export const shutters = (frame: string, leaf: string, slat: string, w: number, h: number): Piece[] => [
  panel(frame, roundedRect(w + 0.18, h + 0.18, 0.05, 2), 0, 0, 0, 0.09), panel(frame, roundedRect(w + 0.32, 0.1, 0.04, 2), 0, -h / 2 - 0.12, 0.05, 0.16),
  ...both((s) => [
    panel(leaf, roundedRect(w / 2 - 0.02, h, 0.03, 2), s * w / 4, 0, 0.055, 0.07),
    ...Array.from({ length: Math.max(3, Math.round(h / 0.2)) }, (_, i, all = Math.max(3, Math.round(h / 0.2))) => panel(slat, roundedRect(w / 2 - 0.14, h / all * 0.52, 0.03, 1), s * w / 4, h * ((i + 0.5) / all - 0.5) * 0.9, 0.1, 0.035, [0.35, 0, 0], 0.01)),
  ]),
]

/** A window round (0, 0, 0): a moulded frame, a cross of bars, a sill below and a hood above. The glass goes behind, at z = 0.03. */
export const sash = (w: number, h: number, frame: string, trim: string, bars = 2): Piece[] => [
  ...both((s) => [tube(frame, [[s * (w / 2 + 0.05), -h / 2 - 0.05, 0.05, 0.06, 0.07], [s * (w / 2 + 0.05), h / 2 + 0.05, 0.05, 0.06, 0.07]], { sides: 8, square: 4, ends: 0 }), tube(frame, [[-w / 2 - 0.1, s * (h / 2 + 0.05), 0.05, 0.07, 0.06], [w / 2 + 0.1, s * (h / 2 + 0.05), 0.05, 0.07, 0.06]], { sides: 8, square: 4, ends: 0.1 })]),
  ...count(bars - 1, (i) => [pole(frame, [w * ((i + 1) / bars - 0.5), -h / 2, 0.06], [w * ((i + 1) / bars - 0.5), h / 2, 0.06], 0.022, 6)]), pole(frame, [-w / 2, h * 0.16, 0.06], [w / 2, h * 0.16, 0.06], 0.022, 6),
  tube(trim, [[-w / 2 - 0.2, -h / 2 - 0.15, 0.1, 0.13, 0.05], [w / 2 + 0.2, -h / 2 - 0.15, 0.1, 0.13, 0.05]], { sides: 10, square: 4, ends: 0.25 }),
  ...both((s) => [tube(trim, [[s * w * 0.36, -h / 2 - 0.2, 0.07, 0.05, 0.05], [s * w * 0.36, -h / 2 - 0.34, 0.03, 0.03, 0.03]], { sides: 7 })]),
  tube(trim, [[-w / 2 - 0.2, h / 2 + 0.13, 0.08, 0.1, 0.05], [0, h / 2 + 0.23, 0.08, 0.1, 0.06], [w / 2 + 0.2, h / 2 + 0.13, 0.08, 0.1, 0.05]], { sides: 9, ends: 0.3 }),
]
export const pane = (hex: string, w: number, h: number): Piece => panel(hex, roundedRect(w, h, 0.03, 1), 0, 0, 0.03, 0.03)
/** A panelled door leaf w wide and h high, its foot at y = 0, a round handle on side `s`. */
export const doorLeaf = (w: number, h: number, wood: string, brass: string, s: 1 | -1 = 1): Piece[] => [
  panel(wood, roundedRect(w, h, 0.03, 2), 0, h / 2, 0, 0.07), ...[[0.27, 0.36], [0.72, 0.4]].flatMap(([y, k]) => [panel(shade(wood, 1.12), roundedRect(w * 0.72, h * k, 0.06), 0, h * y, 0.04, 0.045)]),
  egg(brass, s * w * 0.4, h * 0.48, 0.09, 0.075, 0.075, 0.075, undefined, 10), panel(brass, coin(0.055, 12), s * w * 0.4, h * 0.48, 0.04, 0.03),
]
/** A shop counter w long: a kicked-in foot, raised panels front and back, a top with a worn edge. */
export const counter = (w: number, h: number, d: number, body: string, top: string): Piece[] => {
  const n = Math.max(2, Math.round(w / 0.8))
  return [
    layer(shade(body, 0.7), roundedRect(w - 0.16, d - 0.16, 0.05, 2), 0, 0.06, 0, 0.12), layer(body, roundedRect(w - 0.06, d - 0.06, 0.07), 0, 0.08 + (h - 0.16) / 2, 0, h - 0.16), layer(top, roundedRect(w + 0.08, d + 0.1, 0.1), 0, h - 0.04, 0, 0.09),
    ...count(n, (i) => both((s) => [panel(shade(body, 1.13), roundedRect((w - 0.2) / n - 0.1, h * 0.6, 0.06), (w - 0.2) * ((i + 0.5) / n - 0.5) * s, h * 0.48, s * (d / 2 - 0.03), 0.05, [0, s > 0 ? 0 : Math.PI, 0])])),
  ]
}
/** A tabletop at height h with worn corners. */
export const tableTop = (w: number, d: number, h: number, hex: string, round = 0.18): Piece[] => [layer(hex, roundedRect(w, d, round, 4), 0, h, 0, 0.08), layer(shade(hex, 0.82), roundedRect(w - 0.16, d - 0.16, round, 3), 0, h - 0.07, 0, 0.07)]
/** A bench: a rounded plank on turned legs. */
export const plankBench = (w: number, h: number, d: number, hex: string, leg: string): Piece[] => [
  tube(hex, [[-w / 2, h, 0, d / 2, 0.045], [w / 2, h, 0, d / 2, 0.045]], { sides: 12, square: 4, ends: 0.2 }),
  ...both((s) => [...both((t) => [tube(leg, [[s * (w / 2 - 0.35), h - 0.03, t * d * 0.28, 0.045], [s * (w / 2 - 0.28), 0, t * d * 0.42, 0.035]], { sides: 8, ends: 0.2 })])]), pole(leg, [-w / 2 + 0.31, h * 0.4, 0], [w / 2 - 0.31, h * 0.4, 0], 0.025),
]
export const turnedLeg = (hex: string, h: number, r = 0.075): Piece => turned(hex, [[0, 0], [r * 0.6, 0], [r * 0.8, h * 0.06], [r * 0.5, h * 0.12], [r * 0.9, h * 0.42], [r, h * 0.62], [r * 0.6, h * 0.72], [r, h * 0.78], [r, h], [0, h]], 0, 0, 0, 12)
/** A bookcase w wide, h high, d deep: sides, a bowed cornice, shelves and books that lean on one another. */
export const bookcase = (w: number, h: number, d: number, body: string, shelf: string, books: readonly string[], rows = 4): Piece[] => [
  panel(shade(body, 0.75), roundedRect(w - 0.06, h - 0.1, 0.04, 2), 0, h / 2, -d / 2 + 0.03, 0.05), ...both((s) => [tube(body, [[s * (w / 2 - 0.04), 0, 0, 0.045, d / 2], [s * (w / 2 - 0.04), h, 0, 0.045, d / 2]], { sides: 10, square: 5, ends: 0 })]),
  tube(body, [[-w / 2 - 0.06, h, 0.02, d / 2 + 0.06, 0.055], [w / 2 + 0.06, h, 0.02, d / 2 + 0.06, 0.055]], { sides: 12, square: 4, ends: 0.2 }), tube(body, [[-w / 2 + 0.02, 0.09, 0.0, d / 2, 0.09], [w / 2 - 0.02, 0.09, 0.0, d / 2, 0.09]], { sides: 10, square: 5, ends: 0 }),
  ...count(rows, (r) => {
    const y = 0.4 + r * (h - 0.5) / rows, pieces: Piece[] = [tube(shelf, [[-w / 2 + 0.06, y, 0.01, d / 2 - 0.02, 0.028], [w / 2 - 0.06, y, 0.01, d / 2 - 0.02, 0.028]], { sides: 10, square: 5, ends: 0 })]
    for (let x = -w / 2 + 0.16, i = r * 3; x < w / 2 - 0.2; i++) {
      // Now and then a gap with a small pot, and a book leaning into it.
      if (i % 9 === 7) { pieces.push(turned(books[i % books.length], [[0, 0], [0.06, 0], [0.09, 0.08], [0.06, 0.17], [0.07, 0.2], [0, 0.18]], x + 0.1, y + 0.028, 0.02, 12)); x += 0.27; continue }
      const thick = 0.055 + i * 7 % 4 * 0.013, tall = 0.24 + i * 5 % 4 * 0.03, lean = i % 9 === 6 ? -0.2 : 0
      pieces.push({ hex: books[i % books.length], shape: placed(cutData(roundedRect(thick, tall, 0.018, 2), 0.2, 0.012), x + thick / 2 + (lean ? 0.03 : 0), y + 0.03 + tall / 2, d / 2 - 0.14, [0, 0, lean]) })
      if (i % 3 === 0) pieces.push(panel('#f2e6cf', roundedRect(thick * 0.6, 0.05, 0.012, 1), x + thick / 2, y + 0.03 + tall * 0.68, d / 2 - 0.035, 0.012))
      x += thick + 0.008 + (lean ? 0.06 : 0)
    }
    return pieces
  }),
]
/** A notice board w by h: a round frame, a cork face, sheets that curl at one corner. */
export const noticeBoard = (w: number, h: number, frame: string, face: string, notes: readonly string[] = [], noteW = 0.5, noteH = 0.4): Piece[] => [
  panel(face, roundedRect(w - 0.06, h - 0.06, 0.05, 2), 0, 0, 0, 0.05), panel(shade(frame, 0.85), roundedRect(w, h, 0.07, 2), 0, 0, -0.03, 0.05),
  ...both((s) => [tube(frame, [[-w / 2, s * h / 2, 0.02, 0.045], [w / 2, s * h / 2, 0.02, 0.045]], { sides: 9, ends: 0.5 }), tube(frame, [[s * w / 2, -h / 2, 0.02, 0.045], [s * w / 2, h / 2, 0.02, 0.045]], { sides: 9, ends: 0.5 })]),
  ...notes.flatMap((hex, i) => { const x = (i - (notes.length - 1) / 2) * (noteW + 0.16), y = 0.05 * (i % 2 ? -1 : 1); return [{ hex, shape: sheetData((u, v) => [x + (u - 0.5) * noteW, y + (0.5 - v) * noteH, 0.04 + 0.09 * Math.max(0, u + v - 1.3) ** 1.5], 6, 6, 0.012) }, ...count(3, (k) => [pole(shade(hex, 0.7), [x - noteW * 0.36, y + noteH * (0.24 - k * 0.2), 0.045], [x + noteW * (0.25 - k * 0.12), y + noteH * (0.24 - k * 0.2), 0.045], 0.013, 6)])] }),
]
/** A balcony w long on small brackets: a rounded layer, turned balusters and a handrail. Its wall is z = 0, the floor's top y = 0. */
export const balcony = (w: number, d: number, stone: string, iron: string, high = 0.72): Piece[] => [
  layer(stone, roundedRect(w, d, 0.16, 4), 0, -0.07, d / 2, 0.14),
  ...count(Math.round(w / 2.4) + 1, (i) => { const x = (i / Math.round(w / 2.4) - 0.5) * (w - 0.6); return [tube(stone, [[x, -0.14, d * 0.72, 0.07, 0.03], [x, -0.24, d * 0.32, 0.07, 0.09], [x, -0.5, 0.05, 0.06, 0.06]], { sides: 8 })] }),
  tube(iron, [[-w / 2 + 0.08, high, 0, 0.035], [-w / 2 + 0.08, high, d - 0.16, 0.035], [-w / 2 + 0.16, high, d - 0.08, 0.035], [w / 2 - 0.16, high, d - 0.08, 0.035], [w / 2 - 0.08, high, d - 0.16, 0.035], [w / 2 - 0.08, high, 0, 0.035]], { sides: 8, smooth: 1, ends: 0 }),
  ...count(Math.round(w / 0.42), (i) => [turned(iron, [[0, 0], [0.034, 0], [0.018, 0.05], [0.036, 0.22], [0.016, 0.42], [0.026, high - 0.03], [0, high - 0.03]], (i / (Math.round(w / 0.42) - 1) - 0.5) * (w - 0.3), 0, d - 0.08, 7)]),
]
/** A round column h high with a moulded foot and head. */
export const column = (r: number, h: number, shaft: string, trim: string): Piece[] => [
  columnFoot(trim, r * 1.75, r * 2.4), turned(shaft, [[0, 0], [r * 1.05, 0], [r * 1.08, (h - r * 4) * 0.35], [r * 0.9, h - r * 4], [0, h - r * 4]], 0, r * 2.2, 0, 18), ...[columnHead(trim, r * 1.7, r * 2)].map(({ hex, shape }) => ({ hex, shape: placed(shape, 0, h - r * 2, 0) })),
]
/** A cash till: a sloped body with keys, a drawer and a small screen. */
export const till = (body: string, screen: string): Piece[] => [
  layer(body, roundedRect(0.42, 0.36, 0.05), 0, 0.05, 0, 0.1), tube(body, [[-0.19, 0.13, -0.02, 0.13, 0.05], [0.19, 0.13, -0.02, 0.13, 0.05]], { sides: 10, square: 3, ends: 0.1 }), pole(shade(body, 1.4), [-0.05, 0.05, 0.19], [0.05, 0.05, 0.19], 0.012),
  ...count(12, (i) => [egg('#f2e6cf', -0.13 + i % 4 * 0.055, 0.185, -0.07 + Math.floor(i / 4) * 0.05, 0.036, 0.02, 0.032, undefined, 6)]), pole(body, [0.08, 0.15, -0.08], [0.08, 0.28, -0.1], 0.018), panel(body, roundedRect(0.28, 0.19, 0.03), 0.06, 0.34, -0.09, 0.04, [-0.2, 0, 0]), panel(screen, roundedRect(0.23, 0.14, 0.02), 0.06, 0.34, -0.066, 0.02, [-0.2, 0, 0]),
]
/** A wall gutter pipe h high with its brackets. */
export const downpipe = (h: number, hex: string): Piece[] => [tube(hex, [[0, h, 0.02, 0.05], [0, h - 0.18, 0.12, 0.05], [0, 0.2, 0.12, 0.05], [0, 0.06, 0.26, 0.05]], { sides: 9, smooth: 2, ends: 0 }), turned(hex, [[0, 0], [0.06, 0], [0.14, 0.16], [0.15, 0.2], [0, 0.2]], 0, h - 0.06, 0.04, 12), ...count(3, (i) => [{ hex, shape: placed(ringData(0.062, 0.014, 10), 0, h * (0.25 + i * 0.25), 0.12) }])]
/** The moulding along the top of a wall: `w` long along x. */
export const cornice = (w: number, hex: string, deep = 0.2, high = 0.22): Piece => tube(hex, [[-w / 2, 0, 0, deep, high / 2], [w / 2, 0, 0, deep, high / 2]], { sides: 12, square: 3, ends: 0.2 })
