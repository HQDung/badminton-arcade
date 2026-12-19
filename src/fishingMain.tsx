import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { makeCourtAudio } from './audio'
import { localeStorageKey, readLocale, type Locale } from './fishingI18n'
import { playablesSession, type Playables } from './fishingPlatform'
import { fishingStore, webStorage, youtubeStorage } from './fishingSave'
import { Fishing } from './SunsetCatch'

const root = createRoot(document.getElementById('root')!)
const audio = makeCourtAudio()
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const youtube = import.meta.env.MODE === 'youtube'
const sdk = youtube ? (window as Window & { ytgame?: Playables }).ytgame : undefined

async function start() {
  if (youtube && !sdk) throw new Error('YouTube SDK unavailable')
  sdk?.game.firstFrameReady()
  const session = sdk && playablesSession(sdk.system, audio.setMuted)
  const lifecycle = session?.lifecycle ?? document
  await fishingStore.init(sdk ? youtubeStorage(sdk.game) : webStorage)
  if (!sdk) window.addEventListener('pagehide', fishingStore.flush)
  if (!youtube && new URLSearchParams(location.search).has('frames')) {
    void import('./fishingFrames').then(module => module.enableFrameSample())
  }
  lifecycle.addEventListener('visibilitychange', fishingStore.flush)

  function Standalone() {
    const [muted, setMuted] = useState(false)
    const [locale, setLocale] = useState<Locale>(() => {
      try { return readLocale(localStorage.getItem(localeStorageKey)) } catch { return 'en' }
    })
    useEffect(() => {
      document.documentElement.lang = locale
    }, [locale])
    useEffect(() => {
      function ready() {
        if (lifecycle.hidden) return
        lifecycle.removeEventListener('visibilitychange', ready)
        sdk?.game.gameReady()
      }
      lifecycle.addEventListener('visibilitychange', ready)
      ready()
      return () => lifecycle.removeEventListener('visibilitychange', ready)
    }, [])
    function toggle() {
      if (session) session.mute(!muted)
      else audio.setMuted(!muted)
      setMuted(!muted)
    }
    function toggleLocale() {
      const next: Locale = locale === 'en' ? 'vi' : 'en'
      setLocale(next)
      try { localStorage.setItem(localeStorageKey, next) } catch { /* Ignore storage restrictions. */ }
    }
    return <Fishing lifecycle={lifecycle} muted={muted} onToggleAudio={toggle} onSound={audio.fishing}
      reduced={reduced} locale={locale} onToggleLocale={toggleLocale} />
  }
  root.render(<Standalone />)
}

void start().catch(error => {
  console.warn('Sunset Catch unavailable', error)
  root.render(<button onClick={() => location.reload()}>Could not load progress. Retry</button>)
})
