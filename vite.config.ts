import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import type { Plugin } from 'vite'

const courtPreloadRoots = new Set(['court', 'courtModuleModels', 'courtProps', 'racketModel', 'shuttleModel', 'blockPersonModels'])

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function courtShaderNames() {
  const source = readFileSync(new URL('./src/courtShaders.ts', import.meta.url), 'utf8')
  return [...source.matchAll(/@babylonjs\/core\/Shaders\/([A-Za-z0-9]+\.(?:vertex|fragment))\.js/g)].map((match) => match[1])
}

function inlinePreloadedShaders(): Plugin {
  const shaderNames = courtShaderNames()
  const shaderPattern = shaderNames.map(escapeRegExp).join('|')
  const shaderImport = new RegExp(`import\\(\\s*(["'])(?:\\.\\.\\/)+Shaders\\/(?:${shaderPattern})\\.js\\1\\s*\\)`, 'g')
  const rewriteCounts = new Map(shaderNames.map((name) => [name, 0]))
  return {
    name: 'inline-preloaded-court-shaders',
    apply: 'build',
    buildStart() {
      for (const name of shaderNames) rewriteCounts.set(name, 0)
    },
    transform(code, id) {
      if (!id.includes('/node_modules/@babylonjs/core/') || !code.includes('Shaders/')) return
      const transformed = code.replace(shaderImport, (match) => {
        const name = /Shaders\/([^"']+)\.js/.exec(match)?.[1]
        if (name) rewriteCounts.set(name, (rewriteCounts.get(name) ?? 0) + 1)
        return 'Promise.resolve()'
      })
      if (transformed !== code) return { code: transformed, map: null }
    },
    buildEnd() {
      const missing = shaderNames.filter((name) => !rewriteCounts.get(name))
      if (missing.length) throw new Error(`Missing Babylon shader rewrite(s): ${missing.join(', ')}`)
    },
  }
}

function inlineCourtGltfPbr(): Plugin {
  const materialImport = 'import("@babylonjs/core/Materials/PBR/pbrMaterial.pure.js")'
  const adapterImport = 'import("./pbrMaterialLoadingAdapter.js")'
  const rewriteCounts = new Map([
    [materialImport, 0],
    [adapterImport, 0],
  ])
  return {
    name: 'inline-court-gltf-pbr',
    apply: 'build',
    buildStart() {
      rewriteCounts.set(materialImport, 0)
      rewriteCounts.set(adapterImport, 0)
    },
    transform(code, id) {
      if (!id.includes('/node_modules/@babylonjs/loaders/glTF/2.0/glTFLoader.pure.js')) return
      if (!code.includes(materialImport) || !code.includes(adapterImport)) return
      const imports = [
        'import { PBRMaterial as __courtPBRMaterial, RegisterPbrMaterial as __courtRegisterPbrMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial.pure.js";',
        'import { PBRMaterialLoadingAdapter as __courtPBRMaterialLoadingAdapter } from "./pbrMaterialLoadingAdapter.js";',
        '',
      ].join('\n')
      const transformed = imports + code
        .replace(materialImport, () => {
          rewriteCounts.set(materialImport, (rewriteCounts.get(materialImport) ?? 0) + 1)
          return 'Promise.resolve({ PBRMaterial: __courtPBRMaterial, RegisterPbrMaterial: __courtRegisterPbrMaterial })'
        })
        .replace(adapterImport, () => {
          rewriteCounts.set(adapterImport, (rewriteCounts.get(adapterImport) ?? 0) + 1)
          return 'Promise.resolve({ PBRMaterialLoadingAdapter: __courtPBRMaterialLoadingAdapter })'
        })
      return { code: transformed, map: null }
    },
    buildEnd() {
      const missing = [...rewriteCounts].filter(([, count]) => count === 0).map(([needle]) => needle)
      if (missing.length) throw new Error(`Missing Babylon glTF PBR rewrite(s): ${missing.join(', ')}`)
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
  plugins: [inlinePreloadedShaders(), inlineCourtGltfPbr(), preloadCourtChunk()],
})
