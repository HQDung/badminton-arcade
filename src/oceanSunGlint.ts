import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer'
import { sunsetPosition } from './sunsetSky'

export type ShoreBounds = readonly [x: number, z: number, halfWidth: number, halfDepth: number]

export class OceanSunGlint extends MaterialPluginBase {
  strength = 1
  time = 0
  racePalette = 0
  beaconX = 0
  beaconZ = 0

  constructor(material: StandardMaterial, private readonly shore?: readonly [ShoreBounds, ShoreBounds, ShoreBounds],
    private readonly dockX = 0) {
    super(material, 'OceanSunGlint', 200)
    this._enable(true)
  }

  getUniforms() {
    return {
      ubo: [
        { name: 'oceanSunPosition', size: 3, type: 'vec3' },
        { name: 'oceanConditions', size: 3, type: 'vec3' },
        { name: 'oceanRace', size: 3, type: 'vec3' },
        { name: 'oceanIsland', size: 4, type: 'vec4' },
        { name: 'oceanWestBank', size: 4, type: 'vec4' },
        { name: 'oceanEastBank', size: 4, type: 'vec4' },
      ],
      fragment: `
uniform vec3 oceanSunPosition;
uniform vec3 oceanConditions;
uniform vec3 oceanRace;
uniform vec4 oceanIsland;
uniform vec4 oceanWestBank;
uniform vec4 oceanEastBank;`,
    }
  }

  bindForSubMesh(uniforms: UniformBuffer) {
    uniforms.updateFloat3('oceanSunPosition', sunsetPosition.x, sunsetPosition.y, sunsetPosition.z)
    uniforms.updateFloat3('oceanConditions', this.strength, this.time, this.dockX)
    uniforms.updateFloat3('oceanRace', this.racePalette, this.beaconX, this.beaconZ)
    if (!this.shore) return
    const island = this.shore[0]
    const west = this.shore[1]
    const east = this.shore[2]
    uniforms.updateFloat4('oceanIsland', island[0], island[1], island[2], island[3])
    uniforms.updateFloat4('oceanWestBank', west[0], west[1], west[2], west[3])
    uniforms.updateFloat4('oceanEastBank', east[0], east[1], east[2], east[3])
  }

  getCustomCode(shaderType: string) {
    if (shaderType !== 'fragment') return null
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: `
float oceanEdgeDistance(vec2 point, vec4 bounds) {
  vec2 edge = abs(point - bounds.xy) - bounds.zw;
  return max(edge.x, edge.y);
}`,
      CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `
  vec2 oceanXZ = vPositionW.xz;
  // The water bends its own lines, so that crests are drawn-out curves.
  vec2 oceanFlow = oceanXZ + 0.55 * vec2(sin(oceanXZ.y * 0.83 + oceanConditions.y * 0.35), sin(oceanXZ.x * 0.61 - oceanConditions.y * 0.27));
  float oceanFootprint = max(length(dFdx(oceanXZ)), length(dFdy(oceanXZ)));
  float oceanNear = 1.0 - smoothstep(20.0, 105.0, distance(vEyePosition.xyz, vPositionW));
  float oceanDetail = oceanNear * (1.0 - smoothstep(0.14, 0.60, oceanFootprint));
  float oceanTime = oceanConditions.y;
  float oceanCross = sin(dot(oceanFlow, vec2(-1.9, 2.8)) - oceanTime * 1.6);
  float oceanRoll = sin(dot(oceanFlow, vec2(1.1, 4.3)) + oceanTime * 2.1 + 0.65 * oceanCross);
  float oceanCrest = smoothstep(0.90, 0.955, oceanRoll + 0.05 * oceanCross) * smoothstep(-0.1, 0.35, oceanCross);
  float oceanChop = smoothstep(0.93, 0.975, oceanCross) * (0.55 - 0.45 * oceanRoll);
  float oceanSwell = sin(dot(oceanXZ, vec2(0.31, 0.52)) + oceanTime * 0.7);
  float oceanSwellDetail = oceanNear * (1.0 - smoothstep(0.60, 1.80, oceanFootprint));
  if (oceanRace.x > 0.5) {
    vec3 raceSea = oceanRace.x < 1.5
      ? vec3(0.06, 0.11, 0.19)
      : oceanRace.x < 2.5
        ? vec3(0.17, 0.24, 0.35)
        : vec3(0.16, 0.42, 0.49);
    float broadRipple = sin(oceanXZ.y * 0.55 + oceanXZ.x * 0.18 + oceanTime * 0.45);
    baseColor.rgb = mix(raceSea, baseColor.rgb, 0.22);
    baseColor.rgb += (oceanRace.x > 2.5 ? vec3(0.025, 0.045, 0.050) : vec3(0.010, 0.018, 0.028)) * broadRipple * oceanNear;
    normalW = vec3(0.0, 1.0, 0.0);
  } else {
    baseColor.rgb = mix(vec3(0.09, 0.24, 0.36), baseColor.rgb, 0.62 * oceanDetail);
    // Keep broad color bands after the crests are too small to resolve.
    baseColor.rgb += vec3(0.012, 0.028, 0.042) * oceanSwell * oceanSwellDetail * (1.0 - oceanDetail);
    baseColor.rgb += vec3(0.12, 0.26, 0.34) * (0.82 * oceanCrest + 0.52 * oceanChop) * oceanDetail;
    normalW = normalize(mix(vec3(0.0, 1.0, 0.0), normalW, oceanDetail));
  }`,
      CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR: `
if (oceanRace.x > 0.5) {
  // Let the painted horizon show through before the finite water mesh ends.
  color.a *= 1.0 - smoothstep(115.0, 210.0, distance(vEyePosition.xyz, vPositionW));
}`,
      CUSTOM_FRAGMENT_BEFORE_FOG: `
if (oceanRace.x > 0.5) {
  float raceDist = distance(vEyePosition.xyz, vPositionW);
  float raceHaze = smoothstep(26.0, 120.0, raceDist);
  vec3 raceHorizon = oceanRace.x < 1.5
    ? vec3(0.11, 0.19, 0.31)
    : oceanRace.x < 2.5
      ? vec3(0.66, 0.45, 0.48)
      : vec3(0.54, 0.72, 0.77);
  color.rgb = mix(color.rgb, raceHorizon, raceHaze * (oceanRace.x < 2.5 ? 0.44 : 0.38));
  float raceEdgeFade = 1.0;
  ${this.shore ? `
  float raceShore = min(oceanEdgeDistance(oceanXZ, oceanIsland),
    min(oceanEdgeDistance(oceanXZ, oceanWestBank), oceanEdgeDistance(oceanXZ, oceanEastBank)));
  raceEdgeFade = smoothstep(0.6, 2.8, raceShore);` : ''}
  vec2 eyeToPt = oceanXZ - vEyePosition.xz;
  float eyeLen = max(length(eyeToPt), 0.001);
  vec2 viewDir2 = eyeToPt / eyeLen;
  // Staggered short horizontal dashes that stay calm across frames.
  float dashBand = sin(oceanXZ.y * 2.1 + sin(oceanXZ.x * 0.45) * 1.4 - oceanTime * 0.32);
  float dashBreak = sin(oceanXZ.x * 1.35 + floor(oceanXZ.y * 0.85) * 1.9 + oceanTime * 0.18);
  float dashMask = smoothstep(0.55, 0.88, dashBand) * smoothstep(0.15, 0.65, dashBreak) * raceEdgeFade * oceanNear;
  if (oceanRace.x < 1.5) {
    // Lantern Night: amber streak toward the coastal beacon + soft silver moon streak.
    vec2 toBeacon = oceanRace.yz - vEyePosition.xz;
    float bLen = max(length(toBeacon), 0.001);
    vec2 bDir = toBeacon / bLen;
    float bAcross = abs(dot(viewDir2, vec2(-bDir.y, bDir.x)));
    float bSpread = mix(0.025, 0.10, smoothstep(8.0, 75.0, raceDist));
    float bCol = (1.0 - smoothstep(bSpread * 0.35, bSpread, bAcross)) * step(0.0, dot(viewDir2, bDir));
    color.rgb += vec3(0.95, 0.64, 0.30) * bCol * dashMask * 0.55;
    vec2 moonDir = normalize(vec2(0.42, 0.91));
    float mAcross = abs(dot(viewDir2, vec2(-moonDir.y, moonDir.x)));
    float mCol = (1.0 - smoothstep(0.02, 0.09, mAcross)) * step(0.0, dot(viewDir2, moonDir));
    color.rgb += vec3(0.62, 0.72, 0.84) * mCol * dashMask * 0.32;
  } else if (oceanRace.x < 2.5) {
    // Dawn: soft sparse peach-silver streak toward the horizon.
    vec2 dawnDir = normalize(vec2(0.32, 0.95));
    float dAcross = abs(dot(viewDir2, vec2(-dawnDir.y, dawnDir.x)));
    float dCol = (1.0 - smoothstep(0.03, 0.12, dAcross)) * step(0.0, dot(viewDir2, dawnDir));
    color.rgb += vec3(0.88, 0.66, 0.62) * dCol * dashMask * 0.28;
  } else {
    // Sea Breeze: wide low-contrast horizontal ripples.
    float sbRipple = smoothstep(0.65, 0.92, sin(oceanXZ.y * 1.4 + sin(oceanXZ.x * 0.3) * 1.2 - oceanTime * 0.24)) * raceEdgeFade * oceanNear;
    color.rgb += vec3(0.70, 0.86, 0.88) * sbRipple * 0.12;
  }
} else {
  // The sky sun and both wave directions drive the glint, even without the mirror.
  vec3 waveNormal = normalize(vec3(0.027 * oceanCross * oceanDetail, 1.0, 0.033 * oceanRoll * oceanDetail));
  vec3 sunRay = reflect(normalize(vPositionW - oceanSunPosition), waveNormal);
  vec3 across = normalize(vec3(sunRay.z, 0.0, -sunRay.x));
  float width = abs(dot(viewDirectionW, across));
  float height = abs(viewDirectionW.y - sunRay.y);
  float glint = (1.0 - smoothstep(0.025, 0.14, width)) * (1.0 - smoothstep(0.03, 0.21, height));
  glint *= smoothstep(0.955, 0.99, dot(sunRay, viewDirectionW));
  color.rgb += vec3(1.0, 0.59, 0.25) * glint * (0.30 + oceanDetail * (0.83 * oceanCrest + 0.35 * oceanChop)) * oceanConditions.x;

  ${this.shore ? `
  // Broad reflected sky under the crests, also visible with mirrors disabled.
  float haze = smoothstep(28.0, 96.0, distance(vEyePosition.xyz, vPositionW));
  vec3 skyWash = mix(vec3(0.13, 0.19, 0.34), vec3(1.0, 0.60, 0.42), oceanConditions.x);
  color.rgb = mix(color.rgb, skyWash, haze * 0.48);
  float shore = min(oceanEdgeDistance(oceanXZ, oceanIsland),
    min(oceanEdgeDistance(oceanXZ, oceanWestBank), oceanEdgeDistance(oceanXZ, oceanEastBank)));
  vec3 foamColor = mix(vec3(0.29, 0.43, 0.56), vec3(0.83, 0.94, 0.96), oceanConditions.x);
  if (shore >= 0.0 && shore < 4.5) {
    // One crest travels inward, then the wash widens at impact and fades at the wall.
    // Sixteen cycles fit the existing oceanTime wrap without a phase jump.
    float phase = fract(oceanTime * (0.8 / 3.14159265));
    float crestDistance = 3.8 - 5.3 * phase;
    float crestWidth = 0.26 + 0.08 * oceanCross;
    float crest = (1.0 - smoothstep(0.10, crestWidth, abs(shore - crestDistance)))
      * smoothstep(0.0, 0.12, phase) * (1.0 - smoothstep(0.64, 0.80, phase));
    float wash = smoothstep(0.61, 0.75, phase) * (1.0 - smoothstep(0.77, 0.99, phase));
    float foamWidth = max(0.26, mix(0.20, 1.60, wash) + 0.10 * oceanRoll);
    float foam = wash * (1.0 - smoothstep(0.25, foamWidth, shore));
    float surfDetail = oceanNear * (1.0 - smoothstep(0.20, 0.70, oceanFootprint));
    color.rgb = mix(color.rgb, foamColor, (0.68 * crest + 0.85 * foam) * surfDetail);
  }

  // Broken rings around the pier pilings.
  vec2 pile = vec2(oceanXZ.x < -28.0 ? -30.65 : -25.45,
    30.2 + 4.65 * clamp(floor((oceanXZ.y - 30.2) / 4.65 + 0.5), -1.0, 1.0));
  float pierEdge = length(oceanFlow - pile) - 0.24;
  float edge = pierEdge;
  if (edge > 0.0 && edge < 1.8) {
    float ripple = sin(8.0 * edge - 2.4 * oceanTime + oceanCross);
    float bubbles = smoothstep(0.3, 0.95, ripple) * (1.0 - smoothstep(0.0, 1.8, edge));
    color.rgb = mix(color.rgb, foamColor, bubbles * oceanNear * (0.45 + 0.33 * oceanChop));
  }

  float postZ = 31.0 + 3.4 * clamp(floor((oceanFlow.y - 31.0) / 3.4 + 0.5), -1.0, 1.0);
  float postEdge = max(abs(oceanFlow.x - oceanConditions.z), abs(oceanFlow.y - postZ)) - 0.18;
  if (postEdge >= 0.0 && postEdge < 1.0) {
    float wash = 0.20 * oceanRoll + 0.13 * oceanCross;
    float foam = (1.0 - smoothstep(0.31, 0.61, postEdge - wash)) * (0.54 + 0.38 * oceanChop);
    color.rgb = mix(color.rgb, foamColor, foam * oceanDetail);
  }` : `
  float horizon = smoothstep(20.0, 78.0, distance(vEyePosition.xyz, vPositionW));
  vec3 skyTint = mix(vec3(0.15, 0.22, 0.38), vec3(0.96, 0.53, 0.38), oceanConditions.x);
  color.rgb = mix(color.rgb, skyTint, horizon * 0.46);
  color.rgb += vec3(0.98, 0.58, 0.24) * horizon * (1.0 - smoothstep(0.0, 0.19, width))
    * (0.27 + 0.09 * oceanSwell) * oceanConditions.x;`}
}`,
    }
  }
}
