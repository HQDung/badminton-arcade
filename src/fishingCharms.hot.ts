import type { FishingRun, Fish } from './fishing.hot'
import type { Effects } from './fishingCharms'

function notice(e: Effects, time: number, text: string) {
  e.message = text
  e.until = time + 1400
}

export function saveStreak(run: FishingRun) {
  const e = run.effects
  if (!e?.thread || !run.combo) return false
  e.thread = false
  run.lostGrip = true
  notice(e, run.motion, 'Streak saved')
  return true
}

export function landDebris(run: FishingRun, fish: Fish) {
  const e = run.effects
  if (!e?.shell || (fish.kind !== 'can' && fish.kind !== 'tire')) return false
  e.shell = false
  notice(e, run.motion, 'Mud Shell')
  return e.synergy === 'Unbreakable' && saveStreak(run)
}

export function landCharmFish(run: FishingRun) {
  const e = run.effects
  if (!e) return
  if (e.boosted) {
    if (e.charges) e.charges--
    e.flame = e.safe = false
  }
  if (++e.fish % 3 === 0 && e.thunder) {
    e.charges = e.synergy === 'Overdrive' ? 2 : 1
    notice(e, run.motion, e.synergy === 'Overdrive' ? 'Overdrive ×2' : 'Thunder Reel')
  }
  if (!run.perfect || run.elapsed >= run.limit) return
  e.slow = e.moon
  e.nextMirror = e.mirror
  if (e.synergy === 'Twin Flame' && e.chain) e.flame = true
  if (e.late && e.frozenTime) {
    e.frozenTime = false
    addTime(run, 1000, 'Frozen Time +1s')
  }
  if (e.late && e.turned && e.flash) {
    e.flash = false
    addTime(run, 1000, 'Flash Prism +1s')
  }
  relic(run)
  if (e.crown && (run.perfects === 3 || run.perfects === 6)) {
    const harmony = e.synergy === 'Perfect Harmony' && run.perfects === 3
    addTime(run, harmony ? 3000 : 2000, harmony ? 'Perfect Harmony +3s' : 'Royal Crown +2s')
  }
}

export function charmSpeed(e: Effects, caught: Fish, fish: boolean, frenzy: boolean) {
  if (e.shell && (caught.kind === 'can' || caught.kind === 'tire')) return 2
  if (!fish || frenzy) return 1
  e.boosted = true
  return 1 + Math.min(0.5, e.speed + (e.charges ? 0.35 : 0) + (e.ember && e.chain ? 0.18 : 0)
    + (e.flame ? 0.15 : 0) + (e.safe ? 0.2 : 0) + (e.storm && e.late ? 0.2 : 0))
}

// Only the stage deadline moves. Motion, tool expiry, heat and Frenzy keep ticking.
function addTime(run: FishingRun, amount: number, label: string) {
  const e = run.effects!
  const extra = Math.min(5000 - e.bonus, amount)
  if (extra <= 0 || run.elapsed >= run.limit) return
  run.limit += extra
  e.bonus += extra
  notice(e, run.motion, extra === amount ? label : 'Time bonus capped')
}

export function frostBudget(run: FishingRun) {
  const e = run.effects
  return e?.frost && run.limit > run.elapsed ? Math.min(e.freezeLeft, 5000 - e.bonus) : 0
}

export function freezeTimer(run: FishingRun, delta: number) {
  const e = run.effects!
  const freeze = Math.min(frostBudget(run), delta, Math.max(0, delta + 5000 - (run.limit - run.elapsed)))
  if (freeze > 0) {
    if (e.freezeLeft === 2000) notice(e, run.motion, 'Frost Gem · Timer frozen')
    e.freezeLeft -= freeze
    e.bonus += freeze
    run.limit += freeze
  }
}

function relic(run: FishingRun) {
  if (!run.effects?.sun) return
  run.effects.sun = false
  addTime(run, 2000, 'Sun Relic +2s')
}

export function finishBeat(run: FishingRun, clean: boolean) {
  const e = run.effects
  if (!e) return
  e.firstBeat = e.inkReady = false
  if (!clean || run.cleanBeats <= e.highBeat) return
  e.highBeat = run.cleanBeats
  relic(run)
  if (e.highBeat === 2 || e.highBeat === 4) {
    e.inkReady = e.ink
    if (e.polar) addTime(run, 1000, 'Polar Spool +1s')
  }
}

export function deepHook(run: FishingRun) {
  run.effects!.signal = false
  addTime(run, 1000, 'Deep Signal +1s')
}

export function charmTool(e: Effects) {
  e.nextPearl = e.pearl
  if (e.passage) {
    e.safe = true
    e.passage = false
  }
}

export function charmCast(e: Effects) {
  e.slow = e.returnTide = e.second = e.bankMiss = false
  e.castPearl = e.nextPearl
  e.castMirror = e.nextMirror
  e.nextPearl = e.nextMirror = false
  e.boosted = false
}

export function bombCost(run: FishingRun) {
  if (!run.effects?.bell) return run.stage ? 4000 : 3000
  run.effects.bell = false
  notice(run.effects, run.motion, 'Salvage Bell · −2s')
  return 2000
}
