// The people and animals out in the city, and what happens to them when a level beyond
// the door is lost: zombies flood in while the player only watches, most of whoever is about is bitten,
// and a thrown fruit turns each back. The rules are in bitten.ts, the motion in
// folkStage.hot.ts.
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import '@babylonjs/core/Meshes/instancedMesh'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { FolkArea } from './bitten'
import { cityFolk, type CityFolk } from './cityFolk'
import { doorShapes, heart } from './doorShapes'
import { beastParts, biteMark, hips, personParts, zombieFolk, type Parts } from './folkShapes'
import { inReach, stepBurst, stepFlight, stepHop, stepRunner, stepWalker, struck, type Body, type Flight, type Runner, type Walker } from './folkStage.hot'
import type { makeGeometry } from './geometry'
import { bar, move, pebble } from './itemShapes'
import type { Piece } from './peopleShapes'
import { forTheWorld } from './roundShapes'
import { farGate } from './gateLayout'

export const throwReach = 8
const runnerCount = 18, doorShot = 4.4, lookShot = 2.2
/** Open ground in each part, where the camera stands back to. */
const open: Record<FolkArea, readonly (readonly [number, number])[]> = { street: [[-46, 29.4]], square: [[-80, 29.4], [-60.5, 29.4]], park: [[-155, 9]], lane: [[-119.5, 35]], plaza: [[-3, 31], [12, 34]] }

export type FolkEvents = { cured(id: string): void; near(on: boolean): void; sound(kind: 'bite' | 'throw' | 'cure' | 'bonk'): void }
export type FolkStage = {
  /** Exactly these are zombies. */
  show(ids: readonly string[]): void
  zombies(): string[]
  /** The flood. `done` runs once, at the end or when it is skipped. */
  play(ids: readonly string[], done: () => void, still?: readonly string[]): void
  skip(): void
  movie: { on: boolean; eye: [number, number, number]; look: [number, number, number] }
  /** Throws at the nearest zombie, or the given one; false when there is none to reach. */
  throwFruit(id?: string): boolean
  /** The zombie nearest to a line of sight, for a tap. */
  at(eye: Vec, ray: Vec): string | null
  /** Who stands nearest within `far` and is not hopping already; `clear` says whether a blow gets to them. */
  nearest(x: number, z: number, far: number, clear?: (at: { x: number; z: number }) => boolean): { x: number; z: number } | null
  /** A blow for fun: whoever it reaches hops up and turns once round, in a burst of sparks. Nobody is hurt. How many it reached. */
  strike(x: number, z: number, yaw: number, far: number, wide?: number, high?: number): number
  setEnabled(on: boolean): void
  /** True while something moves that has to be drawn. */
  step(dt: number, x: number, z: number): boolean
}
type Vec = { x: number; y: number; z: number }

export function makeFolkStage(scene: Scene, geometry: ReturnType<typeof makeGeometry>, kept: Readonly<Record<string, TransformNode>>, on: FolkEvents): FolkStage {
  const all = new TransformNode('city folk', scene), white = geometry.paint('folk', '#ffffff')
  const node = (name: string, parent: TransformNode) => { const n = new TransformNode(name, scene); n.parent = parent; return n }
  const piece = (name: string, pieces: readonly Piece[], parent: TransformNode) => {
    const mesh = geometry.figure(name, pieces, white)
    mesh.parent = parent
    mesh.isPickable = false
    return mesh
  }
  /** Another one of a body: its own place and legs, the same geometry, drawn together with it. */
  const twin = (of: Body, name: string, parent: TransformNode): Body => {
    const body: Body = { root: node(name, parent), one: null, two: null }
    for (const mesh of of.root.getChildMeshes(true) as Mesh[]) {
      const copy = mesh.createInstance(name)
      copy.parent = body.root
      copy.position.copyFrom(mesh.position)
      copy.isPickable = false
      if (mesh === of.one) body.one = copy
      if (mesh === of.two) body.two = copy
    }
    return body
  }
  // Whoever looks the same is built once and then drawn as copies of the first.
  const built = new Map<string, Body>()
  const share = (key: string, name: string, parts: () => Parts, hip: number, parent: TransformNode): Body => {
    const first = built.get(key)
    if (first) return twin(first, name, parent)
    const body = build(name, forTheWorld(parts), hip, parent)
    built.set(key, body)
    return body
  }
  const build = (name: string, parts: Parts, hip: number, parent: TransformNode): Body => {
    const root = node(name, parent)
    piece(name, parts.body, root)
    const leg = (pieces: Piece[]) => {
      if (!pieces.length) return null
      const mesh = piece(`${name} legs`, pieces, root)
      mesh.position.y = hip
      return mesh
    }
    return { root, one: leg(parts.one), two: leg(parts.two) }
  }
  const green = (hex: string) => {
    const mix = [1, 3, 5].map((i, k) => Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.35 + [0x8d, 0xb0, 0x7e][k] * 0.65))
    return '#' + mix.map((v) => v.toString(16).padStart(2, '0')).join('')
  }
  /** Takes the colour out of a model that is built elsewhere. */
  const pale = (mesh: Mesh) => {
    const own = mesh.getVerticesData(VertexBuffer.ColorKind)
    if (!own) return null
    const sick = Float32Array.from(own, (v, i) => i % 4 === 3 ? v : v * 0.35 + [0.27, 0.43, 0.2][i % 4] * 0.65)
    return { mesh, own: Float32Array.from(own), sick }
  }

  type Folk = Walker & { id: string; area: FolkArea; ail(): Body; sicken(on: boolean): void }
  const make = (one: CityFolk): Folk | null => {
    const { id, area, x, z, kind, coat = '#ffffff', look } = one, beast = !!one.beast
    const root = kept[id] ?? (one.kept ? null : node(`folk ${id}`, all))
    if (!root) return null
    let live: Body | null = null, ail: () => Body, sicken: (on: boolean) => void
    if (one.kept && beast) {
      const coats = (root.getChildMeshes() as Mesh[]).map(pale).filter((it) => it !== null)
      ail = () => {
        const mark = { root: node(`bitten ${id}`, root), one: null, two: null }
        piece(`bitten ${id}`, forTheWorld(() => biteMark(kind!)), mark.root)
        return mark
      }
      sicken = (ill) => { for (const c of coats) c.mesh.setVerticesData(VertexBuffer.ColorKind, ill ? c.sick : c.own) }
    } else if (one.kept) {
      const own = (root.getChildMeshes() as Mesh[]).filter((mesh) => mesh.name === 'resident part')
      ail = () => share(`sick ${look!.shirt} ${look!.pants}`, `bitten ${id}`, () => zombieFolk(look!.shirt, look!.pants), hips.person, root)
      sicken = (ill) => { for (const mesh of own) mesh.isVisible = !ill }
    } else {
      root.position.set(x, 0, z)
      root.rotation.y = one.yaw ?? 0
      const hip = hips[kind ?? 'person']
      live = share(beast ? `${kind} ${coat}` : JSON.stringify(look), `folk ${id}`, () => beast ? beastParts(kind!, coat) : personParts(look!), hip, root)
      ail = () => share(beast ? `sick ${kind} ${coat}` : `sick ${look!.shirt} ${look!.pants}`, `bitten ${id}`, () => {
        if (!beast) return zombieFolk(look!.shirt, look!.pants)
        const parts = beastParts(kind!, green(coat))
        return { ...parts, body: [...parts.body, ...biteMark(kind!)] }
      }, hip, root)
      const well = live
      sicken = (ill) => well.root.setEnabled(!ill)
    }
    return { id, area, beast, root, live, sick: null, ail, sicken, x, z, x1: one.x1 ?? x, z1: one.z1 ?? z, speed: one.speed ?? 0, yaw: one.yaw ?? 0, phase: x + z, bitten: false, pop: 0, hop: 0, high: 0, floor: 0 }
  }
  type View = { one: Folk; others: Folk[] }
  const folk = cityFolk.map(make).filter((one) => one !== null)

  // --- the zombies that come through the door ---
  const looks = [['#7a6a8f', '#4a4a58'], ['#8f4f56', '#3f4a42'], ['#5f7f86', '#4b4038']] as const
  let runners: Runner[] = []
  const callRunners = () => {
    if (runners.length) return
    const first = looks.map(([shirt, pants]) => build('flood zombie', forTheWorld(() => zombieFolk(shirt, pants)), hips.person, all))
    runners = Array.from({ length: runnerCount }, (_, i) => {
      const from = first[i % first.length]
      const body = i < first.length ? from : twin(from, 'flood zombie', all)
      return { ...body, on: false, fromX: 0, fromZ: 0, toX: 0, toZ: 0, prey: null, wait: 0, take: 1, time: 0 }
    })
    rest()
  }
  const rest = () => { for (const r of runners) { r.on = false; r.root.setEnabled(false) } }
  const send = (r: Runner, fromX: number, fromZ: number, toX: number, toZ: number, wait: number, take: number, prey: Walker | null) =>
    Object.assign(r, { on: true, fromX, fromZ, toX, toZ, wait, take, prey, time: 0 })

  // --- what is thrown ---
  let toss: { fruit: Mesh; bits: Mesh[]; love: Mesh } | null = null
  const props = () => {
    if (toss) return toss
    const fruit = piece('thrown fruit', forTheWorld(() => move([...doorShapes.duaHau.fruit, ...doorShapes.duaHau.eyes], 0, 0, 0, 0, 0.42)), all)
    const bits = Array.from({ length: 9 }, (_, i) => piece('fruit bit', [pebble(['#e8584f', '#3f8f46', '#ffd45c'][i % 3], 0, 0, 0, 0.13, 0.1, 0.13)], all))
    const love = piece('cured heart', heart('#ff6b8a'), all)
    for (const mesh of [fruit, love, ...bits]) mesh.setEnabled(false)
    return toss = { fruit, bits, love }
  }
  // A small fruit with an arrow bobs over whoever can be helped.
  const signs = folk.map(() => null as Mesh | null)
  const sign = () => forTheWorld(() => [...move([...doorShapes.duaHau.fruit, ...doorShapes.duaHau.eyes], 0, 0.42, 0, 0, 0.36), bar('#ff6b4a', [[0, 0.16, 0, 0.035], [0, 0.06, 0, 0.09, 0.05], [0, -0.06, 0, 0.012]], { sides: 12 })])
  const flight: Flight = { on: false, time: 0, x: 0, y: 0, z: 0, prey: null }
  let sparks: Mesh[] | null = null, spark = 9, sparkX = 0, sparkY = 0, sparkZ = 0
  const noHeart = node('no heart', all)
  noHeart.setEnabled(false)
  let burst = 9, burstX = 0, burstY = 0, burstZ = 0, good = false
  const pop = (one: Walker, well: boolean) => {
    one.pop = 1
    good = well
    burst = 0
    ;({ x: burstX, z: burstZ } = one.root.position)
    burstY = one.beast ? 0.5 : 1.2
  }

  const turn = (one: Folk, ill: boolean) => {
    if (one.bitten === ill) return
    one.bitten = ill
    one.sick ??= one.ail()
    one.sick.root.setEnabled(ill)
    one.sicken(ill)
  }
  const show = (ids: readonly string[]) => { for (const one of folk) turn(one, ids.includes(one.id)) }

  // --- the flood, a film of a few shots ---
  const movie: FolkStage['movie'] = { on: false, eye: [0, 0, 0], look: [0, 0, 0] }
  let bitten: readonly string[] = [], views: View[] = [], shot = -1, shotTime = 0, end: (() => void) | null = null
  const from = { eye: [0, 0, 0], look: [0, 0, 0] }, to = { eye: [0, 0, 0], look: [0, 0, 0] }
  /** At most two looks at a place; the others there are bitten around them. */
  const plan = (ids: readonly string[]) => (Object.keys(open) as FolkArea[]).flatMap((area): View[] => {
    const here = folk.filter((one) => one.area === area && ids.includes(one.id)).sort((a, b) => a.root.position.x - b.root.position.x)
    if (here.length < 2) return here.map((one) => ({ one, others: [] }))
    // Parted where they stand farthest from one another, somewhere in the middle third.
    const gap = (i: number) => here[i].root.position.x - here[i - 1].root.position.x
    let half = Math.ceil(here.length / 2)
    for (let i = Math.max(1, Math.ceil(here.length / 3)); i <= here.length * 2 / 3; i++) if (gap(i) > gap(half)) half = i
    return [here.slice(0, half), here.slice(half)].map(([one, ...others]) => ({ one, others }))
  })
  function startShot() {
    shotTime = 0
    rest()
    const view = views[shot - 1]
    if (!view) {
      const { x, z } = farGate
      from.eye = [x + 1.5, 3.1, z + 10.6]
      from.look = [x, 1.3, z]
      to.eye = [x + 1, 2.4, z + 12.6]
      to.look = [x, 1.1, z + 4]
      runners.forEach((r, i) => send(r, x + (i % 3 - 1) * 0.3, z + 0.1, x - (i % 2 ? 0.15 : 0.95), z + 16, 0.25 + i * 0.2, 3.4 - (i % 3) * 0.3, null))
      return
    }
    // The whole group, with the open ground behind the camera, as zombies come in from the sides; the wider it is, the farther back.
    const { one, others } = view, group = [one, ...others].map((prey) => prey.root.position)
    const x = (Math.min(...group.map((at) => at.x)) + Math.max(...group.map((at) => at.x))) / 2, z = (Math.min(...group.map((at) => at.z)) + Math.max(...group.map((at) => at.z))) / 2
    const wide = Math.max(...group.map((at) => Math.hypot(at.x - x, at.z - z))), low = one.beast && !others.length, gap = (at: readonly [number, number]) => Math.hypot(at[0] - x, at[1] - z), [ox, oz] = open[one.area].reduce((a, b) => gap(b) < gap(a) ? b : a), far = Math.hypot(ox - x, oz - z)
    const dx = far > 1.5 ? (ox - x) / far : 0.5, dz = far > 1.5 ? (oz - z) / far : 0.86, back = (low ? 3.7 : 4.7) + Math.min(5, wide * 0.9)
    from.eye = [x + dx * back, (low ? 1.25 : 1.9) + wide * 0.35, z + dz * back]
    from.look = to.look = [x, low ? 0.5 : 0.95, z]
    to.eye = [x + dx * back * 0.84, from.eye[1] * 0.92, z + dz * back * 0.84]
    ;[one, ...others].forEach((prey, i) => {
      const at = prey.root.position, side = i % 2 ? -1 : 1
      send(runners[i], at.x - dx * 1.2 - dz * side * 4.4, at.z - dz * 1.2 + dx * side * 4.4, 0, 0, i * 0.12, 0.95, prey)
    })
  }
  const finish = () => {
    if (!movie.on) return
    movie.on = false
    rest()
    show(bitten)
    const tell = end
    end = null
    tell?.()
  }
  function stepMovie(dt: number) {
    shotTime += dt
    const k = Math.min(1, shotTime / (shot ? lookShot : doorShot)), t = k * k * (3 - 2 * k)
    for (let i = 0; i < 3; i++) {
      movie.eye[i] = from.eye[i] + (to.eye[i] - from.eye[i]) * t
      movie.look[i] = from.look[i] + (to.look[i] - from.look[i]) * t
    }
    for (const r of runners) if (stepRunner(r, dt, shot ? 0 : 0.062)) {
      turn(r.prey as Folk, true)
      pop(r.prey!, false)
      on.sound('bite')
    }
    if (k < 1) return
    shot++
    if (shot > views.length) finish()
    else startShot()
  }

  let time = 0, meX = 1e6, meZ = 1e6, near = false
  const reach = () => {
    let best: Folk | null = null, least = throwReach
    for (const one of folk) {
      if (!one.bitten) continue
      const d = Math.hypot(one.root.position.x - meX, one.root.position.z - meZ)
      if (d < least) { least = d; best = one }
    }
    return best
  }
  return {
    show, movie, skip: finish,
    zombies: () => folk.filter((one) => one.bitten).map((one) => one.id),
    play(ids, done, still = []) {
      show(still)
      callRunners()
      bitten = [...still, ...ids]
      views = plan(ids)
      end = done
      flight.on = false
      props().fruit.setEnabled(false)
      movie.on = true
      shot = 0
      startShot()
      stepMovie(0)
    },
    throwFruit(id) {
      if (movie.on || flight.on) return false
      const prey = id ? folk.find((one) => one.id === id && one.bitten && Math.hypot(one.root.position.x - meX, one.root.position.z - meZ) < throwReach) : reach()
      if (!prey) return false
      Object.assign(flight, { on: true, time: 0, x: meX, y: 1.35, z: meZ, prey })
      props().fruit.position.set(meX, 1.35, meZ)
      props().fruit.setEnabled(true)
      on.sound('throw')
      return true
    },
    at(eye, ray) {
      const long = Math.hypot(ray.x, ray.y, ray.z) || 1
      let best: string | null = null, least = 0.75
      for (const one of folk) {
        if (!one.bitten) continue
        const { x, z } = one.root.position, dx = x - eye.x, dy = (one.beast ? 0.4 : 0.95) - eye.y, dz = z - eye.z
        const k = (dx * ray.x + dy * ray.y + dz * ray.z) / long
        const off = Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - k * k))
        if (k > 0 && off < least) { least = off; best = one.id }
      }
      return best
    },
    nearest(x, z, far, clear) {
      if (movie.on) return null
      let best: { x: number; z: number } | null = null, least = far
      for (const one of folk) {
        const { position } = one.root, d = Math.hypot(position.x - x, position.z - z)
        if (one.hop > 0 || d >= least || clear && !clear(position)) continue
        least = d
        best = position
      }
      return best && { x: best.x, z: best.z }
    },
    strike(x, z, yaw, far, wide = 0, high = 0.5) {
      if (movie.on) return 0
      let hit = 0
      for (const one of folk) {
        const { position } = one.root
        if (one.hop > 0 || !struck(x, z, yaw, far, wide, position.x, position.z)) continue
        if (!hit++) {
          sparks ??= Array.from({ length: 8 }, (_, i) => piece('blow spark', [pebble(i % 2 ? '#ffd45c' : '#fff4dc', 0, 0, 0, 0.11, 0.11, 0.11)], all))
          spark = 0
          sparkX = position.x
          sparkY = one.beast ? 0.5 : 1.2
          sparkZ = position.z
        }
        Object.assign(one, { hop: 1, high: one.beast ? high * 0.8 : high, floor: position.y })
      }
      if (hit) on.sound('bonk')
      return hit
    },
    setEnabled(show) { all.setEnabled(show) },
    step(dt, x, z) {
      time += dt
      meX = x
      meZ = z
      if (movie.on) stepMovie(dt)
      // The film looks at places the player is far from.
      const eye = scene.activeCamera?.position, eyeX = movie.on ? movie.eye[0] : eye ? eye.x : x, eyeZ = movie.on ? movie.eye[2] : eye ? eye.z : z
      for (const one of folk) {
        const close = inReach(eyeX, eyeZ, one.root.position.x, one.root.position.z, one.beast ? 45 : 75)
        // Those built elsewhere are kept near by whoever built them; only what was added here is.
        const node = one.live ? one.root : one.sick?.root, shown = close && (!!one.live || one.bitten)
        if (node && node.isEnabled(false) !== shown) node.setEnabled(shown)
      }
      let lively = false
      for (const one of folk) {
        // Those far off stand still until somebody can see them.
        if (!movie.on && Math.hypot(one.root.position.x - x, one.root.position.z - z) > 48) continue
        stepWalker(one, dt, time)
        if (stepHop(one, dt) || one.bitten || (one.live && one.speed) || one.pop) lively = true
      }
      if (toss && stepFlight(flight, toss.fruit, dt)) {
        const one = flight.prey as Folk
        turn(one, false)
        pop(one, true)
        on.sound('cure')
        on.cured(one.id)
      }
      const busy = burst < 2
      if (busy && toss) stepBurst(toss.bits, toss.love, burst += dt, burstX, burstY, burstZ, good)
      if (sparks && spark < 0.7) {
        stepBurst(sparks, noHeart, spark += dt, sparkX, sparkY, sparkZ, false)
        lively = true
      }
      for (let i = 0; i < folk.length; i++) {
        const one = folk[i], { position } = one.root
        const shown = one.bitten && !movie.on && Math.hypot(position.x - x, position.z - z) < 22
        let mesh = signs[i]
        if (shown && !mesh) mesh = signs[i] = piece('help sign', sign(), all)
        if (!mesh) continue
        if (mesh.isEnabled(false) !== shown) mesh.setEnabled(shown)
        if (shown) {
          mesh.position.set(position.x, (one.beast ? 1.15 : 2.15) + Math.sin(time * 3) * 0.07, position.z)
          mesh.rotation.y = Math.sin(time * 1.4) * 0.5
        }
      }
      const now = !movie.on && reach() !== null
      if (now !== near) on.near(near = now)
      return movie.on || flight.on || busy || lively
    },
  }
}
