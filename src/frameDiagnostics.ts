import { EngineStore } from '@babylonjs/core/Engines/engineStore'

type Place = 'lobby' | 'badminton' | 'race' | 'fishing'
type GovernorSnapshot = { quality: number; sharp: number; downgrades: number; lastReason: string | null }
const gapRingSize = 300

function percentile(sorted: number[], p: number) {
  if (!sorted.length) return 0
  return +sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * p))].toFixed(2)
}

export function createFrameDiagnostics() {
  const frames: Record<Place, number> = { lobby: 0, badminton: 0, race: 0, fishing: 0 }
  const gaps = new Float32Array(gapRingSize)
  let gapCount = 0
  let gapHead = 0
  let lastDrawAt = 0
  let longFrames = 0
  let stepSum = 0, stepCount = 0
  let renderSum = 0, renderCount = 0
  let activeSum = 0, activeCount = 0
  let governor: GovernorSnapshot = { quality: 0, sharp: 1, downgrades: 0, lastReason: null }

  return {
    draw(place: Place, at = performance.now()) {
      frames[place]++
      if (lastDrawAt > 0) {
        const dt = at - lastDrawAt
        if (dt > 0 && dt < 2000) {
          gaps[gapHead] = dt
          gapHead = (gapHead + 1) % gapRingSize
          if (gapCount < gapRingSize) gapCount++
          if (dt > 100) longFrames++
        }
      }
      lastDrawAt = at
    },
    recordStep(ms: number) { stepSum += ms; stepCount++ },
    recordRender(ms: number) { renderSum += ms; renderCount++ },
    recordActiveMeshes(ms: number) { activeSum += ms; activeCount++ },
    setGovernor(state: GovernorSnapshot) { governor = { ...state } },
    reset() {
      frames.lobby = 0; frames.badminton = 0; frames.race = 0; frames.fishing = 0
      gapCount = 0; gapHead = 0; lastDrawAt = 0; longFrames = 0
      stepSum = stepCount = renderSum = renderCount = activeSum = activeCount = 0
    },
    snapshot() {
      let scenes = 0, meshes = 0, textures = 0
      for (const engine of EngineStore.Instances) {
        scenes += engine.scenes.length
        for (const scene of engine.scenes) { meshes += scene.meshes.length; textures += scene.textures.length }
      }
      const canvases = Array.from(document.querySelectorAll('canvas'), canvas => ({ width: canvas.width, height: canvas.height }))
      const sorted = Array.from(gaps.subarray(0, gapCount)).sort((a, b) => a - b)
      return {
        at: performance.now(),
        frames: { ...frames },
        engines: EngineStore.Instances.length,
        scenes,
        meshes,
        textures,
        canvases,
        frameGaps: {
          count: gapCount,
          p50: percentile(sorted, 0.5),
          p95: percentile(sorted, 0.95),
          p99: percentile(sorted, 0.99),
          longFrames,
        },
        timing: {
          stepAvgMs: stepCount ? +(stepSum / stepCount).toFixed(2) : 0,
          renderAvgMs: renderCount ? +(renderSum / renderCount).toFixed(2) : 0,
          activeMeshesAvgMs: activeCount ? +(activeSum / activeCount).toFixed(2) : 0,
        },
        governor: { ...governor },
      }
    },
  }
}
export const frameDiagnostics = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('raceDiag') === '1' ? createFrameDiagnostics() : null
if (frameDiagnostics) (window as Window & { __frameDiag?: typeof frameDiagnostics }).__frameDiag = frameDiagnostics
