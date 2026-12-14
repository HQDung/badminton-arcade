import type { FishingRun } from './fishing.hot'

// Select once per beat. Rendering, input and delayed frames read the same timing.
export function preparePull(run: FishingRun) {
  const v = run.voyage!
  const coast = v.coast
  const late = run.cleanBeats * 2 >= coast.pulls
  const hash = Math.imul(run.seed ^ Math.imul(run.beats + 1, 2654435761) ^ run.fightAt, 1597334677) >>> 0
  const index = run.stage === 32 && late ? (hash >>> 30) & 2 : (run.beats % 2) * 2
  const base = coast.rhythm[index + 1] + 800
  const change = ((hash >>> 8) % 25 - 12) * 10
  let hold = base + change
  let rest = coast.rhythm[index] - base
  if (late) {
    hold -= 100
    rest -= 50
  }
  switch (run.stage) {
    case 28: rest = 480 + (hash % 9) * 90; break
    case 32:
      if (late) hold = (index ? 1050 : 1760) + change
      break
    case 36:
      if (late) { hold = 970 + change; rest = 440 }
      break
    case 40: hold += late ? 360 : 120; break
    case 44: rest = late ? 460 : 620; break
    case 48: hold = (run.beats % 2 ? 1620 : 1120) + change; break
    case 60: rest = 850 + (hash % 6) * 90; break
    case 64: hold += late ? 320 : 0; break
    case 68:
      hold = (run.cleanBeats < 2 ? 1740 : run.cleanBeats < 4 ? 1320 : 980) + change
      rest = run.cleanBeats < 2 ? 620 : run.cleanBeats < 4 ? 850 : 430
      break
  }
  switch (coast.habitat) {
    case 'wreck':
      if (run.cleanBeats >= 2) hold = (run.cleanBeats % 2 ? 1610 : 1210) + change
      break
    case 'moon': rest = late ? 490 : 850; break
    case 'crystal': if (run.cleanBeats === 2) hold += 520; break
    case 'storm':
      if (late) { hold = 1110 + change; rest = 450 }
      break
    case 'reef': if (late) rest += 300; break
    case 'abyss': rest = 550 + hash % 550; break
    case 'sunset':
      hold = (run.cleanBeats < 2 ? 1840 : run.cleanBeats < 4 ? 1450 : 1120) + change
      rest = late ? 450 : 690
      break
  }
  v.holdMs = Math.max(960, hold)
  v.restMs = Math.max(420, rest)
}

export function armored(run: FishingRun) {
  const habitat = run.voyage?.coast.habitat
  return run.stage === 24 || run.stage === 40 || (habitat === 'wreck' && run.cleanBeats < 2) ||
    ((run.stage === 68 || habitat === 'sunset') && run.cleanBeats < 2)
}

export function requiredPull(run: FishingRun) {
  const v = run.voyage!
  const armor = armored(run)
  const percent = armor ? 80 : Math.min(80, 65 + Math.floor((run.stage - 17) / 12) * 4)
  const required = Math.ceil(v.holdMs * percent / 100)
  const base = run.stage >= 68 ? Math.min(required, v.holdMs - 290) : required
  const e = run.effects
  return e?.claw ? base - (e.synergy === 'Steady Anchor' && e.firstBeat ? 70 : 40) : base
}

export function tickLine(run: FishingRun, delta: number) {
  const v = run.voyage!
  if (run.stage === 44) {
    // Full heat shortens the release grace period. Letting go cools the line.
    v.heat = Math.max(0, Math.min(100, v.heat + (run.held ? 92 * delta / v.holdMs : -delta * 0.38)))
  }
  if (!run.held && run.motion - run.beatAt < v.holdMs) {
    // An unfinished ice break freezes over. Upstream drag instead drains line gradually.
    const loss = run.stage === 40 && run.beatPull < requiredPull(run) ? run.beatPull
      : run.stage === 64 ? Math.min(run.beatPull, delta * 0.7) : 0
    run.beatPull -= loss
    run.pulled -= loss
  }
}

export function needsRecast(run: FishingRun) {
  return !!run.voyage?.coast.rehook && run.cleanBeats === 2
}

// Preview the next green during the preceding red, including retries.
export function upcomingPull(run: FishingRun) {
  const v = run.voyage!
  const age = run.motion - run.beatAt
  return run.cleanBeats + (age >= v.holdMs && !run.strained && run.beatPull >= requiredPull(run) ? 1 : 0)
}

export function bossPhase(run: FishingRun) {
  const late = run.cleanBeats * 2 >= run.voyage!.coast.pulls
  switch (run.voyage!.coast.habitat) {
    case 'bamboo': return run.beats % 2 ? 'Short pull' : 'Long pull'
    case 'moon': return late ? 'Eclipse' : 'Moonrise'
    case 'wreck': return run.cleanBeats < 2 ? 'Shell' : run.cleanBeats % 2 ? 'Long pull' : 'Quick pull'
    case 'crystal': return run.cleanBeats === 2 ? 'Long pull' : 'Crystal'
    case 'storm': return late ? 'Burst' : 'Thunder'
    case 'reef': return late ? 'Deep pull' : 'Coral'
    case 'abyss': return 'Pulse'
    case 'sunset': return run.cleanBeats < 2 ? 'Armor' : run.cleanBeats < 4 ? 'Wave' : 'Sprint'
  }
  switch (run.stage) {
    case 20: return late ? 'Surfaced' : 'Mud dive'
    case 24: return late ? 'Cracked crown' : 'Armor'
    case 28: return late ? 'Surge' : 'Shock'
    case 32: return late ? 'Reverse flow' : 'Current'
    case 36: return late ? 'Lightning burst' : 'Charge'
    case 40: return late ? 'Deep freeze' : 'Ice'
    case 44: return 'Heat'
    case 48: return late ? 'Second twin' : 'First twin'
    case 52: return 'Claw lock'
    case 56: return late ? 'Landing' : 'Glide'
    case 60: return 'Double flash'
    case 64: return 'Upstream'
    case 68: return run.cleanBeats < 2 ? 'Armor' : run.cleanBeats < 4 ? 'Rehooked' : 'Burst'
    default: return ''
  }
}
