import type { Scene } from '@babylonjs/core/scene'

type StartupScene = Pick<Scene, 'whenReadyAsync' | 'isReady' | 'incrementRenderId' | 'isDisposed'>

export async function waitForScene(scene: StartupScene): Promise<void> {
  // Babylon registers scene components on its first check, then retries every
  // 100 ms. Probe between retries only during startup, using the same predicate.
  let finished = false
  const ready = scene.whenReadyAsync().then(() => { finished = true })
  for (let attempt = 0; attempt < 12; attempt++) {
    await Promise.race([ready, new Promise<void>(resolve => setTimeout(resolve, 12))])
    if (finished || scene.isDisposed) return
    scene.incrementRenderId()
    if (scene.isReady(false)) return
  }
  await ready
}
