import { concertCheerStencil, makeConcertExtras } from './extras'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { armPieces, headPieces, legPieces, movedPieces, shoulder, torsoPieces, type Piece } from '../../../peopleShapes'
import { eggData as squareEgg, loftData as squareLoft } from '../../../squareShapes'
import { cutData, drumData, eggData, loftData, placed, roundedRect, slabData, type Shape } from '../../../roundShapes'
import { Constants } from '@babylonjs/core/Engines/constants'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { CreatePolyhedron } from '@babylonjs/core/Meshes/Builders/polyhedronBuilder'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { AssetContainer } from '@babylonjs/core/assetContainer'
import type { Scene } from '@babylonjs/core/scene'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import { hasCrowdProp, makeConcertCrowdProps } from './crowdProps'
import { applyConcertPose } from './animation.hot'
import { concertBeamFloorRadius, concertFireworkSparks, type ConcertMode } from './math'
import {
  concertAudience as audienceLayout, concertBeamFixtures, concertSinger, concertStageAnchor, concertStageReach,
  concertStageScale, concertStageShowRadius, concertThings, type ConcertAudienceMember,
} from '../layout'
import type { makeGeometry } from '../../../geometry'
import { adoptThings, refreshThings, setGhostMaker } from '../../../seeThrough'

export type ConcertSingerRig = { root: TransformNode; joints: Record<string, TransformNode | undefined> }
export type ConcertLed = { node: TransformNode; material: StandardMaterial; channel: number }
export type ConcertBeam = { pivot: TransformNode; cone: Mesh; material: StandardMaterial; index: number; cool: boolean }
export type ConcertAudiencePart = {
  mesh: Mesh
  matrices: Float32Array
  members: readonly ConcertAudienceMember[]
  kind: 'body' | 'head' | 'stick'
  lightstick?: { material: StandardMaterial; phase: number; base: Color3 }
}
export type ConcertFirework = {
  mesh: Mesh
  material: StandardMaterial
  matrices: Float32Array
}
export type ConcertAssetLoader = (scene: Scene, url: string, bytes?: Uint8Array) => Promise<AssetContainer>

export type ConcertOptions = {
  stageBytes?: Uint8Array
  singerBytes?: Uint8Array
  loader?: ConcertAssetLoader
}

export type ConcertHandle = {
  root: TransformNode
  singer: ConcertSingerRig
  ready: Promise<{ stage: boolean; singer: boolean }>
  update: (now: number, x: number, z: number, reduced: boolean) => boolean
  setShowMode: (mode: ConcertMode) => void
  setEnabled: (enabled: boolean) => void
  setLite: (reduced: boolean) => void
  dispose: () => void
}

const stageUrl = new URL('../../../assets/concert/soft/stage.glb', import.meta.url).href
const singerUrl = new URL('../../../assets/concert/soft/singer.glb', import.meta.url).href
const singerNodes = ['Pelvis', 'Torso', 'Head', 'ArmL', 'ForearmL', 'ArmR', 'ForearmR', 'Mic', 'LegL', 'LegR']
const ledNames = ['LedCenter', 'LedLeft', 'LedRight', 'LedLower', 'LedHeader', 'DeckTrimLed']

function pivot(name: string, parent: TransformNode, x: number, y: number, z: number, scene: Scene) {
  const node = new TransformNode(name, scene)
  node.parent = parent
  node.position.set(x, y, z)
  return node
}

function vertexMaterial(scene: Scene, name: string) {
  const material = new StandardMaterial(name, scene)
  material.diffuseColor = Color3.White()
  material.specularColor = Color3.Black()
  material.ambientColor = Color3.White()
  return material
}

function makeBeam(scene: Scene, root: TransformNode, index: number, fixture: (typeof concertBeamFixtures)[number]) {
  const material = new StandardMaterial(`concert beam ${index}`, scene)
  material.disableLighting = true
  material.emissiveColor = fixture.cool ? new Color3(0.6, 0.9, 1) : new Color3(1, 0.2, 0.25)
  material.alpha = 0.2
  material.alphaMode = Constants.ALPHA_ADD
  material.backFaceCulling = false
  material.disableDepthWrite = true
  const beamPivot = pivot(`concert beam pivot ${index}`, root, fixture.x, fixture.y, fixture.z, scene)
  const cone = CreateCylinder(`concert beam ${index}`, {
    height: 1, diameterTop: 0.12, diameterBottom: concertBeamFloorRadius * 2, tessellation: 12, cap: 0,
  }, scene)
  cone.parent = beamPivot
  cone.position.y = -0.5
  cone.material = material
  cone.isPickable = false
  return { pivot: beamPivot, cone, material, index, cool: fixture.cool } satisfies ConcertBeam
}

function makeLedMaterial(scene: Scene, channel: number) {
  const material = new StandardMaterial(`concert led ${channel}`, scene)
  material.disableLighting = true
  material.backFaceCulling = false
  material.forceDepthWrite = true
  material.emissiveColor = channel === 5 ? new Color3(1, 0.08, 0.18) : channel % 2 ? new Color3(1, 0.78, 0.2) : new Color3(0.95, 0.2, 0.28)
  material.diffuseColor = material.emissiveColor.scale(0.42)
  material.specularColor = Color3.Black()
  return material
}

function liftStageColors(mesh: AbstractMesh) {
  const colors = mesh.getVerticesData(VertexBuffer.ColorKind)
  if (!colors) return
  for (let i = 0; i < colors.length; i += 4) {
    if ((colors[i] + colors[i + 1] + colors[i + 2]) / 3 >= 0.16) continue
    colors[i] = Math.max(colors[i], 0.16)
    colors[i + 1] = Math.max(colors[i + 1], 0.18)
    colors[i + 2] = Math.max(colors[i + 2], 0.22)
  }
  mesh.setVerticesData(VertexBuffer.ColorKind, colors, false, 4)
}

function fallbackStage(scene: Scene, geometry: ReturnType<typeof makeGeometry>, root: TransformNode) {
  const fallback = new TransformNode('concert stage fallback', scene)
  fallback.parent = root
  const iron = geometry.paint('concert fallback iron', '#202337')
  const deck = geometry.paint('concert fallback deck', '#36374b')
  const trim = geometry.paint('concert fallback trim', '#525976')
  const ink = geometry.paint('concert fallback ink', '#101222')
  const ledMaterial = [0, 1, 2, 3, 4, 5].map(channel => makeLedMaterial(scene, channel))
  const leds: ConcertLed[] = []
  function led(name: string, channel: number, x: number, y: number, z: number, width: number, height: number, depth = 0.08) {
    const node = pivot(name, fallback, x, y, z, scene)
    const mesh = geometry.box(`${name} panel`, 0, 0, 0, width, height, depth, ledMaterial[channel])
    mesh.parent = node
    mesh.isPickable = false
    leds.push({ node, material: ledMaterial[channel], channel })
    return node
  }

  const solid = (name: string, shapes: readonly Shape[], material: StandardMaterial) => { geometry.surface(name, shapes, material).parent = fallback }
  const rod = (a: readonly [number, number, number], b: readonly [number, number, number], r: number) => loftData([[...a, r], [...b, r]], { sides: 7 })
  solid('concert decks', [placed(slabData(roundedRect(10.6, 4.5, 0.3, 5), 0.82), 0, 0.41, -2.55), placed(slabData(roundedRect(2.7, 5.1, 0.5, 6), 0.82), 0, 0.41, 2.25)], iron)
  solid('concert deck tops', [placed(slabData(roundedRect(10.66, 4.56, 0.33, 5), 0.06), 0, 0.85, -2.55), placed(slabData(roundedRect(2.76, 5.16, 0.53, 6), 0.06), 0, 0.852, 2.25)], deck)
  solid('concert led wall', [placed(cutData(roundedRect(10.6, 6.9, 0.2, 4), 0.32), 0, 3.9, -4.64), loftData([[-1.9, 7.22, -4.19, 0.3, 0.14], [1.9, 7.22, -4.19, 0.3, 0.14]], { sides: 14, square: 4, ends: 0.2 })], iron)
  // Can lights: a barrel with a wider mouth, on a yoke.
  solid('concert light fixtures', concertBeamFixtures.flatMap(({ x, y, z }) => [placed(drumData(0.17, 0.2, 0.17, 14), x, y, z, [Math.PI / 2, 0, 0]), placed(drumData(0.21, 0.05, 0.21, 16), x, y, z + 0.11, [Math.PI / 2, 0, 0])]), ink)
  // Truss towers: four tubes laced with braces.
  solid('concert truss', [-1, 1].flatMap((side) => [[1.69, 6.45], [4.12, 4.81]].flatMap(([dx, height]) => {
    const x = side * dx, n = Math.round(height / 0.4)
    return [...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => rod([x + a * 0.09, 0.85, -4.18 + b * 0.09], [x + a * 0.09, 0.85 + height, -4.18 + b * 0.09], 0.018)),
      ...Array.from({ length: n }, (_, i) => { const s = i % 2 ? 1 : -1, y = 0.85 + i * height / n; return [rod([x - s * 0.09, y, -4.09], [x + s * 0.09, y + height / n, -4.09], 0.01), rod([x + 0.09, y, -4.18 - s * 0.09], [x + 0.09, y + height / n, -4.18 + s * 0.09], 0.01)] }).flat()]
  })), trim)
  // A hung line of speakers that curls forward at its foot.
  solid('concert speakers', [-1, 1].flatMap((side) => Array.from({ length: 6 }, (_, i) => placed(cutData(roundedRect(0.7, 0.35, 0.07, 3), 0.6), side * 4.83, 5.1 - i * 0.37, -4.1 - (i / 5) ** 2 * 0.2, [(i / 5) ** 2 * 0.35, 0, 0]))), ink)
  led('LedCenter', 0, 0, 4.69, -3.93, 2.75, 3.31)
  led('LedLeft', 1, -2.9, 3.338, -3.93, 1.8, 4.32)
  led('LedRight', 2, 2.9, 3.338, -3.93, 1.8, 4.32)
  led('LedLower', 3, 0, 1.907, -3.93, 2.75, 1.66)
  led('LedHeader', 4, 0, 6.79, -3.93, 2.81, 0.56)
  const trimNode = pivot('DeckTrimLed', fallback, 0, 0.08, 0, scene)
  const trimMesh = geometry.box('DeckTrimLed panel', 0, 0, 0, 10.66, 0.08, 9.66, ledMaterial[5])
  trimMesh.parent = trimNode
  trimMesh.isPickable = false
  leds.push({ node: trimNode, material: ledMaterial[5], channel: 5 })
  return { root: fallback, leds }
}

function fallbackSinger(scene: Scene, geometry: ReturnType<typeof makeGeometry>, root: TransformNode) {
  const fallback = new TransformNode('concert singer fallback', scene)
  fallback.parent = root
  const jacket = geometry.paint('concert singer jacket', '#b21e39')
  const trousers = geometry.paint('concert singer trousers', '#222938')
  const skin = geometry.paint('concert singer skin', '#d8a27c')
  const hair = geometry.paint('concert singer hair', '#221b24')
  const chrome = geometry.paint('concert singer mic', '#c9d2da', 0.3)
  const joints: Record<string, TransformNode | undefined> = {}
  const pelvis = joints.Pelvis = pivot('Pelvis', fallback, 0, 0.868, 0, scene)
  const torso = joints.Torso = pivot('Torso', pelvis, 0, 0.085, 0, scene)
  const head = joints.Head = pivot('Head', torso, 0, 0.572, 0, scene)
  const armL = joints.ArmL = pivot('ArmL', torso, 0.299, 0.467, 0, scene)
  const forearmL = joints.ForearmL = pivot('ForearmL', armL, 0, -0.31, 0, scene)
  const armR = joints.ArmR = pivot('ArmR', torso, -0.299, 0.467, 0, scene)
  const forearmR = joints.ForearmR = pivot('ForearmR', armR, 0, -0.31, 0, scene)
  const mic = joints.Mic = pivot('Mic', forearmR, 0, -0.302, 0, scene)
  const legL = joints.LegL = pivot('LegL', pelvis, 0.119, -0.022, 0, scene)
  const legR = joints.LegR = pivot('LegR', pelvis, -0.119, -0.022, 0, scene)
  function part(name: string, parent: TransformNode, shapes: readonly Shape[], material: StandardMaterial) {
    geometry.surface(name, shapes, material).parent = parent
  }
  const limb = (rings: Parameters<typeof loftData>[0]) => squareLoft(rings, { sides: 12, smooth: 3, ends: 0.7 })
  part('concert singer hips', pelvis, [limb([[0, -0.1, 0, 0.15, 0.12], [0, 0, 0, 0.17, 0.13], [0, 0.1, 0, 0.15, 0.115]])], trousers)
  part('concert singer torso', torso, [limb([[0, 0, 0, 0.15, 0.115], [0, 0.18, 0, 0.17, 0.125], [0, 0.38, 0, 0.205, 0.13], [0, 0.49, 0, 0.2, 0.11], [0, 0.55, 0, 0.09, 0.075]])], jacket)
  part('concert singer head', head, [limb([[0, -0.06, 0, 0.055, 0.055], [0, 0, 0, 0.06, 0.06]]), limb([[0, 0, 0.02, 0.07, 0.07], [0, 0.08, 0.005, 0.135, 0.135], [0, 0.17, 0, 0.15, 0.15], [0, 0.27, -0.005, 0.11, 0.115]])], skin)
  part('concert singer hair', head, [placed(squareEgg(0.34, 0.24, 0.34), 0, 0.24, -0.03), placed(squareEgg(0.3, 0.3, 0.16), 0, 0.13, -0.1)], hair)
  for (const [side, arm, forearm] of [['left', armL, forearmL], ['right', armR, forearmR]] as const) {
    part(`concert singer ${side} arm`, arm, [limb([[0, 0.02, 0, 0.066], [0, -0.16, 0, 0.058], [0, -0.32, 0, 0.05]])], jacket)
    part(`concert singer ${side} hand`, forearm, [limb([[0, 0, 0, 0.046], [0, -0.2, 0, 0.036]]), placed(squareEgg(0.085, 0.11, 0.08), 0, -0.26, 0)], skin)
  }
  for (const [side, leg] of [['left', legL], ['right', legR]] as const) part(`concert singer ${side} leg`, leg, [limb([[0, 0, 0, 0.09], [0, -0.4, 0.01, 0.07], [0, -0.78, 0, 0.056]]), limb([[0, -0.82, -0.05, 0.055, 0.04], [0, -0.82, 0.12, 0.05, 0.034]])], trousers)
  part('concert singer mic', mic, [limb([[0, -0.16, 0, 0.016], [0, 0.04, 0, 0.02]]), placed(squareEgg(0.065, 0.075, 0.065), 0, 0.075, 0)], chrome)
  part('concert singer ribbon', torso, [limb([[0, 0.49, 0.12, 0.03, 0.012], [0, 0.3, 0.14, 0.045, 0.012], [0, 0.12, 0.135, 0.03, 0.01]])], jacket)
  return { root: fallback, joints }
}

export function makeConcertStage(scene: Scene, geometry: ReturnType<typeof makeGeometry>, options: ConcertOptions = {}): ConcertHandle {
  const root = new TransformNode('concert stage', scene)
  root.position.set(concertStageAnchor.x, 0, concertStageAnchor.z)
  root.rotation.y = concertStageAnchor.yaw
  root.scaling.set(concertStageScale.x, concertStageScale.y, concertStageScale.z)
  const audienceRoot = new TransformNode('concert audience', scene)
  const extras = makeConcertExtras(scene, audienceRoot, geometry)
  const crowdProps = makeConcertCrowdProps(scene, audienceRoot, geometry)
  const fireworkRoot = new TransformNode('concert fireworks', scene)
  const stageFallback = fallbackStage(scene, geometry, root)
  const singerRoot = new TransformNode('concert singer', scene)
  singerRoot.parent = root
  singerRoot.position.set(0, concertSinger.y / concertStageScale.y, (concertStageAnchor.z - concertSinger.z) / concertStageScale.z)
  singerRoot.scaling.set(1 / concertStageScale.x, 1 / concertStageScale.y, 1 / concertStageScale.z)
  const singerFallback = fallbackSinger(scene, geometry, singerRoot)
  const singerModelRoot = new TransformNode('concert singer glb', scene)
  singerModelRoot.parent = singerRoot
  singerModelRoot.setEnabled(false)
  const singer: ConcertSingerRig = { root: singerRoot, joints: singerFallback.joints }

  const stageModelRoot = new TransformNode('concert stage glb', scene)
  stageModelRoot.parent = root
  stageModelRoot.setEnabled(false)
  const vertex = vertexMaterial(scene, 'concert vertex colours')
  const stageVertex = vertexMaterial(scene, 'concert stage slate')
  stageVertex.emissiveColor = new Color3(0.2, 0.23, 0.28)
  stageVertex.diffuseColor = new Color3(0.95, 0.97, 1)
  const leds: ConcertLed[] = [...stageFallback.leds]
  const beams = concertBeamFixtures.map((fixture, index) => makeBeam(scene, root, index, fixture))
  // The stage fades as a whole when it hides the walker; its beams just go.
  for (const beam of beams) setGhostMaker(beam.material, () => undefined)
  adoptThings(scene, [...stageFallback.root.getChildMeshes(), ...beams.flatMap((beam) => beam.pivot.getChildMeshes())],
    Float32Array.from(concertThings))
  const materials: StandardMaterial[] = [vertex, stageVertex]
  for (const led of leds) materials.push(led.material)
  for (const beam of beams) materials.push(beam.material)

  const bodyFilters: readonly ConcertAudienceMember[][] = [
    audienceLayout.filter(member => member.body === 0), audienceLayout.filter(member => member.body === 1),
    audienceLayout.filter(member => member.body === 2),
  ]
  // Adjacent groups light up in order across the crowd, including across the aisle.
  const stickFilters = Array.from({ length: 6 }, (_, band) =>
    audienceLayout.filter(member => !hasCrowdProp(member) && Math.min(5, Math.max(0,
      Math.floor((member.x - concertStageAnchor.x + 13) / (26 / 6)))) === band))

  const bodyColors = ['#c92f4c', '#2f7d88', '#d29b3c']
  const stickColors = ['#ff5f88', '#67efd5', '#ffd35a', '#ff5f88', '#67efd5', '#ffd35a']
  const bodyMaterials = bodyColors.map((hex, i) => {
    const material = new StandardMaterial(`concert crowd ${i}`, scene)
    material.diffuseColor = Color3.FromHexString(hex)
    material.specularColor = Color3.Black()
    materials.push(material)
    return material
  })
  const headMaterial = new StandardMaterial('concert crowd skin', scene)
  headMaterial.diffuseColor = Color3.FromHexString('#d8a27c')
  headMaterial.specularColor = Color3.Black()
  materials.push(headMaterial)
  const stickMaterials = stickColors.map((hex, i) => {
    const material = new StandardMaterial(`concert lightstick ${i}`, scene)
    material.disableLighting = true
    material.emissiveColor = Color3.FromHexString(hex)
    materials.push(material)
    return material
  })

  const audienceParts: ConcertAudiencePart[] = []
  function crowdPart(name: string, shape: (name: string, material: StandardMaterial) => Mesh, material: StandardMaterial,
    members: readonly ConcertAudienceMember[], kind: ConcertAudiencePart['kind'], lightstick?: ConcertAudiencePart['lightstick']) {
    const mesh = shape(name, material)
    mesh.isPickable = false
    mesh.alwaysSelectAsActiveMesh = true
    mesh.parent = audienceRoot
    const matrices = new Float32Array(members.length * 16)
    mesh.thinInstanceSetBuffer('matrix', matrices, 16, false)
    audienceParts.push({ mesh, matrices, members, kind, lightstick })
  }
  // One small mesh for all bodies of a colour: white takes the shirt's colour, grey a dark shade of it.
  // The crowd stands on y = -0.45 with its shoulders at 0.35; heads sit on their own, to nod and turn.
  const fan = { shirt: '#ffffff', pants: '#4a4a5c', skin: '#ffffff', hair: '#4a3230', shoes: '#33333f', far: true }
  const sized = (pieces: Piece[], size: number, y: number): Piece[] => pieces.map(({ hex, shape }) => (
    { hex, shape: { ...shape, positions: shape.positions.map((v, i) => v * size + (i % 3 === 1 ? y : 0)) } }))
  const body = (raised: boolean) => (name: string, material: StandardMaterial) => geometry.figure(name, sized([
    ...legPieces(fan), ...torsoPieces(fan),
    ...(!raised ? [-1, 1] : []).flatMap((side) => movedPieces(armPieces(fan, side as 1 | -1, 0.2, 0.9), side * shoulder.x, shoulder.y, 0)),
  ], 0.72, -0.47), material)
  const head = (name: string, material: StandardMaterial) => geometry.figure(name, sized(headPieces(fan), 0.78, 0), material)
  const stick = (name: string, material: StandardMaterial) => {
    return geometry.shaped(name, 0, 0, 0, loftData([[0, -0.19, 0, 0.017], [0, 0.19, 0, 0.024]], { sides: 6 }), material)
  }
  for (let i = 0; i < bodyFilters.length; i++) {
    const members = bodyFilters[i]!
    crowdPart(`concert crowd body ${i}`, body(false), bodyMaterials[i]!, members.filter(member => !hasCrowdProp(member)), 'body')
    const withProps = members.filter(hasCrowdProp)
    if (withProps.length) crowdPart(`concert prop fan body ${i}`, body(true), bodyMaterials[i]!, withProps, 'body')
  }
  crowdPart('concert crowd heads', head, headMaterial, audienceLayout, 'head')
  for (let i = 0; i < stickFilters.length; i++) {
    const material = stickMaterials[i]!
    crowdPart(`concert lightstick ${i}`, stick, material, stickFilters[i]!, 'stick', {
      material, phase: i * 0.9, base: material.emissiveColor.clone(),
    })
  }

  // Cold spark fountains at the corners of the stage, drawn as one thin-instance mesh.
  const fireworkMaterial = new StandardMaterial('concert fireworks glow', scene)
  fireworkMaterial.disableLighting = true
  fireworkMaterial.emissiveColor = Color3.FromHexString('#fff1c9')
  fireworkMaterial.diffuseColor = Color3.Black()
  fireworkMaterial.alpha = 0
  fireworkMaterial.alphaMode = Constants.ALPHA_ADD
  fireworkMaterial.backFaceCulling = false
  fireworkMaterial.disableDepthWrite = true
  // Keep sparks off visible speech pixels, including while the camera turns.
  const sparkStencil = fireworkMaterial.stencil
  sparkStencil.enabled = true
  sparkStencil.func = Constants.NOTEQUAL
  sparkStencil.backFunc = Constants.NOTEQUAL
  sparkStencil.funcRef = concertCheerStencil
  sparkStencil.funcMask = concertCheerStencil
  sparkStencil.mask = 0
  materials.push(fireworkMaterial)
  const fireworkMesh = CreatePolyhedron('concert fireworks', { type: 1, size: 0.07 }, scene)
  fireworkMesh.material = fireworkMaterial
  fireworkMesh.isPickable = false
  fireworkMesh.alwaysSelectAsActiveMesh = true
  fireworkMesh.parent = fireworkRoot
  const fireworkMatrices = new Float32Array(concertFireworkSparks * 16)
  fireworkMesh.thinInstanceSetBuffer('matrix', fireworkMatrices, 16, false)
  const fireworks: ConcertFirework[] = [{ mesh: fireworkMesh, material: fireworkMaterial, matrices: fireworkMatrices }]

  applyConcertPose(singer, leds, beams, audienceParts, fireworks, 0, 'idle', false)
  let enabled = true
  let reduced = false
  let mode: ConcertMode = 'show'
  let disposed = false
  const assets: AssetContainer[] = []
  const loadAsset: ConcertAssetLoader = options.loader ?? (async (target, url, bytes) => {
    const { loadGlb } = await import('../../../loadGlb')
    return loadGlb(target, url, undefined, bytes)
  })

  async function loadStage() {
    let asset: AssetContainer | undefined
    try {
      asset = await loadAsset(scene, stageUrl, options.stageBytes)
      if (disposed || scene.isDisposed) { asset.dispose(); return false }
      const found: ConcertLed[] = []
      const ledMeshes = new Set<AbstractMesh>()
      for (const name of ledNames) {
        const node = asset.meshes.find(mesh => mesh.name === name)
        if (!node) throw new Error(`Concert stage is missing ${name}`)
        const material = makeLedMaterial(scene, ledNames.indexOf(name))
        materials.push(material)
        for (const target of [node, ...node.getChildMeshes(false)]) {
          const targetMesh = target as Mesh
          targetMesh.material = material
          targetMesh.useVertexColors = false
          targetMesh.hasVertexAlpha = false
          targetMesh.removeVerticesData(VertexBuffer.ColorKind)
          ledMeshes.add(target)
        }
        found.push({ node, material, channel: ledNames.indexOf(name) })
      }
      asset.addAllToScene()
      for (const child of asset.rootNodes) child.parent = stageModelRoot
      // Flip the model's north-facing LED wall toward the street.
      const ledWall = new TransformNode('concert led wall', scene)
      ledWall.parent = stageModelRoot
      ledWall.position.set(0, 0, -3.9)
      for (const name of ledNames) {
        if (name === 'DeckTrimLed') continue
        const node = asset.meshes.find(mesh => mesh.name === name)
        if (!node) continue
        for (const target of [node, ...node.getChildMeshes(false)]) (target as Mesh).setParent(ledWall)
      }
      ledWall.position.z = -3.55
      ledWall.rotation.y = Math.PI
      const trim = asset.meshes.find(mesh => mesh.name === 'DeckTrimLed')
      trim?.scaling.set(1.012, 1, 1.012)
      for (const mesh of asset.meshes) {
        if (!mesh.getTotalVertices() || ledMeshes.has(mesh)) continue
        mesh.isPickable = false
        mesh.receiveShadows = true
        mesh.useVertexColors = true
        mesh.material = stageVertex
        liftStageColors(mesh)
      }
      leds.push(...found)
      assets.push(asset)
      stageFallback.root.setEnabled(false)
      stageModelRoot.setEnabled(true)
      adoptThings(scene, asset.meshes.filter((mesh) => mesh.getTotalVertices() > 0), Float32Array.from(concertThings))
      refreshThings(scene)
      return true
    } catch (error) {
      asset?.dispose()
      if (!disposed && !scene.isDisposed) console.warn('Concert stage asset unavailable; keeping the fallback.', error)
      return false
    }
  }

  async function loadSinger() {
    let asset: AssetContainer | undefined
    try {
      asset = await loadAsset(scene, singerUrl, options.singerBytes)
      if (disposed || scene.isDisposed) { asset.dispose(); return false }
      const loaded: Record<string, TransformNode | undefined> = {}
      for (const name of singerNodes) {
        const node = asset.meshes.find(mesh => mesh.name === name)
        if (!node) throw new Error(`Concert singer is missing ${name}`)
        loaded[name] = node
      }
      asset.addAllToScene()
      for (const child of asset.rootNodes) child.parent = singerModelRoot
      for (const mesh of asset.meshes) {
        if (!mesh.getTotalVertices()) continue
        mesh.material = vertex
        // The colours carry an alpha of 1; as a see-through mesh the back hair would be drawn over the face.
        mesh.hasVertexAlpha = false
        mesh.useVertexColors = true
        mesh.isPickable = false
        mesh.receiveShadows = true
      }
      singer.joints = loaded
      assets.push(asset)
      singerFallback.root.setEnabled(false)
      singerModelRoot.setEnabled(true)
      return true
    } catch (error) {
      asset?.dispose()
      if (!disposed && !scene.isDisposed) console.warn('Concert singer asset unavailable; keeping the fallback.', error)
      return false
    }
  }

  if (typeof document !== 'undefined') {
    void crowdProps.load(loadAsset, () => disposed || scene.isDisposed).catch(error => {
      if (!disposed && !scene.isDisposed) console.warn('Concert crowd prop unavailable; keeping the fallback.', error)
    })
  }
  const ready = Promise.all([loadStage(), loadSinger()]).then(([stage, voice]) => ({ stage, singer: voice }))
  function update(now: number, x: number, z: number, isReduced: boolean) {
    if (!enabled || disposed) return false
    // From across the city a listener is a dozen pixels tall behind the houses.
    const far = Math.hypot(x - concertStageAnchor.x, z - concertStageAnchor.z)
    audienceRoot.setEnabled(far < 80)
    if (x < concertStageReach.x0 || x > concertStageReach.x1 || z < concertStageReach.z0 || z > concertStageReach.z1) {
      extras?.hide()
      return false
    }
    reduced = isReduced
    // Up at the stage the show keeps full energy even when the audio is idle or
    // muted; 'idle' only calms a distant stage down.
    const near = far <= concertStageShowRadius
    extras?.update(now, near, reduced)
    const crowdMode = near ? 'show' : mode
    crowdProps.update(now, crowdMode, mode === 'idle', reduced)
    applyConcertPose(singer, leds, beams, audienceParts, fireworks, now, crowdMode, reduced)
    return true
  }
  return {
    root,
    singer,
    ready,
    update,
    setShowMode(next: ConcertMode) { mode = next },
    setEnabled(on: boolean) {
      enabled = on
      if (!on) extras?.hide()
      root.setEnabled(on)
      audienceRoot.setEnabled(on)
      fireworkRoot.setEnabled(on)
    },
    setLite(value: boolean) {
      // Lite quality (slow-device governor) must keep the light system, stage
      // fireworks and animation running; only reduced motion softens them.
      reduced = value
    },
    dispose() {
      disposed = true
      extras?.dispose()
      crowdProps.dispose()
      for (const asset of assets) asset.dispose()
      for (const material of materials) material.dispose()
      audienceRoot.dispose(false, true)
      fireworkRoot.dispose(false, true)
      root.dispose(false, true)
    },
  }
}
