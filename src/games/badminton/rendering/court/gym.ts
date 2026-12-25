import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { PointLight } from '@babylonjs/core/Lights/pointLight'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import { Scene } from '@babylonjs/core/scene'
import { color, vector, type makeGeometry } from '../../../../geometry'

const daySky = new Color4(0.92, 0.50, 0.36, 1)
const nightSky = new Color4(0.047, 0.094, 0.200, 1)
const dayFog = color('#e88565')
const nightFog = color('#12203d')

export function makeStadiumLighting(scene: Scene) {
  scene.clearColor = daySky.clone()
  scene.fogMode = Scene.FOGMODE_EXP2
  scene.fogColor = dayFog.clone()
  scene.fogDensity = 0.0044

  // Open-air Minecraft stadium lighting transitioning smoothly from golden coastal sunset (0) to starry night (1).
  const dayAmbient = color('#f0d8eb')
  const nightAmbient = color('#94b2e6')
  const dayGround = color('#574b87')
  const nightGround = color('#2d4a5e')
  const daySun = color('#ffb263')
  const nightSun = color('#fff6e8')
  const dayRim = color('#ffdfa9')
  const nightRim = color('#9fd2ff')

  const ambient = new HemisphericLight('stadium sky ambient', vector(0.18, 1, 0.25), scene)
  ambient.intensity = 0.86
  ambient.diffuse = dayAmbient.clone()
  ambient.groundColor = dayGround.clone()
  const sun = new DirectionalLight('stadium daylight sun', vector(0.32, -0.48, 0.87), scene)
  sun.intensity = 1.14
  sun.diffuse = daySun.clone()
  // Back/rim key light separating voxel character faces & edges from the green court in both afternoon and night.
  const rim = new DirectionalLight('stadium character rim', vector(0.83, -0.34, -0.44), scene)
  rim.intensity = 0.38
  rim.diffuse = dayRim.clone()
  const courtFill = new PointLight('stadium night court light', vector(0, 9.2, 0.4), scene)
  courtFill.diffuse = color('#ffdfa5')
  courtFill.range = 24
  courtFill.intensity = 0

  function setAtmosphere(night: number) {
    const t = Math.max(0, Math.min(1, night))
    Color4.LerpToRef(daySky, nightSky, t, scene.clearColor)
    Color3.LerpToRef(dayFog, nightFog, t, scene.fogColor)
    ambient.intensity = 0.73 - t * 0.18
    Color3.LerpToRef(dayAmbient, nightAmbient, t, ambient.diffuse)
    Color3.LerpToRef(dayGround, nightGround, t, ambient.groundColor)
    sun.intensity = 1.10 - t * 0.24
    Color3.LerpToRef(daySun, nightSun, t, sun.diffuse)
    rim.intensity = 0.47 + t * 0.19
    Color3.LerpToRef(dayRim, nightRim, t, rim.diffuse)
    courtFill.intensity = t * 0.72
  }
  setAtmosphere(0)
  return { sun, ambient, rim, courtFill, setAtmosphere }
}

// Older call sites pass the shuttle emblem flag in the yaw slot; pure so a
// Vitest test can cover it without a canvas.
export function signYaw(yaw: number | boolean, shuttleIcon = false): { yaw: number; shuttleIcon: boolean } {
  return typeof yaw === 'boolean' ? { yaw: 0, shuttleIcon: yaw } : { yaw, shuttleIcon }
}

export function gymSign(scene: Scene, geometry: ReturnType<typeof makeGeometry>, name: string, accent: string,
  x: number, y: number, z: number, width: number, height: number, yaw: number | boolean = 0, shuttleIcon = false) {
  const resolved = signYaw(yaw, shuttleIcon)
  yaw = resolved.yaw
  shuttleIcon = resolved.shuttleIcon
  const texture = new DynamicTexture(`${name} sign`, { width: 512, height: 128 }, scene, true)
  const ctx = texture.getContext()
  ctx.fillStyle = accent
  ctx.fillRect(0, 0, 512, 128)
  ctx.fillStyle = '#13252a'
  ctx.font = '900 64px system-ui'
  if (shuttleIcon) {
    ctx.beginPath()
    ctx.moveTo(222, 22)
    ctx.lineTo(290, 22)
    ctx.lineTo(268, 82)
    ctx.lineTo(244, 82)
    ctx.closePath()
    ctx.fill()
    ctx.fillRect(243, 89, 26, 17)
    ctx.fillStyle = accent
    ctx.fillRect(253, 28, 6, 44)
  } else ctx.fillText(name, (512 - Math.min(474, ctx.measureText(name).width)) / 2, 86, 474)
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
