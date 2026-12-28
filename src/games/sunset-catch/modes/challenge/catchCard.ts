import { paintFish } from '../../rendering/art/fishingFishArt.hot'
import { speciesList } from '../../gameplay/fishingJournal'

export type RecordFish = typeof speciesList[number]
export const isRecordFish = (kind: unknown): kind is RecordFish => speciesList.some(fish => fish === kind)
export type PinnedCatch = { kind: RecordFish; cm: number; previous: number; region: string; rod: number; arcadeRod?: 'bamboo' | 'motor' | 'precision' }
const pinKey = 'badminton-arcade.sunset-catch.pin-v1'
export const participationKey = 'badminton-arcade.sunset-catch.challenge-days-v1'
export const bestKey = 'badminton-arcade.sunset-catch.challenge-v1'

export function decodePin(raw: string | null): PinnedCatch | null {
  try {
    const value = JSON.parse(raw ?? 'null') as PinnedCatch | null
    if (!value || !isRecordFish(value.kind) ||
      !Number.isInteger(value.cm) || value.cm <= 0 || value.cm > 10000 ||
      !Number.isInteger(value.previous) || value.previous < 0 || value.previous >= value.cm ||
      typeof value.region !== 'string' || !value.region.trim() || value.region.length > 100 ||
      !Number.isInteger(value.rod) || value.rod < 0 || value.rod > 8) return null
    return { kind: value.kind, cm: value.cm, previous: value.previous, region: value.region, rod: value.rod, ...(['bamboo', 'motor', 'precision'].includes(value.arcadeRod ?? '') ? { arcadeRod: value.arcadeRod } : {}) }
  } catch { return null }
}

export function readLocal(key: string) {
  try { return localStorage.getItem(key) } catch { return null }
}

export function writeLocal(key: string, value: unknown): boolean {
  try { localStorage.setItem(key, JSON.stringify(value)); return true } catch { return false }
}

export const readPin = () => decodePin(readLocal(pinKey))
export const writePin = (pin: PinnedCatch) => writeLocal(pinKey, pin)

export function drawCatchCard(canvas: HTMLCanvasElement, headline: string, invitation: readonly [string, string], frame: boolean, sprite?: HTMLImageElement) {
  canvas.width = 1080
  canvas.height = 1920
  const ctx = canvas.getContext('2d')
  if (!ctx) return false
  const gradient = ctx.createLinearGradient(0, 0, 0, 1920)
  gradient.addColorStop(0, '#742f57')
  gradient.addColorStop(0.5, '#194e6c')
  gradient.addColorStop(1, '#08253c')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 1080, 1920)
  ctx.strokeStyle = frame ? '#ffcf73' : '#92e2df'
  ctx.lineWidth = frame ? 16 : 4
  ctx.strokeRect(48, 48, 984, 1824)
  ctx.textAlign = 'center'
  ctx.fillStyle = '#fff6db'
  ctx.font = 'bold 66px system-ui'
  ctx.fillText('Sunset Catch', 540, 220, 930)
  ctx.save()
  ctx.translate(540, 770)
  ctx.scale(18, 18)
  paintFish(ctx, { kind: 'gold', direction: 1 }, 0, 0, sprite ?? null, 1, 0)
  ctx.restore()
  ctx.fillStyle = '#fff6db'
  ctx.font = 'bold 128px system-ui'
  ctx.fillText(headline, 540, 1250, 930)
  ctx.font = 'bold 64px system-ui'
  invitation.forEach((line, index) => ctx.fillText(line, 540, 1460 + index * 84, 930))
  return true
}
