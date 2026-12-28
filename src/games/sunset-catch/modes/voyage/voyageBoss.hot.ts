import type { FishingRun } from '../../gameplay/fishing.hot'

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
    case 40: hold += late ? 220 : 60; break
    case 44: rest = late ? 460 : 620; break
    case 48: hold = (run.beats % 2 ? 1620 : 1120) + change; break
    case 60: rest = 760 + (hash % 6) * 80; break
    case 64: hold += late ? 240 : 0; break
    case 68:
      hold = (run.cleanBeats < 2 ? 1740 : run.cleanBeats < 4 ? 1320 : 980) + change
      rest = run.cleanBeats < 2 ? 620 : run.cleanBeats < 4 ? 850 : 430
      break
  }
  switch (coast.habitat) {
    case 'wreck':
      if (run.cleanBeats >= 2) hold = (run.cleanBeats % 2 ? 1550 : 1170) + change
      break
    case 'moon': rest = late ? 490 : 850; break
    case 'crystal': if (run.cleanBeats === 2) hold += 520; break
    case 'storm':
      if (late) { hold = 1110 + change; rest = 450 }
      break
    case 'reef': if (late) rest += 300; break
    case 'abyss': rest = 550 + (hash % 55) * 10; break
    case 'sunset':
      hold = (run.cleanBeats < 2 ? 1840 : run.cleanBeats < 4 ? 1450 : 1120) + change
      rest = late ? 450 : 690
      break
    case 'volcanic':
      rest = late ? 470 : 630
      break
    case 'clockwork':
      hold = (run.beats % 2 ? 1130 : 1730) + change
      rest = run.beats % 2 ? 490 : 790
      break
    case 'mirage':
      hold = (run.beats % 2 ? 1580 : 1220) + change
      rest = late ? 500 : 760
      break
    case 'maelstrom':
      hold = (run.cleanBeats < 2 ? 1740 : run.cleanBeats < 3 ? 1420 : 1080) + change
      rest = late ? 470 : 690
      break
    case 'starlight':
      hold = (run.cleanBeats < 2 ? 1820 : run.cleanBeats < 4 ? 1430 : 1090) + change
      rest = late ? 450 : 670
      break
  }
  v.holdMs = Math.max(960, hold)
  v.restMs = Math.max(420, rest)
}

export function armored(run: FishingRun) {
  const habitat = run.voyage?.coast.habitat
  return run.stage === 24 || run.stage === 40 || (habitat === 'wreck' && run.cleanBeats < 2) ||
    ((run.stage === 68 || run.stage === 84 || habitat === 'sunset' || habitat === 'maelstrom' || habitat === 'starlight') && run.cleanBeats < 2)
}

export function requiredPull(run: FishingRun) {
  const v = run.voyage!
  const armor = armored(run)
  const percent = armor ? (run.stage === 100 || run.stage === 120 ? 78 : 80) : Math.min(80, 65 + Math.floor((run.stage - 17) / 12) * 4)
  const required = Math.ceil(v.holdMs * percent / 100)
  let pace = 1
  if (run.endless) {
    const base = run.stage <= 16 ? 0.78 : run.stage <= 40 ? 0.86 : run.stage <= 72 ? 0.94 : run.stage <= 96 ? 1 : 1.06
    pace = Math.min(1.15, base * (run.endlessScale ?? 1))
  }
  return Math.min(required, v.holdMs - Math.ceil(290 * pace))
}

export function tickLine(run: FishingRun, delta: number) {
  const v = run.voyage!
  if (run.stage === 44 || run.stage === 104) {
    // Full heat shortens the release grace slightly while keeping a fair minimum window.
    v.heat = Math.max(0, Math.min(100, v.heat + (run.held ? 92 * delta / v.holdMs : -delta * 0.38)))
  }
  if (!run.held && run.motion - run.beatAt < v.holdMs) {
    // An unfinished ice break freezes over. Anchor crab, upstream drag & bent reeds drain line gradually.
    const rodId = run.stage ? (run.gear?.rodId ?? 0) : 0
    const drainScale = rodId === 1 ? 0.7 : rodId === 6 ? 0.8 : 1
    const loss = run.stage === 40 && run.beatPull < requiredPull(run) ? run.beatPull
      : run.stage === 52 ? Math.min(run.beatPull, delta * 0.65 * drainScale)
      : run.stage === 64 ? Math.min(run.beatPull, delta * 0.7 * drainScale)
      : run.stage === 72 && run.beats % 2 === 1 ? Math.min(run.beatPull, delta * 0.55 * drainScale) : 0
    if (loss > 0) {
      run.beatPull -= loss
      run.pulled = Math.max(0, run.pulled - loss)
      if (run.stage === 52 || run.stage === 64 || run.stage === 72) {
        run.beatSlip = (run.beatSlip ?? 0) + loss
        run.lastOutcome = 'slip'
        run.lastOutcomeAt = run.motion
      }
    }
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
    case 'volcanic': return 'Thermal'
    case 'clockwork': return run.beats % 2 ? 'Short beat' : 'Long beat'
    case 'mirage': return late ? 'Mirage twin' : 'Mirage'
    case 'maelstrom': return run.cleanBeats < 2 ? 'Cracked armor' : run.cleanBeats < 3 ? 'Eye of storm' : 'Raised sails'
    case 'starlight': return run.cleanBeats < 2 ? 'Plates' : run.cleanBeats < 4 ? 'Rehook · Mirage' : 'Astral frenzy'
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
