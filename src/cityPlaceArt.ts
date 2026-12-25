// What stands for each place on the city maps: a small 3D item on the big map,
// drawn beforehand by scripts/map-items, and the colour of its area on the radar.
import type { PlaceId } from './cityPlaces'

export const placeInk: Record<PlaceId, string> = {
  court: '#1f8f76', ship: '#2f6fa8', fish: '#2f6fa8', bus: '#5d6b7d', square: '#5d6b7d',
  race: '#e0573f', pho: '#d98a1f', grocery: '#d98a1f', nursing: '#8661c4', 'khu-dan-cu': '#4a72c4',
  garden: '#3f9150', park: '#3f9150', 'nghia-trang': '#24453b', safari: '#c4512d',
  'tuan-tour': '#e0418b', casilo: '#c08a2e',
}

const pictures = import.meta.glob<string>('./assets/map/*.webp', { eager: true, query: '?url', import: 'default' })
// A place that has no rendered WebP yet falls back to its own drawing.
const drawings = import.meta.glob<string>('./assets/map/*.svg', { eager: true, query: '?url', import: 'default' })
export const placeItem = (id: PlaceId): string =>
  pictures[`./assets/map/${id}.webp`] ?? drawings[`./assets/map/${id}.svg`]
