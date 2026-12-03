import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { makeGeometry } from './geometry'
import type { StaticPlacement } from './staticPlacement'

export const courtModuleNames = ['spectator-seat', 'terrace', 'perimeter-rail', 'light-housing', 'truss', 'sign-frame'] as const
export type CourtModuleName = typeof courtModuleNames[number]

export function makeCourtArchitecture({ box, paint }: ReturnType<typeof makeGeometry>) {
  const placementLists = new Map<CourtModuleName, StaticPlacement[]>()
  const registeredFallback = new Set<Mesh>()
  const fallbackLists = new Map<CourtModuleName, Mesh[]>()
  const steel = paint('court architecture steel', '#243442')
  const seat = paint('court architecture seat', '#394d5a')

  function add(name: CourtModuleName, placement: StaticPlacement, fallback: Mesh[]) {
    const placements = placementLists.get(name) ?? []
    placements.push(placement)
    placementLists.set(name, placements)
    const meshes = fallbackLists.get(name) ?? []
    meshes.push(...fallback)
    for (const mesh of fallback) registeredFallback.add(mesh)
    fallbackLists.set(name, meshes)
  }

  function spectatorSeat(x: number, y: number, z: number, rotation = 0) {
    const backOffset = -0.157
    const back = box('spectator seat back',
      x + Math.sin(rotation) * backOffset, y + 0.145, z + Math.cos(rotation) * backOffset,
      0.32, 0.25, 0.055, seat)
    const pan = box('spectator seat pan', x, y + 0.0325, z, 0.33, 0.065, 0.39, seat)
    back.rotation.y = pan.rotation.y = rotation
    add('spectator-seat', { position: [x, y, z], rotation },
      [pan, back, box('spectator seat foot', x, y - 0.026, z, 0.19, 0.09, 0.19, seat)])
  }

  function signFrame(x: number, y: number, z: number, width: number, height: number) {
    add('sign-frame', { position: [x, y, z] }, [box('court sign backing', x, y, z, width, height, 0.075, steel)])
  }

  function containsFallback(mesh: Mesh) {
    return registeredFallback.has(mesh)
  }

  function finish() {
    return courtModuleNames.map((name) => {
      const byMaterial = new Map<Mesh['material'], Mesh[]>()
      for (const mesh of fallbackLists.get(name) ?? []) {
        const meshes = byMaterial.get(mesh.material) ?? []
        meshes.push(mesh)
        byMaterial.set(mesh.material, meshes)
      }
      const fallback = Array.from(byMaterial.values(), (meshes) => {
        const mesh = (meshes.length > 1 && Mesh.MergeMeshes(meshes, true, true)) || meshes[0]
        mesh.name = `${name} fallback`
        mesh.isPickable = false
        mesh.freezeWorldMatrix()
        return mesh
      })
      return { name, placements: placementLists.get(name) ?? [], fallback }
    })
  }

  return { add, spectatorSeat, signFrame, containsFallback, finish }
}

export type CourtArchitecture = ReturnType<typeof makeCourtArchitecture>
export type CourtModule = ReturnType<CourtArchitecture['finish']>[number]
