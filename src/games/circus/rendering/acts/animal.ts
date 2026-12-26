// An animal of the stage: the smooth model it has in the safari too, or the same animal built in code when that is missing.
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { loadGlb } from '../../../../loadGlb'
import type { AnimalId } from '../../../../safariKinds'
import { groupShapes, safariModelUrls } from '../../../../safariModels'
import { buildShape, groupParts, groupsOf, hipOf, softnessOf } from '../../../../safariParts'
import { layShape, type Backstage } from './view'

const patience = 8000
/** `one` and `two` are its legs, crosswise, each pair hanging from the hip; `trunk` is one link that hangs from its joint. It looks along +z. */
export type Beast = { root: TransformNode; body: Mesh; one: TransformNode; two: TransformNode; hip: number; trunk: Mesh | null }

export const makeBeast = async (back: Pick<Backstage, 'stage' | 'white'>, id: AnimalId, parent: TransformNode): Promise<Beast> => (await makeBeasts(back, id, parent, 1))[0]
/** Several of a kind from one file. */
export async function makeBeasts({ stage, white }: Pick<Backstage, 'stage' | 'white'>, id: AnimalId, parent: TransformNode, many: number): Promise<Beast[]> {
  const groups = groupsOf(id), { scene } = stage
  let timer: ReturnType<typeof setTimeout> | undefined
  const read = async () => { const asset = await loadGlb(scene, safariModelUrls[id]); try { return groupShapes(asset, groups) } finally { asset.dispose() } }
  const late = new Promise<never>((_, fail) => { timer = setTimeout(() => fail(new Error('too slow')), patience) })
  const shapes = await Promise.race([read(), late]).catch((error) => {
    if (!scene.isDisposed) console.warn(`Circus animal ${id} unusable.`, error)
    return groups.map((group) => buildShape(groupParts(id, group), softnessOf(id)))
  }).finally(() => clearTimeout(timer))
  return Array.from({ length: many }, () => {
    const root = new TransformNode('animal ' + id, scene), hip = hipOf(id), lay = (group: string, to: TransformNode) => layShape(stage, 'animal ' + id, shapes[groups.indexOf(group as typeof groups[number])], to, white)
    root.parent = parent
    const legs = (group: string) => { const node = new TransformNode('animal legs', scene); node.parent = root; node.position.y = hip; lay(group, node).position.y = -hip; return node }
    return { root, body: lay('body', root), one: legs('one'), two: legs('two'), hip, trunk: groups.includes('trunk') ? lay('trunk', root) : null }
  })
}
