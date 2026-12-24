// The Forma models of the sets. The blocks stay wherever one is missing or broken.
import type { AssetContainer } from '@babylonjs/core/assetContainer'
import { groupShapes } from '../../../groupShapes'
import type { Blocks } from './blocks'
import { modelParts, partSpread, type ModelName } from './parts'

// Written out per file so the bundler can see every asset.
const urls: Record<ModelName, string> = {
  wardrobe: new URL('../../../assets/phim-truong/wardrobe.glb', import.meta.url).href,
  classroom: new URL('../../../assets/phim-truong/classroom.glb', import.meta.url).href,
  museum: new URL('../../../assets/phim-truong/museum.glb', import.meta.url).href,
  studio: new URL('../../../assets/phim-truong/studio.glb', import.meta.url).href,
}

async function fetchModel(blocks: Blocks, name: ModelName) {
  const { loadGlb } = await import('../../../loadGlb')
  return loadGlb(blocks.scene, urls[name])
}

// True when the models have taken the blocks' place.
export async function dressProps(blocks: Blocks, name: ModelName, load: () => Promise<AssetContainer> = () => fetchModel(blocks, name)): Promise<boolean> {
  let asset: AssetContainer | undefined
  try {
    asset = await load()
    if (blocks.scene.isDisposed) return false
    const groups = Object.keys(modelParts[name])
    const shapes = groupShapes(asset, groups, undefined, partSpread)
    if (shapes.some(({ indices }) => indices.length === 0)) throw new Error('A prop is missing')
    shapes.forEach((shape, i) => blocks.dress(groups[i], shape))
    return true
  } catch (error) {
    if (!blocks.scene.isDisposed) console.warn(`Film set model ${name} unusable.`, error)
    return false
  } finally {
    asset?.dispose()
  }
}
