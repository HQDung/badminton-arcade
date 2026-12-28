import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase'
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer'
import type { Material } from '@babylonjs/core/Materials/material'
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture'
import type { Scene } from '@babylonjs/core/scene'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine'
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh'
import type { MaterialDefines } from '@babylonjs/core/Materials/materialDefines'
import { fxUniforms } from './shaderFx.hot'

// Minecraft-style full-block texturing for the vertex-coloured walkway blocks.
// Pattern id rides in UV2.u per vertex; fragment box-projects world position onto the atlas.
export class BlockMaterialPlugin extends MaterialPluginBase {
  private readonly atlas: BaseTexture

  constructor(material: Material, atlas: BaseTexture) {
    super(material, 'BlockFx', 200)
    this.atlas = atlas
    this._enable(true)
  }

  getClassName() {
    return 'BlockMaterialPlugin'
  }

  getUniforms() {
    return {
      ubo: [
        { name: 'blockTime', size: 1, type: 'float' },
        { name: 'blockWave', size: 1, type: 'float' },
      ],
      vertex: 'uniform float blockTime;\nuniform float blockWave;',
    }
  }

  getAttributes(attributes: string[]) {
    if (!attributes.includes('uv2')) attributes.push('uv2')
  }

  getSamplers(samplers: string[]) {
    samplers.push('blockAtlas')
  }

  bindForSubMesh(uniformBuffer: UniformBuffer, _scene: Scene, _engine: AbstractEngine, _subMesh: SubMesh) {
    uniformBuffer.updateFloat('blockTime', fxUniforms.time)
    uniformBuffer.updateFloat('blockWave', fxUniforms.wave)
    uniformBuffer.setTexture('blockAtlas', this.atlas)
  }

  getCustomCode(shaderType: string): { [pointName: string]: string } {
    if (shaderType === 'vertex') {
      return {
        CUSTOM_VERTEX_DEFINITIONS: `
#ifndef UV2
attribute vec2 uv2;
#endif
varying float vBlockPattern;
varying vec3 vBlockWorldPos;`,
        CUSTOM_VERTEX_UPDATE_WORLDPOS: `
vBlockPattern = uv2.x;
vBlockWorldPos = worldPos.xyz;
// UV2.y weights the free ends of pennants. The attachment stays on the cord.
if (blockWave > 0.5 && uv2.y > 0.0) {
  float breeze = sin(blockTime * 3.4 + worldPos.x * 1.6);
  worldPos.z += uv2.y * (0.045 + breeze * 0.063);
  worldPos.y += uv2.y * 0.024 * breeze * breeze;
}
// Negative weights identify gull and butterfly wings in merged local coordinates.
if (blockWave > 0.5 && uv2.y < 0.0) {
  float phase = blockTime * (uv2.y < -1.5 ? 24.0 : 9.0) + finalWorld[3].x * 0.24;
  float span = max(0.0, abs(position.x) - (uv2.y < -1.5 ? 0.01 : 0.08));
  worldPos.y += span * (0.18 + 0.57 * sin(phase));
}
if (blockWave > 0.5 && uv2.x > 3.5 && uv2.x < 4.5) {
  float leafPhase = worldPos.x * 0.8 + worldPos.z * 0.6;
  worldPos.x += 0.035 * sin(blockTime * 1.7 + leafPhase) + 0.012 * sin(blockTime * 3.1 + leafPhase * 1.7);
  worldPos.z += 0.028 * cos(blockTime * 1.5 + leafPhase * 1.3);
}`,
      }
    }
    return {
      // Declared with the custom code, not in getUniforms().fragment: that declaration
      // never reached the compiled StandardMaterial shader and the effect failed with
      // "'blockAtlas' : undeclared identifier", leaving the material never ready.
      CUSTOM_FRAGMENT_DEFINITIONS: `
uniform sampler2D blockAtlas;
varying float vBlockPattern;
varying vec3 vBlockWorldPos;`,
      CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `
{
  vec3 blockN = abs(normalize(vNormalW));
  vec2 blockPlane;
  if (blockN.y >= blockN.x && blockN.y >= blockN.z) blockPlane = vBlockWorldPos.xz;
  else if (blockN.x >= blockN.z) blockPlane = vBlockWorldPos.zy;
  else blockPlane = vBlockWorldPos.xy;
  vec2 blockTile = fract(blockPlane * 2.0);
  vec2 blockAtlasUV = vec2((max(0.0, vBlockPattern) + blockTile.x) / 8.0, blockTile.y);
  float blockTex = texture2D(blockAtlas, blockAtlasUV).r;
  float blockDist = length(vEyePosition.xyz - vBlockWorldPos);
  float blockFade = smoothstep(30.0, 60.0, blockDist);
  blockTex = mix(blockTex, 1.0, blockFade);
  // One flat colour per block, a touch lighter or darker where the pattern was.
  baseColor.rgb *= 0.985 + 0.03 * blockTex;
  if (vBlockPattern < 0.0) baseColor.rgb *= 1.0 - 0.58 * smoothstep(16.0, 50.0, blockDist);
}`,
    }
  }

  prepareDefinesBeforeAttributes(_defines: MaterialDefines, _scene: Scene, _mesh: AbstractMesh) {
    // Pattern ids live in UV2; nothing to toggle — the wave is uniform-driven.
  }
}

export function attachBlockMaterial(material: Material, atlas: BaseTexture) {
  return new BlockMaterialPlugin(material, atlas)
}
