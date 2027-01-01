import { speciesList } from '../../gameplay/fishingJournal'

export type RecordFish = typeof speciesList[number]
export const isRecordFish = (kind: unknown): kind is RecordFish => speciesList.some(fish => fish === kind)
export type PinnedCatch = { kind: RecordFish; cm: number; previous: number; region: string; rod: number; arcadeRod?: 'bamboo' | 'motor' | 'precision' }
const pinKey = 'badminton-arcade.sunset-catch.pin-v1'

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

function readLocal(key: string) {
  try { return localStorage.getItem(key) } catch { return null }
}

function writeLocal(key: string, value: unknown): boolean {
  try { localStorage.setItem(key, JSON.stringify(value)); return true } catch { return false }
}

export const readPin = () => decodePin(readLocal(pinKey))
export const writePin = (pin: PinnedCatch) => writeLocal(pinKey, pin)
