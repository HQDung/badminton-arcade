// The bullets of whoever fights with a pistol, for everybody in the room: a short bright streak for a single one, and three golden
// comets that swing out and close in on their zombies for the charged shot. Only drawn: who is hit is for the rules (`shoot` in
// guard.hot.ts). Runs every frame, so nothing here may allocate.
import { otherGround } from '../../../otherSide'
import { gun, mostPeople, targets, type Guard, type Me } from '../gameplay/guard'
import { put, scatter, type GuardArt } from './guardArt.hot'

const most = mostPeople * gun.bullets
const x0 = new Float32Array(most), y0 = new Float32Array(most), z0 = new Float32Array(most), x1 = new Float32Array(most), y1 = new Float32Array(most), z1 = new Float32Array(most)
/** Seconds on its way, or -1; how far it swings out to its side; whether it is a golden one and whether somebody is there to be hit. */
const t = new Float32Array(most).fill(-1), side = new Float32Array(most), golden = new Uint8Array(most), hits = new Uint8Array(most)
/** How long each person's last blow was ago when it was drawn last. */
const swung = new Float32Array(mostPeople).fill(9)
const aimed = new Int16Array(gun.bullets)
/** Where the muzzle is: metres ahead, to the right and up. Seconds a bullet flies, and its burst stands. */
const muzzle = { ahead: 0.8, right: 0.07, up: 1.3 }, flies = 0.13, comet = 0.24, bursts = 0.2, trail = 7

function launch(art: GuardArt, g: Guard, me: Me, i: number) {
  const ax = -Math.sin(me.yaw), az = -Math.cos(me.yaw), found = targets(g, me, aimed), bullets = me.triple ? gun.bullets : 1
  const x = me.x + ax * muzzle.ahead - az * muzzle.right, z = me.z + az * muzzle.ahead + ax * muzzle.right, y = otherGround(me.x, me.z) + muzzle.up
  for (let k = 0; k < bullets; k++) {
    const at = i * gun.bullets + k, foe = found > 0 ? g.foes[aimed[k % found]] : null
    x0[at] = x
    y0[at] = y
    z0[at] = z
    x1[at] = foe ? foe.x : x + ax * (gun.far - 1) - az * (k - (bullets - 1) / 2) * 1.6
    z1[at] = foe ? foe.z : z + az * (gun.far - 1) + ax * (k - (bullets - 1) / 2) * 1.6
    y1[at] = foe ? otherGround(foe.x, foe.z) + 1.05 : y
    side[at] = me.triple ? (k - 1) * 1.1 : 0
    golden[at] = me.triple ? 1 : 0
    hits[at] = foe ? 1 : 0
    t[at] = 0
  }
  if (me.triple) scatter(art.gold, x, y - 0.2, z, 12, 2.2, 1, 0.4)
}

/** Puts one thing of a bullet where it is at `p`, from 0 to 1 of its way. */
function along(layer: GuardArt['bullet'], at: number, p: number, size: number) {
  const dx = x1[at] - x0[at], dz = z1[at] - z0[at], long = Math.sqrt(dx * dx + dz * dz) || 1, out = Math.sin(p * Math.PI) * side[at], turn = Math.cos(p * Math.PI) * Math.PI * side[at] / long
  put(layer, x0[at] + dx * p - dz / long * out, y0[at] + (y1[at] - y0[at]) * p + Math.abs(out) * 0.3, z0[at] + dz * p + dx / long * out, Math.atan2(dx, dz) - Math.atan(turn), 0, 0, size)
}

export function drawBullets(art: GuardArt, g: Guard, dt: number) {
  for (let i = 0; i < g.people.length; i++) {
    const me = g.people[i]
    if (me.hero.gun && !me.gone && swung[i] < gun.from && me.swing >= gun.from && me.swing < gun.rest) launch(art, g, me, i)
    swung[i] = me.swing
  }
  for (let at = 0; at < most; at++) {
    if (t[at] < 0) continue
    const gold = golden[at] === 1, long = gold ? comet : flies, before = t[at]
    art.alive++
    // The star at the muzzle, one for all three.
    if (at % gun.bullets === 0 && before < 0.14) put(art.burst, x0[at], y0[at], z0[at], before * 9, before * 5, 0, (gold ? 0.75 : 0.5) * (1 - before / 0.16))
    if (before < long) {
      const p = before / long
      along(gold ? art.comet : art.bullet, at, p, 1)
      for (let k = 1; gold && k <= trail; k++) if (p - k * 0.05 > 0) along(art.trail, at, p - k * 0.05, 1 - k / (trail + 1))
    } else if (hits[at]) {
      const p = (before - long) / bursts
      if (gold) put(art.burst, x1[at], y1[at], z1[at], at + p * 2, p, 0, Math.sin(Math.min(1, p + 0.15) * Math.PI) * 0.95)
      if (gold) put(art.wave, x1[at], otherGround(x1[at], z1[at]) + 0.06, z1[at], 0, 0, 0, 0.25 + p * 0.95)
    }
    t[at] += dt
    if (before < long && t[at] >= long && hits[at]) scatter(gold ? art.gold : art.sparks, x1[at], y1[at] - 0.2, z1[at], gold ? 10 : 5, gold ? 2.4 : 1.5, 1.6, gold ? 0.5 : 0.3)
    if (t[at] >= long + (gold ? bursts : 0.06)) t[at] = -1
  }
}
