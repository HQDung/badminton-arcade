import type { youtubeStorage } from './fishingSave'

export interface Playables {
  game: Parameters<typeof youtubeStorage>[0] & {
    firstFrameReady(): void
    gameReady(): void
  }
  system: {
    isAudioEnabled(): boolean
    onAudioEnabledChange(callback: (enabled: boolean) => void): () => void
    onPause(callback: () => void): () => void
    onResume(callback: () => void): () => void
  }
}

export interface FishingLifecycle extends EventTarget {
  readonly hidden: boolean
}

export function playablesSession(system: Playables['system'], setMuted: (muted: boolean) => void) {
  const lifecycle = Object.assign(new EventTarget(), { hidden: false })
  let enabled = system.isAudioEnabled()
  let muted = false
  function syncAudio() {
    setMuted(muted || !enabled || lifecycle.hidden)
  }
  function pause(hidden: boolean) {
    if (lifecycle.hidden === hidden) return
    lifecycle.hidden = hidden
    syncAudio()
    lifecycle.dispatchEvent(new Event('visibilitychange'))
  }
  syncAudio()
  const unsubscribers = [
    system.onAudioEnabledChange(value => { enabled = value; syncAudio() }),
    system.onPause(() => pause(true)),
    system.onResume(() => pause(false)),
  ]
  return {
    lifecycle,
    mute(value: boolean) { muted = value; syncAudio() },
    dispose() { for (const unsubscribe of unsubscribers) unsubscribe() },
  }
}
