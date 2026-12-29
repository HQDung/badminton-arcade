// The bird and the ring from their files. One that is missing, slow or broken is replaced by the same shape in code.
import type { AssetContainer } from '@babylonjs/core/assetContainer'
import type { Scene } from '@babylonjs/core/scene'
import { loadGlb } from '../../../loadGlb'
import type { Piece } from '../../../peopleShapes'
import { groupShapes } from '../../../safariModels'
import { groupsOf, modelNames, piecesOf, type ModelName } from './shapes'

export type ColoredShape = { positions: number[]; normals: number[]; colors: number[]; indices: number[] }
export type Models = Record<ModelName, Record<string, ColoredShape>>
export const modelUrls: Record<ModelName, string> = {
  bird: new URL('../../../assets/ring-flight/soft/bird.glb', import.meta.url).href,
  ring: new URL('../../../assets/ring-flight/soft/ring.glb', import.meta.url).href,
}
const patience = 8000

function joined(pieces: readonly Piece[]): ColoredShape {
  const all: ColoredShape = { positions: [], normals: [], colors: [], indices: [] }
  for (const { hex, shape } of pieces) {
    const base = all.positions.length / 3, tint = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    for (const v of shape.positions) all.positions.push(v)
    for (const v of shape.normals) all.normals.push(v)
    for (let i = 0; i < shape.positions.length; i += 3) all.colors.push(...tint, 1)
    for (const v of shape.indices) all.indices.push(base + v)
  }
  return all
}

export async function loadModels(scene: Scene, read: (url: string, scene: Scene) => Promise<AssetContainer> = (url, to) => loadGlb(to, url)): Promise<Models> {
  const one = async (name: ModelName) => {
    const groups = groupsOf(name)
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      const file = read(modelUrls[name], scene).then((asset) => {
        const shapes = groupShapes(asset, groups)
        asset.dispose()
        return Object.fromEntries(groups.map((group, i) => [group, shapes[i]]))
      })
      const late = new Promise<never>((_, fail) => { timer = setTimeout(() => fail(new Error('too slow')), patience) })
      return await Promise.race([file, late])
    } catch (error) {
      if (!scene.isDisposed) console.warn(`Ring flight model ${name} unusable.`, error)
      return Object.fromEntries(groups.map((group) => [group, joined(piecesOf(name, group))]))
    } finally {
      clearTimeout(timer)
    }
  }
  const [bird, ring] = await Promise.all(modelNames.map(one))
  return { bird, ring }
}
