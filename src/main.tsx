import { createRoot } from 'react-dom/client'
import { App } from './App'
import { fishingStore, webStorage, youtubeStorage } from './fishingSave'
import './style.css'

async function start() {
  const root = createRoot(document.getElementById('root')!)
  const youtube = import.meta.env.MODE === 'youtube'
  try {
    const sdk = (window as Window & { ytgame?: { game: Parameters<typeof youtubeStorage>[0] } }).ytgame
    if (youtube) {
      if (!sdk?.game) throw new Error('YouTube SDK unavailable')
      await fishingStore.init(youtubeStorage(sdk.game))
    } else {
      await fishingStore.init(webStorage)
    }
  } catch (error) {
    console.warn('Fishing save unavailable', error)
    if (youtube) {
      root.render(<button onClick={() => location.reload()}>Could not load progress. Retry</button>)
      return
    }
  }
  window.addEventListener('pagehide', fishingStore.flush)
  document.addEventListener('visibilitychange', fishingStore.flush)
  root.render(<App />)
}

void start()
