import { fishSizes } from '../../gameplay/fishing'
import type { CatchPopup, CatchPopupPool } from './catchPopup.hot'

export interface CatchPopupEvent {
  cm: number
  points: number
  kind: string
  rarity: 'common' | 'rare'
  previousRecordCm: number
  locale: string
  labels: { record: string; cm: string; kg: string }
  now: number
  /** Top-right corner of a caller-selected clear area, in canvas coordinates. */
  x: number
  y: number
}

const maxWeight = { minnow: 0.05, puffer: 1, gold: 1.5, grouper: 90, tuna: 180, shark: 300 }

export function estimateWeightKg(kind: CatchPopupEvent['kind'], cm: number): number {
  return Math.max(0.01, maxWeight[kind as keyof typeof maxWeight] * Math.pow(Math.max(0, cm) / fishSizes[kind as keyof typeof fishSizes], 3))
}

export function createCatchPopupPool(): CatchPopupPool {
  const slot = (): CatchPopup => ({ active: false, started: 0, x: 0, y: 0, text: '', recordLabel: '', color: '', points: 0, displayPoints: 0, alpha: 0, offsetY: 0 })
  return [slot(), slot(), slot()]
}

/** Event-time allocation is permitted; placement must be chosen outside the line/fish bounds. */
export function addCatchPopup(pool: CatchPopupPool, event: CatchPopupEvent): void {
  let slot = pool.find(p => !p.active || event.now - p.started >= 900)
  if (!slot) slot = pool.reduce((oldest, p) => p.started < oldest.started ? p : oldest)
  const record = event.cm > event.previousRecordCm
  const weight = kindHasWeight(event.kind) ? new Intl.NumberFormat(event.locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(estimateWeightKg(event.kind, event.cm)) : null
  slot.pointLabels = Array.from({ length: 41 }, (_, i) => '+' + Math.round(event.points * i / 40))
  slot.active = true
  slot.started = event.now
  slot.x = event.x
  slot.y = event.y
  slot.text = event.cm + ' ' + event.labels.cm + (weight === null ? '' : ' · ~' + weight + ' ' + event.labels.kg)
  slot.recordLabel = record ? event.labels.record : ''
  slot.color = record ? '#ffd15c' : event.rarity === 'rare' ? '#bca5ff' : '#ffffff'
  slot.points = event.points
  slot.displayPoints = 0
  slot.alpha = 1
  slot.offsetY = 0
}

function kindHasWeight(kind: string) { return Object.hasOwn(maxWeight, kind) }

export type PopupBounds = { left: number; top: number; right: number; bottom: number }
/** Scores the entire 900ms flight, including the three-slot stack. */
export function choosePopupPosition(pool: CatchPopupPool, now: number, width: number, top: number, bottom: number, obstacles: readonly PopupBounds[]) {
  let best = { x: width - 16, y: top + 160 }, score = Infinity
  for (const x of [width - 16, 256]) for (const y of [top + 160, (top + bottom) / 2, bottom - 36]) {
    const box = { left: x - 240, right: x, top: y - 138, bottom: y + 20 }
    let cost = Math.max(0, top - box.top) * 240 + Math.max(0, box.bottom - bottom) * 240
    const overlap = (b: PopupBounds) => Math.max(0, Math.min(box.right,b.right)-Math.max(box.left,b.left)) * Math.max(0,Math.min(box.bottom,b.bottom)-Math.max(box.top,b.top))
    for (const obstacle of obstacles) cost += overlap(obstacle)
    for (const p of pool) if (p.active && now - p.started < 900) cost += overlap({ left:p.x-240,right:p.x,top:p.y-138,bottom:p.y+20 })
    if (cost < score) { score = cost; best = {x,y} }
  }
  return best
}

export function catchPopupActive(feedbackAt: number, popupAt: number, now: number, started: number) {
  return feedbackAt === popupAt && now >= started && now - started < 900
}
export interface FinalCatchPopup { run: object; feedbackAt: number; text: string; points: number; recordLabel: string }
export function finalCatchPopupFor(record: FinalCatchPopup | null, run: object, feedbackAt: number, won: boolean, boss: boolean) {
  return record && record.run === run && record.feedbackAt === feedbackAt && won && !boss ? record : null
}
