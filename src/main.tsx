import { createRoot } from 'react-dom/client'
import { App } from './App'
import { fishingStore, webStorage } from './games/sunset-catch'
import { copyFor, loadCopy, localeStorageKey, readLocale } from './i18n'
import './style.css'
import './hud.css'

const root = createRoot(document.getElementById('root')!)

// Studio links may be opened through a host redirect that drops the query.
const query = new URLSearchParams(location.search)
if (query.get('preview') === 'goku' || location.hash === '#preview=goku') {
  let locale = readLocale(null)
  try { locale = readLocale(localStorage.getItem(localeStorageKey)) } catch { /* Private storage */ }
  root.render(<p role="status">{copyFor.en.studio.loading}</p>)
  void Promise.all([import('./GokuPreview'), loadCopy(locale)]).then(([{ GokuPreview }, text]) => {
    document.documentElement.lang = locale
    root.render(<GokuPreview text={text} />)
  }).catch(() => root.render(<p role="alert">{copyFor[locale].studio.unavailable}</p>))
} else if (query.get('neon') === 'concept') {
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
