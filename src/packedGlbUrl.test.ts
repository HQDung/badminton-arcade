import { gzipSync } from 'node:zlib'
import { afterEach, expect, it, vi } from 'vitest'
import { fetchGlb } from './loadGlb'
import { chooseGlbUrl } from './packedGlbUrl'

afterEach(() => vi.unstubAllGlobals())

it('uses the original model when streaming decompression is unavailable', () => {
  vi.stubGlobal('DecompressionStream', undefined)
  expect(chooseGlbUrl('/original.glb', '/packed.glb.gz')).toBe('/original.glb')
  vi.stubGlobal('DecompressionStream', class {})
  expect(chooseGlbUrl('/original.glb', '/packed.glb.gz')).toBe('/packed.glb.gz')
})

it('loads both gzipped and server-decoded model bytes unchanged', async () => {
  const original = new Uint8Array([0x67, 0x6c, 0x54, 0x46, 1, 2, 3])
  const compressed = gzipSync(original)
  const fetch = vi.fn().mockResolvedValueOnce(new Response(compressed)).mockResolvedValueOnce(new Response(original))
  vi.stubGlobal('fetch', fetch)
  expect(await fetchGlb('/packed.glb.gz')).toEqual(original)
  expect(await fetchGlb('/decoded.glb.gz')).toEqual(original)
})

it('reports missing or corrupt downloads to the existing model fallback', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response('', { status: 404 }))
    .mockResolvedValueOnce(new Response(new Uint8Array([0x1f, 0x8b, 0]))))
  await expect(fetchGlb('/missing.glb.gz')).rejects.toThrow('HTTP 404')
  await expect(fetchGlb('/broken.glb.gz')).rejects.toThrow()
})
