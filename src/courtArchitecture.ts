import type { Material } from '@babylonjs/core/Materials/material'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import type { makeGeometry } from './geometry'
import type { StaticPlacement } from './staticPlacement'

export const courtModuleNames = ['court-platform', 'hall-floor', 'hall-wall', 'hall-frame', 'hall-stripe', 'gear-trim', 'gear-cap', 'spectator-seat', 'terrace', 'perimeter-rail', 'light-housing', 'truss', 'sign-frame', 'stadium-facade', 'stadium-floodlight'] as const
export type CourtModuleName = typeof courtModuleNames[number]

export function makeCourtArchitecture({ box, boxData, meshFromData, paint }: ReturnType<typeof makeGeometry>) {
  const placementLists = new Map<CourtModuleName, StaticPlacement[]>()
  const registeredFallback = new Set<Mesh>()
  const fallbackLists = new Map<CourtModuleName, Mesh[]>()
  const fallbackDataLists = new Map<CourtModuleName, Map<Material, VertexData[]>>()
  const steel = paint('court architecture frame', '#e5ddcb')
  const stone = paint('court architecture stone', '#dadad4')
  const warmLight = paint('court architecture floodlight', '#f9ba81', 0.85)
  const seat = paint('court architecture seat', '#dd7c65')

  function add(name: CourtModuleName, placement: StaticPlacement, fallback: Mesh[]) {
    const placements = placementLists.get(name) ?? []
    placements.push(placement)
    placementLists.set(name, placements)
    const meshes = fallbackLists.get(name) ?? []
    meshes.push(...fallback)
    for (const mesh of fallback) registeredFallback.add(mesh)
    fallbackLists.set(name, meshes)
  }

  function addData(name: CourtModuleName, placement: StaticPlacement, material: Material, parts: VertexData[]) {
    const placements = placementLists.get(name) ?? []
    placements.push(placement)
    placementLists.set(name, placements)
    const byMaterial = fallbackDataLists.get(name) ?? new Map<Material, VertexData[]>()
    const data = byMaterial.get(material) ?? []
    data.push(...parts)
    byMaterial.set(material, data)
    fallbackDataLists.set(name, byMaterial)
  }

  function platform() {
    add('court-platform', { position: [0, 0, 0] }, [
      box('court deck', 0, -0.047, 0, 8.88, 0.064, 18.3, paint('court deck', '#e5ddcb')),
      box('court surround', 0, -0.033, 0, 8.6, 0.045, 16.35, paint('court surround', '#a2ddc7')),
      box('court', 0, -0.025, 0, 6.1, 0.05, 13.4, paint('court playing surface', '#61b897')),
    ])
  }

  function spectatorSeat(x: number, y: number, z: number, rotation = 0) {
    const backOffset = -0.157
    const back = boxData(
      x + Math.sin(rotation) * backOffset, y + 0.145, z + Math.cos(rotation) * backOffset,
      0.32, 0.25, 0.055, rotation)
    const pan = boxData(x, y + 0.0325, z, 0.33, 0.065, 0.39, rotation)
    const foot = boxData(x, y - 0.026, z, 0.19, 0.09, 0.19)
    addData('spectator-seat', { position: [x, y, z], rotation }, seat, [pan, back, foot])
  }

  function signFrame(x: number, y: number, z: number, width: number, height: number) {
    add('sign-frame', { position: [x, y, z] }, [box('court sign backing', x, y, z, width, height, 0.12, steel)])
  }

  function stadiumFacade(x: number, y: number, z: number, rotation = 0) {
    const wall = box('stadium facade wall', x, y, z, 2.57, 3.8, 0.55, stone)
    const cap = box('stadium facade parapet', x, y + 1.77, z, 2.57, 0.30, 0.61, steel)
    wall.rotation.y = cap.rotation.y = rotation
    add('stadium-facade', { position: [x, y, z], rotation }, [wall, cap])
  }

  function stadiumFloodlight(x: number, y: number, z: number, rotation = 0) {
    const head = box('stadium floodlight head', x, y + 2.26, z, 2.6, 0.48, 0.3, steel)
    const panel = box('stadium floodlight panel',
      x + Math.sin(rotation) * 0.17, y + 2.26, z + Math.cos(rotation) * 0.17,
      2.34, 0.28, 0.04, warmLight)
    head.rotation.y = panel.rotation.y = rotation
    add('stadium-floodlight', { position: [x, y, z], rotation }, [head, panel])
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
      for (const [material, parts] of fallbackDataLists.get(name) ?? []) {
        const mesh = meshFromData(`${name} fallback`, parts, material)
        mesh.isPickable = false
        mesh.freezeWorldMatrix()
        fallback.push(mesh)
      }
      return { name, placements: placementLists.get(name) ?? [], fallback }
    })
  }

  const dayLight = Color3.FromHexString('#f9ba81')
  const nightLight = Color3.FromHexString('#fff8de')
  const dayGlow = Color3.FromHexString('#f9ba81').scale(0.65)
  const nightGlow = Color3.FromHexString('#fff2b8').scale(1.55)
  function setFloodlightGlow(night: number) {
    const t = Math.max(0, Math.min(1, night))
    Color3.LerpToRef(dayLight, nightLight, t, warmLight.diffuseColor)
    Color3.LerpToRef(dayGlow, nightGlow, t, warmLight.emissiveColor)
  }

  return { add, addData, platform, spectatorSeat, signFrame, stadiumFacade, stadiumFloodlight, setFloodlightGlow, containsFallback, finish }
}

export type CourtArchitecture = ReturnType<typeof makeCourtArchitecture>
export type CourtModule = ReturnType<CourtArchitecture['finish']>[number]
