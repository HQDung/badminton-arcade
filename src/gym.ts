import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import type { Scene } from '@babylonjs/core/scene'
import type { CourtArchitecture } from './courtArchitecture'
import { color, vector, type makeGeometry } from './geometry'

export function makeGym(scene: Scene, { paint, box }: ReturnType<typeof makeGeometry>,
  { width, back, front, trussWidth = width }: { width: number; back: number; front: number; trussWidth?: number },
  courtArchitecture?: CourtArchitecture) {
  const ambient = new HemisphericLight('gym ambient', vector(-0.3, 1, -0.15), scene)
  ambient.intensity = 0.8
  ambient.groundColor = color('#789096')
  const overhead = new DirectionalLight('gym overhead', vector(-0.4, -1, 0.35), scene)
  overhead.intensity = 0.78
  overhead.diffuse = color('#fff5d6')

  const floor = paint('gym floor', '#394750', 0.06)
  const wall = paint('gym wall', '#2c4555')
  const steel = paint('gym steel', '#192c3a')
  const stripe = paint('gym wall stripe', '#4c8490', 0.18)
  const lamp = paint('gym fixtures', '#d9f0f0', 0.78)
  const bench = paint('gym bench seats', '#526a76', 0.06)
  const shadow = paint('gym contact shadow', '#172a33', 0.06)
  const center = (front + back) / 2
  const depth = front - back
  const rim = width / 2
  // WoodFloor051 color map, 512 px JPEG, CC0 (https://ambientcg.com/view?id=WoodFloor051).
  const wood = new Texture(new URL('./assets/WoodFloor051.jpg', import.meta.url).href, scene,
    { onError: () => {
      floor.diffuseTexture = null
      floor.diffuseColor = color('#394750')
    } })
  wood.uScale = width / 1.8
  wood.vScale = depth / 1.8
  floor.diffuseTexture = wood
  floor.diffuseColor = color('#717481')
  box('gym slab', 0, -0.12, center, width, 0.2, depth, floor)

  const ceiling = box('gym ceiling', 0, 8.65, center, width, 0.15, depth, wall)
  ceiling.freezeWorldMatrix()
  const architecture = [
    box('gym rear wall', 0, 3.15, back, width, 6.3, 0.28, wall),
    box('gym rear stripe', 0, 2.7, back + 0.15, width, 0.18, 0.025, stripe),
    box('gym roof edge', 0, 6.26, back + 0.8, width, 0.19, 1.8, steel),
  ]
  for (const side of [-1, 1]) {
    architecture.push(box('gym side wall', side * rim, 2.7, center, 0.26, 5.4, depth, wall),
      box('gym side stripe', side * (rim - 0.14), 2.7, center, 0.025, 0.18, depth, stripe))
    for (const z of [back + 2.4, back + 8.2, back + 14, back + 19.8]) {
      architecture.push(box('gym pillar', side * (rim - 0.22), 3.06, z, 0.34, 6.12, 0.42, steel),
        box('gym light diffuser', side * rim * 0.63, 5.82, z, 2.34, 0.045, 0.24, lamp))
      const x = side * rim * 0.63
      const housing = box('gym light housing', x, 5.9, z, 2.5, 0.13, 0.32, steel)
      if (courtArchitecture) {
        courtArchitecture.add('light-housing', { position: [x, 5.9, z], scale: [2.5, 0.13, 0.32] }, [housing])
      } else {
        architecture.push(housing)
      }
    }
  }
  for (const z of [back + 2.4, back + 8.2, back + 14, back + 19.8]) {
    const truss = box('gym roof truss', 0, 8.43, z, trussWidth, 0.23, 0.23, steel)
    if (courtArchitecture) {
      courtArchitecture.add('truss', { position: [0, 8.43, z], scale: [trussWidth, 0.23, 0.23] }, [truss])
    } else {
      architecture.push(truss)
    }
  }
  // One draw per shared material for the static shell.
  for (const material of [wall, steel, stripe, lamp]) {
    const meshes = architecture.filter((mesh) => mesh.material === material)
    Mesh.MergeMeshes(meshes, true)?.freezeWorldMatrix()
  }
  return { steel, stripe, bench, shadow, ceiling }
}

export function gymSign(scene: Scene, geometry: ReturnType<typeof makeGeometry>, name: string, accent: string,
  x: number, y: number, z: number, width: number, height: number) {
  const texture = new DynamicTexture(`${name} sign`, { width: 512, height: 128 }, scene, true)
  const ctx = texture.getContext()
  ctx.fillStyle = accent
  ctx.fillRect(0, 0, 512, 128)
  ctx.fillStyle = '#13252a'
  ctx.font = '900 64px system-ui'
  ctx.fillText(name, (512 - Math.min(474, ctx.measureText(name).width)) / 2, 86, 474)
  texture.update()

  const material = geometry.paint(`${name} sign`, '#ffffff')
  material.disableLighting = true
  material.emissiveTexture = texture
  material.backFaceCulling = false
  const sign = CreatePlane(name, { width, height }, scene)
  sign.position.set(x, y, z)
  sign.material = material
  sign.freezeWorldMatrix()
  return sign
}
