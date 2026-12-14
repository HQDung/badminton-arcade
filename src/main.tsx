import { createRoot } from 'react-dom/client'
import { App } from './App'
import { fishingStore, webStorage } from './fishingSave'
import './style.css'

async function start() {
  const root = createRoot(document.getElementById('root')!)
  try {
    await fishingStore.init(webStorage)
  } catch (error) {
    console.warn('Fishing save unavailable', error)
  }
  window.addEventListener('pagehide', fishingStore.flush)
  document.addEventListener('visibilitychange', fishingStore.flush)
  root.render(<App />)
}

void start()
