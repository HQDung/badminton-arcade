export { doorStorageKey, readDoor, unlocked, writeDoor, type DoorSave } from './save/doorSave'
export { levels } from './gameplay/levels'
export type { DoorOverlayProps } from './ui/DoorOverlay'

export const loadZombieDoor = () => import('./ui/DoorOverlay')
