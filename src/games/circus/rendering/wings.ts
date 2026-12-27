// The room behind the ring: a rack for every night with a costume for each of its acts, and the player before one of them.
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { size } from './performer.hot'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { cuts, solid } from '../../../blockShapes'
import { coral, count, cream, curtain, gold, plum, sheet, tau, velvet } from '../../../circusShapes'
import { bar, pebble, spun } from '../../../itemShapes'
import { movedPieces, shade, type Piece } from '../../../peopleShapes'
import { forTheWorld, ringData, type Ring } from '../../../roundShapes'
import { cutData } from '../../../squareShapes'
import { isOpen, nextNight, nights, nightsOpen, type ActId, type CircusSave } from '../save/circusSave'
import { bowlerHat, boxCap, bunnyEars, costumes, crashHelmet, fireHelmet, giraffeHorns, helmet, jockeyCap, pandaEars, partyHat, tallHat, turban } from './acts/costumes'
import type { ActView, Backstage } from './acts/view'
import { makePerformer } from './performer'
import { drawWings, type WingsState } from './wings.hot'

export type Spot = { id: ActId; x: number; y: number; width: number; height: number }
export type Wings = {
  /** The rack they stand before, and how many are open. */ readonly night: number
  readonly open: number
  /** Walks to another rack, or is there at once. */ go(night: number, atOnce?: boolean): void
  /** Where the costumes of this rack are on a screen of this size. */ spots(width: number, height: number): Spot[]
  setStars(save: CircusSave): void
  /** They turn on the spot and stand there in the clothes of the act. */ change(id: ActId, view: ActView, done: () => void): void
  /** Back in their own clothes. */ rest(): void
  draw(seconds: number): void
}

export const step = 0.95, railY = 3.3, apart = 1.16
/** The racks stand in one row, this far from each other, and the room is as long as they need. */
const rackGap = 5.6, span = (nights.length - 1) * rackGap
/** Where a costume hangs on its rack, from the middle. */
const placeOf = (night: number, i: number) => (i - (nights[night].length - 1) / 2) * apart
const starOutline = Array.from({ length: 10 }, (_, i): [number, number] => { const a = Math.PI / 2 + i / 10 * tau, k = i % 2 ? 0.07 : 0.135; return [Math.cos(a) * k, Math.sin(a) * k] })

/** The clothes of an act on a hanger, seen from the front. The hook is at y = 0. */
function hungClothes(id: ActId): Piece[] {
  const { look, trimmings } = costumes[id], hex = (key: string) => String(look[key as keyof typeof look]), k = 1.18, drop = 0.62
  const top = hex('topColor'), trim = hex('trimColor'), legs = hex('bottomColor'), short = look.bottom === 'sports-shorts', stripes = look.top === 'striped-tee', bare = look.top === 'tank', tights = look.bottom === 'leggings'
  const { torso = [], cuffs = [] } = trimmings, block = cuts.block
  const clothes: Piece[] = [
    solid(top, block, [[-0.02, 0.38, 0.2], [0.27, 0.4, 0.21], [0.36, 0.3, 0.18]], block.body, [0.01, 0.04]),
    ...(stripes ? [0.06, 0.15, 0.24].map((y) => solid(trim, block, [[y - 0.02, 0.402, 0.212], [y + 0.02, 0.404, 0.213]], block.body, [0.004, 0.004])) : []),
    ...([-1, 1] as const).flatMap((s) => [
      // Empty sleeves hang straight down.
      // A shirt without sleeves shows only its shoulder straps.
      ...(bare ? [solid(top, block, [[0.3, 0.1, 0.17, s * 0.13, 0], [0.42, 0.075, 0.13, s * 0.1, 0]], block.limb, [0.02, 0.02])] : [solid(top, block, [[stripes ? 0.1 : -0.06, 0.105, 0.11, s * 0.265, 0], [0.24, 0.115, 0.12, s * 0.24, 0], [0.33, 0.09, 0.11, s * 0.19, 0]], block.limb, [0.01, 0.03])]),
      ...(stripes || bare ? [] : movedPieces([...cuffs], s * 0.266, -0.05, 0)),
      solid(legs, block, [[short ? -0.2 : -0.44, tights ? 0.115 : 0.15, tights ? 0.1 : 0.13, s * 0.096, 0], [0, 0.18, 0.18, s * 0.09, 0]], block.limb, [0.012, 0.012]),
    ]),
    // What is sewn on sits a little nearer: an empty shirt is flatter than a chest.
    ...torso.map(({ hex: color, shape }) => ({ hex: color, shape: { ...shape, positions: shape.positions.map((v, i) => v * [1, 0.82, 0.8][i % 3]) } })),
  ]
  return [
    ...movedPieces(clothes.map(({ hex: color, shape }) => ({ hex: color, shape: { ...shape, positions: shape.positions.map((v) => v * k) } })), 0, -drop, 0, [0, Math.PI, 0]),
    // A bent wooden hanger and its hook.
    bar('#c08a55', [[-0.26, -0.24, 0, 0.02, 0.026], [-0.12, -0.165, 0, 0.026, 0.028], [0, -0.14, 0, 0.03, 0.03], [0.12, -0.165, 0, 0.026, 0.028], [0.26, -0.24, 0, 0.02, 0.026]], { sides: 10 }),
    bar(gold, [[0, -0.14, 0, 0.011], [0, -0.05, 0, 0.011], [0.035, -0.02, 0, 0.011], [0.035, 0.02, 0, 0.011], [0, 0.042, 0, 0.011], [-0.035, 0.02, 0, 0.011]], { sides: 7 }),
  ]
}
/** What is worn on the head hangs on the hook as well. */
const hats: Record<ActId, () => Piece[]> = {
  juggling: () => bowlerHat(),
  plates: () => [...costumes.plates.trimmings.head ?? []],
  chairs: () => [],
  rope: () => [],
  spinning: () => boxCap(),
  hats: () => [],
  trapeze: () => [],
  silks: () => [],
  seesaw: () => [],
  chest: () => [],
  globe: () => helmet(),
  hoops: () => [],
  monkey: () => [],
  elephant: () => fireHelmet(),
  lady: () => turban(),
  wheel: () => [],
  cannon: () => crashHelmet(),
  penguins: () => [],
  seals: () => [],
  lion: () => [],
  strong: () => [],
  doves: () => [],
  bubble: () => [],
  rabbits: () => bunnyEars(),
  giraffe: () => giraffeHorns(),
  pairs: () => [],
  drums: () => pandaEars(),
  beams: () => partyHat(),
  mirror: () => partyHat(),
  ostrich: () => jockeyCap(),
  gala: () => tallHat(),
}

function room(): Piece[] {
  const boards = ['#a8693f', '#b57647', '#9c6039']
  return [
    ...count(26, (i) => [bar(boards[i % 3], [[-11, -0.2, -2 + i * 0.42, 0.05, 0.2], [11 + span, -0.2, -2 + i * 0.42, 0.05, 0.2]], { sides: 8, square: 5, ends: 0.1, smooth: 1 })]),
    // The low stage of the rack.
    sheet('#c98d58', (u, v) => [-9 + u * (18 + span), step, 0.1 - (1 - v) * 1.7], 2, 1, 0.06),
    ...count(Math.round((18 + span) * 2), (i) => [sheet(i % 2 ? cream : coral, (u, v) => [-9 + (i + u) / Math.round((18 + span) * 2) * (18 + span), v * (step - 0.05), 0.08 + Math.sin(u * Math.PI) * 0.02], 5, 1, 0.02)]),
    bar(gold, [[-9, step, 0.12, 0.05], [9 + span, step, 0.12, 0.05]], { sides: 10 }),
    bar(gold, [[-9, 0.05, 0.12, 0.04], [9 + span, 0.05, 0.12, 0.04]], { sides: 10 }),
    // The cloth behind.
    ...([-1, 1] as const).flatMap((s) => movedPieces(curtain(10 + span / 2, 8, s, 0, Math.round(40 + span * 2), '#7c2b3c', 0.1), span / 2, 0, -1.5)),
  ]
}
function rack(): Piece[] {
  const half = apart + 0.62
  return [
    // A round rug before it.
    ...movedPieces([spun(plum, [[1.52, 0], [1.52, 0.03], [1.5, 0.04], [0, 0.04]]), spun(gold, [[1.41, 0.03], [1.4, 0.05], [1.32, 0.05], [1.31, 0.03]]), spun(velvet, [[1.2, 0.03], [1.18, 0.052], [0, 0.052]])], 0, 0, 2.1),
    bar(gold, [[-half, railY, -0.5, 0.03], [half, railY, -0.5, 0.03]], { sides: 12 }),
    ...([-1, 1] as const).flatMap((s) => [
      bar(gold, [[s * half, step + 0.12, -0.5, 0.034], [s * half, railY + 0.1, -0.5, 0.03]], { sides: 12 }), pebble(coral, s * half, railY + 0.18, -0.5, 0.17, 0.17, 0.17),
      bar(gold, [[s * half, step + 0.12, -0.86, 0.03], [s * half, step + 0.12, -0.14, 0.03]], { sides: 10 }),
      ...([-0.82, -0.18] as const).map((z): Piece => ({ hex: '#3a3142', shape: turnedRing(s * half, step + 0.06, z) })),
    ]),
    bar(gold, [[-half, step + 0.12, -0.5, 0.024], [half, step + 0.12, -0.5, 0.024]], { sides: 10 }),
  ]
}
const turnedRing = (x: number, y: number, z: number) => movedPieces([{ hex: '', shape: ringData(0.042, 0.02, 16) }], x, y, z, [0, 0, Math.PI / 2])[0].shape
/** An open trunk with the juggling balls, and a mirror in a round frame: seen on a wide screen. */
function sides(): Piece[] {
  const wood = '#8a5a44', x = -2.75
  const lid: Ring[] = [[x - 0.55, 0.78, -0.02, 0.05, 0.4], [x + 0.55, 0.78, -0.02, 0.05, 0.4]]
  return [
    ...movedPieces([bar(wood, [[-0.55, 0.28, 0, 0.28, 0.36], [0.55, 0.28, 0, 0.28, 0.36]], { sides: 20, square: 6, ends: 0.12 }), ...([-0.36, 0.36] as const).map((at) => bar(gold, [[at - 0.045, 0.28, 0, 0.292, 0.372], [at + 0.045, 0.28, 0, 0.292, 0.372]], { sides: 20, square: 6, ends: 0.1 }))], x, 0, 0.9),
    ...movedPieces([bar(shade(wood, 1.12), lid.map(([lx, , , w, d]): Ring => [lx - x, 0, 0, w, d]), { sides: 18, square: 5, ends: 0.12 })], x, 0.92, 0.5, [-1.15, 0, 0]),
    ...([[-0.28, coral], [0.02, '#2f9c95'], [0.3, gold]] as const).map(([dx, hex]) => pebble(hex, x + dx, 0.64, 0.92, 0.26, 0.26, 0.26)),
    // The mirror.
    { hex: gold, shape: movedPieces([{ hex: gold, shape: ringData(0.62, 0.06, 40, 9) }], 2.8, 1.42, 0.6, [Math.PI / 2, 0, 0])[0].shape },
    ...movedPieces([spun('#cfe3ea', [[0, 0.02], [0.6, 0.02], [0.6, -0.02], [0, -0.02]])], 2.8, 1.42, 0.6, [Math.PI / 2, 0, 0]),
    ...movedPieces([bar('#eef7f8', [[-0.3, -0.16, 0.03, 0.03, 0.006], [0.12, 0.26, 0.03, 0.03, 0.006]], { sides: 8 }), bar('#eef7f8', [[-0.18, -0.24, 0.03, 0.014, 0.006], [0.24, 0.18, 0.03, 0.014, 0.006]], { sides: 8 })], 2.8, 1.42, 0.6),
    spun(wood, [[0, 0], [0.34, 0], [0.34, 0.05], [0.08, 0.1], [0.05, 0.4], [0.05, 0.82], [0, 0.82]], 2.8, 0, 0.6),
  ]
}

export async function makeWings({ stage, look, white }: Backstage): Promise<Wings> {
  const { geometry, wings: parent, scene } = stage
  const lay = (name: string, pieces: readonly Piece[], under: TransformNode = parent): Mesh => {
    const mesh = geometry.item(name, pieces, 0, 0, 0, white)
    mesh.parent = under
    mesh.isPickable = false
    return mesh
  }
  forTheWorld(() => { for (const mesh of [lay('wings room', room()), lay('wings trunk and mirror', sides())]) mesh.freezeWorldMatrix() })
  stage.lamps([
    ...Array.from({ length: 33 + Math.round(span / 0.5375) }, (_, i): [number, number, number] => [-8.6 + i * 0.5375, 4.5 - 0.42 * Math.sin((i % 8) / 8 * Math.PI), -0.7]),
    ...Array.from({ length: 12 }, (_, i): [number, number, number] => { const a = i / 12 * tau; return [2.8 + Math.cos(a) * 0.62, 1.42 + Math.sin(a) * 0.62, 0.7] }),
  ], parent)
  const goldStar = geometry.paint('wings star', '#ffc94a', 0.45), dimStar = geometry.paint('wings star to win', '#5a3050', 0.1)
  // What is still to come is a black shape, without a colour or a name.
  const dark = geometry.paint('costumes in the dark', '#000000')
  const racks = nights.map((acts, night) => {
    const stand = new TransformNode('rack', scene)
    stand.parent = parent
    stand.position.x = night * rackGap
    const frame = lay('costume rack', rack(), stand)
    frame.freezeWorldMatrix()
    const hung = acts.map((id: ActId, i) => {
      const hook = new TransformNode('costume ' + id, scene)
      hook.parent = stand
      hook.position.set(placeOf(night, i), railY - 0.01, -0.5)
      const cloth = [lay('hung ' + id, hungClothes(id), hook)], hat = hats[id]()
      if (hat.length) {
        const mesh = lay('hung hat', hat, hook)
        mesh.scaling.setAll(0.86); mesh.rotation.set(0.12, Math.PI, 0.06); mesh.position.set(0, 0.0, 0.1)
        cloth.push(mesh)
      }
      const stars = [-1, 0, 1].map((k) => {
        const mesh = geometry.item('costume star', [{ hex: '#ffffff', shape: cutData(starOutline, 0.06, 0.02) }], placeOf(night, i) + k * 0.28, railY + 0.62 + (k ? 0 : 0.08), -0.3, goldStar)
        mesh.parent = stand
        mesh.setEnabled(false)
        return mesh
      })
      return { id, hook, cloth, stars, x: night * rackGap + placeOf(night, i) }
    })
    return { stand, hung }
  }), costumesHung = racks.flatMap(({ hung }) => hung), idOf = costumesHung.map(({ id }) => id)
  const own = await makePerformer(scene, geometry, look)
  own.root.parent = parent
  const s: WingsState = { time: 0, own, hooks: costumesHung.map(({ hook }) => hook), places: costumesHung.map(({ x }) => x), glow: stage.wingsGlow('#ffcf7a'), next: 0, x: 0, goal: 0, chosen: -1, at: 0, other: null, home: null, homeSize: 1, done: null }

  const world = new Vector3(), screen = new Vector3()
  let night = 0, open = 1
  return {
    get night() { return night },
    get open() { return open },
    go(next, atOnce) {
      night = next
      s.goal = night * rackGap
      if (atOnce) s.x = s.goal
      stage.goTo(s.goal, atOnce)
    },
    spots(width, height) {
      const view = stage.camera.getViewMatrix(true).multiply(stage.camera.getProjectionMatrix(true)), port = stage.camera.viewport.toGlobal(width, height)
      // As it will be once the eye stands before the rack.
      const at = (x: number, y: number) => { Vector3.ProjectToRef(world.set(stage.camera.position.x + x, y, -0.4), Matrix.IdentityReadOnly, view, port, screen); return [screen.x, screen.y] as const }
      return nights[night].map((id, i) => {
        const [x0, y0] = at(placeOf(night, i) - apart / 2, railY + 0.45), [x1] = at(placeOf(night, i) + apart / 2, railY + 0.45), [, y1] = at(0, step + 0.3)
        return { id, x: x0, y: y0, width: x1 - x0, height: y1 - y0 }
      })
    },
    setStars(save) {
      open = nightsOpen(save)
      racks.forEach(({ stand, hung }, i) => {
        // A rack that is not open yet is not there to be seen.
        stand.setEnabled(i < open)
        for (const { id, cloth: meshes, stars } of hung) {
          const got = save.levels[id] ?? 0
          for (const mesh of meshes) mesh.material = isOpen(save, id) ? white : dark
          stars.forEach((mesh, k) => { mesh.setEnabled(got > 0); mesh.material = k < got ? goldStar : dimStar })
        }
      })
      // The next costume to try glows, wherever it hangs.
      const here = nextNight(save)
      s.next = idOf.findIndex((id) => !save.levels[id] && (nights[here] as readonly ActId[]).includes(id))
    },
    change(id, view, done) {
      s.chosen = idOf.indexOf(id)
      s.at = 0
      s.done = done
      s.other = view.who
      // They may sit on something, and be smaller there.
      s.home = view.who.root.parent as TransformNode
      s.homeSize = view.who.root.scaling.x
      view.who.root.parent = parent
      view.who.root.scaling.setAll(size)
      view.who.root.setEnabled(false)
    },
    rest() {
      if (s.other && s.home) { s.other.root.parent = s.home; s.other.root.scaling.setAll(s.homeSize); s.other.root.setEnabled(true) }
      s.other = s.home = s.done = null
      s.chosen = -1
      own.root.setEnabled(true)
    },
    draw(seconds) { drawWings(s, seconds) },
  }
}
