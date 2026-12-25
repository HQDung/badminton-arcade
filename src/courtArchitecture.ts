import { CourtFinish } from './courtFinish'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { CreateLineSystem } from '@babylonjs/core/Meshes/Builders/linesBuilder'
import type { Scene } from '@babylonjs/core/scene'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { color, vector, type makeGeometry } from './geometry'
import { turnedData } from './roundShapes'
import { baseline, singlesSideline } from './rally'
import type { StaticPlacement } from './staticPlacement'

export const courtModuleNames = ['court-platform', 'hall-floor', 'hall-wall', 'hall-frame', 'hall-stripe', 'gear-trim', 'gear-cap', 'spectator-seat', 'terrace', 'perimeter-rail', 'light-housing', 'truss', 'sign-frame', 'stadium-facade', 'stadium-floodlight'] as const
export type CourtModuleName = typeof courtModuleNames[number]

export function makeCourtArchitecture({ box, paint }: ReturnType<typeof makeGeometry>) {
  const placementLists = new Map<CourtModuleName, StaticPlacement[]>()
  const registeredFallback = new Set<Mesh>()
  const fallbackLists = new Map<CourtModuleName, Mesh[]>()
  const steel = paint('court architecture frame', '#e5ddcb')
  const stone = paint('court architecture stone', '#dadad4')
  const warmLight = paint('court architecture floodlight', '#f9ba81', 0.85)
  const seat = paint('court architecture seat', '#b98173')

  function add(name: CourtModuleName, placement: StaticPlacement, fallback: Mesh[]) {
    const placements = placementLists.get(name) ?? []
    placements.push(placement)
    placementLists.set(name, placements)
    const meshes = fallbackLists.get(name) ?? []
    meshes.push(...fallback)
    for (const mesh of fallback) registeredFallback.add(mesh)
    fallbackLists.set(name, meshes)
  }

  function platform() {
    const rubber = paint('court playing surface', '#168d83', 0.10)
    new CourtFinish(rubber)
    add('court-platform', { position: [0, 0, 0] }, [
      box('court deck', 0, -0.047, 0, 8.88, 0.064, 18.3, paint('court deck', '#e5ddcb')),
      box('court surround', 0, -0.033, 0, 8.6, 0.045, 16.35, paint('court surround', '#296779')),
      box('court', 0, -0.025, 0, 6.1, 0.05, 13.4, rubber),
    ])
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
    add('sign-frame', { position: [x, y, z] }, [box('court sign backing', x, y, z, width, height, 0.12, steel)])
  }

  function stadiumFacade(x: number, y: number, z: number, rotation: number, width: number, heightScale = 1) {
    const scale = width / 2.57
    const parts: Mesh[] = []
    function voxel(name: string, offset: number, bottom: number, span: number, height: number, depth: number, material: typeof stone) {
      const along = offset * scale
      const mesh = box(name, x + Math.cos(rotation) * along, y + (bottom + height / 2) * heightScale,
        z - Math.sin(rotation) * along, span * scale, height * heightScale, depth, material)
      mesh.rotation.y = rotation
      parts.push(mesh)
    }
    for (const side of [-1, 1]) {
      voxel('stadium arch pier', side * 0.955, -1.90, 0.66, 2.10, 0.60, steel)
      voxel('stadium arch shoulder', side * 0.755, 0.20, 1.06, 0.36, 0.60, steel)
      voxel('stadium arch step', side * 0.8425, 0.56, 0.885, 0.36, 0.55, stone)
    }
    voxel('stadium arch lintel', 0, 0.92, 2.57, 0.72, 0.55, stone)
    voxel('stadium facade parapet', 0, 1.64, 2.57, 0.28, 0.61, steel)
    add('stadium-facade', { position: [x, y, z], rotation, scale: [scale, heightScale, 1] }, parts)
  }

  function stadiumFloodlight(x: number, y: number, z: number, rotation = 0) {
    const head = box('stadium floodlight head', x, y + 2.26, z, 2.6, 0.48, 0.3, steel)
    const panel = box('stadium floodlight panel',
      x + Math.sin(rotation) * 0.17, y + 2.26, z + Math.cos(rotation) * 0.17,
      2.34, 0.28, 0.04, warmLight)
    const mast = box('stadium floodlight mast', x, y + 1.03, z, 0.23, 2.06, 0.23, steel)
    head.rotation.y = panel.rotation.y = rotation
    add('stadium-floodlight', { position: [x, y, z], rotation }, [mast, head, panel])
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

  const dayLight = Color3.FromHexString('#f9ba81')
  const nightLight = Color3.FromHexString('#fff8de')
  const dayGlow = Color3.FromHexString('#f9ba81').scale(0.65)
  const nightGlow = Color3.FromHexString('#fff2b8').scale(1.55)
  function setFloodlightGlow(night: number) {
    const t = Math.max(0, Math.min(1, night))
    Color3.LerpToRef(dayLight, nightLight, t, warmLight.diffuseColor)
    Color3.LerpToRef(dayGlow, nightGlow, t, warmLight.emissiveColor)
  }

  return { add, platform, spectatorSeat, signFrame, stadiumFacade, stadiumFloodlight, setFloodlightGlow, containsFallback, finish }
}

export type CourtArchitecture = ReturnType<typeof makeCourtArchitecture>
export type CourtModule = ReturnType<CourtArchitecture['finish']>[number]

export function makeCourtSurface(scene: Scene, { box, shaped, paint }: ReturnType<typeof makeGeometry>, architecture: CourtArchitecture) {
  const line = paint('chalk', '#f7fff9', 0.2)
  const metal = paint('metal', '#172c36')
  const lime = paint('net post cap', '#c9fa56', 0.27)
  architecture.platform()
  for (const x of [-3.03, -singlesSideline, singlesSideline, 3.03]) box('sideline', x, 0.003, 0, 0.04, 0.007, 13.4, line)
  for (const z of [-baseline, -5.94, -1.98, 1.98, 5.94, baseline]) box('baseline', 0, 0.003, z, 6.09, 0.007, 0.04, line)
  for (const z of [-4.34, 4.34]) box('center line', 0, 0.003, z, 0.04, 0.007, 4.7, line)

  const netLines = []
  for (let i = 0; i <= 54; i++) {
    const x = (i / 54 - 0.5) * 6.09
    netLines.push([vector(x, 0.79, 0), vector(x, 1.54, 0)])
  }
  for (let i = 0; i <= 7; i++) {
    const y = 0.79 + i * 0.106
    netLines.push([vector(-3.05, y, 0), vector(3.05, y, 0)])
  }
  const net = CreateLineSystem('net', { lines: netLines }, scene)
  net.color = color('#254248')
  net.alpha = 0.58
  box('net tape', 0, 1.55, 0, 6.12, 0.061, 0.036, line)

  return [-3.07, 3.07].map((x) => {
    architecture.add('gear-cap', { position: [x, 1.57, 0] },
      [shaped('post cap', x, 1.545, 0, turnedData([[0, 0], [0.047, 0], [0.047, 0.03], [0.03, 0.05], [0, 0.056]], 16), lime)])
    return [
      shaped('net post', x, 0, 0, turnedData([[0, 0], [0.145, 0], [0.142, 0.035], [0.1, 0.06], [0.048, 0.08], [0.036, 0.13], [0.034, 1.55], [0, 1.555]], 20), metal),
    ]
  })
}
