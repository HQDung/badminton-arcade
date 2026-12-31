// The badminton net post's lathed profile and steel colour, shared by
// scripts/soft/kit.mjs (gear-post.glb), its Forma source and the procedural
// fallback in courtArchitecture.ts.
export type NetPostColor = readonly [r: number, g: number, b: number]

export const netPostProfile = [
  [0, 0], [0.172, 0], [0.178, 0.018], [0.168, 0.048], [0.13, 0.072], [0.088, 0.09],
  [0.074, 0.108], [0.054, 0.128], [0.043, 0.17], [0.04, 1.49], [0.049, 1.515],
  [0.052, 1.54], [0.038, 1.55], [0, 1.55],
] as const

export const netPostSteel: NetPostColor = [0.68, 0.76, 0.71]
export const netPostSteelHex = `#${netPostSteel.map((value) => Math.round(value * 255).toString(16).padStart(2, '0')).join('')}`
