import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import type { Scene } from '@babylonjs/core/scene'

/** Soft light from the whole sky, one warm sun and a faint glow at the edges. Colours are linear; vertex alpha holds the creases. */
class SmoothTone extends MaterialPluginBase {
  private readonly sun: DirectionalLight | undefined
  private readonly sky: HemisphericLight | undefined

  constructor(material: StandardMaterial, scene: Scene) {
    super(material, 'SmoothTone', 200)
    this.sun = scene.lights.find((light): light is DirectionalLight => light instanceof DirectionalLight)
    this.sky = this.sun && scene.lights.find((light): light is HemisphericLight => light instanceof HemisphericLight)
    this._enable(true)
  }

  getClassName() { return 'SmoothTone' }

  getUniforms() {
    return { ubo: [{ name: 'toneLight', size: 3, type: 'vec3' }] }
  }

  // Evening, night and the cemetery's gloom dim the figure with everything around it.
  bindForSubMesh(buffer: UniformBuffer) {
    const { sun, sky } = this
    if (!sun || !sky) buffer.updateFloat3('toneLight', 1, 1, 1)
    else buffer.updateFloat3('toneLight',
      Math.min(1, (sun.diffuse.r * sun.intensity + sky.diffuse.r * sky.intensity) / 1.79),
      Math.min(1, (sun.diffuse.g * sun.intensity + sky.diffuse.g * sky.intensity) / 1.38),
      Math.min(1, (sun.diffuse.b * sun.intensity + sky.diffuse.b * sky.intensity) / 1.1))
  }

  getCustomCode(stage: string) {
    if (stage !== 'fragment') return null
    return {
      CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR: `
{
  vec3 ink = vDiffuseColor.rgb * baseColor.rgb;
  float crease = 1.0;
#ifdef VERTEXCOLOR
  crease = vColor.a;
#endif
  float up = normalW.y;
  vec3 sky = up > 0.0 ? mix(vec3(0.56, 0.46, 0.40), vec3(0.44, 0.44, 0.58), up) : mix(vec3(0.56, 0.46, 0.40), vec3(0.34, 0.27, 0.29), -up);
  float facing = dot(normalW, normalize(vec3(-0.42, 0.72, -0.62)));
  float sunny = smoothstep(-0.35, 1.0, facing) * (1.0 - (1.0 - aggShadow) * numLights * 0.88);
  float rim = max(0.0, dot(normalW, normalize(vec3(0.5, 0.35, 0.8))));
  vec3 view = normalize(vEyePosition.xyz - vPositionW);
  float edge = pow(1.0 - clamp(dot(normalW, view), 0.0, 1.0), 3.0);
  vec3 tone = ink * (sky * crease + vec3(0.86, 0.68, 0.54) * sunny * mix(1.0, crease, 0.5) + vec3(0.34, 0.12, 0.08) * rim);
  tone += mix(ink, vec3(1.0), 0.35) * edge * 0.16 * crease;
  tone *= toneLight;
  color.rgb = pow(clamp(tone, 0.0, 1.0), vec3(1.0 / 2.2));
}`,
    }
  }
}

export function smoothTone(scene: Scene, name: string) {
  const material = new StandardMaterial(name, scene)
  material.diffuseColor = Color3.White()
  material.specularColor = Color3.Black()
  new SmoothTone(material, scene)
  return material
}
