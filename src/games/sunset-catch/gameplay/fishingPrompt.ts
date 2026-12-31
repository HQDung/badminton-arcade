import { sunsetText } from '../i18n/sunsetLocale'
import { stageNumber } from '../modes/pond/adventure'
import { rodPassiveInfo } from './fishingRods'
import type { Slot } from './fishingPowers.hot'
import {
  adventureRodId,
  bossWarning,
  fastNextWarning,
  fishingAimTarget,
  fishingFightCue,
  fishingMeterPercent,
  fishingStars,
  rehookZone,
  releasePercent,
  requiredStagePull,
  rescuePercent,
  stealingRod,
  type FishingRun,
} from './fishing.hot'
import { canRecall, pondCount, pondStages, pondStars, pullCount, tugGoal } from '../modes/pond/pond.hot'
import { bossPhase } from '../modes/voyage/voyageBoss.hot'

export type FishingLang = 'en' | 'vi'

type CommandTone = 'aim' | 'hold' | 'warn' | 'release' | 'tap' | 'wait' | 'rescue' | 'done'

export function clampFrameDelta(delta: number): number {
  return Math.min(50, Math.max(0, delta))
}

export type AdventureHudSnapshot = {
  lang: FishingLang
  phase: FishingRun['phase']
  cue: ReturnType<typeof fishingFightCue> | null
  tone: CommandTone
  icon: string
  action: string
  ariaLabel: string
  secondary: string
  secondaryTone: 'neutral' | 'good' | 'bad' | 'hot' | 'alert'
  subText: string
  meterPercent: number
  meterMarkerPercent: number
  slippedPercent: number
  warning: boolean
  fastNext: boolean
  hot: boolean
  heat: number
  rehook: number
  rehookZone: ReturnType<typeof rehookZone>
  rehookPickReal: boolean
  beat: number
  cleanBeats: number
  pulls: number
  clawLost: boolean
  phaseIndex: 1 | 2 | 3
  stripGoal: string
  stripPhase: string
  time: number
  inValidZone: boolean
  canAct: boolean
  rodId: number
  rodPassive: string
  clawGuard: boolean
  pendingPower: Slot
  comboProgress: number
  perfectProgress: number
  assistActive: boolean
  assistCommitted: boolean
}

export function currentFishingLang(): FishingLang {
  return typeof document !== 'undefined' && document.documentElement.lang === 'vi' ? 'vi' : 'en'
}

export function adventureRodLabel(rodId: number, lang: FishingLang = currentFishingLang()): string {
  return rodPassiveInfo(rodId, lang).short
}

const phaseLabelsVi: Record<string, string> = {
  'Short pull': 'Nhịp ngắn',
  'Long pull': 'Nhịp dài',
  'Quick pull': 'Nhịp nhanh',
  Eclipse: 'Nguyệt thực',
  Moonrise: 'Trăng lên',
  Shell: 'Vỏ giáp',
  Crystal: 'Pha lê',
  Burst: 'Bùng nổ',
  Thunder: 'Sấm sét',
  'Deep pull': 'Kéo sâu',
  Coral: 'San hô',
  Pulse: 'Xung sáng',
  Armor: 'Giáp',
  Wave: 'Sóng',
  Sprint: 'Nước rút',
  Surfaced: 'Nổi mặt',
  'Mud dive': 'Lặn bùn',
  'Cracked crown': 'Vỡ vương miện',
  Surge: 'Dâng trào',
  Shock: 'Sốc điện',
  'Reverse flow': 'Dòng ngược',
  Current: 'Dòng chảy',
  'Lightning burst': 'Tia chớp',
  Charge: 'Tích điện',
  'Deep freeze': 'Đóng băng sâu',
  Ice: 'Băng giá',
  Heat: 'Nhiệt',
  'First twin': 'Song sinh 1',
  'Second twin': 'Song sinh 2',
  'Claw lock': 'Khóa càng',
  Landing: 'Cập bến',
  Glide: 'Lướt sóng',
  'Double flash': 'Chớp đôi',
  Upstream: 'Ngược dòng',
  Rehooked: 'Đã móc lại',
  Thermal: 'Van nhiệt',
  'Short beat': 'Phách ngắn',
  'Long beat': 'Phách dài',
  'Mirage twin': 'Ảo ảnh kép',
  Mirage: 'Ảo ảnh',
  'Cracked armor': 'Giáp nứt',
  'Eye of storm': 'Tâm xoáy an toàn',
  'Raised sails': 'Buồm căng',
  Plates: 'Phiến giáp',
  'Rehook · Mirage': 'Móc · Ảo ảnh',
  'Astral frenzy': 'Cuồng nộ sao',
}

export function translateBossPhase(phase: string, lang: FishingLang = currentFishingLang()): string {
  if (!phase || lang === 'en') return phase
  return phaseLabelsVi[phase] ?? phase
}

const copy = {
  en: {
    castHint: 'Tap to cast',
    castAria: 'Tap water to cast',
    recall: 'Tap to recall',
    casting: 'Casting…',
    ringWait: 'Wait for the ring',
    ringTap: 'Tap now',
    bombAhead: 'Bomb ahead · wait',
    missedEarly: 'Early · Tap later',
    missedLate: 'Late · Tap earlier',
    missedRing: 'Miss · Wait for a ring',
    reel: 'Reeling…',
    bite: 'Get ready',
    biteRehook: 'Rehooked!',
    hold: 'HOLD',
    warn: 'KEEP HOLDING',
    release: 'RELEASE',
    dive: 'DIVING',
    rehookWait: 'WAIT',
    rehookTap: 'TAP',
    rehookLate: 'LATE',
    rescueReady: 'GET READY',
    rescueDone: 'RECOVERED',
    rescueTap: (left: number) => `TAP ×${left}`,
    land: 'LANDING!',
    celebrate: 'LANDED!',
    splash: 'ESCAPED!',
    done: 'ROUND OVER',
    doneWon: 'ROUND CLEAR',
    donePins: 'OUT OF PINS',
    fastNext: 'FAST NEXT',
    hot: 'HOT',
    switchTarget: 'Target',
    map: 'Map',
    pause: 'Pause',
    sound: 'Sound',
    mute: 'Mute sound',
    unmute: 'Unmute sound',
    shieldReady: 'Shield ready',
    last: {
      perfect: 'Last · Perfect!',
      good: 'Last · Good!',
      short: 'Last · Too short',
      late: 'Last · Too late',
      claw: 'Last · Claw −1',
      clawZero: 'Last · Claw locked',
      slip: 'Last · Line slipped',
      armor: 'Last · Armor',
      early: 'Last · Early',
      lateTap: 'Last · Late',
      decoy: 'Last · Decoy ◇×',
      rehookTimeout: 'Last · Missed tap',
      rehook: 'Last · Hooked!',
    },
    phases100: ['Armor', 'Rehook · Wave', 'Frenzy'],
    phases120: ['Armor', 'Rehook · Mirage', 'Frenzy'],
    pulls: (clean: number, total: number) => `${clean}/${total} pulls`,
    stage30Goal: 'Seahorses',
  },
  vi: {
    castHint: 'Chạm để thả',
    castAria: 'Chạm nước để thả',
    recall: 'Chạm thu dây',
    casting: 'Đang thả…',
    ringWait: 'Đợi vòng sáng',
    ringTap: 'Chạm ngay',
    bombAhead: 'Có bom · hãy chờ',
    missedEarly: 'Sớm · Chạm muộn hơn',
    missedLate: 'Muộn · Chạm sớm hơn',
    missedRing: 'Hụt · Đợi vòng sáng',
    reel: 'Đang kéo…',
    bite: 'Chuẩn bị',
    biteRehook: 'Móc lại!',
    hold: 'GIỮ',
    warn: 'GIỮ TIẾP',
    release: 'NHẢ',
    dive: 'ĐANG LẶN',
    rehookWait: 'CHỜ',
    rehookTap: 'CHẠM',
    rehookLate: 'MUỘN',
    rescueReady: 'CHUẨN BỊ',
    rescueDone: 'ĐÃ LẤY CẦN',
    rescueTap: (left: number) => `CHẠM ×${left}`,
    land: 'KÉO LÊN!',
    celebrate: 'BẮT TRÚNG!',
    splash: 'TUỘT CẦN!',
    done: 'HẾT GIỜ',
    doneWon: 'HOÀN THÀNH',
    donePins: 'HẾT GHIM',
    fastNext: 'SẮP NHANH',
    hot: 'NÓNG',
    switchTarget: 'Đổi cá',
    map: 'Bản đồ',
    pause: 'Tạm dừng',
    sound: 'Âm thanh',
    mute: 'Tắt tiếng',
    unmute: 'Bật tiếng',
    shieldReady: 'Khiên sẵn sàng',
    last: {
      perfect: 'Trước · Chuẩn!',
      good: 'Trước · Tốt!',
      short: 'Trước · Giữ quá ngắn',
      late: 'Trước · Nhả trễ',
      claw: 'Trước · Mất 1 nhịp',
      clawZero: 'Trước · Kẹt càng',
      slip: 'Trước · Dây xổ',
      armor: 'Trước · Bật giáp',
      early: 'Trước · Sớm',
      lateTap: 'Trước · Muộn',
      decoy: 'Trước · Nhầm bóng ◇×',
      rehookTimeout: 'Trước · Trễ chạm',
      rehook: 'Trước · Móc trúng!',
    },
    phases100: ['Khiên', 'Móc · Sóng', 'Cuồng nộ'],
    phases120: ['Khiên', 'Móc · Ảo ảnh', 'Cuồng nộ'],
    pulls: (clean: number, total: number) => `${clean}/${total} nhịp`,
    stage30Goal: 'Cá ngựa',
  },
} as const

export function adventureHudSnapshot(run: FishingRun, lang: FishingLang = currentFishingLang(), aimTarget?: number): AdventureHudSnapshot {
  const t = copy[lang]
  const stage = pondStages[run.stage - 1]
  const pulls = pullCount(run)
  const v = run.voyage
  const cue = run.phase === 'fight' ? fishingFightCue(run) : null
  const warning = bossWarning(run)
  const fastNext = fastNextWarning(run)
  const heat = Math.round(v?.heat ?? 0)
  const hot = (run.stage === 44 || run.stage === 104) && heat >= 100
  const zone = rehookZone(run)
  const rehook = v?.rehookUntil
    ? (run.motion < v.landingAt! ? -1 : Math.max(1, Math.ceil((v.rehookUntil - run.motion) / 1000)))
    : 0
  const time = Math.max(0, Math.ceil((run.limit - run.elapsed) / 1000))
  const stealing = stealingRod(run)
  const required = tugGoal(run)

  let tone: CommandTone = 'aim'
  let action: string = t.castHint
  let ariaLabel: string = t.castAria
  let meterPercent = 0
  let meterMarkerPercent = 0
  let slippedPercent = 0
  let inValidZone = false
  let canAct = false

  if (run.phase === 'done') {
    tone = 'done'
    const won = stage ? pondStars(run) > 0 : fishingStars(run.score) > 0
    action = won ? t.doneWon : run.stage === 30 && time > 0 ? t.donePins : t.done
    ariaLabel = action
  } else if (rehook !== 0) {
    if (zone === 'dive') {
      tone = 'wait'
      action = t.dive
      ariaLabel = t.dive
    } else if (zone === 'valid') {
      tone = 'tap'
      action = `${t.rehookTap} · ${rehook}s`
      ariaLabel = `${t.rehookTap} · ${rehook}s`
      inValidZone = true
      canAct = true
      meterPercent = 100
    } else if (zone === 'late') {
      tone = 'release'
      action = `${t.rehookLate} · ${rehook}s`
      ariaLabel = `${t.rehookLate} · ${rehook}s`
      canAct = true
      meterPercent = 25
    } else {
      tone = 'wait'
      action = `${t.rehookWait} · ${rehook}s`
      ariaLabel = `${t.rehookWait} · ${rehook}s`
      canAct = true
      meterPercent = 65
    }
  } else if (run.phase === 'rescue') {
    if (stealing) {
      tone = 'wait'
      action = t.rescueReady
      ariaLabel = t.rescueReady
    } else if (run.tugs >= required) {
      tone = 'hold'
      action = t.rescueDone
      ariaLabel = t.rescueDone
      meterPercent = 100
    } else {
      tone = 'rescue'
      action = t.rescueTap(required - run.tugs)
      ariaLabel = action
      canAct = true
      meterPercent = rescuePercent(run)
    }
  } else if (run.phase === 'fight') {
    canAct = true
    if (cue === 'bite') {
      tone = 'wait'
      action = run.cleanBeats === 2 && v?.coast.rehook ? t.biteRehook : t.bite
      ariaLabel = action
    } else if (cue === 'release') {
      tone = 'release'
      action = t.release
      ariaLabel = t.release
      meterPercent = releasePercent(run)
      inValidZone = !run.strained
    } else if (warning) {
      tone = 'warn'
      action = t.warn
      ariaLabel = t.warn
      meterPercent = fishingMeterPercent(run)
      inValidZone = meterPercent >= 100
    } else {
      tone = 'hold'
      action = t.hold
      ariaLabel = t.hold
      meterPercent = fishingMeterPercent(run)
      inValidZone = meterPercent >= 100
    }
    if ((run.stage === 52 || run.stage === 64 || run.stage === 72) && (run.beatSlip ?? 0) > 0 && cue !== 'release') {
      const req = Math.max(1, requiredStagePull(run))
      slippedPercent = Math.min(100 - meterPercent, Math.round(100 * (run.beatSlip ?? 0) / req))
    }
    if (run.stage === 44 || run.stage === 104) meterMarkerPercent = 60
  } else if (run.phase === 'cast') {
    tone = 'wait'
    canAct = canRecall(run)
    action = canAct ? t.recall : t.casting
    ariaLabel = action
  } else if (run.phase === 'reel') {
    tone = 'wait'
    action = t.reel
    ariaLabel = t.reel
  } else if (run.phase === 'land') {
    tone = 'hold'
    action = t.land
    ariaLabel = t.land
    meterPercent = 100
  } else if (run.phase === 'celebrate') {
    tone = 'hold'
    action = t.celebrate
    ariaLabel = t.celebrate
    meterPercent = 100
  } else if (run.phase === 'splash') {
    tone = 'release'
    action = t.splash
    ariaLabel = t.splash
  } else {
    tone = 'aim'
    action = t.castHint
    ariaLabel = t.castAria
    const recentMiss = run.feedback === 'miss' && run.motion - run.feedbackAt >= 0 && run.motion - run.feedbackAt < 650
    if (recentMiss && (run.missReason === 'early' || run.missReason === 'late')) {
      action = run.missReason === 'early' ? t.missedEarly : t.missedLate
      ariaLabel = action
    } else if (run.stage === 2 && !run.endless && !run.practice) {
      const target = aimTarget ?? fishingAimTarget(run)
      const kind = target >= 0 ? run.fish[target]?.kind : undefined
      inValidZone = kind === 'puffer'
      action = kind === 'puffer' ? t.ringTap : kind === 'bomb' ? t.bombAhead : t.ringWait
      ariaLabel = action
    } else if (run.stage === 1) {
      inValidZone = (aimTarget ?? fishingAimTarget(run)) >= 0
      action = inValidZone ? t.ringTap
        : !recentMiss ? t.ringWait
          : run.missReason === 'early' ? t.missedEarly
            : run.missReason === 'late' ? t.missedLate : t.missedRing
      ariaLabel = action
    }
    canAct = true
  }

  // Secondary row: previous beat/tap outcome (max 800 ms), or HOT / FAST NEXT warning.
  let secondary = ''
  let secondaryTone: AdventureHudSnapshot['secondaryTone'] = 'neutral'
  const outcomeAge = run.lastOutcomeAt !== undefined ? run.motion - run.lastOutcomeAt : Infinity
  if (run.lastOutcome && outcomeAge >= 0 && outcomeAge < 800) {
    secondary = t.last[run.lastOutcome]
    secondaryTone = run.lastOutcome === 'perfect' || run.lastOutcome === 'good' || run.lastOutcome === 'rehook'
      ? 'good' : 'bad'
  } else if (hot) {
    secondary = t.hot
    secondaryTone = 'hot'
  } else if (fastNext) {
    secondary = t.fastNext
    secondaryTone = 'alert'
  }

  const phaseIndex: 1 | 2 | 3 = run.cleanBeats < 2 ? 1 : run.cleanBeats < 4 ? 2 : 3
  const stageGoalText = run.stage === 30 ? t.stage30Goal : sunsetText(stage?.goal ?? '', lang)
  const stripGoal = stage?.boss
    ? t.pulls(run.cleanBeats, pulls)
    : `${stageGoalText} · ${pondCount(run)}/${stage?.target ?? 0}`
  let stripPhase = ''
  if (run.stage === 100) {
    stripPhase = `${sunsetText(stage?.name ?? '', lang)} · ${t.phases100[phaseIndex - 1]}`
  } else if (run.stage === 120) {
    stripPhase = `${sunsetText(stage?.name ?? '', lang)} · ${t.phases120[phaseIndex - 1]}`
  } else if (stage?.boss) {
    const p = v ? translateBossPhase(bossPhase(run), lang) : ''
    stripPhase = p ? `${sunsetText(stage.name, lang)} · ${p}` : sunsetText(stage.name, lang)
  } else if (stage) {
    stripPhase = run.endless ? sunsetText(stage.name, lang) : `${stageNumber(run.stage)}. ${sunsetText(stage.name, lang)}`
  }

  const icon = tone === 'release' ? '✋' : tone === 'hold' || tone === 'warn' ? '✊' : tone === 'tap' || tone === 'rescue' ? '👆' : '🎣'
  const beat = run.beats + 1
  const subText = secondary || (stage?.boss ? `${sunsetText(stage.name, lang)} · ${beat}` : stageGoalText)

  return {
    lang,
    phase: run.phase,
    cue,
    tone,
    icon,
    action,
    ariaLabel,
    secondary,
    secondaryTone,
    subText,
    meterPercent,
    meterMarkerPercent,
    slippedPercent,
    warning,
    fastNext,
    hot,
    heat,
    rehook,
    rehookZone: zone,
    rehookPickReal: v?.rehookPickReal ?? true,
    beat,
    cleanBeats: run.cleanBeats,
    pulls,
    clawLost: run.stage === 52 && run.clawLostAt !== undefined && run.motion - run.clawLostAt < 900,
    phaseIndex,
    stripGoal,
    stripPhase,
    time,
    inValidZone,
    canAct,
    rodId: adventureRodId(run),
    rodPassive: rodPassiveInfo(adventureRodId(run), lang).summary,
    clawGuard: run.clawGuard,
    pendingPower: run.pendingPower,
    comboProgress: run.combo % 3,
    perfectProgress: run.perfects % 2,
    assistActive: run.assistActive,
    assistCommitted: run.assistCommitted,
  }
}

export function adventureSwitchTargetLabel(lang: FishingLang = currentFishingLang()): string {
  return copy[lang].switchTarget
}

export function adventureUiLabels(lang: FishingLang = currentFishingLang()) {
  return copy[lang]
}

type AdventureMissionInput = {
  practice: boolean
  practiceText: string
  practiceDone: boolean
  practiceDoneText: string
  beforeCast: boolean
  tip: string
  isBoss: boolean
  wrongTargetMsg: string
  message: string
  phase: FishingRun['phase']
  stage: number
  tapToRecallText: string
  reelingInText: string
  stageToolStep: string
  stageOneEmpty: boolean
  waitForRingText: string
  stripPhase: string
}

export function resolveAdventureMissionDisplay(input: AdventureMissionInput): { text: string; live: boolean } {
  if (input.practice) return { text: input.practiceText, live: false }
  if (input.practiceDone) return { text: input.practiceDoneText, live: false }
  if (input.beforeCast) return { text: input.tip, live: false }
  if (input.isBoss) {
    return input.wrongTargetMsg
      ? { text: input.wrongTargetMsg, live: false }
      : { text: input.stripPhase, live: true }
  }
  if (input.message) return { text: input.message, live: false }
  if (input.phase === 'cast') {
    return { text: input.stage > 1 ? input.tapToRecallText : input.reelingInText, live: false }
  }
  if (input.stageToolStep) return { text: input.stageToolStep, live: false }
  if (input.stageOneEmpty) return { text: input.waitForRingText, live: false }
  return { text: input.stripPhase, live: true }
}

export function formatStage30CatchMessage(
  pins: number,
  remaining: number,
  perfect: boolean,
  lastPinRemainingText: (n: number) => string,
  perfectSpeciesText: (label: string) => string,
  speciesName: string,
): string {
  const label = pins === 0 ? lastPinRemainingText(Math.max(0, remaining)) : speciesName
  return perfect ? perfectSpeciesText(label) : label
}

export function formatWrongTargetMessage(input: {
  stageNum: number
  metric: string
  tool?: string
  goalText: string
  toolName: string
  pearlLit: boolean
  hasFirstCatch: boolean
  caughtName?: string
  targetSpecies?: string
  hud: {
    hookPinFirst: string
    caughtNeedPerfect: string
    caughtNeedLit: string
    caughtNeedMarked: string
    caughtNeedPearlPerfect: string
    caughtNeedTool: (tool: string) => string
    caughtWrongTarget: (goal: string) => string
    caughtWrongSpecies?: (caught: string, target: string) => string
    moonNeedOneMore: string
  }
}): string {
  if (input.stageNum === 30) return input.hud.hookPinFirst
  if (input.stageNum === 74 && input.pearlLit && input.hasFirstCatch) return input.hud.moonNeedOneMore
  if (input.metric === 'perfect') return input.hud.caughtNeedPerfect
  if (input.stageNum === 35) return input.hud.caughtNeedLit
  if (input.stageNum === 78 || input.stageNum === 79) return input.hud.caughtNeedMarked
  if (input.tool) {
    if (input.tool === 'pearl' && input.stageNum !== 46 && input.stageNum !== 74) {
      return input.hud.caughtNeedPearlPerfect
    }
    return input.hud.caughtNeedTool(input.toolName)
  }
  if (input.targetSpecies && input.hud.caughtWrongSpecies) {
    return input.hud.caughtWrongSpecies(input.caughtName ?? '', input.targetSpecies)
  }
  return input.hud.caughtWrongTarget(input.goalText)
}

export function formatStagePinBadge(
  pins: number,
  remainingSec: number,
  pinsLeftText: (n: number) => string,
): { text: string; label: string } {
  const active = remainingSec > 0
  return {
    text: active ? `${pins}📌·${remainingSec}s` : `${pins}📌`,
    label: active ? `${pinsLeftText(pins)} · ${remainingSec}s` : pinsLeftText(pins),
  }
}

export function canCommandBarAct(run: FishingRun): boolean {
  return run.phase !== 'done' && (run.phase !== 'cast' || canRecall(run)) && !run.voyage?.rehookUntil
}

export type AdventureCommandDomRefs = {
  commandBox: HTMLElement | null
  commandSub: HTMLElement | null
  commandHot: HTMLElement | null
  commandSubText: HTMLElement | null
  commandMain: HTMLElement | null
  commandIcon: HTMLElement | null
  commandAction: HTMLElement | null
  commandFill: HTMLElement | null
  commandSlip: HTMLElement | null
  commandNotch: HTMLElement | null
  stripGoal: HTMLElement | null
  stripPhase: HTMLElement | null
  castButton: HTMLElement | null
}

function setAttr(el: HTMLElement | null, name: string, value: string) {
  if (el && el.getAttribute(name) !== value) el.setAttribute(name, value)
}

function setText(el: HTMLElement | null, value: string) {
  if (el && el.textContent !== value) el.textContent = value
}

export function syncAdventureCommandDom(refs: AdventureCommandDomRefs, snap: AdventureHudSnapshot) {
  setAttr(refs.commandBox, 'data-tone', snap.tone)
  setAttr(refs.commandBox, 'data-valid', String(snap.inValidZone))
  setAttr(refs.commandSub, 'data-subtone', snap.secondaryTone)
  if (refs.commandHot) {
    if (refs.commandHot.hidden !== !snap.hot) refs.commandHot.hidden = !snap.hot
    setText(refs.commandHot, snap.hot ? '🌡️' : '')
  }
  setText(refs.commandSubText, snap.subText)
  setAttr(refs.commandMain, 'data-tone', snap.tone)
  setAttr(refs.commandMain, 'data-rehook', String(snap.rehook !== 0))
  setAttr(refs.commandMain, 'data-can-act', String(snap.canAct))
  setText(refs.commandIcon, snap.icon)
  setText(refs.commandAction, snap.action)
  if (refs.commandFill) {
    const w = `${snap.meterPercent}%`
    if (refs.commandFill.style.width !== w) refs.commandFill.style.width = w
  }
  if (refs.commandSlip) {
    const hideSlip = snap.slippedPercent <= 0
    if (refs.commandSlip.hidden !== hideSlip) refs.commandSlip.hidden = hideSlip
    if (!hideSlip) {
      const left = `${snap.meterPercent}%`
      const width = `${snap.slippedPercent}%`
      if (refs.commandSlip.style.left !== left) refs.commandSlip.style.left = left
      if (refs.commandSlip.style.width !== width) refs.commandSlip.style.width = width
    }
  }
  if (refs.commandNotch) {
    const hideNotch = snap.meterMarkerPercent <= 0
    if (refs.commandNotch.hidden !== hideNotch) refs.commandNotch.hidden = hideNotch
    if (!hideNotch) {
      const left = `${snap.meterMarkerPercent}%`
      if (refs.commandNotch.style.left !== left) refs.commandNotch.style.left = left
    }
  }
  setText(refs.stripGoal, snap.stripGoal)
  setText(refs.stripPhase, snap.stripPhase)
  setAttr(refs.stripPhase, 'data-dive', String(Boolean(snap.rehook)))
  setAttr(refs.castButton, 'aria-label', snap.ariaLabel)
  setAttr(refs.castButton, 'aria-disabled', String(!snap.canAct))
}
