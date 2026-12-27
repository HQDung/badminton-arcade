// Per frame: how each quiet spirit holds itself through its visit. Where it
// stands comes from the rules; this gives it its own way of moving. No allocations.
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { EMERGE, FOLLOWING, LEAVING, spiritFade, TRICK, type SpiritVisit } from '../gameplay/cemeterySpirits'

export type SpiritRig = { kind: number; emerge: number; trick: number; startle: boolean; root: TransformNode; arms: TransformNode; head: TransformNode }

const ease = (t: number, from: number, to: number) => {
  const k = Math.max(0, Math.min(1, (t - from) / (to - from)))
  return k * k * (3 - 2 * k)
}
const mix = (a: number, b: number, k: number) => a + (b - a) * k
const steps = (t: number, rate: number, high: number) => Math.abs(Math.sin(t * rate)) * high

// Order as spiritIds: ferryman, bell keeper, paper, tall hat, well, fireflies,
// white dress, shadow, child, incense seller, scholar, lantern walk.
// Returns how much the island's light drops for a sudden one, 0..1.
export function moveSpirit(rig: SpiritRig, state: SpiritVisit, soft: boolean): number {
  const t = state.t
  const kind = rig.kind
  const p = state.p
  // How far out it has come, and how deep into its trick: up, held, and down.
  const out = state.phase === EMERGE ? ease(p, 0, rig.emerge) : 1
  const act = state.phase === TRICK ? ease(p, 0, 0.3) * (1 - ease(p, rig.trick - 0.5, rig.trick)) : 0
  const gone = state.phase === LEAVING ? ease(p, 0, spiritFade) : 0
  const going = state.phase === FOLLOWING ? 1 : 0
  let size = 1
  let tall = 1
  let y = 0
  let lie = 0
  let turn = 0
  let armX = 0
  let armZ = 0
  let headX = 0
  let headZ = Math.sin(t * 1.3) * 0.05
  if (kind === 0) {
    // Rocks with the water; bows low from the boat.
    y = Math.sin(t * 2) * 0.05
    lie = Math.sin(t * 1.5) * 0.03
    armX = Math.sin(t * 1.8) * 0.14 * (1 - act)
    headX = 0.55 * act
    size = 0.4 + 0.6 * out
  } else if (kind === 1) {
    // Up out of the ground; heavy steps; swings the log as at a bell.
    y = -1.7 * (1 - out) + steps(t, 5, 0.06) * going
    armX = -1.2 * act * Math.abs(Math.sin(p * 4.5))
    lie = 0.12 * act
  } else if (kind === 2) {
    // Stiff as card; then right in front, head on one side, arms flapping.
    headZ = 0.9 * act + 0.12
    armZ = Math.sin(p * 22) * 0.35 * act
    turn = Math.sin(t * 7) * 0.06 * going
    size = out
  } else if (kind === 3) {
    // Grows the whole while, then stoops over the visitor.
    tall = 0.35 + 0.6 * out + 0.12 * state.tricks + 0.35 * act
    lie = 0.34 * act
    headX = 0.4 * act
    y = Math.sin(t * 1.4) * 0.03
  } else if (kind === 4) {
    // Hauls itself out, scuttles on all fours, springs.
    y = mix(-1.2, 0, out) + Math.sin(out * Math.PI) * 0.9 + 0.55 * act * Math.abs(Math.sin(p * 5))
    armX = Math.sin(t * 13) * 0.3 * going
    lie = -0.5 * act
    headZ = Math.sin(t * 9) * 0.2 * (going + act)
  } else if (kind === 5) {
    // Drawn together out of loose motes; bursts wide and gathers again.
    size = 2.4 - 1.4 * out + 1.3 * act
    y = 0.12 + Math.sin(t * 2.4) * 0.08
    armX = -0.6 * act
    turn = t * 0.5 * act
  } else if (kind === 6) {
    // Glides a hand above the ground, sleeves lifting toward the visitor.
    y = 0.14 + Math.sin(t * 1.6) * 0.06 - (1 - out) * 1.6
    lie = 0.08 * going
    armX = -1.25 * act
    headZ = 0.12 + 0.45 * act
  } else if (kind === 7) {
    // Lies along the grass beside its owner, then stands up.
    y = 0.05
    lie = -1.5 * (1 - act)
    tall = 0.7 + 0.35 * act
    size = 0.5 + 0.5 * out
    armZ = 0.3 * act * Math.sin(p * 5)
  } else if (kind === 8) {
    // Skips round and round, then jumps with the pinwheel up.
    y = steps(t, 8, 0.18) * going + steps(p, 7, 0.4) * act
    turn = -Math.PI / 2 * going + act * p * 5
    armX = -0.5 * act
    size = out
  } else if (kind === 9) {
    // Trudges alongside, baskets swinging; bows and offers a stick.
    y = steps(t, 5, 0.05) * going
    armZ = Math.sin(t * 5) * 0.06 * going
    headX = 0.45 * act
    lie = 0.16 * act
    size = 0.2 + 0.8 * out
  } else if (kind === 10) {
    // Floats along at his desk; writes in the air with broad strokes.
    y = 0.05 + 0.3 * (going + act) + Math.sin(t * 1.7) * 0.06
    armX = Math.sin(p * 7) * 0.45 * act + Math.sin(t * 5) * 0.05
    armZ = Math.cos(p * 7) * 0.2 * act
    headX = 0.25 * (1 - act)
    size = 0.3 + 0.7 * out
  } else {
    // In file round the visitor; every lantern goes up at once.
    y = steps(t, 6, 0.08) * going
    turn = -Math.PI / 2
    armX = Math.sin(t * 2.2) * 0.04
    armZ = Math.sin(t * 3) * 0.06
    size = 0.2 + 0.8 * out
    if (act > 0) { y = steps(p, 5, 0.28) * act }
  }
  size = Math.max(0.001, size * (1 - gone))
  rig.arms.rotation.x = armX
  rig.arms.rotation.z = armZ
  rig.head.rotation.x = headX
  rig.head.rotation.z = headZ
  rig.root.position.x = state.x
  rig.root.position.y = y - gone * 0.6
  rig.root.position.z = state.z
  rig.root.rotation.x = lie
  rig.root.rotation.y = state.yaw + turn
  rig.root.scaling.x = size
  rig.root.scaling.y = size * tall
  rig.root.scaling.z = size
  return rig.startle ? (0.35 * out + 0.65 * act) * (1 - gone) * (soft ? 0.4 : 1) : 0
}
