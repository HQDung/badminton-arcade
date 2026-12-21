import {
  computeLoopOffsetSec, computeSpatialVolume, distanceTo, maxRadius,
  validateTrimRange, type MusicPoint,
} from '../musicMath'
import type { ClubMusicState, ClubPlayerSnapshot } from './clubProtocol'

type Player = {
  getDuration(): number
  getCurrentTime(): number
  getPlayerState(): number
  seekTo(seconds: number, allowSeekAhead: boolean): void
  playVideo(): void
  pauseVideo(): void
  setVolume(volume: number): void
  mute(): void
  unMute(): void
  destroy(): void
}
type YouTube = {
  Player: new (node: HTMLElement, options: {
    videoId: string
    width: number
    height: number
    playerVars: { playsinline: 1; origin: string }
    events: { onReady(): void; onError(): void; onAutoplayBlocked(): void; onStateChange(event: { data: number }): void }
  }) => Player
}
const unavailable = 'This video cannot be played here. Try another YouTube link.'
let loading: Promise<YouTube> | undefined

function youtube() {
  const api = window as Window & { YT?: YouTube; onYouTubeIframeAPIReady?: () => void }
  if (api.YT?.Player) return Promise.resolve(api.YT)
  if (loading) return loading
  loading = new Promise<YouTube>((resolve, reject) => {
    const script = document.createElement('script')
    const previous = api.onYouTubeIframeAPIReady
    function cleanup() {
      clearTimeout(timeout)
      api.onYouTubeIframeAPIReady = previous
      script.onerror = null
    }
    function fail() {
      cleanup()
      script.remove()
      loading = undefined
      reject(new Error('YouTube did not load. Check your connection and try again.'))
    }
    const timeout = setTimeout(fail, 12000)
    api.onYouTubeIframeAPIReady = () => {
      if (!api.YT?.Player) return fail()
      cleanup()
      resolve(api.YT)
      previous?.()
    }
    script.src = 'https://www.youtube.com/iframe_api'
    script.onerror = fail
    document.head.append(script)
  })
  return loading
}

export function usesDeviceVolume() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

type Positions = { self: MusicPoint; remotes: Map<string, MusicPoint> }
type Slot = {
  videoId: string
  track: ClubMusicState | null
  player?: Player
  ready: boolean
  volume: number
  applied: number
  blocked: boolean
  pendingStart?: boolean
  seekAfter?: number
  cancel?: () => void
  host?: HTMLElement
}

export class ClubMusic {
  private slots = new Map<string, Slot>()
  private remotes = new Map<string, ClubMusicState>()
  private spatial?: ReturnType<typeof setInterval>
  private watchdog?: ReturnType<typeof setInterval>
  private muted = false
  private visible = true
  private muteOthers = false
  private deviceVolume = usesDeviceVolume()
  private blocked = false
  private failed = new Map<string, number>()

  constructor(private events: {
    container: () => HTMLElement
    positions: () => Positions | undefined
    blocked: (blocked: boolean) => void
    error: (message: string, local: boolean) => void
  }) {}

  warm() {
    // Fetch will retry and surface the error if the network is still unavailable.
    void youtube().catch(() => {})
  }

  private release(id: string) {
    const slot = this.slots.get(id)
    if (!slot) return
    this.slots.delete(id)
    slot.cancel?.()
    slot.player?.destroy()
    slot.host?.remove()
    this.reportBlocked()
  }

  private reportBlocked() {
    const value = [...this.slots.values()].some(s => s.blocked && s.volume > 0)
    if (value !== this.blocked) this.events.blocked(this.blocked = value)
  }

  private async prepare(id: string, slot: Slot) {
    this.slots.set(id, slot)
    const yt = await youtube()
    if (this.slots.get(id) !== slot) throw new Error('Cancelled')
    const host = document.createElement('div')
    const node = document.createElement('div')
    host.append(node)
    this.events.container().append(host)
    slot.host = host
    return new Promise<number>((resolve, reject) => {
      let ready = false
      const end = Date.now() + 12000
      const timer = setInterval(() => {
        const duration = ready ? slot.player!.getDuration() : 0
        if (Number.isFinite(duration) && duration > 0) {
          clearInterval(timer)
          slot.cancel = undefined
          slot.ready = true
          resolve(duration)
        } else if (Date.now() >= end) fail()
      }, 100)
      function fail() {
        clearInterval(timer)
        reject(new Error(unavailable))
      }
      slot.cancel = fail
      try {
        slot.player = new yt.Player(node, {
          width: 200, height: 200, videoId: slot.videoId,
          playerVars: { playsinline: 1, origin: location.origin },
          events: {
            onReady: () => { ready = true },
            onStateChange: event => {
              if (event.data !== 1 || this.slots.get(id) !== slot || !slot.track) return
              // YouTube can discard volume commands sent before playback starts.
              slot.applied = -1
              this.gain(slot)
              if (slot.blocked) {
                slot.blocked = false
                this.reportBlocked()
              }
            },
            onError: () => {
              if (this.slots.get(id) !== slot) return
              if (!slot.ready) fail()
              else this.playbackError(id, slot)
            },
            onAutoplayBlocked: () => {
              if (this.slots.get(id) !== slot || !slot.track) return
              slot.blocked = true
              this.reportBlocked()
            },
          },
        })
      } catch { fail() }
    })
  }

  private playbackError(id: string, slot: Slot) {
    if (this.slots.get(id) !== slot) return
    if (slot.track) this.failed.set(id, slot.track.startedAtMs)
    this.release(id)
    if (id === 'self') this.schedule()
    this.events.error(unavailable, id === 'self')
  }

  async fetchSong(videoId: string) {
    // A local selection gets its own player; remote DJs keep theirs.
    this.release('self')
    const slot: Slot = { videoId, track: null, ready: false, volume: 0, applied: -1, blocked: false }
    const url = encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)
    try {
      const [duration, title] = await Promise.all([
        this.prepare('self', slot),
        fetch(`https://www.youtube.com/oembed?url=${url}&format=json`, { signal: AbortSignal.timeout(10000) })
          .then(async response => {
            if (!response.ok) throw new Error(unavailable)
            const data = await response.json()
            if (typeof data.title !== 'string' || !data.title.trim()) throw new Error(unavailable)
            return data.title.trim().slice(0, 160) as string
          }),
      ])
      if (this.slots.get('self') !== slot || duration < 2) throw new Error(unavailable)
      return { videoId, title, duration: Math.floor(duration) }
    } catch (error) {
      if (this.slots.get('self') === slot) this.release('self')
      this.schedule()
      throw error
    }
  }

  private gain(slot: Slot) {
    if (!slot.ready || !slot.player) return
    const volume = this.muted ? 0 : slot.volume
    if (slot.applied === volume) return
    if (!volume) slot.player.mute()
    else if (slot.applied <= 0) slot.player.unMute()
    if (!this.deviceVolume) slot.player.setVolume(volume)
    slot.applied = volume
  }

  private remoteVolume(distance: number, track: ClubMusicState) {
    if (this.muteOthers) return 0
    if (this.deviceVolume) return distance <= maxRadius * 0.75 && track.volume > 0 ? 100 : 0
    return computeSpatialVolume(distance, track.volume / 100, 1)
  }

  private start(slot: Slot, restart = false) {
    if (!slot.ready || !slot.player || !slot.track) return
    slot.pendingStart = !this.visible
    if (!this.visible) return
    const t = slot.track
    this.gain(slot)
    slot.seekAfter = performance.now() + 600
    slot.player.seekTo(restart ? t.startSec : computeLoopOffsetSec(t.startSec, t.endSec, t.startedAtMs, Date.now()), true)
    slot.player.playVideo()
  }

  setVisible(visible: boolean) {
    if (this.visible === visible) return
    this.visible = visible
    for (const slot of this.slots.values()) {
      if (!slot.ready || !slot.track || slot.blocked) continue
      if (!visible) slot.player?.pauseVideo()
      else this.start(slot)
    }
    this.schedule()
  }

  discardPreview() {
    const slot = this.slots.get('self')
    if (slot && !slot.track) {
      this.release('self')
      this.schedule()
    }
  }

  unlock() {
    for (const slot of this.slots.values()) {
      if (!slot.blocked) continue
      slot.blocked = false
      this.start(slot)
    }
    this.reportBlocked()
  }

  local(track: ClubMusicState | null) {
    const slot = this.slots.get('self')
    if (!slot?.ready || (track && slot.videoId !== track.videoId)) return
    const old = slot.track
    slot.track = track
    slot.volume = track?.volume ?? 0
    if (!track) {
      slot.player?.pauseVideo()
      slot.blocked = false
    } else if (!old || old.startSec !== track.startSec || old.endSec !== track.endSec) this.start(slot)
    this.gain(slot)
    this.schedule()
  }

  room(players: ClubPlayerSnapshot[]) {
    this.remotes.clear()
    for (const p of players) if (p.music?.playing) this.remotes.set(p.playerId, p.music)
    for (const id of this.failed.keys()) if (!this.remotes.has(id)) this.failed.delete(id)
    this.schedule()
  }

  setMuted(master: boolean, others: boolean) {
    this.muted = master
    this.muteOthers = others
    this.schedule()
  }

  private schedule() {
    this.mix()
    const remote = this.remotes.size > 0 && this.visible
    if (remote && !this.spatial) this.spatial = setInterval(() => this.mix(), 100)
    if (!remote) {
      clearInterval(this.spatial)
      this.spatial = undefined
    }
    if (remote || (this.visible && this.slots.get('self')?.track)) {
      this.watchdog ??= setInterval(() => this.loop(), 250)
    } else {
      clearInterval(this.watchdog)
      this.watchdog = undefined
    }
  }

  private mix() {
    const self = this.slots.get('self')
    if (self) this.gain(self)
    for (const id of [...this.slots.keys()]) {
      if (id !== 'self' && !this.remotes.has(id)) this.release(id)
    }
    const pos = this.remotes.size && this.visible ? this.events.positions() : undefined
    if (!pos) {
      this.reportBlocked()
      return
    }

    const candidates: { id: string; track: ClubMusicState; distance: number }[] = []
    for (const [id, track] of this.remotes) {
      const point = pos.remotes.get(id)
      if (!point || this.failed.get(id) === track.startedAtMs) continue
      const distance = distanceTo(pos.self, point)
      if (computeSpatialVolume(distance, track.volume / 100, 1) <= 0) continue
      candidates.push({ id, track, distance })
    }
    candidates.sort((a, b) => a.distance - b.distance)
    const selected = candidates.slice(0, 2)
    const selectedIds = new Set(selected.map(item => item.id))

    if (!selected.length) {
      // Keep a silent incumbent warm so walking back into range does not
      // recreate a YouTube player; sudden far jumps still stop the audio.
      for (const [id, slot] of this.slots) {
        if (id === 'self') continue
        slot.volume = 0
        this.gain(slot)
      }
      this.reportBlocked()
      return
    }

    for (const id of [...this.slots.keys()]) {
      if (id === 'self' || selectedIds.has(id)) continue
      this.release(id)
    }

    for (const item of selected) {
      const { id, track, distance } = item
      const volume = this.remoteVolume(distance, track)
      const slot = this.slots.get(id)
      if (!slot) {
        const next: Slot = { videoId: track.videoId, track, volume, ready: false, applied: -1, blocked: false }
        void this.prepare(id, next).then(duration => {
          if (this.slots.get(id) !== next) return
          if (!validateTrimRange(next.track!.startSec, next.track!.endSec, duration)) return this.playbackError(id, next)
          this.start(next)
        }).catch(() => this.playbackError(id, next))
        continue
      }
      if (slot.videoId !== track.videoId) {
        this.release(id)
        const next: Slot = { videoId: track.videoId, track, volume, ready: false, applied: -1, blocked: false }
        void this.prepare(id, next).then(duration => {
          if (this.slots.get(id) !== next) return
          if (!validateTrimRange(next.track!.startSec, next.track!.endSec, duration)) return this.playbackError(id, next)
          this.start(next)
        }).catch(() => this.playbackError(id, next))
        continue
      }
      const changed = slot.track?.startSec !== track.startSec || slot.track.endSec !== track.endSec
      slot.track = track
      slot.volume = volume
      this.gain(slot)
      if (changed && slot.ready) {
        if (validateTrimRange(track.startSec, track.endSec, slot.player!.getDuration())) this.start(slot)
        else this.playbackError(id, slot)
      }
    }
    this.reportBlocked()
  }

  private loop() {
    const now = performance.now()
    for (const slot of this.slots.values()) {
      const { player, track } = slot
      if (!player || !track || !slot.ready || slot.blocked || now < (slot.seekAfter ?? 0)) continue
      const state = player.getPlayerState()
      // A seek may land on an earlier keyframe. Let it play through instead of chasing the clock.
      if (state === 0 || (state === 1 && player.getCurrentTime() >= track.endSec - .15)) this.start(slot, true)
    }
  }

  dispose() {
    clearInterval(this.spatial)
    clearInterval(this.watchdog)
    this.spatial = this.watchdog = undefined
    for (const id of this.slots.keys()) this.release(id)
    this.remotes.clear()
  }
}
