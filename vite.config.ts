import { defineConfig } from 'vite'
import type { Plugin } from 'vite'

const courtPreloadRoots = new Set(['court', 'courtModuleModels', 'courtProps', 'racketModel', 'shuttleModel', 'blockPersonModels'])

function inlinePreloadedShaders(): Plugin {
  const shaderImport = /import\(\s*(["'])(?:\.\.\/)+Shaders\/(?:default\.vertex|default\.fragment|color\.vertex|color\.fragment|pbr\.vertex|pbr\.fragment|rgbdDecode\.fragment|postprocess\.vertex)\.js\1\s*\)/g
  return {
    name: 'inline-preloaded-court-shaders',
    apply: 'build',
    transform(code, id) {
      if (!id.includes('/node_modules/@babylonjs/core/') || !code.includes('Shaders/')) return
      const transformed = code.replace(shaderImport, 'Promise.resolve()')
      if (transformed !== code) return { code: transformed, map: null }
    },
  }
}

function inlineCourtGltfPbr(): Plugin {
  const materialImport = 'import("@babylonjs/core/Materials/PBR/pbrMaterial.pure.js")'
  const adapterImport = 'import("./pbrMaterialLoadingAdapter.js")'
  return {
    name: 'inline-court-gltf-pbr',
    apply: 'build',
    transform(code, id) {
      if (!id.includes('/node_modules/@babylonjs/loaders/glTF/2.0/glTFLoader.pure.js')) return
      if (!code.includes(materialImport) || !code.includes(adapterImport)) return
      const imports = [
        'import { PBRMaterial as __courtPBRMaterial, RegisterPbrMaterial as __courtRegisterPbrMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial.pure.js";',
        'import { PBRMaterialLoadingAdapter as __courtPBRMaterialLoadingAdapter } from "./pbrMaterialLoadingAdapter.js";',
        '',
      ].join('\n')
      const transformed = imports + code
        .replace(materialImport, 'Promise.resolve({ PBRMaterial: __courtPBRMaterial, RegisterPbrMaterial: __courtRegisterPbrMaterial })')
        .replace(adapterImport, 'Promise.resolve({ PBRMaterialLoadingAdapter: __courtPBRMaterialLoadingAdapter })')
      return { code: transformed, map: null }
    },
  }
}

function preloadCourtChunk(): Plugin {
  let base = '/'
  return {
    name: 'preload-court-chunk',
    apply: 'build',
    configResolved(config) {
      base = config.base
    },
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        const bundle = ctx.bundle ?? {}
        const chunks = new Map(Object.values(bundle).flatMap((output) => output.type === 'chunk' ? [[output.fileName, output] as const] : []))
        const indexStatic = new Set<string>()
        const markIndexStatic = (fileName: string) => {
          if (indexStatic.has(fileName)) return
          indexStatic.add(fileName)
          const chunk = chunks.get(fileName)
          if (chunk) for (const imported of chunk.imports) markIndexStatic(imported)
        }
        for (const chunk of chunks.values()) {
          if (chunk.isEntry) markIndexStatic(chunk.fileName)
        }

        const preloads = new Map<string, string>()
        const addWithStaticImports = (fileName: string, visiting = new Set<string>()) => {
          if (visiting.has(fileName)) return
          visiting.add(fileName)
          const chunk = chunks.get(fileName)
          if (!chunk) return
          for (const imported of chunk.imports) addWithStaticImports(imported, visiting)
          if (!indexStatic.has(fileName)) preloads.set(fileName, `${base}${fileName}`)
        }
        for (const chunk of chunks.values()) {
          if (courtPreloadRoots.has(chunk.name)) addWithStaticImports(chunk.fileName)
        }
        if (preloads.size === 0) return
        return {
          html,
          tags: [...preloads.values()].map((href) => ({
            tag: 'link',
            attrs: { rel: 'modulepreload', crossorigin: true, href },
            injectTo: 'head' as const,
          })),
        }
      },
    },
  }
}

export default defineConfig({
  server: { proxy: { '/ws': { target: 'ws://127.0.0.1:8787', ws: true } } },
  plugins: [inlinePreloadedShaders(), inlineCourtGltfPbr(), preloadCourtChunk()],
})
