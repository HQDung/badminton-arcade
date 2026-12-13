import { fishingEvents, fishingTime, type Rod, type Spot, fishingGoal, fishingHeight, fishingWidth, rodX, rodY, giantBits, orders, type FestivalProgress, type CatchKind, type Fish, type FishingRun } from './fishing.hot'

// Keep the phone sprite size, then scale with the shorter constrained dimension.
export function fishingSpriteScale(width: number, height: number) {
  const fittedWidth = Math.min(width, height * fishingWidth / fishingHeight)
  return Math.max(1, fittedWidth / 440)
}

export const fishSizes = {
  minnow: 16, puffer: 32, gold: 49, boot: 0, can: 0, tire: 0, bomb: 0, shield: 0, grouper: 180, balloon: 95, tuna: 230, shark: 340, whale: 1250,
}
export type FishRecords = Partial<Record<CatchKind, number>>
export const recordsKey = 'badminton-arcade.fishing-records'
export const recordsEvent = 'fishing-records'
export function readRecords(value: string | null): FishRecords {
  const records: FishRecords = {}
  try {
    const saved = JSON.parse(value ?? '{}')
    for (const kind of Object.keys(fishSizes) as CatchKind[]) {
      if (Number.isSafeInteger(saved?.[kind]) && saved[kind] > 0 && saved[kind] <= fishSizes[kind]) records[kind] = saved[kind]
    }
  } catch { /* Start a fresh log. */ }
  return records
}
export function loadRecords() {
  try { return readRecords(localStorage.getItem(recordsKey)) } catch { return {} }
}

export function makeFishingRun(seed: number, festival: FestivalProgress = { motor: false, album: 0 }, spot: Spot = 'sea', rod: Rod = festival.motor ? 'motor' : 'bamboo'): FishingRun {
  let state = seed >>> 0

  function fish(kind: CatchKind, y: number, span: number, speed: number, start?: number, center = rodX): Fish {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    const offset = start ?? state / 2 ** 32 * Math.PI * 2
    const cm = Math.round(fishSizes[kind] * (0.55 + state / 2 ** 32 * 0.45))
    if (spot === 'pond') speed *= 0.72
    if (spot === 'river') speed *= 1.2
    return { kind, cm, readyAt: 0, x: center + span * Math.sin(offset), y, center, span, speed, offset, direction: Math.cos(offset) >= 0 ? 1 : -1 }
  }

  const first = (seed >>> 0) % fishingEvents.length
  const second = (first + 1 + ((seed >>> 8) % (fishingEvents.length - 1))) % fishingEvents.length
  const giant = !(festival.album & 1) ? 'grouper' : !(festival.album & 2) ? 'balloon'
    : !(festival.album & 4) ? 'tuna' : !(festival.album & 8) ? 'whale'
    : (['grouper', 'balloon', 'tuna', 'whale'] as const)[seed >>> 0 & 3]
  return {
    seed, spot, rod: (rod === 'motor' && !festival.motor) || (rod === 'precision' && !festival.album) ? 'bamboo' : rod,
    events: [fishingEvents[first], fishingEvents[second]], eventIndex: 0, event: null, eventEnd: 0,
    limit: fishingTime, lastSize: 0, puffed: false,
    festival, dockReaction: null, orderAt: -Infinity, frenzyUntil: 0, awarded: 0, order: orders[(seed >>> 0) % orders.length], bestCombo: 0, combo: 0, lastCatch: null, missSide: 0, missGap: Infinity, held: false, fightAt: 0, landAt: 0, beatAt: 0, pulled: 0, beatPull: 0, slack: 0, beats: 0, cleanBeats: 0, slips: 0, strained: false,
    guided: festival.album === 0, anchor: festival.album !== 0, tugs: 0, tugAt: 0,
    phase: 'aim', started: false, elapsed: 0, motion: 0, carry: 0,
    angle: 0, aimPhase: 0, waterScale: 1, distance: 0, castElapsed: 0, hookX: rodX, hookY: rodY,
    lateSchool: false, shield: false, safeUntil: 0, squidIn: 2400, inkLeft: 0, inkSide: 1,
    blastAt: -Infinity, blastX: 0, blastY: 0, blockedAt: -Infinity,
    fish: [
      fish('minnow', 191, 155, 0.00063, -0.04),
      fish('minnow', 218, 133, 0.00064, -1.88),
      fish('puffer', 284, 164, 0.00087),
      fish('boot', 252, 149, 0.00041, 1.3),
      fish('minnow', 164, 92, 0.00061, 1.24, 362),
      fish('puffer', 388, 209, 0.00076),
      fish('gold', 439, 258, 0.00145),
      fish('gold', 479, 269, 0.0012),
      fish(giant, 422, 192, 0.00056),
      fish('puffer', 301, 166, 0.00087, 0.65),
      fish('gold', 421, 250, 0.00145, 1.22),
      ...(spot === 'night' ? [fish('gold', 330, 224, 0.0017)] : []),
      ...(festival.album ? [fish('shark', 349, 241, 0.00089)] : []),
      { ...fish('can', 318, 190, 0.00068), unlock: 250 },
      { ...fish('tire', 372, 230, 0.00053), unlock: 500 },
      { ...fish('can', 237, 198, 0.00081), unlock: 800 },
      { ...fish('tire', 465, 220, 0.00061), unlock: 1200 },
      { ...fish('bomb', 349, 214, 0.00052), unlock: 250 },
      { ...fish('bomb', 407, 250, 0.00064), unlock: 800 },
      { ...fish('bomb', 275, 172, 0.00076), unlock: 1200 },
      { ...fish('shield', 215, 174, 0.0011), unlock: 250 },
      ...Array.from({ length: 4 }, (_, i) => ({
        ...fish('minnow', 250, 210, 0.001, 0.5 + i * 1.6), visitor: true, readyAt: Infinity,
      })),
    ],
    runaway: null, caught: null, count: { minnow: 0, puffer: 0, gold: 0, boot: 0, can: 0, tire: 0, bomb: 0, shield: 0, grouper: 0, balloon: 0, tuna: 0, whale: 0, shark: 0 }, score: 0, feedback: null, feedbackAt: -Infinity,
  }
}

export function readFestival(value: string | null): FestivalProgress {
  try {
    const saved = JSON.parse(value ?? 'null')
    return { motor: saved?.motor === true, album: Number.isInteger(saved?.album) ? saved.album & 31 : 0 }
  } catch {
    return { motor: false, album: 0 }
  }
}

export function festivalProgress(run: FishingRun, previous: FestivalProgress): FestivalProgress {
  let album = previous.album
  for (const kind of ['grouper', 'balloon', 'tuna', 'whale', 'shark'] as const) {
    if (run.count[kind]) album |= giantBits[kind]
  }
  return { album, motor: previous.motor || run.score >= fishingGoal }
}

export const festivalReturnEvent = 'fishing-festival-return'
export function takeFestivalReturn(run: FishingRun) {
  const reaction = run.dockReaction
  run.dockReaction = null
  return reaction
}
export const fishingPhotosEvent = 'fishing-festival-photos'
export const fishingPhotoKey = 'badminton-arcade.fishing-photos'
export const fishingCuriosKey = 'badminton-arcade.fishing-curios'
export const festivalKey = 'badminton-arcade.fishing-festival'
export const festivalProgressEvent = 'fishing-festival-progress'

export function loadFestival() {
  try { return readFestival(localStorage.getItem(festivalKey)) }
  catch { return readFestival(null) }
}
