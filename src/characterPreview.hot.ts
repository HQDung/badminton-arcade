import type { Scene } from '@babylonjs/core/scene'
import type { makeAthlete } from './athlete'

export function renderCharacterPreview(scene: Scene, athlete: ReturnType<typeof makeAthlete>, reduced: boolean) {
  const now = performance.now()
  if (athlete.goku()?.active || athlete.harry()?.active) athlete.walk(0, false)
  athlete.lobbyExpression(now * .001, false, reduced)
  scene.render()
}
