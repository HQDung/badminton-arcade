import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { makeCourtAudio } from './audio'
import { playablesSession, type Playables } from './fishingPlatform'
import { fishingStore, webStorage, youtubeStorage } from './fishingSave'
import { pondStages } from './pond.hot'
import { Fishing } from './SunsetCatch'

const root = createRoot(document.getElementById('root')!)
const audio = makeCourtAudio()
const youtube = import.meta.env.MODE === 'youtube'
const sdk = youtube ? (window as Window & { ytgame?: Playables }).ytgame : undefined
const params = !youtube ? new URLSearchParams(location.search) : null

function parseTestConfig() {
  if (!params) return { testMode: false }
  const stageRaw = params.get('stage')
  const seedRaw = params.get('seed')
  const langRaw = params.get('lang')
  const fallbackRaw = params.get('fallback2d')
  const reducedRaw = params.get('reduced')
  const stageNum = stageRaw !== null && /^\d+$/.test(stageRaw) ? Number(stageRaw) : undefined
  const initialStage = stageNum !== undefined && stageNum >= 0 && stageNum <= pondStages.length ? stageNum : undefined
  const initialSeed = seedRaw !== null && /^\d+$/.test(seedRaw) ? (Number(seedRaw) >>> 0) : undefined
  const lang = langRaw === 'en' || langRaw === 'vi' ? langRaw : undefined
  const fallback2d = fallbackRaw === '1' || fallbackRaw === 'true'
  const reducedOverride = reducedRaw === '1' || reducedRaw === 'true'
    ? true
    : reducedRaw === '0' || reducedRaw === 'false'
      ? false
      : undefined
  const testMode = initialStage !== undefined || initialSeed !== undefined || lang !== undefined || fallback2d || reducedOverride !== undefined
  return { testMode, initialStage, initialSeed, lang, fallback2d, reducedOverride }
}

const testConfig = parseTestConfig()
if (testConfig.lang) document.documentElement.lang = testConfig.lang
const reduced = testConfig.reducedOverride ?? matchMedia('(prefers-reduced-motion: reduce)').matches

async function start() {
  if (youtube && !sdk) throw new Error('YouTube SDK unavailable')
  sdk?.game.firstFrameReady()
  const session = sdk && playablesSession(sdk.system, audio.setMuted)
  const lifecycle = session?.lifecycle ?? document
  const storage = sdk
    ? youtubeStorage(sdk.game)
    : testConfig.testMode
      ? { load: webStorage.load, save: async () => {} }
      : webStorage
  await fishingStore.init(storage)
  if (!sdk && !testConfig.testMode) window.addEventListener('pagehide', fishingStore.flush)
  if (!youtube && params?.has('frames')) {
    void import('./fishingFrames').then(module => module.enableFrameSample())
  }
  lifecycle.addEventListener('visibilitychange', fishingStore.flush)

  function Standalone() {
    const [muted, setMuted] = useState(false)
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
    return <Fishing
      lifecycle={lifecycle}
      muted={muted}
      onToggleAudio={toggle}
      onSound={audio.fishing}
      reduced={reduced}
      initialStage={testConfig.initialStage}
      initialSeed={testConfig.initialSeed}
      fallback2d={testConfig.fallback2d}
    />
  }
  root.render(<Standalone />)
}

void start().catch(error => {
  console.warn('Sunset Catch unavailable', error)
  root.render(<button onClick={() => location.reload()}>Could not load progress. Retry</button>)
})
