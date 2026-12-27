import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'

// World coordinates keep the rubber and lighting continuous across GLB batches.
export class CourtFinish extends MaterialPluginBase {
  constructor(material: StandardMaterial) {
    super(material, 'CourtFinish', 220)
    this._enable(true)
  }

  getCustomCode(stage: string): Record<string, string> | null {
    if (stage !== 'fragment') return null
    return {
      CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR: `
        vec2 court = vPositionW.xz;
        float edge = smoothstep(2.15, 3.05, abs(court.x));
        float pool = 1.0 - smoothstep(0.1, 1.15, length(court * vec2(0.29, 0.13)));
        vec2 grain = floor(court * 52.0);
        float detail = 1.0 - smoothstep(0.012, 0.044, length(fwidth(court)));
        float fleck = fract(52.982 * fract(dot(grain, vec2(0.06711, 0.00584)))) - 0.5;
        color.rgb *= 0.92 + 0.14 * pool - 0.10 * edge + 0.055 * detail * fleck;
        // Project the tape and mesh towards the near baseline with a soft penumbra.
        float wear = length((abs(court) - vec2(1.85,4.65)) * vec2(1.6,0.85));
        color.rgb += vec3(0.026,0.021,0.012) * (1.0 - smoothstep(0.1,1.6,wear)) * (0.7 + fleck * detail);
        float netShade = smoothstep(0.78, 1.03, court.y) * (1.0 - smoothstep(1.66, 1.90, court.y));
        color.rgb *= 1.0 - 0.065 * netShade - 0.065 * (1.0 - smoothstep(0.0, 0.09, abs(court.y - 1.77)));
        float sheen = 1.0 - smoothstep(0.0, 1.4, abs(court.x + 0.55 - court.y * 0.24));
        color.rgb += vec3(0.063, 0.041, 0.023) * sheen * smoothstep(-1.0, 5.0, -court.y);`,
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

export class NetWeave extends MaterialPluginBase {
  constructor(material: StandardMaterial) {
    super(material, 'NetWeave', 200)
    this._enable(true)
  }

  getCustomCode(stage: string): Record<string, string> | null {
    if (stage !== 'fragment') return null
    return {
      CUSTOM_FRAGMENT_BEFORE_FOG: `
        vec2 localNet = vPositionW.xy + vec2(3.045, -0.79);
        vec2 cell = localNet / 0.018;
        vec2 footprint = max(fwidth(cell), vec2(0.001));
        // Blend unresolved 2 mm cords into their average coverage before they alias.
        vec2 resolved = 1.0 - smoothstep(vec2(0.25), vec2(0.75), footprint);
        vec2 distanceToCord = abs(fract(cell + 0.5) - 0.5);
        vec2 cord = clamp((0.05556 - distanceToCord) / footprint + 0.5, 0.0, 1.0);
        vec2 coverage = mix(vec2(0.111), cord, resolved);
        float weave = 1.0 - (1.0 - coverage.x) * (1.0 - coverage.y);
        float hem = min(localNet.y, 3.045 - abs(vPositionW.x));
        float blur = max(fwidth(hem), 0.001);
        color.a = mix(0.82, weave, smoothstep(0.022 - blur, 0.022 + blur, hem));`,
    }
  }
}
