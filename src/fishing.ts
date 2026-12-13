import { fishingHeight, fishingWidth, rodX, rodY, giantBits, ingredients, type FestivalProgress, type CatchKind, type Fish, type FishingRun } from './fishing.hot'

// Keep the phone sprite size, then scale with the shorter constrained dimension.
export function fishingSpriteScale(width: number, height: number) {
  const fittedWidth = Math.min(width, height * fishingWidth / fishingHeight)
  return Math.max(1, fittedWidth / 440)
}

export function makeFishingRun(seed: number, festival: FestivalProgress = { motor: false, album: 0 }): FishingRun {
  let state = seed >>> 0

  function fish(kind: CatchKind, y: number, span: number, speed: number, start?: number, center = rodX): Fish {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    const offset = start ?? state / 2 ** 32 * Math.PI * 2
    return { kind, readyAt: 0, x: center + span * Math.sin(offset), y, center, span, speed, offset, direction: Math.cos(offset) >= 0 ? 1 : -1 }
  }

  const giant = !(festival.album & 1) ? 'grouper' : !(festival.album & 2) ? 'balloon'
    : !(festival.album & 4) ? 'tuna' : !(festival.album & 8) ? 'whale'
    : (['grouper', 'balloon', 'tuna', 'whale'] as const)[seed >>> 0 & 3]
  return {
    festival, dockReaction: null, orderAt: -Infinity, order: ingredients[(seed >>> 0) % ingredients.length], bestCombo: 0, combo: 0, lastCatch: null, missSide: 0, missGap: Infinity, held: false, fightAt: 0, landAt: 0, beatAt: 0, pulled: 0, beatPull: 0, slack: 0, beats: 0, cleanBeats: 0, slips: 0, strained: false,
    guided: festival.album === 0, anchor: festival.album !== 0, tugs: 0, tugAt: 0,
    phase: 'aim', started: false, elapsed: 0, motion: 0, carry: 0,
    angle: 0, aimPhase: 0, waterScale: 1, distance: 0, castElapsed: 0, hookX: rodX, hookY: rodY,
    lateSchool: false,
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
      ...(festival.album ? [fish('shark', 349, 241, 0.00089)] : []),
    ],
    runaway: null, caught: null, count: { minnow: 0, puffer: 0, gold: 0, boot: 0, grouper: 0, balloon: 0, tuna: 0, whale: 0, shark: 0 }, score: 0, feedback: null, feedbackAt: -Infinity,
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
  return { album, motor: previous.motor || run.score >= 500 }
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
