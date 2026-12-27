// The trapeze act as one sees it: two bars, the acrobat and the partner, all placed from the rules' own numbers.
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Appearance } from '../../../../src/characterAppearance'
import { netHeight, netPieces, rig, rigPieces, trapezeBar, trapezePieces } from './kit'
import { makePerformer, size, type Performer, type Pose } from './performer'
import type { Stage } from './stage'
import { angleOf, fallTime, flightTime, offBeat, periodOf, somersaultTime, windowOf, type Trapeze } from './trapeze'

export type Act = { update(t: Trapeze, seconds: number): void; /** Back to the first swing, with the partner on the floor. */ reset(): void; at: Vector3 }

// Poses: [out, up, ahead] for an arm, [apart, up, ahead] for a foot.
const hang: Pose = { arm: [0.26, 0.55, 0.8], foot: [0.08, 0, -0.02], head: [0, 0.12] }
const drawn: Pose = { ...hang, foot: [0.08, 0.13, 0.2] }
const kicked: Pose = { ...hang, foot: [0.07, 0.01, 0.1] }
const trailing: Pose = { ...hang, foot: [0.08, 0.05, -0.2] }
const flying: Pose = { arm: [0.45, 0.45, 0.75], foot: [0.13, 0.02, -0.12], head: [0, 0] }
const tucked: Pose = { arm: [0.3, -0.45, 0.8], foot: [0.09, 0.25, 0.2], head: [0, -0.35] }
const reaching: Pose = { arm: [0.16, 0.4, 0.95], foot: [0.08, 0.02, -0.12], head: [0, 0.2] }
const tumbling: Pose = { arm: [0.95, 0.5, 0.1], other: [0.95, 0.1, 0.5], foot: [0.18, 0.1, 0.16], foot2: [0.16, 0.05, -0.12], head: [0, 0.2] }
const standing: Pose = { arm: [0.95, 0.35, 0.2], foot: [0.1, 0, 0], head: [0, 0] }
const bowing: Pose = { arm: [0.35, -0.7, 0.6], other: [0.9, 0.1, -0.3], foot: [0.1, 0, 0], head: [0, -0.25] }
const cheering: Pose = { arm: [0.45, 0.95, 0.15], foot: [0.1, 0, 0], head: [0, 0.1] }
const watching: Pose = { arm: [0.3, -0.35, 0.8], foot: [0.09, 0, 0], head: [0, 0.35] }
/** Hanging by the knees. */
const kneeHang: Pose = { arm: [0.25, 0.9, 0.35], foot: [0.08, 0.19, -0.16], head: [0, 0.25] }
const kneeReach: Pose = { ...kneeHang, arm: [0.16, 0.4, 0.95] }

const tau = Math.PI * 2, lean = 0.42
const clamp = (v: number) => Math.min(1, Math.max(0, v))
/** The way back is shorter than the way out, so that the acrobat stays in the picture of an upright phone. */
const drawnAngle = (a: number) => 0.65 * a + 0.35 * a * a / 0.72
const ease = (v: number) => { const t = clamp(v); return t * t * (3 - 2 * t) }

export async function makeAct(stage: Stage, look: Appearance): Promise<Act> {
  const { geometry, scene } = stage, white = geometry.paint('trapeze', '#ffffff')
  const inside = scene.getTransformNodeByName('inside')!
  const lay = (name: string, pieces: Parameters<typeof geometry.item>[1], parent: TransformNode, paint: StandardMaterial = white) => { const mesh = geometry.item(name, pieces, 0, 0, 0, paint); mesh.parent = parent; mesh.isPickable = false; return mesh }
  const beam = lay('trapeze beam', rigPieces(), inside), net = lay('safety net', netPieces(), inside)
  const bars = ([-1, 1] as const).map((side) => {
    const pivot = new TransformNode('trapeze', scene), grip = geometry.paint('trapeze bar ' + side, '#d8b27a')
    pivot.parent = inside; pivot.position.set(side * rig.x, rig.y, 0)
    return { side, pivot, grip, angle: 0, meshes: [lay('trapeze', trapezePieces(), pivot), lay('trapeze bar', trapezeBar(), pivot, grip)] }
  })
  const barOf = (side: number) => bars[side < 0 ? 0 : 1]
  // Stage clothes have their own colours, outside the wardrobe's palette.
  const partnerLook = { version: 1, original: false, gender: 'female', build: 'classic', eyes: 'happy', mouth: 'smile', eyebrows: 'soft', hair: 'bun', top: 'camisole', bottom: 'leggings', shoes: 'strap-flats', eyewear: 'none', headwear: 'none', dress: 'none', hairAccessory: 'none',
    skin: '#e4a67c', hairColor: '#403033', eyeColor: '#36252d', topColor: '#d9577e', trimColor: '#ffe3b0', dressColor: '#d9577e', dressTrimColor: '#ffe3b0', bottomColor: '#b8446a', shoeColor: '#ffe3b0', freckles: false, moustache: false, beard: false, backpack: false } as unknown as Appearance
  const costumed = { ...look, original: false, top: look.gender === 'female' ? 'camisole' : 'tank', bottom: look.gender === 'female' ? 'leggings' : 'trousers', dress: 'none', topColor: '#2f9c95', trimColor: '#e7b04e', bottomColor: '#26857f', shoeColor: '#f6ead2', backpack: false } as unknown as Appearance
  const [star, partner] = await Promise.all([makePerformer(scene, geometry, costumed), makePerformer(scene, geometry, partnerLook, '#ffe3b0')])
  star.root.parent = partner.root.parent = inside
  stage.keepLit([...star.meshes, ...partner.meshes, ...bars.flatMap(({ meshes }) => meshes)])
  beam.freezeWorldMatrix(); net.freezeWorldMatrix()
  const spark = stage.halo('#ffd98a')

  const at = new Vector3(0, 4, 0), from = new Vector3(), to = new Vector3(), hold = new Vector3(), meet = new Vector3(), spot = new Vector3(), world = new Vector3()
  /** Where a bar is when its ropes lean by `angle` towards the other one. */
  const barAt = (side: number, angle: number, out: Vector3) => out.set(side * rig.x - side * Math.sin(angle) * rig.rope, rig.y - Math.cos(angle) * rig.rope, 0)
  /** Puts the body so that its hands are at `out`. */
  const byHands = (who: Performer, out: Vector3) => { who.hands.rotateByQuaternionToRef(who.root.rotationQuaternion!, world); who.root.position.copyFrom(out).subtractInPlace(world) }
  const facing = (side: number) => side < 0 ? -Math.PI / 2 : Math.PI / 2
  const landing = drawnAngle((0.25 + 0.75 * 0.35) * 0.72), wait = 0.42
  let time = 0, leftBeat = 0, leftSwing = 0, was: Trapeze['phase'] = 'swing', hung = 0, partnerSide = 1, starCut = false, partnerCut = false

  /** Where a body was last seen. When the movement changes, what is left between the old place and the new one melts away. */
  const joinOf = (who: Performer) => ({ who, seen: false, place: new Vector3(), way: new Quaternion(), gap: new Vector3(), spin: Quaternion.Identity() })
  const joins = [joinOf(star), joinOf(partner)], none = Quaternion.Identity(), back = new Quaternion()
  function join(j: (typeof joins)[number], cut: boolean, seconds: number) {
    const { position } = j.who.root, way = j.who.root.rotationQuaternion!
    if (cut && j.seen) {
      j.place.subtractToRef(position, j.gap)
      Quaternion.InverseToRef(way, back)
      j.way.multiplyToRef(back, j.spin)
    }
    const k = Math.exp(-seconds * 9)
    j.gap.scaleInPlace(k)
    Quaternion.SlerpToRef(none, j.spin, k, j.spin)
    position.addInPlace(j.gap)
    j.spin.multiplyToRef(way, way)
    j.place.copyFrom(position); j.way.copyFrom(way); j.seen = true
  }

  function placeStar(t: Trapeze, seconds: number) {
    const bar = barOf(t.side), other = barOf(-t.side)
    if (t.phase !== was) {
      if (t.phase === 'flight' || t.phase === 'somersault' || t.phase === 'fall') { leftSwing = bar.angle; leftBeat = time; from.copyFrom(at) }
      was = t.phase
      starCut = true
    }
    if (t.phase === 'swing') {
      bar.angle = drawnAngle(angleOf(t))
      other.angle += (0.1 * Math.sin(time * 1.3) - other.angle) * Math.min(1, seconds * 2.5)
      const round = Math.sin(tau * t.at / periodOf(t)), ready = offBeat(t) > -windowOf(t) && t.held
      star.pose(ready ? kicked : t.held ? round > 0 ? trailing : drawn : hang, seconds, 7)
      star.turn(-t.side * (bar.angle * 0.6 + lean), facing(t.side))
      byHands(star, barAt(t.side, bar.angle, hold))
      at.copyFrom(hold)
      star.mood(t.section === 'breath' ? 'fire' : 'normal')
      return
    }
    const gone = time - leftBeat
    if (t.phase !== 'won') bar.angle = leftSwing * Math.cos(tau * gone / 2.6) * Math.exp(-gone * 0.6)
    if (t.phase === 'flight') {
      const k = clamp(t.at / flightTime)
      other.angle += (landing - other.angle) * Math.min(1, seconds * 9 * k + (k > 0.92 ? 1 : 0))
      barAt(-t.side, landing, to)
      Vector3.LerpToRef(from, to, k, hold)
      hold.y += Math.sin(k * Math.PI) * 0.42
      star.pose(flying, seconds, 16)
      // They turn round on the way, with their face to us.
      star.turn(-t.side * (leftSwing * 0.6 + lean) * (1 - k) + t.side * (landing * 0.6 + lean) * k, facing(t.side) + t.side * -Math.PI * ease(k) * -1)
      byHands(star, hold)
      at.copyFrom(hold)
    } else if (t.phase === 'somersault') {
      const k = clamp(t.at / somersaultTime), late = Math.max(0, t.at - somersaultTime)
      Vector3.LerpToRef(from, meet, k, hold)
      hold.y += Math.sin(k * Math.PI) * 1.15 - late * late * 6 - late * 0.6
      star.pose(k > 0.72 ? reaching : k > 0.12 ? tucked : flying, seconds, k > 0.72 ? 10 : 12)
      star.turn(-t.side * ((leftSwing + lean) * (1 - k) + lean * k + tau * ease((k - 0.08) / 0.8)), facing(t.side))
      // The body turns round its own middle, and only the reaching hands lead at the end.
      const lead = ease((k - 0.7) / 0.3)
      byHands(star, hold)
      spot.copyFrom(star.root.position)
      world.set(0, 0.55 * size, 0).rotateByQuaternionToRef(star.root.rotationQuaternion!, world)
      star.root.position.copyFrom(hold).subtractInPlace(world)
      star.root.position.y -= 0.35 * (1 - lead)
      Vector3.LerpToRef(star.root.position, spot, lead, star.root.position)
      at.copyFrom(hold)
    } else if (t.phase === 'fall') {
      const s = t.at, side = t.side, x = from.x * (1 - 0.45 * clamp(s / 0.62))
      const ground = netHeight - 0.16
      const drop = 0.62, hops = [[drop, 0.5, 0.5], [drop + 0.5, 0.33, 0.2]] as const, bow = 1.45, climb = 1.78
      let y = ground, roll = 0, pose: Pose = tumbling, yaw = facing(side)
      if (s < drop) { const k = s / drop; y = from.y - 0.8 * size + (ground - from.y + 0.8 * size) * k * k; roll = side * k * 1.35; star.mood('miss') } else {
        if (s - seconds < drop) starCut = true
        yaw = Math.PI
        const hop = hops.find(([start, long]) => s >= start && s < start + long)
        if (hop) { const k = (s - hop[0]) / hop[1]; y = ground + Math.sin(k * Math.PI) * hop[2]; roll = hop === hops[0] ? side * 1.35 * (1 - ease(k * 1.3)) : 0; pose = hop === hops[0] ? tumbling : standing } else pose = bowing
      }
      const back = ease((s - climb) / (fallTime - climb)), begin = barAt(-1, 0.18, to)
      star.pose(back > 0 ? hang : pose, seconds, 13)
      star.turn(roll * (1 - back) + (0.18 + lean) * back, yaw + (facing(-1) - yaw) * back, -0.5 * ease((s - bow) / 0.18) * (1 - back))
      const from0 = star.root.position.set(x, y, 0)
      if (back > 0) { spot.copyFrom(from0); byHands(star, begin); Vector3.LerpToRef(spot, star.root.position, back, star.root.position); star.root.position.y += Math.sin(back * Math.PI) * 0.5; barOf(-1).angle += (0.18 - barOf(-1).angle) * back; star.mood('normal') }
      at.set(star.root.position.x, star.root.position.y + 0.9, 0)
    }
  }
  function placePartner(t: Trapeze, seconds: number) {
    if (t.phase === 'won') return
    // Changing to the other bar goes by way of the floor.
    const wanted = t.phase === 'somersault' ? partnerSide : t.phase === 'fall' ? 1 : -t.side, crossing = wanted !== partnerSide && hung > 0.02
    if (wanted !== partnerSide && !crossing) { partnerSide = wanted; partnerCut = true }
    // While the first nine bulbs are lit one by one they watch from below; then a rope takes them up.
    hung = clamp(hung + (t.section === 'breath' && !crossing ? seconds / 0.95 : -seconds / 0.7))
    const side = partnerSide, bar = barOf(side)
    if (t.section === 'breath') {
      const beat = t.phase === 'somersault' ? t.at / somersaultTime : t.phase === 'swing' ? t.at / periodOf(t) : 0
      const swing = wait * (t.phase === 'fall' ? 0.5 + 0.3 * Math.cos(time * 2.4) : 0.55 + 0.45 * Math.cos(tau * beat))
      bar.angle += (swing - bar.angle) * Math.min(1, seconds * (t.phase === 'somersault' ? 30 : 10))
    }
    const reach = t.phase === 'somersault' && t.at > somersaultTime * 0.45
    partner.pose(hung > 0.6 ? reach ? kneeReach : kneeHang : watching, seconds, 8)
    const up = ease(hung)
    partner.turn(up * (Math.PI - side * bar.angle), Math.PI + side * (0.35 + (Math.PI / 2 - 0.35) * up))
    barAt(side, bar.angle, hold)
    // The crook of the knees lies over the bar.
    world.set(0, 0.27 * size, 0).rotateByQuaternionToRef(partner.root.rotationQuaternion!, world)
    hold.subtractInPlace(world)
    spot.set(1.9, 0.06 + Math.abs(Math.sin(time * 5)) * 0.03 * (1 - up), scene.getEngine().getAspectRatio(stage.camera) < 0.6 ? 1.9 : -2.1)
    Vector3.LerpToRef(spot, hold, up, partner.root.position)
    // Where both pairs of hands will be, at the moment that counts.
    if (t.phase === 'somersault') {
      partner.hands.rotateByQuaternionToRef(partner.root.rotationQuaternion!, world)
      meet.copyFrom(partner.root.position).addInPlace(world)
    } else barAt(side, wait, meet).addInPlaceFromFloats(-side * 0.35, -1.05, 0)
  }
  function placeWon(t: Trapeze, seconds: number) {
    const side = partnerSide, bar = barOf(side), s = t.at, free = barOf(-side)
    free.angle *= Math.exp(-seconds * 0.8)
    const drop = ease((s - 2.1) / 0.75)
    bar.angle = wait * Math.cos(tau * s / 2.9) * Math.exp(-s * 0.25)
    star.mood('fire')
    if (drop <= 0) {
      partner.pose(kneeReach, seconds, 14)
      partner.turn(Math.PI - side * bar.angle, facing(-side))
      barAt(side, bar.angle, hold)
      world.set(0, 0.27 * size, 0).rotateByQuaternionToRef(partner.root.rotationQuaternion!, world)
      partner.root.position.copyFrom(hold).subtractInPlace(world)
      partner.hands.rotateByQuaternionToRef(partner.root.rotationQuaternion!, world)
      meet.copyFrom(partner.root.position).addInPlace(world)
      star.pose({ ...reaching, arm: [0.2, 0.62, 0.75], foot: Math.sin(tau * s / 2.9) > 0 ? [0.08, 0.04, 0.12] : [0.08, 0.04, -0.14] }, seconds, 6)
      star.turn(side * (bar.angle * 0.8 + lean), facing(-side))
      byHands(star, meet)
      at.copyFrom(meet)
      from.copyFrom(star.root.position); to.copyFrom(partner.root.position)
      return
    }
    // Down to the net, side by side, and a bow to everyone.
    const net0 = netHeight - 0.14, land = Math.max(0, s - 2.85), bounce = land > 0 && land < 0.5 ? Math.sin(land / 0.5 * Math.PI) * 0.28 : 0
    const bow = ease((s - 3.5) / 0.35) * (1 - ease((s - 4.5) / 0.35)), pose = bow > 0.1 ? bowing : cheering
    ;[star, partner].forEach((who, i) => {
      const start = i ? to : from, x = (i ? 0.52 : -0.52) * side * (i ? 1 : 1)
      who.pose(pose, seconds, 9)
      const hop = s > 4.9 ? Math.abs(Math.sin((s - 4.9) * 5 + i * 1.3)) * 0.13 : 0
      who.turn((i ? Math.PI : side * lean) * (1 - drop), (facing(-side) + (Math.PI - facing(-side)) * drop), -0.42 * bow)
      spot.set(x, net0 + bounce + hop, 0.1)
      Vector3.LerpToRef(start, spot, drop, who.root.position)
      who.root.position.y += Math.sin(drop * Math.PI) * 0.5
    })
    at.set(0, net0 + 0.9, 0)
  }

  return {
    at,
    reset() {
      hung = 0; partnerSide = 1; was = 'swing'
      for (const bar of bars) bar.angle = 0
      for (const j of joins) { j.seen = false; j.gap.setAll(0); j.spin.copyFrom(none) }
    },
    update(t, seconds) {
      time += seconds
      if (t.phase === 'won') {
        if (was !== 'won') { was = 'won'; starCut = true }
        placeWon(t, seconds)
      } else { placePartner(t, seconds); placeStar(t, seconds) }
      join(joins[0], starCut, seconds); join(joins[1], partnerCut, seconds)
      starCut = partnerCut = false
      for (const bar of bars) {
        bar.pivot.rotation.z = -bar.side * bar.angle
        // The bar in hand shines when it is time to let go.
        const near = t.phase === 'swing' && bar.side === t.side && t.swing > 0.45 ? clamp(1 - Math.abs(offBeat(t)) / (windowOf(t) * 1.7)) : 0
        bar.grip.emissiveColor.set(near, near * 0.86, near * 0.42)
      }
      // Both pairs of hands glow when it is time to take hold.
      const close = t.phase === 'somersault' ? clamp(1 - Math.abs(t.at - somersaultTime) / (windowOf(t) * 1.6)) : t.phase === 'won' ? Math.max(0, 1 - t.at / 0.8) : 0
      spark.place(meet.x, meet.y, 0.35, 0.35 + 0.5 * close + (t.phase === 'won' ? t.at * 1.5 : 0), close * 0.55)
      star.settle(); partner.settle()
      stage.follow(at.x, at.y)
    },
  }
}
