import { EngineStore } from '@babylonjs/core/Engines/engineStore'

type Place = 'lobby' | 'badminton' | 'race' | 'fishing'
export function createFrameDiagnostics() {
  const frames: Record<Place, number> = { lobby: 0, badminton: 0, race: 0, fishing: 0 }
  return {
    draw(place: Place) { frames[place]++ },
    reset() { frames.lobby = 0; frames.badminton = 0; frames.race = 0; frames.fishing = 0 },
    snapshot() {
      let scenes = 0, meshes = 0, textures = 0
      for (const engine of EngineStore.Instances) {
        scenes += engine.scenes.length
        for (const scene of engine.scenes) { meshes += scene.meshes.length; textures += scene.textures.length }
      }
      const canvases = Array.from(document.querySelectorAll('canvas'), canvas => ({ width: canvas.width, height: canvas.height }))
      return { at: performance.now(), frames: { ...frames }, engines: EngineStore.Instances.length, scenes, meshes, textures, canvases }
    },
  }
}
export const frameDiagnostics = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('raceDiag') === '1' ? createFrameDiagnostics() : null
if (frameDiagnostics) (window as Window & { __frameDiag?: typeof frameDiagnostics }).__frameDiag = frameDiagnostics
