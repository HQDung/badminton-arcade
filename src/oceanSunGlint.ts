import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer'
import { sunsetPosition } from './sunsetSky'

export class OceanSunGlint extends MaterialPluginBase {
  strength = 1

  constructor(material: StandardMaterial) {
    super(material, 'OceanSunGlint', 200)
    this._enable(true)
  }

  getUniforms() {
    return {
      ubo: [
        { name: 'oceanSunPosition', size: 3, type: 'vec3' },
        { name: 'oceanSunStrength', size: 1, type: 'float' },
      ],
      fragment: 'uniform vec3 oceanSunPosition;\nuniform float oceanSunStrength;',
    }
  }

  bindForSubMesh(uniforms: UniformBuffer) {
    uniforms.updateFloat3('oceanSunPosition', sunsetPosition.x, sunsetPosition.y, sunsetPosition.z)
    uniforms.updateFloat('oceanSunStrength', this.strength)
  }

  getCustomCode(shaderType: string) {
    if (shaderType !== 'fragment') return null
    return {
      CUSTOM_FRAGMENT_BEFORE_FOG: `
{
  // Compare the view ray to the reflection of the same sun used in the sky.
  vec3 sunRay = reflect(normalize(vPositionW - oceanSunPosition), vec3(0.0, 1.0, 0.0));
  vec3 across = normalize(vec3(sunRay.z, 0.0, -sunRay.x));
  float width = abs(dot(viewDirectionW, across));
  float height = abs(viewDirectionW.y - sunRay.y);
  float glint = (1.0 - smoothstep(0.025, 0.105, width)) * (1.0 - smoothstep(0.015, 0.16, height));
  glint *= smoothstep(0.96, 0.985, dot(sunRay, viewDirectionW));
  // Pick up the moving crests from the existing pixel-art water texture.
  float crest = smoothstep(0.11, 0.31, baseColor.r);
  color.rgb += vec3(1.0, 0.59, 0.25) * glint * (0.12 + 0.7 * crest) * oceanSunStrength;
}`,
    }
  }
}
