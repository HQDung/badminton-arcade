// The articulated Harry Potter preset: one joined square-block body built from
// the project's rounded-block and square-shape helpers, with the smooth Forma
// pistol attached to the right hand. The body is always available as the
// fallback while the pistol model loads (or if it fails).
import type { AssetContainer } from '@babylonjs/core/assetContainer'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import type { Scene } from '@babylonjs/core/scene'
import { block, cuts, solid, tile, tuft, type Cut } from './blockShapes'
import { attachFlatTone } from './flatTone'
import type { makeGeometry } from './geometry'
import { loadGlb } from './loadGlb'
import type { Piece } from './peopleShapes'
import { eggData, loftData, placed, ringData, turnedData, type Shape } from './roundShapes'

const pistolAssets = import.meta.glob<string>('./assets/harry/soft/pistol.glb', { eager: true, import: 'default', query: '?url&inline' })
const pistolUrl = pistolAssets['./assets/harry/soft/pistol.glb'] ?? 'harry-pistol-missing.glb'

import { harryFinishColor, type HarryFinish } from './characterAppearance'
export type { HarryFinish } from './characterAppearance'

export type HarryJointName =
  | 'pelvis' | 'torso' | 'head'
  | 'armL' | 'forearmL' | 'handL'
  | 'armR' | 'forearmR' | 'handR'
  | 'thighL' | 'shinL' | 'footL'
  | 'thighR' | 'shinR' | 'footR'

export const harryJointNames: readonly HarryJointName[] = [
  'pelvis', 'torso', 'head', 'armL', 'forearmL', 'handL', 'armR', 'forearmR', 'handR',
  'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR',
]

export type HarryJoints = Record<HarryJointName, TransformNode>

export type HarryRig = {
  joints: HarryJoints
  basePelvisY: number
}

/** Fixed limb lengths, in metres, shared by the rig, the IK solvers and the tests. */
export const harryLimb = {
  upperArm: 0.27,
  forearm: 0.25,
  hand: 0.11,
  thigh: 0.405,
  shin: 0.365,
  ankle: 0.12,
  pelvisY: 0.925,
  torsoY: 0.985,
  headY: 1.39,
  shoulderX: 0.205,
  shoulderY: 1.31,
  hipX: 0.10,
  hipY: 0.89,
} as const

/** Rest positions of all fifteen joints in model space, feet on y = 0, facing -Z. */
export const harryRest: Record<HarryJointName, readonly [number, number, number]> = {
  pelvis: [0, 0.925, 0],
  torso: [0, 0.985, 0],
  head: [0, 1.39, 0],
  armL: [-0.205, 1.31, 0], forearmL: [-0.205, 1.04, 0], handL: [-0.205, 0.79, 0],
  armR: [0.205, 1.31, 0], forearmR: [0.205, 1.04, 0], handR: [0.205, 0.79, 0],
  thighL: [-0.10, 0.89, 0], shinL: [-0.10, 0.485, 0], footL: [-0.10, 0.12, 0],
  thighR: [0.10, 0.89, 0], shinR: [0.10, 0.485, 0], footR: [0.10, 0.12, 0],
}

export const harryParent: Record<HarryJointName, HarryJointName | null> = {
  pelvis: null, torso: 'pelvis', head: 'torso',
  armL: 'torso', forearmL: 'armL', handL: 'forearmL',
  armR: 'torso', forearmR: 'armR', handR: 'forearmR',
  thighL: 'pelvis', shinL: 'thighL', footL: 'shinL',
  thighR: 'pelvis', shinR: 'thighR', footR: 'shinR',
}

export const harryColors = {
  skin: '#f0c19b',
  skinShade: '#dca882',
  hair: '#231b18',
  ink: '#1b1718',
  eyeWhite: '#fff4e4',
  glasses: '#2a2421',
  shirt: '#f3efe4',
  tie: '#8f1f2c',
  sweater: '#3b404a',
  robe: '#17191d',
  robeEdge: '#7a2130',
  hoodLining: '#8b2735',
  trousers: '#2d3037',
  shoes: '#16171a',
  sole: '#0e0f12',
  slide: '#d5dbe1',
  frame: '#1b1d21',
  sights: '#131518',
} as const

const pistolFinishColors: Record<HarryFinish, { slide: string; frame: string; sights: string }> = {
  bright: { slide: harryFinishColor.bright, frame: '#1b1d21', sights: '#131518' },
  muted: { slide: harryFinishColor.muted, frame: '#3c4045', sights: '#272a2e' },
}

const hairCut: Cut = { ...cuts.block, turns: 4 }

function localJoint(name: HarryJointName) {
  const [x, y, z] = harryRest[name]
  const parent = harryParent[name]
  if (!parent) return { x, y, z }
  const [px, py, pz] = harryRest[parent]
  return { x: x - px, y: y - py, z: z - pz }
}

function roundRing(radius: number, thick: number, at: readonly [number, number, number]): Piece {
  return { hex: harryColors.glasses, shape: placed(ringData(radius, thick, 20, 6), at[0], at[1], at[2], [Math.PI / 2, 0, 0]) }
}

function headPieces(): Piece[] {
  const skin = harryColors.skin, hair = harryColors.hair, cut = cuts.block, ink = harryColors.ink
  const y = (world: number) => world - harryRest.head[1]
  const zFront = -0.151
  const pieces: Piece[] = [
    solid(skin, cut, [
      [y(1.39), 0.27, 0.25, 0, -0.004],
      [y(1.45), 0.33, 0.29, 0, -0.004],
      [y(1.70), 0.33, 0.29, 0, -0.004],
      [y(1.76), 0.29, 0.25, 0, 0],
    ], 0.06, [0.045, 0.05]),
    // Ears sit just outside the head block.
    solid(skin, cut, [[y(1.60), 0.042, 0.065, -0.181, 0.004], [y(1.66), 0.045, 0.07, -0.181, 0.004]], 0.018),
    solid(skin, cut, [[y(1.60), 0.042, 0.065, 0.181, 0.004], [y(1.66), 0.045, 0.07, 0.181, 0.004]], 0.018),
    solid(harryColors.skinShade, cut, [[y(1.61), 0.034, 0.036, 0, -0.161], [y(1.645), 0.03, 0.034, 0, -0.164]], 0.012),
    tile('#73413d', [0, y(1.56), zFront - 0.001], 0.058, 0.011, 0.8, { thick: 0.006 }),
  ]
  for (const side of [-1, 1] as const) {
    const ex = side * 0.072
    pieces.push(
      tile(ink, [ex, y(1.625), zFront - 0.002], 0.05, 0.074, 0.95, { thick: 0.008 }),
      tile(harryColors.eyeWhite, [ex + 0.012, y(1.646), zFront - 0.006], 0.014, 0.016, 1, { thick: 0.006 }),
      tile(hair, [ex, y(1.695), zFront - 0.002], 0.07, 0.017, 0.4, { roll: side * 0.08, thick: 0.008 }),
      roundRing(0.058, 0.0055, [ex, y(1.625), zFront - 0.026]),
      // Thin side arm from the rim back to the ear.
      tuft(harryColors.glasses, cut, [
        [side * 0.13, y(1.625), zFront - 0.022, 0.013, 0.012],
        [side * 0.17, y(1.632), -0.09, 0.013, 0.012],
        [side * 0.186, y(1.632), 0.0, 0.015, 0.014],
      ]),
    )
  }
  pieces.push(
    // Bridge between the two rims.
    solid(harryColors.glasses, cut, [[y(1.63), 0.03, 0.011, 0, zFront - 0.025], [y(1.645), 0.032, 0.012, 0, zFront - 0.025]], 0.005),
    // Crown and back of the hair as one mass.
    solid(hair, hairCut, [
      [y(1.64), 0.335, 0.27, 0, 0.045],
      [y(1.72), 0.355, 0.30, 0, 0.035],
      [y(1.80), 0.335, 0.29, 0, 0.028],
      [y(1.845), 0.255, 0.24, 0, 0.02],
    ], 0.05, [0.035, 0.055]),
    // Sideburns and hair behind the ears, running down to the nape hairline.
    solid(hair, hairCut, [
      [y(1.48), 0.065, 0.17, -0.16, 0.07], [y(1.60), 0.07, 0.21, -0.165, 0.065], [y(1.74), 0.065, 0.225, -0.165, 0.055],
    ], 0.03),
    solid(hair, hairCut, [
      [y(1.48), 0.065, 0.17, 0.16, 0.07], [y(1.60), 0.07, 0.21, 0.165, 0.065], [y(1.74), 0.065, 0.225, 0.165, 0.055],
    ], 0.03),
    // Back of the head covered in hair down to the nape, closing under the crown.
    solid(hair, hairCut, [
      [y(1.46), 0.295, 0.18, 0, 0.075],
      [y(1.53), 0.33, 0.215, 0, 0.072],
      [y(1.63), 0.35, 0.25, 0, 0.065],
    ], 0.04, [0.03, 0.035]),
  )
  // Uneven hair ends at the back of the neck.
  pieces.push(
    tuft(hair, hairCut, [[-0.11, y(1.56), 0.15, 0.08, 0.045], [-0.12, y(1.50), 0.165, 0.062, 0.038], [-0.135, y(1.46), 0.155, 0.036, 0.028]]),
    tuft(hair, hairCut, [[-0.02, y(1.55), 0.17, 0.082, 0.048], [-0.025, y(1.485), 0.182, 0.06, 0.04], [-0.04, y(1.445), 0.17, 0.035, 0.028]]),
    tuft(hair, hairCut, [[0.07, y(1.56), 0.155, 0.078, 0.045], [0.08, y(1.50), 0.17, 0.058, 0.038], [0.095, y(1.455), 0.16, 0.034, 0.026]]),
  )
  // Overlapping dark tufts for the fringe, all in the one hair colour.
  const fringe: readonly (readonly [number, number, number, number])[] = [
    [-0.155, 1.725, -0.16, 0.07], [-0.095, 1.708, -0.168, 0.075], [-0.025, 1.722, -0.17, 0.072],
    [0.05, 1.705, -0.166, 0.078], [0.115, 1.718, -0.163, 0.074], [0.165, 1.73, -0.155, 0.065],
  ]
  for (const [x, tipWorld, zTip, w] of fringe) {
    pieces.push(tuft(hair, hairCut, [
      [x, y(1.80), -0.085, w, 0.05],
      [x - 0.012, y(1.755), -0.145, w * 1.03, 0.05],
      [x - 0.024, y(tipWorld), zTip, w * 0.72, 0.028],
    ]))
  }
  // Uneven crown tufts.
  pieces.push(
    tuft(hair, hairCut, [[-0.08, y(1.83), 0.0, 0.10, 0.06], [-0.115, y(1.865), -0.03, 0.08, 0.05], [-0.15, y(1.85), -0.07, 0.045, 0.035]]),
    tuft(hair, hairCut, [[0.03, y(1.85), 0.015, 0.11, 0.065], [0.065, y(1.885), -0.02, 0.085, 0.055], [0.105, y(1.865), -0.055, 0.05, 0.035]]),
    tuft(hair, hairCut, [[0.11, y(1.82), 0.08, 0.09, 0.06], [0.15, y(1.85), 0.065, 0.065, 0.045], [0.185, y(1.825), 0.03, 0.035, 0.03]]),
  )
  return pieces
}

function torsoPieces(): Piece[] {
  const y = (world: number) => world - harryRest.torso[1]
  const cut = cuts.block, robe = harryColors.robe, edge = harryColors.robeEdge
  const pieces: Piece[] = [
    // Dark sweater and neck.
    solid(harryColors.sweater, cut, [
      [y(1.0), 0.34, 0.22], [y(1.05), 0.39, 0.25], [y(1.28), 0.43, 0.27], [y(1.37), 0.38, 0.24], [y(1.41), 0.22, 0.18],
    ], 0.032, [0.022, 0.02]),
    solid(harryColors.skin, cut, [[y(1.4), 0.13, 0.12], [y(1.5), 0.12, 0.11]], 0.03),
    // White collar band and two pointed collar tips.
    solid(harryColors.shirt, cut, [[y(1.39), 0.215, 0.175, 0, -0.03], [y(1.435), 0.195, 0.16, 0, -0.03]], 0.022, [0.012, 0.012]),
    tuft(harryColors.shirt, cut, [[-0.03, y(1.405), -0.13, 0.06, 0.03], [-0.04, y(1.36), -0.15, 0.05, 0.025], [-0.03, y(1.325), -0.152, 0.022, 0.018]]),
    tuft(harryColors.shirt, cut, [[0.03, y(1.405), -0.13, 0.06, 0.03], [0.04, y(1.36), -0.15, 0.05, 0.025], [0.03, y(1.325), -0.152, 0.022, 0.018]]),
    // Narrow red tie.
    solid(harryColors.tie, { ...cuts.block, turns: 2 }, [
      [y(1.305), 0.026, 0.016, 0, -0.132], [y(1.35), 0.036, 0.016, 0, -0.137],
      [y(1.41), 0.044, 0.016, 0, -0.139], [y(1.425), 0.036, 0.018, 0, -0.137],
    ], 0.01, [0.008, 0.008]),
    block(harryColors.tie, cuts.block, [0, y(1.432), -0.136], [0.045, 0.036, 0.024], 0.009),
    // Open black robe: left and right fronts with a centre opening, and one closed back.
    solid(robe, cut, [
      [y(0.90), 0.17, 0.28, -0.145, 0.0], [y(1.02), 0.20, 0.31, -0.135, 0.0],
      [y(1.28), 0.21, 0.31, -0.13, 0.0], [y(1.40), 0.19, 0.28, -0.125, 0.005],
    ], 0.034, [0.018, 0.022]),
    solid(robe, cut, [
      [y(0.90), 0.17, 0.28, 0.145, 0.0], [y(1.02), 0.20, 0.31, 0.135, 0.0],
      [y(1.28), 0.21, 0.31, 0.13, 0.0], [y(1.40), 0.19, 0.28, 0.125, 0.005],
    ], 0.034, [0.018, 0.022]),
    solid(robe, cut, [
      [y(0.91), 0.43, 0.07, 0, 0.145], [y(1.05), 0.46, 0.07, 0, 0.15],
      [y(1.30), 0.47, 0.07, 0, 0.152], [y(1.41), 0.43, 0.065, 0, 0.142],
    ], 0.028, [0.014, 0.02]),
    // Burgundy edging down both sides of the opening.
    solid(edge, { ...cuts.block, turns: 2 }, [
      [y(0.92), 0.02, 0.015, -0.052, -0.145], [y(1.10), 0.022, 0.015, -0.05, -0.154],
      [y(1.33), 0.022, 0.015, -0.048, -0.156], [y(1.42), 0.02, 0.014, -0.048, -0.15],
    ], 0.008, [0.006, 0.006]),
    solid(edge, { ...cuts.block, turns: 2 }, [
      [y(0.92), 0.02, 0.015, 0.052, -0.145], [y(1.10), 0.022, 0.015, 0.05, -0.154],
      [y(1.33), 0.022, 0.015, 0.048, -0.156], [y(1.42), 0.02, 0.014, 0.048, -0.15],
    ], 0.008, [0.006, 0.006]),
    // Folded hood on the upper back, burgundy lined.
    solid(robe, cut, [
      [y(1.25), 0.26, 0.10, 0, 0.17], [y(1.33), 0.30, 0.12, 0, 0.18], [y(1.42), 0.25, 0.10, 0, 0.165],
    ], 0.04, [0.02, 0.03]),
    solid(harryColors.hoodLining, { ...cuts.block, turns: 2 }, [
      [y(1.29), 0.15, 0.03, 0, 0.228], [y(1.405), 0.13, 0.028, 0, 0.215],
    ], 0.018, [0.012, 0.014]),
    solid(edge, { ...cuts.block, turns: 2 }, [
      [y(1.25), 0.045, 0.035, -0.125, 0.188], [y(1.41), 0.04, 0.03, -0.12, 0.178],
    ], 0.014, [0.01, 0.01]),
    solid(edge, { ...cuts.block, turns: 2 }, [
      [y(1.25), 0.045, 0.035, 0.125, 0.188], [y(1.41), 0.04, 0.03, 0.12, 0.178],
    ], 0.014, [0.01, 0.01]),
  ]
  return pieces
}

function upperArmPieces(side: -1 | 1): Piece[] {
  const cut = cuts.block, robe = harryColors.robe
  return [
    solid(robe, cut, [
      [-0.28, 0.20, 0.205], [-0.20, 0.185, 0.19], [-0.06, 0.20, 0.20], [0.03, 0.19, 0.19],
    ], 0.036, [0.022, 0.03]),
    solid(harryColors.robeEdge, { ...cuts.block, turns: 2 }, [
      [-0.258, 0.20, 0.203, side * 0.005], [-0.235, 0.202, 0.205, side * 0.005],
    ], 0.022, [0.012, 0.012]),
  ]
}

function forearmPieces(): Piece[] {
  const cut = cuts.block, robe = harryColors.robe
  return [
    solid(robe, cut, [
      [-0.252, 0.225, 0.225], [-0.21, 0.225, 0.225], [-0.10, 0.20, 0.20], [0.02, 0.19, 0.19],
    ], 0.036, [0.02, 0.02]),
    // Burgundy cuff above the separate hand.
    solid(harryColors.robeEdge, { ...cuts.block, turns: 2 }, [
      [-0.258, 0.235, 0.235], [-0.212, 0.235, 0.235],
    ], 0.022, [0.015, 0.015]),
    solid(harryColors.shirt, { ...cuts.block, turns: 2 }, [
      [-0.272, 0.165, 0.165], [-0.25, 0.17, 0.17],
    ], 0.018, [0.01, 0.01]),
  ]
}

function handPieces(side: -1 | 1): Piece[] {
  return [
    solid(harryColors.skin, cuts.block, [
      [-0.105, 0.08, 0.072, 0, -0.006], [-0.04, 0.095, 0.10, 0, 0], [0.008, 0.085, 0.09, 0, 0],
    ], 0.032, [0.024, 0.022]),
    solid(harryColors.skin, cuts.block, [
      [-0.055, 0.034, 0.05, side * -0.055, -0.026], [-0.02, 0.036, 0.052, side * -0.058, -0.028],
    ], 0.014),
  ]
}

function pelvisPieces(): Piece[] {
  const y = (world: number) => world - harryRest.pelvis[1]
  return [
    solid(harryColors.trousers, cuts.block, [
      [y(0.82), 0.34, 0.23], [y(0.895), 0.36, 0.25], [y(0.96), 0.34, 0.23],
    ], 0.032, [0.022, 0.02]),
  ]
}

/** The long open coat is its own body object on the pelvis, kept apart from the legs. */
function coatPieces(): Piece[] {
  const y = (world: number) => world - harryRest.pelvis[1]
  const cut = cuts.block, robe = harryColors.robe, edge = harryColors.robeEdge
  const pieces: Piece[] = []
  for (const side of [-1, 1] as const) {
    // Side/front panels sit behind the trouser legs so the legs remain visible and separate.
    pieces.push(
      solid(robe, cut, [
        [y(0.145), 0.225, 0.28, side * 0.142, 0.06], [y(0.285), 0.22, 0.28, side * 0.14, 0.06],
        [y(0.445), 0.215, 0.28, side * 0.137, 0.058], [y(0.70), 0.21, 0.28, side * 0.132, 0.05],
        [y(0.93), 0.19, 0.30, side * 0.132, 0.01], [y(0.98), 0.21, 0.30, side * 0.13, 0.0],
      ], 0.034, [0.02, 0.02]),
      // Back overlap so the two panels read as one robe from behind.
      solid(robe, cut, [
        [y(0.145), 0.19, 0.075, side * 0.04, 0.19], [y(0.5), 0.18, 0.075, side * 0.045, 0.185],
        [y(0.92), 0.17, 0.075, side * 0.055, 0.158],
      ], 0.02, [0.012, 0.012]),
      // Burgundy front edge and narrow red hem above the shoes.
      solid(edge, { ...cuts.block, turns: 2 }, [
        [y(0.145), 0.018, 0.015, side * 0.046, -0.076], [y(0.19), 0.02, 0.016, side * 0.046, -0.08],
        [y(0.55), 0.02, 0.016, side * 0.044, -0.082], [y(0.86), 0.018, 0.016, side * 0.043, -0.1],
      ], 0.007, [0.006, 0.006]),
      solid(edge, { ...cuts.block, turns: 2 }, [
        [y(0.145), 0.232, 0.29, side * 0.142, 0.06], [y(0.19), 0.235, 0.29, side * 0.142, 0.06],
      ], 0.018, [0.012, 0.012]),
      solid(edge, { ...cuts.block, turns: 2 }, [
        [y(0.145), 0.19, 0.075, side * 0.04, 0.19], [y(0.19), 0.19, 0.075, side * 0.04, 0.19],
      ], 0.016, [0.01, 0.01]),
    )
  }
  return pieces
}

function thighPieces(_side: -1 | 1): Piece[] {
  return [
    // Trousers stay on the thigh, apart from the coat object.
    solid(harryColors.trousers, cuts.block, [
      [-0.41, 0.15, 0.175], [-0.35, 0.16, 0.185], [-0.15, 0.17, 0.20], [0.02, 0.165, 0.19],
    ], 0.032, [0.02, 0.02]),
  ]
}

function shinPieces(): Piece[] {
  return [
    solid(harryColors.trousers, cuts.block, [
      [-0.37, 0.125, 0.15], [-0.32, 0.135, 0.16], [-0.18, 0.145, 0.17], [0.02, 0.145, 0.17],
    ], 0.027, [0.02, 0.022]),
  ]
}

function footPieces(): Piece[] {
  return [
    solid(harryColors.shoes, cuts.block, [
      [-0.12, 0.135, 0.27, 0, -0.025], [-0.09, 0.145, 0.29, 0, -0.03],
      [-0.02, 0.135, 0.27, 0, -0.02], [0.015, 0.115, 0.18, 0, 0],
    ], 0.032, [0.022, 0.02]),
    solid(harryColors.sole, { ...cuts.block, turns: 2 }, [
      [-0.12, 0.14, 0.28, 0, -0.03], [-0.095, 0.145, 0.29, 0, -0.03],
    ], 0.016, [0.01, 0.01]),
  ]
}

function makeFigureMesh(
  scene: Scene,
  geometry: ReturnType<typeof makeGeometry>,
  name: string,
  pieces: readonly Piece[],
  material: StandardMaterial,
  parent: TransformNode,
) {
  const mesh = geometry.figure(name, pieces, material)
  mesh.parent = parent
  mesh.isPickable = false
  return mesh
}

function makeFallbackPistolGeometry(): Piece[] {
  const slide = harryColors.slide, frame = harryColors.frame, dark = harryColors.sights
  const piece = (hex: string, shape: Shape): Piece => ({ hex, shape })
  const bar = (hex: string, rings: readonly (readonly [number, number, number, number, number])[], look?: Parameters<typeof loftData>[1]) =>
    piece(hex, loftData(rings, { sides: 12, square: 3, smooth: 2, ends: 0.25, ...(look ?? {}) }))
  return [
    // Long silver upper profile.
    bar(slide, [[0, 0.052, 0.06, 0.018, 0.024], [0, 0.052, -0.15, 0.018, 0.024], [0, 0.052, -0.19, 0.016, 0.021]]),
    piece(slide, placed(turnedData([[0, -0.03], [0.016, -0.028], [0.018, 0], [0.016, 0.028], [0, 0.03]], 12), -0.0, 0.052, -0.195, [Math.PI / 2, 0, 0])),
    // Lower frame, angled grip and curved trigger guard.
    bar(frame, [[0, 0.006, 0.045, 0.016, 0.018], [0, 0.006, -0.105, 0.016, 0.018]]),
    bar(frame, [[0, -0.014, 0.008, 0.019, 0.026], [0, -0.048, 0.022, 0.020, 0.028], [0, -0.086, 0.038, 0.019, 0.028]]),
    bar(frame, [[0, -0.012, -0.095, 0.006, 0.006], [0, -0.048, -0.09, 0.006, 0.006], [0, -0.06, -0.05, 0.006, 0.006], [0, -0.045, -0.02, 0.006, 0.006]], { ends: 0.5 }),
    bar(dark, [[0, -0.022, -0.055, 0.004, 0.004], [0, -0.045, -0.048, 0.004, 0.004]], { sides: 8 }),
    // Dark sights.
    piece(dark, placed(eggData(0.026, 0.014, 0.022), 0, 0.082, 0.045)),
    piece(dark, placed(eggData(0.014, 0.014, 0.022), 0, 0.082, -0.165)),
    piece(dark, placed(eggData(0.022, 0.018, 0.022), 0, 0.072, 0.068)),
  ]
}

export function createHarryModel(
  scene: Scene,
  geometry: ReturnType<typeof makeGeometry>,
  loader: typeof loadGlb = loadGlb,
  mount?: TransformNode,
) {
  const root = new TransformNode('harry model', scene)
  if (mount) root.parent = mount
  const bodyMaterial = geometry.paint('harry figure', '#ffffff')
  attachFlatTone(bodyMaterial, { figure: true })
  const nodes = new Map<HarryJointName, TransformNode>()
  for (const name of harryJointNames) {
    const node = new TransformNode(`harry ${name}`, scene)
    const parent = harryParent[name]
    if (parent) node.parent = nodes.get(parent)!
    else node.parent = root
    const position = localJoint(name)
    node.position.set(position.x, position.y, position.z)
    nodes.set(name, node)
  }
  const joints = Object.fromEntries(harryJointNames.map((name) => [name, nodes.get(name)!])) as HarryJoints
  const mesh = (name: string, pieces: readonly Piece[]) => makeFigureMesh(scene, geometry, `harry ${name}`, pieces, bodyMaterial, joints[name as HarryJointName]!)
  mesh('pelvis', pelvisPieces())
  const coat = makeFigureMesh(scene, geometry, 'harry coat', coatPieces(), bodyMaterial, joints.pelvis)
  coat.name = 'harry coat'
  mesh('torso', torsoPieces())
  mesh('head', headPieces())
  for (const side of [-1, 1] as const) {
    const suffix = side > 0 ? 'R' : 'L'
    mesh(`arm${suffix}` as HarryJointName, upperArmPieces(side))
    mesh(`forearm${suffix}` as HarryJointName, forearmPieces())
    mesh(`hand${suffix}` as HarryJointName, handPieces(side))
    mesh(`thigh${suffix}` as HarryJointName, thighPieces(side))
    mesh(`shin${suffix}` as HarryJointName, shinPieces())
    mesh(`foot${suffix}` as HarryJointName, footPieces())
  }

  // Pistol grip anchored to the right hand: the top of the handle sits at the
  // wrist and the handle runs down through the middle of the fist, with the
  // barrel pointing along the hand's -Z so the palm wraps the grip itself.
  const grip = new TransformNode('harry pistol grip', scene)
  grip.parent = joints.handR
  grip.position.set(0, 0, -0.025)
  const pistolRoot = new TransformNode('harry pistol root', scene)
  pistolRoot.parent = grip
  pistolRoot.scaling.setAll(harryPistolScale)
  const muzzle = new TransformNode('harry pistol muzzle', scene)
  muzzle.parent = pistolRoot
  muzzle.position.set(0, 0.052, -0.213)
  const support = new TransformNode('harry pistol support', scene)
  support.parent = pistolRoot
  support.position.set(-0.028, -0.024, 0.012)
  const gripAnchor = grip

  const slideMaterial = geometry.paint('harry pistol slide', pistolFinishColors.bright.slide)
  const frameMaterial = geometry.paint('harry pistol frame', pistolFinishColors.bright.frame)
  const sightMaterial = geometry.paint('harry pistol sights', pistolFinishColors.bright.sights)
  attachFlatTone(slideMaterial, { figure: true })
  attachFlatTone(frameMaterial, { figure: true })
  attachFlatTone(sightMaterial, { figure: true })
  const pistolMaterials: Record<'slide' | 'frame' | 'sights', StandardMaterial> = {
    slide: slideMaterial, frame: frameMaterial, sights: sightMaterial,
  }
  const fallback = geometry.item('harry pistol fallback', makeFallbackPistolGeometry(), 0, 0, 0, bodyMaterial)
  fallback.parent = pistolRoot
  fallback.isPickable = false

  let selectedFinish: HarryFinish = 'bright'
  let fallbackActive = true
  function applyFinish(finish: HarryFinish) {
    selectedFinish = finish
    const colors = pistolFinishColors[finish]
    slideMaterial.diffuseColor.copyFrom(Color3.FromHexString(colors.slide))
    frameMaterial.diffuseColor.copyFrom(Color3.FromHexString(colors.frame))
    sightMaterial.diffuseColor.copyFrom(Color3.FromHexString(colors.sights))
  }
  applyFinish(selectedFinish)

  function materialFor(name: string | undefined): StandardMaterial {
    const key = (name ?? '').toLowerCase()
    if (key.includes('sight') || key.includes('trigger') || key.includes('dark')) return sightMaterial
    if (key.includes('frame') || key.includes('grip') || key.includes('lower')) return frameMaterial
    return slideMaterial
  }

  const abort = new AbortController()
  scene.onDisposeObservable.addOnce(() => abort.abort())
  const url = pistolUrl
  const ready = (async () => {
    let asset: AssetContainer | undefined
    try {
      asset = await loader(scene, url, abort.signal)
      if (scene.isDisposed) return false
      const meshes = asset.meshes.filter((item) => item.getTotalVertices() > 0)
      if (!meshes.length) throw Error('Empty pistol model')
      asset.addAllToScene()
      for (const item of meshes) {
        item.material = materialFor(item.material?.name)
        item.parent = pistolRoot
        item.isPickable = false
      }
      fallback.setEnabled(false)
      fallbackActive = false
      applyFinish(selectedFinish)
      asset = undefined
      return true
    } catch (error) {
      if (!scene.isDisposed) console.warn('Harry pistol using fallback', error)
      return false
    } finally {
      asset?.dispose()
    }
  })()

  return {
    root,
    joints,
    anchors: { grip: gripAnchor, muzzle, support },
    pistolRoot,
    pistolMaterials,
    ready,
    usingFallback: () => fallbackActive,
    select(finish: HarryFinish) { applyFinish(finish) },
    finish: () => selectedFinish,
    rig: (): HarryRig => ({ joints, basePelvisY: harryLimb.pelvisY }),
  }
}

export type HarryModel = ReturnType<typeof createHarryModel>
export type HarryPistolRest = { muzzle: readonly [number, number, number]; support: readonly [number, number, number] }

/** Slightly larger than life so the pistol reads well in the block hand. */
export const harryPistolScale = 1.12

export const harryPistolRest: HarryPistolRest = {
  muzzle: [0, 0.052, -0.213],
  support: [-0.028, -0.024, 0.012],
}
