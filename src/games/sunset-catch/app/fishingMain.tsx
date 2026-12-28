import { readChallenge } from '../modes/challenge/dailyChallenge'
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { makeFishingAudio } from '../audio/fishingAudio'
import { localeStorageKey, readLocale, type Locale } from '../i18n/fishingI18n'
import { combineFishingLifecycle, playablesSession, type Playables } from './fishingPlatform'
import { cloudStorage, fishingStore, webStorage, youtubeStorage, type CloudConflict } from '../save/fishingSave'
import { FishingCloudPanel } from '../save/FishingCloudPanel'
import { pondStages } from '../modes/pond/pond.hot'
import { Fishing } from '../ui/SunsetCatch'

const root = createRoot(document.getElementById('root')!)
const audio = makeFishingAudio()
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
  const lang: Locale | undefined = langRaw === 'en' || langRaw === 'vi' ? langRaw : undefined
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
const initialChallenge = params ? readChallenge(params) : undefined
const replayEnabled = Boolean(initialChallenge || params?.get('replay') === '1')
if (testConfig.lang) document.documentElement.lang = testConfig.lang
const reduced = testConfig.reducedOverride ?? matchMedia('(prefers-reduced-motion: reduce)').matches

let pendingCloudConflict: CloudConflict | null = null
const cloudConflictListeners = new Set<(conflict: CloudConflict | null) => void>()
function setPendingCloudConflict(conflict: CloudConflict | null) {
  pendingCloudConflict = conflict
  for (const listener of cloudConflictListeners) listener(conflict)
}

async function start() {
  if (youtube && !sdk) throw new Error('YouTube SDK unavailable')
  sdk?.game.firstFrameReady()
  const session = sdk && playablesSession(sdk.system, audio.setMuted)
  const combined = session && combineFishingLifecycle(session.lifecycle, document)
  const lifecycle = combined?.lifecycle ?? document
  const storage = sdk
    ? youtubeStorage(sdk.game)
    : testConfig.testMode
      ? { load: webStorage.load, save: async () => {} }
      : cloudStorage({ onConflict: setPendingCloudConflict })
  await fishingStore.init(storage)
  if (!sdk && !testConfig.testMode) window.addEventListener('pagehide', fishingStore.flush)
  if (!youtube && params?.has('frames')) {
    void import('./fishingFrames').then(module => module.enableFrameSample())
  }
  lifecycle.addEventListener('visibilitychange', fishingStore.flush)

  function Standalone() {
    const [muted, setMuted] = useState(false)
    const [locale, setLocale] = useState<Locale>(() => {
      if (testConfig.lang) return testConfig.lang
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
    const [conflict, setConflict] = useState<CloudConflict | null>(() => pendingCloudConflict)
    const [restoreKey, setRestoreKey] = useState(0)
    const [onHome, setOnHome] = useState(() => testConfig.initialStage === undefined)
    useEffect(() => {
      const listener = (next: CloudConflict | null) => setConflict(next)
      cloudConflictListeners.add(listener)
      return () => { cloudConflictListeners.delete(listener) }
    }, [])
    return <>
      <Fishing
        key={restoreKey}
        lifecycle={lifecycle}
        muted={muted}
        onToggleAudio={toggle}
        onSound={audio.fishing}
        reduced={reduced}
        locale={locale}
        onToggleLocale={toggleLocale}
        initialStage={testConfig.initialStage}
        initialSeed={testConfig.initialSeed}
        fallback2d={testConfig.fallback2d}
        onHomeChange={setOnHome}
        replayEnabled={replayEnabled}
        initialChallenge={initialChallenge}
      />
      {!sdk && !testConfig.testMode && (
        <FishingCloudPanel
          locale={locale}
          conflict={conflict}
          onConflict={setPendingCloudConflict}
          onClearConflict={() => setPendingCloudConflict(null)}
          onRestored={() => setRestoreKey(k => k + 1)}
          showTrigger={onHome}
        />
      )}
    </>
  }
  root.render(<Standalone />)
}

void start().catch(error => {
  console.warn('Sunset Catch unavailable', error)
  root.render(<button onClick={() => location.reload()}>Could not load progress. Retry</button>)
})
