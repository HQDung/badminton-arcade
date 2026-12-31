// What the one button does where the walker stands. Asked every frame.
import { byTheCart, houseShelf, inWater, levelTable, mapNow } from '../../../otherSide.ts'
import { culmNear } from '../gameplay/culms.ts'
import { lanternNear } from '../gameplay/jungle.ts'
import { mine, placesLeft, rushesBegun, padCost, stoneNear, storming, type Guard } from '../gameplay/guard.ts'

const near = (g: Guard, x: number, z: number, within: number) => (g.me.x - x) * (g.me.x - x) + (g.me.z - z) * (g.me.z - z) < within * within

/** The friend at hand that one may lift, or -1. */
export function nearestPost(g: Guard) {
  let found = -1, best = 1.5 * 1.5
  for (let i = 0; i < g.posts.length; i++) {
    const post = g.posts[i], d = (post.x - g.me.x) * (post.x - g.me.x) + (post.z - g.me.z) * (post.z - g.me.z)
    if (!post.on || d >= best || !mine(g, post)) continue
    best = d
    found = i
  }
  return found
}

function foeClose(g: Guard) {
  for (let i = 0; i < g.foes.length; i++) if (g.foes[i].on && g.foes[i].hp > 0 && near(g, g.foes[i].x, g.foes[i].z, 3)) return true
  return false
}

function padAhead(g: Guard) {
  const x = g.me.x - Math.sin(g.me.yaw) * 1.6, z = g.me.z - Math.cos(g.me.yaw) * 1.6
  for (let i = 0; i < g.pads.length; i++) if ((x - g.pads[i].x) * (x - g.pads[i].x) + (z - g.pads[i].z) * (z - g.pads[i].z) < 1.44 * 4) return true
  return g.pads.length >= 8
}

/** Zombies still to fall. */
export function leftOf(g: Guard) {
  if (g.phase !== 'wave') return 0
  let left = g.kinds.length - g.sent
  for (let i = 0; i < g.foes.length; i++) if (g.foes[i].on && g.foes[i].hp > 0 && g.foes[i].camp < 0) left++
  return left
}

/** Whether a place fell a moment ago. */
export const struckNow = (g: Guard) => g.struck < 2.5

/** The place that was bitten last, if that was a moment ago, or -1. A bite lands every second and a half. */
export function hitNow(g: Guard) {
  if (g.phase !== 'wave') return -1
  let found = -1, best = 2
  for (let i = 0; i < g.areas.length; i++) {
    if (g.areas[i].hold <= 0 || g.areas[i].hurt >= best) continue
    best = g.areas[i].hurt
    found = i
  }
  return found
}

/** How many friends stand. */
export function standing(g: Guard) {
  let count = 0
  for (let i = 0; i < g.posts.length; i++) if (g.posts[i].on) count++
  return count
}

/** Everything else the HUD shows, as one number, so that a quiet frame makes nothing. */
export function stamp(g: Guard, act: number, room: boolean) {
  let dark = 0, held = 0
  for (let i = 0; i < g.areas.length; i++) if (g.areas[i].hold <= 0) dark |= 1 << i
  if (g.carrying) for (let i = 0; i < g.mates.length; i++) if (g.mates[i].id === g.carrying) held = i + 1
  const phase = g.phase === 'calm' ? 0 : g.phase === 'wave' ? 1 : g.phase === 'won' ? 2 : 3
  let lit = 0
  for (let i = 0; i < g.lit.length; i++) if (g.lit[i]) lit++
  return (lit + g.pads.length) * 1e-6 + (struckNow(g) ? 0.5 : 0) + (storming(g) ? 0.25 : 0) + leftOf(g) / 256 + act + 16 * (g.me.power + 4 * (placesLeft(g) + 8 * (rushesBegun(g) + g.turn * 8 + 64 * (phase + 4 * ((room ? 1 : 0) + 2 * ((g.me.down ? 1 : 0) + 2 * (held + 8 * (dark + 64 * g.light))))))))
}

/** An index into `acts` of houseGuard.ts: swing, put, lift, table, book, pour, pad, kindle, fell, take a lantern, set it down. */
export function actAt(g: Guard, book: boolean) {
  if (g.carrying) return 1
  if (g.bearing >= 0) return 10
  if (g.phase === 'wave' && g.broth.full && byTheCart(g.me.x, g.me.z)) return 5
  if (g.phase === 'wave' && culmNear(g) >= 0) return 8
  const playing = g.phase === 'calm' || g.phase === 'wave'
  if (playing && g.lit.length && stoneNear(g) >= 0) return 7
  if (playing && lanternNear(g) >= 0) return 9
  // Facing water with light to spare: a lily pad.
  if (playing && g.light >= padCost && nearestPost(g) < 0 && inWater(g.me.x - Math.sin(g.me.yaw) * 1.6, g.me.z - Math.cos(g.me.yaw) * 1.6) && !padAhead(g)) return 6
  // Where water rises or bamboo comes down one may carry friends off in the fight too, but never instead of a blow at a zombie close by.
  if (g.phase === 'wave' && (g.level.dam || g.level.windy)) return nearestPost(g) >= 0 && !foeClose(g) ? 2 : 0
  if (g.phase !== 'calm') return 0
  if (mapNow() !== 1) return nearestPost(g) >= 0 ? 2 : 0
  if (near(g, levelTable.x, levelTable.z, 1.5)) return 3
  if (book && near(g, houseShelf.x, houseShelf.z, 1.5)) return 4
  return nearestPost(g) >= 0 ? 2 : 0
}
