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
import { buildShape, modelSpread, animalGroups, animalParts, groupParts } from '../../../safariParts'
import { flora, type SafariPlantId } from '../../../safariFriends'
import { floraPieces } from '../../../safariShapes'
import { cemeteryModelUrls } from '../../cemetery/rendering/cemeteryModels'
import { ghostGroups, ghostSpread } from '../../cemetery/rendering/cemeteryGhostParts'
import { spiritGroups } from '../../cemetery/rendering/cemeterySpiritParts'
import { ghostIds, type GhostId } from '../../cemetery/gameplay/cemeteryGhosts'
import type { SpiritId } from '../../cemetery/gameplay/cemeterySpirits'

/** How tall and wide one stands at most, in metres: an elephant has to fit between the hedges too. */
export const fighterTall = 1.7, fighterWide = 1.9

/** Stands a shape on the ground in the middle of its spot, no bigger than a guard may be. */
export function fitted(shape: ColoredShape): ColoredShape {
  const at = shape.positions, low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity]
  for (let i = 0; i < at.length; i++) {
    low[i % 3] = Math.min(low[i % 3], at[i])
    high[i % 3] = Math.max(high[i % 3], at[i])
  }
  const size = Math.min(1, fighterTall / (high[1] - low[1] || 1), fighterWide / Math.max(high[0] - low[0], high[2] - low[2], 0.01))
  const middle = [(low[0] + high[0]) / 2, low[1], (low[2] + high[2]) / 2]
  return { ...shape, positions: at.map((value, i) => (value - middle[i % 3]) * size) }
}

/** Every part of a model file in one shape; its groups lie `spread` metres apart along x. */
async function fromFile(scene: Scene, url: string, groups: readonly string[], spread: number): Promise<ColoredShape> {
  const asset = await LoadAssetContainerAsync(url, scene, { pluginExtension: '.glb' })
  const shape: ColoredShape = { positions: [], normals: [], colors: [], indices: [] }, point = new Vector3()
  for (const mesh of asset.meshes) {
    const positions = mesh.getVerticesData('position'), normals = mesh.getVerticesData('normal'), indices = mesh.getIndices()
    if (!positions || !normals || !indices || !mesh.material) continue
    const place = Math.max(0, groups.indexOf(mesh.material.name.split(' ')[0])), world = mesh.computeWorldMatrix(true), { r, g, b } = (mesh.material as PBRMaterial).albedoColor
    const base = shape.positions.length / 3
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
  if (!shape.indices.length) throw new Error(`Nothing in ${url}`)
  return shape
}

const patienceMs = 12_000
/** A small round figure, for a file that will not come. */
const standIn = (hex: string) => joined([spun(hex, [[0, 0], [0.34, 0.05], [0.3, 0.6], [0.14, 0.95], [0, 1]], 0, 0, 0), pebble(hex, 0, 1.18, 0, 0.55, 0.5, 0.55)])

export async function loadFighterShape(scene: Scene, id: string): Promise<ColoredShape> {
  const [kind, name] = id.split(':')
  if (kind === 'plant') return fitted(joined(floraPieces[flora[name as SafariPlantId]]()))
  const animal = name as AnimalId
  const file = kind === 'animal'
    ? () => fromFile(scene, safariModelUrls[animal], animalGroups, modelSpread)
    : () => (ghostIds as readonly string[]).includes(name)
      ? fromFile(scene, cemeteryModelUrls[name as GhostId], ghostGroups, ghostSpread)
      : fromFile(scene, cemeteryModelUrls[name as SpiritId], spiritGroups, ghostSpread)
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const late = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('too slow')), patienceMs) })
    return fitted(await Promise.race([file(), late]))
  } catch (error) {
    if (!scene.isDisposed) console.warn(`Friend model ${id} unusable.`, error)
    if (kind !== 'animal') return standIn('#e8edf5')
    const shape: ColoredShape = { positions: [], normals: [], colors: [], indices: [] }
    for (const group of animalGroups) if (groupParts(animal, group).length) {
      const part = buildShape(groupParts(animal, group)), base = shape.positions.length / 3
      shape.positions.push(...part.positions)
      shape.normals.push(...part.normals)
      shape.colors.push(...part.colors)
      for (const i of part.indices) shape.indices.push(base + i)
    }
    return animalParts[animal].length ? fitted(shape) : standIn('#b79a72')
  } finally {
    clearTimeout(timer)
  }
}
