import type { Scene } from '@babylonjs/core/scene'
import { loadStaticModules } from './staticModuleModels'
import type { CourtModule, CourtModuleName } from './courtArchitecture'
import spectatorSeat from './assets/court/architecture/spectator-seat.glb?url&no-inline'
import terrace from './assets/court/architecture/terrace.glb?url&no-inline'
import perimeterRail from './assets/court/architecture/perimeter-rail.glb?url&no-inline'
import lightHousing from './assets/court/architecture/light-housing.glb?url&no-inline'
import truss from './assets/court/architecture/truss.glb?url&no-inline'
import signFrame from './assets/court/architecture/sign-frame.glb?url&no-inline'

const urls: Record<CourtModuleName, string> = {
  'spectator-seat': spectatorSeat,
  terrace,
  'perimeter-rail': perimeterRail,
  'light-housing': lightHousing,
  truss,
  'sign-frame': signFrame,
}

export function loadCourtModules(scene: Scene, modules: CourtModule[], onLoaded: () => void) {
  return loadStaticModules(scene, modules.map((module) => ({ ...module, url: urls[module.name] })), onLoaded)
}
