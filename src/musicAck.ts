import type { ClubMusicState } from './multiplayer/clubProtocol'

export type MusicAckIntent = 'playing' | 'stopped'

export function sameMusicTrack(a: ClubMusicState, b: ClubMusicState) {
  return a.videoId === b.videoId && a.startSec === b.startSec && a.endSec === b.endSec
}

// undefined means "ignore this stale echo"; null means "clear local playback".
export function reconcileMusicAck(current: ClubMusicState | null, pending: ClubMusicState | null,
  ack: ClubMusicState | null, intent: MusicAckIntent): ClubMusicState | null | undefined {
  if (!ack) {
    if (intent === 'playing') return undefined
    return null
  }
  if (current && sameMusicTrack(current, ack)) return { ...ack, volume: current.volume }
  if (pending && sameMusicTrack(pending, ack)) return { ...ack, volume: pending.volume }
  return undefined
}
