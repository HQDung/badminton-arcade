// The other side of the gate in 3D: the maps one by one, each raised when it is wanted, and what
// they share, which is the gate and everybody who fights before it. Switched off while the
// walker is in the city.
import type { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { makeGate, type Gate } from '../../../farGate'
import { mapNow, otherGate, otherOnly, type MapId } from '../../../otherSide'
import { refreshThings, warmShaders } from '../../../seeThrough'
import type { Guard } from '../gameplay/guard'
import { holdCrowd, makeGuardArt } from './guardArt'
import { placeBurns, writeGuard } from './guardArt.hot'
import { housePieces } from './houseStage'
import { makeLessonLight } from './lessonLight'
import { stepLessonLight, type LessonLight, type Place } from './lessonLight.hot'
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
  show(g: Guard | null): void
  /** Every level held brings some light back to the street. */
  setHeld(levels: number): void
  setReduced(on: boolean): void
  /** The lamps of the lesson: what `sight` of houseGuard.ts says is to be lit. True while there is something new to draw. */
  teach(what: 0 | 1 | 2 | 3, from: Place, to: Place, walker: TransformNode, dt: number): boolean
  gate: Gate
  /** Whether a map stands ready, and raising one, a few milliseconds at a time. False when the lobby is gone. */
  has(map: MapId): boolean
  raise(map: MapId, pause: Pause): Promise<boolean>
  /** Shows one of the maps that stand. */
  lay(map: MapId): void
}
/** How long the next slice may take, or null when the lobby is gone. */
type Pause = () => Promise<number | null>
const land = (map: 3 | 4 | 5 | 6 | 7 | 8 | 9) => (scene: Scene, geometry: Geometry, root: TransformNode) => landPieces(map, scene, geometry, root)
const makers = { 1: housePieces, 2: phoPieces, 3: land(3), 4: land(4), 5: land(5), 6: land(6), 7: land(7), 8: land(8), 9: land(9) } as const

export async function raiseOtherStage(scene: Scene, geometry: Geometry, pause: Pause, first: MapId = mapNow()): Promise<OtherStage | null> {
  const root = new TransformNode('other side', scene)
  root.setEnabled(false)
  const making = makeGuardArt(scene, geometry, root), maps: Partial<Record<MapId, Raised>> = {}, asked: Partial<Record<MapId, Promise<boolean>>> = {}
  const own = (meshes: readonly { layerMask: number }[]) => { for (const mesh of meshes) mesh.layerMask = otherOnly }
  let guard: Guard | null = null, lamps = -1, held = 0, now: Raised | undefined, burns: boolean[] = []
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
  // Made for the first step that asks for it: whoever knows the game never needs it.
  let lesson: LessonLight | undefined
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
      burns = [true, true, true]
      burns.forEach((_, i) => next.setPlace(i, true))
      refreshThings(scene)
    },
    warm: () => warmShaders(scene, [...fighters, ...gate.meshes] as Mesh[]),
    show(g) { guard = g },
    setHeld(levels) {
      held = levels
      for (const map of Object.values(maps)) map.setHeld?.(levels)
      refreshThings(scene)
    },
    setReduced(on) { art.reduced = on },
    teach(what, from, to, walker, dt) {
      if (!lesson) {
        if (!what) return false
        lesson = makeLessonLight(scene, geometry, root, art)
        own(root.getChildMeshes(true))
      }
      return stepLessonLight(lesson, what > 0, from, to, what - 1, walker, dt)
    },
    setEnabled(on) {
      if (root.isEnabled(false) === on) return
      root.setEnabled(on)
      refreshThings(scene)
    },
    step(dt, _seconds, eye) {
      const lit = guard ? guard.lamps : 3
      if (lit !== lamps) gate.setLamps(Math.max(0, Math.min(3, lamps = lit)) as 0 | 1 | 2 | 3)
      const sky = now!.sky
      if (Math.abs(sky.position.x - eye.x) + Math.abs(sky.position.z - eye.z) > 0.001) sky.position.set(eye.x, 0, eye.z)
      let moved = false
      for (let i = 0; i < burns.length; i++) {
        const on = !guard || placeBurns(guard, i, art.reduced)
        if (on === burns[i]) continue
        now!.setPlace(i, burns[i] = on)
        moved = true
      }
      if (guard) {
        holdCrowd(art, guard.posts.length)
        for (let i = 0; i < guard.mates.length; i++) art.need(guard.mates[i].id)
      }
      writeGuard(art, guard, dt)
      return moved || art.alive > 0 || guard !== null && (guard.phase === 'wave' || guard.carrying !== null || guard.me.down > 0 || !art.reduced && guard.posts.some(({ on }) => on))
    },
  }
  stage.lay(first)
  return stage
}
