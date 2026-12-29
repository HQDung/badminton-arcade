// What moves on the lot of Flappy Bird: the bird that calls, the lights round the sign, the fireworks and the alarm lamp on top of it.
import { Constants } from '@babylonjs/core/Engines/constants'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { callIn, runLights, sprayFireworks, turnBeacon, turnCoins } from './flightCaller.hot'
import { flightRing } from './flightLayout'
import { beaconAt, beaconBeams, beaconGlass, callerSeat, callerSize, callingCoins, fireworks, flightBulbs, flightCaller, spark } from './flightShapes'
import { coinPieces, wingAt } from './games/flappy-bird/rendering/shapes'
import type { makeGeometry } from './geometry'

export function makeFlightSign(scene: Scene, geometry: ReturnType<typeof makeGeometry>, solid: StandardMaterial) {
  const { x, z } = flightRing
  const lamp = (name: string) => {
    const material = geometry.paint(name, '#ffffff', 0.9)
    material.disableLighting = true
    return material
  }
  const lights = flightBulbs().map((bulbs, i) => {
    const material = lamp(`flappy bird light ${i}`)
    const mesh = Mesh.MergeMeshes(bulbs.map((bulb) => geometry.shaped('flappy bird light', x, 0, z, bulb, material)), true, true)!
    mesh.name = 'flappy bird light'
    return mesh
  })
  const lamps = lights.map((mesh) => mesh.material as StandardMaterial)
  const glass = lamp('flappy bird beacon')
  lights.push(geometry.shaped('flappy bird beacon', x, beaconAt.y, z + beaconAt.z, beaconGlass(), glass))
  for (const mesh of lights) { mesh.isPickable = false; mesh.freezeWorldMatrix() }

  // Light only adds, and is no wall: the beams stay out of what turns see-through.
  const beams = new Mesh('flappy bird beams', scene), data = new VertexData(), { positions, indices, strength } = beaconBeams()
  Object.assign(data, { positions, indices, normals: strength.flatMap(() => [0, 1, 0]), colors: strength.flatMap((level) => [1, 1, 1, level]) })
  data.applyToMesh(beams)
  const shine = lamp('flappy bird beams')
  shine.emissiveColor.set(1, 0.14, 0.1)
  shine.diffuseColor.set(0, 0, 0)
  shine.backFaceCulling = false
  shine.disableDepthWrite = true
  shine.alphaMode = Constants.ALPHA_ADD
  beams.material = shine
  beams.hasVertexAlpha = true
  beams.isPickable = false
  beams.position.set(x, beaconAt.y + 0.26, z + beaconAt.z)

  const bird = new TransformNode('flappy bird bird', scene), parts = flightCaller()
  bird.position.set(x, callerSeat, z)
  const [, left, right] = [parts.body, parts.left, parts.right].map((pieces, i) => {
    const mesh = geometry.item('flappy bird bird part', pieces, [0, -wingAt, wingAt][i], 0, 0, solid)
    mesh.parent = bird
    mesh.isPickable = false
    return mesh
  })
  const caller = { root: bird, left, right, x, z, seat: callerSeat, size: callerSize }

  // As bright as their icon from every side, by day and by night.
  const gold = lamp('flappy bird coins')
  gold.emissiveColor.set(1, 1, 1)
  const first = geometry.item('flappy bird coin', coinPieces(), 0, 0, 0, gold), coins = [first, first.clone('flappy bird coin')]
  coins.forEach((coin, i) => {
    coin.isPickable = false
    coin.scaling.setAll(callingCoins.size)
    coin.position.set(x + (i ? callingCoins.x : -callingCoins.x), callingCoins.y, z + callingCoins.z)
  })

  // All the sparks of both fireworks are one mesh, drawn in one go.
  const shining = lamp('flappy bird sparks'), sparks = geometry.shaped('flappy bird sparks', 0, 0, 0, spark(), shining), many = 176
  const places = new Float32Array(many * 16), tints = new Float32Array(many * 4)
  const hues = [[1, 0.7, 0.16], [1, 0.86, 0.45], [1, 0.52, 0.12], [1, 0.95, 0.75], [1, 0.42, 0.6]] // gold and champagne, now and then a rose
  for (let i = 0; i < many; i++) tints.set([...hues[i * 7 % 11 % hues.length], 1], i * 4)
  shining.emissiveColor.set(1, 1, 1)
  sparks.isPickable = false
  const spray = (seconds: number, still: boolean) => sprayFireworks(places, x, fireworks.y, z + fireworks.z, fireworks.x, seconds, still)
  spray(0, true)
  sparks.thinInstanceSetBuffer('matrix', places, 16, false)
  sparks.thinInstanceSetBuffer('color', tints, 4, true)
  sparks.doNotSyncBoundingInfo = true
  sparks.setBoundingInfo(new BoundingInfo(new Vector3(x - 3.2, 0, z), new Vector3(x + 3.2, 3.2, z + 2.4)))

  /** Says whether something moved. */
  function step(now: number, walkerX: number, walkerZ: number, still: boolean) {
    const moved = callIn(caller, now, walkerX, walkerZ, still)
    if (moved || still) {
      runLights(lamps, now / 1000, still)
      turnBeacon(beams, glass, now / 1000, still)
      turnCoins(coins, now / 1000, still)
      spray(now / 1000, still)
      sparks.thinInstanceBufferUpdated('matrix')
    }
    return moved
  }
  step(0, x, z + 5, true)
  return { lights, beams, bird, coins, sparks, step }
}
