import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase'
import type { Material } from '@babylonjs/core/Materials/material'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { SubMesh } from '@babylonjs/core/Meshes/subMesh'
import type { GlowLayer } from '@babylonjs/core/Layers/glowLayer'
import { Color4 } from '@babylonjs/core/Maths/math.color'
import type { Scene } from '@babylonjs/core/scene'
import { cutScenery, sameCells } from './meshCells'
import { setMeshExcluded } from './activeCandidates'
import { blockBounds, boxStride, clusterThings, groupBlocks } from './sceneObjects'
import { hidesAny, pickFading, placeThings, seeThrough, slots, stepSeeThrough, touchesHidden } from './seeThrough.hot'

const uniforms = Array.from({ length: slots }, (_, i) => [`seeSides${i}`, `seeSpan${i}`])
const names = uniforms.flat()

// Most of the scene is merged by material, so a thing cannot fade by itself.
// Instead every mesh leaves out the things in the way, and a second drawing of
// the same mesh, its ghost, draws only those, blended.
class SeeThrough extends MaterialPluginBase {
  constructor(material: Material, private readonly ghost: boolean) {
    super(material, 'SeeThrough', 210)
    this._enable(true)
  }

  getClassName() {
    return 'SeeThrough'
  }

  getUniforms() {
    return {
      ubo: [{ name: 'seeMode', size: 3, type: 'vec3' }, { name: 'seeLow', size: 3, type: 'vec3' }, { name: 'seeHigh', size: 3, type: 'vec3' }, ...names.map((name) => ({ name, size: 4, type: 'vec4' }))],
      fragment: `uniform vec3 seeMode;\nuniform vec3 seeLow;\nuniform vec3 seeHigh;\n${names.map((name) => `uniform vec4 ${name};`).join('\n')}`,
    }
  }

  bindForSubMesh(buffer: UniformBuffer) {
    const { sides, spans, count } = seeThrough
    // Slots in use, whether this drawing is the ghost, and the walker's feet. Both
    // drawings must share one shader: Babylon caches it for equal materials.
    buffer.updateFloat3('seeMode', count, this.ghost ? 1 : 0, seeThrough.feet)
    const { low, high } = seeThrough
    buffer.updateFloat3('seeLow', low[0], low[1], low[2])
    buffer.updateFloat3('seeHigh', high[0], high[1], high[2])
    for (let i = 0; i < count; i++) {
      const at = i * 4
      buffer.updateFloat4(uniforms[i][0], sides[at], sides[at + 1], sides[at + 2], sides[at + 3])
      buffer.updateFloat4(uniforms[i][1], spans[at], spans[at + 1], spans[at + 2], 0)
    }
  }

  getCustomCode(stage: string): Record<string, string> | null {
    if (stage !== 'fragment') return null
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: `
// Which way a face looks is only known where light falls on it.
#ifdef NORMAL
#define SEE_UP vNormalW.y
#else
#define SEE_UP 0.0
#endif
float seeOpacity(vec3 at, float slot, vec4 sides, vec4 span) {
  // The room round it covers rounding at the edges, which would leave specks.
  // Paving and lawn inside the outline stay: low faces that look up are ground.
  bool within = slot < seeMode.x && all(greaterThan(at.xz, sides.xy - 0.06)) && all(lessThan(at.xz, sides.zw + 0.06))
    && at.y > span.x - 0.06 && at.y < span.y + 0.06
    && !(SEE_UP > 0.7 && at.y < seeMode.z + 0.35);
  return within ? span.z : 1.0;
}`,
      CUSTOM_FRAGMENT_MAIN_BEGIN: `
float seeAlpha = 1.0;
// Most of the picture lies outside everything that fades, and is done here.
if (seeMode.x > 0.0 && all(greaterThan(vPositionW, seeLow)) && all(lessThan(vPositionW, seeHigh))) {
${uniforms.map(([sides, span], i) => `${i % 8 ? '' : `if (seeMode.x > ${i}.0) {\n`}  seeAlpha = min(seeAlpha, seeOpacity(vPositionW, ${i}.0, ${sides}, ${span}));${i % 8 === 7 ? '\n}' : ''}`).join('\n')}
}
if ((seeAlpha < 1.0) != (seeMode.y > 0.5)) discard;`,
      CUSTOM_FRAGMENT_BEFORE_FOG: `if (seeMode.y > 0.5) ${this._material instanceof PBRMaterial ? 'finalColor' : 'color'}.a = seeAlpha;`,
    }
  }
}

// Materials with shader work of their own say here how to make their twin, or
// that they have none and simply go, as a beam of light does.
const ghostMakers = new WeakMap<Material, () => Material | undefined>()
export function setGhostMaker(material: Material, make: () => Material | undefined) {
  ghostMakers.set(material, make)
}

// A twin that looks the same. Colours are shared, not copied, so the ghost
// follows the evening light too.
function twin(source: Material): Material | undefined {
  const make = ghostMakers.get(source)
  if (make) return make()
  const name = `${source.name} see-through`
  if (source instanceof StandardMaterial) {
    const made = new StandardMaterial(name, source.getScene())
    made.diffuseColor = source.diffuseColor
    made.emissiveColor = source.emissiveColor
    made.ambientColor = source.ambientColor
    made.specularColor = source.specularColor
    made.diffuseTexture = source.diffuseTexture
    made.emissiveTexture = source.emissiveTexture
    made.disableLighting = source.disableLighting
    return made
  }
  if (source instanceof PBRMaterial) {
    const made = new PBRMaterial(name, source.getScene())
    made.albedoColor = source.albedoColor
    made.albedoTexture = source.albedoTexture
    made.emissiveColor = source.emissiveColor
    made.emissiveIntensity = source.emissiveIntensity
    made.metallic = source.metallic
    made.roughness = source.roughness
    return made
  }
}

// Scenery laid out anew round the walker brings its copies and the outline of each.
type Layout = { mesh: Mesh; copies: Float32Array; things: Float32Array<ArrayBuffer> }
type Adopted = { mesh: AbstractMesh; ghost?: Mesh; layout?: Layout }
type Source = { meshes: AbstractMesh[]; things: Float32Array<ArrayBuffer> }
type Glow = { mesh: Mesh; layer: GlowLayer; colorOf: (mesh: Mesh, result: Color4) => void; color: Color4; dimmed?: ShaderMaterial }
type System = { glows: Glow[]; adopted: Adopted[]; sources: Source[]; ghosts: Map<Material, Material | undefined>; stale: boolean; layouts: Layout[]; warmed: Set<string>; near?: { x: number; z: number } }
const systems = new WeakMap<Scene, System>()

export function setThings(things: Float32Array<ArrayBuffer>, alone: Float32Array<ArrayBuffer> = new Float32Array(0)) {
  // `hit` is looked up by cluster number, which is a place in the full list.
  const count = things.length / boxStride
  const made = clusterThings(things)
  const more = alone.length / boxStride
  if (!more) return placeThings(made, new Uint8Array(count))
  // These fade one by one, however close they stand: a wood would go as a whole.
  const join = (a: Int32Array, from: number) => Int32Array.from([...a, ...Array.from({ length: more }, (_, i) => from + i)])
  placeThings({
    things: Float32Array.from([...made.things, ...alone]), cluster: join(made.cluster, count), first: join(made.first, made.links.length + 1), links: join(made.links, count),
  }, new Uint8Array(count + more))
}

// Plants in a land too large to draw whole are laid out again as the walker goes,
// only those nearby. They join here, and `layAround` follows every new layout.
export function adoptLayouts(scene: Scene, layouts: Layout[]) {
  const system = systems.get(scene)
  if (!system) return
  for (const layout of layouts) {
    const material = layout.mesh.material!
    if (!material.pluginManager?.getPlugin('SeeThrough')) new SeeThrough(material, false)
    system.adopted.push({ mesh: layout.mesh, layout })
    system.layouts.push(layout)
  }
}
// `near` also leaves out whatever stands far from there; without it the list is
// the whole city again.
export function layAround(scene: Scene, near?: { x: number; z: number }) {
  const system = systems.get(scene)
  if (!system) return
  system.near = near
  system.stale = true
  for (const { layout, ghost } of system.adopted) if (layout && ghost) copyLayout(layout, ghost)
}
// The twins of scenery laid out anew, and one for each unique shader look of the standing scenery
// whose name starts so, made ahead of the first time one is needed.
export function layoutGhosts(scene: Scene, start: string) {
  const system = systems.get(scene)
  if (!system) return []
  const looks = new Set<string>()
  return system.adopted.flatMap((item) => {
    if (!item.layout) {
      if (!item.mesh.name.startsWith(start) || !(item.mesh instanceof Mesh)) return []
      const kind = lookOf(item.mesh)
      if (looks.has(kind)) return []
      looks.add(kind)
    }
    if (!item.ghost) {
      item.ghost = makeGhost(system, item.mesh, item.layout)
      if (item.ghost) {
        item.ghost.setEnabled(false)
        setMeshExcluded(scene, item.ghost, true)
      }
    }
    return item.ghost ?? []
  })
}
// Building a shader halts the game, and a blended thing needs two. Called when there is
// time for it, one after the other, so that none is left for the moment the walker
// first steps behind something. Looks that share a shader are built once.
const lookOf = (mesh: Mesh) => {
  const { material } = mesh
  const maps = material instanceof StandardMaterial ? [!!material.diffuseTexture, !!material.emissiveTexture, material.disableLighting]
    : material instanceof PBRMaterial ? [!!material.albedoTexture] : [material!.uniqueId]
  return [material!.getClassName(), ...maps, material!.fogEnabled, mesh.receiveShadows, mesh.hasThinInstances, mesh.hasVertexAlpha, ...mesh.getVerticesDataKinds()].join()
}
// Where the device cannot compile beside the game, each shader built ahead halts a
// frame, so while the walker is on the move they come far apart.
const justWalked = 250, longestWait = 1000
let walkedAt = -Infinity
export function noteWalking(now: number) { walkedAt = now }
export async function waitForQuiet(parallel: boolean) {
  if (parallel) return
  const asked = performance.now()
  while (performance.now() - walkedAt < justWalked && performance.now() - asked < longestWait) await new Promise((resolve) => setTimeout(resolve, 50))
}
export async function warmShaders(scene: Scene, meshes: readonly Mesh[], done = new Set<string>(), look = lookOf) {
  for (const mesh of meshes) {
    const { material } = mesh
    if (!material || !mesh.getTotalVertices()) continue
    const kind = look(mesh)
    if (done.has(kind)) continue
    done.add(kind)
    if (scene.isDisposed || mesh.isDisposed()) return
    await buildShader(mesh, material, true)
    // See-through things are drawn once more, for depth alone, by a shader of its own.
    if (material.needDepthPrePass) await buildShader(mesh, material, false)
  }
}
// Babylon's own way to do this tries again later on, when colour is written once more,
// and so may never get to the shader for depth alone.
async function buildShader(mesh: Mesh, material: Material, colored: boolean) {
  const engine = mesh.getEngine()
  await waitForQuiet(!!engine.getCaps().parallelShaderCompile)
  for (let tries = 0; tries < 300 && !mesh.isDisposed(); tries++) {
    const before = engine.getColorWrite()
    engine.setColorWrite(colored)
    const ready = material.isReadyForSubMesh(mesh, new SubMesh(0, 0, 0, 0, 0, mesh, undefined, false, false), mesh.hasThinInstances)
    engine.setColorWrite(before)
    // Each has a frame to itself.
    await new Promise((resolve) => setTimeout(resolve, 16))
    if (ready) return
  }
}
export async function warmGhosts(scene: Scene) {
  const system = systems.get(scene)
  if (!system) return
  await warmShaders(scene, layoutGhosts(scene, ''), system.warmed)
  for (const glow of system.glows) if (!glow.dimmed && !scene.isDisposed) await dimmedOf(glow).forceCompilationAsync(glow.mesh)
}
// Copies are laid out inside a geometry, so a ghost with a list of its own needs its own geometry.
// The corners themselves stay shared.
function shareShape(from: Mesh, to: Mesh) {
  for (const kind of from.getVerticesDataKinds()) {
    const buffer = from.getVertexBuffer(kind)
    if (buffer && !buffer.getIsInstanced()) to.setVerticesBuffer(buffer, false)
  }
  to.setIndices(from.getIndices()!, from.getTotalVertices())
}
// Of a wood only the plants that fade are drawn a second time. The ghost has a list of its own for them.
const picks = new WeakMap<Mesh, Float32Array>()
function copyLayout({ mesh, copies }: Layout, ghost: Mesh) {
  let own = picks.get(ghost)
  if (!own) {
    // Full at first, so that its shaders can be built ahead.
    picks.set(ghost, own = copies.slice())
    ghost.thinInstanceSetBuffer('matrix', own, 16, false)
    ghost.thinInstanceCount = mesh.thinInstanceCount
  }
  if (!seeThrough.count) return
  ghost.thinInstanceCount = pickFading(copies, mesh.thinInstanceCount, own)
  ghost.thinInstanceBufferUpdated('matrix')
}

// Hands static scenery over to the effect, before it is first drawn. Does
// nothing in scenes without a walker to look for, such as the match court.
export function adoptThings(scene: Scene, meshes: AbstractMesh[], things = groupBlocks(blockBounds(meshes))) {
  const system = systems.get(scene)
  if (!system) return
  for (const mesh of meshes) {
    const material = mesh.material
    if (!material) continue
    if (!material.pluginManager?.getPlugin('SeeThrough')) new SeeThrough(material, false)
    // Freshly loaded meshes do not know their place in the world yet.
    mesh.computeWorldMatrix(true)
    if (mesh instanceof Mesh) cutScenery(mesh)
    system.adopted.push({ mesh })
  }
  system.sources.push({ meshes, things })
  refreshThings(scene)
}

// Before scenery is taken away for good, or the effect would hold on to all of it.
export function forgetThings(scene: Scene, meshes: readonly AbstractMesh[]) {
  const system = systems.get(scene)
  if (!system) return
  const gone = new Set(meshes)
  for (const { mesh, ghost } of system.adopted) if (ghost && gone.has(mesh)) ghost.dispose()
  system.adopted = system.adopted.filter(({ mesh }) => !gone.has(mesh))
  system.sources = system.sources.filter((source) => !source.meshes.every((mesh) => gone.has(mesh)))
  for (const mesh of gone) {
    const { material } = mesh
    if (!material || material.getBindedMeshes().some((other) => !gone.has(other as AbstractMesh))) continue
    system.ghosts.get(material)?.dispose()
    system.ghosts.delete(material)
  }
  system.stale = true
}

// Call after scenery was swapped for a loaded model, or taken away. The list is
// put together once at the next frame, however many pieces arrived.
export function refreshThings(scene: Scene) {
  const system = systems.get(scene)
  if (system) system.stale = true
}

function gatherThings(system: System) {
  system.stale = false
  const live = system.sources.filter(({ meshes }) => meshes.some((mesh) => !mesh.isDisposed() && mesh.isEnabled()))
  const { near } = system
  if (near) {
    const reach = 60
    const close = live.flatMap(({ things }) => Array.from({ length: things.length / boxStride }, (_, i) => things.subarray(i * boxStride, (i + 1) * boxStride)))
      .filter((box) => box[0] < near.x + reach && box[3] > near.x - reach && box[2] < near.z + reach && box[5] > near.z - reach)
    return setThings(Float32Array.from(close.flatMap((box) => [...box])), Float32Array.from(system.layouts.flatMap(({ things }) => [...things])))
  }
  const all = new Float32Array(live.reduce((total, { things }) => total + things.length, 0))
  let at = 0
  for (const { things } of live) {
    all.set(things, at)
    at += things.length
  }
  setThings(all)
}

function makeGhost(system: System, mesh: AbstractMesh, layout?: Layout): Mesh | undefined {
  const source = mesh.material
  if (!source || !mesh.geometry) return
  if (!system.ghosts.has(source)) {
    const made = twin(source)
    if (made) {
      made.backFaceCulling = source.backFaceCulling
      made.sideOrientation = source.sideOrientation
      // Just under 1 puts it in the blended pass; the shader sets the real opacity.
      made.alpha = 0.999
      // Only the nearest face shows, so no inner walls shine through.
      made.needDepthPrePass = true
      new SeeThrough(made, true)
    }
    system.ghosts.set(source, made)
  }
  const material = system.ghosts.get(source)
  if (!material) return
  const ghost = new Mesh(`${mesh.name} see-through`, mesh.getScene())
  if (layout) shareShape(mesh as Mesh, ghost)
  else mesh.geometry.applyToMesh(ghost)
  ghost.material = material
  if (layout) copyLayout(layout, ghost)
  else if (mesh.hasThinInstances) {
    const copies = (mesh as Mesh).thinInstanceGetWorldMatrices()
    const data = new Float32Array(copies.length * 16)
    copies.forEach((copy, i) => copy.copyToArray(data, i * 16))
    ghost.thinInstanceSetBuffer('matrix', data, 16, true)
  }
  ghost.sideOrientation = (mesh instanceof InstancedMesh ? mesh.sourceMesh : mesh as Mesh).sideOrientation
  ghost.isPickable = false
  ghost.receiveShadows = mesh.receiveShadows
  ghost.layerMask = mesh.layerMask
  // Blended meshes are drawn far to near by their centre. Ghosts go last, or the
  // walker's own soft shadow would be lost behind them: see `step`.
  ghost.alwaysSelectAsActiveMesh = true
  ghost.freezeWorldMatrix(mesh.computeWorldMatrix(true).clone())
  // Only the cells that hold something fading are drawn a second time.
  if (mesh instanceof Mesh && !mesh.hasThinInstances) sameCells(mesh, ghost, touchesHidden)
  return ghost
}

// The glow layer draws with a shader of its own, so a lamp that fades would leave
// its full glow behind. While something fades, these meshes glow through this one.
const glowVertex = `precision highp float;
attribute vec3 position;
uniform mat4 world;
uniform mat4 viewProjection;
varying vec3 at;
void main() {
  vec4 place = world * vec4(position, 1.0);
  at = place.xyz;
  gl_Position = viewProjection * place;
}`
const glowFragment = `precision highp float;
varying vec3 at;
uniform vec4 glow;
uniform float count;
uniform vec4 sides[${slots}];
uniform vec4 spans[${slots}];
void main() {
  float alpha = 1.0;
  for (int i = 0; i < ${slots}; i++) {
    if (float(i) >= count) break;
    if (all(greaterThan(at.xz, sides[i].xy - 0.06)) && all(lessThan(at.xz, sides[i].zw + 0.06))
      && at.y > spans[i].x - 0.06 && at.y < spans[i].y + 0.06) alpha = min(alpha, spans[i].z);
  }
  gl_FragColor = vec4(glow.rgb * alpha, glow.a);
}`

export function dimGlow(scene: Scene, layer: GlowLayer, meshes: Mesh[], colorOf: Glow['colorOf']) {
  const system = systems.get(scene)
  if (system) for (const mesh of meshes) system.glows.push({ mesh, layer, colorOf, color: new Color4() })
}

function dimmedOf(glow: Glow) {
  return glow.dimmed ??= new ShaderMaterial('dimmed glow', glow.mesh.getScene(), { vertexSource: glowVertex, fragmentSource: glowFragment }, {
    attributes: ['position'],
    uniforms: ['world', 'viewProjection', 'glow', 'count', 'sides', 'spans'],
  })
}

function stepGlow(glow: Glow) {
  const on = seeThrough.count > 0
  if (!on) {
    if (glow.dimmed) glow.layer.setMaterialForRendering(glow.mesh, undefined)
    return
  }
  const { sides, spans } = seeThrough
  const dimmed = dimmedOf(glow)
  glow.colorOf(glow.mesh, glow.color)
  dimmed.backFaceCulling = glow.mesh.material?.backFaceCulling ?? true
  dimmed.sideOrientation = glow.mesh.material?.sideOrientation ?? null
  dimmed.setColor4('glow', glow.color)
  dimmed.setFloat('count', seeThrough.count)
  // Kept by reference; the engine takes typed arrays here as well.
  dimmed.setArray4('sides', sides as unknown as number[])
  dimmed.setArray4('spans', spans as unknown as number[])
  glow.layer.setMaterialForRendering(glow.mesh, dimmed)
}

export function makeSeeThrough(scene: Scene) {
  const system: System = { glows: [], adopted: [], sources: [], ghosts: new Map(), stale: false, layouts: [], warmed: new Set() }
  systems.set(scene, system)
  seeThrough.count = 0
  setThings(new Float32Array(0))

  return {
    step(eye: { x: number; y: number; z: number }, feet: { x: number; y: number; z: number }, on: boolean, dt: number) {
      if (on && system.stale) gatherThings(system)
      const changed = stepSeeThrough(eye.x, eye.y, eye.z, feet.x, feet.y, feet.z, on, dt)
      if (!changed && !seeThrough.count) return false
      for (const glow of system.glows) stepGlow(glow)
      for (const item of system.adopted) {
        const { mesh } = item
        let show = false
        if (seeThrough.count && !mesh.isDisposed() && mesh.isEnabled()) {
          if (item.layout) show = hidesAny(item.layout.things)
          else {
            const { minimumWorld: low, maximumWorld: high } = mesh.getBoundingInfo().boundingBox
            show = touchesHidden(low.x, low.y, low.z, high.x, high.y, high.z)
          }
        }
        if (show && !item.ghost) item.ghost = makeGhost(system, mesh, item.layout)
        const ghost = item.ghost
        if (!ghost) continue
        if (ghost.isEnabled() !== show) {
          ghost.setEnabled(show)
          setMeshExcluded(scene, ghost, !show)
        }
        if (show && item.layout) copyLayout(item.layout, ghost)
        if (show) ghost.getBoundingInfo().boundingSphere.centerWorld.set(eye.x, eye.y, eye.z)
      }
      return changed
    },
  }
}
