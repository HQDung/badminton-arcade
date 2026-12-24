export {
  fishingStore,
  webStorage,
  cloudStorage,
  loadFestival,
  loadRecords,
  type CloudConflict,
} from '../../fishingSave'
export {
  festivalProgressEvent,
  festivalReturnEvent,
  fishingPhotosEvent,
  recordsEvent,
  type FishRecords,
} from '../../fishing'
export { giantBits, isGiant } from '../../fishing.hot'
export { createFishingPlayer, type FishingSound } from '../../fishingAudio'
export type { AudioTimbre } from '../../fishPersonality'

export const loadSunsetCatch = () => import('./FishingOverlay')
