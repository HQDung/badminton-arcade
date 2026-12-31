// The other side of the gate in 3D: the maps one by one, each raised when it is wanted, and what
// they share, which is the gate and everybody who fights before it. Switched off while the
// walker is in the city.
import type { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { makeGate, type Gate } from '../../../farGate'
import { areas, brokenNow, floodNow, shutNow, layouts, mapNow, otherGate, otherOnly, type MapId, type OpenMap } from '../../../otherSide'
import { forgetThings, refreshThings, warmShaders } from '../../../seeThrough'
import { placeHeld, risesIn, wayOpen, type Guard } from '../gameplay/guard'
import { demoLevel } from '../gameplay/levels'
import { holdCrowd, makeGuardArt } from './guardArt'
import { placeBurns, writeGuard, type Shown } from './guardArt.hot'
import { stepTides } from './damStage.hot'
import { burstNow, shutNow as gateShut } from './keyArt.hot'
import { housePieces } from './houseStage'
import { makeLessonLight } from './lessonLight'
import { stepLessonLight, type LessonLight, type Lit, type Place } from './lessonLight.hot'
import { landPieces } from './landStage'
import { phoPieces } from './phoStage'
import type { Geometry, Raised } from './stageKit'

export type OtherStage = {
  setEnabled(on: boolean): void
  /** Builds its shaders while the visitor is still on the way. */
  warm(): Promise<void>
  /** Runs every frame over there; true when there is something new to draw. */
  step(dt: number, seconds: number, eye: Vector3, x: number, z: number): boolean
  /** Whom and what to draw: the fight as it stands, or null for an empty map. */
  /** Who fights there; with `shown` the map is seen from above, its ways and places marked. */
  show(g: Guard | null, shown?: Shown | null): void
  /** Every level held brings some light back to the street. */
  setHeld(levels: number): void
  setReduced(on: boolean): void
  /** The lamp of the lesson: what `sight` of houseGuard.ts says is to be lit. True while there is something new to draw. */
  teach(lit: Lit, at: Place, walker: TransformNode, dt: number): boolean
  gate: Gate
  /** Whether a map stands ready, and raising one, a few milliseconds at a time. False when the lobby is gone. */
  has(map: MapId): boolean
  raise(map: MapId, pause: Pause): Promise<boolean>
  /** Shows one of the maps that stand. */
  lay(map: MapId): void
  /** Takes away every other map that stands, but for the one that is shown: each holds some 35 MB. */
  keepOnly(wanted: readonly MapId[]): void
}
/** How long the next slice may take, or null when the lobby is gone. */
type Pause = () => Promise<number | null>
const land = (map: OpenMap) => (scene: Scene, geometry: Geometry, root: TransformNode) => landPieces(map, scene, geometry, root)
const makers = { 0: land(0), 1: housePieces, 2: phoPieces, 3: land(3), 4: land(4), 5: land(5), 6: land(6), 7: land(7), 8: land(8), 9: land(9), 10: land(10), 11: land(11) } as const

/** Whether a way is one of the map's own three, which are there while no level is laid out. */
const ownWay = (way: number) => way < 3

function anyOpen(g: Guard, ways: readonly number[]) {
  for (let i = 0; i < ways.length; i++) if (wayOpen(g, ways[i])) return true
  return false
}

export async function raiseOtherStage(scene: Scene, geometry: Geometry, pause: Pause, first: MapId = mapNow()): Promise<OtherStage | null> {
  const root = new TransformNode('other side', scene)
  root.setEnabled(false)
  const making = makeGuardArt(scene, geometry, root), maps: Partial<Record<MapId, Raised>> = {}, asked: Partial<Record<MapId, Promise<boolean>>> = {}
  const own = (meshes: readonly { layerMask: number }[]) => { for (const mesh of meshes) mesh.layerMask = otherOnly }
  let guard: Guard | null = null, tour: Shown | null = null, lamps = -1, held = 0, now: Raised | undefined, burns: boolean[] = [], lampsOwn = 3
  async function build(map: MapId, wait: Pause) {
    const land = new TransformNode(`other map ${map}`, scene)
    land.parent = root
    land.setEnabled(false)
    const pieces = makers[map](scene, geometry, land)
    for (let budget = await wait(); budget !== null; budget = await wait()) {
      const until = performance.now() + budget
      do {
        const { done, value } = pieces.next()
        if (!done) continue
        value.sky.parent = land
        // The city's eye never sees any of it.
        own(land.getChildMeshes())
        value.setHeld?.(held)
        // Every way is open until a level shuts one.
        for (const { mesh } of value.blocks) mesh.setEnabled(false)
        for (const mesh of value.last ?? []) mesh.setEnabled(false)
        for (const mesh of value.ruin ? [...value.ruin.broken, value.ruin.arcs, ...value.ruin.guarded] : []) mesh.setEnabled(false)
        for (const mesh of value.dam?.stands ?? []) mesh.setEnabled(false)
        await warmShaders(scene, value.meshes)
        maps[map] = value
        return true
      } while (performance.now() < until)
    }
    land.dispose()
    return false
  }
  const raise = (map: MapId, wait: Pause) => asked[map] ??= build(map, wait).then((done) => { if (!done) delete asked[map]; return done })
  if (!await raise(first, pause)) return null
  const art = await making, gate = makeGate(scene, geometry, otherGate, -1), fighters = art.all.map(({ mesh }) => mesh)
  // Made ahead for whoever comes for it, or else for the first step that asks: whoever knows the game never needs it.
  let lesson: LessonLight | undefined
  const lightUp = () => {
    const made = makeLessonLight(scene, geometry, root, art)
    own(root.getChildMeshes(true))
    return made
  }
  for (const mesh of gate.meshes) mesh.parent = root
  gate.setLamps(3)
  own(root.getChildMeshes())
  const stage: OtherStage = {
    gate, raise,
    has: (map) => !!maps[map],
    lay(map) {
      const next = maps[map]
      if (!next || next === now) return
      now?.root.setEnabled(false)
      now = next
      now.root.setEnabled(true)
      // Whoever fought on the map before is gone with it, and all its lamps burn.
      guard = null
      writeGuard(art, null, 0)
      burns = next.guarded.map(() => true)
      for (const { mesh, ways } of next.paths) mesh.setEnabled(ways.some(ownWay))
      lampsOwn = layouts[map].areas.length
      for (let i = 0; i < lampsOwn; i++) next.setPlace(i, true)
      refreshThings(scene)
    },
    keepOnly(wanted) {
      for (const map of Object.keys(maps).map(Number) as MapId[]) {
        const old = maps[map]!
        if (old === now || wanted.includes(map)) continue
        delete maps[map]
        delete asked[map]
        // Its paints are its own (`makeKit`), so they go with it.
        const meshes = old.root.getChildMeshes(), paints = new Set(meshes.map(({ material }) => material))
        forgetThings(scene, meshes)
        old.root.dispose()
        for (const paint of paints) paint?.dispose()
      }
    },
    warm() {
      // Whoever comes for the lesson gets its night at once, instead of a stop while it is made.
      if (first === demoLevel.map) lesson = lightUp()
      return warmShaders(scene, [...fighters, ...gate.meshes, ...lesson ? [lesson.dark, ...[lesson.green, lesson.warm].flatMap(({ pool, beam }) => [pool, beam])] : []] as Mesh[])
    },
    show(g, look = null) { guard = g; tour = look },
    setHeld(levels) {
      held = levels
      for (const map of Object.values(maps)) map.setHeld?.(levels)
      refreshThings(scene)
    },
    setReduced(on) { art.reduced = on },
    teach(lit, at, walker, dt) {
      if (!lesson) {
        if (lit === 'none') return false
        lesson = lightUp()
      }
      return stepLessonLight(lesson, lit, at, walker, dt)
    },
    setEnabled(on) {
      if (root.isEnabled(false) === on) return
      root.setEnabled(on)
      refreshThings(scene)
    },
    step(dt, seconds, eye) {
      // The gate burns as long as one place stands.
      const lit = guard?.phase === 'lost' ? 0 : 3
      if (lit !== lamps) gate.setLamps(lamps = lit)
      const filmed = guard?.phase === 'lost' && tour?.on === 2 ? tour.t : 0
      gate.swing(gateShut(filmed), burstNow(filmed))
      const sky = now!.sky
      // Up with an eye that rises over the map, or its foot would lie beyond what is drawn.
      const up = Math.max(0, eye.y - 6)
      if (Math.abs(sky.position.x - eye.x) + Math.abs(sky.position.y - up) + Math.abs(sky.position.z - eye.z) > 0.001) sky.position.set(eye.x, up, eye.z)
      let moved = false
      const behind = now!.behind, shut = tour?.on !== 1
      if (behind && behind.isEnabled(false) !== shut) {
        behind.setEnabled(shut)
        refreshThings(scene)
        moved = true
      }
      const paved = moved
      for (const { mesh, ways } of now!.paths) {
        const walked = guard ? anyOpen(guard, ways) : ways.some(ownWay)
        if (mesh.isEnabled(false) === walked) continue
        mesh.setEnabled(walked)
        moved = true
      }
      for (const { mesh, way } of now!.blocks) {
        const stands = shutNow().includes(way)
        if (mesh.isEnabled(false) === stands) continue
        mesh.setEnabled(stands)
        moved = true
      }
      const last = now!.last, ends = !!guard?.level.free
      if (last?.length && last[0].isEnabled(false) !== ends) {
        for (const mesh of last) mesh.setEnabled(ends)
        moved = true
      }
      const ruin = now!.ruin, fallen = brokenNow()
      if (ruin) {
        if (ruin.whole[0].isEnabled(false) === fallen) {
          for (const mesh of ruin.whole) mesh.setEnabled(!fallen)
          for (const mesh of ruin.broken) mesh.setEnabled(fallen)
          // What is held stands elsewhere now.
          for (const mesh of fallen ? now!.guarded : ruin.guarded) mesh.setEnabled(false)
          moved = true
        }
        // The arcs are for setting friends up: there in the calm and while one is in hand.
        const shown = fallen && guard !== null && (guard.phase === 'calm' || guard.carrying !== null)
        if (ruin.arcs.isEnabled(false) !== shown) {
          ruin.arcs.setEnabled(shown)
          moved = true
        }
      }
      const dam = now!.dam, risen = floodNow()
      if (dam) {
        for (const mesh of dam.stands) if (mesh.isEnabled(false) !== risen >= 0) {
          mesh.setEnabled(risen >= 0)
          moved = true
        }
      }
      if (moved !== paved) refreshThings(scene)
      if (dam && stepTides(dam.tides, risen, guard !== null && risesIn(guard) > 0, art.reduced, seconds, dt)) moved = true
      for (let i = 0; i < burns.length; i++) {
        const glow = (fallen && ruin ? ruin.guarded : now!.guarded)[i], there = i < (guard ? guard.areas : areas).length, whole = there && (!guard || placeHeld(i)) && (!guard || placeBurns(guard, i, art.reduced))
        if (glow.isEnabled(false) !== whole) {
          glow.setEnabled(whole)
          moved = true
        }
        // The lights of the wings went out with them.
        const on = there && (!guard || placeBurns(guard, i, art.reduced)) && !(fallen && i > 0)
        if (on === burns[i]) continue
        burns[i] = on
        if (i < lampsOwn) now!.setPlace(i, on)
        moved = true
      }
      if (guard) {
        if (guard.people.length > 1 && !art.owners.length) {
          art.tellApart()
          own(root.getChildMeshes(true))
        }
        holdCrowd(art, guard.posts.length)
        for (const { mates } of guard.people) for (let i = 0; i < mates.length; i++) art.need(mates[i].id)
      }
      art.eyeX = eye.x
      art.eyeZ = eye.z
      writeGuard(art, guard, dt, tour)
      return moved || art.alive > 0 || guard !== null && (guard.phase === 'wave' || guard.phase === 'lost' || guard.carrying !== null || guard.me.down > 0 || !art.reduced && guard.posts.some(({ on }) => on))
    },
  }
  stage.lay(first)
  return stage
}
