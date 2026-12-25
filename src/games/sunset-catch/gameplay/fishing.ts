import type { Gear } from './fishingRods'
import { applyTideStreak } from './fishingRetention'
import { stageNumber } from '../modes/pond/adventure'
import { powers, type Power, type Slot } from './fishingPowers.hot'
import { markSurfacing, swimX } from '../modes/voyage/voyage.hot'
import { pondStages, regions, regionSize } from '../modes/pond/pond.hot'
import { fishingAimTarget, fishingEvents, fishingTime, stepFishing, weathers, type Rod, type Spot, type Weather, fishingGoal, fishingHeight, fishingWidth, rodX, rodY, waterline, giantBits, orders, type FestivalProgress, type CatchKind, type Fish, type FishingRun } from './fishing.hot'

// Share extra portrait height with the pier. Target 38% of the actual viewport height on portrait screens.
export function fishingShoreScale(
  availableHeight: number,
  shoreLift = 0,
  portrait = false,
  viewportTop = 0,
  viewportHeight = availableHeight + shoreLift + viewportTop,
) {
  const base = Math.min(1.95, availableHeight / fishingHeight)
  if (!portrait) return base
  const target = (viewportHeight * 0.38 - viewportTop - shoreLift) / waterline
  return Math.max(0.45, target)
}

// Keep the phone sprite size, then scale with the shorter constrained dimension.
export function fishingSpriteScale(width: number, height: number) {
  const fittedWidth = Math.min(width, height * fishingWidth / fishingHeight)
  return Math.max(1, fittedWidth / 440)
}

export const fishSizes = {
  minnow: 16, puffer: 32, gold: 49, boot: 0, can: 0, tire: 0, bomb: 0, shield: 0, grouper: 180, balloon: 95, tuna: 230, shark: 340, whale: 1250,
}
export type FishRecords = Partial<Record<CatchKind, number>>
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

export const weatherNames: Record<Weather, string> = {
  clear: 'Clear Sky',
  breeze: 'Tailwind',
  rain: 'Rain Shower',
  mist: 'Silver Mist',
}

export const prismWeatherBySpot: Record<Spot, Weather> = {
  pond: 'rain',
  sea: 'breeze',
  river: 'clear',
  night: 'mist',
}

export function spotWeather(seed: number, spot: Spot): Weather {
  const spotShift = spot === 'pond' ? 0 : spot === 'sea' ? 1 : spot === 'river' ? 2 : 3
  const mixed = (Math.imul((seed >>> 0) + spotShift * 7919, 2654435761) >>> 28) & 3
  return weathers[mixed]
}

export function nextWeatherSeed(spot: Spot, avoid: Weather, randomSeed: () => number = () => Math.floor(Math.random() * 2 ** 32)): number {
  let seed = randomSeed() >>> 0
  for (let i = 0; i < 32 && spotWeather(seed, spot) === avoid; i++) {
    seed = randomSeed() >>> 0
  }
  while (spotWeather(seed, spot) === avoid) {
    seed = (seed + 1) >>> 0
  }
  return seed
}

export function prismConditionMet(run: Pick<FishingRun, 'stage' | 'spot' | 'weather'>): boolean {
  return !run.stage && run.weather === prismWeatherBySpot[run.spot]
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

  const weather = spotWeather(seed, spot)
  const prismReady = weather === prismWeatherBySpot[spot]
  const first = (seed >>> 0) % fishingEvents.length
  const second = (first + 1 + ((seed >>> 8) % (fishingEvents.length - 1))) % fishingEvents.length
  const giant = !(festival.album & 1) ? 'grouper' : !(festival.album & 2) ? 'balloon'
    : !(festival.album & 4) ? 'tuna' : !(festival.album & 8) ? 'whale'
    : (['grouper', 'balloon', 'tuna', 'whale'] as const)[seed >>> 0 & 3]
  return {
    slots: [null, null], pendingPower: null, clawGuard: false, assistActive: false, assistCommitted: false, assistBonusMs: 0, tideBonusMs: 0, armorHits: 0, bombHits: 0, streakBreaks: 0, hadOverheat: false, magnetCasts: 0, iceUntil: 0, turboUntil: 0, pauseUntil: 0, castMotion: 0,
    stage: 0, bossLanded: false, lostGrip: false, perfects: 0, perfect: false, magnet: false, reelSpeed: 0, rareCaught: false, seed, spot, weather, rod: (rod === 'motor' && !festival.motor) || (rod === 'precision' && !festival.album) ? 'bamboo' : rod,
    events: [fishingEvents[first], fishingEvents[second]], eventIndex: 0, event: null, eventEnd: 0,
    limit: fishingTime, lastSize: 0, puffed: false,
    festival, dockReaction: null, orderAt: -Infinity, frenzyUntil: 0, awarded: 0, order: orders[(seed >>> 0) % orders.length], bestCombo: 0, combo: 0, lastCatch: null, missSide: 0, missGap: Infinity, held: false, fightAt: 0, landAt: 0, beatAt: 0, pulled: 0, beatPull: 0, releaseGrade: null, lessonWait: 0, slack: 0, beats: 0, cleanBeats: 0, slips: 0, strained: false,
    guided: festival.album === 0, anchor: festival.album !== 0, tugs: 0, tugAt: 0,
    practice: false, recalled: false, missReason: null, missTargetDir: 0, lastCatchCredited: true, rescueHoldMs: 0,
    castAt: -Infinity, waterHitAt: -Infinity,
    statMisses: 0, statEarly: 0, statLate: 0, statRecalls: 0, statHazards: 0, statWrongTarget: 0,
    statBossShort: 0, statBossLate: 0, statBossRehook: 0,
    phase: 'aim', started: false, elapsed: 0, motion: 0, carry: 0,
    angle: 0, aimPhase: 0, waterScale: 1, distance: 0, castElapsed: 0, hookX: rodX, hookY: rodY,
    lateSchool: false, shield: false, safeUntil: 0, squidIn: 2400, inkLeft: 0, inkSide: 1,
    blastAt: -Infinity, blastX: 0, blastY: 0, blockedAt: -Infinity,
    fish: [
      fish('minnow', 191, 155, 0.00063, -0.04),
      fish('minnow', 218, 133, 0.00064, -1.88),
      { ...fish('puffer', 284, 164, 0.00087), ...(prismReady ? { rare: true } : {}) },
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
export const festivalProgressEvent = 'fishing-festival-progress'

// Keep a clear lane for hazards between targets as the pond opens up.
const pondLanes = [
  { shallow: 202, hazard: 242, middle: 282, extra: 324, deep: 366 },
  { shallow: 222, hazard: 263, middle: 305, extra: 355, deep: 405 },
  { shallow: 222, hazard: 270, middle: 319, extra: 375, deep: 444 },
  { shallow: 222, hazard: 270, middle: 319, extra: 375, deep: 444 },
]

export function pondRun(
  seed: number,
  festival: FestivalProgress,
  stage: number,
  equipment?: Gear,
  options?: { winStreak?: number; assist?: boolean },
) {
  const level = pondStages[stage - 1]
  if (!level) throw new RangeError('Unknown adventure stage')
  const area = Math.floor((stage - 1) / regionSize)
  const run = makeFishingRun(seed, festival, regions[area].spot, 'bamboo')
  run.stage = stage
  if (equipment) run.gear = equipment
  run.clawGuard = (equipment?.rodId ?? 0) === 5
  run.limit = level.seconds * 1000
  if (options?.assist) {
    run.assistActive = true
    run.assistBonusMs = 3000
    run.limit += 3000
  }
  run.guided = run.anchor = false
  const pool = run.fish
  for (const item of pool) delete item.rare
  const pace = level.coast ? (1.16 + (area - 4) * 0.022 + (level.coast.pace - 1) * 0.4) * (level.metric === 'combo' ? 0.86 : 1)
    : regions[area].pace * (level.metric === 'combo' ? 0.82 : 1)
  function lane(kind: CatchKind, y: number, speed: number, span: number): Fish {
    const index = pool.findIndex(f => f.kind === kind && !f.visitor)
    if (index < 0) throw new Error('Missing fishing lane: ' + kind)
    const fish = pool.splice(index, 1)[0]
    return { ...fish, y, center: rodX, span, speed: speed * pace, unlock: 0 }
  }
  if (level.coast) {
    const coast = level.coast
    run.voyage = { coast, tool: level.tool, progress: 0, landings: 0, contact: 0, until: 0, charges: 0, powered: false, gates: [0, 0], saved: false,
      side: 0, lastFlash: -1, pending: 0, pins: 3, holdMs: 0, restMs: 0, errors: 0, rehookUntil: 0, heat: 0, shortPull: false }
    // Each species has a distinct motion and Forma model. Reuse the small/giant reel physics.
    run.fish = []
    const lanes = level.boss ? [364] : stage === 58 ? [240, 332, 395, 458] : [233, 303, 376, 454]
    for (const [index, y] of lanes.entries()) {
      const offset = (seed * 0.000183 + index * 2.4) % (2 * Math.PI)
      const span = level.boss ? 224 : stage === 82 ? 204 + index * 10 : 145 + index * 29
      run.fish.push({
        kind: level.boss ? 'grouper' : 'minnow', species: level.boss ? coast.boss : coast.species,
        x: rodX + span * Math.sin(offset), y, lane: y, span, offset, direction: Math.cos(offset) >= 0 ? 1 : -1,
        speed: (level.boss ? 0.0016 : 0.00093 + index * 0.00014) * pace, readyAt: 0,
      })
    }
    if (stage === 19) {
      for (const fish of run.fish) fish.radius = 29
    }
    if (stage === 79) markSurfacing(run)
    if (level.tool) run.fish.push({ ...lane('shield', 177, 0.0016, 96), tool: level.tool, visitor: true })
    if (level.hazard) {
      const guardsTool = level.tool === 'orb' || level.tool === 'key'
      run.fish.push(lane(level.hazard, guardsTool ? 148 : 266, 0.00145, guardsTool ? 80 : 184))
    }
    if (stage === 31) run.fish.push(lane('minnow', 340, 0.0015, 182))
    if (stage >= 41 && !level.boss && stage !== 59) run.fish.push(lane('tire', 413, 0.00108, 218))
    if (stage === 59) run.fish.push({ ...lane('puffer', 340, 0.001, 184), species: 'Jellyfish', lane: 340 })
    if (stage === 60 || stage === 96) alignAbyssOpening(run)
    addPowers(run)
    if (options?.winStreak && options.winStreak >= 2) applyTideStreak(run, options.winStreak)
    return run
  }
  const rows = pondLanes[area]
  if (level.boss) {
    // Adventure trophies are separate from the Free Fishing giant album.
    const boss = pool.find(f => f.kind in giantBits)!
    run.fish = [{ ...boss, kind: level.boss, y: 389, speed: 0.0019 * pace, span: 240 },
      lane('minnow', 234, 0.0013, 172)]
  } else {
    run.fish = [
      lane('minnow', rows.shallow, 0.00095, 149),
      lane(level.metric === 'puffer' ? 'puffer' : level.metric === 'gold' ? 'gold' : 'minnow', rows.middle, 0.00126, 205),
      lane(stage === 1 ? 'minnow' : level.metric === 'gold' ? 'gold' : 'puffer', rows.deep, 0.00138, 236),
    ]
    if (stage === 3 || level.metric === 'fish' || level.metric === 'combo') {
      run.fish.push(lane('gold', rows.extra, 0.0017, 210))
    }
    if (area && seed % 5 === 0) run.fish[2].rare = true
  }
  if (level.hazard) {
    run.fish.push(level.boss ? lane(level.hazard, 308, 0.00085, 212) :
      stage === 2 ? lane('bomb', rows.extra, 0.00094, 238) : lane(level.hazard, rows.hazard, 0.00113, 175))
  }
  if (stage === 9) run.fish.find(f => f.kind === 'tire')!.readyAt = 2800
  addPowers(run)
  if (options?.winStreak && options.winStreak >= 2) applyTideStreak(run, options.winStreak)
  return run
}

export function endlessRun(
  seed: number,
  festival: FestivalProgress,
  stage: number,
  equipment: Gear,
  options: {
    wave: number
    phase: 'build' | 'peak' | 'ease'
    scale: number
    slots?: readonly [Slot, Slot]
    pendingPower?: Slot
  },
) {
  // Never inherit Tide Streak or Calm Water Assist in Endless Abyss.
  const run = pondRun(seed, festival, stage, equipment)
  const cappedScale = Math.min(1.15, Math.max(0.5, options.scale))
  run.endless = true
  run.endlessWave = options.wave
  run.endlessPhase = options.phase
  run.endlessScale = cappedScale
  run.assistActive = false
  run.assistCommitted = false
  run.assistBonusMs = 0
  run.tideBonusMs = 0
  run.tideApplied = false
  run.shield = false
  run.magnetCasts = 0
  run.iceUntil = 0
  run.turboUntil = 0
  run.pauseUntil = 0
  run.frenzyUntil = 0
  run.combo = 0
  run.bestCombo = 0
  run.perfects = 0
  if (options.slots) {
    run.slots = [options.slots[0], options.slots[1]]
  }
  run.pendingPower = options.pendingPower ?? null
  for (const fish of run.fish) {
    fish.speed *= cappedScale
  }
  return run
}

const powerKeys = Object.keys(powers) as Power[]

// Prefer open water between the existing tracks. Keep random depth when there is room.
function powerDepth(run: FishingRun, lane: number, roll: number) {
  const preferred = lane + Math.round(roll * 48) - 24
  let best = preferred
  let widest = -1
  for (let y = lane - 24; y <= lane + 24; y++) {
    let gap = 30
    for (const fish of run.fish) gap = Math.min(gap, Math.abs(y - fish.y))
    if (gap > widest || (gap === widest && Math.abs(y - preferred) < Math.abs(best - preferred))) {
      best = y
      widest = gap
    }
  }
  return best
}

function addPowers(run: FishingRun) {
  const n = stageNumber(run.stage)
  if (!n) return run
  const level = pondStages[run.stage - 1]
  const pool = powerKeys.filter(key => powers[key].unlock <= n &&
    !(key === 'turbo' && (level.boss || level.coast?.species === 'Jellyfish')) &&
    !(key === 'shield' && !level.hazard && (level.boss || level.metric !== 'combo' && run.stage < 41)))
  const debut = pool.find(key => powers[key].unlock === n)
  const featured = debut ?? (level.metric === 'combo' && pool.includes('shield') ? 'shield'
    : level.metric === 'perfect' && pool.includes('fishFreeze') ? 'fishFreeze'
    : level.boss && pool.includes('timeFreeze') ? 'timeFreeze' : undefined)
  let state = run.seed >>> 0
  function random() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 2 ** 32
  }
  const side = random() < .5 ? -1 : 1
  const count = Math.min(pool.length, n >= 8 ? 3 : 2)
  const lanes = [235, 337, 441]
  let appearsAt = 0
  for (let i = 0; i < count; i++) {
    const index = !i && featured ? pool.indexOf(featured) : Math.floor(random() * pool.length)
    const [power] = pool.splice(index, 1)
    // Draw depths without replacement. Keep the full drift within the rod's sweep.
    const [lane] = lanes.splice(Math.floor(random() * lanes.length), 1)
    const y = powerDepth(run, lane, random())
    const reach = Math.min(285, (y - rodY) * 1.18)
    const span = 22 + random() * 15
    const center = rodX + side * (i === 1 ? -1 : 1) * (reach * (.8 + .2 * random()) - span)
    const offset = random() * Math.PI * 2
    appearsAt += (i ? 5000 : 4000) + Math.floor(random() * 201) * 10
    run.fish.push({ kind: 'shield', visitor: true, power, appearsAt, radius: 19, x: center + span * Math.sin(offset),
      y, center, span, offset, speed: .0018, direction: 1, readyAt: 0 })
  }
  return run
}

function hasCleanAbyssOpening(run: FishingRun, maxWaitMs = 5800): boolean {
  const probe: FishingRun = {
    ...run,
    slots: [run.slots[0], run.slots[1]],
    events: [...run.events],
    fish: run.fish.map(f => ({ ...f })),
    count: { ...run.count },
    voyage: run.voyage ? { ...run.voyage, gates: [...run.voyage.gates] } : undefined,
  }
  probe.waterScale = 2.0
  let streak = 0
  for (let t = 0; t <= maxWaitMs; t += 50) {
    if (fishingAimTarget(probe, 0, false) === 0) {
      streak++
      if (streak >= 4) return true
    } else {
      streak = 0
    }
    stepFishing(probe, 50)
  }
  return false
}

// Ensure Lantern Maw (ID 60) and Abyss Kraken (ID 96) always expose a clean cast window within the first two flash cycles.
function alignAbyssOpening(run: FishingRun) {
  if (hasCleanAbyssOpening(run)) return
  const boss = run.fish[0]
  const hazard = run.fish.find(f => !f.species && !f.tool && !f.power)
  const baseBossOffset = boss.offset
  const baseHazardOffset = hazard?.offset ?? 0
  for (let attempt = 1; attempt <= 12; attempt++) {
    boss.offset = (baseBossOffset + attempt * (Math.PI / 6)) % (2 * Math.PI)
    boss.x = swimX(boss, 0)
    boss.direction = Math.cos(boss.offset) >= 0 ? 1 : -1
    if (hazard) {
      hazard.offset = (baseHazardOffset + (attempt % 2 ? Math.PI : 0)) % (2 * Math.PI)
      hazard.x = (hazard.center ?? rodX) + hazard.span * Math.sin(hazard.offset)
      hazard.direction = Math.cos(hazard.offset) >= 0 ? 1 : -1
    }
    if (hasCleanAbyssOpening(run)) return
  }
}
