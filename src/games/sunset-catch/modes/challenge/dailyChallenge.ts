import { newSweepTrial } from '../pond/sweepTrial'

export const challengeMs = 30_000
const dayMs = 86_400_000
const minDay = 20_000
const maxDay = 60_000
export const challengeVersion = '1'
export type Challenge = { day: number; target?: number; fallback?: boolean }
export const todayChallenge = (now = Date.now()): Challenge => ({ day: Math.floor(now / dayMs) })
const validDay = (day: number) => Number.isInteger(day) && day >= minDay && day <= maxDay

export function readChallenge(params: URLSearchParams, now = Date.now()): Challenge | undefined {
  const tokens = params.getAll('challenge')
  if (!tokens.length) return
  const match = /^(\d{1,4})\.(\d{5})(?:\.(\d{1,2}))?$/.exec(tokens[0])
  if (tokens.length === 1 && match?.[1] === challengeVersion && validDay(Number(match[2])) &&
      (match[3] === undefined || Number(match[3]) <= 33)) {
    return { day: Number(match[2]), ...(match[3] === undefined ? {} : { target: Number(match[3]) }) }
  }
  return { ...todayChallenge(now), fallback: true }
}

export function challengeLink(page: string, challenge: Challenge): string {
  const url = new URL(page)
  url.search = ''
  url.hash = ''
  url.searchParams.set('challenge', [challengeVersion, challenge.day, challenge.target].filter(value => value !== undefined).join('.'))
  return url.href
}

export function newDailyTrial(day: number) {
  // Integer phase offset preserves the same school schedule across browsers and frame rates.
  return newSweepTrial(challengeMs, ((Math.imul(day, 2654435761) >>> 0) % 3_200))
}

type DailyBest = Record<string, number>
export function decodeDailyBest(raw: string | null): DailyBest {
  try {
    const value: unknown = JSON.parse(raw ?? '{}')
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
    return Object.fromEntries(Object.entries(value).filter(([day, score]) =>
      /^\d{5}$/.test(day) && validDay(Number(day)) && Number.isInteger(score) && score >= 0 && score <= 33))
  } catch { return {} }
}

export function updateDailyBest(best: DailyBest, day: number, score: number): DailyBest {
  if (!validDay(day) || !Number.isInteger(score) || score < 0 || score > 33) return best
  return { ...best, [day]: Math.max(best[day] ?? 0, score) }
}

export function weekEntries(best: DailyBest, day: number): number {
  const monday = day - ((day + 3) % 7)
  return Object.keys(best).filter(key => Number(key) >= monday && Number(key) < monday + 7).length
}

export function earnedWeeklyFrame(days: DailyBest): boolean {
  const counts = new Map<number, number>()
  for (const key of Object.keys(days)) {
    const day = Number(key)
    const monday = day - ((day + 3) % 7)
    const count = (counts.get(monday) ?? 0) + 1
    if (count >= 3) return true
    counts.set(monday, count)
  }
  return false
}
