import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { PointLight } from '@babylonjs/core/Lights/pointLight'
import { Color3 } from '@babylonjs/core/Maths/math.color'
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
  if (courtArchitecture) {
    // Open-air Minecraft stadium lighting transitioning smoothly from golden coastal sunset (0) to starry night (1).
    const dayAmbient = color('#f7c7be')
    const nightAmbient = color('#94b2e6')
    const dayGround = color('#705264')
    const nightGround = color('#2d4a5e')
    const daySun = color('#ffb263')
    const nightSun = color('#fff6e8')
    const dayRim = color('#ffd9a8')
    const nightRim = color('#9fd2ff')

    const ambient = new HemisphericLight('stadium sky ambient', vector(0.18, 1, 0.25), scene)
    ambient.intensity = 0.86
    ambient.diffuse = dayAmbient.clone()
    ambient.groundColor = dayGround.clone()
    const sun = new DirectionalLight('stadium daylight sun', vector(-0.55, -0.42, 0.72), scene)
    sun.intensity = 1.14
    sun.diffuse = daySun.clone()
    // Back/rim key light separating voxel character faces & edges from the green court in both afternoon and night.
    const rim = new DirectionalLight('stadium character rim', vector(0.42, -0.38, 0.82), scene)
    rim.intensity = 0.38
    rim.diffuse = dayRim.clone()
    const courtFill = new PointLight('stadium night court light', vector(0, 9.2, 0.4), scene)
    courtFill.diffuse = color('#fff6e0')
    courtFill.range = 24
    courtFill.intensity = 0

    function setAtmosphere(night: number) {
      const t = Math.max(0, Math.min(1, night))
      ambient.intensity = 0.88 - t * 0.33
      Color3.LerpToRef(dayAmbient, nightAmbient, t, ambient.diffuse)
      Color3.LerpToRef(dayGround, nightGround, t, ambient.groundColor)
      sun.intensity = 1.10 - t * 0.24
      Color3.LerpToRef(daySun, nightSun, t, sun.diffuse)
      rim.intensity = 0.38 + t * 0.28
      Color3.LerpToRef(dayRim, nightRim, t, rim.diffuse)
      courtFill.intensity = t * 0.72
    }

    const steel = paint('stadium steel trim', '#dadad4')
    const stripe = paint('stadium sand trim', '#eac786', 0.08)
    const bench = paint('stadium seat accent', '#dd7c65', 0.04)
    const shadow = paint('stadium contact shadow', '#3e6f63', 0.04)
    const ceiling = new Mesh('open stadium sky', scene)
    ceiling.setEnabled(false)
    ceiling.freezeWorldMatrix()
    return { steel, stripe, bench, shadow, ceiling, roof: 10.25, setAtmosphere }
  }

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

  const roof = 8.65
  const ceiling = box('gym ceiling', 0, roof, center, width, 0.15, depth, wall)
  ceiling.freezeWorldMatrix()
  const architecture: Mesh[] = []
  function shellPiece(name: string, position: [number, number, number],
    scale: [number, number, number], fallback: typeof wall) {
    architecture.push(box(name, ...position, ...scale, fallback))
  }
  const wallHeight = 6.3
  shellPiece('gym rear wall', [0, wallHeight / 2, back], [width, wallHeight, 0.28], wall)
  shellPiece('gym rear stripe', [0, 2.7, back + 0.15], [width, 0.18, 0.025], stripe)
  shellPiece('gym roof edge', [0, wallHeight - 0.04, back + 0.8], [width, 0.19, 1.8], steel)

  for (const side of [-1, 1]) {
    shellPiece('gym side wall', [side * rim, 2.7, center], [0.26, 5.4, depth], wall)
    shellPiece('gym side stripe', [side * (rim - 0.14), 2.7, center], [0.025, 0.18, depth], stripe)
    for (const z of [back + 2.4, back + 8.2, back + 14, back + 19.8]) {
      const x = side * (rim - 0.22)
      shellPiece('gym pillar', [x, 6.12 / 2, z], [0.34, 6.12, 0.42], steel)
      const lightX = side * rim * 0.63
      architecture.push(box('gym light diffuser', lightX, 5.82, z, 2.34, 0.045, 0.24, lamp))
      architecture.push(box('gym light housing', lightX, 5.9, z, 2.5, 0.13, 0.32, steel))
    }
  }
  for (const z of [back + 2.4, back + 8.2, back + 14, back + 19.8]) {
    architecture.push(box('gym roof truss', 0, roof - 0.22, z, trussWidth, 0.23, 0.23, steel))
  }
  // One draw per shared material for the static shell.
  for (const material of [wall, steel, stripe, lamp]) {
    const meshes = architecture.filter((mesh) => mesh.material === material)
    if (meshes.length) Mesh.MergeMeshes(meshes, true)?.freezeWorldMatrix()
  }
  return { steel, stripe, bench, shadow, ceiling, roof }
}

export function gymSign(scene: Scene, geometry: ReturnType<typeof makeGeometry>, name: string, accent: string,
  x: number, y: number, z: number, width: number, height: number, yaw = 0) {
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
  sign.rotation.y = yaw
  sign.material = material
  sign.freezeWorldMatrix()
  return sign
}
