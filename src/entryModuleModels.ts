import type { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { loadStaticModules } from './staticModuleModels'
import type { StaticPlacement } from './staticPlacement'
import profile from './assets/club/entry-mullion.glb?url&no-inline'
import planter from './assets/club/club-planter.glb?url&no-inline'
import bench from './assets/club/club-bench.glb?url&no-inline'
import gate from './assets/club/singles-gate.glb?url&no-inline'
import sign from './assets/court/architecture/sign-frame.glb?url&no-inline'

import stringCounter from './assets/club/string-counter.glb?url&no-inline'
import stringMachine from './assets/club/string-machine.glb?url&no-inline'
import juiceStand from './assets/club/juice-stand.glb?url&no-inline'

const urls = { profile, planter, bench, gate, sign, juiceStand, stringCounter, stringMachine }
export type EntryModule = {
  name: keyof typeof urls
  placements: StaticPlacement[]
  fallback: Mesh[]
}

export function loadEntryModules(scene: Scene, modules: EntryModule[], onLoaded: () => void, parent?: TransformNode, bounce?: HemisphericLight) {
  return loadStaticModules(scene, modules.map((module) => ({ ...module, url: urls[module.name] })), onLoaded, parent, bounce)
}
