export const fishingWidth = 640
export const fishingHeight = 520
export const fishingGoal = 500
export const fishingTime = 45_000
export const waterline = 136
export const rodX = 320
export const rodY = 97
const stepMs = 10
const castSpeed = 0.42

export const catchTypes = {
  minnow: { label: 'Striped fish', points: 50, radius: 12, pull: 0.50, rest: 7000 },
  puffer: { label: 'Pufferfish', points: 120, radius: 15, pull: 0.23, rest: 12_000 },
  gold: { label: 'Golden fish', points: 250, radius: 12, pull: 0.28, rest: 19_000 },
  grouper: { label: 'Giant grouper', points: 250, radius: 22, pull: 0, rest: 18_000 },
  balloon: { label: 'Balloon puffer', points: 250, radius: 24, pull: 0, rest: 18_000 },
  tuna: { label: 'Sunset tuna', points: 250, radius: 21, pull: 0, rest: 18_000 },
  whale: { label: 'Whale photo', points: 0, radius: 30, pull: 0, rest: 60_000 },
  boot: { label: 'Old boot', points: 0, radius: 16, pull: 0.16, rest: 4500 },
}

export type CatchKind = keyof typeof catchTypes
export type Giant = 'grouper' | 'balloon' | 'tuna' | 'whale'
export const giantBits = { grouper: 1, balloon: 2, tuna: 4, whale: 8 }
export type FestivalProgress = { motor: boolean; album: number }
export const isGiant = (kind: string | null): kind is Giant =>
  kind === 'grouper' || kind === 'balloon' || kind === 'tuna' || kind === 'whale'
export type Fish = { kind: CatchKind; x: number; y: number; span: number; speed: number; offset: number; direction: number; readyAt: number }
export type FishingRun = {
  phase: 'aim' | 'cast' | 'reel' | 'fight' | 'splash' | 'done'
  started: boolean
  elapsed: number
  motion: number
  carry: number
  angle: number
  distance: number
  hookX: number
  hookY: number
  lateSchool: boolean
  fish: Fish[]
  caught: Fish | null
  count: Record<CatchKind, number>
  score: number
  festival: FestivalProgress
  held: boolean
  fightAt: number
  pulled: number
  beatPull: number
  slack: number
  beats: number
  cleanBeats: number
  slips: number
  strained: boolean
  anchor: boolean
  joke: 'octopus' | 'lid'
  feedback: CatchKind | 'miss' | 'splash' | 'escaped' | 'octopus' | 'lid' | null
  feedbackAt: number
}

export function castFishing(run: FishingRun) {
  if (run.phase !== 'aim' || run.elapsed >= fishingTime) return false
  run.started = true
  run.phase = 'cast'
  resetLine(run)
  run.feedback = null
  return true
}

// Entry fraction of a moving hook relative to a moving circular target.
export function hookEntry(x: number, y: number, dx: number, dy: number, radius: number) {
  const c = x * x + y * y - radius * radius
  if (c <= 0) return 0
  const a = dx * dx + dy * dy
  const b = x * dx + y * dy
  const discriminant = b * b - a * c
  if (a === 0 || b >= 0 || discriminant < 0) return Infinity
  const entry = (-b - Math.sqrt(discriminant)) / a
  return entry <= 1 ? entry : Infinity
}

const fightCycle = (run: FishingRun) => run.festival.motor ? 1780 : 1950
const warningAt = (run: FishingRun) => run.festival.motor && run.beats % 2 === 1 ? 460 : 630

export function fishingFightCue(run: FishingRun) {
  const time = (run.motion - run.fightAt) % fightCycle(run)
  const warning = warningAt(run)
  return time < warning ? 'pull' : time < warning + 800 ? 'warning' : 'release'
}

function resetLine(run: FishingRun) {
  run.distance = run.slack = 0
  run.hookX = rodX
  run.hookY = rodY
  run.held = false
}

function finishCatch(run: FishingRun, fish: Fish) {
  run.count[fish.kind]++
  run.score += catchTypes[fish.kind].points
  fish.readyAt = run.motion + catchTypes[fish.kind].rest
  fish.offset += 2.4
  fish.x = rodX + fish.span * Math.sin(fish.offset + run.motion * fish.speed)
  run.feedback = fish.kind
  if (fish.kind === 'boot' && run.count.boot > 1) {
    run.feedback = run.joke
    run.joke = run.joke === 'lid' ? 'octopus' : 'lid'
  }
  run.feedbackAt = run.motion
  run.caught = null
  run.phase = run.elapsed >= fishingTime ? 'done' : 'aim'
  resetLine(run)
}

function updateFight(run: FishingRun, delta: number) {
  const fish = run.caught!
  const cycle = fightCycle(run)
  const age = run.motion - run.fightAt
  const cue = fishingFightCue(run)
  const boundary = Math.floor(age / cycle) > run.beats
  if (!boundary && cue !== 'release' && run.held) {
    const takeupRate = run.festival.motor ? 0.26 : 0.13
    const spent = Math.min(delta, run.slack / takeupRate)
    run.slack = Math.max(0, run.slack - spent * takeupRate)
    run.pulled += delta - spent
    run.beatPull += delta - spent
  }
  if (age % cycle >= warningAt(run) + 1000 && run.held && !run.strained) {
    run.strained = true
    if (run.anchor) run.anchor = false
    else {
      run.slips++
      run.slack = 32
    }
    if (run.slips >= 2) {
      fish.readyAt = run.motion + 1800
      run.caught = null
      resetLine(run)
      run.feedback = 'splash'
      run.feedbackAt = run.motion
      run.phase = 'splash'
      return
    }
  }
  if (!boundary) return
  run.beats++
  if (!run.strained && run.beatPull >= 200) run.cleanBeats++
  run.beatPull = 0
  run.strained = false
  if (run.cleanBeats >= 2 && run.pulled >= (run.festival.motor ? 950 : 1150)) finishCatch(run, fish)
  else if (run.beats >= 3) {
    fish.readyAt = run.motion + 1800
    run.feedback = 'escaped'
    run.feedbackAt = run.motion
    run.caught = null
    resetLine(run)
    run.phase = run.elapsed >= fishingTime ? 'done' : 'aim'
  }
}

function updateFishing(run: FishingRun, delta: number) {
  const casting = run.phase === 'cast' && run.elapsed < fishingTime
  run.motion += delta
  if (run.started && run.phase !== 'splash') run.elapsed = Math.min(fishingTime, run.elapsed + delta)

  if (run.phase === 'fight') {
    updateFight(run, delta)
    return
  }
  if (run.phase === 'splash') {
    if (run.motion - run.feedbackAt >= 850) run.phase = run.elapsed >= fishingTime ? 'done' : 'aim'
    return
  }

  if (run.phase === 'aim' && run.elapsed >= 30_000) run.lateSchool = true

  const sin = Math.sin(run.angle)
  const cos = Math.cos(run.angle)
  const out = casting ? Math.min(run.distance + castSpeed * delta, (fishingHeight - 10 - rodY) / cos, 309 / Math.max(0.01, Math.abs(sin))) : run.distance
  const dx = rodX + sin * out - run.hookX
  const dy = rodY + cos * out - run.hookY
  let first = Infinity
  let hooked: Fish | null = null
  for (let index = 0; index < run.fish.length; index++) {
    const fish = run.fish[index]
    if ((isGiant(fish.kind) && run.count.minnow === 0) || fish === run.caught || (index === 7 && !run.lateSchool)) continue
    if (run.phase === 'aim' && fish.readyAt <= run.motion) fish.readyAt = 0
    const oldX = fish.x
    const wave = fish.offset + run.motion * fish.speed
    fish.x = rodX + fish.span * Math.sin(wave)
    fish.direction = Math.cos(wave) >= 0 ? 1 : -1
    if (casting && fish.readyAt === 0) {
      const entry = hookEntry(run.hookX - oldX, run.hookY - fish.y, dx - (fish.x - oldX), dy, catchTypes[fish.kind].radius)
      if (entry < first && (run.elapsed < fishingTime || entry < 1)) {
        first = entry
        hooked = fish
      }
    }
  }
  if (run.phase === 'cast') {
    if (hooked) {
      run.distance += (out - run.distance) * first
      run.caught = hooked
      if (isGiant(hooked.kind)) {
        run.phase = 'fight'
        run.fightAt = run.motion
        run.pulled = run.slips = run.beats = run.cleanBeats = run.beatPull = run.slack = 0
        run.held = run.strained = false
      } else run.phase = 'reel'
    } else {
      run.distance = out
      if (!casting || out * cos >= fishingHeight - 10 - rodY - 0.01 || out * Math.abs(sin) >= 308.99) run.phase = 'reel'
    }
  } else if (run.phase === 'reel') {
    const caught = run.caught
    run.distance = Math.max(0, run.distance - delta * (caught ? catchTypes[caught.kind].pull : 0.38))
    if (run.distance === 0) {
      run.feedbackAt = run.motion
      run.feedback = caught?.kind ?? 'miss'
      if (caught) finishCatch(run, caught)
      else run.phase = run.elapsed >= fishingTime ? 'done' : 'aim'
    }
  }
  if (run.phase === 'aim') run.angle = 0.91 * Math.sin(run.motion * 0.00155)
  run.hookX = rodX + sin * run.distance
  run.hookY = rodY + cos * run.distance
  if (run.elapsed >= fishingTime && (run.phase === 'aim' || (run.phase === 'reel' && !run.caught))) run.phase = 'done'
}

export function stepFishing(run: FishingRun, delta: number) {
  run.carry += Math.max(0, delta)
  while (run.carry >= stepMs && run.phase !== 'done') {
    run.carry -= stepMs
    updateFishing(run, stepMs)
  }
}
