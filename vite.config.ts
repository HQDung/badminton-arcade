import { defineConfig } from 'vitest/config'
import type { IndexHtmlTransformContext, Plugin } from 'vite'
import { packedGlb } from './scripts/packedGlb.ts'

// The 3D plaza is mounted by `import('./court')` in App's first effect, so the
// whole static closure of that chunk (court -> scene -> athlete -> materials)
// is downloaded before the player can walk. Announcing only the first file of
// that chain left the rest of it waiting for the entry chunk to download,
// parse, render React and run that effect; the tags below let every file the
// plaza needs start at HTML parse instead.
type BuiltChunk = Extract<NonNullable<IndexHtmlTransformContext['bundle']>[string], { type: 'chunk' }>

function preloadPlazaClosure(): Plugin {
  let base = '/'
  return {
    name: 'preload-plaza-closure',
    apply: 'build',
    configResolved(config) {
      base = config.base
    },
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        const bundle = ctx.bundle ?? {}
        const court = Object.values(bundle).find(
          (output): output is BuiltChunk => output.type === 'chunk' && output.name === 'court',
        )
        if (!court) return
        // Depth-first over static imports, the order the browser would discover
        // them. The entry chunk is skipped: the document already loads it with
        // <script type="module">, and a second tag would only re-announce it.
        const seen = new Set<string>([court.fileName])
        const files = [court.fileName]
        const visit = (chunk: BuiltChunk) => {
          for (const imported of chunk.imports) {
            if (seen.has(imported)) continue
            seen.add(imported)
            const dependency = bundle[imported]
            if (!dependency || dependency.type !== 'chunk' || dependency.isEntry) continue
            files.push(imported)
            visit(dependency)
          }
        }
        visit(court)
        return {
          html,
          tags: files.map((fileName) => ({
            tag: 'link',
            attrs: { rel: 'modulepreload', crossorigin: true, href: `${base}${fileName}` },
            injectTo: 'head' as const,
          })),
        }
      },
    },
  }
}

export default defineConfig({
  server: { proxy: { '/api/arcade/cloud/': { target: 'http://127.0.0.1:8787', changeOrigin: false }, '/ws': { target: 'ws://127.0.0.1:8787', ws: true } } },
  plugins: [packedGlb(), preloadPlazaClosure()],
  // The robot sweepers are heavy enough to push the pond and personality suites
  // past vitest's 5 s default when files run in parallel, so the whole suite
  // gets headroom. Assertions are untouched; only the clock is.
  test: { setupFiles: ['./src/testSetup.ts'], testTimeout: 30_000 },
})
