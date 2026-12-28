import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader'
import type { Scene } from '@babylonjs/core/scene'
import '@babylonjs/loaders/glTF/2.0/glTFLoader'
import '@babylonjs/loaders/glTF/2.0/Extensions/KHR_mesh_quantization'

// A phone on a weak signal drops requests; a model asked for once would stay blocks for good.
export const retryMs = [500, 1500]
export async function fetchAgain(url: string, signal?: AbortSignal): Promise<Response> {
  for (let tries = 0; ; tries++) {
    const wait = retryMs[tries]
    try {
      const response = await fetch(url, signal ? { signal } : undefined)
      if (wait === undefined || response.status < 500 && response.status !== 429) return response
    } catch (error) {
      if (wait === undefined || signal?.aborted) throw error
    }
    await new Promise((resolve) => setTimeout(resolve, wait))
  }
}

// Assets ship gzipped so the download is small on any host; a server that already decodes them is handled too.
export async function fetchGlb(url: string, signal?: AbortSignal) {
  const response = await fetchAgain(url, signal)
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`)
  const bytes = new Uint8Array(await response.arrayBuffer())
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

export async function loadGlb(scene: Scene, url: string, signal?: AbortSignal, bytes?: Uint8Array) {
  return LoadAssetContainerAsync(bytes ?? await fetchGlb(url, signal), scene, { pluginExtension: '.glb' })
}
