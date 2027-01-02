// The fight of a room as this phone draws it: between two words from the server everything goes on by itself. Runs every frame,
// so nothing here may allocate. What is heard is written by houseMirror.ts.
import type { Guard } from '../gameplay/guard'

/** Where things came from and are going, by their index: x, z and the heading. */
export type Track = { x0: Float64Array; z0: Float64Array; yaw0: Float64Array; x1: Float64Array; z1: Float64Array; yaw1: Float64Array }
export type Mirror = {
  foes: Track; posts: Track; people: Track; shots: Track; drops: Track
  /** Whom something hit since the last frame: the drawing makes sparks of a hurt that is exactly 0 seconds old. */
  hit: Uint8Array
  /** Seconds since the last word, and how long the way from one to the next takes. */
  t: number; long: number
}
/** Whoever is said to be farther off than this did not walk there. */
const jump = 3

const ahead = (n: number, dt: number) => Math.max(0, n - dt)
/** A new place for one thing: from where it is drawn now, or straight there. */
export function towards(track: Track, i: number, thing: { x: number; z: number; yaw?: number }, x: number, z: number, yaw: number, fresh: boolean) {
  if (i >= track.x0.length || fresh || (x - thing.x) * (x - thing.x) + (z - thing.z) * (z - thing.z) > jump * jump) {
    thing.x = x
    thing.z = z
    if (thing.yaw !== undefined) thing.yaw = yaw
  }
  if (i >= track.x0.length) return
  track.x0[i] = thing.x
  track.z0[i] = thing.z
  track.yaw0[i] = thing.yaw ?? 0
  track.x1[i] = x
  track.z1[i] = z
  track.yaw1[i] = yaw
}
function along(track: Track, i: number, k: number, thing: { x: number; z: number; yaw?: number }) {
  if (i >= track.x0.length) return
  thing.x = track.x0[i] + (track.x1[i] - track.x0[i]) * k
  thing.z = track.z0[i] + (track.z1[i] - track.z0[i]) * k
  if (thing.yaw === undefined) return
  const turn = track.yaw1[i] - track.yaw0[i]
  thing.yaw = track.yaw0[i] + Math.atan2(Math.sin(turn), Math.cos(turn)) * k
}

/** `self` walks by themself and is left alone. */
export function stepMirror(m: Mirror, g: Guard, self: number, dt: number) {
  m.t += dt
  const k = Math.min(1, m.t / m.long), fights = g.phase === 'wave'
  for (let i = 0; i < g.people.length; i++) {
    const me = g.people[i]
    me.swing += dt
    me.charge += dt
    // Up again only once the room says so.
    if (me.down > 0) me.down = Math.max(0.01, me.down - dt)
    me.fast = ahead(me.fast, dt)
    if (i !== self) along(m.people, i, k, me)
    if (me.bearing < 0 || me.bearing >= g.lanterns.length) continue
    g.lanterns[me.bearing].x = me.x
    g.lanterns[me.bearing].z = me.z
  }
  for (let i = 0; i < g.foes.length; i++) {
    const foe = g.foes[i]
    if (!foe.on) continue
    along(m.foes, i, k, foe)
    foe.hurt = m.hit[i] ? 0 : foe.hurt + dt
    m.hit[i] = 0
    if (foe.bite > 0) foe.bite += dt
    foe.still = ahead(foe.still, dt)
    foe.rise = ahead(foe.rise, dt)
  }
  for (let i = 0; i < g.posts.length; i++) {
    const post = g.posts[i]
    if (!post.on) continue
    along(m.posts, i, k, post)
    post.act += dt
    if (fights && !post.asleep && !post.go) post.wait -= dt
  }
  for (let i = 0; i < g.shots.length; i++) {
    const shot = g.shots[i]
    if (!shot.on) continue
    shot.t += dt
    if (shot.id === 'chuoi') {
      along(m.shots, i, k, shot)
      continue
    }
    // A thrown fruit flies its whole way here; where it lands the room says who was hit.
    const far = Math.min(1, shot.t / shot.long)
    shot.x = shot.x0 + (shot.x1 - shot.x0) * far
    shot.z = shot.z0 + (shot.z1 - shot.z0) * far
  }
  for (let i = 0; i < g.drops.length; i++) if (g.drops[i].on) {
    along(m.drops, i, k, g.drops[i])
    g.drops[i].t += dt
  }
  for (let i = 0; i < g.fires.length; i++) if (g.fires[i].on) g.fires[i].left = Math.max(0.01, g.fires[i].left - dt)
  for (let i = 0; i < g.areas.length; i++) g.areas[i].hurt += dt
  g.struck += dt
  g.sinceWashed += dt
  g.broth.left = ahead(g.broth.left, dt)
  if (fights) g.wait = ahead(g.wait, dt)
}
