import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'

// World coordinates keep the rubber, painted bands and lighting continuous across GLB batches.
export class CourtFinish extends MaterialPluginBase {
  constructor(material: StandardMaterial) {
    super(material, 'CourtFinish', 200)
    this._enable(true)
  }

  getCustomCode(stage: string): Record<string, string> | null {
    if (stage !== 'fragment') return null
    return {
      CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `
        vec2 court = vPositionW.xz;
        float stripe = step(0.5, fract(court.y / 3.35));
        float edge = smoothstep(2.15, 3.05, abs(court.x));
        float pool = 1.0 - smoothstep(0.1, 1.15, length(court * vec2(0.29, 0.13)));
        vec2 grain = floor(court * 52.0);
        float detail = 1.0 - smoothstep(0.012, 0.044, length(fwidth(court)));
        float fleck = fract(52.982 * fract(dot(grain, vec2(0.06711, 0.00584)))) - 0.5;
        baseColor.rgb *= 0.86 + 0.064 * stripe + 0.22 * pool - 0.17 * edge + 0.12 * detail * fleck;
        // Project the tape and mesh towards the near baseline with a soft penumbra.
        float wear = length((abs(court) - vec2(1.85,4.65)) * vec2(1.6,0.85));
        baseColor.rgb += vec3(0.026,0.021,0.012) * (1.0 - smoothstep(0.1,1.6,wear)) * (0.7 + fleck * detail);
        float netShade = smoothstep(0.78, 1.03, court.y) * (1.0 - smoothstep(1.66, 1.90, court.y));
        baseColor.rgb *= 1.0 - 0.105 * netShade - 0.11 * (1.0 - smoothstep(0.0, 0.09, abs(court.y - 1.77)));`,
      CUSTOM_FRAGMENT_BEFORE_FOG: `
        float sheen = 1.0 - smoothstep(0.0, 1.4, abs(court.x + 0.55 - court.y * 0.24));
        color.rgb += vec3(0.15, 0.092, 0.036) * sheen * smoothstep(-1.0, 5.0, -court.y);`,
    }
  }
}

class ContactFade extends MaterialPluginBase {
  constructor(material: StandardMaterial) {
    super(material, 'ContactFade', 200)
    this._enable(true)
  }

  getCustomCode(stage: string): Record<string, string> | null {
    if (stage === 'vertex') return {
      CUSTOM_VERTEX_DEFINITIONS: 'varying vec2 contactUV;',
      CUSTOM_VERTEX_MAIN_BEGIN: 'contactUV = position.xz;',
    }
    if (stage !== 'fragment') return null
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: 'varying vec2 contactUV;',
      CUSTOM_FRAGMENT_BEFORE_FOG: 'color.a *= 1.0 - smoothstep(0.19, 0.5, length(contactUV));',
    }
  }
}

export function contactShadow(material: StandardMaterial, width: number, depth: number, z = 0) {
  material.disableLighting = true
  material.disableDepthWrite = true
  material.emissiveColor.copyFrom(material.diffuseColor)
  if (!material.pluginManager?.getPlugin('ContactFade')) new ContactFade(material)
  const mesh = CreateGround(material.name, { width: 1, height: 1 }, material.getScene())
  mesh.material = material
  mesh.position.set(0, 0.012, z)
  mesh.scaling.set(width, 1, depth)
  mesh.isPickable = false
  return mesh
}
