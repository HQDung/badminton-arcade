// The cemetery's six places in 3D: the bridge gate, the altar in the old
// three-bay house, the banana garden, the covered mirror, the mossy stone and
// the water landing. It draws what ./cemeteryHaunt decides and turns a tap or a
// drag on the screen back into touches. Static masonry goes into the city's
// merged blocks; the touchable pieces are built on the first approach, so a
// visitor who never crosses the bridge pays nothing for them.
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import '@babylonjs/core/Meshes/instancedMesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { CreateBoxVertexData } from '@babylonjs/core/Meshes/Builders/boxBuilder'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Color3 } from '@babylonjs/core/Maths/math.color'
import type { Scene } from '@babylonjs/core/scene'
import type { makeGeometry } from './geometry'
import { SEA_Y } from './grandPrix'
import { makeHaunt, mossCols, mossRows, spotThings, type HauntEvent, type SpotId, type ThingId } from './cemeteryHaunt'
import { loadCemeteryModel } from './cemeteryModels'
import { cemeteryPropNames, cemeteryProps, type CemeteryPropName } from './cemeteryParts'
import { poseCloth, poseDrift, poseGlint, poseHand, poseSmoke, poseSwing, turnToward } from './cemeteryStage.hot'
import {
  cemeteryBananaGarden, cemeteryBananas, cemeteryGateX, cemeteryHouse, cemeteryKeeper, cemeteryLand, cemeteryLanding,
  cemeteryMirror, cemeteryMossStone, walkSurfaceY,
} from './walkmap'

type Block = (hex: string, x: number, y: number, z: number, w: number, h: number, d: number, target?: Mesh[]) => void
type Spot = { id: SpotId; x: number; z: number; r: number; eye?: Vector3; look?: Vector3 }

const middle = (low: number, high: number) => (low + high) / 2
const houseX = middle(cemeteryHouse.x0, cemeteryHouse.x1)
const altarZ = -52.85
const floorY = 0.07
const mirrorX = middle(cemeteryMirror.x0, cemeteryMirror.x1)
const mirrorZ = middle(cemeteryMirror.z0, cemeteryMirror.z1)
const stoneX = middle(cemeteryMossStone.x0, cemeteryMossStone.x1)
const stoneZ = middle(cemeteryMossStone.z0, cemeteryMossStone.z1)
const landingZ = middle(cemeteryLanding.z0, cemeteryLanding.z1)
const gardenZ = middle(cemeteryBananaGarden.z0, cemeteryBananaGarden.z1)
const childAt = new Vector3(-101.25, -0.35, landingZ)
const lanternAt = new Vector3(-101.1, -0.25, landingZ + 0.62)

// Standing still inside a place's circle brings the view up close; walking on
// gives the usual camera back. The bridge is played from the usual camera.
export const cemeterySpots: readonly Spot[] = [
  { id: 'bridge', x: cemeteryGateX, z: -13.6, r: 4.6 },
  { id: 'altar', x: houseX, z: -50.3, r: 1.9, eye: new Vector3(houseX, 1.85, -47.7), look: new Vector3(houseX, 1.4, altarZ) },
  { id: 'banana', x: -157.2, z: gardenZ, r: 2.6, eye: new Vector3(-154, 2.0, gardenZ), look: new Vector3(-162, 1.35, gardenZ) },
  { id: 'mirror', x: mirrorX, z: mirrorZ + 2.5, r: 1.9, eye: new Vector3(mirrorX, 1.75, mirrorZ + 3.9), look: new Vector3(mirrorX, 1.65, mirrorZ) },
  { id: 'stone', x: stoneX, z: stoneZ + 2.4, r: 1.9, eye: new Vector3(stoneX, 1.7, stoneZ + 4.8), look: new Vector3(stoneX, 1.15, stoneZ) },
  { id: 'landing', x: -105.4, z: landingZ, r: 2.2, eye: new Vector3(-104.9, 1.9, landingZ), look: new Vector3(-100, -0.45, landingZ) },
]

// Where each thing is touched, and how far around that point counts (metres).
const at = (x: number, y: number, z: number, r: number) => ({ point: new Vector3(x, y, z), r })
const keeperY = walkSurfaceY(cemeteryKeeper.x, cemeteryKeeper.z)
export const cemeteryTargets: Record<ThingId, { point: Vector3; r: number }> = {
  keeper: at(cemeteryKeeper.x, keeperY + 1.1, cemeteryKeeper.z, 0.85),
  'lantern-l': at(cemeteryGateX - 2.2, 2.75, cemeteryLand.z1 + 0.35, 0.6),
  'lantern-r': at(cemeteryGateX + 2.2, 2.75, cemeteryLand.z1 + 0.35, 0.6),
  'gate-post': at(cemeteryGateX - 4, 1.6, cemeteryLand.z1 + 0.4, 0.9),
  'gate-mist': at(cemeteryGateX, 1.5, cemeteryLand.z1 - 1.5, 1.4),
  lamp: at(houseX - 0.94, 1.3, altarZ + 0.16, 0.26),
  incense: at(houseX, 1.25, altarZ + 0.1, 0.26),
  'bowl-l': at(houseX - 0.52, 1.18, altarZ + 0.16, 0.22),
  'bowl-r': at(houseX + 0.52, 1.2, altarZ + 0.16, 0.24),
  photo: at(houseX, 1.8, altarZ - 0.3, 0.42),
  peeker: at(houseX + 1.42, 1.35, altarZ - 0.2, 0.45),
  'bush-l': at(-159.2, 0.5, gardenZ + 1.3, 0.7),
  'bush-r': at(-159.6, 0.5, gardenZ - 1.4, 0.7),
  'trunk-l': at(-163.2, 1.7, gardenZ + 2, 0.7),
  'trunk-r': at(-163.5, 1.7, gardenZ - 2.2, 0.7),
  doll: at(-163.2, 1.1, gardenZ, 0.9),
  cloth: at(mirrorX, 1.6, mirrorZ, 1.25),
  glass: at(mirrorX, 1.3, mirrorZ, 1.25),
  moss: at(stoneX, 1.05, stoneZ + 0.2, 0.9),
  'stone-photo': at(stoneX, 1.62, stoneZ + 0.2, 0.36),
  'seven-incense': at(stoneX, 0.5, stoneZ + 0.5, 0.45),
  'grass-l': at(stoneX + 1.15, 0.4, stoneZ + 0.6, 0.6),
  'grass-r': at(stoneX - 1.15, 0.4, stoneZ + 0.6, 0.6),
  reflection: at(stoneX + 0.34, 0.95, stoneZ + 0.2, 0.34),
  child: at(childAt.x, childAt.y + 0.8, childAt.z, 0.8),
  'water-l': at(-97.4, SEA_Y, landingZ - 2.3, 1.5),
  'water-r': at(-97.4, SEA_Y, landingZ + 2.3, 1.5),
  drift: at(-96, SEA_Y + 0.2, landingZ + 0.9, 1),
}
const dollSteps = [[-171, 0.35], [-167.4, -0.45], [-163.4, 0.2]] as const
const dollBackX = -158.9
const reachFromBridge = 6.5

// Twelve-pixel faces: drawn tiny and sampled without smoothing, so they read
// as blocks like everything else in the club.
const palettes = {
  elder: { z: '#8a877c', g: '#2e2d2b', f: '#94908a', b: '#4b4945', e: '#1c1b1a', w: '#7b7771', m: '#3c3a37' },
  child: { z: '#8a877c', h: '#161514', f: '#a5a199', e: '#161514', m: '#403d3a', b: '#4a4844' },
  watcher: { z: '#05070700', h: '#0a0c0c', f: '#aeb4a8', e: '#000000', w: '#e8ece2', m: '#121212' },
} as const
const faces = {
  elder: ['zzzzzzzzzzzz', 'zggggggggggz', 'zgffffffffgz', 'zffffffffffz', 'zfbbffffbbfz', 'zffeffffeffz', 'zffffffffffz', 'zwffffffffwz', 'zffwffffwffz', 'zfffmmmmfffz', 'zffwffffwffz', 'zzzzzzzzzzzz'],
  child: ['zzzzzzzzzzzz', 'zhhhhhhhhhhz', 'zhffffffffhz', 'zffffffffffz', 'zffeffffeffz', 'zffeffffeffz', 'zffffffffffz', 'zffffffffffz', 'zffffmmffffz', 'zhffffffffhz', 'zbbbffffbbbz', 'zzzzzzzzzzzz'],
  watcher: ['zzhhhhhhhhzz', 'zhhhhhhhhhhz', 'zhhffffffhhz', 'zhffffffffhz', 'hheeeffeeehh', 'hheweffeewhh', 'hheeeffeeehh', 'hhffffffffhh', 'hhffmmmmffhh', 'hhffmmmmffhh', 'zhhffffffhhz', 'zhhhffffhhhz'],
} as const

// Static masonry and planting, poured into the city's merged blocks.
export function buildCemeteryMasonry(block: Block): void {
  // The old three-bay house: plinth, posts, lattice doors, plank walls and a
  // tiled roof whose ridge turns up at both ends.
  const { x0, x1, z0, z1 } = cemeteryHouse
  const width = x1 - x0
  const depth = z1 - z0
  const cz = middle(z0, z1)
  block('#7c796d', houseX, 0.025, cz + 0.5, width + 1.6, 0.05, depth + 1.8)
  for (let i = 0; i < 12; i++) block(i % 2 ? '#7d4a36' : '#8a543d', houseX, 0.05, z1 - 0.35 - i * 0.46, width - 0.5, 0.04, 0.45)
  block('#4a3324', houseX, 2, -53.45, width - 0.4, 4, 0.12)
  for (let i = 0; i < 15; i++) block(i % 2 ? '#553b2a' : '#4a3324', x0 + 0.7 + i * 0.83, 1.95, -53.37, 0.8, 3.8, 0.06)
  block('#4a3324', houseX, 1.9, z0 + 0.1, width, 3.8, 0.2)
  for (const side of [x0 + 0.12, x1 - 0.12]) block('#4d3526', side, 1.9, cz, 0.24, 3.8, depth)
  for (const post of [-6.2, -2.4, 2.4, 6.2]) {
    block('#5f6a66', houseX + post, 0.16, z1 + 0.35, 0.56, 0.32, 0.56)
    block('#5c3a28', houseX + post, 1.85, z1 + 0.35, 0.32, 3.4, 0.32)
  }
  for (const post of [-1.62, 1.62]) block('#5c3a28', houseX + post, 1.95, -52.35, 0.26, 3.8, 0.26)
  for (const side of [-1, 1]) {
    for (let leaf = 0; leaf < 4; leaf++) {
      const px = houseX + side * (2.9 + leaf * 0.93)
      block('#6e4630', px, 1.6, z1 - 0.15, 0.86, 3.05, 0.1)
      block('#2a1c14', px, 2.2, z1 - 0.09, 0.62, 1.4, 0.04)
      for (let bar = 0; bar < 3; bar++) block('#6e4630', px - 0.2 + bar * 0.2, 2.2, z1 - 0.06, 0.05, 1.4, 0.04)
      block('#6e4630', px, 2.2, z1 - 0.06, 0.62, 0.05, 0.04)
    }
  }
  for (let beam = 0; beam < 5; beam++) block('#3a251a', houseX - 5.2 + beam * 2.6, 3.72, cz, 0.18, 0.24, depth)
  block('#241711', houseX, 3.92, cz, width + 0.4, 0.12, depth + 0.4)
  for (let tier = 0; tier < 8; tier++) {
    block(tier % 2 ? '#5c342b' : '#6b3d31', houseX, 3.75 + tier * 0.34, cz + 0.3, width + 2.4 - tier * 0.4, 0.34, depth + 3 - tier * 1.35)
  }
  block('#4a2a24', houseX, 6.5, cz + 0.3, width - 0.2, 0.34, 0.6)
  for (const side of [-1, 1]) {
    block('#4a2a24', houseX + side * (width / 2 + 0.1), 6.75, cz + 0.3, 0.7, 0.4, 0.5)
    block('#4a2a24', houseX + side * (width / 2 + 0.55), 7.1, cz + 0.3, 0.4, 0.45, 0.4)
    block('#5c342b', houseX + side * (width / 2 + 1.3), 4.0, z1 + 1.5, 0.6, 0.3, 0.6)
  }
  // The altar cloth hangs in scallops across the middle bay.
  for (let i = -5; i <= 5; i++) block(i % 2 ? '#a3265a' : '#8f1f4b', houseX + i * 0.3, 3.25 - Math.abs(Math.sin(i * 1.05)) * 0.18, -52.3, 0.29, 0.72, 0.05)

  // A small tiled shelter keeps the rain off the covered mirror.
  for (const side of [-1, 1]) {
    block('#5c3a28', mirrorX + side * 1.45, 1.75, mirrorZ - 0.3, 0.26, 3.5, 0.26)
    block('#4a2a1c', mirrorX + side * 1.15, 0.45, mirrorZ + 0.1, 0.55, 0.9, 0.55)
  }
  for (let i = -3; i <= 3; i++) block(i % 2 ? '#4a3427' : '#553b2a', mirrorX + i * 0.42, 1.75, mirrorZ - 0.45, 0.41, 3.5, 0.08)
  block('#6d6a60', mirrorX, 0.03, mirrorZ + 0.5, 3.8, 0.06, 3)
  for (let tier = 0; tier < 4; tier++) block(tier % 2 ? '#5c342b' : '#6b3d31', mirrorX, 3.55 + tier * 0.24, mirrorZ - 0.1, 4 - tier * 0.7, 0.24, 2.4 - tier * 0.55)

  // The mossy stone stands in long grass with a few old stones behind it.
  block('#33452f', stoneX, 0.03, stoneZ + 0.8, 5.4, 0.05, 5)
  for (const [dx, dz] of [[-2.1, -2.2], [2.2, -2.6], [0.4, -3.6]] as const) {
    block('#5b6461', stoneX + dx, 0.5, stoneZ + dz, 0.8, 1, 0.22)
    block('#5b6461', stoneX + dx, 1.05, stoneZ + dz, 0.56, 0.12, 0.22)
  }
  let seed = 7
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const tuft = (x: number, z: number) => {
    for (let i = 0; i < 4; i++) {
      const high = 0.26 + next() * 0.3
      block(i % 2 ? '#3f6b3f' : '#4a7746', x + (next() - 0.5) * 0.34, high / 2, z + (next() - 0.5) * 0.34, 0.05, high, 0.05)
    }
  }
  for (let i = 0; i < 34; i++) tuft(stoneX + (i % 2 ? 1 : -1) * (1.15 + next() * 1.5), stoneZ - 0.4 + next() * 2.2)

  // Bare earth and undergrowth in the banana garden, the path kept open.
  const garden = cemeteryBananaGarden
  block('#4a4232', middle(garden.x0, garden.x1), 0.03, gardenZ, garden.x1 - garden.x0, 0.03, garden.z1 - garden.z0)
  block('#6b5a42', middle(garden.x0, garden.x1), 0.05, gardenZ, garden.x1 - garden.x0, 0.02, 2.2)
  for (let i = 0; i < 90; i++) tuft(garden.x0 + 0.8 + next() * (garden.x1 - garden.x0 - 2.2), gardenZ + (i % 2 ? 1 : -1) * (1.25 + next() * 3.4))

  // Steps from the landing down into the sea.
  for (let step = 0; step < 7; step++) {
    block(step % 2 ? '#6d6a60' : '#7c796d', -101.45 + step * 0.55, -0.45 - step * 0.3, landingZ, 0.56, 0.3, 3.6)
  }
  for (const side of [-1, 1]) {
    block('#5b6461', -101.2, -0.4, landingZ + side * 2, 1.6, 1.2, 0.4)
    block('#7a837f', -103.9, 0.4, landingZ + side * 2.1, 0.5, 0.8, 0.5)
    block('#7a837f', -103.9, 0.86, landingZ + side * 2.1, 0.62, 0.12, 0.62)
  }
  block('#6d6a60', -103.95, 0.06, landingZ, 0.4, 0.12, 3.8)
  for (let slab = 0; slab < 3; slab++) block(slab % 2 ? '#6d6a60' : '#7c796d', -103.4 + slab * 0.7, 0.04, landingZ, 0.68, 0.06, 3.8)
}

export function makeCemeteryStage(scene: Scene, geometry: ReturnType<typeof makeGeometry>) {
  let listener: ((event: HauntEvent) => void) | undefined
  const haunt = makeHaunt((event) => {
    if (event.type === 'dark') dark = event.on ? 1 : 0
    listener?.(event)
  })
  const { state } = haunt
  let dark = 0
  let root: TransformNode | undefined
  let drawnRev = -1
  let spot: Spot | undefined
  let focused = false
  let stillFor = 0
  let lastX = NaN
  let lastZ = NaN
  let lastAt = 0
  let paused = false
  let turn = 0
  let grip: 'cloth' | 'moss' | undefined
  let gripY = 0
  let gripLift = 0
  const scratch = new Vector3()

  const paint = (hex: string, glow = 0) => geometry.paint(`haunt ${hex} ${glow}`, hex, glow)
  const node = (x: number, y: number, z: number, ry = 0, scale = 1) => {
    const made = new TransformNode('haunt', scene)
    made.position.set(x, y, z)
    made.rotation.y = ry
    made.scaling.setAll(scale)
    made.parent = root!
    return made
  }
  const box = (parent: TransformNode, x: number, y: number, z: number, w: number, h: number, d: number, material: StandardMaterial) => {
    const mesh = geometry.box('haunt block', x, y, z, w, h, d, material)
    mesh.parent = parent
    mesh.isPickable = false
    return mesh
  }
  const pixels = (name: string, width: number, height: number, glow: number, draw: (ctx: ReturnType<DynamicTexture['getContext']>) => void) => {
    const texture = new DynamicTexture(name, { width, height }, scene, false, Texture.NEAREST_SAMPLINGMODE)
    texture.hasAlpha = true
    draw(texture.getContext())
    texture.update()
    const material = geometry.paint(name, '#ffffff')
    material.diffuseTexture = texture
    material.useAlphaFromDiffuseTexture = true
    material.emissiveColor.set(glow, glow, glow)
    return { texture, material }
  }
  const face = (kind: keyof typeof faces, glow: number) => pixels(`haunt face ${kind}`, 12, 12, glow, (ctx) => {
    const palette = palettes[kind] as Record<string, string>
    ctx.clearRect(0, 0, 12, 12)
    for (const [y, line] of faces[kind].entries()) for (let x = 0; x < line.length; x++) {
      ctx.fillStyle = palette[line[x]]
      ctx.fillRect(x, y, 1, 1)
    }
  }).material
  const plane = (parent: TransformNode, x: number, y: number, z: number, width: number, height: number, material: StandardMaterial) => {
    const mesh = CreatePlane('haunt plane', { width, height, sideOrientation: Mesh.DOUBLESIDE }, scene)
    mesh.position.set(x, y, z)
    mesh.material = material
    mesh.parent = parent
    mesh.isPickable = false
    return mesh
  }

  // Every prop holder shows its block fallback until the Forma model arrives.
  const holders = {} as Record<CemeteryPropName, TransformNode[]>
  const sources = new Map<CemeteryPropName, Mesh[]>()
  function fallback(name: CemeteryPropName, parent: TransformNode) {
    let source = sources.get(name)
    if (!source) {
      source = []
      for (const [index, [label, hex]] of Object.entries(cemeteryProps[name].colors).entries()) {
        const merged = new VertexData()
        merged.positions = []; merged.normals = []; merged.indices = []
        for (const [x, y, z, w, h, d, material, rx = 0, rz = 0] of cemeteryProps[name].parts) {
          if (material !== label) continue
          const data = CreateBoxVertexData({ width: w, height: h, depth: d })
          data.transform(Matrix.RotationYawPitchRoll(0, rx * Math.PI / 180, rz * Math.PI / 180).multiply(Matrix.Translation(x, y, z)))
          const base = merged.positions.length / 3
          for (const value of data.positions!) (merged.positions as number[]).push(value)
          for (const value of data.normals!) (merged.normals as number[]).push(value)
          for (const value of data.indices!) (merged.indices as number[]).push(base + value)
        }
        const mesh = new Mesh(`cemetery ${name} source ${index}`, scene)
        merged.applyToMesh(mesh)
        mesh.material = paint(hex, label.includes('glow') ? 0.9 : 0)
        mesh.isVisible = false
        mesh.isPickable = false
        mesh.parent = root!
        source.push(mesh)
      }
      sources.set(name, source)
    }
    for (const mesh of source) {
      const copy = mesh.createInstance(`cemetery ${name}`)
      copy.parent = parent
      copy.isPickable = false
    }
  }
  const prop = (name: CemeteryPropName, holder: TransformNode) => {
    ;(holders[name] ??= []).push(holder)
    fallback(name, holder)
    return holder
  }
  function dress(parent: TransformNode) {
    for (const mesh of parent.getChildMeshes()) {
      mesh.isPickable = false
      const material = mesh.material as { name: string; emissiveColor?: Color3; albedoColor?: Color3 } | null
      if (material?.name.includes('glow') && material.emissiveColor && material.albedoColor) material.emissiveColor.copyFrom(material.albedoColor)
    }
  }
  async function upgrade(name: CemeteryPropName) {
    const model = await loadCemeteryModel(scene, name)
    if (!model || scene.isDisposed) return
    for (const holder of holders[name]) {
      for (const child of holder.getChildren((entry) => entry.name === `cemetery ${name}`)) child.dispose()
      for (const entry of model.instantiateModelsToScene((label) => `${name} ${label}`, false).rootNodes) entry.parent = holder
      dress(holder)
    }
    for (const mesh of sources.get(name) ?? []) mesh.dispose()
    sources.delete(name)
  }

  type Built = ReturnType<typeof build>
  let built: Built | undefined
  function build() {
    const keeper = node(cemeteryKeeper.x, keeperY, cemeteryKeeper.z)
    const straw = paint('#cdb676')
    const keeperParts = [
      box(keeper, 0, 0.7, 0, 0.62, 1.4, 0.42, paint('#3b4a52')), box(keeper, 0, 1.58, 0, 0.32, 0.34, 0.32, paint('#c9a07a')),
      box(keeper, 0, 1.78, 0, 0.8, 0.06, 0.8, straw), box(keeper, 0, 1.86, 0, 0.36, 0.1, 0.36, straw),
      box(keeper, -0.46, 0.88, 0.16, 0.16, 0.22, 0.16, paint('#ffb85c', 1.2)),
    ]
    void loadCemeteryModel(scene, 'gravekeeper').then((model) => {
      if (!model || scene.isDisposed) return
      for (const mesh of keeperParts) mesh.dispose()
      for (const entry of model.instantiateModelsToScene((label) => `gravekeeper ${label}`, false).rootNodes) entry.parent = keeper
      dress(keeper)
    })

    const red = paint('#d8452e', 0.75)
    const gold = paint('#c79a3a', 0.2)
    const lanterns = (['lantern-l', 'lantern-r'] as const).map((id) => {
      const { point } = cemeteryTargets[id]
      const hook = node(point.x, point.y + 0.5, point.z)
      box(hook, 0, -0.1, 0, 0.03, 0.24, 0.03, gold)
      box(hook, 0, -0.5, 0, 0.42, 0.5, 0.42, red)
      box(hook, 0, -0.23, 0, 0.3, 0.06, 0.3, gold)
      box(hook, 0, -0.77, 0, 0.3, 0.06, 0.3, gold)
      box(hook, 0, -0.95, 0, 0.06, 0.3, 0.06, gold)
      return hook
    })

    // Altar: the portrait turns on its own node; the small flames switch.
    const altar = prop('ancestor-altar', node(houseX, floorY, altarZ))
    const portrait = node(houseX, floorY + 1.76, altarZ - 0.28)
    box(portrait, 0, 0, 0, 0.6, 0.76, 0.05, paint('#1c120d'))
    box(portrait, 0, 0, 0.02, 0.54, 0.7, 0.03, paint('#b9862f', 0.08))
    box(portrait, 0, -0.06, -0.035, 0.05, 0.24, 0.02, paint('#22150e'))
    const elder = plane(portrait, 0, 0, 0.045, 0.44, 0.6, face('elder', 0.16))
    const youth = plane(portrait, 0, 0, 0.045, 0.44, 0.6, face('child', 0.2))
    const flame = box(altar, -0.94, 1.37, 0.16, 0.05, 0.12, 0.05, paint('#fff0b0', 1))
    const stick = box(altar, 0, 1.36, 0.1, 0.018, 0.34, 0.018, paint('#8a2440'))
    const ember = box(altar, 0, 1.54, 0.1, 0.03, 0.03, 0.03, paint('#ff7a2e', 1))
    const wood = paint('#7a4526')
    const standing = [-0.03, 0.04].map((dx) => { const mesh = box(altar, 0.52 + dx, 1.36, 0.16, 0.02, 0.3, 0.02, wood); mesh.rotation.z = dx * 3; return mesh })
    const fallen = [0, 0.05].map((dz) => { const mesh = box(altar, 0.72, 1.07, 0.3 + dz, 0.3, 0.02, 0.02, wood); mesh.rotation.y = dz * 8; return mesh })
    const smokeMaterial = geometry.paint('haunt smoke', '#d9dcd2', 0.6)
    smokeMaterial.disableLighting = true
    const smoke = Array.from({ length: 5 }, () => box(root!, 0, 0, 0, 0.07, 0.07, 0.07, smokeMaterial))
    const peeker = prop('paper-doll', node(houseX + 1.55, floorY + 0.1, altarZ - 0.25, -0.12, 0.86))

    const doll = prop('paper-doll', node(0, 0, 0, Math.PI / 2))
    for (const [index, tree] of cemeteryBananas.entries()) prop('banana-tree', node(tree.x, 0, tree.z, index * 1.13, tree.h))

    // Mirror: the shape in the glass is the visitor's own back, or two palms
    // pressed from the inside; the cloth hangs in front of both.
    const mirror = prop('veiled-mirror', node(mirrorX, 0.06, mirrorZ))
    const back = node(mirrorX, 0.48, mirrorZ + 0.06, 0, 0.92)
    const coat = paint('#33505a', 0.1)
    const hair = paint('#0c0a0a')
    box(back, 0, 1, 0, 0.72, 0.8, 0.03, coat)
    box(back, 0, 0.45, 0, 0.84, 0.5, 0.03, coat)
    for (const side of [-1, 1]) box(back, side * 0.44, 0.9, 0, 0.17, 0.8, 0.03, coat)
    box(back, 0, 1.68, 0.005, 0.62, 0.66, 0.03, hair)
    for (let i = 0; i < 6; i++) box(back, -0.26 + i * 0.104, 1.22 - (i % 3) * 0.07, 0.015, 0.1, 0.5 + (i % 3) * 0.12, 0.02, hair)
    const palms = node(mirrorX, 0, mirrorZ + 0.06)
    const print = paint('#dfe8dc', 0.5)
    for (const side of [-1, 1]) {
      box(palms, side * 0.25, 1.68, 0, 0.15, 0.15, 0.01, print)
      for (let i = 0; i < 4; i++) box(palms, side * 0.25 - 0.06 + i * 0.04, 1.8 + (i % 3 ? 0.02 : 0), 0, 0.03, 0.11, 0.01, print)
      box(palms, side * 0.15, 1.68, 0, 0.05, 0.05, 0.01, print)
    }
    const clothTop = 3.13
    const cloth = Array.from({ length: 9 }, (_, i) => box(root!, mirrorX - 0.71 + i * 0.178, 0, mirrorZ + 0.17 + (i % 2) * 0.05, 0.178, 1, 0.06, paint(i % 2 ? '#a3265a' : '#c42f68')))
    box(mirror, 0, clothTop - 0.06, 0.18, 1.66, 0.1, 0.16, paint('#8f1f4b'))

    prop('moss-stele', node(stoneX, 0.04, stoneZ))
    const stone = node(stoneX, 0.04, stoneZ)
    const stonePhoto = plane(stone, 0, 1.62, 0.2, 0.38, 0.5, face('child', 0.14))
    const behind = plane(stone, 0.34, 0.95, 0.2, 0.52, 0.56, face('watcher', 0.3))
    const moss = pixels('haunt moss', mossCols, mossRows, 0.02, () => {})
    const mossPlane = plane(stone, 0, 1.05, 0.215, 1.3, 1.84, moss.material)
    // See-through planes this close together need their order spelled out.
    for (const [order, mesh] of [stonePhoto, behind, mossPlane].entries()) mesh.alphaIndex = order

    const child = prop('lantern-child', node(childAt.x, childAt.y, childAt.z, Math.PI / 2, 0.95))
    const lantern = prop('drift-lantern', node(lanternAt.x, lanternAt.y, lanternAt.z, 0, 1.25))
    const hand = prop('water-hand', node(0, SEA_Y - 3, 0, -Math.PI / 2, 2.1))

    const prowler = node(0, 0, 0)
    fallback('lantern-child', prowler)
    void loadCemeteryModel(scene, 'restless-ghost').then((model) => {
      if (!model || scene.isDisposed) return
      for (const entry of prowler.getChildren()) entry.dispose()
      for (const entry of model.instantiateModelsToScene((label) => `prowler ${label}`, false).rootNodes) entry.parent = prowler
      dress(prowler)
    })
    for (const name of cemeteryPropNames) void upgrade(name)

    const glintMaterial = geometry.paint('haunt glint', '#ffffff', 1)
    glintMaterial.disableLighting = true
    const glint = box(root!, 0, 0, 0, 0.055, 0.055, 0.055, glintMaterial)
    glint.renderingGroupId = 1
    return {
      keeper, lanterns, portrait, elder, youth, flame, stick, ember, standing, fallen, smoke, peeker, doll, back, palms,
      cloth, clothTop, behind, moss: moss.texture, mossPlane, child, lantern, hand, prowler, glint,
    }
  }

  // The discrete part of the state: only redrawn when something changed.
  function draw(parts: Built) {
    drawnRev = state.rev
    parts.keeper.setEnabled(!state.keeperGone)
    parts.flame.setEnabled(state.lamp)
    parts.stick.setEnabled(state.incense)
    parts.ember.setEnabled(state.incense)
    for (const mesh of parts.standing) mesh.setEnabled(!state.chopstick)
    for (const mesh of parts.fallen) mesh.setEnabled(state.chopstick)
    parts.elder.setEnabled(state.photo !== 'child')
    parts.youth.setEnabled(state.photo === 'child')
    parts.peeker.setEnabled(haunt.offers('peeker'))
    parts.doll.setEnabled(state.dollBack || state.doll >= 0)
    if (state.dollBack) {
      parts.doll.position.set(dollBackX, 0.05, gardenZ)
      parts.doll.rotation.y = -Math.PI / 2
    } else if (state.doll >= 0) {
      const [x, dz] = dollSteps[state.doll]
      parts.doll.position.set(x, 0.05, gardenZ + dz)
      parts.doll.rotation.y = Math.PI / 2
    }
    cemeteryTargets.doll.point.set(parts.doll.position.x, 1.15, parts.doll.position.z)
    parts.back.setEnabled(!state.hands)
    parts.palms.setEnabled(state.hands)
    parts.behind.setEnabled(state.behind)
    const mossy = haunt.offers('moss')
    parts.mossPlane.setEnabled(mossy)
    if (mossy) {
      const ctx = parts.moss.getContext()
      ctx.clearRect(0, 0, mossCols, mossRows)
      for (let i = 0; i < state.moss.length; i++) {
        if (!state.moss[i]) continue
        ctx.fillStyle = ['#273f25', '#2f4a2b', '#20341f', '#385731', '#263c24'][(i * 7 + (i >> 2)) % 5]
        ctx.fillRect(i % mossCols, Math.floor(i / mossCols), 1, 1)
      }
      parts.moss.update()
    }
    parts.child.setEnabled(state.child)
    parts.hand.setEnabled(state.hand !== '')
    if (state.hand) {
      const { point } = cemeteryTargets[state.hand === 'l' ? 'water-l' : 'water-r']
      parts.hand.position.x = point.x
      parts.hand.position.z = point.z
    }
  }

  // Screen position (0..1) of a point, or undefined behind the eye.
  function project(point: Vector3) {
    const camera = scene.activeCamera
    if (!camera) return undefined
    Vector3.TransformCoordinatesToRef(point, camera.getViewMatrix(), scratch)
    if (scratch.z > -0.1) return undefined
    const depth = -scratch.z
    Vector3.TransformCoordinatesToRef(scratch, camera.getProjectionMatrix(), scratch)
    const aspect = scene.getEngine().getAspectRatio(camera)
    return { x: (scratch.x + 1) / 2, y: (1 - scratch.y) / 2, high: 1 / (2 * Math.tan(camera.fov / 2) * depth), aspect }
  }
  const things = (): readonly ThingId[] => {
    if (!spot) return []
    if (spot.id !== 'bridge' && !focused) return []
    return (spotThings[spot.id] as readonly ThingId[]).filter((id) => haunt.offers(id)
      && (spot!.id !== 'bridge' || Math.hypot(cemeteryTargets[id].point.x - lastX, cemeteryTargets[id].point.z - lastZ) <= reachFromBridge))
  }
  function hit(nx: number, ny: number): ThingId | undefined {
    let best: ThingId | undefined
    let bestAt = 1
    for (const id of things()) {
      const { point, r } = cemeteryTargets[id]
      const seen = project(point)
      if (!seen) continue
      const away = Math.hypot((nx - seen.x) * seen.aspect, ny - seen.y) / (r * seen.high)
      if (away < bestAt) { bestAt = away; best = id }
    }
    return best
  }
  function rub(nx: number, ny: number) {
    const middleAt = project(cemeteryTargets.moss.point)
    if (!middleAt) return
    const column = Math.floor(((nx - middleAt.x) * middleAt.aspect / (1.3 * middleAt.high) + 0.5) * mossCols)
    const line = Math.floor(((ny - middleAt.y) / (1.84 * middleAt.high) + 0.5) * mossRows)
    haunt.wipeMoss(column, line)
  }

  return {
    haunt,
    get dark() { return dark },
    // The close view of the place the visitor stands in, once they stop there.
    get focus() { return focused && spot?.eye && spot.look ? spot : undefined },
    setListener(next: ((event: HauntEvent) => void) | undefined) { listener = next },
    setOptions(options: { soft: boolean; paused: boolean }) { haunt.setSoft(options.soft); paused = options.paused },
    tap(nx: number, ny: number): boolean {
      const id = hit(nx, ny)
      if (!id) return false
      haunt.touch(id)
      return true
    },
    // The single action button: works through the things in reach in turn.
    offer(): ThingId | undefined {
      const list = haunt.busy ? [] : things()
      return list.length ? list[turn % list.length] : undefined
    },
    act() {
      const id = this.offer()
      if (id && haunt.touch(id)) turn++
    },
    grab(nx: number, ny: number): boolean {
      const id = haunt.busy ? undefined : hit(nx, ny)
      grip = id === 'moss' ? 'moss' : id === 'cloth' || id === 'glass' ? 'cloth' : undefined
      gripY = ny
      gripLift = state.cloth
      return grip !== undefined
    },
    drag(nx: number, ny: number) {
      if (grip === 'cloth') haunt.liftCloth(gripLift + (gripY - ny) / 0.36)
      else if (grip === 'moss') rub(nx, ny)
    },
    release() {
      if (grip === 'cloth') haunt.dropCloth()
      grip = undefined
    },
    // `near` is false when the island is out of sight; `still` calms the idle motion.
    animate(now: number, x: number, z: number, near: boolean, still: boolean) {
      const dt = Math.min(0.1, Math.max(0, (now - lastAt) / 1000))
      lastAt = now
      haunt.tick(now, x, z, paused)
      if (!near) {
        if (root?.isEnabled()) root.setEnabled(false)
        focused = false
        spot = undefined
        return
      }
      if (!root) { root = new TransformNode('cemetery stage', scene); built = build() }
      if (!root.isEnabled()) root.setEnabled(true)
      const moved = Math.hypot(x - lastX, z - lastZ)
      lastX = x
      lastZ = z
      stillFor = moved < 0.004 ? stillFor + dt : 0
      let here: Spot | undefined
      for (const place of cemeterySpots) if (Math.hypot(x - place.x, z - place.z) <= place.r) here = place
      if (here?.id !== spot?.id) {
        if (spot && !haunt.busy) haunt.rest(spot.id)
        spot = here
        turn = 0
      }
      // Scripts finish before the view lets go, but walking always wins.
      focused = !!spot?.eye && (stillFor > 0.3 || (focused && moved < 0.004))
      const parts = built!
      if (drawnRev !== state.rev) draw(parts)
      const t = still ? 0 : now / 1000
      poseCloth(parts.cloth, parts.clothTop, 2.9, state.cloth, t)
      poseSmoke(parts.smoke, houseX, floorY + 1.6, altarZ + 0.1, t, state.incense)
      for (let i = 0; i < parts.lanterns.length; i++) poseSwing(parts.lanterns[i], t, i * 1.7, haunt.busy && spot?.id === 'bridge' ? 0.3 : 0.06)
      turnToward(parts.portrait, state.photo === 'wall' ? Math.PI : 0, dt)
      poseDrift(parts.lantern, lanternAt.x, lanternAt.y, lanternAt.z, SEA_Y, Math.max(0, state.drift), t)
      cemeteryTargets.drift.point.copyFrom(parts.lantern.position)
      if (state.hand) poseHand(parts.hand, SEA_Y, 2.1, (now - state.handAt) / 1000, 1.5)
      // The thing on the radar has a body, seen only while it is still far off.
      const far = Math.hypot(state.blipX, state.blipZ)
      const prowling = state.blip && far > 4 && !focused && z < cemeteryLand.z1
      if (prowling !== parts.prowler.isEnabled()) parts.prowler.setEnabled(prowling)
      if (prowling) {
        parts.prowler.position.set(x + state.blipX, 0.1, z + state.blipZ)
        parts.prowler.rotation.y = Math.atan2(-state.blipX, -state.blipZ)
      }
      const list = haunt.busy ? undefined : spot
      parts.glint.setEnabled(!!list)
      if (list) {
        const ids = spotThings[list.id] as readonly ThingId[]
        const id = ids[Math.floor((now / 1000) * 0.55) % ids.length]
        const { point, r } = cemeteryTargets[id]
        if (haunt.offers(id)) {
          parts.glint.position.copyFrom(point)
          parts.glint.position.y += r * 0.35
          poseGlint(parts.glint, now / 1000)
        } else parts.glint.visibility = 0
      }
    },
  }
}
export type CemeteryStage = ReturnType<typeof makeCemeteryStage>
