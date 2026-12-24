import { rodPassiveInfo, rodRequirements, rods } from './fishingRods'
import type { Slot } from './fishingPowers.hot'
import { fishingLandingPercent, type FishingRun } from './fishing.hot'
import type { FishingLang } from './fishingPrompt'
import { pondCount, pondStages, pondStars } from '../modes/pond/pond.hot'

export const DEFAULT_ASSIST_ENABLED = true
export const ASSIST_FAIL_THRESHOLD = 3
export const ASSIST_EXTRA_MS = 3000
export const TIDE_EXTRA_MS = 3000

export type RetentionFields = {
  winStreak?: number
  failStage?: number
  failStreak?: number
  assistEnabled?: boolean
}

export type RetentionState = {
  winStreak: number
  failStage: number
  failStreak: number
  assistEnabled: boolean
}

export function readRetentionState(save: RetentionFields): RetentionState {
  const winStreak = Number.isInteger(save.winStreak) && (save.winStreak ?? 0) >= 0 ? save.winStreak! : 0
  const failStage = Number.isInteger(save.failStage) && (save.failStage ?? 0) > 0 && (save.failStage ?? 0) <= pondStages.length
    ? save.failStage!
    : 0
  const failStreak = failStage > 0 && Number.isInteger(save.failStreak) && (save.failStreak ?? 0) >= 0
    ? save.failStreak!
    : 0
  const assistEnabled = typeof save.assistEnabled === 'boolean' ? save.assistEnabled : DEFAULT_ASSIST_ENABLED
  return { winStreak, failStage, failStreak, assistEnabled }
}

export function isAssistEligible(save: RetentionFields, stage: number): boolean {
  if (!Number.isInteger(stage) || stage <= 0 || stage > pondStages.length) return false
  const state = readRetentionState(save)
  return state.assistEnabled && state.failStage === stage && state.failStreak >= ASSIST_FAIL_THRESHOLD
}

/**
 * Resolve Adventure round completion (never called on pause, reload, or mid-run retry).
 * Anti-farming rule: winStreak advances only when clearing a stage with 0 prior stars;
 * replaying an already-cleared stage preserves winStreak on win and resets it on loss.
 */
export function resolveAdventureOutcome(
  save: RetentionFields,
  outcome: { stage: number; stars: number; prevStars: number },
): {
  winStreak: number
  failStage: number
  failStreak: number
  advancedWinStreak: boolean
  resetFailStreak: boolean
} {
  const prev = readRetentionState(save)
  if (outcome.stars > 0) {
    const advancedWinStreak = outcome.prevStars === 0
    return {
      winStreak: advancedWinStreak ? prev.winStreak + 1 : prev.winStreak,
      failStage: 0,
      failStreak: 0,
      advancedWinStreak,
      resetFailStreak: prev.failStreak > 0,
    }
  }
  const sameStage = prev.failStage === outcome.stage
  return {
    winStreak: 0,
    failStage: outcome.stage,
    failStreak: sameStage ? prev.failStreak + 1 : 1,
    advancedWinStreak: false,
    resetFailStreak: false,
  }
}

export function clearFailStreakForStageChange(
  save: RetentionFields,
  nextStage: number,
): { failStage: 0; failStreak: 0 } | null {
  const prev = readRetentionState(save)
  if (nextStage > 0 && prev.failStage !== 0 && prev.failStage !== nextStage) {
    return { failStage: 0, failStreak: 0 }
  }
  return null
}

function grantStartingSlotPower(run: FishingRun, power: Exclude<Slot, null>): boolean {
  if (run.slots[0] === power || run.slots[1] === power || run.pendingPower === power) return false
  if (!run.slots[0]) {
    run.slots[0] = power
    return true
  }
  if (!run.slots[1]) {
    run.slots[1] = power
    return true
  }
  if (!run.pendingPower) {
    run.pendingPower = power
    return true
  }
  return false
}

export function applyTideStreak(run: FishingRun, winStreak: number): void {
  if (!run.stage || winStreak < 2 || run.tideApplied) return
  run.tideApplied = true
  if (winStreak >= 2) grantStartingSlotPower(run, 'shield')
  if (winStreak >= 4) grantStartingSlotPower(run, 'magnet')
  if (winStreak >= 6 && !run.tideBonusMs) {
    run.tideBonusMs = TIDE_EXTRA_MS
    run.limit += TIDE_EXTRA_MS
  }
}

export type TideStreakInfo = {
  streak: number
  shield: boolean
  magnet: boolean
  extraSeconds: number
  nextMilestone: 2 | 4 | 6 | null
  remainingToNext: number
  label: string
  nextLabel: string
}

export function tideStreakInfo(winStreak: number, lang: FishingLang = 'en'): TideStreakInfo {
  const streak = Math.max(0, Math.floor(winStreak))
  const shield = streak >= 2
  const magnet = streak >= 4
  const extraSeconds = streak >= 6 ? 3 : 0
  const nextMilestone: 2 | 4 | 6 | null = streak < 2 ? 2 : streak < 4 ? 4 : streak < 6 ? 6 : null
  const remainingToNext = nextMilestone ? nextMilestone - streak : 0

  if (lang === 'vi') {
    const active = [
      shield ? 'Khiên' : '',
      magnet ? 'Nam châm ×2' : '',
      extraSeconds ? '+3s' : '',
    ].filter(Boolean).join(' + ')
    const nextReward = nextMilestone === 2 ? 'Khiên' : nextMilestone === 4 ? 'Nam châm ×2' : nextMilestone === 6 ? '+3s' : ''
    const label = active ? `Chuỗi thắng ${streak} · ${active}` : `Chuỗi thắng ${streak}`
    const nextLabel = nextMilestone
      ? `Còn ${remainingToNext} màn mới → ${nextReward} (mốc ${nextMilestone})`
      : 'Đã mở đủ mốc Tide Streak (+3s, Khiên, Nam châm)'
    return { streak, shield, magnet, extraSeconds, nextMilestone, remainingToNext, label, nextLabel }
  }

  const active = [
    shield ? 'Shield' : '',
    magnet ? 'Magnet ×2' : '',
    extraSeconds ? '+3s' : '',
  ].filter(Boolean).join(' + ')
  const nextReward = nextMilestone === 2 ? 'Shield' : nextMilestone === 4 ? 'Magnet ×2' : nextMilestone === 6 ? '+3s' : ''
  const label = active ? `Tide Streak ${streak} · ${active}` : `Tide Streak ${streak}`
  const nextLabel = nextMilestone
    ? `${remainingToNext} new clear${remainingToNext === 1 ? '' : 's'} to ${nextReward} (at ${nextMilestone})`
    : 'Max Tide Streak active (+3s, Shield, Magnet)'
  return { streak, shield, magnet, extraSeconds, nextMilestone, remainingToNext, label, nextLabel }
}

export function setRunAssist(run: FishingRun, enabled: boolean): void {
  if (!run.stage || run.assistActive === enabled) return
  if (enabled) {
    run.assistActive = true
    if (!run.assistBonusMs) {
      run.assistBonusMs = ASSIST_EXTRA_MS
      run.limit += ASSIST_EXTRA_MS
    }
    if (run.started) run.assistCommitted = true
    return
  }
  run.assistActive = false
  if (run.assistBonusMs) {
    run.limit = Math.max(run.elapsed, run.limit - run.assistBonusMs)
    run.assistBonusMs = 0
  }
}

export function adventureProgressRatio(run: FishingRun): number {
  if (!run.stage) return 0
  const level = pondStages[run.stage - 1]
  if (!level) return 0
  if (level.boss) {
    if (run.bossLanded) return 1
    return Math.max(0, Math.min(1, fishingLandingPercent(run) / 100))
  }
  const count = level.metric === 'combo'
    ? Math.max(pondCount(run), run.stage === 67 && run.voyage ? run.voyage.progress + run.bestCombo : run.bestCombo)
    : pondCount(run)
  return Math.max(0, Math.min(1, count / Math.max(1, level.target)))
}

export type NearMissReason =
  | 'rehookTimeout'
  | 'decoy'
  | 'claw'
  | 'overheat'
  | 'armor'
  | 'late'
  | 'slip'
  | 'short'
  | 'bossClock'
  | 'noPins'
  | 'hazard'
  | 'combo'
  | 'perfect'
  | 'tool'
  | 'clock'

export type NearMissCoachAdvice = {
  progressPct: number
  reason: NearMissReason
  cause: string
  tip: string
  suggestedRodId: number | null
  suggestedRodName: string | null
  suggestedRodSummary: string | null
}

const timedTools = new Set(['bell', 'lens', 'pin', 'orb', 'pearl'])

const counterRodsByReason: Record<NearMissReason, readonly number[]> = {
  rehookTimeout: [3, 1, 2],
  decoy: [2, 4, 3],
  claw: [1, 3, 2],
  overheat: [1, 3, 2],
  armor: [2, 1, 3],
  late: [1, 3, 2],
  slip: [1, 3, 2],
  short: [1, 3, 2],
  bossClock: [1, 3, 2],
  noPins: [4, 3, 2],
  hazard: [3, 2, 5],
  combo: [5, 2, 3],
  perfect: [2, 4, 3],
  tool: [4, 3, 2],
  clock: [3, 2, 4],
}

const coachCopy: Record<FishingLang, Record<NearMissReason, { cause: string; tip: string }>> = {
  en: {
    rehookTimeout: {
      cause: 'Missed the rehook tap window right after the dive.',
      tip: 'Tap the glowing boss ring as soon as the shrink ring enters green.',
    },
    decoy: {
      cause: 'Tapped a decoy shadow instead of the real twin.',
      tip: 'Look for the solid diamond ◆ above the real fish.',
    },
    claw: {
      cause: 'Anchor Crab locked a pull when releasing late.',
      tip: 'Lift your finger the instant the ring turns red.',
    },
    overheat: {
      cause: 'Ember heat hit max and shortened your release window.',
      tip: 'Release promptly on red so the thermometer cools between pulls.',
    },
    armor: {
      cause: 'Shots bounced off boss armor and cost extra seconds.',
      tip: 'Wait for the sweep to line up with the glowing weakpoint.',
    },
    late: {
      cause: 'Late release on red broke line grip.',
      tip: 'Release as soon as the yellow KEEP HOLDING cues switch to red.',
    },
    slip: {
      cause: 'Early release caused the line to slip backward.',
      tip: 'Hold steadily through green until the ring turns red.',
    },
    short: {
      cause: 'Pull fell short of the green bar before red.',
      tip: 'Start holding right as the bite opens so the bar fills in time.',
    },
    bossClock: {
      cause: 'Only one clean pull short when the timer ran out.',
      tip: 'Keep pulls clean without slips to finish with seconds to spare.',
    },
    noPins: {
      cause: 'Ran out of Current Pins before clearing all targets.',
      tip: 'Land multiple catches during each Current Pin window.',
    },
    hazard: {
      cause: 'Hitting hazards cost key seconds near the finish.',
      tip: 'Tap mid-cast to recall off bombs or save Shield for danger lanes.',
    },
    combo: {
      cause: 'Streak broke just shy of the chain target.',
      tip: 'Wait for an open lane or recall a wide cast to protect your streak.',
    },
    perfect: {
      cause: 'Just short of the Perfect catch goal.',
      tip: 'Wait for the green centre chevron above the fish before casting.',
    },
    tool: {
      cause: 'Timed tool expired just before the final catch.',
      tip: 'Chain casts immediately after picking up the stage tool.',
    },
    clock: {
      cause: 'Ran out of time right at the finish line.',
      tip: 'Cast cleanly on the opening sweep and chain combos for speed.',
    },
  },
  vi: {
    rehookTimeout: {
      cause: 'Trễ nhịp chạm móc lại sau khi Boss lặn.',
      tip: 'Chạm ngay vòng sáng khi vòng co chạm vùng xanh.',
    },
    decoy: {
      cause: 'Chạm nhầm bóng giả thay vì cá thật.',
      tip: 'Quan sát dấu thoi đặc ◆ phía trên con cá thật.',
    },
    claw: {
      cause: 'Càng cua kẹp mất nhịp vì nhả trễ lúc báo đỏ.',
      tip: 'Buông tay ngay khi vòng chuyển sang đỏ.',
    },
    overheat: {
      cause: 'Thanh nhiệt chạm đỉnh làm hẹp cửa sổ nhả.',
      tip: 'Nhả dứt khoát khi đỏ để hạ nhiệt giữa các nhịp.',
    },
    armor: {
      cause: 'Lưỡi câu bật khỏi giáp làm mất thêm thời gian.',
      tip: 'Canh kim quét đúng điểm yếu phát sáng trước khi thả.',
    },
    late: {
      cause: 'Nhả trễ khi chuyển đỏ làm tuột dây.',
      tip: 'Nhả ngay khi cảnh báo vàng chuyển sang ĐỎ.',
    },
    slip: {
      cause: 'Buông sớm giữa nhịp làm dây tụt ngược.',
      tip: 'Giữ đều tay hết pha xanh đến lúc báo đỏ.',
    },
    short: {
      cause: 'Kéo chưa đầy vạch xanh trước khi chuyển đỏ.',
      tip: 'Giữ ngay khi Boss bắt đầu cắn câu để đủ lực.',
    },
    bossClock: {
      cause: 'Chỉ thiếu khoảng 1 nhịp kéo nữa là hạ Boss.',
      tip: 'Giữ các nhịp sạch liên tiếp để không bị mất giờ.',
    },
    noPins: {
      cause: 'Hết Ghim dòng chảy ngay trước khi đủ cá.',
      tip: 'Tranh thủ bắt nhiều cá trong mỗi lần ghim dòng chảy.',
    },
    hazard: {
      cause: 'Đụng bẫy ở đoạn cuối làm hụt vài giây quyết định.',
      tip: 'Chạm thu dây giữa đường nếu lệch hoặc dùng Khiên chắn bẫy.',
    },
    combo: {
      cause: 'Đứt chuỗi ngay sát mục tiêu.',
      tip: 'Chờ đường thoáng hoặc thu dây sớm khi thấy dễ hụt.',
    },
    perfect: {
      cause: 'Còn thiếu rất ít cú Chuẩn (Perfect).',
      tip: 'Đợi mũi tên xanh lá ở tâm cá rồi hãy chạm thả.',
    },
    tool: {
      cause: 'Hiệu lực vật phẩm màn vừa hết ngay sát đích.',
      tip: 'Thả câu liên tiếp ngay sau khi ăn vật phẩm màn.',
    },
    clock: {
      cause: 'Hết giờ ngay khi chỉ còn cách đích một bước.',
      tip: 'Thả gọn từ đầu ván và giữ nhịp đều để tiết kiệm giây.',
    },
  },
}

function classifyNearMissReason(run: FishingRun): NearMissReason {
  const level = pondStages[run.stage - 1]
  const v = run.voyage
  if (level.boss) {
    if (v?.mistake === 'rehook' || run.lastOutcome === 'rehookTimeout') return 'rehookTimeout'
    if (run.lastOutcome === 'decoy' || (v?.decoyHitAt ?? 0) > 0) return 'decoy'
    if (v?.mistake === 'claw' || run.lastOutcome === 'claw' || run.lastOutcome === 'clawZero') return 'claw'
    if ((run.stage === 44 || run.stage === 104) && (run.hadOverheat || (v?.heat ?? 0) >= 85)) return 'overheat'
    if (run.armorHits > 0 || run.lastOutcome === 'armor') return 'armor'
    if (run.slips >= 2 || v?.mistake === 'late' || run.lastOutcome === 'late') return 'late'
    if (run.lastOutcome === 'slip') return 'slip'
    if (v?.mistake === 'short' || run.lastOutcome === 'short') return 'short'
    return 'bossClock'
  }
  if (run.stage === 30 && v?.pins === 0 && run.elapsed < run.limit) return 'noPins'
  if (run.bombHits > 0 || run.feedback === 'bomb' || run.feedback === 'sting') return 'hazard'
  if (level.metric === 'combo' || run.streakBreaks > 0) return 'combo'
  if (level.metric === 'perfect' || run.stage === 66) return 'perfect'
  if (level.tool && timedTools.has(level.tool)) return 'tool'
  return 'clock'
}

export function nearMissCoach(
  run: FishingRun,
  equippedCount: number,
  equippedRodId: number,
  lang: FishingLang = 'en',
): NearMissCoachAdvice | null {
  if (!run.stage || pondStars(run) > 0) return null
  const ratio = adventureProgressRatio(run)
  if (ratio < 0.7) return null
  const progressPct = Math.min(99, Math.round(ratio * 100))
  const reason = classifyNearMissReason(run)
  const { cause, tip } = coachCopy[lang][reason]
  const candidates = counterRodsByReason[reason]
  const suggestedRodId = candidates.find(
    id => id > 0 && id !== equippedRodId && equippedCount >= rodRequirements[id],
  ) ?? null
  const suggestedInfo = suggestedRodId !== null ? rodPassiveInfo(suggestedRodId, lang) : null
  return {
    progressPct,
    reason,
    cause,
    tip,
    suggestedRodId,
    suggestedRodName: suggestedRodId !== null ? rods[suggestedRodId] : null,
    suggestedRodSummary: suggestedInfo ? `${suggestedInfo.role} · ${suggestedInfo.summary}` : null,
  }
}
