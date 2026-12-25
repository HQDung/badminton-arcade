import { createRoot } from 'react-dom/client'
import { App } from './App'
import { fishingStore, webStorage } from './games/sunset-catch'
import './style.css'
import './hud.css'

const root = createRoot(document.getElementById('root')!)

// Wheelchair Race — Neon Circuit, Phase 0 concept review stage. It is a
// separate screen so approving or rejecting the concept never touches the game.
if (new URLSearchParams(location.search).get('neon') === 'concept') {
  void import('./games/wheelchair-race').then(({ loadNeonConcept }) => loadNeonConcept()).then(({ NeonConcept }) => root.render(<NeonConcept />)).catch(() => {
    root.render(<p>3D preview unavailable</p>)
  })
} else {
  window.addEventListener('pagehide', fishingStore.flush)
  document.addEventListener('visibilitychange', fishingStore.flush)
  // Draw the first screen before the fishing save loads; only the fishing
  // screen waits for it, so a slow or blocked storage never holds the lobby.
  const fishingReady = fishingStore.init(webStorage).catch((error) => {
    console.warn('Fishing save unavailable', error)
  })
  root.render(<App fishingReady={fishingReady} />)
}
