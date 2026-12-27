// The six plants of the park and how each becomes a friend: a shake, a can of water,
// and later the one thing it likes. The rules and hearts are in friends.ts; the motion
// is in parkStage.hot.ts.
import '@babylonjs/core/Meshes/instancedMesh'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { doorShapes, headAt, heart, plantPieces } from './doorShapes'
import { inReach, stepBurst } from './folkStage.hot'
import { emptyFriends, heartsOf, parkPlantIds, plantFriend, plantStep, type FriendsSave, type ParkPlantId, type PlantStep } from './friends'
import type { makeGeometry } from './geometry'
import { bar, move, pebble, spun } from './itemShapes'
import type { ParkLayout } from './parkLayout'
import { carryCan, fan, fillRing, rain, stepPlant, toBed, type ParkPlay, type PlantRig } from './parkStage.hot'
import type { Piece } from './peopleShapes'
import { cutData, forTheWorld, placed } from './roundShapes'

export type ParkAct = 'shake' | 'water' | 'please'
export type ParkSpot = { plant: ParkPlantId; act: ParkAct } | { act: 'pump' }
/** What each likes: so many touches, or company for so many seconds. */
export const wishes: Record<ParkPlantId, { taps: number } | { stay: number }> = {
  duaHau: { taps: 2 }, ot: { taps: 1 }, chuoi: { taps: 1 }, chomChom: { taps: 3 }, sen: { taps: 3 }, sauRieng: { stay: 5 },
}
export type ParkStage = {
  spot(): ParkSpot | null
  act(): void
  /** A touch along this line of sight: does what the button would, if it is the plant at hand. */
  touch(eye: Vec, ray: Vec): boolean
  setFriends(save: FriendsSave): void
  setEnabled(on: boolean): void
  step(dt: number, x: number, z: number, heading?: number): boolean
}
type Vec = { x: number; y: number; z: number }

export const nearBed = 2.4
const nearPump = 1.9, plantSize = 1.6
const longs = { shake: 0.9, water: 1.6 }, wishLong: Record<ParkPlantId, number> = { duaHau: 0.8, ot: 2.6, chuoi: 1.1, chomChom: 0.8, sen: 0.7, sauRieng: 0.6 }

const both = (make: (side: 1 | -1) => Piece[]) => [...make(-1), ...make(1)]
export const wateringCan = (): Piece[] => [
  spun('#3f8f86', [[0, 0], [0.25, 0], [0.23, 0.36], [0.19, 0.4], [0.15, 0.39], [0, 0.36]], 0, 0, 0, 20),
  bar('#3f8f86', [[0, 0.1, 0.2, 0.05], [0, 0.26, 0.42, 0.036], [0, 0.4, 0.56, 0.03]], { sides: 10 }), pebble('#ffd45c', 0, 0.42, 0.6, 0.17, 0.12, 0.1, [0.6, 0, 0]),
  bar('#e0584d', [[0, 0.38, 0.12, 0.025], [0, 0.56, 0.02, 0.028], [0, 0.5, -0.24, 0.028], [0, 0.18, -0.25, 0.024]], { sides: 8, smooth: 4 }),
]
const hand = (): Piece[] => {
  const skin = '#ffd9b8'
  return [bar(skin, [[0, -0.2, 0, 0.11, 0.06], [0, 0, 0, 0.16, 0.07], [0, 0.1, 0, 0.16, 0.06]], { sides: 14 }), ...[-0.12, -0.04, 0.04, 0.12].map((x, i) => bar(skin, [[x, 0.06, 0, 0.042], [x * 1.15, 0.3 - Math.abs(i - 1.4) * 0.035, 0.01, 0.038]], { sides: 9 })), bar(skin, [[0.1, -0.08, 0, 0.05], [0.24, 0.08, 0.02, 0.042]], { sides: 9 })]
}
const hourglass = (): Piece[] => [spun('#bfe3ea', [[0, -0.2], [0.14, -0.2], [0.13, -0.09], [0.025, 0], [0.13, 0.09], [0.14, 0.2], [0, 0.2]], 0, 0, 0, 18), ...both((s) => [spun('#c98a4a', [[0, 0], [0.18, 0], [0.18, 0.05], [0, 0.05]], 0, s * 0.22 - 0.025, 0, 18)]), pebble('#ffd45c', 0, -0.13, 0.05, 0.2, 0.12, 0.2)]
const sun = (): Piece[] => [pebble('#ffd45c', 0, 0, 0, 0.3, 0.3, 0.14), ...Array.from({ length: 8 }, (_, i) => { const a = i / 8 * Math.PI * 2; return bar('#ffb53c', [[Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0, 0.032], [Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0, 0.014]], { sides: 7 }) })]
const kiteShape = (): Piece[] => [{ hex: '#ff6b4a', shape: placed(cutData([[0, -0.62], [0.42, 0.12], [0, 0.5], [-0.42, 0.12]], 0.03, 0.01, true), 0, 0, 0) }, bar('#ffd45c', [[0, -0.6, 0, 0.03], [0.14, -0.85, 0, 0.03], [-0.02, -1.08, 0, 0.026], [0.14, -1.35, 0, 0.01]], { sides: 6, smooth: 4 })]
const stake = (): Piece[] => [bar('#a9704a', [[0, -0.05, 0, 0.055], [0.02, 1.05, 0, 0.045]], { sides: 9 }), ...both((s) => [bar('#a9704a', [[0.02, 1, 0, 0.045], [0.02 + s * 0.18, 1.28, 0, 0.034]], { sides: 8 })])]
const fallen = (hex = '#c9823c'): Piece[] => [bar(hex, [[-0.26, 0, 0, 0.012], [-0.08, 0.03, 0, 0.13, 0.016], [0.12, 0.03, 0.02, 0.11, 0.016], [0.27, 0.05, 0, 0.012]], { sides: 10, smooth: 4 })]
const wishSign: Record<ParkPlantId, () => Piece[]> = {
  duaHau: sun, ot: () => move(kiteShape(), 0, 0.14, 0, 0, 0.5), chuoi: () => move(stake(), 0, -0.26, 0, 0, 0.44), chomChom: hand,
  sen: () => fallen().map(({ hex, shape }) => ({ hex, shape: placed(shape, 0, 0, 0, [Math.PI / 2.6, 0, 0.5]) })), sauRieng: hourglass,
}
// Shut until its chặng: a padlock.
const padlock = (): Piece[] => [pebble('#e9c45a', 0, -0.06, 0, 0.34, 0.3, 0.14), bar('#c9ccd4', [[-0.1, 0.04, 0, 0.03], [-0.1, 0.2, 0, 0.03], [0, 0.27, 0, 0.03], [0.1, 0.2, 0, 0.03], [0.1, 0.04, 0, 0.03]], { sides: 8, smooth: 4 }), pebble('#4a2a63', 0, -0.06, 0.08, 0.07, 0.1, 0.03)]
type SignId = 'hand' | 'can' | 'hourglass' | 'lock' | `wish ${ParkPlantId}`

export function makeParkStage(scene: Scene, geometry: ReturnType<typeof makeGeometry>, plan: ParkLayout, on: {
  spot: (spot: ParkSpot | null) => void
  done: (plant: ParkPlantId, act: ParkAct) => void
  sound?: (kind: 'shake' | 'water' | 'fill' | 'please' | 'heart') => void
}): ParkStage {
  const all = new TransformNode('park plants', scene), white = geometry.paint('park plants', '#ffffff')
  const piece = (name: string, pieces: readonly Piece[], parent: TransformNode = all, shown = true) => {
    const mesh = geometry.figure(name, pieces, white)
    mesh.parent = parent
    mesh.isPickable = false
    if (!shown) mesh.setEnabled(false)
    return mesh
  }
  const middle = { x: plan.path.reduce((sum, p) => sum + p.x, 0) / plan.path.length, z: plan.path.reduce((sum, p) => sum + p.z, 0) / plan.path.length }

  const rigs = forTheWorld(() => parkPlantIds.map((id): PlantRig => {
    const { x, z, rx, rz } = plan.beds[id], { y, z: out, size } = headAt[id], parts = doorShapes[id]
    const root = new TransformNode(`plant ${id}`, scene)
    root.parent = all
    root.position.set(x, 0.1, z)
    root.scaling.setAll(plantSize)
    const home = Math.atan2(middle.x - x, middle.z - z)
    root.rotation.y = home
    piece(`plant ${id} stem`, parts.plant.slice(id === 'sen' ? 0 : 2), root)
    const head = new TransformNode(`plant ${id} head`, scene)
    head.parent = root
    head.position.set(0, y, out)
    // The height it rests at.
    head.metadata = y
    if (parts.fruit) piece(`plant ${id} fruit`, move([...parts.fruit], 0, 0, 0, 0, size), head)
    const eyes = piece(`plant ${id} eyes`, move([...parts.eyes], 0, 0, 0, 0, size), head)
    return { id, root, head, eyes, eyeLine: id === 'ot' ? 0.15 : id === 'chuoi' ? 0.09 : 0.04, x, z, rx, rz, home, spun: 0, awake: 0 }
  }))
  // Smaller ones of the same kind keep them company.
  piece('park seedlings', forTheWorld(() => rigs.flatMap(({ id, x, z, rx, rz, home }) => id === 'sen' ? [] : [-1, 1].flatMap((side) => {
    const a = home + side * 1.45
    return move(plantPieces(id, false), x + Math.sin(a) * rx * 0.72, 0.1, z + Math.cos(a) * rz * 0.72, home + side * 0.4, id === 'duaHau' ? 0.62 : 0.72)
  })), true))

  const can = piece('watering can', forTheWorld(wateringCan))
  can.scaling.setAll(1.15)
  const shelf = { x: plan.pump.x - 0.62, z: plan.pump.z + 0.55 }
  const several = (count: number, name: string, pieces: Piece[]): AbstractMesh[] => {
    const first = piece(name, pieces, all, false)
    return [first, ...Array.from({ length: count - 1 }, () => {
      const copy = first.createInstance(name)
      copy.parent = all
      copy.isPickable = false
      copy.setEnabled(false)
      return copy
    })]
  }
  const drops = several(10, 'park water', [pebble('#8fd3e6', 0, 0, 0, 0.07, 0.13, 0.07)])
  const dots = several(30, 'park ring', [pebble('#ffd45c', 0, 0, 0, 0.2, 0.14, 0.2)])
  const seeds = several(9, 'park seed', [pebble('#f2d79a', 0, 0, 0, 0.12, 0.16, 0.09)])
  const leaves = several(3, 'park fallen leaf', fallen())
  const love = piece('park heart', heart('#ff6b8a'), all, false)
  const kite = piece('park kite', kiteShape(), all, false)
  kite.scaling.setAll(1.25)
  const prop = piece('park stake', stake(), all, false)
  {
    const bed = plan.beds.chuoi, a = Math.atan2(middle.x - bed.x, middle.z - bed.z) + 0.75
    prop.position.set(bed.x + Math.sin(a) * 0.85, 0.12, bed.z + Math.cos(a) * 0.85)
    prop.rotation.set(0, a, 0)
    prop.scaling.setAll(1.45)
  }
  leaves.forEach((leaf, i) => {
    const bed = plan.beds.sen, a = Math.atan2(middle.x - bed.x, middle.z - bed.z) + (i - 1) * 0.6
    leaf.position.set(bed.x + Math.sin(a) * 1.5, 0.16, bed.z + Math.cos(a) * 1.35)
    leaf.rotation.y = i * 1.9
    leaf.scaling.setAll(1.3)
  })

  // Over the plant at hand: the hearts it has, and a picture of the next step.
  const sign = new TransformNode('park sign', scene)
  sign.parent = all
  const [full, empty] = ['#ff6b8a', '#f3e7e2'].map((hex) => [0, 1, 2].map((i) => {
    const mesh = piece('park sign heart', heart(hex), sign)
    mesh.scaling.setAll(0.42)
    mesh.position.x = (i - 1) * 0.36
    return mesh
  }))
  const signs = Object.fromEntries((['hand', 'can', 'hourglass', 'lock', ...parkPlantIds.map((id) => `wish ${id}` as const)] as SignId[]).map((id) => {
    const make = id === 'hand' ? hand : id === 'can' ? () => move(wateringCan(), 0, -0.22, 0, -Math.PI / 2) : id === 'hourglass' ? hourglass : id === 'lock' ? padlock : wishSign[id.slice(5) as ParkPlantId]
    const mesh = piece(`park sign ${id}`, make(), sign, false)
    mesh.position.y = 0.58
    mesh.scaling.setAll(1.15)
    return [id, mesh]
  })) as Record<SignId, Mesh>
  sign.setEnabled(false)

  let wanted = true
  let save = emptyFriends(), time = 0, meX = 1e6, meZ = 1e6
  let near: PlantRig | null = null, atPump = false, carried = false, taps = 0, stayed = 0, burst = 9, burstRig: PlantRig = rigs[0], loved = false
  let now: ParkSpot | null = null
  const play: ParkPlay = { rig: null, act: 'shake', time: 0, long: 1 }
  const steps = {} as Record<ParkPlantId, PlantStep>
  const show = (mesh: AbstractMesh, shown: boolean) => { if (mesh.isEnabled(false) !== shown) mesh.setEnabled(shown) }
  const putBack = () => {
    carried = false
    can.position.set(shelf.x, 0.04, shelf.z)
    can.rotation.set(0, 2.2, 0)
  }
  putBack()

  function dress() {
    for (const { id } of rigs) steps[id] = plantStep(save, id)
    show(prop, heartsOf(save, plantFriend('chuoi')) === 3 || (play.rig?.id === 'chuoi' && play.act === 'please'))
    leaves.forEach((leaf, i) => show(leaf, steps.sen === 'please' && i >= taps))
    const hearts = near ? heartsOf(save, plantFriend(near.id)) : 0, step = near ? steps[near.id] : 'closed'
    for (let i = 0; i < 3; i++) {
      show(full[i], i < hearts)
      show(empty[i], i >= hearts)
    }
    const next: SignId | null = step === 'shake' ? 'hand' : step === 'water' ? 'can' : step === 'wait' ? 'hourglass' : step === 'locked' ? 'lock' : step === 'please' ? `wish ${near!.id}` : null
    for (const id of Object.keys(signs) as SignId[]) show(signs[id], id === next)
    if (sign.isEnabled(false) !== (step !== 'closed')) sign.setEnabled(step !== 'closed')
  }
  function look(): ParkSpot | null {
    if (play.rig) return null
    // Somebody waits for water: at the pump, that comes first.
    if (atPump && !carried && rigs.some(({ id }) => steps[id] === 'water')) return { act: 'pump' }
    if (near) {
      const step = steps[near.id], plant = near.id
      if (step === 'shake') return { plant, act: 'shake' }
      if (step === 'water' && carried) return { plant, act: 'water' }
      if (step === 'please' && 'taps' in wishes[plant]) return { plant, act: 'please' }
    }
    return null
  }
  function refresh() {
    dress()
    const next = look()
    if (now === next || (now && next && now.act === next.act && ('plant' in now ? now.plant : '') === ('plant' in next ? next.plant : ''))) return
    now = next
    on.spot(next)
  }
  const pop = (rig: PlantRig, heartToo: boolean) => { burst = 0; burstRig = rig; loved = heartToo }
  const start = (rig: PlantRig, act: ParkAct) => {
    Object.assign(play, { rig, act, time: 0, long: act === 'please' ? wishLong[rig.id] : longs[act] })
    if (act === 'shake') pop(rig, false)
    on.sound?.(act)
    refresh()
  }
  function finish() {
    const { rig, act } = play as { rig: PlantRig; act: ParkAct }
    play.rig = null
    kite.setEnabled(false)
    if (act === 'water') putBack()
    if (act === 'please') {
      if (rig.id === 'duaHau') rig.spun += Math.PI
      const wish = wishes[rig.id]
      if ('taps' in wish && ++taps < wish.taps) {
        pop(rig, false)
        refresh()
        return
      }
      taps = 0
      rig.spun = 0
    }
    pop(rig, true)
    on.sound?.('heart')
    on.done(rig.id, act)
    refresh()
  }

  const stage: ParkStage = {
    spot: () => now,
    act() {
      if (play.rig || !now) return
      if (now.act !== 'pump') return start(near!, now.act)
      carried = true
      on.sound?.('fill')
      refresh()
    },
    touch(eye, ray) {
      if (!near || !now || now.act === 'pump') return false
      const dx = near.x - eye.x, dy = 1.4 - eye.y, dz = near.z - eye.z, long = Math.hypot(ray.x, ray.y, ray.z) || 1
      const k = (dx * ray.x + dy * ray.y + dz * ray.z) / long
      if (k < 0 || Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - k * k)) > 1.25) return false
      stage.act()
      return true
    },
    setFriends(next) {
      save = next
      refresh()
    },
    setEnabled(shown) {
      wanted = shown
      all.setEnabled(shown)
    },
    step(dt, x, z, heading = 0) {
      const eye = scene.activeCamera?.position, seen = wanted && (!eye || inReach(eye.x, eye.z, middle.x, middle.z, 95))
      if (all.isEnabled(false) !== seen) all.setEnabled(seen)
      const wide = Math.hypot(x - middle.x, z - middle.z)
      if (wide > 60 && meX === 1e6) return false
      time += dt
      meX = wide > 60 ? 1e6 : x
      meZ = z
      let best: PlantRig | null = null, least = nearBed
      if (save.open) for (let i = 0; i < rigs.length; i++) {
        const d = toBed(rigs[i], x, z)
        if (d < least) { least = d; best = rigs[i] }
      }
      const pumping = Math.hypot(x - plan.pump.x, z - plan.pump.z) < nearPump
      const changed = best !== near || pumping !== atPump
      if (best !== near) {
        // Half a wish does not keep.
        taps = stayed = 0
        if (near && !play.rig) near.spun = 0
        near = best
      }
      atPump = pumping
      if (carried && wide > 21) putBack()
      if (changed) refresh()
      if (play.rig) {
        play.time += dt
        if (play.rig.id === 'ot' && play.act === 'please') {
          show(kite, true)
          fan(kite, play.rig, play.time, play.long)
        }
        if (play.time >= play.long) finish()
      }
      const company = near !== null && 'stay' in wishes[near.id] && steps[near.id] === 'please' && !play.rig
      if (company) {
        stayed += dt
        if (stayed >= (wishes[near!.id] as { stay: number }).stay) {
          stayed = 0
          Object.assign(play, { rig: near, act: 'please', time: 0, long: 0 })
          finish()
        }
      }
      fillRing(dots, near ?? rigs[0], stayed / 5, company && stayed > 0)
      for (let i = 0; i < rigs.length; i++) stepPlant(rigs[i], dt, time, rigs[i] === near, x, z, play)
      if (carried) carryCan(can, dt, x, z, heading, play)
      rain(drops, can, play)
      if (burst < 2) stepBurst(seeds, love, burst += dt, burstRig.x, 1.9, burstRig.z, loved)
      if (near) {
        sign.position.set(near.x, (near.id === 'duaHau' ? 2.15 : near.id === 'sen' ? 2.2 : near.id === 'chuoi' ? 3.5 : 2.95) + Math.sin(time * 2.4) * 0.05, near.z)
        sign.rotation.y = Math.atan2(x - near.x, z - near.z)
      }
      return true
    },
  }
  stage.setFriends(save)
  return stage
}
