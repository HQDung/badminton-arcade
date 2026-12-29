// What moves on the lot of the ring flight: the bird that calls, the lights round the sign and the alarm lamp on top of it.
import { Constants } from '@babylonjs/core/Engines/constants'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { callIn, runLights, turnBeacon } from './flightCaller.hot'
import { flightRing } from './flightLayout'
import { beaconAt, beaconBeams, beaconGlass, callerSeat, callerSize, flightBulbs, flightCaller } from './flightShapes'
import { wingAt } from './games/ring-flight/rendering/shapes'
import type { makeGeometry } from './geometry'

export function makeFlightSign(scene: Scene, geometry: ReturnType<typeof makeGeometry>, solid: StandardMaterial) {
  const { x, z } = flightRing
  const lamp = (name: string) => {
    const material = geometry.paint(name, '#ffffff', 0.9)
    material.disableLighting = true
    return material
  }
  const lights = flightBulbs().map((bulbs, i) => {
    const material = lamp(`ring flight light ${i}`)
    const mesh = Mesh.MergeMeshes(bulbs.map((bulb) => geometry.shaped('ring flight light', x, 0, z, bulb, material)), true, true)!
    mesh.name = 'ring flight light'
    return mesh
  })
  const lamps = lights.map((mesh) => mesh.material as StandardMaterial)
  const glass = lamp('ring flight beacon')
  lights.push(geometry.shaped('ring flight beacon', x, beaconAt.y, z + beaconAt.z, beaconGlass(), glass))
  for (const mesh of lights) { mesh.isPickable = false; mesh.freezeWorldMatrix() }

  // Light only adds, and is no wall: the beams stay out of what turns see-through.
  const beams = new Mesh('ring flight beams', scene), data = new VertexData(), { positions, indices, strength } = beaconBeams()
  Object.assign(data, { positions, indices, normals: strength.flatMap(() => [0, 1, 0]), colors: strength.flatMap((level) => [1, 1, 1, level]) })
  data.applyToMesh(beams)
  const shine = lamp('ring flight beams')
  shine.emissiveColor.set(1, 0.14, 0.1)
  shine.diffuseColor.set(0, 0, 0)
  shine.backFaceCulling = false
  shine.disableDepthWrite = true
  shine.alphaMode = Constants.ALPHA_ADD
  beams.material = shine
  beams.hasVertexAlpha = true
  beams.isPickable = false
  beams.position.set(x, beaconAt.y + 0.26, z + beaconAt.z)

  const bird = new TransformNode('ring flight bird', scene), parts = flightCaller()
  bird.position.set(x, callerSeat, z)
  const [, left, right] = [parts.body, parts.left, parts.right].map((pieces, i) => {
    const mesh = geometry.item('ring flight bird part', pieces, [0, -wingAt, wingAt][i], 0, 0, solid)
    mesh.parent = bird
    mesh.isPickable = false
    return mesh
  })
  const caller = { root: bird, left, right, x, z, seat: callerSeat, size: callerSize }

  /** Says whether something moved. */
  function step(now: number, walkerX: number, walkerZ: number, still: boolean) {
    const moved = callIn(caller, now, walkerX, walkerZ, still)
    if (moved || still) {
      runLights(lamps, now / 1000, still)
      turnBeacon(beams, glass, now / 1000, still)
    }
    return moved
  }
  step(0, x, z + 5, true)
  return { lights, beams, bird, step }
}
