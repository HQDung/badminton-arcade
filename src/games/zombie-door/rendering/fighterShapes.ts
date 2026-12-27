// The shape each friend beyond the six park plants stands guard in: the safari's
// plants and animals and the cemetery's ghosts, each in one still piece.
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader'
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import '@babylonjs/loaders/glTF/2.0/glTFLoader'
import { joined, type ColoredShape } from '../../../doorModels'
import { pebble, spun } from '../../../itemShapes'
import type { AnimalId } from '../../../safariKinds'
import { safariModelUrls } from '../../../safariModels'
import { buildShape, hipOf, modelSpread, animalGroups, animalParts, groupParts } from '../../../safariParts'
import { flora, type SafariPlantId } from '../../../safariFriends'
import { floraPieces } from '../../../safariShapes'
import { cemeteryModelUrls } from '../../cemetery/rendering/cemeteryModels'
import { ghostGroups, ghostModels, ghostSpread } from '../../cemetery/rendering/cemeteryGhostParts'
import { spiritGroups, spiritModels } from '../../cemetery/rendering/cemeterySpiritParts'
import { ghostIds, type GhostId } from '../../cemetery/gameplay/cemeteryGhosts'
import type { SpiritId } from '../../cemetery/gameplay/cemeterySpirits'

/** How tall and wide one stands at most, in metres: an elephant has to fit between the hedges too. */
export const fighterTall = 1.7, fighterWide = 1.9

/** A part that moves by itself: its shape lies round the joint it turns on. */
export type Role = 'head' | 'arms' | 'tongue' | 'trunk' | 'fan' | 'legA' | 'legB' | 'disguise'
export type Limb = { role: Role; shape: ColoredShape; joint: [number, number, number] }
export type Fighter = { body: ColoredShape; limbs: Limb[] }
type Raw = { role: Role | 'body'; shape: ColoredShape; joint: readonly number[] }

/** Stands the whole figure on the ground in the middle of its spot, no bigger than a guard may be. */
function fitted(parts: readonly Raw[]): Fighter {
  const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity]
  // What only shows in disguise does not count towards how big it is.
  for (const { role, shape } of parts) if (role !== 'disguise') for (let i = 0; i < shape.positions.length; i++) {
    low[i % 3] = Math.min(low[i % 3], shape.positions[i])
    high[i % 3] = Math.max(high[i % 3], shape.positions[i])
  }
  const size = Math.min(1, fighterTall / (high[1] - low[1] || 1), fighterWide / Math.max(high[0] - low[0], high[2] - low[2], 0.01))
  const middle = [(low[0] + high[0]) / 2, low[1], (low[2] + high[2]) / 2]
  const move = (shape: ColoredShape, by: readonly number[]) => ({ ...shape, positions: shape.positions.map((value, i) => (value - middle[i % 3]) * size - by[i % 3]) })
  const limbs: Limb[] = []
  let body: ColoredShape = { positions: [], normals: [], colors: [], indices: [] }
  for (const { role, shape, joint } of parts) {
    if (role === 'body') { body = move(shape, [0, 0, 0]); continue }
    if (!shape.indices.length) continue
    const at = joint.map((value, i) => (value - middle[i]) * size) as [number, number, number]
    limbs.push({ role, shape: move(shape, at), joint: at })
  }
  return { body, limbs }
}

const empty = (): ColoredShape => ({ positions: [], normals: [], colors: [], indices: [] })
/** The groups of a model file, one shape for each; they lie `spread` metres apart along x. */
async function fromFile(scene: Scene, url: string, groups: readonly string[], spread: number): Promise<ColoredShape[]> {
  const asset = await LoadAssetContainerAsync(url, scene, { pluginExtension: '.glb' })
  const shapes = groups.map(empty), point = new Vector3()
  for (const mesh of asset.meshes) {
    const positions = mesh.getVerticesData('position'), normals = mesh.getVerticesData('normal'), indices = mesh.getIndices()
    if (!positions || !normals || !indices || !mesh.material) continue
    const place = Math.max(0, groups.indexOf(mesh.material.name.split(' ')[0])), world = mesh.computeWorldMatrix(true), { r, g, b } = (mesh.material as PBRMaterial).albedoColor
    const shape = shapes[place], base = shape.positions.length / 3
    for (let i = 0; i < positions.length; i += 3) {
      Vector3.TransformCoordinatesFromFloatsToRef(positions[i], positions[i + 1], positions[i + 2], world, point)
      shape.positions.push(point.x - place * spread, point.y, point.z)
      Vector3.TransformNormalFromFloatsToRef(normals[i], normals[i + 1], normals[i + 2], world, point)
      shape.normals.push(point.x, point.y, point.z)
      shape.colors.push(r, g, b, 1)
    }
    // glTF winds its faces the other way round.
    for (let i = 0; i < indices.length; i += 3) shape.indices.push(base + indices[i], base + indices[i + 2], base + indices[i + 1])
  }
  asset.dispose()
  if (!shapes.some((shape) => shape.indices.length)) throw new Error(`Nothing in ${url}`)
  return shapes
}

function add(into: ColoredShape, part: ColoredShape) {
  const base = into.positions.length / 3
  for (const v of part.positions) into.positions.push(v)
  for (const v of part.normals) into.normals.push(v)
  for (const v of part.colors) into.colors.push(v)
  for (const v of part.indices) into.indices.push(base + v)
}

/** Which part of a figure each group of its file moves with. */
const roles: Partial<Record<string, Role>> = { head: 'head', top: 'head', mouthtop: 'head', eyes: 'head', smile: 'head', arms: 'arms', tongue: 'tongue', trunk: 'trunk', fan: 'fan', one: 'legA', two: 'legB', disguise: 'disguise' }

function rigged(groups: readonly string[], shapes: readonly ColoredShape[], jointOf: (group: string, shape: ColoredShape) => readonly number[]): Fighter {
  const parts: Raw[] = [{ role: 'body', shape: empty(), joint: [0, 0, 0] }]
  groups.forEach((group, i) => {
    if (!shapes[i].indices.length) return
    const role = roles[group] ?? 'body'
    let into = parts.find((part) => part.role === role)
    // A head turns on the hinge of its crown, whichever of its pieces comes first.
    if (!into) parts.push(into = { role, shape: empty(), joint: jointOf(group, shapes[i]) })
    add(into.shape, shapes[i])
  })
  return fitted(parts)
}

/** The top of the back of a shape, or its foot: where a trunk or a fan of feathers is hung. */
function hung(shape: ColoredShape, atTop: boolean) {
  let y = atTop ? -Infinity : Infinity, z = Infinity
  for (let i = 0; i < shape.positions.length; i += 3) {
    y = atTop ? Math.max(y, shape.positions[i + 1]) : Math.min(y, shape.positions[i + 1])
    z = Math.min(z, shape.positions[i + 2])
  }
  return [0, y, z]
}

const patienceMs = 12_000
/** A small round figure, for a file that will not come. */
const standIn = (hex: string): Fighter => ({ body: joined([spun(hex, [[0, 0], [0.34, 0.05], [0.3, 0.6], [0.14, 0.95], [0, 1]], 0, 0, 0), pebble(hex, 0, 1.18, 0, 0.55, 0.5, 0.55)]), limbs: [] })

export async function loadFighter(scene: Scene, id: string): Promise<Fighter> {
  const [kind, name] = id.split(':')
  if (kind === 'plant') return fitted([{ role: 'body', shape: joined(floraPieces[flora[name as SafariPlantId]]()), joint: [0, 0, 0] }])
  const animal = name as AnimalId
  const file = async () => {
    if (kind === 'animal') {
      const shapes = await fromFile(scene, safariModelUrls[animal], animalGroups, modelSpread)
      return rigged(animalGroups, shapes, (group, shape) => group === 'one' || group === 'two' ? [0, hipOf(animal), 0] : hung(shape, group === 'trunk'))
    }
    if ((ghostIds as readonly string[]).includes(name)) {
      const { pivots } = ghostModels[name as GhostId]
      return rigged(ghostGroups, await fromFile(scene, cemeteryModelUrls[name as GhostId], ghostGroups, ghostSpread), (group) => roles[group] === 'head' ? pivots.top : pivots[group as keyof typeof pivots])
    }
    const { pivots } = spiritModels[name as SpiritId]
    return rigged(spiritGroups, await fromFile(scene, cemeteryModelUrls[name as SpiritId], spiritGroups, ghostSpread), (group) => pivots[group as keyof typeof pivots])
  }
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const late = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('too slow')), patienceMs) })
    return await Promise.race([file(), late])
  } catch (error) {
    if (!scene.isDisposed) console.warn(`Friend model ${id} unusable.`, error)
    if (kind !== 'animal' || !animalParts[animal].length) return standIn(kind === 'animal' ? '#b79a72' : '#e8edf5')
    return rigged(animalGroups, animalGroups.map((group) => groupParts(animal, group).length ? buildShape(groupParts(animal, group)) : empty()), (group, shape) => group === 'one' || group === 'two' ? [0, hipOf(animal), 0] : hung(shape, group === 'trunk'))
  } finally {
    clearTimeout(timer)
  }
}
