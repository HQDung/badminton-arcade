// The people of the club and the city, in one build: a real head, hair, limbs, hands and shoes.
// Every body stands on y = 0, faces +z and is about 1.75 m tall. Pure numbers.
import { eggData, loftData, placed, type Ring, type Shape } from './roundShapes'

export type Piece = { hex: string; shape: Shape }
export type HairStyle = 'short' | 'bob' | 'bun' | 'long' | 'thin'
export type PersonLook = {
  shirt: string; pants: string; skin?: string; hair?: string; shoes?: string; style?: HairStyle
  /** Fewer corners, for crowds seen from afar. */ far?: boolean
}
const ink = '#2b2e33'
const egg = (hex: string, x: number, y: number, z: number, w: number, h: number, d: number, sides: number, turn?: readonly [number, number, number]): Piece =>
  ({ hex, shape: placed(eggData(w, h, d, sides), x, y, z, turn) })
const both = (make: (side: 1 | -1) => Piece[]) => [...make(-1), ...make(1)]

/** Darkens or lightens a colour a little, for a hem, a lip or a sole. */
export function shade(hex: string, by: number) {
  const n = parseInt(hex.slice(1), 16)
  return '#' + [16, 8, 0].map((s) => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * by))).toString(16).padStart(2, '0')).join('')
}

/** A head round (0, 0, 0): its middle. 0.35 wide, 0.42 tall with the hair. */
export function headPieces({ skin = '#e8b98f', hair = '#3a2a22', style = 'short', far }: Partial<PersonLook>): Piece[] {
  const sides = far ? 10 : 16
  const face: Ring[] = [[0, -0.165, 0.028, 0.062, 0.058], [0, -0.13, 0.016, 0.112, 0.112], [0, -0.05, 0.004, 0.156, 0.156], [0, 0.04, 0, 0.166, 0.168], [0, 0.12, -0.006, 0.142, 0.148], [0, 0.17, -0.01, 0.08, 0.085]]
  const pieces: Piece[] = [
    { hex: skin, shape: loftData(face, { sides, smooth: far ? 1 : 2, ends: 0.5 }) },
    ...both((side) => [egg(ink, side * 0.062, 0.004, 0.158, 0.034, 0.052, 0.022, 7)]),
  ]
  if (style === 'thin') pieces.push(egg(hair, 0, 0.012, -0.05, 0.355, 0.2, 0.28, sides))
  else {
    pieces.push(egg(hair, 0, 0.075, -0.026, far ? 0.39 : 0.372, 0.3, far ? 0.39 : 0.366, far ? 10 : sides, [-0.16, 0, 0]))
    // A parted fringe breaks the bowl line over the forehead.
    if (!far) pieces.push({ hex: hair, shape: loftData([[0.12, 0.105, 0.118, 0.034, 0.03], [0.04, 0.142, 0.142, 0.046, 0.034], [-0.07, 0.122, 0.138, 0.036, 0.03], [-0.13, 0.085, 0.1, 0.02, 0.02]], { sides: 8 }) })
  }
  if (style === 'bun') pieces.push(egg(hair, 0, 0.215, -0.1, 0.17, 0.15, 0.17, far ? 8 : 12))
  if (style === 'bob' || style === 'long') {
    const low = style === 'bob' ? -0.13 : -0.3
    pieces.push({ hex: hair, shape: loftData([[0, 0.06, -0.055, 0.186, 0.13], [0, -0.05, -0.07, 0.186, 0.112], [0, low, -0.085, 0.16, 0.07]], { sides, ends: 0.5 }) })
  }
  if (far) return pieces
  return [...pieces,
    egg(shade(skin, 0.95), 0, -0.035, 0.17, 0.036, 0.034, 0.034, 6),
    { hex: shade(skin, 0.62), shape: loftData([[-0.032, -0.082, 0.152, 0.0045], [0, -0.09, 0.158, 0.0055], [0.032, -0.082, 0.152, 0.0045]], { sides: 5 }) },
    ...both((side) => [
      egg(skin, side * 0.166, -0.012, -0.004, 0.036, 0.078, 0.056, 6),
      egg('#ffffff', side * 0.062 + 0.007, 0.014, 0.168, 0.011, 0.014, 0.008, 6),
      { hex: shade(hair, 0.9), shape: loftData([[side * 0.036, 0.05, 0.16, 0.007], [side * 0.086, 0.05, 0.146, 0.006]], { sides: 5 }) },
    ]),
  ]
}

/** One arm from its shoulder at (0, 0, 0), hanging down. `out` leans it away from the body, `bend` lifts the forearm. */
export function armPieces({ shirt, skin = '#e8b98f', far }: PersonLook, side: 1 | -1, out = 0.13, bend = 0.12, longSleeve = false): Piece[] {
  const elbow = [side * Math.sin(out) * 0.27, -Math.cos(out) * 0.27, 0] as const
  const hand = [elbow[0] + side * 0.02, elbow[1] - Math.cos(bend) * 0.24, Math.sin(bend) * 0.24] as const
  const at = (t: number): readonly [number, number, number] => [elbow[0] + (hand[0] - elbow[0]) * t, elbow[1] + (hand[1] - elbow[1]) * t, hand[2] * t]
  const sides = far ? 6 : 8
  const sleeve = longSleeve ? at(0.85) : ([elbow[0] * 0.72, elbow[1] * 0.72, 0] as const)
  return [
    { hex: shirt, shape: loftData([[0, 0, 0, 0.07, 0.078], [sleeve[0] * 0.5, sleeve[1] * 0.5, sleeve[2] * 0.4, 0.069, 0.074], [...sleeve, longSleeve ? 0.052 : 0.068]], { sides, smooth: far ? 1 : 2, ends: [0.9, 0.12] }) },
    { hex: skin, shape: loftData([[elbow[0] * 0.5, elbow[1] * 0.5, 0, 0.044], [...elbow, 0.045], [...at(0.86), 0.036]], { sides, smooth: far ? 1 : 2 }) },
    egg(skin, at(1.06)[0], at(1.06)[1], at(1.06)[2], 0.074, 0.1, 0.088, far ? 6 : 8),
    ...(far ? [] : [egg(skin, at(0.98)[0] - side * 0.022, at(0.98)[1], at(0.98)[2] + 0.04, 0.034, 0.066, 0.04, 6, [-0.4, 0, 0])]),
  ]
}

/** Legs from the hip to the shoes. `sit` lays the thighs forward, as on a chair with its seat at the hip. */
export function legPieces({ pants, shoes = '#3c4148', far }: PersonLook, sit = false, wide = 0.095): Piece[] {
  const sides = far ? 7 : 10
  return both((side) => {
    const x = side * wide
    const foot = sit ? 0.44 : 0.012
    const leg: Ring[] = sit
      ? [[x * 0.84, 0.8, 0, 0.09, 0.09], [x, 0.795, 0.2, 0.09], [x, 0.76, 0.41, 0.082], [x, 0.6, 0.46, 0.074], [x, 0.43, 0.44, 0.07]]
      : [[x * 0.84, 0.8, 0, 0.082, 0.1], [x, 0.62, 0.006, 0.09, 0.098], [x * 1.05, 0.38, 0.01, 0.074, 0.08], [x * 1.08, 0.12, 0, 0.07, 0.076]]
    const y = sit ? 0.33 : 0
    return [
      { hex: pants, shape: loftData(leg, { sides, smooth: far ? 1 : 2, ends: [0.6, 0.1] }) },
      { hex: shoes, shape: loftData([[x * 1.08, y + 0.062, foot - 0.07, 0.05, 0.056], [x * 1.1, y + 0.066, foot, 0.062, 0.06], [x * 1.14, y + 0.052, foot + 0.09, 0.066, 0.044], [x * 1.16, y + 0.042, foot + 0.15, 0.05, 0.032]], { sides: far ? 6 : 9, smooth: far ? 1 : 2, ends: 0.7 }) },
      ...(far ? [] : [{ hex: '#efe6d6', shape: loftData([[x * 1.08, y + 0.016, foot - 0.08, 0.052, 0.014], [x * 1.1, y + 0.016, foot, 0.066, 0.014], [x * 1.15, y + 0.016, foot + 0.1, 0.072, 0.014], [x * 1.16, y + 0.016, foot + 0.16, 0.05, 0.014]], { sides: 7, smooth: 1, ends: 0.8 }) }]),
    ]
  })
}

/** A shirt from the hips to the neck. */
export function torsoPieces({ shirt, skin = '#e8b98f', far }: PersonLook, stoop = 0): Piece[] {
  const rings: Ring[] = [[0, 0.74, 0, 0.188, 0.142], [0, 0.86, 0, 0.18, 0.134], [0, 1.0, stoop * 0.3, 0.184, 0.132], [0, 1.12, stoop * 0.6, 0.21, 0.134], [0, 1.205, stoop * 0.8, 0.212, 0.112], [0, 1.255, stoop, 0.13, 0.086], [0, 1.28, stoop, 0.08, 0.07]]
  return [
    { hex: shirt, shape: loftData(rings, { sides: far ? 9 : 16, smooth: far ? 1 : 2, square: 2.35, ends: [0.12, 0.2] }) },
    { hex: skin, shape: loftData([[0, 1.22, stoop, 0.058], [0, 1.37, stoop + 0.008, 0.052]], { sides: far ? 6 : 10, ends: 0.2 }) },
    ...(far ? [] : [{ hex: shade(shirt, 0.86), shape: loftData([[0, 1.268, stoop, 0.082, 0.076], [0, 1.29, stoop, 0.07, 0.066]], { sides: 12, ends: 0.2 }) }]),
  ]
}

export const headHeight = 1.49
export const shoulder = { x: 0.19, y: 1.165 }
export const movedPieces = (pieces: readonly Piece[], x: number, y: number, z: number, turn?: readonly [number, number, number]): Piece[] =>
  pieces.map(({ hex, shape }) => ({ hex, shape: placed(shape, x, y, z, turn) }))

/** A whole person standing (or sitting) with the arms down. */
export function personPieces(look: PersonLook, { sit = false, bend = 0.16 } = {}): Piece[] {
  return [
    ...legPieces(look, sit),
    ...torsoPieces(look),
    ...both((side) => movedPieces(armPieces(look, side, 0.15, bend), side * shoulder.x, shoulder.y, 0)),
    ...movedPieces(headPieces(look), 0, headHeight, 0),
  ]
}

/** Someone in a stand, seen from afar: seated on y = 0, facing +z, a few hundred corners at most. */
export function fanPieces({ shirt, pants = '#4a5260', skin = '#dfb28c', hair = '#3a2a22' }: Partial<PersonLook> & { shirt: string }) {
  return {
    head: [
      egg(skin, 0, -0.012, 0, 0.3, 0.336, 0.31, 9), egg(hair, 0, 0.066, -0.02, 0.35, 0.3, 0.352, 10, [-0.2, 0, 0]),
      ...both((side) => [egg(ink, side * 0.06, -0.005, 0.145, 0.034, 0.05, 0.02, 5)]),
    ],
    body: [
      { hex: shirt, shape: loftData([[0, 0, 0, 0.18, 0.13], [0, 0.28, 0, 0.19, 0.125], [0, 0.44, 0, 0.2, 0.1], [0, 0.52, 0, 0.06, 0.055]], { sides: 8, smooth: 0, ends: 0.2 }) },
      ...both((side) => [{ hex: pants, shape: loftData([[side * 0.08, 0.05, 0.02, 0.085], [side * 0.1, 0.05, 0.36, 0.075], [side * 0.1, -0.24, 0.4, 0.06]], { sides: 6, smooth: 0, ends: 0.3 }) }]),
    ],
    arm: (side: 1 | -1): Piece[] => [
      { hex: shirt, shape: loftData([[0, 0, 0, 0.062], [side * 0.05, -0.2, 0.04, 0.055]], { sides: 6, smooth: 0 }) },
      { hex: skin, shape: loftData([[side * 0.05, -0.19, 0.04, 0.04], [side * 0.01, -0.27, 0.22, 0.036]], { sides: 6, smooth: 0, ends: 1.1 }) },
    ],
  }
}

const styles: HairStyle[] = ['short', 'bob', 'short', 'bun', 'long']
/** Everyone keeps the same hair on every visit. */
export const hairStyleAt = (x: number, z: number) => styles[Math.abs(Math.round(x * 7.3 + z * 13.1)) % styles.length]
