// One canvas, one engine, one set at a time.
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine'
import { Engine } from '@babylonjs/core/Engines/engine'
import type { Scene } from '@babylonjs/core/scene'

export type SetView = { scene: Scene; draw(seconds: number, reduced: boolean): void; dispose(): void }
export type Stage = {
  show(build: (engine: AbstractEngine) => SetView): void
  onFrame(step: (deltaMs: number) => void): void
  dispose(): void
}

// The longest a frame may count for, so that nobody is caught during a hitch.
const longestFrameMs = 100

export function makeStage(engine: AbstractEngine, reduced: boolean): Stage & { frame(deltaMs: number, hidden: boolean): void } {
  let view: SetView | undefined
  let step: ((deltaMs: number) => void) | undefined
  let seconds = 0
  return {
    show(build) {
      view?.dispose()
      view = undefined
      view = build(engine)
    },
    onFrame(next) { step = next },
    frame(deltaMs, hidden) {
      if (hidden) return
      const delta = Math.min(longestFrameMs, deltaMs)
      seconds += delta / 1000
      step?.(delta)
      view?.draw(seconds, reduced)
    },
    dispose() {
      view?.dispose()
      view = undefined
      step = undefined
    },
  }
}

export function mountStage(canvas: HTMLCanvasElement, reduced: boolean): Stage {
  if (!Engine.isSupported) throw new Error('WebGL unavailable')
  const engine = new Engine(canvas, true, { stencil: false }, false)
  const stage = makeStage(engine, reduced)
  const resize = new ResizeObserver(() => engine.resize())
  resize.observe(canvas)
  engine.runRenderLoop(() => stage.frame(engine.getDeltaTime(), document.hidden))
  return {
    show: stage.show,
    onFrame: stage.onFrame,
    dispose() {
      resize.disconnect()
      engine.stopRenderLoop()
      stage.dispose()
      engine.dispose()
    },
  }
}
