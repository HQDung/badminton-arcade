import type { Scene } from '@babylonjs/core/scene'
import type { makeAthlete } from './athlete'

export function renderCharacterPreview(scene: Scene, athlete: ReturnType<typeof makeAthlete>, reduced: boolean) {
  athlete.lobbyExpression(performance.now() * .001, false, reduced)
  scene.render()
}
