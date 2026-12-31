export const badmintonDailyKey = 'badminton-arcade.daily-challenge-v1'
export const dailyTarget = 5
export type DailyRecord = { best: number; completed: boolean }

export function dailySeed(day: string): number {
  let hash = 2166136261
  for (const char of day) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619)
  return hash >>> 0
}

export function createDailyTracker(raw: string | null, save: (raw: string) => void) {
  let records: Record<string, DailyRecord> = Object.create(null)
  try {
    const data: unknown = raw ? JSON.parse(raw) : null
    if (data && typeof data === 'object' && !Array.isArray(data)) {
      for (const [day, value] of Object.entries(data)) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !value || typeof value !== 'object' || Array.isArray(value)) continue
        const entry = value as Record<string, unknown>
        if (typeof entry.best !== 'number' || !Number.isSafeInteger(entry.best) || entry.best < 0) continue
        records[day] = { best: entry.best, completed: entry.best >= dailyTarget }
      }
    }
  } catch { /* Ignore damaged storage. */ }
  let active: string | undefined
  return {
    get anyCompleted(): boolean { return Object.values(records).some(record => record.completed) },
    get(day: string): DailyRecord { return records[day] ?? { best: 0, completed: false } },
    start(day: string) { active = day },
    cancel() { active = undefined },
    finish(best: number): DailyRecord | undefined {
      if (!active || !Number.isSafeInteger(best) || best < 0) return
      const day = active
      active = undefined
      const nextBest = Math.max(records[day]?.best ?? 0, best)
      const record = { best: nextBest, completed: nextBest >= dailyTarget }
      records = { ...records, [day]: record }
      try { save(JSON.stringify(records)) } catch { /* Continue in memory. */ }
      return record
    },
  }
}
