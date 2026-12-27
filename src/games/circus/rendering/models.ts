// The things of the acts from their files. One that is missing, slow or broken is
// replaced by the same shape in code.
import { loadGlb } from '../../../loadGlb'
import type { AssetContainer } from '@babylonjs/core/assetContainer'
import type { Scene } from '@babylonjs/core/scene'
import type { Piece } from '../../../peopleShapes'
import { groupShapes } from '../../../safariModels'
import { propGroups, propNames, propShapes, type PropName } from './props'

export type ColoredShape = { positions: number[]; normals: number[]; colors: number[]; indices: number[] }
export type Props = Record<PropName, Record<string, ColoredShape>>

// Written out one by one so that the bundler sees every file.
export const propUrls: Record<PropName, string> = {
  ball: new URL('../../../assets/circus/soft/ball.glb', import.meta.url).href,
  shoe: new URL('../../../assets/circus/soft/shoe.glb', import.meta.url).href,
  chicken: new URL('../../../assets/circus/soft/chicken.glb', import.meta.url).href,
  plate: new URL('../../../assets/circus/soft/plate.glb', import.meta.url).href,
  unicycle: new URL('../../../assets/circus/soft/unicycle.glb', import.meta.url).href,
  chair: new URL('../../../assets/circus/soft/chair.glb', import.meta.url).href,
  pole: new URL('../../../assets/circus/soft/pole.glb', import.meta.url).href,
  balloon: new URL('../../../assets/circus/soft/balloon.glb', import.meta.url).href,
  stick: new URL('../../../assets/circus/soft/stick.glb', import.meta.url).href,
  spinner: new URL('../../../assets/circus/soft/spinner.glb', import.meta.url).href,
  tophat: new URL('../../../assets/circus/soft/tophat.glb', import.meta.url).href,
  rose: new URL('../../../assets/circus/soft/rose.glb', import.meta.url).href,
  scarf: new URL('../../../assets/circus/soft/scarf.glb', import.meta.url).href,
  trapeze: new URL('../../../assets/circus/soft/trapeze.glb', import.meta.url).href,
  seesaw: new URL('../../../assets/circus/soft/seesaw.glb', import.meta.url).href,
  armchair: new URL('../../../assets/circus/soft/armchair.glb', import.meta.url).href,
  wand: new URL('../../../assets/circus/soft/wand.glb', import.meta.url).href,
  rabbit: new URL('../../../assets/circus/soft/rabbit.glb', import.meta.url).href,
  quoit: new URL('../../../assets/circus/soft/quoit.glb', import.meta.url).href,
  card: new URL('../../../assets/circus/soft/card.glb', import.meta.url).href,
  deflector: new URL('../../../assets/circus/soft/deflector.glb', import.meta.url).href,
  crystal: new URL('../../../assets/circus/soft/crystal.glb', import.meta.url).href,
  lock: new URL('../../../assets/circus/soft/lock.glb', import.meta.url).href,
  cabinet: new URL('../../../assets/circus/soft/cabinet.glb', import.meta.url).href,
  motorbike: new URL('../../../assets/circus/soft/motorbike.glb', import.meta.url).href,
  hoop: new URL('../../../assets/circus/soft/hoop.glb', import.meta.url).href,
  rollball: new URL('../../../assets/circus/soft/rollball.glb', import.meta.url).href,
  torch: new URL('../../../assets/circus/soft/torch.glb', import.meta.url).href,
  finery: new URL('../../../assets/circus/soft/finery.glb', import.meta.url).href,
  pillow: new URL('../../../assets/circus/soft/pillow.glb', import.meta.url).href,
  dartwheel: new URL('../../../assets/circus/soft/dartwheel.glb', import.meta.url).href,
  plunger: new URL('../../../assets/circus/soft/plunger.glb', import.meta.url).href,
  cannon: new URL('../../../assets/circus/soft/cannon.glb', import.meta.url).href,
  jumpcloth: new URL('../../../assets/circus/soft/jumpcloth.glb', import.meta.url).href,
  seaband: new URL('../../../assets/circus/soft/seaband.glb', import.meta.url).href,
  crown: new URL('../../../assets/circus/soft/crown.glb', import.meta.url).href,
  barbell: new URL('../../../assets/circus/soft/barbell.glb', import.meta.url).href,
  dove: new URL('../../../assets/circus/soft/dove.glb', import.meta.url).href,
  raven: new URL('../../../assets/circus/soft/raven.glb', import.meta.url).href,
  mirror: new URL('../../../assets/circus/soft/mirror.glb', import.meta.url).href,
  pie: new URL('../../../assets/circus/soft/pie.glb', import.meta.url).href,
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

const fromFile = (url: string, scene: Scene): Promise<AssetContainer> => loadGlb(scene, url)

export async function loadProps(scene: Scene, read = fromFile): Promise<Props> {
  const one = async (name: PropName) => {
    const groups = propGroups[name]
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      const file = read(propUrls[name], scene).then((asset) => {
        const shapes = groupShapes(asset, groups)
        asset.dispose()
        return Object.fromEntries(groups.map((group, i) => [group, shapes[i]]))
      })
      const late = new Promise<never>((_, fail) => { timer = setTimeout(() => fail(new Error('too slow')), patience) })
      return await Promise.race([file, late])
    } catch (error) {
      if (!scene.isDisposed) console.warn(`Circus model ${name} unusable.`, error)
      return Object.fromEntries(groups.map((group) => [group, joined(propShapes[name][group])]))
    } finally {
      clearTimeout(timer)
    }
  }
  return Object.fromEntries(await Promise.all(propNames.map(async (name) => [name, await one(name)] as const))) as Props
}
