// Pure concert playlist and distance-falloff maths. No Babylon or DOM imports,
// so the renderer, the Web Audio player and the tests share one source of truth.

export type ConcertTrack = {
  readonly id: string
  readonly title: string
  readonly artist: string
  /** Bundled URL, resolved by Vite at build time. */
  readonly url: string
}

const thienLyUrl = new URL('../../../assets/concert/audio/thien-ly-oi-j97.mp3', import.meta.url).href
const songGioUrl = new URL('../../../assets/concert/audio/song-gio.mp3', import.meta.url).href
const bacPhanUrl = new URL('../../../assets/concert/audio/bac-phan.mp3', import.meta.url).href
const hongNhanUrl = new URL('../../../assets/concert/audio/hong-nhan.mp3', import.meta.url).href

// Add a track by appending one entry; playback order follows this array.
export const concertPlaylist: readonly ConcertTrack[] = Object.freeze([
  Object.freeze({
    id: 'hong-nhan',
    title: 'Hồng Nhan',
    artist: 'J97',
    url: hongNhanUrl,
  }),
  Object.freeze({
    id: 'bac-phan',
    title: 'Bạc Phận',
    artist: 'J97',
    url: bacPhanUrl,
  }),
  Object.freeze({
    id: 'song-gio',
    title: 'Sóng Gió',
    artist: 'J97',
    url: songGioUrl,
  }),
  Object.freeze({
    id: 'thien-ly-oi',
    title: 'Thiên Lý Ơi',
    artist: 'J97',
    url: thienLyUrl,
  }),
])

/** Full volume anywhere inside this radius: the stage, catwalk and crowd. */
export const concertStageNearRadius = 14
/** Silent at or beyond this radius. */
export const concertStageMaxRadius = 48

const gainFalloffPower = 1.6

export function nextConcertTrackIndex(current: number, length: number): number {
  if (!Number.isFinite(length) || length < 1) return 0
  const size = Math.max(1, Math.floor(length))
  if (size === 1) return 0
  const index = Number.isFinite(current) ? Math.floor(current) : 0
  return (((index + 1) % size) + size) % size
}

export function computeConcertStageGain(distanceMeters: number,
  nearRadius = concertStageNearRadius, maxRadius = concertStageMaxRadius): number {
  if (!Number.isFinite(distanceMeters) || !Number.isFinite(nearRadius) || !Number.isFinite(maxRadius)) return 0
  if (maxRadius <= nearRadius) return distanceMeters <= nearRadius ? 1 : 0
  if (distanceMeters <= nearRadius) return 1
  if (distanceMeters >= maxRadius) return 0
  const faded = 1 - (distanceMeters - nearRadius) / (maxRadius - nearRadius)
  return Math.pow(Math.min(1, Math.max(0, faded)), gainFalloffPower)
}
