// Background music player supporting:
// 1) Bundled MP3 tracks (J97)
// 2) YouTube IFrame playback (Sơn Tùng M-TP) with seamless offline synth fallback
// 3) Polyphonic Web Audio synth arrangements (New Year / Holiday classics)
import { findBgmTrack, midiToHz, pickNextBgmTrack, type BgmSelection, type BgmSynthScore, type BgmTrack } from './bgm'

export type BgmPlayerOptions = {
  muted: boolean
  onTrackChange?: (track: BgmTrack | null) => void
}

export type BgmPlayerHandle = {
  apply: (selection: BgmSelection) => void
  next: () => void
  setMuted: (muted: boolean) => void
  dispose: () => void
}

type YtPlayerLike = {
  loadVideoById: (id: string) => void
  playVideo: () => void
  stopVideo: () => void
  setVolume: (v: number) => void
  mute: () => void
  unMute: () => void
  destroy: () => void
}

type YtGlobal = {
  YT?: {
    Player?: new (el: HTMLElement, opts: Record<string, unknown>) => YtPlayerLike
    PlayerState?: { ENDED: number }
  }
  onYouTubeIframeAPIReady?: () => void
}

let ytApiPromise: Promise<boolean> | null = null

function loadYouTubeApi(): Promise<boolean> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return Promise.resolve(false)
  const g = window as unknown as YtGlobal
  if (g.YT?.Player) return Promise.resolve(true)
  if (ytApiPromise) return ytApiPromise
  ytApiPromise = new Promise((resolve) => {
    const timer = window.setTimeout(() => resolve(false), 6000)
    const prev = g.onYouTubeIframeAPIReady
    g.onYouTubeIframeAPIReady = () => {
      window.clearTimeout(timer)
      prev?.()
      resolve(Boolean(g.YT?.Player))
    }
    const script = document.createElement('script')
    script.src = 'https://www.youtube.com/iframe_api'
    script.async = true
    script.onerror = () => {
      window.clearTimeout(timer)
      resolve(false)
    }
    document.head.appendChild(script)
  })
  return ytApiPromise
}

export function createBgmPlayer(options: BgmPlayerOptions): BgmPlayerHandle {
  let muted = options.muted
  let selection: BgmSelection = { station: 'stage', trackId: '', volume: 65, shuffle: true }
  let currentTrack: BgmTrack | null = null
  let disposed = false
  let ytPlaying = false

  // 1) HTMLAudioElement for bundled MP3 tracks
  let audioEl: HTMLAudioElement | null = null

  // 2) Web Audio synth scheduler for New Year & offline fallback
  let audioCtx: AudioContext | null = null
  let synthTimer: number | null = null
  let synthMelIdx = 0
  let synthBassIdx = 0
  let synthNextMel = 0
  let synthNextBass = 0
  let activeSynthScore: BgmSynthScore | null = null

  // 3) Hidden YouTube IFrame player for Sơn Tùng M-TP online tracks
  let ytContainer: HTMLDivElement | null = null
  let ytPlayer: YtPlayerLike | null = null
  let ytReady = false
  let pendingYtId: string | null = null

  function ensureAudioCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return null
    if (!audioCtx) audioCtx = new AC()
    if (audioCtx.state === 'suspended') void audioCtx.resume().catch(() => {})
    return audioCtx
  }

  function stopMp3() {
    if (!audioEl) return
    try {
      audioEl.pause()
      audioEl.removeAttribute('src')
      audioEl.load()
    } catch { /* ignore */ }
  }

  function stopSynth() {
    if (synthTimer !== null) {
      window.clearInterval(synthTimer)
      synthTimer = null
    }
    activeSynthScore = null
  }

  function stopYouTube() {
    pendingYtId = null
    if (ytPlayer && ytReady) {
      try { ytPlayer.stopVideo() } catch { /* ignore */ }
    }
  }

  function stopAll() {
    stopMp3()
    stopSynth()
    stopYouTube()
  }

  function playSynthTone(ctx: AudioContext, hz: number, start: number, dur: number, gainPeak: number, type: OscillatorType) {
    if (hz <= 0 || muted) return
    const vol = (selection.volume / 100) * gainPeak
    if (vol <= 0.0005) return
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(hz, start)
    g.gain.setValueAtTime(0.0001, start)
    g.gain.linearRampToValueAtTime(vol, start + 0.015)
    g.gain.exponentialRampToValueAtTime(0.0001, start + Math.max(0.05, dur * 0.92))
    osc.connect(g)
    g.connect(ctx.destination)
    osc.start(start)
    osc.stop(start + dur + 0.03)
  }

  function startSynth(score: BgmSynthScore) {
    stopSynth()
    const ctx = ensureAudioCtx()
    if (!ctx) return
    activeSynthScore = score
    synthMelIdx = 0
    synthBassIdx = 0
    const now = ctx.currentTime + 0.06
    synthNextMel = now
    synthNextBass = now

    const scheduleAhead = 0.25
    const pump = () => {
      if (disposed || !activeSynthScore || !audioCtx) return
      if (audioCtx.state === 'suspended') void audioCtx.resume().catch(() => {})
      const beatSec = 60 / activeSynthScore.bpm
      const limit = audioCtx.currentTime + scheduleAhead

      while (synthNextMel < limit) {
        const [midi, beats] = activeSynthScore.melody[synthMelIdx]
        const dur = beats * beatSec
        if (midi > 0) {
          playSynthTone(audioCtx, midiToHz(midi), synthNextMel, dur, 0.13, activeSynthScore.wave)
          if (activeSynthScore.shimmer) {
            playSynthTone(audioCtx, midiToHz(midi + 12), synthNextMel + 0.01, dur * 0.55, 0.035, 'sine')
          }
        }
        synthNextMel += dur
        synthMelIdx = (synthMelIdx + 1) % activeSynthScore.melody.length
      }

      while (synthNextBass < limit) {
        const [midi, beats] = activeSynthScore.bass[synthBassIdx]
        const dur = beats * beatSec
        if (midi > 0) {
          playSynthTone(audioCtx, midiToHz(midi), synthNextBass, dur, 0.09, 'sine')
        }
        synthNextBass += dur
        synthBassIdx = (synthBassIdx + 1) % activeSynthScore.bass.length
      }
    }

    pump()
    synthTimer = window.setInterval(pump, 90)
  }

  function advanceTrack() {
    if (disposed || selection.station === 'stage') return
    const next = pickNextBgmTrack(selection.station, currentTrack?.id ?? '', selection.shuffle)
    if (!next) return
    selection = { ...selection, trackId: next.id }
    playTrack(next)
  }

  function startMp3(url: string) {
    if (typeof Audio === 'undefined') return
    if (!audioEl) {
      audioEl = new Audio()
      audioEl.preload = 'auto'
      audioEl.addEventListener('ended', () => advanceTrack())
    }
    audioEl.src = url
    audioEl.volume = selection.volume / 100
    audioEl.muted = muted
    void audioEl.play().catch(() => { /* waits for user gesture */ })
  }

  function startYouTube(videoId: string, fallbackSynth?: BgmSynthScore) {
    pendingYtId = videoId
    void loadYouTubeApi().then((ok) => {
      if (disposed || pendingYtId !== videoId) return
      if (!ok) {
        if (fallbackSynth) startSynth(fallbackSynth)
        return
      }
      const g = window as unknown as YtGlobal
      const PlayerCtor = g.YT?.Player
      if (!PlayerCtor) {
        if (fallbackSynth) startSynth(fallbackSynth)
        return
      }
      if (!ytPlayer) {
        ytContainer = document.createElement('div')
        ytContainer.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;left:-9999px;top:-9999px;'
        const mount = document.createElement('div')
        ytContainer.appendChild(mount)
        document.body.appendChild(ytContainer)
        ytPlayer = new PlayerCtor(mount, {
          width: 1,
          height: 1,
          videoId,
          playerVars: { autoplay: 1, controls: 0, playsinline: 1 },
          events: {
            onReady: (ev: { target: YtPlayerLike }) => {
              ytReady = true
              if (disposed || !pendingYtId) {
                ev.target.stopVideo()
                return
              }
              ev.target.setVolume(selection.volume)
              if (muted) ev.target.mute()
              else ev.target.unMute()
              ev.target.playVideo()
            },
            onStateChange: (ev: { data: number }) => {
              ytPlaying = ev.data === 1
              if (ev.data === g.YT?.PlayerState?.ENDED) advanceTrack()
            },
            onError: () => {
              // Seamless fallback to offline synth if embed is blocked or offline
              if (!disposed && fallbackSynth && pendingYtId === videoId) startSynth(fallbackSynth)
            },
          },
        })
      } else if (ytReady) {
        ytPlayer.loadVideoById(videoId)
        ytPlayer.setVolume(selection.volume)
        if (muted) ytPlayer.mute()
        else ytPlayer.unMute()
        ytPlayer.playVideo()
      }
    })
  }

  function playTrack(track: BgmTrack | null) {
    stopAll()
    currentTrack = track
    options.onTrackChange?.(track)
    if (!track || disposed) return
    if (track.url) {
      startMp3(track.url)
    } else if (track.youtubeId) {
      startYouTube(track.youtubeId, track.synth)
    } else if (track.synth) {
      startSynth(track.synth)
    }
  }

  function syncVolumeAndMute() {
    if (audioEl) {
      audioEl.volume = selection.volume / 100
      audioEl.muted = muted
    }
    if (ytPlayer && ytReady) {
      try {
        ytPlayer.setVolume(selection.volume)
        if (muted) ytPlayer.mute()
        else ytPlayer.unMute()
      } catch { /* ignore */ }
    }
  }

  // Unlock MP3, YouTube, and Web Audio on the very first user gesture so BGM auto-plays reliably
  const onGesture = () => {
    if (disposed || selection.station === 'stage' || muted) return
    if (audioEl && audioEl.paused && currentTrack?.url) {
      void audioEl.play().catch(() => {})
    }
    if (ytPlayer && ytReady && pendingYtId && !ytPlaying) {
      try {
        ytPlayer.unMute()
        ytPlayer.setVolume(selection.volume)
        ytPlayer.playVideo()
      } catch { /* ignore */ }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      void audioCtx.resume().catch(() => {})
    }
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('pointerdown', onGesture, true)
    document.addEventListener('pointerup', onGesture, true)
    document.addEventListener('click', onGesture, true)
    document.addEventListener('keydown', onGesture, true)
  }

  return {
    apply(next: BgmSelection) {
      if (disposed) return
      const prevTrackId = currentTrack?.id ?? ''
      const prevStation = selection.station
      selection = next
      if (next.station === 'stage') {
        playTrack(null)
        return
      }
      const track = next.trackId
        ? (findBgmTrack(next.station, next.trackId) ?? null)
        : (pickNextBgmTrack(next.station, prevTrackId, next.shuffle) ?? null)
      if (next.station !== prevStation || (track?.id ?? '') !== prevTrackId) {
        if (track) selection = { ...selection, trackId: track.id }
        playTrack(track)
      } else {
        syncVolumeAndMute()
      }
    },
    next() {
      advanceTrack()
    },
    setMuted(nextMuted: boolean) {
      muted = nextMuted
      syncVolumeAndMute()
    },
    dispose() {
      if (disposed) return
      disposed = true
      stopAll()
      if (typeof document !== 'undefined') {
        document.removeEventListener('pointerdown', onGesture, true)
        document.removeEventListener('pointerup', onGesture, true)
        document.removeEventListener('click', onGesture, true)
        document.removeEventListener('keydown', onGesture, true)
      }
      if (ytPlayer) {
        try { ytPlayer.destroy() } catch { /* ignore */ }
        ytPlayer = null
      }
      if (ytContainer) {
        ytContainer.remove()
        ytContainer = null
      }
      if (audioCtx) {
        void audioCtx.close().catch(() => {})
        audioCtx = null
      }
      audioEl = null
    },
  }
}
