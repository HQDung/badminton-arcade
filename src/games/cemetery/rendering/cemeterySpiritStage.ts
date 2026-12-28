// The quiet spirits in 3D, and what marks their places while they are away: the
// floating lamp, the bell, the grove lamps, a peeping child, fireflies.
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import type { Scene } from '@babylonjs/core/scene'
import { softBoxData } from '../../../softShapes'
import { loadCemeteryModel } from './cemeteryModels'
import { bronzeBell, groveLamp, lotus, peepingChild, stoneLamp } from './cemeteryShapes'
import { bar as tube, pebble as egg, spun as turned } from '../../../itemShapes'
import type { Piece } from '../../../peopleShapes'
import { spiritGroups, spiritModels, type SpiritGroup } from './cemeterySpiritParts'
import { spiritCast, spiritIds, type SpiritId, type SpiritVisit } from '../gameplay/cemeterySpirits'
import { moveSpirit, type SpiritRig } from './cemeterySpiritStage.hot'
import type { makeGeometry } from '../../../geometry'
import { cemeteryChild, cemeteryFerryLamp, cemeteryGraveLamp, cemeteryGroveLamps, cemeterySpots, type Point } from '../../../walkmap'

// Matches the spread of the Forma sources.
const spread = 2.5

type Box = readonly [x: number, y: number, z: number, w: number, h: number, d: number]

export function makeSpiritStage(scene: Scene, geometry: ReturnType<typeof makeGeometry>) {
  const rigs: SpiritRig[] = []

  const node = (name: string, parent: TransformNode | null, x = 0, y = 0, z = 0) => {
    const made = new TransformNode(name, scene)
    made.parent = parent
    made.position.set(x, y, z)
    return made
  }
  // Rounded parts for the stand-ins.
  const lumps = (name: string, list: readonly Box[], hex: string, glow: number, parent: TransformNode) => {
    const positions: number[] = []
    const normals: number[] = []
    const indices: number[] = []
    for (const [x, y, z, w, h, d] of list) {
      const data = softBoxData([x, y, z, w, h, d], undefined, 0.034, 2.5)
      const base = positions.length / 3
      for (const value of data.positions) positions.push(value)
      for (const value of data.normals) normals.push(value)
      for (const value of data.indices) indices.push(base + value)
    }
    const mesh = new Mesh(name, scene)
    const data = new VertexData()
    data.positions = positions
    data.normals = normals
    data.indices = indices
    data.applyToMesh(mesh)
    mesh.material = geometry.paint(`spirit ${hex} ${glow}`, hex, glow)
    mesh.parent = parent
    mesh.isPickable = false
    return mesh
  }

  // Real shapes, one mesh for each colour.
  const put = (name: string, pieces: readonly Piece[], glow: number, parent: TransformNode, x = 0, y = 0, z = 0, size = 1) => [...new Set(pieces.map(({ hex }) => hex))].map((hex) => {
    const data = new VertexData(), positions: number[] = [], normals: number[] = [], indices: number[] = []
    for (const { shape } of pieces.filter((piece) => piece.hex === hex)) {
      const base = positions.length / 3
      for (const value of shape.positions) positions.push(value * size)
      for (const value of shape.normals) normals.push(value)
      for (const value of shape.indices) indices.push(base + value)
    }
    data.positions = positions; data.normals = normals; data.indices = indices
    const mesh = new Mesh(`${name} ${hex}`, scene)
    data.applyToMesh(mesh)
    mesh.material = geometry.paint(`spirit ${hex} ${glow}`, hex, glow)
    mesh.parent = parent
    mesh.position.set(x, y, z)
    mesh.isPickable = false
    return mesh
  })

  // What stands or drifts at their places while they are away.
  const thing = (name: string, at: Point, y = 0) => node(`spirit ${name}`, null, at.x, y, at.z)
  const float = thing('ferry lamp', cemeteryFerryLamp)
  put('float lotus', lotus('#d4604c', '#e98a6c', '#d3a54d'), 0.4, float, 0, 0.06, 0, 1.1)
  put('float flame', [turned('#ffd9a0', [[0, 0.16], [0.07, 0.19], [0.1, 0.26], [0.06, 0.36], [0.02, 0.44], [0, 0.47]])], 1, float)
  const bell = thing('bell', cemeterySpots.bell, 3.05)
  put('bell body', bronzeBell('#a8894a', '#c9a85e'), 0.25, bell)
  put('bell hanger', [tube('#4a3426', [[0, 0.02, 0, 0.05], [0, -0.16, 0, 0.05]], { sides: 8 })], 0.1, bell)
  const flames = cemeteryGroveLamps.map((at, i) => {
    const lamp = thing(`grove lamp ${i}`, at)
    put(`grove post ${i}`, groveLamp('#2a3138'), 0.1, lamp)
    return put(`grove flame ${i}`, [egg('#ffa04a', 0, 1.4, 0, 0.27, 0.42, 0.27)], 1, lamp)[0]
  })
  const graveLamp = thing('grave lamp', cemeteryGraveLamp)
  const lampStone = stoneLamp('#7f8a83', '#949e98', '#ffb558')
  put('grave lamp stone', lampStone.stone, 0.12, graveLamp, 0, 0, 0, 0.92)
  const graveFlame = put('grave lamp flame', lampStone.glow, 1, graveLamp, 0, 0, 0, 0.92)[0]
  // The child peeping out from behind its headstone.
  const peep = thing('peep', cemeteryChild)
  put('peep', peepingChild('#1a1c24', '#b7c4bf', '#b8433c', '#17222b'), 0.32, peep)
  const swarm = thing('swarm', cemeterySpots.fireflies)
  lumps('swarm motes', Array.from({ length: 22 }, (_, i): Box => [
    Math.sin(i * 2.4) * (0.2 + (i % 5) * 0.13), 0.7 + (i % 7) * 0.17, Math.cos(i * 3.1) * (0.2 + (i % 4) * 0.15), 0.07, 0.07, 0.07,
  ]), '#e6ff8c', 1, swarm)
  const show = (what: TransformNode, on: boolean) => { if (what.isEnabled() !== on) what.setEnabled(on) }

  function build(id: SpiritId): SpiritRig {
    const model = spiritModels[id]
    const root = node(`spirit ${id}`, null)
    const holders = {} as Record<SpiritGroup, TransformNode>
    const joints = {} as Record<SpiritGroup, TransformNode>
    for (const group of spiritGroups) {
      const [x, y, z] = model.pivots[group]
      joints[group] = node(`spirit ${id} ${group}`, root, x, y, z)
      holders[group] = node(`spirit ${id} ${group} parts`, joints[group], -x, -y, -z)
    }
    const paint = (label: string) => {
      const colour = label.split(' ')[1]
      const bright = colour === 'eye' || colour === 'lamp' || colour === 'ember' || id === 'domdom'
      // These two are shadow itself: they need more of their own light to read at all.
      const material = geometry.paint(`spirit ${id} ${colour}`, model.colors[colour], bright ? 1 : id === 'non' || id === 'bong' ? 0.6 : 0.2)
      material.specularColor.set(0.05, 0.05, 0.05)
      return material
    }
    const stand = [...new Set(model.parts.map((part) => `${part[0]} ${part[1]}`))].map((label) => {
      const list = model.parts.filter((part) => `${part[0]} ${part[1]}` === label).map((p): Box => [p[2], p[3], p[4], p[5], p[6], p[7]])
      const mesh = lumps(`spirit ${id} stand ${label}`, list, '#ffffff', 0, holders[label.split(' ')[0] as SpiritGroup])
      mesh.material = paint(label)
      // Shown only if the model does not arrive.
      mesh.setEnabled(false)
      return mesh
    })
    root.setEnabled(false)
    void loadCemeteryModel(scene, id).then((asset) => {
      if (scene.isDisposed) return
      if (!asset) { for (const mesh of stand) mesh.setEnabled(true); return }
      asset.addAllToScene()
      for (const mesh of asset.meshes) {
        const label = mesh.material?.name
        const group = label?.split(' ')[0] as SpiritGroup | undefined
        if (!label || !group || !spiritGroups.includes(group)) continue
        mesh.parent = holders[group]
        mesh.position.x = -spiritGroups.indexOf(group) * spread
        mesh.material = paint(label)
        mesh.isPickable = false
      }
      for (const mesh of stand) mesh.dispose()
    })
    const { emerge, trick, startle } = spiritCast[id]
    return { kind: spiritIds.indexOf(id), emerge, trick, startle, root, arms: joints.arms, head: joints.head }
  }

  const hide = () => { for (const rig of rigs) rig.root.setEnabled(false) }

  return {
    hide,
    // Where a visiting spirit falls on the canvas, as fractions of it.
    onScreen(state: SpiritVisit) {
      const camera = scene.activeCamera
      if (!camera || !state.on) return undefined
      const engine = scene.getEngine()
      const [w, h] = [engine.getRenderWidth(), engine.getRenderHeight()]
      const point = Vector3.Project(new Vector3(state.x, 1, state.z), Matrix.IdentityReadOnly, scene.getTransformMatrix(), camera.viewport.toGlobal(w, h))
      return point.z < 0 || point.z > 1 ? undefined : { x: point.x / w, y: point.y / h, aspect: w / h }
    },
    // Returns how much the light drops for a sudden visitor, 0..1.
    animate(visits: readonly SpiritVisit[], seconds: number, x: number, z: number, soft: boolean): number {
      if (!rigs.length) for (const id of spiritIds) rigs.push(build(id))
      const here = (id: SpiritId) => visits[spiritIds.indexOf(id)].on
      const away = (id: SpiritId) => here(id) || visits[spiritIds.indexOf(id)].resting
      float.position.y = Math.sin(seconds * 2) * 0.03
      // The bell swings by itself, and the lamps go out for the tall one.
      bell.rotation.x = here('chuong') ? Math.sin(seconds * 5) * 0.2 : 0
      for (const flame of flames) show(flame, !here('non'))
      show(graveFlame, !here('bong') || Math.sin(seconds * 23) > -0.3)
      show(peep, !away('em'))
      peep.position.x = cemeteryChild.x + Math.sin(seconds * 1.4) * 0.16
      peep.rotation.y = Math.atan2(x - cemeteryChild.x, z - cemeteryChild.z)
      show(swarm, !away('domdom'))
      swarm.rotation.y = seconds * 0.6
      let dim = 0
      for (let i = 0; i < rigs.length; i++) {
        show(rigs[i].root, visits[i].on)
        if (visits[i].on) dim = Math.max(dim, moveSpirit(rigs[i], visits[i], soft))
      }
      return dim
    },
  }
}
