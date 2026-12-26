// The models of the plants, fruit, zombies, sling and door. A file that is missing,
// slow or broken is replaced by the same shape in code.
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader'
import '@babylonjs/loaders/glTF/2.0/glTFLoader'
import type { Scene } from '@babylonjs/core/scene'
import { doorGroups, doorModelNames, doorShapes, type DoorModelName } from './doorShapes'
import type { Piece } from './peopleShapes'
import { groupShapes } from './safariModels'

export { doorModelNames }
export type ColoredShape = { positions: number[]; normals: number[]; colors: number[]; indices: number[] }
export type DoorModels = Record<DoorModelName, Record<string, ColoredShape>>

// Written out per file so the bundler can see every asset.
export const doorModelUrls: Record<DoorModelName, string> = {
  duaHau: new URL('./assets/door/soft/duaHau.glb', import.meta.url).href,
  ot: new URL('./assets/door/soft/ot.glb', import.meta.url).href,
  sauRieng: new URL('./assets/door/soft/sauRieng.glb', import.meta.url).href,
  chuoi: new URL('./assets/door/soft/chuoi.glb', import.meta.url).href,
  chomChom: new URL('./assets/door/soft/chomChom.glb', import.meta.url).href,
  sen: new URL('./assets/door/soft/sen.glb', import.meta.url).href,
  zombie: new URL('./assets/door/soft/zombie.glb', import.meta.url).href,
  'zombie-toc': new URL('./assets/door/soft/zombie-toc.glb', import.meta.url).href,
  sling: new URL('./assets/door/soft/sling.glb', import.meta.url).href,
  door: new URL('./assets/door/soft/door.glb', import.meta.url).href,
  gate: new URL('./assets/door/soft/gate.glb', import.meta.url).href,
  bell: new URL('./assets/door/soft/bell.glb', import.meta.url).href,
}

const patienceMs = 12_000

/** Pieces in one shape, each with its colour in the corners. */
export function joined(pieces: readonly Piece[]): ColoredShape {
  const all: ColoredShape = { positions: [], normals: [], colors: [], indices: [] }
  for (const { hex, shape } of pieces) {
    const base = all.positions.length / 3, [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    for (const v of shape.positions) all.positions.push(v)
    for (const v of shape.normals) all.normals.push(v)
    for (let i = 0; i < shape.positions.length; i += 3) all.colors.push(r, g, b, 1)
    for (const v of shape.indices) all.indices.push(base + v)
  }
  return all
}

const inCode = (name: DoorModelName) => Object.fromEntries(doorGroups[name].map((group) => [group, joined(doorShapes[name][group])]))

async function load(scene: Scene, name: DoorModelName): Promise<Record<string, ColoredShape>> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const file = LoadAssetContainerAsync(doorModelUrls[name], scene, { pluginExtension: '.glb' }).then((asset) => {
      const shapes = groupShapes(asset, doorGroups[name])
      asset.dispose()
      return Object.fromEntries(doorGroups[name].map((group, i) => [group, shapes[i]]))
    })
    const late = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('too slow')), patienceMs) })
    return await Promise.race([file, late])
  } catch (error) {
    if (!scene.isDisposed) console.warn(`Door model ${name} unusable.`, error)
    return inCode(name)
  } finally {
    clearTimeout(timer)
  }
}

export async function loadDoorModels(scene: Scene): Promise<DoorModels> {
  const loaded = await Promise.all(doorModelNames.map(async (name) => [name, await load(scene, name)] as const))
  return Object.fromEntries(loaded) as DoorModels
}
