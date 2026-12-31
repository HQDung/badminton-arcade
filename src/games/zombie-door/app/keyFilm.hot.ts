// The film at the gate once every place is lost: its leaves fall shut, the pieces of the key come flying and
// close into the great key, the first of the zombies takes it, opens the lock, and they all flood through.
// Times and places only; houseLook.hot.ts moves the eye and the zombies by it, keyArt.hot.ts draws the rest.
// Runs every frame, so nothing here may allocate.
import { zombieJoints } from '../../../doorShapes'
import { otherGate } from '../../../otherSide'
import { thickOf, type Foe, type Guard } from '../gameplay/guard'

/** Seconds from the last place falling: when each part begins, and how long it takes. */
export const film = {
  shut: 0.25, shutLong: 0.55, gather: 0.5, gatherLong: 1.9, merge: 2.4, take: 3.5, takeLong: 0.7, walk: 4.2, walkLong: 0.8, turn: 5, turnLong: 0.7,
  open: 5.7, burst: 5.85, burstLong: 0.55, flood: 6.1, floodLong: 1.7,
} as const
/** The last picture stays until the city is shown. */
export const lostFor = film.flood + film.floodLong

export const smooth = (k: number) => k * k * (3 - 2 * k)
/** How much of something that begins at `from` is done, eased. */
export const part = (t: number, from: number, long: number) => smooth(Math.max(0, Math.min(1, (t - from) / long)))

/** Where the pieces meet, and the lock on the leaves; metres from the middle of the gate. */
export const meet = { y: 3.9, z: -3.1 }, lock = { y: 1.62, z: -0.68 }
/** How big the great key is in the air and in the hand, and how far its tip reaches from where it is held. */
export const keySize = { air: 1.15, hand: 0.72 }, reach = 1.62 * keySize.hand
/** From the shoulder to the hand of a zombie, before it is scaled. */
const armLong = 0.53
const zombieSize = 1.08
/** How much bigger one is drawn for each time tougher it is. */
const grows = 0.1
/** The one who leads them all is never small. */
const leads = 1.5

/** How big one is drawn. */
export const sizeOf = (foe: Foe, thick: number) => zombieSize * (1 + (thick - 1) * grows) * (foe.kind === 'trum' ? 2.1 : foe.kind === 'to' ? 1.5 : foe.kind === 'nhanh' ? 0.9 : 1)
/** Grows to its full size as it steps up. */
export function leaderSize(g: Guard, t: number) {
  const own = sizeOf(g.foes[g.through], thickOf(g.level))
  return own + (Math.max(own, leads) - own) * part(t, 0, 1)
}
/** How far its key arm is raised: up towards the key, then ahead at the height of the lock. 0 hangs down, a quarter turn is straight ahead. */
export function armUp(size: number, t: number) {
  const ahead = Math.acos(Math.max(0.05, Math.min(0.95, (zombieJoints.armR[1] * size - lock.y) / (armLong * size))))
  return ahead + (2.55 - ahead) * part(t, film.merge, 0.6) * (1 - part(t, film.take + 0.2, film.takeLong))
}
/** Where the hand is, before one who looks at the gate. */
export const handX = (size: number) => zombieJoints.armR[0] * size
export const handY = (size: number, up: number) => zombieJoints.armR[1] * size - Math.cos(up) * armLong * size
export const handZ = (size: number, up: number) => zombieJoints.armR[2] * size + Math.sin(up) * armLong * size

/** Puts everybody where the film wants them. */
export function castFilm(g: Guard, t: number, dt: number) {
  if (g.through < 0) return
  const { x, z } = otherGate, k = part(t, film.flood, film.floodLong), run = Math.max(0, Math.min(1, (t - film.flood) / film.floodLong)), size = leaderSize(g, t), at = lock.z - reach - handZ(size, armUp(size, film.walk + film.walkLong))
  let n = 0
  for (let i = 0; i < g.foes.length; i++) {
    const foe = g.foes[i]
    if (!foe.on) continue
    let toX: number, toZ: number, yaw = Math.PI
    if (i === g.through) {
      // Beside the key until it is whole, under it, then up to the lock with it, and first through the gate.
      toX = x - handX(size) * (1 - k) - 1.75 * (1 - part(t, film.take - 0.3, 0.8))
      toZ = z + (at - 1.5) + 1.5 * part(t, film.walk, film.walkLong) + (2.2 - at) * run
    } else {
      const row = Math.ceil(++n / 3), side = n % 2 ? 1 : -1, back = Math.floor((n - 1) / 2)
      if (run) {
        // They stream in behind it, two or three abreast.
        toX = x + ((n - 1) % 3 - 1) * 0.85 + (row % 2 ? 0.2 : -0.2)
        toZ = z - 2.6 - row * 0.95 + 4.4 * run
      } else {
        // Until then they stand to both sides and look on, so that the lock is seen.
        toX = x + side * (2.9 + back % 3 * 0.95)
        toZ = z - 2.7 - Math.floor(back / 3) * 1.15 - back % 3 * 0.3
        yaw = Math.PI - side * 0.7
      }
    }
    // Whoever is about runs up; whoever is far off, behind the house, is simply there.
    const near = Math.hypot(foe.x - toX, foe.z - toZ) < 14 ? 1 - Math.exp(-dt * (i === g.through && !run ? 9 : 5)) : 1
    foe.x += (toX - foe.x) * near
    foe.z += (toZ - foe.z) * near
    foe.yaw = yaw
    foe.still = foe.bite = foe.hung = foe.rise = 0
    foe.camp = -1
    foe.hurt = 9
  }
}
