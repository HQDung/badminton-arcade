// The trapeze in every frame: two bars, the one who flies and the partner. Nothing is made here.
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Show } from '../../gameplay/show'
import { angleOf, grabNow, otherSwing, ready, somersaultTime, type Trapeze } from '../../gameplay/trapeze'
import type { Performer } from '../performer'
import { size, type Pose } from '../performer.hot'
import { trapezeRope as rope } from '../propSizes'
import type { Light, Stage } from '../stage'

/** Where the bars hang, how high the net is, and how far the bar swings that waits with the partner. */
export const rigX = 2.4, rigY = 6, netHeight = 0.95, wait = 0.42
/** The lean of the ropes when they let go and when they land. */
export const leaves = 0.72, lands = 0.306
export type Bar = { side: -1 | 1; pivot: TransformNode; angle: number; grip: Light }
/** Where a body was last seen. When the movement changes, what is left between the old place and the new one melts away. */
export type Join = { who: Performer; seen: boolean; cut: boolean; place: Vector3; way: Quaternion; gap: Vector3; spin: Quaternion }
export type TrapezeScene = {
  stage: Stage
  star: Performer
  partner: Performer
  bars: Bar[]
  /** The way they will fly, to the other bar and into the hands: the dim one, and the bright one in the right moment. */ ways: Light[]
  meets: Light[]
  joins: Join[]
  upright: boolean
  time: number
  was: 'swing' | 'flight' | 'somersault' | 'fall' | 'won'
  leftAt: number
  leftSwing: number
  /** How far the partner has gone up to the bar, and on which side. */ hung: number
  partnerSide: number
  lit: number
}

// [out, up, ahead] for an arm, [apart, up, ahead] for a foot.
const hang: Pose = { arm: [0.26, 0.55, 0.8], foot: [0.08, 0, -0.02], head: [0, 0.12] }
const drawn: Pose = { arm: hang.arm, foot: [0.08, 0.13, 0.2], head: hang.head }
const kicked: Pose = { arm: hang.arm, foot: [0.07, 0.01, 0.1], head: hang.head }
const trailing: Pose = { arm: hang.arm, foot: [0.08, 0.05, -0.2], head: hang.head }
const flying: Pose = { arm: [0.45, 0.45, 0.75], foot: [0.13, 0.02, -0.12], head: [0, 0] }
const tucked: Pose = { arm: [0.3, -0.45, 0.8], foot: [0.09, 0.25, 0.2], head: [0, -0.35] }
const reaching: Pose = { arm: [0.16, 0.4, 0.95], foot: [0.08, 0.02, -0.12], head: [0, 0.2] }
const heldA: Pose = { arm: [0.2, 0.62, 0.75], foot: [0.08, 0.04, 0.12], head: [0, 0.2] }
const heldB: Pose = { arm: [0.2, 0.62, 0.75], foot: [0.08, 0.04, -0.14], head: [0, 0.2] }
const tumbling: Pose = { arm: [0.95, 0.5, 0.1], other: [0.95, 0.1, 0.5], foot: [0.18, 0.1, 0.16], foot2: [0.16, 0.05, -0.12], head: [0, 0.2] }
const standing: Pose = { arm: [0.95, 0.35, 0.2], foot: [0.1, 0, 0], head: [0, 0] }
const bowing: Pose = { arm: [0.35, -0.7, 0.6], other: [0.9, 0.1, -0.3], foot: [0.1, 0, 0], head: [0, -0.25] }
const cheering: Pose = { arm: [0.45, 0.95, 0.15], foot: [0.1, 0, 0], head: [0, 0.1] }
const watching: Pose = { arm: [0.3, -0.35, 0.8], foot: [0.09, 0, 0], head: [0, 0.35] }
/** Hanging by the knees. */
const kneeHang: Pose = { arm: [0.25, 0.9, 0.35], foot: [0.08, 0.19, -0.16], head: [0, 0.25] }
const kneeReach: Pose = { arm: [0.16, 0.4, 0.95], foot: [0.08, 0.19, -0.16], head: [0, 0.25] }

const tau = Math.PI * 2, lean = 0.42, knees = 0.27 * size, ground = netHeight - 0.16, landed = netHeight - 0.14
const clamp = (v: number) => Math.min(1, Math.max(0, v))
/** The way back is shorter than the way out, so that they stay in the picture of an upright phone. */
const drawnAngle = (a: number) => 0.65 * a + 0.35 * a * a / 0.72
const ease = (v: number) => { const t = clamp(v); return t * t * (3 - 2 * t) }
const at = new Vector3(0, 4, 0), from = new Vector3(), to = new Vector3(), hold = new Vector3(), meet = new Vector3(), spot = new Vector3(), world = new Vector3(), starFrom = new Vector3(), partnerFrom = new Vector3()
const none = Quaternion.Identity(), back = new Quaternion()

/** Where a bar is when its ropes lean by `angle` towards the other one. */
function barAt(side: number, angle: number, out: Vector3) { out.set(side * rigX - side * Math.sin(angle) * rope, rigY - Math.cos(angle) * rope, 0) }
/** Puts the body so that its hands are at `out`. */
function byHands(who: Performer, out: Vector3) { who.hands.rotateByQuaternionToRef(who.root.rotationQuaternion!, world); who.root.position.copyFrom(out).subtractInPlace(world) }
/** Puts it so that the crook of the knees lies over the bar. */
function byKnees(who: Performer, bar: Vector3, out: Vector3) { world.set(0, knees, 0).rotateByQuaternionToRef(who.root.rotationQuaternion!, world); out.copyFrom(bar).subtractInPlace(world) }
const facing = (side: number) => side < 0 ? -Math.PI / 2 : Math.PI / 2

function join(j: Join, seconds: number) {
  const { position } = j.who.root, way = j.who.root.rotationQuaternion!
  if (j.cut && j.seen) {
    j.place.subtractToRef(position, j.gap)
    Quaternion.InverseToRef(way, back)
    j.way.multiplyToRef(back, j.spin)
  }
  const k = Math.exp(-seconds * 9)
  j.gap.scaleInPlace(k)
  Quaternion.SlerpToRef(none, j.spin, k, j.spin)
  position.addInPlace(j.gap)
  j.spin.multiplyToRef(way, way)
  j.place.copyFrom(position); j.way.copyFrom(way)
  j.seen = true
  j.cut = false
}

function placeStar(s: TrapezeScene, act: Trapeze, phase: TrapezeScene['was'], since: number, seconds: number, breath: boolean) {
  const { star } = s, side = phase === 'fall' ? act.lost ?? -1 : act.side, bar = s.bars[side < 0 ? 0 : 1], other = s.bars[side < 0 ? 1 : 0]
  if (phase === 'swing') {
    bar.angle = drawnAngle(angleOf(act))
    // Level 2: it swings on its own, over to us and away again.
    other.angle += ((act.way === 2 ? 0.16 + 0.36 * otherSwing(act) : 0.1 * Math.sin(s.time * 1.3)) - other.angle) * Math.min(1, seconds * (act.way === 2 ? 9 : 2.5))
    const round = Math.sin(tau * act.at / act.period)
    star.pose(ready(act) ? kicked : act.held ? round > 0 ? trailing : drawn : hang, seconds, 7)
    star.turn(-side * (bar.angle * 0.6 + lean), facing(side))
    barAt(side, bar.angle, hold)
    byHands(star, hold)
    at.copyFrom(hold)
    star.mood(breath ? 'fire' : 'normal')
    return
  }
  const gone = s.time - s.leftAt
  bar.angle = s.leftSwing * Math.cos(tau * gone / 2.6) * Math.exp(-gone * 0.6)
  if (phase === 'flight') {
    const k = clamp(since / act.flies)
    other.angle += (lands - other.angle) * Math.min(1, seconds * 9 * k + (k > 0.92 ? 1 : 0))
    barAt(-side, lands, to)
    Vector3.LerpToRef(from, to, k, hold)
    hold.y += Math.sin(k * Math.PI) * (act.way === 3 ? 0.85 : 0.42)
    star.pose(flying, seconds, 16)
    // They turn round on the way, with their face to us.
    star.turn(-side * (s.leftSwing * 0.6 + lean) * (1 - k) + side * (lands * 0.6 + lean) * k, facing(side) + side * Math.PI * ease(k))
    byHands(star, hold)
    at.copyFrom(hold)
  } else if (phase === 'somersault') {
    const k = clamp(since / somersaultTime), lead = ease((k - 0.7) / 0.3)
    Vector3.LerpToRef(from, meet, k, hold)
    hold.y += Math.sin(k * Math.PI) * 1.15
    star.pose(k > 0.72 ? reaching : k > 0.12 ? tucked : flying, seconds, k > 0.72 ? 10 : 12)
    star.turn(-side * ((s.leftSwing + lean) * (1 - k) + lean * k + tau * ease((k - 0.08) / 0.8)), facing(side))
    // The body turns round its own middle, and only the reaching hands lead at the end.
    byHands(star, hold)
    spot.copyFrom(star.root.position)
    world.set(0, 0.55 * size, 0).rotateByQuaternionToRef(star.root.rotationQuaternion!, world)
    star.root.position.copyFrom(hold).subtractInPlace(world)
    star.root.position.y -= 0.35 * (1 - lead)
    Vector3.LerpToRef(star.root.position, spot, lead, star.root.position)
    at.copyFrom(hold)
  } else {
    // Into the net, two hops, a bow, and back to the first bar.
    const x = from.x * (1 - 0.45 * clamp(since / 0.62)), climb = ease((since - 1.78) / 0.62)
    let y = ground, roll = 0, pose = tumbling, yaw = facing(side)
    if (since < 0.62) {
      const k = since / 0.62
      y = from.y - 0.8 * size + (ground - from.y + 0.8 * size) * k * k
      roll = side * k * 1.35
      star.mood('miss')
    } else {
      if (since - seconds < 0.62) s.joins[0].cut = true
      yaw = Math.PI
      if (since < 1.12) { const k = (since - 0.62) / 0.5; y = ground + Math.sin(k * Math.PI) * 0.5; roll = side * 1.35 * (1 - ease(k * 1.3)) }
      else if (since < 1.45) { y = ground + Math.sin((since - 1.12) / 0.33 * Math.PI) * 0.2; pose = standing }
      else pose = bowing
    }
    star.pose(climb > 0 ? hang : pose, seconds, 13)
    star.turn(roll * (1 - climb) + (0.18 + lean) * climb, yaw + (facing(-1) - yaw) * climb, -0.5 * ease((since - 1.45) / 0.18) * (1 - climb))
    star.root.position.set(x, y, 0)
    if (climb > 0) {
      spot.copyFrom(star.root.position)
      barAt(-1, 0.18, to)
      byHands(star, to)
      Vector3.LerpToRef(spot, star.root.position, climb, star.root.position)
      star.root.position.y += Math.sin(climb * Math.PI) * 0.5
      s.bars[0].angle += (0.18 - s.bars[0].angle) * climb
      star.mood('normal')
    }
    at.set(star.root.position.x, star.root.position.y + 0.9, 0)
  }
}

function placePartner(s: TrapezeScene, act: Trapeze, phase: TrapezeScene['was'], since: number, seconds: number, breath: boolean) {
  const { partner } = s
  // Changing to the other bar goes by way of the floor.
  const wanted = phase === 'somersault' ? s.partnerSide : phase === 'fall' ? 1 : -act.side, crossing = wanted !== s.partnerSide && s.hung > 0.02
  if (wanted !== s.partnerSide && !crossing) { s.partnerSide = wanted; s.joins[1].cut = true }
  // While the first nine bulbs are lit one by one they watch from below; then a rope takes them up.
  s.hung = clamp(s.hung + (breath && !crossing ? seconds / 0.95 : -seconds / 0.7))
  const side = s.partnerSide, bar = s.bars[side < 0 ? 0 : 1], up = ease(s.hung)
  if (breath) {
    const beat = phase === 'somersault' ? since / somersaultTime : phase === 'swing' ? act.at / act.period : 0
    const swing = wait * (phase === 'fall' ? 0.5 + 0.3 * Math.cos(s.time * 2.4) : 0.55 + 0.45 * (act.way === 2 && phase === 'swing' ? otherSwing(act) : Math.cos(tau * beat)))
    bar.angle += (swing - bar.angle) * Math.min(1, seconds * (phase === 'somersault' ? 30 : 10))
  }
  partner.pose(s.hung > 0.6 ? phase === 'somersault' && since > somersaultTime * 0.45 ? kneeReach : kneeHang : watching, seconds, 8)
  partner.turn(up * (Math.PI - side * bar.angle), Math.PI + side * (0.35 + (Math.PI / 2 - 0.35) * up))
  barAt(side, bar.angle, hold)
  byKnees(partner, hold, to)
  spot.set(1.9, 0.06 + Math.abs(Math.sin(s.time * 5)) * 0.03 * (1 - up), s.upright ? 1.9 : -2.1)
  Vector3.LerpToRef(spot, to, up, partner.root.position)
  // Where both pairs of hands will be, at the moment that counts.
  if (phase === 'somersault') { partner.hands.rotateByQuaternionToRef(partner.root.rotationQuaternion!, world); meet.copyFrom(partner.root.position).addInPlace(world) }
}

function placeWon(s: TrapezeScene, since: number, seconds: number) {
  const { star, partner } = s, side = s.partnerSide, bar = s.bars[side < 0 ? 0 : 1], free = s.bars[side < 0 ? 1 : 0], drop = ease((since - 2.1) / 0.75)
  free.angle *= Math.exp(-seconds * 0.8)
  bar.angle = wait * Math.cos(tau * since / 2.9) * Math.exp(-since * 0.25)
  star.mood('fire')
  if (drop <= 0) {
    partner.pose(kneeReach, seconds, 14)
    partner.turn(Math.PI - side * bar.angle, facing(-side))
    barAt(side, bar.angle, hold)
    byKnees(partner, hold, partner.root.position)
    partner.hands.rotateByQuaternionToRef(partner.root.rotationQuaternion!, world)
    meet.copyFrom(partner.root.position).addInPlace(world)
    star.pose(Math.sin(tau * since / 2.9) > 0 ? heldA : heldB, seconds, 6)
    star.turn(side * (bar.angle * 0.8 + lean), facing(-side))
    byHands(star, meet)
    at.copyFrom(meet)
    starFrom.copyFrom(star.root.position); partnerFrom.copyFrom(partner.root.position)
    return
  }
  // Down to the net, side by side, and a bow to everyone.
  const land = Math.max(0, since - 2.85), bounce = land > 0 && land < 0.5 ? Math.sin(land / 0.5 * Math.PI) * 0.28 : 0, bow = ease((since - 3.5) / 0.35) * (1 - ease((since - 4.5) / 0.35))
  for (let i = 0; i < 2; i++) {
    const who = i ? partner : star
    who.pose(bow > 0.1 ? bowing : cheering, seconds, 9)
    who.turn((i ? Math.PI : side * lean) * (1 - drop), facing(-side) + (Math.PI - facing(-side)) * drop, -0.42 * bow)
    spot.set((i ? 0.52 : -0.52) * side, landed + bounce + (since > 4.9 ? Math.abs(Math.sin((since - 4.9) * 5 + i * 1.3)) * 0.13 : 0), 0.1)
    Vector3.LerpToRef(i ? partnerFrom : starFrom, spot, drop, who.root.position)
    who.root.position.y += Math.sin(drop * Math.PI) * 0.5
  }
  at.set(0, landed + 0.9, 0)
}

export function drawTrapeze(s: TrapezeScene, show: Show<Trapeze>, seconds: number) {
  const { act } = show, { stage, star, partner } = s, breath = show.part === 'breath', phase = show.phase === 'play' ? act.phase : show.phase, since = show.phase === 'play' ? act.at : show.at
  s.time += seconds
  if (phase !== s.was) {
    if (phase !== 'swing' && phase !== 'won') { s.leftSwing = s.bars[act.side < 0 ? 0 : 1].angle; s.leftAt = s.time; from.copyFrom(at) }
    s.was = phase
    s.joins[0].cut = true
  }
  if (phase === 'won') placeWon(s, since, seconds)
  else { placePartner(s, act, phase, since, seconds, breath); placeStar(s, act, phase, since, seconds, breath) }
  join(s.joins[0], seconds); join(s.joins[1], seconds)

  // --- the light that says when: it lies along the way they will fly, and flares when it is time to let go ---
  const now = phase === 'swing' && ready(act), seen = phase === 'swing' ? clamp((act.swing - 0.3) / 0.35) : 0
  s.lit += ((now ? 1 : 0) - s.lit) * (1 - Math.exp(-seconds * 26))
  const grabbing = phase === 'flight' && grabNow(act)
  for (let i = 0; i < 2; i++) {
    const bar = s.bars[i], mine = bar.side === act.side && phase === 'swing'
    bar.pivot.rotation.z = -bar.side * bar.angle
    bar.grip.glow(!mine && grabbing ? 1 : mine ? 0.18 * seen + 0.82 * s.lit : 0)
    s.ways[i].mesh.scaling.x = s.meets[i].mesh.scaling.x = act.side
    s.ways[i].glow(breath ? 0 : i ? s.lit : 0.2 * seen * (1 - s.lit))
    s.meets[i].glow(breath ? i ? s.lit : 0.2 * seen * (1 - s.lit) : 0)
  }
  // Both pairs of hands glow as they take hold.
  const close = phase === 'somersault' ? clamp(1 - (somersaultTime - since) / 0.5) : phase === 'won' ? Math.max(0, 1 - since / 0.8) : 0
  stage.sparks[0].place(meet.x, meet.y, 0.35, 0.35 + 0.5 * close + (phase === 'won' ? since * 1.5 : 0), close * 0.55)
  // Level 3: the bar flares up while a hand can take hold of it.
  const grab = grabNow(act) && show.phase === 'play'
  if (phase === 'flight') barAt(-act.side, lands, spot)
  else spot.copyFrom(meet)
  stage.sparks[1].place(spot.x, spot.y, 0.4, 0.8, grab ? 0.95 : act.way === 3 && phase === 'flight' ? 0.25 : 0)
  for (let i = 0; i < 2; i++) stage.marks[i].place(0, 0, 0, 1, 0)
  stage.follow(at.x, at.y - 0.6)
  star.root.computeWorldMatrix(true); partner.root.computeWorldMatrix(true)
  star.settle(); partner.settle()
}
