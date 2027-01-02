// Everything that moves while the house is guarded, made once: a layer of instances for
// each part of a zombie or a friend, and for what flies, burns and lies about.
import { holes } from '../gameplay/holes'
import { culmLong, culms, culmWide } from '../gameplay/culms'
import { lanternSpots } from '../../../otherMaps'
import { floraPieces } from '../../../safariShapes'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import type { Scene } from '@babylonjs/core/scene'
import { joined, loadDoorModels, type ColoredShape } from '../../../doorModels'
import { parkPlantIds, type FighterId, type ParkPlantId } from '../../../friends'
import type { makeGeometry } from '../../../geometry'
import { bar, pebble, spun , move } from '../../../itemShapes'
import type { Piece } from '../../../peopleShapes'
import { ringData } from '../../../roundShapes'
import { pad as cemeteryPad } from '../../cemetery/rendering/cemeteryShapes'
import { mostFoes, mostPeople, mostPads, mostPlaces } from '../gameplay/guard'
import { seatColors } from '../gameplay/houseProtocol'
import { loadFighter } from './fighterShapes'
import { innerFlames, ringFlames, type Bits, type GuardArt, type Layer, type PlantLayers, type ZombieLayers } from './guardArt.hot'

type Geometry = ReturnType<typeof makeGeometry>
/** A rounded bar one metre long, lying across. */
const lifeBar = (thick: number): readonly Piece[] => [bar('#ffffff', [[-0.5, 0, 0, 0.01], [-0.485, 0, 0, thick * 0.75], [-0.46, 0, 0, thick], [0.46, 0, 0, thick], [0.485, 0, 0, thick * 0.75], [0.5, 0, 0, 0.01]], { sides: 12, smooth: 0 })]
// Room for this many friends to begin with; `holdCrowd` makes more.
const startPosts = 12

export async function makeGuardArt(scene: Scene, geometry: Geometry, root: TransformNode): Promise<GuardArt> {
  let holds = () => startPosts
  const models = await loadDoorModels(scene), all: Layer[] = [], white = geometry.paint('guard friends', '#ffffff')
  // Named soft, so that it is lit from the viewer's side (flatTone.ts) and its gold is never in the dark.
  const golden = geometry.paint('gate key soft', '#ffffff')
  golden.fogEnabled = false
  const crowd: GuardArt['crowd'] = []
  /** A layer that takes `per` instances for every friend, and `extra` besides. */
  const each = (made: Layer, per: number, extra = 0) => {
    crowd.push({ layer: made, per, extra })
    return made
  }
  function layer(name: string, shape: ColoredShape, most: number, glow?: string, own = white): Layer {
    const paint = glow ? geometry.paint(name, glow, 1) : own, mesh = geometry.shaped(`guard ${name}`, 0, 0, 0, { ...shape, uvs: [] }, paint), at = new Float32Array(most * 16)
    if (glow) paint.disableLighting = true
    else mesh.setVerticesData('color', shape.colors)
    mesh.parent = root
    mesh.isPickable = false
    mesh.alwaysSelectAsActiveMesh = true
    mesh.freezeWorldMatrix()
    mesh.thinInstanceSetBuffer('matrix', at, 16, false)
    mesh.thinInstanceCount = 0
    mesh.setEnabled(false)
    const made = { mesh, at, n: 0, most }
    all.push(made)
    return made
  }
  const glowing = (name: string, pieces: readonly Piece[], most: number, hex: string) => layer(name, joined(pieces), most, hex)
  const bits = (name: string, pieces: readonly Piece[], most: number, heavy: number, glow?: string): Bits => ({
    x: new Float32Array(most), y: new Float32Array(most), z: new Float32Array(most), vx: new Float32Array(most), vy: new Float32Array(most), vz: new Float32Array(most),
    left: new Float32Array(most), next: 0, heavy, layer: layer(name, joined(pieces), most, glow),
  })
  const friend = (id: ParkPlantId, held: boolean): PlantLayers => {
    const { plant, fruit, eyes } = models[id], name = held ? `held ${id}` : id
    // A friend who throws has its own fruit at home and two on the way.
    const some = (part: string, shape: ColoredShape, per: number) => held ? layer(`${name} ${part}`, shape, 2) : each(layer(`${name} ${part}`, shape, per * startPosts), per)
    const made: PlantLayers = { plant: some('plant', plant, 1), fruit: fruit ? some('fruit', fruit, 3) : null, eyes: some('eyes', eyes, 3) }
    if (held) for (const part of [made.plant, made.fruit, made.eyes]) if (part) part.mesh.visibility = 0.62
    return made
  }
  const friends = (held: boolean) => Object.fromEntries(parkPlantIds.map((id) => [id, friend(id, held)])) as Partial<Record<FighterId, PlantLayers>>
  const plants = friends(false), heldPlants = friends(true), asked = new Set<FighterId>()
  /** Fetches whoever may stand this time and has no shape here yet. */
  const need = (id: FighterId) => {
    if (!id.includes(':') || asked.has(id)) return
    asked.add(id)
    void loadFighter(scene, id).then(({ body, limbs }) => {
      if (scene.isDisposed) return
      const make = (held: boolean): PlantLayers => {
        const name = held ? `held ${id}` : id
        const one = (part: string, shape: ColoredShape) => {
          const made = held ? layer(`${name} ${part}`, shape, 2) : each(layer(`${name} ${part}`, shape, holds()), 1)
          if (held) made.mesh.visibility = 0.62
          return made
        }
        return { plant: one('body', body), fruit: null, eyes: null, limbs: limbs.map(({ role, shape, joint }) => ({ role, joint, layer: one(role, shape) })) }
      }
      plants[id] = make(false)
      heldPlants[id] = make(true)
    })
  }
  const zombie = (name: 'zombie' | 'zombie-toc') => Object.fromEntries(Object.entries(models[name]).map(([group, shape]) => [group, layer(`${name} ${group}`, shape, mostFoes)])) as ZombieLayers
  // A flat round patch: how dark it is in the middle, then further out, step by step.
  const patch = (name: string, most: number, hex: string, [red, green, blue]: readonly [number, number, number], sides: number, middle: number, steps: readonly (readonly [far: number, dark: number, tint?: readonly [number, number, number]])[]) => {
    const shape: ColoredShape = { positions: [0, 0, 0], normals: [0, 1, 0], colors: [red, green, blue, middle], indices: [] }
    for (const [k, [far, dark, tint = [red, green, blue] as const]] of steps.entries()) for (let i = 0; i < sides; i++) {
      const a = i / sides * Math.PI * 2, next = (i + 1) % sides, here = 1 + k * sides, inner = here - sides
      shape.positions.push(Math.cos(a) * far, 0, Math.sin(a) * far)
      shape.normals.push(0, 1, 0)
      shape.colors.push(...tint, dark)
      if (k) shape.indices.push(inner + i, inner + next, here + i, inner + next, here + next, here + i)
      else shape.indices.push(0, here + next, here + i)
    }
    const made = layer(name, shape, most, hex)
    made.mesh.setVerticesData('color', shape.colors)
    made.mesh.hasVertexAlpha = true
    const paint = made.mesh.material as ReturnType<Geometry['paint']>
    paint.backFaceCulling = false
    paint.disableDepthWrite = true
    paint.zOffset = -1
    return made
  }
  // A shadow is darkest under the feet and gone at its edge; the circle of a friend is fullest at its rim.
  const shade = each(patch('shade', mostFoes + startPosts, '#0b1818', [0.04, 0.09, 0.09], 20, 0.5, [[0.55, 0.3], [1, 0]]), 1, mostFoes)
  const zone = patch('zone', 1, '#ffe9a8', [1, 0.91, 0.66], 64, 0.06, [[0.6, 0.1], [1, 0.3]])
  const broth = patch('broth', 1, '#eda24e', [0.93, 0.64, 0.31], 64, 0.5, [[0.8, 0.62], [0.95, 0.5], [1, 0]])
  const ring = (name: string, hex: string, most = 2, seen = 0.85) => {
    const made = glowing(name, [{ hex: '#ffffff', shape: ringData(1, 0.012, 64) }], most, hex)
    made.mesh.visibility = seen
    return made
  }
  // A flat chevron that points along +z.
  const chevron = { positions: [-0.62, 0, -0.42, 0, 0, 0.24, 0.62, 0, -0.42, 0.62, 0, 0.02, 0, 0, 0.68, -0.62, 0, 0.02], normals: Array.from({ length: 6 }, () => [0, 1, 0]).flat(), indices: [0, 5, 1, 5, 4, 1, 1, 4, 3, 1, 3, 2, 0, 1, 5, 5, 1, 4, 1, 3, 4, 1, 2, 3], uvs: [] }
  const arrowhead = { positions: [-0.8, 0, -0.5, 0, 0, 0.5, 0, 0, -0.05, 0.8, 0, -0.5], normals: [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], indices: [0, 2, 1, 2, 3, 1, 0, 1, 2, 2, 1, 3], uvs: [] }
  const bead = (x: number, y: number, z: number, size: number) => spun('#ffffff', [[0, y - size * 1.5], [size, y], [0, y + size * 1.5]], x, 0, z, 6)
  const ringAt = (wide: number, thick: number, y: number): Piece => move([{ hex: '#ffffff', shape: ringData(wide, thick, 64) }], 0, y, 0)[0]
  const foot: readonly Piece[] = [ringAt(2.2, 0.05, 0), ringAt(1.82, 0.025, 0), ...Array.from({ length: 12 }, (_, i) => bead(2.01 * Math.cos(i / 6 * Math.PI), 0.08, 2.01 * Math.sin(i / 6 * Math.PI), 0.08)),
    ringAt(1.32, 0.012, 3.05), pebble('#ffffff', 0, 3.84, 0, 0.22, 0.22, 0.22, undefined, 8)]
  const cover: readonly Piece[] = [spun('#ffffff', [[2.2, 0], [2.12, 0.95], [1.83, 2.1], [1.32, 3.05], [0.7, 3.6], [0, 3.8]], 0, 0, 0, 40)]
  const held = (name: string, hex: string, pieces: readonly Piece[], seen: number) => {
    const made = glowing(name, pieces, mostPlaces, hex), paint = made.mesh.material as ReturnType<Geometry['paint']>
    made.mesh.visibility = seen
    paint.backFaceCulling = false
    paint.disableDepthWrite = true
    return made
  }
  /** The ground a bamboo covers as it comes down, seen through. */
  const strip = (name: string, hex: string) => {
    const made = glowing(name, [{ hex: '#ffffff', shape: { positions: [-culmWide, 0, 0.3, culmWide, 0, 0.3, culmWide, 0, culmLong, -culmWide, 0, culmLong], normals: [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], indices: [0, 1, 2, 0, 2, 3], uvs: [] } }], 1, hex), paint = made.mesh.material as ReturnType<Geometry['paint']>
    made.mesh.visibility = 0.42
    paint.backFaceCulling = false
    paint.disableDepthWrite = true
    return made
  }
  const dot = (name: string, most: number, hex: string) => glowing(name, [pebble('#ffffff', 0, 0, 0, 0.18, 0.1, 0.18, undefined, 7)], most, hex)
  const owners: Layer[] = []
  const made: GuardArt = {
    owners,
    tellApart() { seatColors.forEach((hex, i) => owners.push(each(glowing(`owner ${i}`, [{ hex: '#ffffff', shape: ringData(1.08, 0.055, 48) }], holds(), hex), 1))) },
    all, need, plants, held: heldPlants, zombies: ((thuong, toc) => ({ thuong, toc, non: thuong, xo: thuong, nhanh: thuong, to: toc, trum: toc }))(zombie('zombie'), zombie('zombie-toc')),
    pad: layer('pad', joined(cemeteryPad('#4c8f52')), mostPads + 1), glowStone: glowing('glow stone', [pebble('#ffffff', 0, 0, 0, 0.36, 0.3, 0.36, undefined, 10)], 8, '#ffd97a'),
    // A hole in the street: the dark mouth, broken earth and stones round it. The ring draws in as one is about to climb out.
    hole: layer('hole', joined([spun('#241820', [[1.6, 0], [1.55, 0.07], [1.3, 0.2], [1.15, 0.11], [0, 0.11]], 0, 0, 0, 28),
      ...Array.from({ length: 9 }, (_, i) => pebble(i % 2 ? '#8a6a4a' : '#6f543c', 1.45 * Math.cos(i / 9 * Math.PI * 2), 0.14, 1.45 * Math.sin(i / 9 * Math.PI * 2), 0.5 + i % 3 * 0.12, 0.3, 0.42, undefined, 9))]), holes.length),
    'hole lit': ring('hole lit', '#c6ff5a', 6, 0.95),
    // Tall bamboo as it stands and falls, the ring at its foot, and the ground it will cover.
    culm: layer('culm', joined(move(floraPieces.tre(), 0, 0, 0, 0, culmLong / 6.2)), culms.length), 'culm foot': ring('culm foot', '#ffe27a', culms.length, 0.95), strip: strip('strip', '#ffe27a'), 'strip lit': strip('strip lit', '#ff6a4c'),
    // A lantern to carry, and the light it throws.
    lantern: layer('lantern', joined([spun('#5a4632', [[0, 0], [0.24, 0], [0.24, 0.07], [0, 0.07]], 0, 0, 0, 18), ...[0, 1, 2, 3].map((i) => bar('#5a4632', [[Math.cos(i * 1.57) * 0.2, 0.05, Math.sin(i * 1.57) * 0.2, 0.02], [Math.cos(i * 1.57) * 0.2, 0.55, Math.sin(i * 1.57) * 0.2, 0.02]], { sides: 6 })), spun('#5a4632', [[0, 0.72], [0.1, 0.7], [0.28, 0.54], [0, 0.54]], 0, 0, 0, 18), move([{ hex: '#5a4632', shape: ringData(0.12, 0.018, 18) }], 0, 0.72, 0)[0]]), lanternSpots.length),
    pool: patch('pool', lanternSpots.length, '#ffc56b', [1, 0.8, 0.45], 48, 0.34, [[0.35, 0.24], [0.7, 0.14], [0.96, 0.1], [1, 0]]),
    nest: layer('nest', joined([pebble('#6d3f5f', 0, 0.35, 0, 2.2, 1.1, 2, undefined, 16), pebble('#59304f', 0.5, 0.85, 0.2, 1, 0.8, 1, undefined, 12), pebble('#c6e06a', -0.3, 0.92, -0.2, 0.55, 0.45, 0.55, undefined, 10)]), 4),
    eyes: glowing('night eyes', [pebble('#ffffff', -0.11, 0, 0.27, 0.08, 0.06, 0.04, undefined, 7), pebble('#ffffff', 0.11, 0, 0.27, 0.08, 0.06, 0.04, undefined, 7)], mostFoes, '#e8ff9a'),
    // Worn over the weed: a leaf hat of the south, or a tin bucket upside down.
    // How much whoever fights still takes, over their heads: the plate, what is left, and the same when it is little.
    'life plate': glowing('life plate', lifeBar(0.085), mostPeople, '#1d2b4a'), life: glowing('life', lifeBar(0.055), mostPeople, '#7fd66b'), 'life low': glowing('life low', lifeBar(0.055), mostPeople, '#ff5a4a'),
    hat: layer('hat', joined([bar('#e8d59a', [[0, 0.17, 0, 0.42], [0, 0.26, 0, 0.3], [0, 0.46, 0, 0.012]], { sides: 18, smooth: 3 })]), mostFoes),
    bucket: layer('bucket', joined([bar('#aeb6c2', [[0, 0.12, 0, 0.29], [0, 0.46, 0, 0.23], [0, 0.49, 0, 0.012]], { sides: 18, smooth: 0 }), bar('#7f8894', [[0, 0.12, 0, 0.31], [0, 0.16, 0, 0.31]], { sides: 18 })]), mostFoes), shade, zone, broth, cover: each(ring('cover', '#fff4d0', startPosts, 0.4), 1),
    pit: patch('pit', 12, '#3a2a1c', [0.23, 0.16, 0.11], 24, 0.95, [[0.8, 0.85], [1, 0]]),
    wall: layer('wall', joined([pebble('#8d8778', -0.5, 0.3, 0, 0.7, 0.6, 0.6, undefined, 9), pebble('#a39c8b', 0.05, 0.42, 0.05, 0.75, 0.85, 0.65, undefined, 9), pebble('#7f7a6c', 0.55, 0.27, -0.03, 0.6, 0.55, 0.55, undefined, 9)]), 12),
    decoy: layer('decoy', joined([spun('#f2ead8', [[0, 0], [0.26, 0.04], [0.12, 0.7], [0.1, 0.9], [0, 0.93]], 0, 0, 0), pebble('#f2ead8', 0, 1.12, 0, 0.4, 0.4, 0.4), bar('#c8453d', [[-0.4, 0.72, 0, 0.04], [0.4, 0.72, 0, 0.04]], { sides: 6 })]), 12),
    spot: glowing('spot', [pebble('#ffffff', 0, 0, 0, 0.16, 0.16, 0.16, undefined, 8)], mostFoes, '#fff08a'),
    warn: glowing('warn', [spun('#ffffff', [[0, -0.5], [0.42, 0.05], [0.15, 0.05], [0.15, 0.55], [0, 0.58]], 0, 0, 0)], 3, '#ffb13d'),
    // What marks a place as something to hold: a double ring with beads at its foot, a high thin dome
    // of light over it and motes that rise inside; gold while all is well, red while it is attacked.
    beacon: held('beacon', '#ffd45c', foot, 0.95), dome: held('dome', '#ffd45c', cover, 0.09),
    'beacon hit': held('beacon hit', '#ff5a47', foot, 0.95), 'dome hit': held('dome hit', '#ff5a47', cover, 0.17),
    motes: glowing('motes', Array.from({ length: 14 }, (_, i) => bead((1.75 + i % 3 * 0.12) * Math.cos(i / 14 * Math.PI * 2), 0.3 + i * 0.47 % 2.2, (1.75 + i % 3 * 0.12) * Math.sin(i / 14 * Math.PI * 2), 0.05)), mostPlaces, '#ffd45c'),
    // The ways on the ground as a map is shown from above, seen through whatever stands over them.
    route: glowing('route', [{ hex: '#ffffff', shape: arrowhead }], 420, '#ff6a4c'),
    mark: glowing('mark', [spun('#ffffff', [[0, -0.45], [0.36, 0.02], [0.13, 0.02], [0.13, 0.42], [0, 0.45]], 0, 0, 0)], 9, '#ff5a47'),
    // Where a friend does well: a plot with a bold white rim that reads on grass, sand and stone alike, and the chevrons that point into it.
    plot: patch('plot', 1, '#ffffff', [0.56, 0.86, 0.4], 48, 0.42, [[1, 0.6], [1.02, 0.95, [1, 1, 1]], [1.2, 0.95, [1, 1, 1]], [1.24, 0, [1, 1, 1]]]),
    here: glowing('here', [{ hex: '#ffffff', shape: chevron }], 9, '#ffffff'),
    pips: each(dot('pips', startPosts * 12, '#ffd45c'), 12), ready: each(dot('ready', startPosts * 12, '#8fe07a'), 12), dozing: each(dot('dozing', startPosts * 12, '#8b93a3'), 12),
    drop: each(glowing('drop', [spun('#ffffff', [[0, -0.17], [0.13, -0.1], [0.15, 0], [0.08, 0.14], [0, 0.28]], 0, 0, 0)], 3 * startPosts + 1, '#ffd45c'), 3, 1),
    free: ring('free', '#9fe08a', 3), taken: ring('taken', '#ff5a47', 3),
    flame: each(glowing('flame', [bar('#ffffff', [[0, 0, 0, 0.12], [0.03, 0.22, 0, 0.17], [-0.03, 0.5, 0, 0.09], [0.05, 0.78, 0, 0.01]], { sides: 8, smooth: 3 })], startPosts * (ringFlames + innerFlames), '#ff8a3d'), ringFlames + innerFlames),
    puff: each(glowing('puff', [pebble('#ffffff', 0, 0, 0, 0.24, 0.2, 0.24, undefined, 9)], mostFoes * 3 + startPosts * 18, '#c9cf5a'), 18, mostFoes * 3),
    knot: glowing('knot', [{ hex: '#ffffff', shape: ringData(0.42, 0.06, 22) }], mostFoes, '#ef5a4a'),
    piece: layer('key piece', models.key.piece, mostPlaces, undefined, golden), great: layer('great key', models.key.great, 1, undefined, golden), lock: layer('lock', models.key.lock, 1, undefined, golden), shackle: layer('shackle', models.key.shackle, 1),
    flash: patch('flash', 1, '#ffeaa6', [1, 0.95, 0.75], 40, 0.95, [[0.18, 0.72], [0.4, 0.36], [0.7, 0.12], [1, 0]]),
    gold: bits('gold', [spun('#ffffff', [[0, -0.09], [0.05, 0], [0, 0.09]], 0, 0, 0, 6)], 72, 2.4, '#ffe07a'),
    leaves: bits('leaves', [bar('#8fae4a', [[0, 0, -0.13, 0.01, 0.01], [0, 0.03, 0, 0.075, 0.015], [0, 0, 0.13, 0.01, 0.01]], { sides: 6 })], 96, 6),
    juice: bits('juice', [pebble('#ffffff', 0, 0, 0, 0.13, 0.11, 0.13, undefined, 7)], 64, 6, '#ff8f7a'),
    bullet: glowing('bullet', [bar('#ffffff', [[0, 0, -0.75, 0.006], [0, 0, 0.02, 0.06], [0, 0, 0.16, 0.055], [0, 0, 0.25, 0.006]], { sides: 8, smooth: 3 })], mostPeople, '#fff0c4'),
    comet: glowing('comet', [bar('#ffffff', [[0, 0, -0.5, 0.01], [0, 0, 0, 0.1], [0, 0, 0.16, 0.09], [0, 0, 0.27, 0.01]], { sides: 10, smooth: 3 })], mostPeople * 3, '#ffe27a'),
    trail: glowing('trail', [pebble('#ffffff', 0, 0, 0, 0.17, 0.17, 0.3, undefined, 8)], mostPeople * 21, '#ffb53d'),
    burst: glowing('burst', [pebble('#ffffff', 0, 0, 0, 0.3, 0.3, 0.3, undefined, 8), ...[[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [0.55, 0.55, 0.55], [-0.55, 0.55, -0.55], [0.55, -0.55, -0.55], [-0.55, -0.55, 0.55]].map(([x, y, z]) => bar('#ffffff', [[0, 0, 0, 0.09], [x * 0.3, y * 0.3, z * 0.3, 0.06], [x * 0.75, y * 0.75, z * 0.75, 0.004]], { sides: 6 }))], mostPeople * 4, '#ffd95c'),
    wave: glowing('wave', [{ hex: '#ffffff', shape: ringData(1, 0.07, 40) }], mostPeople * 3, '#ffc53d'),
    sparks: bits('sparks', [pebble('#ffffff', 0, 0, 0, 0.08, 0.08, 0.08, undefined, 7)], 24, 5, '#fff4d0'),
    dreams: bits('dreams', [pebble('#ffffff', 0, 0, 0, 0.14, 0.14, 0.14, undefined, 9)], 24, -0.1, '#bcd4e6'),
    was: new Uint8Array(mostFoes), seenX: new Float32Array(mostFoes), seenZ: new Float32Array(mostFoes), walked: new Float32Array(mostFoes), flying: new Uint8Array(startPosts * 2), holds: startPosts, crowd,
    time: 0, reduced: false, swung: 9, touring: false, filmed: -1, eyeX: 0, eyeZ: 0, alive: 0,
  }
  holds = () => made.holds
  return made
}

/** Makes room to draw this many friends, with some to spare so that it is seldom done again. */
export function holdCrowd(art: GuardArt, friends: number) {
  if (friends <= art.holds) return
  art.holds = Math.max(friends, art.holds * 2)
  for (const { layer, per, extra } of art.crowd) {
    layer.most = art.holds * per + extra
    layer.at = new Float32Array(layer.most * 16)
    layer.mesh.thinInstanceSetBuffer('matrix', layer.at, 16, false)
    layer.mesh.thinInstanceCount = 0
  }
  art.flying = new Uint8Array(art.holds * 2)
}
