import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase'
import { color, type makeGeometry } from './geometry'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import type { Scene } from '@babylonjs/core/scene'

export const sunsetPosition = { x: -5, y: 19.5, z: -112 } as const

export function sunDisc(scene: Scene, name: string, diameter: number, height: number, depth: number, material: StandardMaterial) {
  const disc = CreateCylinder(name, { diameter, height, tessellation: 64 }, scene)
  disc.rotation.set(Math.PI / 2, 0, Math.PI / 8)
  disc.position.set(sunsetPosition.x, sunsetPosition.y, sunsetPosition.z - depth)
  disc.material = material
  return disc
}

class SunsetHaze extends MaterialPluginBase {
  // 0 while a Neon Circuit sky texture is painted on the dome: its sunset halo
  // and cloud wisps would tint the variant's own sky.
  amount = 1

  constructor(material: StandardMaterial) {
    super(material, 'SunsetHaze', 200)
    this._enable(true)
  }

  getUniforms() {
    return {
      ubo: [{ name: 'sunsetHazeAmount', size: 1, type: 'float' }],
      fragment: 'uniform float sunsetHazeAmount;',
    }
  }

  bindForSubMesh(uniforms: UniformBuffer) {
    uniforms.updateFloat('sunsetHazeAmount', this.amount)
  }

  getCustomCode(stage: string) {
    if (stage !== 'fragment') return null
    return {
      CUSTOM_FRAGMENT_BEFORE_FOG: `
        vec3 skyRay = normalize(vPositionW - vEyePosition.xyz);
        vec3 solarRay = normalize(vec3(${sunsetPosition.x.toFixed(2)}, ${sunsetPosition.y.toFixed(2)}, ${sunsetPosition.z.toFixed(2)}) - vEyePosition.xyz);
        float alignment = max(0.0, dot(skyRay, solarRay));
        float halo = pow(alignment, 24.0) * sunsetHazeAmount;
        color.rgb = mix(color.rgb, vec3(1.0, 0.70, 0.36), halo * 0.52);
        color.rgb += vec3(0.19, 0.20, 0.11) * halo * halo * halo;
        // Broken ribbons of high cloud catch the last light above the mountains.
        // Snap cloud bands in world space to match the stepped shoreline silhouettes.
        vec2 wind = skyRay.xz / max(0.08, skyRay.y);
        float variation = sin(wind.x * 2.7 + sin(wind.y * 1.9)) + sin(wind.y * 6.0 - wind.x);
        float wisps = smoothstep(1.1, 1.95, variation + 0.18 * sin(wind.y * 31.0));
        wisps *= smoothstep(0.10, 0.25, skyRay.y) * (1.0 - smoothstep(0.39, 0.66, skyRay.y));
        color.rgb = mix(color.rgb, vec3(1.0, 0.81, 0.66), wisps * 0.28 * sunsetHazeAmount);`,
    }
  }
}

// Seamless spherical Sunset Resort sky dome (CreateSphere BACKSIDE — eliminates cylinder cap seam).
// Radius must stay well beyond the sky track's farthest camera excursion
// (~180 m past the west hairpin), or the dome surface crosses the view and
// cuts the scene in half there.
export const skyDomeRadius = 360

export function makeSunsetSkyDome(scene: Scene, radius = skyDomeRadius, centerY = 0, centerZ = 0) {
  const tex = new DynamicTexture('sunset spherical sky', { width: 16, height: 512 }, scene, false, Texture.BILINEAR_SAMPLINGMODE)
  const ctx = tex.getContext()
  const grad = ctx.createLinearGradient(0, 0, 0, 512)
  // Babylon CreateSphere maps +Y (zenith) to v = 0 (Canvas bottom with invertY=true) and -Y to v = 1 (Canvas top).
  // Bottom half (nadir -> horizon): deep twilight sea reflection
  grad.addColorStop(0.00, '#183854')
  grad.addColorStop(0.43, '#2d5776')
  // Horizon -> Zenith: honey gold -> vivid orange -> coral rose -> mauve -> twilight violet-blue
  grad.addColorStop(0.485, '#ffcf72')
  grad.addColorStop(0.505, '#ffdf91')
  grad.addColorStop(0.54, '#ffab74')
  grad.addColorStop(0.60, '#f78777')
  grad.addColorStop(0.68, '#bc648a')
  grad.addColorStop(0.78, '#795b8c')
  grad.addColorStop(0.90, '#434080')
  grad.addColorStop(1.00, '#4c4280')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 16, 512)
  tex.wrapU = Texture.CLAMP_ADDRESSMODE
  tex.wrapV = Texture.CLAMP_ADDRESSMODE
  tex.update()

  const mat = new StandardMaterial('sunset spherical sky mat', scene)
  mat.disableLighting = true
  mat.emissiveTexture = tex
  const sunsetTex = tex
  const haze = new SunsetHaze(mat)
  mat.specularColor = Color3.Black()
  mat.backFaceCulling = false
  mat.fogEnabled = false
  mat.disableDepthWrite = true

  const mesh = CreateSphere('sunset sky dome', {
    diameter: radius * 2,
    segments: 24,
    sideOrientation: Mesh.BACKSIDE,
  }, scene)
  mesh.position.set(0, centerY, centerZ)
  mesh.material = mat
  mesh.isPickable = false
  mesh.infiniteDistance = false
  mesh.freezeWorldMatrix()

  function setNight(night: number) {
    const t = Math.max(0, Math.min(1, night))
    // Smoothly fade the sunset dome into scene.clearColor (starry night indigo) without redrawing the texture.
    mat.alpha = Math.max(0.08, 1 - t * 0.92)
  }

  // Swap the painted dome texture (a Neon Circuit variant's sky) and silence
  // the sunset haze while it is shown; `null` puts the sunset gradient back.
  function setSkyTexture(next: typeof tex | null) {
    mat.emissiveTexture = next ?? sunsetTex
    haze.amount = next ? 0 : 1
  }

  return { mesh, material: mat, setNight, setSkyTexture }
}

// The same star field surrounds both cameras, including the zenith.
export function makeStadiumSky(scene: Scene, { ball, paint }: ReturnType<typeof makeGeometry>) {
  const dome = makeSunsetSkyDome(scene)
  const material = paint('stadium night stars', '#ffffff')
  material.disableLighting = true
  material.emissiveColor = color('#e1eaff')
  material.fogEnabled = false
  const parts: Mesh[] = []
  for (let i = 0; i < 180; i++) {
    const azimuth = i * 2.399963
    const y = 0.14 + i * 0.84 / 179
    const reach = 100 * Math.sqrt(1 - y * y)
    const size = i % 7 === 0 ? 0.45 : i % 3 === 0 ? 0.31 : 0.20
    parts.push(ball('star', Math.cos(azimuth) * reach, y * 100, Math.sin(azimuth) * reach, size * 1.2, size * 1.2, size * 1.2, material, 3))
  }
  const stars = Mesh.MergeMeshes(parts, true, true)!
  stars.name = 'stadium night stars'
  stars.isPickable = false
  stars.freezeWorldMatrix()
  function setNight(night: number, enabled = true) {
    dome.setNight(night)
    material.alpha = Math.max(0, Math.min(1, (night - 0.12) / 0.65))
    stars.setEnabled(enabled && material.alpha > 0.01)
  }
  setNight(0)
  return { mesh: dome.mesh, stars, setNight, setSkyTexture: dome.setSkyTexture }
}

// Crisp 128x128 pixel-art sunset cobblestone/brick paving texture (NEAREST_SAMPLINGMODE).
// Where a spot on the ground falls on the paver texture, the same everywhere.
export const plazaPaverUv = (x: number, z: number): [number, number] => [(x + 16.7) / 3.34, (z - 19.7) * 6 / 19.6]

// The bridge to the city and the fishing wharf: weathered grey-brown timber, between
// the light stone and the charcoal of the streets.
export const deckColors = { light: '#94847c', dark: '#857670', frame: '#655954', post: '#574c48' }

// Slabs with worn round corners, a shade apart from each other, with a thin joint between them.
function slabTexture(scene: Scene, name: string, joint: string, shades: readonly string[], cols: number, rows: number, stagger: boolean) {
  const size = 512
  const tex = new DynamicTexture(name, { width: size, height: size }, scene, true)
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D
  ctx.fillStyle = joint
  ctx.fillRect(0, 0, size, size)
  const w = size / cols
  const h = size / rows
  for (let row = 0; row < rows; row++) {
    const shift = stagger && row % 2 ? w / 2 : 0
    // The slab that runs off the right edge comes back in on the left, so the tile repeats.
    for (let col = shift ? -1 : 0; col < cols; col++) {
      ctx.fillStyle = shades[(((col + cols) % cols) * 3 + row * 5) % shades.length]
      const x = col * w + shift + 3
      const y = row * h + 3
      if (!ctx.roundRect) {
        ctx.fillRect(x, y, w - 6, h - 6)
        continue
      }
      ctx.beginPath()
      ctx.roundRect(x, y, w - 6, h - 6, 13)
      ctx.fill()
    }
  }
  tex.wrapU = Texture.WRAP_ADDRESSMODE
  tex.wrapV = Texture.WRAP_ADDRESSMODE
  tex.anisotropicFilteringLevel = 4
  tex.update()
  return tex
}

// The city's floor: a light warm-grey stone everywhere, and dark charcoal slabs
// on the streets. The sunset light is strongly orange, so both are painted
// bluer here than they look on the ground. The streets tile every four metres.
export const makePlazaPaverTexture = (scene: Scene) =>
  slabTexture(scene, 'plaza stone slabs', '#8b8a89', ['#b4b5b2', '#adafac', '#bcbdb9', '#b1b2af'], 4, 4, false)
export const makeStreetTexture = (scene: Scene) =>
  slabTexture(scene, 'city street slabs', '#403e4e', ['#5a5868', '#535161', '#615f6f', '#575565'], 2, 4, true)

// Soft drawn-out strokes of light and shade on the deep sunset sea; the texture repeats without a seam.
export function makeOceanRippleTexture(scene: Scene, uScale = 26, vScale = 24) {
  const size = 256
  const tex = new DynamicTexture('sunset ocean ripples', { width: size, height: size }, scene, true, Texture.TRILINEAR_SAMPLINGMODE)
  const ctx = tex.getContext()
  ctx.fillStyle = '#19446e'
  ctx.fillRect(0, 0, size, size)
  // A stroke is a lens: broad in the middle, drawn to a point at both ends, a little bent.
  const stroke = (x: number, y: number, long: number, wide: number, bend: number, hex: string) => {
    ctx.fillStyle = hex
    for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) {
      ctx.beginPath()
      ctx.moveTo(x + dx, y + dy)
      ctx.quadraticCurveTo(x + dx + long / 2, y + dy + bend - wide, x + dx + long, y + dy)
      ctx.quadraticCurveTo(x + dx + long / 2, y + dy + bend + wide, x + dx, y + dy)
      ctx.fill()
    }
  }
  for (let i = 0; i < 46; i++) stroke((i * 76 + 20) % size, (i * 44 + 12) % size, 50 + (i % 5) * 18, 6 + (i % 3) * 2, Math.sin(i * 2.3) * 9, i % 3 === 0 ? '#1f5f84' : i % 3 === 1 ? '#1c3a63' : '#17698a')
  // Bright crests that catch the sun glint in the water material
  for (let i = 0; i < 15; i++) stroke((i * 92 + 36) % size, (i * 68 + 28) % size, 24 + (i % 4) * 8, 2.6, Math.sin(i * 1.7) * 6, i % 2 === 0 ? '#39969e' : '#4aa7ac')
  tex.wrapU = Texture.WRAP_ADDRESSMODE
  tex.wrapV = Texture.WRAP_ADDRESSMODE
  tex.uScale = uScale
  tex.vScale = vScale
  tex.update()

  function update(nowMs: number) {
    const t = nowMs * 0.00018
    tex.uOffset = (t * 0.65) % 1
    tex.vOffset = Math.sin(t * 1.4) * 0.08
  }
  return { texture: tex, update }
}
