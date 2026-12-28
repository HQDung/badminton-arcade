import type { FishingRun, Spot } from './fishing.hot'

export const waters = { pond: 'Lotus Pond', sea: 'Sunset Sea', river: 'Wild River', night: 'Night Bay' }
export const spots = Object.keys(waters) as Spot[]
export const speciesList = ['minnow', 'puffer', 'gold', 'grouper', 'balloon', 'tuna', 'shark', 'whale'] as const
type Species = typeof speciesList[number]
type Metric = 'fish' | 'score' | 'combo' | 'minnow' | 'puffer' | 'gold'
type Goal = [Metric, number]
const routes: Record<Spot, Goal[]> = {
  pond: [['minnow', 2], ['fish', 4], ['combo', 3]],
  sea: [['puffer', 1], ['score', 500], ['combo', 5]],
  river: [['fish', 5], ['puffer', 2], ['score', 800]],
  night: [['gold', 1], ['gold', 2], ['score', 1200]],
}
const labels = { fish: 'Fish', score: 'Points', combo: 'In a row', minnow: 'Striped fish', puffer: 'Pufferfish', gold: 'Golden fish' }
const labelsVi: Record<Metric, string> = { fish: 'Cá', score: 'Điểm', combo: 'Liên tiếp', minnow: 'Cá sọc', puffer: 'Cá nóc', gold: 'Cá vàng' }
export interface Journal {
  counts: Partial<Record<Species, number>>
  marks: number[]
  day: number
  daily: number[]
  medals: number
  prisms: number
}

export function localDay(date: Date) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000
}

function natural(n: unknown) {
  return typeof n === 'number' && Number.isSafeInteger(n) && n > 0 ? n : 0
}
export function readJournal(data?: Partial<Journal>): Journal {
  const counts: Journal['counts'] = {}
  for (const kind of speciesList) if (natural(data?.counts?.[kind])) counts[kind] = data?.counts?.[kind]
  return {
    counts, prisms: natural(data?.prisms), day: natural(data?.day), medals: natural(data?.medals),
    marks: Array.from({ length: 12 }, (_, i) => natural(data?.marks?.[i])),
    daily: Array.from({ length: 3 }, (_, i) => natural(data?.daily?.[i])),
  }
}

function dailyGoals(day: number): Goal[] {
  return [['fish', 5 + day % 4], day % 2 ? ['puffer', 2] : ['minnow', 4], ['score', 600 + day % 3 * 100]]
}

export function objectives(book: Journal, day: number, spot?: Spot, locale: 'en' | 'vi' = 'en') {
  const goals = spot ? routes[spot] : dailyGoals(day)
  const dict = locale === 'vi' ? labelsVi : labels
  return goals.map(([metric, target], i) => {
    const index = spot ? spots.indexOf(spot) * 3 + i : i
    const value = spot ? book.marks[index] : book.day === day ? book.daily[i] : 0
    return { metric, index, target, value: Math.min(value, target), done: value >= target, text: dict[metric] + ' ' + Math.min(value, target) + '/' + target }
  })
}

export function fishLanded(run: FishingRun) {
  if (run.voyage) return run.voyage.landings
  let total = 0
  for (const kind of speciesList) if (kind !== 'whale') total += run.count[kind]
  return total
}

export function finishTrip(book: Journal, run: FishingRun, day: number) {
  const next = readJournal(book)
  if (next.day !== day) next.daily.fill(0)
  next.day = day
  if (run.rareCaught) next.prisms++
  for (const kind of speciesList) {
    const n = run.count[kind]
    if (n) next.counts[kind] = (next.counts[kind] ?? 0) + n
  }
  const values = { ...run.count, fish: fishLanded(run), score: run.score, combo: run.bestCombo }
  if (!run.voyage) for (const { index, metric } of objectives(book, day, run.spot)) {
    next.marks[index] = Math.max(next.marks[index], values[metric])
  }
  const tasks = objectives(book, day)
  for (const { index, metric } of tasks) next.daily[index] += values[metric]
  if (tasks.some(task => !task.done) && objectives(next, day).every(task => task.done)) next.medals++
  return next
}
