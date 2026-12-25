// The quiet spirits in 3D, and what marks their places while they are away: the
// floating lamp, the bell, the grove lamps, a peeping child, fireflies.
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import type { Scene } from '@babylonjs/core/scene'
import { softBoxData } from './softShapes'
import { loadCemeteryModel } from './cemeteryModels'
import { spiritGroups, spiritModels, type SpiritGroup } from './cemeterySpiritParts'
import { spiritCast, spiritIds, type SpiritId, type SpiritVisit } from './cemeterySpirits'
import { moveSpirit, type SpiritRig } from './cemeterySpiritStage.hot'
import type { makeGeometry } from './geometry'
import { cemeteryChild, cemeteryFerryLamp, cemeteryGraveLamp, cemeteryGroveLamps, cemeterySpots, type Point } from './walkmap'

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
  const boxes = (name: string, list: readonly Box[], hex: string, glow: number, parent: TransformNode) => {
    const positions: number[] = []
    const normals: number[] = []
    const indices: number[] = []
    for (const [x, y, z, w, h, d] of list) {
      const data = softBoxData([x, y, z, w, h, d])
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

  // What stands or drifts at their places while they are away.
  const thing = (name: string, at: Point, y = 0) => node(`spirit ${name}`, null, at.x, y, at.z)
  const float = thing('ferry lamp', cemeteryFerryLamp)
  boxes('float lotus', [[0, 0.1, 0, 0.55, 0.08, 0.55]], '#d4604c', 0.4, float)
  boxes('float flame', [[0, 0.26, 0, 0.3, 0.24, 0.3]], '#ffd9a0', 1, float)
  const bell = thing('bell', cemeterySpots.bell, 3.05)
  boxes('bell body', [[0, -0.75, 0, 0.9, 0.95, 0.9], [0, -0.22, 0, 0.6, 0.14, 0.6], [0, -1.26, 0, 1.08, 0.12, 1.08]], '#a8894a', 0.25, bell)
  boxes('bell hanger', [[0, -0.08, 0, 0.14, 0.2, 0.14]], '#4a3426', 0.1, bell)
  const flames = cemeteryGroveLamps.map((at, i) => {
    const lamp = thing(`grove lamp ${i}`, at)
    boxes(`grove post ${i}`, [[0, 0.6, 0, 0.1, 1.2, 0.1], [0, 1.66, 0, 0.44, 0.08, 0.44]], '#2a3138', 0.1, lamp)
    boxes(`grove glass ${i}`, [[0, 1.4, 0, 0.3, 0.42, 0.3]], '#31383d', 0.2, lamp)
    return boxes(`grove flame ${i}`, [[0, 1.4, 0, 0.34, 0.44, 0.34]], '#ffa04a', 1, lamp)
  })
  const graveLamp = thing('grave lamp', cemeteryGraveLamp)
  boxes('grave lamp stone', [[0, 0.12, 0, 0.6, 0.24, 0.6], [0, 0.5, 0, 0.24, 0.56, 0.24], [0, 0.82, 0, 0.5, 0.1, 0.5], [0, 1.3, 0, 0.62, 0.12, 0.62], [0, 1.42, 0, 0.3, 0.14, 0.3], ...[-1, 1].flatMap((a) => [-1, 1].map((b): Box => [a * 0.18, 1.05, b * 0.18, 0.07, 0.38, 0.07]))], '#8d9791', 0.12, graveLamp)
  const graveFlame = boxes('grave lamp flame', [[0, 1.02, 0, 0.24, 0.3, 0.24]], '#ffb558', 1, graveLamp)
  // The child peeping out from behind its headstone.
  const peep = thing('peep', cemeteryChild)
  boxes('peep hair', [[0, 0.96, -0.03, 0.5, 0.14, 0.44], [0, 0.8, -0.19, 0.48, 0.34, 0.08], [-0.24, 1.08, 0, 0.18, 0.18, 0.18], [0.24, 1.08, 0, 0.18, 0.18, 0.18]], '#1a1c24', 0.2, peep)
  boxes('peep skin', [[0, 0.76, 0, 0.46, 0.4, 0.4], [-0.12, 0.76, 0.24, 0.12, 0.2, 0.1], [0.12, 0.76, 0.24, 0.12, 0.2, 0.1]], '#b7c4bf', 0.3, peep)
  boxes('peep dress', [[0, 0.32, 0, 0.42, 0.44, 0.32]], '#b8433c', 0.35, peep)
  const swarm = thing('swarm', cemeterySpots.fireflies)
  boxes('swarm motes', Array.from({ length: 22 }, (_, i): Box => [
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
      const mesh = boxes(`spirit ${id} stand ${label}`, list, '#ffffff', 0, holders[label.split(' ')[0] as SpiritGroup])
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
