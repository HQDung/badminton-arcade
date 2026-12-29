import {
  computeConcertStageGain, concertPlaylist, concertStageMaxRadius, concertStageNearRadius,
  nextConcertTrackIndex, type ConcertTrack,
} from './playlist'

// Web Audio graph: <audio> -> MediaElementSource -> spatial GainNode ->
// mute GainNode -> destination. Distance drives the spatial gain every 100 ms
// with a short setTargetAtTime ramp, so clicks never happen. When Web Audio is
// unavailable the <audio> element volume takes over with the same curve.
const gainFadeSeconds = 0.06
const muteFadeSeconds = 0.02
const gainUpdateMs = 100

type EventSourceLike = {
  addEventListener(type: string, listener: (event: Event) => void, capture?: boolean): void
  removeEventListener(type: string, listener: (event: Event) => void, capture?: boolean): void
}

type VisibilitySourceLike = EventSourceLike & { visibilityState?: string }

export type ConcertAudioOptions = {
  /** Horizontal distance from the listener to the concert stage, in metres. */
  getDistanceMeters: () => number
  playlist?: readonly ConcertTrack[]
  muted?: boolean
  nearRadius?: number
  maxRadius?: number
  onShowMode?: (mode: 'show' | 'idle') => void
  createAudioContext?: () => AudioContext | undefined
  createMedia?: (url: string) => HTMLAudioElement
  gestureTarget?: EventSourceLike
  visibilitySource?: VisibilitySourceLike
  schedule?: (callback: () => void, ms: number) => number
  cancel?: (id: number) => void
}

export type ConcertAudioHandle = {
  setActive: (active: boolean) => void
  setMuted: (muted: boolean) => void
  isPlaying: () => boolean
  currentTrackIndex: () => number
  dispose: () => void
}

function defaultContext(): AudioContext | undefined {
  try {
    const globals = globalThis as typeof globalThis & { webkitAudioContext?: typeof AudioContext }
    const Constructor = globals.AudioContext ?? globals.webkitAudioContext
    return Constructor ? new Constructor() : undefined
  } catch {
    return undefined
  }
}

/**
 * Spatial concert player: auto-plays the playlist in the outdoor lobby, fades
 * with distance from the stage, and unlocks on the first gesture when the
 * browser blocks autoplay.
 */
export function createConcertAudio(options: ConcertAudioOptions): ConcertAudioHandle {
  const playlist = options.playlist ?? concertPlaylist
  const nearRadius = options.nearRadius ?? concertStageNearRadius
  const maxRadius = options.maxRadius ?? concertStageMaxRadius
  const getDistance = options.getDistanceMeters
  const schedule = options.schedule ?? ((callback, ms) => globalThis.setInterval(callback, ms) as unknown as number)
  const cancel = options.cancel ?? ((id) => globalThis.clearInterval(id))
  const gestureTarget = options.gestureTarget
    ?? (typeof document !== 'undefined' ? document as unknown as EventSourceLike : undefined)
  const visibilitySource = options.visibilitySource
    ?? (typeof document !== 'undefined' ? document as unknown as VisibilitySourceLike : undefined)

  let trackIndex = 0
  let muted = options.muted ?? false
  let active = true
  let playing = false
  let armed = false
  let disposed = false
  let playAttempt = 0
  let interval: number | undefined
  let restoreSession: (() => void) | undefined

  function usePlaybackSession() {
    if (restoreSession || typeof navigator === 'undefined') return
    try {
      const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession
      if (!session || session.type === 'playback') return
      const previous = session.type
      session.type = 'playback'
      restoreSession = () => {
        restoreSession = undefined
        try {
          if (session.type === 'playback') session.type = previous
        } catch { /* Safari may revoke the session. */ }
      }
    } catch { /* Keep default routing when Audio Session is unavailable. */ }
  }

  const media = (options.createMedia ?? ((url: string) => new Audio(url)))(playlist[0]?.url ?? '')
  media.preload = 'auto'

  let context: AudioContext | undefined
  let spatialGain: GainNode | undefined
  let muteGain: GainNode | undefined
  let sourceNode: MediaElementAudioSourceNode | undefined
  let elementVolume = false

  function buildGraph() {
    try {
      context = options.createAudioContext ? options.createAudioContext() : defaultContext()
      if (!context) {
        elementVolume = true
        return
      }
      spatialGain = context.createGain()
      muteGain = context.createGain()
      spatialGain.gain.value = 0
      muteGain.gain.value = muted || !active ? 0 : 1
      spatialGain.connect(muteGain)
      muteGain.connect(context.destination)
      sourceNode = context.createMediaElementSource(media)
      sourceNode.connect(spatialGain)
    } catch {
      // Safari private mode and old WebViews reject the graph: clean up and fall back to element volume.
      try { sourceNode?.disconnect() } catch { /* not connected */ }
      try { spatialGain?.disconnect() } catch { /* not connected */ }
      try { muteGain?.disconnect() } catch { /* not connected */ }
      try { void context?.close() } catch { /* cannot close */ }
      context = undefined
      spatialGain = undefined
      muteGain = undefined
      sourceNode = undefined
      elementVolume = true
    }
  }
  buildGraph()

  function applySpatialGain(gain: number) {
    const level = Math.min(1, Math.max(0, gain))
    if (spatialGain && context) spatialGain.gain.setTargetAtTime(level, context.currentTime, gainFadeSeconds)
    else if (elementVolume) media.volume = level
  }

  function applyMute() {
    const level = muted || !active ? 0 : 1
    if (muteGain && context) muteGain.gain.setTargetAtTime(level, context.currentTime, muteFadeSeconds)
    else if (elementVolume) media.muted = level === 0
  }

  function syncShowMode() {
    options.onShowMode?.(active ? 'show' : 'idle')
  }

  const unlockEvents = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'] as const

  function unlock(event: Event) {
    // A touch starts activating the page on release. Keep listening through
    // pointerup and touchend in case only one of them can start audio.
    if (event.type === 'pointerdown' && (event as PointerEvent).pointerType !== 'mouse') return
    void attemptPlay(true)
  }

  function removeGestureListeners() {
    if (!armed || !gestureTarget) return
    armed = false
    for (const type of unlockEvents) gestureTarget.removeEventListener(type, unlock, true)
  }

  function armGestureUnlock() {
    if (armed || disposed || !gestureTarget) return
    armed = true
    // Game controls can consume the gesture before it bubbles to the document.
    for (const type of unlockEvents) gestureTarget.addEventListener(type, unlock, true)
  }

  function canPlay() {
    return !disposed && active && visibilitySource?.visibilityState !== 'hidden' && playlist.length > 0
  }

  async function attemptPlay(fromGesture = false) {
    if (!canPlay()) return
    const attempt = ++playAttempt
    usePlaybackSession()
    armGestureUnlock()
    try {
      const resume = context && context.state !== 'running' ? context.resume() : undefined
      if (fromGesture) {
        // Start both calls in the gesture handler, and handle play rejections
        // even when resume stays pending on a locked mobile browser.
        await Promise.all([resume, media.play()])
      } else {
        if (resume) await resume
        if (attempt !== playAttempt || !canPlay()) return
        if (context && context.state !== 'running') return
        await media.play()
      }
      if (attempt !== playAttempt) return
      if (!canPlay() || (context && context.state !== 'running')) {
        media.pause()
        playing = false
        return
      }
      playing = true
      removeGestureListeners()
    } catch {
      if (attempt === playAttempt) playing = false
    }
  }

  function tick() {
    if (disposed || !active) return
    applySpatialGain(computeConcertStageGain(getDistance(), nearRadius, maxRadius))
  }

  function handleEnded() {
    if (disposed || playlist.length < 2) return
    trackIndex = nextConcertTrackIndex(trackIndex, playlist.length)
    media.src = playlist[trackIndex]!.url
    media.load?.()
    void attemptPlay()
  }

  // A missing or unplayable track is skipped so the rest of the playlist keeps
  // playing; when every track has failed the stage simply stays quiet.
  const failedUrls = new Set<string>()
  function handleError() {
    if (disposed || !active || playlist.length < 2) return
    const failed = playlist[trackIndex]?.url
    if (failed) failedUrls.add(failed)
    if (failedUrls.size >= playlist.length) {
      playing = false
      return
    }
    let index = trackIndex
    for (let step = 0; step < playlist.length; step++) {
      index = nextConcertTrackIndex(index, playlist.length)
      if (failedUrls.has(playlist[index]!.url)) continue
      trackIndex = index
      media.src = playlist[trackIndex]!.url
      media.load?.()
      void attemptPlay()
      return
    }
    playing = false
  }

  function handleVisibility() {
    if (disposed) return
    if (visibilitySource?.visibilityState === 'hidden') {
      media.pause()
      playing = false
    } else if (active) {
      void attemptPlay()
    }
  }

  media.addEventListener('ended', handleEnded)
  media.addEventListener('error', handleError)
  visibilitySource?.addEventListener('visibilitychange', handleVisibility)
  media.loop = playlist.length === 1
  applyMute()
  interval = schedule(tick, gainUpdateMs)
  tick()
  syncShowMode()
  void attemptPlay()

  return {
    setActive(value: boolean) {
      if (disposed || active === value) return
      active = value
      applyMute()
      syncShowMode()
      if (!value) {
        playing = false
        media.pause()
      } else {
        void attemptPlay()
      }
    },
    setMuted(value: boolean) {
      if (disposed || muted === value) return
      muted = value
      applyMute()
    },
    isPlaying: () => playing && !disposed,
    currentTrackIndex: () => trackIndex,
    dispose() {
      if (disposed) return
      disposed = true
      playing = false
      if (interval !== undefined) cancel(interval)
      removeGestureListeners()
      visibilitySource?.removeEventListener('visibilitychange', handleVisibility)
      media.removeEventListener('ended', handleEnded)
      media.removeEventListener('error', handleError)
      try {
        media.pause()
        media.removeAttribute('src')
        media.load?.()
      } catch { /* element already detached */ }
      try { sourceNode?.disconnect() } catch { /* already disconnected */ }
      try { spatialGain?.disconnect() } catch { /* already disconnected */ }
      try { muteGain?.disconnect() } catch { /* already disconnected */ }
      try { void context?.close() } catch { /* context already closed */ }
      restoreSession?.()
    },
  }
}
