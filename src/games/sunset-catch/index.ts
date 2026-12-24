export {
  fishingStore,
  webStorage,
  cloudStorage,
  loadFestival,
  loadRecords,
  type CloudConflict,
} from './save/fishingSave'
export {
  festivalProgressEvent,
  festivalReturnEvent,
  fishingPhotosEvent,
  recordsEvent,
  type FishRecords,
} from './gameplay/fishing'
export { giantBits, isGiant } from './gameplay/fishing.hot'
export { createFishingPlayer, type FishingSound } from './audio/fishingAudio'
export type { AudioTimbre } from './gameplay/fishPersonality'

export const loadSunsetCatch = () => import('./app/FishingOverlay')
