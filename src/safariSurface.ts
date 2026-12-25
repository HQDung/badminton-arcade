// What the safari's road is made of in each habitat, and how fast a car goes on it.
// Plain numbers and colours; the shapes are laid in safariRoad.ts.
import type { HabitatId } from './safariLand'

export type Spray = 'dust' | 'sand' | 'mud' | 'ash' | 'leaf' | 'snow'
export type SurfaceId = 'earth' | 'sand' | 'shore' | 'mud' | 'forest' | 'ash' | 'glow' | 'snow' | 'ford' | 'meadow'
export type Surface = {
  id: SurfaceId
  // The road, where it is trodden hard, and where it lies loose or grown over.
  color: string; worn: string; loose: string
  // The share of its speed a car keeps.
  pace: number
  spray: Spray
}
export const surfaces: readonly Surface[] = [
  { id: 'earth', color: '#cfa467', worn: '#b0854e', loose: '#c9ab62', pace: 1, spray: 'dust' },
  { id: 'sand', color: '#ecc684', worn: '#d9ad68', loose: '#f0cf92', pace: 0.74, spray: 'sand' },
  { id: 'shore', color: '#d8b98a', worn: '#b4946a', loose: '#dfc498', pace: 0.8, spray: 'sand' },
  { id: 'mud', color: '#6b4c34', worn: '#49331f', loose: '#7a5a3e', pace: 0.52, spray: 'mud' },
  { id: 'forest', color: '#8f6540', worn: '#6d4a2e', loose: '#7d7440', pace: 0.86, spray: 'dust' },
  { id: 'ash', color: '#4b4549', worn: '#2f2b30', loose: '#5b5358', pace: 0.74, spray: 'ash' },
  { id: 'glow', color: '#56607a', worn: '#3d465e', loose: '#4d6b70', pace: 0.9, spray: 'ash' },
  { id: 'snow', color: '#e6eef3', worn: '#b7c9d6', loose: '#f4f8fa', pace: 0.7, spray: 'snow' },
  { id: 'meadow', color: '#c2a066', worn: '#a07c4c', loose: '#93ad55', pace: 1, spray: 'dust' },
  { id: 'ford', color: '#8d8672', worn: '#7a735f', loose: '#989079', pace: 0.5, spray: 'mud' },
]
const at = (id: SurfaceId) => surfaces.findIndex((one) => one.id === id)
export const earth = at('earth')
export const mud = at('mud')
export const ford = at('ford')
export const shore = at('shore')
const byHabitat: Record<HabitatId, SurfaceId> = {
  savan: 'earth', hoa: 'meadow', samac: 'sand', dam: 'mud', rung: 'forest', dem: 'glow', tuyet: 'snow', bien: 'shore',
  lua: 'ash',
}
export const surfaceOf = (id: HabitatId): number => at(byHabitat[id])
