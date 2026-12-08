import { defineConfig } from 'vite'
import type { Plugin } from 'vite'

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
        const court = Object.values(ctx.bundle ?? {}).find((output) => output.type === 'chunk' && output.name === 'court')
        if (!court) return
        return {
          html,
          tags: [{
            tag: 'link',
            attrs: { rel: 'modulepreload', crossorigin: true, href: `${base}${court.fileName}` },
            injectTo: 'head',
          }],
        }
      },
    },
  }
}

export default defineConfig({
  plugins: [preloadCourtChunk()],
})
