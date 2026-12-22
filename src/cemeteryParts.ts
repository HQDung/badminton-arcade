// Block layouts for the cemetery's own props and creatures, in metres: feet at
// y = 0, front toward +z. They are the procedural fallback for the Forma GLBs
// of the same names, so a missing or slow model changes the finish and nothing
// else. Pure data: no Babylon or DOM imports.
export const cemeteryPropNames = [
  'paper-doll', 'lantern-child', 'drift-lantern', 'water-hand', 'ancestor-altar', 'veiled-mirror', 'moss-stele', 'banana-tree',
] as const
export type CemeteryPropName = (typeof cemeteryPropNames)[number]
// x, y, z of the centre, then width, height, depth, material, and an optional
// tilt in degrees about x and z.
export type PropPart = readonly [number, number, number, number, number, number, string, number?, number?]
export type CemeteryProp = { colors: Readonly<Record<string, string>>; parts: readonly PropPart[] }

const sides = [-1, 1] as const
const row = <T,>(count: number, part: (index: number) => T): T[] => Array.from({ length: count }, (_, index) => part(index))

const bananaLeaf = (index: number): PropPart[] => {
  const angle = index * 0.785 + (index % 3) * 0.17
  const parts: PropPart[] = []
  // Blocks step outward and droop, so the crown reads as torn leaves.
  for (let k = 0; k < 5; k++) {
    const reach = 0.28 + k * 0.36
    const rise = 3.25 + [0.18, 0.36, 0.34, 0.08, -0.38][k] + (index % 2) * 0.12
    const long = 0.46
    const wide = [0.24, 0.42, 0.48, 0.4, 0.22][k]
    const alongX = Math.abs(Math.sin(angle)) > 0.7
    parts.push([Math.sin(angle) * reach, rise, Math.cos(angle) * reach, alongX ? long : wide, 0.06, alongX ? wide : long, k % 2 ? 'leaf dark' : 'leaf'])
  }
  return parts
}

export const cemeteryProps: Readonly<Record<CemeteryPropName, CemeteryProp>> = {
  // Hình nhân: the paper figure burnt for the dead.
  'paper-doll': {
    colors: { 'paper robe': '#c42f68', 'paper hem': '#a3265a', 'paper sash': '#2f7f7a', 'paper gold': '#c79a3a', 'paper skin': '#e9e3d2', 'paper ink': '#14100f', 'paper rouge': '#d0416b' },
    parts: [
      [0, 0.16, 0, 0.78, 0.32, 0.42, 'paper hem'], [0, 0.55, 0, 0.62, 0.5, 0.34, 'paper robe'], [0, 1.03, 0, 0.5, 0.44, 0.3, 'paper robe'],
      [0, 0.79, 0, 0.56, 0.1, 0.36, 'paper sash'], [0, 0.62, 0.2, 0.12, 1.1, 0.05, 'paper gold'], [0, 0.95, -0.18, 0.26, 0.9, 0.03, 'paper hem'],
      ...sides.flatMap((s): PropPart[] => [[s * 0.5, 1.08, 0, 0.56, 0.2, 0.22, 'paper hem'], [s * 0.84, 1.08, 0, 0.13, 0.14, 0.14, 'paper skin']]),
      [0, 1.58, 0, 0.64, 0.66, 0.5, 'paper skin'], [0, 1.66, -0.07, 0.74, 0.7, 0.46, 'paper ink'], [0, 1.99, 0, 0.74, 0.14, 0.58, 'paper ink'],
      ...sides.flatMap((s): PropPart[] => [
        [s * 0.15, 1.66, 0.256, 0.13, 0.13, 0.02, 'paper ink'], [s * 0.15, 1.66, 0.268, 0.04, 0.04, 0.01, 'paper skin'],
        [s * 0.15, 1.78, 0.256, 0.16, 0.025, 0.02, 'paper ink'], [s * 0.2, 1.47, 0.256, 0.13, 0.11, 0.015, 'paper rouge'],
      ]),
      [0, 1.38, 0.256, 0.26, 0.035, 0.02, 'paper ink'], [0, 1.4, 0.262, 0.09, 0.06, 0.02, 'paper rouge'],
    ],
  },
  // A child seen only from behind or as a dark shape against the water.
  'lantern-child': {
    colors: { 'child coat': '#1d2c33', 'child dark': '#0f1517', 'child hair': '#0b0f11' },
    parts: [
      [0, 0.27, 0, 0.62, 0.3, 0.36, 'child coat'], [0, 0.65, 0, 0.5, 0.56, 0.3, 'child coat'],
      ...sides.flatMap((s): PropPart[] => [[s * 0.13, 0.06, 0, 0.16, 0.14, 0.24, 'child dark'], [s * 0.33, 0.68, 0.04, 0.15, 0.5, 0.18, 'child coat'], [s * 0.29, 1.5, -0.02, 0.18, 0.2, 0.18, 'child hair']]),
      [0, 1.18, 0, 0.5, 0.5, 0.44, 'child dark'], [0, 1.26, -0.05, 0.56, 0.54, 0.46, 'child hair'],
    ],
  },
  'drift-lantern': {
    colors: { 'lotus glow paper': '#ff9cc0', 'lotus rim': '#8f1f4b', 'lotus glow flame': '#fff0c0' },
    parts: [
      [0, 0.03, 0, 0.36, 0.06, 0.36, 'lotus rim'], [0, 0.2, 0, 0.26, 0.28, 0.26, 'lotus glow paper'], [0, 0.37, 0, 0.32, 0.05, 0.32, 'lotus rim'],
      [0, 0.43, 0, 0.08, 0.08, 0.08, 'lotus glow flame'],
      ...sides.flatMap((s): PropPart[] => [[s * 0.21, 0.1, 0, 0.06, 0.12, 0.22, 'lotus glow paper'], [0, 0.1, s * 0.21, 0.22, 0.12, 0.06, 'lotus glow paper']]),
    ],
  },
  'water-hand': {
    colors: { 'drowned skin': '#b9cbc4', 'drowned shade': '#8fa5a2', 'drowned nail': '#5f7472' },
    parts: [
      [0, 0.3, 0, 0.17, 0.62, 0.15, 'drowned shade'], [0, 0.71, 0, 0.27, 0.24, 0.13, 'drowned skin'],
      ...row(4, (i): PropPart => [-0.104 + i * 0.07, 0.92 - (i === 0 || i === 3 ? 0.03 : 0), 0.02, 0.054, 0.22, 0.08, i % 2 ? 'drowned skin' : 'drowned shade', 12]),
      ...row(4, (i): PropPart => [-0.104 + i * 0.07, 1.01 - (i === 0 || i === 3 ? 0.03 : 0), 0.085, 0.04, 0.05, 0.02, 'drowned nail']),
      [0.17, 0.74, 0.02, 0.07, 0.18, 0.09, 'drowned skin', 0, -28],
    ],
  },
  // Table, tablet shelf, censer, bowls, lamp and the frame of the portrait.
  'ancestor-altar': {
    colors: { 'altar lacquer': '#6e2c20', 'altar top': '#8f3d29', 'altar panel': '#5e2419', 'altar gold': '#b9862f', 'altar red': '#8f1f27', 'altar porcelain': '#d9d4c4', 'altar rice': '#fffaf0', 'altar glaze': '#2f5a8a' },
    parts: [
      [0, 0.5, 0, 2.3, 1, 0.62, 'altar lacquer'], [0, 1.02, 0, 2.46, 0.08, 0.74, 'altar top'], [0, 0.965, 0.375, 2.46, 0.03, 0.02, 'altar gold'],
      ...row(3, (i): PropPart => [(i - 1) * 0.74, 0.5, 0.32, 0.62, 0.66, 0.03, 'altar top']),
      ...row(3, (i): PropPart => [(i - 1) * 0.74, 0.5, 0.34, 0.46, 0.5, 0.02, 'altar panel']),
      [0, 1.33, -0.22, 1.3, 0.06, 0.3, 'altar top'],
      ...sides.flatMap((s): PropPart[] => [
        [s * 0.58, 1.18, -0.22, 0.07, 0.28, 0.24, 'altar panel'],
        [s * 0.9, 2.05, -0.42, 0.32, 1.35, 0.05, 'altar red'], [s * 0.9, 2.05, -0.39, 0.25, 1.28, 0.03, 'altar gold'], [s * 0.9, 2.05, -0.37, 0.2, 1.23, 0.03, 'altar red'],
        ...row(5, (i): PropPart => [s * 0.9, 2.5 - i * 0.22, -0.35, 0.09, 0.12, 0.02, 'altar gold']),
        [s * 0.52, 1.11, 0.16, 0.2, 0.1, 0.2, 'altar porcelain'], [s * 0.52, 1.17, 0.16, 0.26, 0.05, 0.26, 'altar porcelain'], [s * 0.52, 1.21, 0.16, 0.2, 0.07, 0.2, 'altar rice'],
      ]),
      [0, 1.13, 0.1, 0.26, 0.14, 0.26, 'altar porcelain'], [0, 1.13, 0.235, 0.17, 0.05, 0.01, 'altar glaze'], [0, 1.205, 0.1, 0.2, 0.02, 0.2, 'altar panel'],
      [-0.94, 1.09, 0.16, 0.18, 0.06, 0.18, 'altar gold'], [-0.94, 1.18, 0.16, 0.09, 0.14, 0.09, 'altar gold'], [-0.94, 1.27, 0.16, 0.14, 0.05, 0.14, 'altar gold'],
    ],
  },
  'veiled-mirror': {
    colors: { 'mirror wood': '#5a2a1c', 'mirror trim': '#8a4a2c', 'mirror gold': '#b9862f', 'mirror glass': '#4b6168' },
    parts: [
      [0, 1.62, -0.06, 1.54, 2.84, 0.1, 'mirror wood'], [0, 1.62, 0, 1.4, 2.7, 0.06, 'mirror trim'],
      [0, 3.09, -0.02, 0.8, 0.18, 0.1, 'mirror trim'], [0, 3.21, -0.02, 0.4, 0.12, 0.1, 'mirror gold'],
      [0, 1.62, 0.035, 1.2, 2.5, 0.02, 'mirror glass'],
      ...sides.map((s): PropPart => [s * 0.6, 0.1, 0.04, 0.22, 0.2, 0.5, 'mirror wood']),
    ],
  },
  'moss-stele': {
    colors: { 'stele stone': '#7a837f', 'stele face': '#69726e', 'stele base': '#5b6461', 'stele niche': '#2b302d', 'stele stick': '#3b2a22', 'stele glow ember': '#d2452e' },
    parts: [
      [0, 0.09, 0.3, 1.9, 0.18, 0.95, 'stele base'], [0, 1.02, 0, 1.5, 2.04, 0.3, 'stele stone'], [0, 2.1, 0, 1.26, 0.14, 0.3, 'stele stone'], [0, 2.22, 0, 0.9, 0.12, 0.3, 'stele stone'],
      [0, 1.05, 0.16, 1.26, 1.8, 0.03, 'stele face'], [0, 1.62, 0.18, 0.46, 0.58, 0.02, 'stele niche'], [0, 0.24, 0.5, 1.0, 0.14, 0.2, 'stele stone'],
      ...row(7, (i): PropPart => [-0.36 + i * 0.12, 0.43, 0.5, 0.03, 0.26, 0.03, 'stele stick']),
      ...row(7, (i): PropPart => [-0.36 + i * 0.12, 0.575, 0.5, 0.04, 0.04, 0.04, 'stele glow ember']),
    ],
  },
  'banana-tree': {
    colors: { trunk: '#5d6f45', 'trunk dark': '#4d5f3c', leaf: '#477a43', 'leaf dark': '#3c6b3c', husk: '#7a6a3f' },
    parts: [
      ...row(5, (i): PropPart => [i % 2 ? 0.03 : -0.02, 0.33 + i * 0.65, 0, 0.36 - i * 0.035, 0.68, 0.36 - i * 0.035, i % 2 ? 'trunk dark' : 'trunk']),
      ...sides.map((s): PropPart => [s * 0.17, 0.75, 0.08, 0.1, 0.9, 0.16, 'husk', 0, s * 6]),
      ...row(8, bananaLeaf).flat(),
    ],
  },
}
