// Where a friend can be put down. Asked every frame while one is carried, so nothing here may allocate.
import { areaAt, inWater, otherSolids, standGround } from '../../../otherSide.ts'
import type { Guard } from './guard'

/** Metres each friend keeps to itself, and from a wall. */
const apart = 1.2
const fromWall = 0.42

/** Whether a point lies in a lane whose place has fallen: zombies hold it for good, and nobody can do anything there. */
export function lostLand(g: Guard, x: number, z: number): boolean {
  const area = areaAt(x, z)
  return area >= 0 && g.areas[area].hold <= 0
}

/** Whether somebody can stand here: on this side's ground, in no lane that is lost, clear of walls and of the others. */
export function canStand(g: Guard, x: number, z: number): boolean {
  if (!(x >= standGround.x0 && x <= standGround.x1 && z >= standGround.z0 && z <= standGround.z1) || lostLand(g, x, z)) return false
  for (let i = 0; i < g.posts.length; i++) {
    const post = g.posts[i]
    if (post.on && (post.x - x) * (post.x - x) + (post.z - z) * (post.z - z) < apart * apart) return false
  }
  for (let i = 0; i < otherSolids.length; i++) {
    const r = otherSolids[i]
    if (x > r.x0 - fromWall && x < r.x1 + fromWall && z > r.z0 - fromWall && z < r.z1 + fromWall) return false
  }
  if (!inWater(x, z)) return true
  // On the water only a lily pad holds anybody up (guard.ts, padWide).
  for (let i = 0; i < g.pads.length; i++) if ((x - g.pads[i].x) * (x - g.pads[i].x) + (z - g.pads[i].z) * (z - g.pads[i].z) < 1.44) return true
  return false
}
