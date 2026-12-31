// Draws the key of the gate: a piece over every place, over the head of a zombie once
// they have it, and the film that ends a lost level. Runs every frame, so nothing here may allocate.
import { areas, otherGate, otherGround } from '../../../otherSide'
import { placeOpen, type Guard } from '../gameplay/guard'
import { armUp, film, handX, handY, handZ, keySize, leaderSize, lock, meet, part } from '../app/keyFilm.hot'
import { put, scatter, type GuardArt } from './guardArt.hot'

const upright = Math.PI / 2
/** How big a piece is over its place, over a zombie and in the film; how high its bow floats, its tip just clear of the ground or of a head. */
const held = 1.25, taken = 0.95, flown = 0.85, long = 1.88, clear = 0.4, head = 2.25

/** From far off it is drawn bigger, up to nearly twice, so that it is still seen to be a key; close by it has its own size. */
const grown = (art: GuardArt, x: number, z: number) => Math.max(1, Math.min(1.9, Math.hypot(x - art.eyeX, z - art.eyeZ) / 15))

/** The turn that shows a piece from its flat side to whoever looks, swaying a little: never edge on, or it is but a stick. */
const facing = (art: GuardArt, x: number, z: number, sway: number) => Math.atan2(x - art.eyeX, art.eyeZ - z) + sway

/** The first of those who stay at a lost place, once it is there, or -1. */
function keeper(g: Guard, area: number) {
  for (let i = 0; i < g.foes.length; i++) {
    const foe = g.foes[i]
    if (foe.on && foe.hp > 0 && foe.camp === area && Math.abs(foe.x - foe.campX) + Math.abs(foe.z - foe.campZ) < 0.6) return i
  }
  return -1
}

export function drawPieces(art: GuardArt, g: Guard) {
  if (g.phase === 'lost') return
  const t = art.reduced ? 0 : art.time
  for (let i = 0; i < g.areas.length; i++) {
    if (!placeOpen(g, i)) continue
    const { x, z } = areas[i].lamp, { hold, hurt } = g.areas[i]
    if (hold > 0) {
      // It shakes while they bite.
      const shake = hurt < 0.6 && !art.reduced ? Math.sin(art.time * 46) * 0.16 * (1 - hurt / 0.6) : 0
      const size = held * grown(art, x, z)
      put(art.piece, x, otherGround(x, z) + clear + long * size + Math.sin(t * 1.7 + i * 2) * 0.07, z, 0, upright + shake, facing(art, x, z, Math.sin(t * 1.3 + i * 1.3) * 0.45), size)
    } else {
      // Theirs now: one of them holds it up.
      const k = keeper(g, i), px = k < 0 ? x : g.foes[k].x, pz = k < 0 ? z : g.foes[k].z, size = (k < 0 ? held : taken) * grown(art, px, pz)
      put(art.piece, px, otherGround(px, pz) + (k < 0 ? clear : head) + long * size + Math.sin(t * 5 + i) * 0.08, pz, 0, upright, facing(art, px, pz, Math.sin(t * 2.4 + i) * 0.4), size)
    }
  }
}

/** One moment of the film, `t` seconds in; `was` is the moment drawn before it. */
export function drawFilm(art: GuardArt, g: Guard, t: number, was: number) {
  const { x, z } = otherGate, ground = otherGround(x, z - 2), my = ground + meet.y, mz = z + meet.z
  if (t < film.merge) {
    let n = 0, count = 0
    for (let i = 0; i < g.areas.length; i++) if (placeOpen(g, i)) count++
    const come = part(t, film.gather, film.gatherLong), close = part(t, film.merge - 0.75, 0.7)
    for (let i = 0; i < g.areas.length; i++) {
      if (!placeOpen(g, i)) continue
      // From where its place lies, but never from so far that nobody sees it come.
      const { lamp } = areas[i], dx = lamp.x - x, dz = lamp.z - mz, far = Math.max(1, Math.sqrt(dx * dx + dz * dz)), from = Math.min(far, 9) / far
      const turn = n++ / count * Math.PI * 2, round = turn + come * 5 + t, out = 1.25 * (1 - close)
      const px = x + dx * from * (1 - come) + Math.cos(round) * out * come, pz = mz + dz * from * (1 - come) + Math.sin(round) * out * come, py = my + Math.sin(come * Math.PI) * 1.1
      put(art.piece, px, py, pz, 0, upright, facing(art, px, pz, Math.sin(round) * 0.5), flown)
      if (!art.reduced && t > film.gather && Math.floor(t * 14) !== Math.floor(was * 14)) scatter(art.gold, px, py - 0.5, pz, 1, 0.5, 0.4, 0.8)
    }
    put(art.flash, x, my - 0.7, mz + 0.5, 0, upright, 0, 0.6 + close * 1.4)
  } else {
    if (was < film.merge) scatter(art.gold, x, my - 0.6, mz, art.reduced ? 10 : 34, 3.4, 2.4, 1.3)
    const grown = part(t, film.merge, 0.45), since = t - film.merge, taken = part(t, film.take, film.takeLong), roll = part(t, film.turn, film.turnLong)
    // A burst of light as they meet, that stays about the key while it hangs there.
    put(art.flash, x, my - 0.7, mz + 0.5, 0, upright, 0, (since < 0.3 ? 2 + since * 9 : 4.7 - Math.min(1, (since - 0.3) * 2.2) * 2) * (1 - taken) + 0.001)
    let hx = x, hy = ground + lock.y, hz = z + lock.z - 1.62 * keySize.hand, pitch = 0
    if (g.through >= 0) {
      const { x: fx, z: fz } = g.foes[g.through], size = leaderSize(g, t), up = armUp(size, t)
      hx = fx + handX(size)
      hy = ground + handY(size, up)
      hz = fz + handZ(size, up)
      // Its tip finds the lock, however tall the one who holds it is.
      pitch = Math.asin(Math.max(-0.6, Math.min(0.6, (hy - ground - lock.y) / (1.62 * keySize.hand)))) * part(t, film.walk, film.walkLong)
    }
    const size = (keySize.air + (keySize.hand - keySize.air) * taken) * (0.55 + 0.45 * grown), spin = art.reduced ? 0 : (1 - taken) * (1 - part(t, film.take - 0.5, 0.5)) * since * 2.6
    put(art.great, x + (hx - x) * taken, my + (hy - my) * taken, mz + (hz - mz) * taken, 0, upright + (pitch - upright) * taken, spin + upright * taken + roll * Math.PI, size)
    if (was < film.open && t >= film.open) scatter(art.gold, x, ground + lock.y, z + lock.z - 0.2, art.reduced ? 6 : 18, 2.2, 1.8, 0.7)
  }
  drawLock(art, x, ground, z, t)
}

/** On the leaves as soon as they are shut; it springs open and falls. */
function drawLock(art: GuardArt, x: number, ground: number, z: number, t: number) {
  if (t < film.shut + film.shutLong) return
  const snap = part(t, film.shut + film.shutLong, 0.18), sprung = part(t, film.open, 0.12), fall = Math.max(0, t - film.open - 0.1), down = Math.max(0.2 - lock.y, -5.5 * fall * fall), rattle = !art.reduced && t > film.turn && t < film.open ? Math.sin(t * 60) * 0.05 : 0
  const size = 1.6 - 0.4 * snap, y = ground + lock.y + down, lz = z + lock.z - Math.min(0.5, fall * 0.9), tip = Math.min(1, fall * 2) * 1.3
  put(art.lock, x, y, lz, 0, -tip, rattle, size)
  put(art.shackle, x, y + sprung * 0.17, lz, sprung * 0.5, -tip, rattle, size)
}

/** How far the leaves are shut, and flung open again. */
export const shutNow = (t: number) => part(t, film.shut, film.shutLong)
export const burstNow = (t: number) => part(t, film.burst, film.burstLong)
