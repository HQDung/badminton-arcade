// Pure background music catalog, station helpers, and polyphonic melody data.
// No DOM or Babylon imports so unit tests run deterministically.
import { concertPlaylist } from './games/tuan-tour/audio/playlist'

export type BgmStationId = 'all' | 'j97' | 'mtp' | 'newyear' | 'stage'

export type BgmNote = readonly [midi: number, beats: number]

export type BgmSynthScore = {
  readonly bpm: number
  readonly wave: 'triangle' | 'sine' | 'sawtooth'
  readonly shimmer?: boolean
  readonly melody: readonly BgmNote[]
  readonly bass: readonly BgmNote[]
}

export type BgmTrack = {
  readonly id: string
  readonly station: Exclude<BgmStationId, 'stage' | 'all'>
  readonly title: string
  readonly artist: string
  /** Local bundled MP3 URL when available. */
  readonly url?: string
  /** Official YouTube video ID for online playback. */
  readonly youtubeId?: string
  /** Built-in offline Web Audio synth arrangement (used for New Year and offline fallback). */
  readonly synth?: BgmSynthScore
}

export type BgmSelection = {
  station: BgmStationId
  trackId: string
  volume: number
  shuffle: boolean
}

export const bgmStorageKey = 'badminton-arcade.bgm'
export const bgmStations: readonly BgmStationId[] = ['all', 'j97', 'mtp', 'newyear', 'stage']

// MIDI note helper (A4 = 69 = 440 Hz; 0 = rest)
export function midiToHz(midi: number): number {
  if (!Number.isFinite(midi) || midi <= 0) return 0
  return 440 * Math.pow(2, (midi - 69) / 12)
}

// --- New Year & Holiday polyphonic synth arrangements (100% offline) ---
const jingleBellsScore: BgmSynthScore = {
  bpm: 132,
  wave: 'triangle',
  shimmer: true,
  melody: [
    [64, 1], [64, 1], [64, 2], [64, 1], [64, 1], [64, 2],
    [64, 1], [67, 1], [60, 1.5], [62, 0.5], [64, 4],
    [65, 1], [65, 1], [65, 1.5], [65, 0.5], [65, 1], [64, 1], [64, 1], [64, 0.5], [64, 0.5],
    [64, 1], [62, 1], [62, 1], [64, 1], [62, 2], [67, 2],
    [64, 1], [64, 1], [64, 2], [64, 1], [64, 1], [64, 2],
    [64, 1], [67, 1], [60, 1.5], [62, 0.5], [64, 4],
    [65, 1], [65, 1], [65, 1.5], [65, 0.5], [65, 1], [64, 1], [64, 1], [64, 0.5], [64, 0.5],
    [67, 1], [67, 1], [65, 1], [62, 1], [60, 4],
  ],
  bass: [
    [48, 2], [55, 2], [48, 2], [55, 2],
    [48, 2], [55, 2], [48, 2], [55, 2],
    [53, 2], [48, 2], [48, 2], [55, 2],
    [50, 2], [55, 2], [55, 4],
    [48, 2], [55, 2], [48, 2], [55, 2],
    [48, 2], [55, 2], [48, 2], [55, 2],
    [53, 2], [48, 2], [48, 2], [55, 2],
    [55, 2], [43, 2], [48, 4],
  ],
}

const happyNewYearScore: BgmSynthScore = {
  bpm: 96,
  wave: 'sine',
  shimmer: true,
  melody: [
    // Warm nostalgic New Year's ballad motif (C major -> Am -> F -> G)
    [67, 1], [72, 1.5], [71, 0.5], [69, 1], [67, 1], [64, 2], [0, 1],
    [64, 1], [69, 1.5], [67, 0.5], [65, 1], [64, 1], [62, 3], [0, 1],
    [62, 1], [65, 1.5], [64, 0.5], [62, 1], [60, 1], [64, 2], [67, 1],
    [69, 1.5], [67, 0.5], [65, 1], [62, 1], [60, 3], [0, 1],
    [72, 1.5], [74, 0.5], [76, 1.5], [72, 0.5], [71, 1.5], [69, 0.5], [67, 2],
    [69, 1.5], [71, 0.5], [72, 1.5], [69, 0.5], [67, 1.5], [64, 0.5], [62, 2],
    [65, 1.5], [67, 0.5], [69, 1.5], [65, 0.5], [64, 1.5], [62, 0.5], [60, 4],
  ],
  bass: [
    [48, 4], [48, 4], [45, 4], [43, 4],
    [41, 4], [48, 4], [43, 4], [48, 4],
    [48, 4], [45, 4], [41, 4], [43, 4],
    [41, 4], [43, 4], [48, 4],
  ],
}

const merryChristmasScore: BgmSynthScore = {
  bpm: 126,
  wave: 'triangle',
  shimmer: true,
  melody: [
    [62, 1], [67, 1], [67, 0.5], [69, 0.5], [67, 0.5], [66, 0.5], [64, 1], [64, 1],
    [64, 1], [69, 1], [69, 0.5], [71, 0.5], [69, 0.5], [67, 0.5], [66, 1], [62, 1],
    [62, 1], [71, 1], [71, 0.5], [72, 0.5], [71, 0.5], [69, 0.5], [67, 1], [64, 1],
    [62, 0.5], [62, 0.5], [64, 1], [69, 1], [66, 1], [67, 2], [0, 1],
  ],
  bass: [
    [43, 3], [48, 3], [50, 3], [47, 3],
    [40, 3], [45, 3], [50, 3], [43, 3],
  ],
}

const auldLangSyneScore: BgmSynthScore = {
  bpm: 92,
  wave: 'sine',
  melody: [
    [60, 1], [65, 1.5], [64, 0.5], [65, 1], [69, 1],
    [67, 1.5], [65, 0.5], [67, 1], [69, 1],
    [65, 1.5], [65, 0.5], [69, 1], [72, 1], [74, 3], [0, 1],
    [74, 1], [72, 1.5], [69, 0.5], [69, 1], [65, 1],
    [67, 1.5], [65, 0.5], [67, 1], [69, 1],
    [65, 1.5], [62, 0.5], [62, 1], [60, 1], [65, 3], [0, 1],
  ],
  bass: [
    [41, 4], [48, 4], [41, 4], [46, 4],
    [41, 4], [48, 4], [46, 4], [41, 4],
  ],
}

// Warm pentatonic pop-synth fallback motifs for Sơn Tùng M-TP when offline/YouTube is unavailable
const mtpPopFallback = (bpm: number, root: number): BgmSynthScore => ({
  bpm,
  wave: 'triangle',
  melody: [
    [root, 1], [root + 3, 1], [root + 5, 1.5], [root + 7, 0.5], [root + 10, 2], [root + 7, 1], [root + 5, 1],
    [root + 3, 1.5], [root + 5, 0.5], [root + 3, 1], [root, 1], [root - 2, 2], [0, 2],
    [root + 7, 1], [root + 10, 1], [root + 12, 1.5], [root + 10, 0.5], [root + 7, 2], [root + 5, 2],
    [root + 3, 1.5], [root + 5, 0.5], [root + 7, 1], [root + 3, 1], [root, 4],
  ],
  bass: [
    [root - 12, 4], [root - 15, 4], [root - 17, 4], [root - 14, 4],
    [root - 12, 4], [root - 15, 4], [root - 17, 4], [root - 12, 4],
  ],
})

const j97Tracks: readonly BgmTrack[] = concertPlaylist.map((t) => ({
  id: t.id,
  station: 'j97' as const,
  title: t.title,
  artist: t.artist,
  url: t.url,
}))

const mtpTracks: readonly BgmTrack[] = [
  {
    id: 'lac-troi',
    station: 'mtp',
    title: 'Lạc Trôi',
    artist: 'Sơn Tùng M-TP',
    youtubeId: 'Llw9Q6akRo4',
    synth: mtpPopFallback(104, 62),
  },
  {
    id: 'hay-trao-cho-anh',
    station: 'mtp',
    title: 'Hãy Trao Cho Anh',
    artist: 'Sơn Tùng M-TP',
    youtubeId: 'knW7-x7Y7RE',
    synth: mtpPopFallback(116, 65),
  },
  {
    id: 'noi-nay-co-anh',
    station: 'mtp',
    title: 'Nơi Này Có Anh',
    artist: 'Sơn Tùng M-TP',
    youtubeId: 'FN7ALfpGxiI',
    synth: mtpPopFallback(108, 60),
  },
  {
    id: 'chay-ngay-di',
    station: 'mtp',
    title: 'Chạy Ngay Đi',
    artist: 'Sơn Tùng M-TP',
    youtubeId: '32sYGCOYJUM',
    synth: mtpPopFallback(122, 57),
  },
  {
    id: 'chung-ta-cua-hien-tai',
    station: 'mtp',
    title: 'Chúng Ta Của Hiện Tại',
    artist: 'Sơn Tùng M-TP',
    youtubeId: 'e_CvvgmCoOU',
    synth: mtpPopFallback(96, 64),
  },
  {
    id: 'co-chac-yeu-la-day',
    station: 'mtp',
    title: 'Có Chắc Yêu Là Đây',
    artist: 'Sơn Tùng M-TP',
    youtubeId: '6t-MjBazs3o',
    synth: mtpPopFallback(110, 67),
  },
  {
    id: 'muon-roi-ma-sao-con',
    station: 'mtp',
    title: 'Muộn Rồi Mà Sao Còn',
    artist: 'Sơn Tùng M-TP',
    youtubeId: 'xbuEDG_hcmg',
    synth: mtpPopFallback(106, 65),
  },
  {
    id: 'dung-lam-trai-tim-anh-dau',
    station: 'mtp',
    title: 'Đừng Làm Trái Tim Anh Đau',
    artist: 'Sơn Tùng M-TP',
    youtubeId: 'abPmZCZZrFA',
    synth: mtpPopFallback(112, 62),
  },
  {
    id: 'em-cua-ngay-hom-qua',
    station: 'mtp',
    title: 'Em Của Ngày Hôm Qua',
    artist: 'Sơn Tùng M-TP',
    youtubeId: 'wyBw4S9X_rI',
    synth: mtpPopFallback(120, 60),
  },
  {
    id: 'con-mua-ngang-qua',
    station: 'mtp',
    title: 'Cơn Mưa Ngang Qua',
    artist: 'Sơn Tùng M-TP',
    youtubeId: 'JQwLF3fsGY0',
    synth: mtpPopFallback(118, 64),
  },
]

const newYearTracks: readonly BgmTrack[] = [
  {
    id: 'jingle-bells',
    station: 'newyear',
    title: 'Jingle Bells',
    artist: 'Holiday Classics',
    youtubeId: '3CWJNqyub3o',
    synth: jingleBellsScore,
  },
  {
    id: 'happy-new-year',
    station: 'newyear',
    title: 'Happy New Year',
    artist: 'ABBA',
    youtubeId: '3Uo0JAUWijM',
    synth: happyNewYearScore,
  },
  {
    id: 'merry-christmas',
    station: 'newyear',
    title: 'We Wish You a Merry Christmas',
    artist: 'Holiday Classics',
    youtubeId: 'g-OF7KGyDis',
    synth: merryChristmasScore,
  },
  {
    id: 'auld-lang-syne',
    station: 'newyear',
    title: 'Auld Lang Syne',
    artist: 'New Year Classics',
    youtubeId: 'acxnmaVTlZA',
    synth: auldLangSyneScore,
  },
  {
    id: 'last-christmas',
    station: 'newyear',
    title: 'Last Christmas',
    artist: 'Wham!',
    youtubeId: 'E8gmARGvPlI',
    synth: happyNewYearScore,
  },
  {
    id: 'all-i-want-for-christmas',
    station: 'newyear',
    title: 'All I Want For Christmas Is You',
    artist: 'Mariah Carey',
    youtubeId: 'yXQViedphgc',
    synth: jingleBellsScore,
  },
  {
    id: 'tet-dong-day',
    station: 'newyear',
    title: 'Tết Đong Đầy',
    artist: 'KHOA x Kay Trần',
    youtubeId: 'gOtfJ151ue4',
    synth: merryChristmasScore,
  },
  {
    id: 'ngay-tet-que-em',
    station: 'newyear',
    title: 'Ngày Tết Quê Em',
    artist: 'V.Music',
    youtubeId: 'dAdf1yofqmg',
    synth: jingleBellsScore,
  },
]

export const bgmCatalog: readonly BgmTrack[] = [...j97Tracks, ...mtpTracks, ...newYearTracks]

export function tracksForStation(station: BgmStationId): readonly BgmTrack[] {
  if (station === 'stage') return []
  if (station === 'all') return bgmCatalog
  return bgmCatalog.filter((t) => t.station === station)
}

export function findBgmTrack(station: BgmStationId, trackId: string): BgmTrack | undefined {
  const list = tracksForStation(station)
  return list.find((t) => t.id === trackId) ?? list[0]
}

export function stepBgmTrack(station: BgmStationId, trackId: string, delta: 1 | -1): BgmTrack | undefined {
  const list = tracksForStation(station)
  if (!list.length) return undefined
  const idx = Math.max(0, list.findIndex((t) => t.id === trackId))
  return list[(idx + delta + list.length) % list.length]
}

export function pickNextBgmTrack(
  station: BgmStationId,
  currentTrackId: string,
  shuffle: boolean,
  rng: () => number = Math.random,
): BgmTrack | undefined {
  const list = tracksForStation(station)
  if (!list.length) return undefined
  if (!shuffle || list.length === 1) return stepBgmTrack(station, currentTrackId, 1)
  const pool = list.filter((t) => t.id !== currentTrackId)
  const idx = Math.min(pool.length - 1, Math.max(0, Math.floor(rng() * pool.length)))
  return pool[idx] ?? list[0]
}

export const defaultBgmSelection = (): BgmSelection => ({
  station: 'all',
  trackId: '',
  volume: 65,
  shuffle: true,
})

export function readBgmSelection(raw: string | null): BgmSelection {
  if (!raw) return defaultBgmSelection()
  try {
    const parsed = JSON.parse(raw) as Partial<BgmSelection>
    const station: BgmStationId = parsed.station === 'all' || parsed.station === 'j97' || parsed.station === 'mtp' || parsed.station === 'newyear' || parsed.station === 'stage'
      ? parsed.station
      : 'all'
    const track = parsed.trackId ? tracksForStation(station).find((t) => t.id === parsed.trackId) : undefined
    const volume = typeof parsed.volume === 'number' && Number.isFinite(parsed.volume)
      ? Math.max(0, Math.min(100, Math.round(parsed.volume)))
      : 65
    const shuffle = typeof parsed.shuffle === 'boolean' ? parsed.shuffle : true
    return { station, trackId: track?.id ?? '', volume, shuffle }
  } catch {
    return defaultBgmSelection()
  }
}
