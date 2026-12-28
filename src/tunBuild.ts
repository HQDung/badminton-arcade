import type { Build } from './characterAppearance'
import type { TunRig } from './tunModel'
import { drawnLeg } from './tunSkin.hot'

/** The tall and big body: the club player's own skin on longer, broader bones, so it stays as smooth as the first one. */
const tall = { rise: 0.2, chest: [1.15, 1.2, 1.12], hips: [1.15, 1.1, 1.12], arm: [1.14, 1.3, 1.14], leg: 1.13, head: 1.04 } as const
const waist = 0.49
const drawn = [1, 1, 1] as const

/** Remembers the drawn joints of a player; the returned function moves them to a body. It leaves `rig.body.position` to its owner. */
export function buildOf(rig: TunRig) {
  const { arm, offArm, offLower, head, legs, skin } = rig
  const upper = [offArm, arm.upper].map((node) => ({ node, x: node.position.x, y: node.position.y }))
  const lower = [offLower, arm.lower, arm.hand].flatMap((node) => node ? [{ node, y: node.position.y }] : [])
  const hips = legs.map(({ leg }) => ({ node: leg, x: leg.position.x, y: leg.position.y }))
  const headY = head.position.y, pelvis = skin?.joints[0], torso = skin?.joints[1], pelvisY = pelvis?.position.y ?? 0, torsoY = torso?.position.y ?? 0
  return (build: Build) => {
    const big = build === 'tall', rise = big ? tall.rise : 0, [wide, high] = big ? tall.chest : [1, 1], up = (y: number) => waist + (y - waist) * high + rise
    for (const { node, x, y } of upper) { node.position.x = x * wide; node.position.y = up(y) }
    for (const { node, y } of lower) node.position.y = y * (big ? tall.arm[1] : 1)
    for (const { node, x, y } of hips) { node.position.x = x * wide; node.position.y = y + rise }
    head.position.y = up(headY)
    head.scaling.setAll(big ? tall.head : 1)
    if (!skin) return
    pelvis!.position.y = pelvisY + rise
    torso!.position.y = torsoY + rise
    // The hip and the ankle lie 0.31 m apart on the drawn body.
    skin.leg = drawnLeg * (big ? 1 + tall.rise / 0.31 : 1)
    skin.bones.forEach((bone, i) => {
      const [x, y, z] = !big ? drawn : i === 0 ? tall.hips : i === 1 ? tall.chest : i < 6 ? tall.arm : [tall.leg, 1, tall.leg]
      bone.scaling.set(x, y, z)
    })
  }
}
