// What the safari's road is made of in each habitat, and how fast a car goes on it.
// Plain numbers and colours; the shapes are laid in safariRoad.ts.
import type { HabitatId } from './safariLand'

export type Spray = 'dust' | 'sand' | 'mud' | 'ash' | 'leaf' | 'snow'
export type SurfaceId = 'earth' | 'sand' | 'shore' | 'mud' | 'forest' | 'moss' | 'red' | 'ash' | 'glow' | 'leaves' | 'bamboo' | 'snow' | 'stone' | 'paddy' | 'ford'
export type Surface = {
  id: SurfaceId
  // The road, its ruts and the strip between them.
  color: string; rut: string; middle: string
  // The share of its speed a car keeps.
  pace: number
  spray: Spray
}
export const surfaces: readonly Surface[] = [
  { id: 'earth', color: '#cfa467', rut: '#b0854e', middle: '#c9ab62', pace: 1, spray: 'dust' },
  { id: 'sand', color: '#ecc684', rut: '#d9ad68', middle: '#f0cf92', pace: 0.74, spray: 'sand' },
  { id: 'shore', color: '#d8b98a', rut: '#b4946a', middle: '#dfc498', pace: 0.8, spray: 'sand' },
  { id: 'mud', color: '#6b4c34', rut: '#49331f', middle: '#7a5a3e', pace: 0.52, spray: 'mud' },
  { id: 'forest', color: '#8f6540', rut: '#6d4a2e', middle: '#7d7440', pace: 0.86, spray: 'dust' },
  { id: 'moss', color: '#7c7a5c', rut: '#5f5a47', middle: '#6f8a4e', pace: 0.8, spray: 'mud' },
  { id: 'red', color: '#b85a35', rut: '#964426', middle: '#c46a42', pace: 0.95, spray: 'dust' },
  { id: 'ash', color: '#4b4549', rut: '#2f2b30', middle: '#5b5358', pace: 0.74, spray: 'ash' },
  { id: 'glow', color: '#56607a', rut: '#3d465e', middle: '#4d6b70', pace: 0.9, spray: 'ash' },
  { id: 'leaves', color: '#b5773a', rut: '#8c5a2e', middle: '#c98436', pace: 0.92, spray: 'leaf' },
  { id: 'bamboo', color: '#b3a268', rut: '#8f7f4d', middle: '#a3ab5e', pace: 0.95, spray: 'leaf' },
  { id: 'snow', color: '#e6eef3', rut: '#b7c9d6', middle: '#f4f8fa', pace: 0.7, spray: 'snow' },
  { id: 'stone', color: '#948a7e', rut: '#7a7067', middle: '#a19789', pace: 0.76, spray: 'ash' },
  { id: 'paddy', color: '#96774a', rut: '#6e5433', middle: '#86a544', pace: 0.78, spray: 'mud' },
  { id: 'ford', color: '#8d8672', rut: '#7a735f', middle: '#989079', pace: 0.5, spray: 'mud' },
]
const at = (id: SurfaceId) => surfaces.findIndex((one) => one.id === id)
export const earth = at('earth')
export const mud = at('mud')
export const ford = at('ford')
const byHabitat: Record<HabitatId, SurfaceId> = {
  savan: 'earth', ho: 'earth', samac: 'sand', dam: 'mud', rung: 'forest', tre: 'bamboo', tuyet: 'snow', nui: 'stone', ruong: 'paddy', bien: 'shore',
  may: 'moss', uc: 'red', lua: 'ash', dem: 'glow', thu: 'leaves',
}
export const surfaceOf = (id: HabitatId): number => at(byHabitat[id])
