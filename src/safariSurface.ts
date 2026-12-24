// What the safari's road is made of in each habitat, and how fast a car goes on it.
// Plain numbers and colours; the shapes are laid in safariRoad.ts.
import type { HabitatId } from './safariLand'

export type Spray = 'dust' | 'sand' | 'mud' | 'ash' | 'leaf' | 'snow'
export type SurfaceId = 'earth' | 'sand' | 'shore' | 'mud' | 'forest' | 'moss' | 'red' | 'ash' | 'glow' | 'leaves' | 'bamboo' | 'snow' | 'stone' | 'paddy' | 'ford'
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
  { id: 'moss', color: '#7c7a5c', worn: '#5f5a47', loose: '#6f8a4e', pace: 0.8, spray: 'mud' },
  { id: 'red', color: '#b85a35', worn: '#964426', loose: '#c46a42', pace: 0.95, spray: 'dust' },
  { id: 'ash', color: '#4b4549', worn: '#2f2b30', loose: '#5b5358', pace: 0.74, spray: 'ash' },
  { id: 'glow', color: '#56607a', worn: '#3d465e', loose: '#4d6b70', pace: 0.9, spray: 'ash' },
  { id: 'leaves', color: '#b5773a', worn: '#8c5a2e', loose: '#c98436', pace: 0.92, spray: 'leaf' },
  { id: 'bamboo', color: '#b3a268', worn: '#8f7f4d', loose: '#a3ab5e', pace: 0.95, spray: 'leaf' },
  { id: 'snow', color: '#e6eef3', worn: '#b7c9d6', loose: '#f4f8fa', pace: 0.7, spray: 'snow' },
  { id: 'stone', color: '#948a7e', worn: '#7a7067', loose: '#a19789', pace: 0.76, spray: 'ash' },
  { id: 'paddy', color: '#96774a', worn: '#6e5433', loose: '#86a544', pace: 0.78, spray: 'mud' },
  { id: 'ford', color: '#8d8672', worn: '#7a735f', loose: '#989079', pace: 0.5, spray: 'mud' },
]
const at = (id: SurfaceId) => surfaces.findIndex((one) => one.id === id)
export const earth = at('earth')
export const mud = at('mud')
export const ford = at('ford')
export const shore = at('shore')
const byHabitat: Record<HabitatId, SurfaceId> = {
  savan: 'earth', ho: 'earth', samac: 'sand', dam: 'mud', rung: 'forest', tre: 'bamboo', tuyet: 'snow', nui: 'stone', ruong: 'paddy', bien: 'shore',
  may: 'moss', uc: 'red', lua: 'ash', dem: 'glow', thu: 'leaves',
}
export const surfaceOf = (id: HabitatId): number => at(byHabitat[id])
