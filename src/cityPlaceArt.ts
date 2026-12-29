// What stands for each place on the city maps: a small 3D item on the big map,
// drawn beforehand by scripts/map-items, and the colour of its area on the radar.
import type { PlaceId } from './cityPlaces'

export const placeInk: Record<PlaceId, string> = {
  court: '#1f8f76', ship: '#2f6fa8', fish: '#2f6fa8', gate: '#4d5a63', bus: '#5d6b7d', square: '#5d6b7d',
  race: '#e0573f', pho: '#d98a1f', grocery: '#d98a1f', nursing: '#8661c4', 'khu-dan-cu': '#4a72c4',
  garden: '#3f9150', park: '#3f9150', 'nghia-trang': '#24453b', safari: '#c4512d',
  'tuan-tour': '#e0418b', 'rap-xiec': '#d64f3b', 'flappy-bird': '#1f8048', casilo: '#c08a2e', boxing: '#d93b3b',
}

const pictures = import.meta.glob<string>('./assets/map/*.webp', { eager: true, query: '?url', import: 'default' })
/** A picture of scripts/map-items by its name. */
export const mapPicture = (name: string): string => pictures[`./assets/map/${name}.webp`]
export const placeItem = (id: PlaceId): string => mapPicture(id)
