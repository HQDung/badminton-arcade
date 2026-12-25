import { CourtFinish } from './courtFinish'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { CreateLineSystem } from '@babylonjs/core/Meshes/Builders/linesBuilder'
import type { Scene } from '@babylonjs/core/scene'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { color, vector, type makeGeometry } from '../../../../geometry'
import { cutData, loftData, placed, roundedRect, turnedData, type Ring } from '../../../../roundShapes'
import { archBay, lampBank, standSeat } from '../../../../stadiumShapes'
import { baseline, singlesSideline } from '../../gameplay/rally'
import type { StaticPlacement } from '../../../../staticPlacement'

const courtModuleNames = ['court-platform', 'gear-cap', 'spectator-seat', 'stadium-floodlight'] as const
export type CourtModuleName = typeof courtModuleNames[number]

export function makeCourtArchitecture({ box, shaped, surface, paint }: ReturnType<typeof makeGeometry>) {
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
    const chair = shaped('spectator seat', x, y, z, standSeat(), seat)
    chair.rotation.y = rotation
    add('spectator-seat', { position: [x, y, z], rotation }, [chair])
  }

  function signFrame(x: number, y: number, z: number, width: number, height: number) {
    // The picture hangs 4 cm in front of the plate, inside a round frame.
    const rim = roundedRect(width + 0.1, height + 0.1, 0.12, 6), edge = [...rim, rim[0]].map(([u, v]): Ring => [u, v, 0.03, 0.055, 0.07])
    surface('court sign backing', [placed(cutData(roundedRect(width, height, 0.1, 6), 0.08, 0.02), 0, 0, -0.03), loftData(edge, { sides: 10, smooth: 0, ends: 0 })], steel).position.set(x, y, z)
  }

  // The arcade's stone is drawn from numbers for good; no model file stands in for it.
  function stadiumFacade(x: number, y: number, z: number, rotation: number, width: number, heightScale = 1) {
    const bay = archBay(width, heightScale)
    for (const mesh of [surface('stadium arch wall', bay.stone, stone), surface('stadium arch trim', bay.trim, steel)]) {
      mesh.position.set(x, y, z)
      mesh.rotation.y = rotation
    }
  }

  function stadiumFloodlight(x: number, y: number, z: number, rotation = 0) {
    const lamps = lampBank(), parts = [surface('stadium floodlight frame', lamps.steel, steel), surface('stadium floodlight glass', lamps.glass, warmLight)]
    for (const mesh of parts) {
      mesh.position.set(x, y, z)
      mesh.rotation.y = rotation
    }
    add('stadium-floodlight', { position: [x, y, z], rotation }, parts)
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
