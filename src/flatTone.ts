import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import type { Material } from '@babylonjs/core/Materials/material'
import type { MaterialDefines } from '@babylonjs/core/Materials/materialDefines'
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase'
import { RegisterMaterialPlugin } from '@babylonjs/core/Materials/materialPluginManager'
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import { fxUniforms } from './shaderFx.hot'

type Look = {
  /** Light each face as one flat plane: rock, hills and water. Everything else is lit smoothly. */
  facets?: boolean
  /** Colours are already linear, as in the authored models. */
  linear?: boolean
  /** The texture only cuts out the shape of a leaf. */
  cards?: boolean
  /** Keep the light on the side of the viewer, so a face is never left in the dark. */
  figure?: boolean
  /** How far the wind moves it: 1 for blades that grow from the ground, less for leaves. */
  sway?: number
}

// Surfaces that draw their own light keep it: the sea and its glitter, and the sky.
const ownLight = ['OceanSunGlint', 'SunsetHaze']
// People and animals are rounded and always face the viewer's light, wherever they are painted.
const figures = /animals|duck|resident|racer|fox|kiki|bruno|orson|zinnia|rabbit|bear|penguin|tun |hair|skin|fur|jersey|sleeve|shorts|people|crowd|guest|singer|dog|cat|soft/i

/** Flat colour under one warm light and one clear, slightly violet shadow. */
class FlatTone extends MaterialPluginBase {
  private sun: DirectionalLight | undefined
  private sky: HemisphericLight | undefined
  look: Look

  constructor(material: Material, look: Look) {
    // Each look is a set of defines, so materials never share the wrong compiled shader.
    super(material, 'FlatTone', 210, {
      FLAT_ON: false, FLAT_BAKED: false, FLAT_FACETS: false, FLAT_SMOOTH: false, FLAT_LINEAR: false, FLAT_CARDS: false, FLAT_FIGURE: false, FLAT_SWAY: 0,
    })
    this.look = look
    this._enable(true)
  }

  getClassName() { return 'FlatTone' }

  prepareDefines(defines: MaterialDefines) {
    const material = this._material
    const { facets, linear, cards, figure = figures.test(material.name), sway } = this.look
    const authored = material instanceof PBRMaterial
    defines.FLAT_ON = !(authored ? material.unlit : (material as StandardMaterial).disableLighting)
      && !ownLight.some((name) => material.pluginManager?.getPlugin(name))
    defines.FLAT_BAKED = authored
    defines.FLAT_FACETS = facets ?? !figure
    defines.FLAT_SMOOTH = !facets
    defines.FLAT_LINEAR = authored || !!linear
    defines.FLAT_CARDS = !!cards
    defines.FLAT_FIGURE = figure
    defines.FLAT_SWAY = !sway ? 0 : sway >= 1 ? 2 : 1
  }

  getUniforms() {
    return {
      ubo: [
        { name: 'toneLight', size: 3, type: 'vec3' },
        { name: 'toneSun', size: 3, type: 'vec3' },
        { name: 'toneTime', size: 1, type: 'float' },
      ],
      vertex: 'uniform float toneTime;',
      fragment: 'uniform vec3 toneLight;\nuniform vec3 toneSun;',
    }
  }

  // Evening, night and the cemetery's gloom dim everything together.
  bindForSubMesh(buffer: UniformBuffer, scene: Scene) {
    this.sun ??= scene.lights.find((light): light is DirectionalLight => light instanceof DirectionalLight)
    this.sky ??= scene.lights.find((light): light is HemisphericLight => light instanceof HemisphericLight)
    const { sun, sky } = this
    if (!sun || !sky) {
      buffer.updateFloat3('toneLight', 1, 1, 1)
      buffer.updateFloat3('toneSun', -0.55, 0.62, -0.5)
    } else {
      buffer.updateFloat3('toneLight',
        Math.min(1, (sun.diffuse.r * sun.intensity + sky.diffuse.r * sky.intensity) / 1.79),
        Math.min(1, (sun.diffuse.g * sun.intensity + sky.diffuse.g * sky.intensity) / 1.38),
        Math.min(1, (sun.diffuse.b * sun.intensity + sky.diffuse.b * sky.intensity) / 1.1))
      buffer.updateFloat3('toneSun', -sun.direction.x, -sun.direction.y, -sun.direction.z)
    }
    buffer.updateFloat('toneTime', fxUniforms.time)
  }

  getCustomCode(stage: string): Record<string, string> | null {
    if (stage === 'vertex') {
      return {
        CUSTOM_VERTEX_UPDATE_WORLDPOS: `
#if FLAT_SWAY > 0
{
#if FLAT_SWAY > 1
  float bend = max(0.0, position.y);
#else
  float bend = 0.25;
#endif
  float gust = sin(toneTime * 1.7 + worldPos.x * 0.7 + worldPos.z * 0.5) + 0.4 * sin(toneTime * 3.9 + worldPos.x * 2.3);
  worldPos.x += gust * bend * bend * 0.6;
  worldPos.z += gust * bend * bend * 0.3;
}
#endif`,
      }
    }
    return {
      CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR: `
#ifdef FLAT_ON
{
#ifdef FLAT_BAKED
  vec3 ink = albedoOpacityOut.surfaceAlbedo;
  vec3 glow = finalEmissive;
#else
  vec3 ink = vDiffuseColor.rgb;
  vec3 glow = pow(max(emissiveColor, vec3(0.0)), vec3(2.2));
#ifndef FLAT_CARDS
  ink *= baseColor.rgb;
#elif defined(VERTEXCOLOR)
  ink *= vColor.rgb;
#endif
#ifndef FLAT_LINEAR
  ink = pow(max(ink, vec3(0.0)), vec3(2.2));
#endif
#endif
  vec3 face = normalW;
#ifdef FLAT_FACETS
  face = normalize(cross(dFdx(vPositionW), dFdy(vPositionW)));
  if (dot(face, vEyePosition.xyz - vPositionW) < 0.0) face = -face;
#ifdef FLAT_SMOOTH
  // Round things and eased edges follow their own normals. A normal that disagrees with its
  // face, as on a sheet seen from behind, gives way to the face.
  vec3 soft = dot(normalW, face) < 0.0 ? -normalW : normalW;
  face = normalize(mix(face, soft, smoothstep(0.25, 0.55, dot(face, soft))));
#endif
#endif
  // The sunset stands behind the club, so shapes are lit from the walker's side, as in the
  // approved sample. The real sun only casts the shadows, on faces that can see it.
  vec3 key = vec3(-0.5, 0.62, 0.55);
#ifdef FLAT_FIGURE
  vec3 toEye = normalize(vEyePosition.xyz - vPositionW);
  key = vec3(toEye.x, 0.0, toEye.z) * 0.75 + vec3(-toEye.z, 0.0, toEye.x) * 0.5 + vec3(0.0, 0.62, 0.0);
#endif
  float away = smoothstep(0.55, -0.45, dot(face, normalize(key)));
  float shade = numLights < 0.5 ? 0.0 : clamp((1.0 - aggShadow) * numLights / 0.7, 0.0, 1.0) * smoothstep(0.0, 0.3, dot(face, normalize(toneSun)));
  vec3 lit = ink * vec3(1.12, 0.97, 0.92);
  vec3 dim = ink * vec3(0.4, 0.36, 0.56) + vec3(0.004, 0.003, 0.012);
  vec3 tone = mix(lit, dim, max(away, shade)) * toneLight;
  // Lamps, neon and screens shine through any shade.
  tone = max(tone, glow);
  float haze = smoothstep(30.0, 170.0, length(vEyePosition.xyz - vPositionW)) * 0.45;
#ifdef FOG
  haze = max(haze, 1.0 - CalcFogFactor());
  tone = mix(tone, pow(vFogColor, vec3(2.2)), haze);
#else
  tone = mix(tone, vec3(0.93, 0.46, 0.23) * toneLight, haze);
#endif
  tone = pow(clamp(tone, 0.0, 1.0), vec3(1.0 / 2.2));
#ifdef FLAT_BAKED
  finalColor.rgb = tone;
#else
  color.rgb = tone;
#endif
}
#endif`,
    }
  }
}

/** Every material made from now on takes the flat light, in every scene. */
export function flatWorld() {
  RegisterMaterialPlugin('FlatTone', (material) => (
    // Shaders written for one surface are told apart by their class: they have no diffuse light to replace.
    /^(StandardMaterial|PBRMaterial)$/.test(material.getClassName()) ? new FlatTone(material, {}) : null
  ))
}

export function attachFlatTone<T extends Material>(material: T, look: Look = {}): T {
  const had = material.pluginManager?.getPlugin<FlatTone>('FlatTone')
  if (had) {
    if (JSON.stringify(had.look) === JSON.stringify(look)) return material
    had.look = look
    had.markAllDefinesAsDirty()
  } else new FlatTone(material, look)
  return material
}

export function flatTone(scene: Scene, name: string, look: Look = {}) {
  const material = new StandardMaterial(name, scene)
  material.diffuseColor = Color3.White()
  material.specularColor = Color3.Black()
  return attachFlatTone(material, look)
}

// A drawn sprig: a few pointed leaves around a middle.
function sprig(scene: Scene) {
  const texture = new DynamicTexture('leaf sprig', { width: 256, height: 256 }, scene, true)
  const ctx = texture.getContext() as unknown as CanvasRenderingContext2D
  ctx.clearRect(0, 0, 256, 256)
  ctx.fillStyle = '#fff'
  for (let i = 0; i < 11; i++) {
    const length = i % 2 ? 118 : 92
    ctx.save()
    ctx.translate(128, 128)
    ctx.rotate(i / 11 * Math.PI * 2 + (i % 3) * 0.2)
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.quadraticCurveTo(length * 0.55, -36, length, 0)
    ctx.quadraticCurveTo(length * 0.55, 36, 0, 0)
    ctx.fill()
    ctx.restore()
  }
  texture.hasAlpha = true
  texture.update()
  return texture
}

const shared = new WeakMap<Scene, Map<string, Material>>()
function propMaterial(scene: Scene, name: string) {
  const made = shared.get(scene) ?? new Map<string, Material>()
  shared.set(scene, made)
  const had = made.get(name)
  if (had) return had
  const leaves = name === 'flat_leaves'
  const material = flatTone(scene, name, leaves ? { linear: true, cards: true, sway: 0.3 } : { linear: true })
  material.backFaceCulling = false
  if (leaves) {
    material.diffuseTexture = sprig(scene)
    material.alphaCutOff = 0.4
  }
  made.set(name, material)
  return material
}

/** Gives the authored flat props their light. Other models, and glowing lantern cores, stay as they are. */
export function paintFlatProps(scene: Scene, meshes: readonly Pick<Mesh, 'material' | 'hasVertexAlpha'>[]) {
  for (const mesh of meshes) {
    const name = mesh.material?.name
    if (name !== 'flat' && name !== 'flat_leaves') continue
    mesh.material = propMaterial(scene, name)
    mesh.hasVertexAlpha = false
  }
}
