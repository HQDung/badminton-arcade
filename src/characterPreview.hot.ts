import type { Scene } from '@babylonjs/core/scene'
import type { makeAthlete } from './athlete'

/** One of a row of figures: `cheer` runs from 0 to 1 while they lift the racket, and is 1 at rest. */
export type RowFigure = { athlete: ReturnType<typeof makeAthlete>; cheer: number }
/** Everybody in a waiting room, side by side. */
export function renderRow(scene: Scene, row: readonly (RowFigure | null)[], reduced: boolean, dt: number) {
  const now = performance.now()
  for (let i = 0; i < row.length; i++) {
    const one = row[i]
    if (!one) continue
    if (one.cheer < 1) {
      one.cheer = Math.min(1, one.cheer + dt / 0.55)
      one.athlete.swing(one.cheer < 1 && !reduced ? one.cheer : -1)
      one.athlete.walk(0, false)
    }
    one.athlete.lobbyExpression(now * .001 + i * 0.7, false, reduced)
  }
  scene.render()
}

export function renderCharacterPreview(scene: Scene, athlete: ReturnType<typeof makeAthlete>, reduced: boolean) {
  const now = performance.now()
  if (athlete.goku()?.active || athlete.harry()?.active) athlete.walk(0, false)
  athlete.lobbyExpression(now * .001, false, reduced)
  scene.render()
}
