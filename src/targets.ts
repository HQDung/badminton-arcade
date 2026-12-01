import { hitWindow, isPerfect } from './game'
import type { Feed, Shot, Side } from './game'

export type GameMode = 'arcade' | 'targets'
export type TargetOutcome = 'broken' | 'bonus' | 'wrong' | 'graze' | 'early' | 'late' | 'miss'
export type TargetKind = 'regular' | 'gold' | 'bonus'
type TargetChoice = { side: Side; kind: TargetKind }

export function makeTargetFeeds(feeds: Feed[]): Feed[] {
  const lessons = [
    { contact: 2620, duration: 4250, originX: -0.35, arc: 2.75, target: 'left', lessonWindow: 260 },
    { contact: 2100, duration: 3650, originX: 0.46, arc: 2.95, target: 'right', lessonWindow: 225 },
    { contact: 1920, duration: 3440, originX: -0.22, arc: 3.15, target: 'left', lessonWindow: hitWindow },
  ] as const
  let start = 0
  return feeds.map((feed, index) => {
    const lesson = lessons[index]
    const { duration, contact: flight, ...placement } = lesson ?? {
      duration: feed.end - feed.start, contact: feed.contact - feed.start,
    }
    const result = { ...feed, ...placement, start, contact: start + flight, end: start + duration }
    start = result.end
    return result
  })
}

export const courts = [
  { mode: 'arcade', name: 'Đập cầu', x: -4.25, surface: '#257367', accent: '#d3f65a' },
  { mode: 'targets', name: 'Phá bia', x: 4.25, surface: '#246579', accent: '#7af2dc' },
] as const

export const targetLabel: Record<TargetOutcome, string> = {
  broken: 'Vỡ bia',
  bonus: 'Vỡ bia thưởng',
  wrong: 'Sai hướng',
  graze: 'Sượt bia',
  early: 'Sớm',
  late: 'Muộn',
  miss: 'Bỏ lỡ',
}

export const isGoldTarget = (index: number) => index === 3 || index === 7
export const isBrokenTarget = (outcome: TargetOutcome) => outcome === 'broken' || outcome === 'bonus'

export function targetChoices(feed: Feed, index: number): TargetChoice[] {
  if (index === 2) return [{ side: 'left', kind: 'regular' }, { side: 'right', kind: 'bonus' }]
  return [{ side: feed.target, kind: isGoldTarget(index) ? 'gold' : 'regular' }]
}

export function judgeTarget(feed: Feed, shot: Shot, index: number): TargetOutcome {
  if (shot.timing !== 'hit') return shot.timing
  const choice = targetChoices(feed, index).find(({ side }) => side === shot.side)
  if (!choice) return 'wrong'
  if (choice.kind !== 'regular' && !isPerfect(feed, shot)) return 'graze'
  return choice.kind === 'bonus' ? 'bonus' : 'broken'
}

const medals = [
  { name: 'Đồng', minimum: 4 },
  { name: 'Bạc', minimum: 7 },
  { name: 'Vàng', minimum: 9 },
]

export function targetMedal(broken: number) {
  const next = medals.findIndex(({ minimum }) => broken < minimum)
  const medal = next < 0 ? medals[medals.length - 1] : medals[next - 1]
  return {
    medal: medal?.name,
    next: next < 0 ? undefined : medals[next].name,
    needed: next < 0 ? 0 : medals[next].minimum - broken,
  }
}
