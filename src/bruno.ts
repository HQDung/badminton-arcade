import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { makeGeometry } from './geometry'
import { embeddedCharacter } from './plumberry'
import { makeRacketOpponent } from './games/badminton/rendering/racket/racketOpponent'

const modules = import.meta.glob<string>('./bruno.generated.ts', { eager: true, import: 'default' })
const loadBody = embeddedCharacter(modules['./bruno.generated.ts'])

export async function loadBruno(scene: Scene, geometry: ReturnType<typeof makeGeometry>, parent: TransformNode) {
  return makeRacketOpponent(await loadBody(scene), scene, geometry, parent, 'Bruno', 2.575, -0.079, -0.064)
}
