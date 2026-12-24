import { areas } from '../pond/adventure'
import { pondStages } from '../pond/pond.hot'

export const ENDLESS_VERSION = 'EA1'
export const ENDLESS_CHAPTERS = 15
export const ENDLESS_BLOCK_WAVES = 30
export const ENDLESS_MAX_PACE_SCALE = 1.15
export const ENDLESS_EASE_SCALE = 0.9

export type EndlessPlayPhase = 'build' | 'peak' | 'ease'
export type EndlessPhase = EndlessPlayPhase | 'rest'

export type IsoWeekInfo = {
  isoYear: number
  isoWeek: number
  weekLabel: string // YYYY-Www
  weekCode: string // EA1-YYYYWww
  weekStartUtcMs: number
  nextResetUtcMs: number
}

export type EndlessWavePlan = {
  wave: number
  block: number
  ring: 0 | 1
  chapterIndex: number
  regionName: string
  buildStageId: number
  peakBossId: number
  easeStageId: number
  waveScale: number
  easeScale: number
}

export function isEndlessSupported(): boolean {
  return pondStages.length >= 120 && areas.length >= ENDLESS_CHAPTERS
}

export function isEndlessUnlocked(badges: readonly number[]): boolean {
  return isEndlessSupported() && (badges[119] ?? 0) >= 1
}

/**
 * ISO-8601 week date in UTC (week starts Monday 00:00 UTC; ISO year may differ from calendar year).
 */
export function isoWeekInfo(date: Date | number = Date.now()): IsoWeekInfo {
  const ms = typeof date === 'number' ? date : date.getTime()
  const utc = new Date(ms)
  const dayStart = Date.UTC(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate())
  const dayOfWeek = (new Date(dayStart).getUTCDay() + 6) % 7 // Mon=0 .. Sun=6
  const weekStartUtcMs = dayStart - dayOfWeek * 86_400_000
  const thursdayMs = weekStartUtcMs + 3 * 86_400_000
  const thursday = new Date(thursdayMs)
  const isoYear = thursday.getUTCFullYear()
  const jan4Ms = Date.UTC(isoYear, 0, 4)
  const jan4Day = (new Date(jan4Ms).getUTCDay() + 6) % 7
  const week1StartMs = jan4Ms - jan4Day * 86_400_000
  const isoWeek = Math.floor((weekStartUtcMs - week1StartMs) / (7 * 86_400_000)) + 1
  const wStr = String(isoWeek).padStart(2, '0')
  return {
    isoYear,
    isoWeek,
    weekLabel: `${isoYear}-W${wStr}`,
    weekCode: `${ENDLESS_VERSION}-${isoYear}W${wStr}`,
    weekStartUtcMs,
    nextResetUtcMs: weekStartUtcMs + 7 * 86_400_000,
  }
}

export function parseWeekCode(code: string): { isoYear: number; isoWeek: number } | null {
  const match = /^EA1-(\d{4})W(0[1-9]|[1-4]\d|5[0-3])$/.exec(code)
  if (!match) return null
  return { isoYear: Number(match[1]), isoWeek: Number(match[2]) }
}

export function compareIsoWeekDesc(a: string, b: string): number {
  const pa = parseWeekCode(a)
  const pb = parseWeekCode(b)
  if (!pa && !pb) return 0
  if (!pa) return 1
  if (!pb) return -1
  if (pb.isoYear !== pa.isoYear) return pb.isoYear - pa.isoYear
  return pb.isoWeek - pa.isoWeek
}

export function formatLocalResetTime(utcMs: number, lang: 'en' | 'vi' = 'en'): string {
  try {
    const d = new Date(utcMs)
    const locale = lang === 'vi' ? 'vi-VN' : 'en-GB'
    return new Intl.DateTimeFormat(locale, {
      weekday: 'short',
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(d)
  } catch {
    return new Date(utcMs).toISOString().slice(0, 16).replace('T', ' ') + ' UTC'
  }
}

/**
 * FNV-1a 32-bit hash over ASCII input string.
 */
export function fnv1a32(input: string): number {
  let hash = 0x811c9dc5
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i) & 0xff
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash >>> 0
}

/**
 * xorshift32 PRNG with (13, 17, 5), mapping seed 0 -> 1.
 */
export function makeXorshift32(seed: number): () => number {
  let state = (seed >>> 0) || 1
  return () => {
    state ^= state << 13
    state >>>= 0
    state ^= state >>> 17
    state >>>= 0
    state ^= state << 5
    state >>>= 0
    if (state === 0) state = 1
    return state
  }
}

/**
 * Fisher-Yates shuffle on a copy of an ascending ID list.
 */
export function shuffleIds(ids: readonly number[], seedInput: string): number[] {
  const out = ids.slice()
  const next = makeXorshift32(fnv1a32(seedInput))
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor((next() / 4294967296) * (i + 1))
    const tmp = out[i]
    out[i] = out[j]
    out[j] = tmp
  }
  return out
}

const chapterIds = Array.from({ length: ENDLESS_CHAPTERS }, (_, i) => i)
// Difficulty weight rank within a chapter (1..6, higher = harder for Build, lower = lighter for Ease).
const slotDifficultyRank: Record<number, number> = {
  1: 1, // Intro A
  5: 2, // Intro B
  2: 3, // Tool A
  6: 4, // Tool B
  3: 5, // Hard A
  7: 6, // Hard B
}

function normalDifficultyRank(stageId: number): number {
  const slot = ((stageId - 1) % 8) + 1
  return (slotDifficultyRank[slot] ?? 3) * 1000 + stageId
}

function ringOrder(weekCode: string, block: number, ring: 0 | 1, prevLastChapter: number): number[] {
  const list = shuffleIds(chapterIds, `${weekCode}|${block}|regions-${ring}`)
  if (prevLastChapter >= 0 && list[0] === prevLastChapter) {
    const tmp = list[0]
    list[0] = list[1]
    list[1] = tmp
  }
  return list
}

function blockRings(weekCode: string, block: number): { ring0: number[]; ring1: number[] } {
  let prevLast = -1
  if (block > 0) {
    // Only index 14 of ring1 can be boundary-checked, and swapping [0]<->[1] never alters index 14.
    const prevRing1 = shuffleIds(chapterIds, `${weekCode}|${block - 1}|regions-1`)
    prevLast = prevRing1[prevRing1.length - 1]
  }
  const ring0 = ringOrder(weekCode, block, 0, prevLast)
  const ring1 = ringOrder(weekCode, block, 1, ring0[ring0.length - 1])
  return { ring0, ring1 }
}

export function endlessWaveScale(wave: number): number {
  const w = Math.max(1, Math.floor(wave))
  return Math.min(ENDLESS_MAX_PACE_SCALE, Math.round((1 + 0.015 * (w - 1)) * 10000) / 10000)
}

export function endlessWavePlan(weekCode: string, wave: number): EndlessWavePlan {
  const w = Math.max(1, Math.floor(wave))
  const zeroBased = w - 1
  const block = Math.floor(zeroBased / ENDLESS_BLOCK_WAVES)
  const inBlock = zeroBased % ENDLESS_BLOCK_WAVES
  const ring: 0 | 1 = inBlock < ENDLESS_CHAPTERS ? 0 : 1
  const posInRing = inBlock % ENDLESS_CHAPTERS
  const { ring0, ring1 } = blockRings(weekCode, block)
  const chapterIndex = (ring === 0 ? ring0 : ring1)[posInRing]

  // 2 campaign bosses per chapter, shuffled once per 30-wave block.
  const baseStage = chapterIndex * 8
  const bosses = shuffleIds([baseStage + 4, baseStage + 8], `${weekCode}|${block}|boss-${chapterIndex}`)
  const peakBossId = bosses[ring]

  // 6 normal stages per chapter -> 3 pairs; each cycle of 3 chapter visits consumes all 6 normal stages.
  const occurrence = block * 2 + ring
  const cycle = Math.floor(occurrence / 3)
  const pairIndex = occurrence % 3
  const normalsOrdered = [baseStage + 1, baseStage + 2, baseStage + 3, baseStage + 5, baseStage + 6, baseStage + 7]
  const normals = shuffleIds(normalsOrdered, `${weekCode}|c${cycle}|normals-${chapterIndex}`)
  const first = normals[pairIndex * 2]
  const second = normals[pairIndex * 2 + 1]
  const firstHarder = normalDifficultyRank(first) >= normalDifficultyRank(second)
  const buildStageId = firstHarder ? first : second
  const easeStageId = firstHarder ? second : first

  return {
    wave: w,
    block,
    ring,
    chapterIndex,
    regionName: areas[chapterIndex]?.name ?? `Area ${chapterIndex + 1}`,
    buildStageId,
    peakBossId,
    easeStageId,
    waveScale: endlessWaveScale(w),
    easeScale: ENDLESS_EASE_SCALE,
  }
}

export function endlessPhaseSeed(weekCode: string, wave: number, phase: EndlessPlayPhase): number {
  const block = Math.floor((Math.max(1, Math.floor(wave)) - 1) / ENDLESS_BLOCK_WAVES)
  return fnv1a32(`${weekCode}|${block}|wave-${wave}-${phase}`) || 1
}
