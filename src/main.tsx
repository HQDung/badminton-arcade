import { createRoot } from 'react-dom/client'
import { App } from './App'
import { fishingStore, webStorage } from './games/sunset-catch'
import { copyFor, loadCopy, localeStorageKey, readLocale } from './i18n'
import { finishIncoming, finishRestore, startCloudSync } from './cloudSave/client'
import './style.css'
import './hud.css'

const root = createRoot(document.getElementById('root')!)

// Studio links may be opened through a host redirect that drops the query.
const query = new URLSearchParams(location.search)
const pairCode = location.hash.match(/^#arcade-pair=(\d{6})$/)?.[1]
let restoreFailed = false
try {
  finishRestore()
  if (!pairCode) finishIncoming()
} catch (error) {
  restoreFailed = !(error instanceof DOMException && error.name === 'SecurityError')
}
if (restoreFailed) {
  let locale = readLocale(null)
  try { locale = readLocale(localStorage.getItem(localeStorageKey)) } catch { /* Private storage. */ }
  void loadCopy(locale).then(text => root.render(<main>
    <p role="alert">{text.arcadeCloud.restoreFailed}</p>
    <button type="button" onClick={() => location.reload()}>{text.arcadeCloud.reload}</button>
  </main>))
} else if (query.get('preview') === 'goku' || location.hash === '#preview=goku') {
  let locale = readLocale(null)
  try { locale = readLocale(localStorage.getItem(localeStorageKey)) } catch { /* Private storage */ }
  root.render(<p role="status">{copyFor.en.studio.loading}</p>)
  void Promise.all([import('./GokuPreview'), loadCopy(locale)]).then(([{ GokuPreview }, text]) => {
    document.documentElement.lang = locale
    root.render(<GokuPreview text={text} />)
  }).catch(() => root.render(<p role="alert">{copyFor[locale].studio.unavailable}</p>))
} else if (query.get('preview') === 'kamehameha' || location.hash === '#preview=kamehameha') {
  let locale = readLocale(null)
  try { locale = readLocale(localStorage.getItem(localeStorageKey)) } catch { /* Private storage */ }
  root.render(<p role="status">{copyFor.en.studio.loading}</p>)
  void Promise.all([import('./KamehamehaPreview'), loadCopy(locale)]).then(([{ KamehamehaPreview }, text]) => {
    document.documentElement.lang = locale
    root.render(<KamehamehaPreview text={text} />)
  }).catch(() => root.render(<p role="alert">{copyFor[locale].studio.unavailable}</p>))
} else if (query.get('neon') === 'concept') {
  void import('./games/wheelchair-race').then(({ loadNeonConcept }) => loadNeonConcept()).then(({ NeonConcept }) => root.render(<NeonConcept />)).catch(() => {
    root.render(<p>3D preview unavailable</p>)
  })
} else if (pairCode) {
  history.replaceState(history.state, '', location.pathname + location.search)
  let locale = readLocale(null)
  try { locale = readLocale(localStorage.getItem(localeStorageKey)) } catch { /* Private storage */ }
  void Promise.all([import('./cloudSave/PairPage'), loadCopy(locale)]).then(([{ PairPage }, text]) => {
    document.documentElement.lang = locale
    root.render(<PairPage code={pairCode} text={text} />)
  })
} else {
  startCloudSync()
  window.addEventListener('pagehide', fishingStore.flush)
  document.addEventListener('visibilitychange', fishingStore.flush)
  // Draw the first screen before the fishing save loads; only the fishing
  // screen waits for it, so a slow or blocked storage never holds the lobby.
  const fishingReady = fishingStore.init(webStorage).catch((error) => {
    console.warn('Fishing save unavailable', error)
  })
  root.render(<App fishingReady={fishingReady} />)
}
