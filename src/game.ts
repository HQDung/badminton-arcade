export type Side = 'left' | 'right'
export type Timing = 'early' | 'late' | 'hit' | 'miss'
export type Point = { x: number; y: number; z: number }
export type Feed = {
  start: number
  contact: number
  end: number
  originX: number
  arc: number
  target: Side
  lessonWindow?: number
  perfectWindow?: number
}
export type Shot = { timing: Timing; points: number; at: number; side?: Side }

export const hitWindow = 170 
export const perfectWindow = 45
export const returnDuration = 470
export const dropDuration = 465
export const lessonTargetHeight = 0.4
const missWindow = 480

export function makeFeeds(seed: number): Feed[] {
  let state = seed >>> 0
  const random = () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
  let start = 0

  return Array.from({ length: 10 }, (_, index) => {
    const duration = index === 0 ? 3600 : 2900
    const flight = index === 0 ? 2300 : 1500 + Math.round(random() * 330)
    const feed = {
      start,
      contact: start + flight,
      end: start + duration,
      originX: (random() - 0.5) * 5,
      arc: 2.4 + random() * 1.25,
      target: random() < 0.5 ? 'left' as const : 'right' as const,
    }
    start = feed.end
    return feed
  })
}

export const missAt = (feed: Feed) => feed.contact + missWindow
export const timingWindowFor = (feed: Feed) => feed.lessonWindow ?? hitWindow
export const perfectWindowFor = (feed: Feed) => feed.perfectWindow ?? perfectWindow

export function returnTime(feed: Feed, shot: Shot) {
  if (feed.lessonWindow === undefined) return returnDuration
  return isPerfect(feed, shot) ? 325 : 760
}

export function judge(feed: Feed, at: number, side: Side): Shot {
  const offset = at - feed.contact
  const window = timingWindowFor(feed)
  if (at >= missAt(feed)) return { timing: 'miss', points: 0, at: missAt(feed) }
  if (offset < -window) return { timing: 'early', points: 0, at, side }
  if (offset > window) return { timing: 'late', points: 0, at, side }

  const precision = 100 - Math.round(40 * Math.abs(offset) / window)
  return { timing: 'hit', points: precision + (side === feed.target ? 20 : 0), at, side }
}

export function incoming(feed: Feed, at: number): Point {
  const t = Math.max(0, (at - feed.start) / (feed.contact - feed.start))
  if (feed.lessonWindow !== undefined) {
    const travel = t + 0.55 * t * (1 - t)
    return {
      x: feed.originX + (0.76 - feed.originX) * travel,
      y: 1.76 + 0.12 * travel + feed.arc * travel * (1 - travel),
      z: -5.65 + 10.2 * travel,
    }
  }
  return {
    x: feed.originX + (0.78 - feed.originX) * t,
    y: Math.max(0.1, 1.95 + feed.arc * t * (1 - t)),
    z: -5.65 + 10.2 * t,
  }
}

export function returning(feed: Feed, shot: Shot, at: number): Point {
  const from = incoming(feed, shot.at)
  const t = Math.min(1, Math.max(0, (at - shot.at) / returnTime(feed, shot)))
  const targetX = shot.side === 'left' ? -2.25 : 2.25
  if (feed.lessonWindow !== undefined) {
    const precise = isPerfect(feed, shot)
    const travel = precise ? t * (1.34 - 0.34 * t) : t
    return {
      x: from.x + (targetX - from.x) * travel,
      y: from.y * (1 - travel) + lessonTargetHeight * travel + (precise ? 0.5 : 5.6) * travel * (1 - travel),
      z: from.z + (-5.45 - from.z) * travel,
    }
  }
  return {
    x: from.x + (targetX - from.x) * t,
    y: from.y * (1 - t) + 2.6 * t * (1 - t) + 0.08 * t,
    z: from.z + (-5.45 - from.z) * t,
  }
}

export function isPerfect(feed: Feed, shot: Shot): boolean {
  return shot.timing === 'hit' && Math.abs(shot.at - feed.contact) <= perfectWindowFor(feed)
}

export function summarize(feeds: Feed[], shots: Shot[]) {
  const hits = shots.filter((shot) => shot.timing === 'hit').length
  const corners = shots.filter((shot, index) => shot.timing === 'hit' && shot.side === feeds[index].target).length
  const perfect = shots.filter((shot, index) => isPerfect(feeds[index], shot)).length
  const early = shots.filter((shot) => shot.timing === 'early').length
  const late = shots.filter((shot) => shot.timing === 'late').length
  const misses = shots.length - hits - early - late
  const note = early > late && early >= misses
    ? `Early hits: ${early}. Wait for the timing ring to light up.`
    : late > 0 && late >= early && late >= misses
      ? `Late hits: ${late}. Tap as soon as the timing ring lights up.`
      : misses > 0 && misses >= Math.max(early, late)
        ? `Missed shots: ${misses}. Follow the shuttle's shadow on the court.`
        : corners < hits
          ? `Correct corners: ${corners}/${hits}. Check the target corner before tapping.`
          : `${perfect}/${hits} hits had perfect timing.`
  return { hits, corners, perfect, note }
}

export function falling(feed: Feed, at: number): Point {
  const releaseAt = feed.contact + timingWindowFor(feed)
  if (at <= releaseAt) return incoming(feed, at)
  const from = incoming(feed, releaseAt)
  const t = Math.min(1, (at - releaseAt) / dropDuration)
  return {
    x: from.x + (0.78 - feed.originX) * t * 0.1,
    y: from.y * (1 - t * t) + 0.075 * t * t,
    z: from.z + (7.13 - from.z) * t,
  }
}
