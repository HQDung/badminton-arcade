import { spiritIds } from '../gameplay/cemeterySpirits'
// The cemetery island in 3D: the Đông Dương scenery, the six ghosts that
// wander out to follow and tease the visitor, and the quiet spirits of the
// deep yard. ./cemeteryGhosts and ./cemeterySpirits decide who comes when; this module only gives them bodies. Nothing here loads React.
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import type { AssetContainer } from '@babylonjs/core/assetContainer'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import type { Scene } from '@babylonjs/core/scene'
import { softBoxData } from '../../../softShapes'
import { cemeteryGloom } from '../gameplay/cemetery'
import { cemeteryDeep } from '../../../walkmap'
import { groupBlocks } from '../../../sceneObjects'
import { adoptThings } from '../../../seeThrough'
import { ghostCast, ghostIds, makeGhosts, blankPose, blankVisitor, paradeSeconds, type GhostEvent, type GhostId } from '../gameplay/cemeteryGhosts'
import { ghostGroups, ghostModels, ghostSpread, type GhostGroup } from './cemeteryGhostParts'
import { loadCemeteryModel } from './cemeteryModels'
import { makeSpirits, type SpiritEvent, type SpiritId } from '../gameplay/cemeterySpirits'
import { makeSpiritStage } from './cemeterySpiritStage'
import { cemeteryPieces, type Soup } from './cemeteryScenery'
import { cutIntoCells } from '../../../meshCells'
import { forTheWorld } from '../../../roundShapes'
import { lightIsland, moveParade, moveVisit, recordTrail, type GhostRig, type Trail } from './cemeteryStage.hot'
import type { makeGeometry } from '../../../geometry'

export function makeCemeteryStage(scene: Scene, geometry: ReturnType<typeof makeGeometry>) {
  let listener: ((event: GhostEvent | SpiritEvent) => void) | undefined
  const spirits = makeSpirits((event) => listener?.(event))
  const spiritStage = makeSpiritStage(scene, geometry)
  let soft = false
  // Where the visitor was last seen.
  const ghosts = makeGhosts((event) => listener?.(event))
  const { state } = ghosts
  const visitor = blankVisitor()
  const trail: Trail = { x: new Float32Array(96), z: new Float32Array(96), head: 0, count: 0 }
  const rigs: GhostRig[] = []
  let paused = false
  let friendly = (_: GhostId | SpiritId) => false
  let heading = Math.PI
  let lastAt = 0
  let shown = -1
  let parading = false

  const surface = (name: string, glow: boolean) => {
    const material = geometry.paint(`cemetery ${name}`, '#ffffff', glow ? 1 : 0)
    material.specularColor.set(0, 0, 0)
    material.disableLighting = glow
    return material
  }
  const scenery = (name: string, soup: Soup, material: StandardMaterial) => {
    const mesh = new Mesh(`cemetery ${name}`, scene)
    const data = new VertexData()
    data.positions = soup.positions
    data.normals = soup.normals
    data.colors = soup.colors
    data.indices = soup.indices
    data.applyToMesh(mesh)
    if (material === stone) cutIntoCells(mesh)
    mesh.material = material
    mesh.isPickable = false
    mesh.freezeWorldMatrix()
    return mesh
  }
  const stone = surface('island', false)
  function* pieces() {
    const making = cemeteryPieces()
    let made = forTheWorld(() => making.next())
    while (!made.done) {
      yield
      made = forTheWorld(() => making.next())
    }
    const built = made.value
    // The gate is one thing, however wide.
    for (const [name, lit, glow, wide] of [['island', built.lit, built.glow], ['deep yard', built.deep, built.deepGlow], ['gate', built.gate, built.gateGlow, 40]] as const) {
      const solid = scenery(name, lit, stone)
      yield
      const shining = scenery(name === 'island' ? 'lamps' : `${name} lamps`, glow, surface(name === 'island' ? 'lamps' : `${name} lamps`, true))
      yield
      adoptThings(scene, [solid, shining], groupBlocks([...lit.blocks, ...glow.blocks], wide))
      yield
    }
  }
  lightIsland(stone.diffuseColor, stone.emissiveColor, 0)

  const node = (name: string, parent: TransformNode | null, x = 0, y = 0, z = 0) => {
    const made = new TransformNode(name, scene)
    made.parent = parent
    made.position.set(x, y, z)
    return made
  }
  // Soft, unshiny colour with a little light of its own, so ghosts read at night.
  const paint = (id: GhostId, label: string) => {
    const colour = label.split(' ')[1]
    const hex = ghostModels[id].colors[colour]
    const lit = id === 'den' && (colour === 'skin' || colour === 'shade')
    const material = geometry.paint(`ghost ${id === 'den' ? id : ''} ${hex} ${lit ? 'lamp' : ''}`, hex, lit ? 0.85 : 0.22)
    material.specularColor.set(0.05, 0.05, 0.05)
    return material
  }

  function build(id: GhostId): GhostRig {
    const model = ghostModels[id]
    const root = node(`ghost ${id}`, null)
    const self = node(`ghost ${id} self`, root)
    const neck = model.pivots.top[1]
    const body = node('body', self)
    const head = node('head', self, 0, neck, 0)
    const lid = node('lid', head, 0, model.pivots.top[1] - neck, model.pivots.top[2])
    // A holder per group, offset so parts keep their rest places.
    const holders = {} as Record<GhostGroup, TransformNode>
    const hang = (group: GhostGroup, parent: TransformNode, at: readonly [number, number, number]) => {
      const pivot = model.pivots[group]
      const joint = node(group, parent, pivot[0] - at[0], pivot[1] - at[1], pivot[2] - at[2])
      holders[group] = node(`${group} parts`, joint, -pivot[0], -pivot[1], -pivot[2])
      return joint
    }
    const headAt = [0, neck, 0] as const
    const lidAt = [0, model.pivots.top[1], model.pivots.top[2]] as const
    const origin = [0, 0, 0] as const
    hang('body', body, origin)
    hang('pole', body, origin)
    hang('jaw', body, origin)
    hang('mouth', body, origin)
    const arms = hang('arms', body, origin)
    hang('top', lid, lidAt)
    hang('mouthtop', lid, lidAt)
    const mouth = holders.mouth
    const mouthtop = holders.mouthtop
    const eyes = hang('eyes', head, headAt)
    const smile = hang('smile', head, headAt)
    const tongue = hang('tongue', head, headAt)
    const disguise = hang('disguise', root, origin)

    // Rounded stand-in, one mesh per group and colour, shown only if the model does not arrive.
    const stand: Mesh[] = []
    const labels = new Set(model.parts.map((part) => `${part[0]} ${part[1]}`))
    for (const label of labels) {
      const positions: number[] = []
      const normals: number[] = []
      const indices: number[] = []
      for (const [group, colour, x, y, z, w, h, d] of model.parts) {
        if (`${group} ${colour}` !== label) continue
        const data = softBoxData([x, y, z, w, h, d], undefined, 0.034, 2.5)
        const base = positions.length / 3
        for (const value of data.positions) positions.push(value)
        for (const value of data.normals) normals.push(value)
        for (const value of data.indices) indices.push(base + value)
      }
      const mesh = new Mesh(`ghost ${id} stand ${label}`, scene)
      const data = new VertexData()
      data.positions = positions
      data.normals = normals
      data.indices = indices
      data.applyToMesh(mesh)
      mesh.material = paint(id, label)
      mesh.parent = holders[label.split(' ')[0] as GhostGroup]
      mesh.isPickable = false
      mesh.setEnabled(false)
      stand.push(mesh)
    }

    const lamp = id === 'den' ? paint(id, 'top skin') : undefined
    const rig: GhostRig = {
      kind: ghostIds.indexOf(id), prank: ghostCast[id].prank, root, self, body, arms, head, lid, eyes, smile,
      mouth, mouthtop, tongue, disguise, neck, lamp: lamp?.emissiveColor ?? new Color3(), lampBase: lamp?.emissiveColor.clone() ?? new Color3(),
      pose: blankPose(), visitor: blankVisitor(),
    }
    root.setEnabled(false)

    void loadCemeteryModel(scene, id).then((asset: AssetContainer | null) => {
      if (scene.isDisposed) return
      if (!asset) { for (const mesh of stand) mesh.setEnabled(true); return }
      asset.addAllToScene()
      for (const mesh of asset.meshes) {
        const material = mesh.material
        if (!material) continue
        const label = material.name
        const group = label.split(' ')[0] as GhostGroup
        if (!ghostGroups.includes(group)) continue
        mesh.parent = holders[group]
        mesh.position.x = -ghostGroups.indexOf(group) * ghostSpread
        mesh.material = paint(id, label)
        mesh.isPickable = false
      }
      for (const mesh of stand) mesh.dispose()
    })
    return rig
  }

  const hide = () => {
    for (const rig of rigs) rig.root.setEnabled(false)
    visitor.x = visitor.y = visitor.roll = visitor.spin = 0
    shown = -1
    parading = false
  }

  // Where a ghost's middle falls on the canvas, as fractions of it.
  const onScreen = (rig: GhostRig) => {
    const camera = scene.activeCamera
    if (!camera) return undefined
    const middle = new Vector3(rig.root.position.x, rig.root.position.y + (rig.kind === 1 ? 0.45 : 0.9), rig.root.position.z)
    const engine = scene.getEngine()
    const at = Vector3.Project(middle, Matrix.IdentityReadOnly, scene.getTransformMatrix(), camera.viewport.toGlobal(engine.getRenderWidth(), engine.getRenderHeight()))
    return at.z < 0 || at.z > 1 ? undefined : { x: at.x / engine.getRenderWidth(), y: at.y / engine.getRenderHeight(), aspect: engine.getRenderWidth() / engine.getRenderHeight() }
  }

  return {
    /** Builds the island. `pause` lets a frame through and tells how many milliseconds to work next, or null when
     * it is no longer wanted; without it everything is built in one go. */
    raise(pause?: () => Promise<number | null>): Promise<void> | void {
      const work = pieces()
      if (!pause) { while (!work.next().done) { /* the next piece */ } return }
      return (async () => {
        for (;;) {
          const time = await pause()
          if (time === null) return
          const until = performance.now() + time
          do if (work.next().done) return
          while (performance.now() < until)
        }
      })()
    },
    ghosts,
    state,
    // How the ghosts are pushing the visitor's avatar about this frame.
    visitor,
    // Which way the visitor faces (radians about +y, 0 toward +z).
    face(yaw: number) { heading = yaw },
    spirits: spirits.visits,
    setListener(next: ((event: GhostEvent | SpiritEvent) => void) | undefined) { listener = next },
    setOptions(options: { soft: boolean; paused: boolean; friendly?: (id: GhostId | SpiritId) => boolean }) {
      spirits.setSoft(options.soft); soft = options.soft; ghosts.setSoft(soft); paused = options.paused
      // Who can be befriended now.
      if (options.friendly) ghosts.setFriendly(friendly = options.friendly)
    },
    // A tap on the ghost or spirit in sight sets off its trick.
    tap(nx: number, ny: number): boolean {
      const hit = (at: { x: number; y: number; aspect: number } | undefined) =>
        !!at && Math.hypot((nx - at.x) * at.aspect, ny - at.y) <= 0.09
      if (ghosts.offers() && rigs[state.who] && hit(onScreen(rigs[state.who]))) return ghosts.poke()
      for (const visit of spirits.visits) if (visit.on && hit(spiritStage.onScreen(visit)) && spirits.poke(visit)) return true
      return false
    },
    // Whether there is anyone to poke, and poking them.
    offer: (): boolean => spirits.offers() || ghosts.offers(),
    /** The one with the visitor now who can be befriended, and where it stands: several may be about at once, and the others must not hide it. */
    near(): { id: GhostId | SpiritId; x: number; z: number } | null {
      const visit = spirits.visits.find((one) => one.on && friendly(spiritIds[one.who]))
      if (visit) return { id: spiritIds[visit.who], x: visit.x, z: visit.z }
      const rig = state.inside && state.who >= 0 && friendly(ghostIds[state.who]) ? rigs[state.who] : null
      return rig ? { id: ghostIds[state.who], x: rig.root.position.x, z: rig.root.position.z } : null
    },
    act: () => { if (!spirits.poke()) ghosts.poke() },
    // `near` is false when the island is out of sight. Returns whether anything moves.
    animate(now: number, x: number, z: number, near: boolean): boolean {
      const dt = Math.min(0.1, Math.max(0, (now - lastAt) / 1000))
      lastAt = now
      ghosts.tick(now, x, z, paused)
      const lens = scene.activeCamera?.position
      spirits.tick(dt, x, z, lens ? x - lens.x : 0, lens ? z - lens.z : -1, paused)
      const deep = z < cemeteryDeep.z1
      // The deep yard's places are only built and moved while it can be seen.
      const dim = near && state.inside ? spiritStage.animate(spirits.visits, now / 1000, x, z, soft) : 0
      if (!state.inside) spiritStage.hide()
      lightIsland(stone.diffuseColor, stone.emissiveColor, cemeteryGloom(x, z) + dim * 0.9)
      state.blip = false
      if (!near || !state.inside) {
        if (shown >= 0 || parading) hide()
        return false
      }
      if (paused) return false
      // Out back something is always adrift, and a spirit blips like a ghost.
      const spirit = deep || spirits.visits.some((visit) => visit.on)
      if (!rigs.length) for (const id of ghostIds) rigs.push(build(id))
      recordTrail(trail, x, z)
      const t = now / 1000
      if (state.parade > 0) {
        if (!parading) { hide(); parading = true; for (const rig of rigs) rig.root.setEnabled(true) }
        for (let i = 0; i < rigs.length; i++) moveParade(rigs[i], visitor, i, paradeSeconds - state.parade, state.parade, t, trail, x, z, heading)
        return true
      }
      if (state.who < 0) {
        if (shown >= 0 || parading) { hide(); return true }
        return spirit
      }
      const rig = rigs[state.who]
      const fresh = shown !== state.who
      if (fresh) {
        hide()
        shown = state.who
        rig.root.setEnabled(true)
      }
      moveVisit(rig, visitor, state.t, t, dt, x, z, heading, fresh)
      state.blip = true
      state.blipX = rig.root.position.x - x
      state.blipZ = rig.root.position.z - z
      return true
    },
  }
}
export type CemeteryStage = ReturnType<typeof makeCemeteryStage>
