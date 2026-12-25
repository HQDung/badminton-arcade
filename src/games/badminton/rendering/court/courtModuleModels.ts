import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Material } from '@babylonjs/core/Materials/material'
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { loadStaticModules } from '../../../../staticModuleModels'
import type { CourtModule, CourtModuleName } from './courtArchitecture'
import platform from '../../../../assets/court/architecture/court-platform.glb?url&no-inline'
import spectatorSeat from '../../../../assets/court/architecture/spectator-seat.glb?url&no-inline'
import terrace from '../../../../assets/court/architecture/terrace.glb?url&no-inline'
import perimeterRail from '../../../../assets/court/architecture/perimeter-rail.glb?url&no-inline'
import lightHousing from '../../../../assets/court/architecture/light-housing.glb?url&no-inline'
import truss from '../../../../assets/court/architecture/truss.glb?url&no-inline'
import signFrame from '../../../../assets/court/architecture/sign-frame.glb?url&no-inline'
import stadiumFacade from '../../../../assets/court/architecture/stadium-facade.glb?url&no-inline'
import stadiumFloodlight from '../../../../assets/court/architecture/stadium-floodlight.glb?url&no-inline'

import hallFloor from '../../../../assets/court/architecture/hall-floor.glb?url&no-inline'
import hallWall from '../../../../assets/court/architecture/hall-wall.glb?url&no-inline'
import hallFrame from '../../../../assets/court/architecture/hall-frame.glb?url&no-inline'
import hallStripe from '../../../../assets/court/architecture/hall-stripe.glb?url&no-inline'

import gearTrim from '../../../../assets/court/architecture/gear-trim.glb?url&no-inline'
import gearCap from '../../../../assets/court/architecture/gear-cap.glb?url&no-inline'

const urls: Record<CourtModuleName, string> = {
  'court-platform': platform,
  'hall-floor': hallFloor,
  'hall-wall': hallWall,
  'hall-frame': hallFrame,
  'hall-stripe': hallStripe,
  'gear-trim': gearTrim,
  'gear-cap': gearCap,
  'spectator-seat': spectatorSeat,
  terrace,
  'perimeter-rail': perimeterRail,
  'light-housing': lightHousing,
  truss,
  'sign-frame': signFrame,
  'stadium-facade': stadiumFacade,
  'stadium-floodlight': stadiumFloodlight,
}

const dayFloodAlbedo = Color3.FromHexString('#f59e4c')
const nightFloodAlbedo = Color3.FromHexString('#fff8de')
const dayFloodEmissive = Color3.FromHexString('#ff9a3c')
const nightFloodEmissive = Color3.FromHexString('#fff2b8')

export function applyFloodlightNight(scene: Scene, night: number) {
  const lightBatch = scene.getMeshByName('Forma static: warm light')
  const material = lightBatch?.material
  if (material && 'emissiveColor' in material) {
    const pbr = material as PBRMaterial
    const t = Math.max(0, Math.min(1, night))
    Color3.LerpToRef(dayFloodAlbedo, nightFloodAlbedo, t, pbr.albedoColor)
    Color3.LerpToRef(dayFloodEmissive, nightFloodEmissive, t, pbr.emissiveColor)
    pbr.emissiveIntensity = 0.72 + t * 1.53
  }
}

export function loadCourtModules(scene: Scene, modules: CourtModule[], onLoaded: () => void, parent?: TransformNode) {
  const active = modules.filter((module) => module.placements.length > 0)
  return loadStaticModules(scene, active.map((module) => ({ ...module, url: urls[module.name] })), () => {
    // The GLB playing surface keeps its counter-clockwise winding when baked into new meshes.
    const rubber = scene.getMaterialByName('court playing surface')
    const apron = scene.getMaterialByName('court surround')
    for (const name of ['court green', 'court green light', 'court surround']) {
      const surface = scene.getMeshByName(`Forma static: ${name}`)
      if (!(surface instanceof Mesh)) continue
      surface.sideOrientation = Material.CounterClockWiseSideOrientation
      surface.material = (name === 'court surround' ? apron : rubber) ?? surface.material
    }
    applyFloodlightNight(scene, 0)
    onLoaded()
  }, parent)
}
