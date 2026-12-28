import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import type { AssetContainer } from '@babylonjs/core/assetContainer'
import type { Scene } from '@babylonjs/core/scene'

export function embeddedCharacter(encoded?: string) {
  let bytes: Promise<Uint8Array> | undefined
  async function decode() {
    if (!encoded) throw new Error('Run scripts/prepare-zinnia.py with the licensed ZIP')
    const compressed = Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0))
    const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))
    return new Uint8Array(await new Response(stream).arrayBuffer())
  }

  return async (scene: Scene) => {
    const data = await (bytes ??= decode())
    if (scene.isDisposed) throw new Error('Scene closed')
    // The glTF loader stays off the court/lobby load path until a licensed
    // character model is actually requested.
    const [{ GLTFLoaderAnimationStartMode }] = await Promise.all([
      import('@babylonjs/loaders/glTF/glTFFileLoader'),
      import('@babylonjs/loaders/glTF/2.0/glTFLoader'),
    ])
    const body = await LoadAssetContainerAsync(data, scene, {
      pluginExtension: '.glb',
      pluginOptions: { gltf: { animationStartMode: GLTFLoaderAnimationStartMode.NONE } },
    })
    if (!scene.isDisposed) return body
    body.dispose()
    throw new Error('Scene closed')
  }
}

export function characterMeshes(body: AssetContainer, scene: Scene) {
  body.addAllToScene()
  for (const mesh of body.meshes) {
    const source = mesh.material as PBRMaterial | null
    if (!source?.albedoTexture) continue
    const material = new StandardMaterial(source.name, scene)
    material.diffuseTexture = source.albedoTexture
    material.specularColor = Color3.Black()
    mesh.material = material
  }
}
