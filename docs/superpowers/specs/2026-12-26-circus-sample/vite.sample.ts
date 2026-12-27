// Packs the sample into one HTML file that opens without a server:
// npx vite build --config docs/superpowers/specs/2026-12-26-circus-sample/vite.sample.ts
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig, type Plugin } from 'vite'

/** The game asks for its models as files of their own; here they travel inside the page. */
const modelsInside: Plugin = {
  name: 'models-inside',
  enforce: 'pre',
  load(id) {
    const [file, query = ''] = id.split('?')
    if (!file.endsWith('.glb') || !query.includes('url')) return null
    return `export default "data:model/gltf-binary;base64,${readFileSync(file).toString('base64')}"`
  },
}
const onePage: Plugin = {
  name: 'one-page',
  enforce: 'post',
  generateBundle(_, bundle) {
    const page = bundle['index.html']
    if (page?.type !== 'asset') return
    let html = String(page.source)
    for (const [name, file] of Object.entries(bundle)) {
      if (file.type !== 'chunk') continue
      html = html.replace(/<script type="module"[^>]*><\/script>/, '').replace('</body>', () => `<script type="module">${file.code.replaceAll('</script', '<\\/script').replace(/__VITE_PRELOAD__\w*/g, 'void 0')}</script>\n</body>`)
      delete bundle[name]
    }
    // Shader texts end some lines with blanks, which `git diff --check` refuses.
    page.source = html.replace(/[ \t]+$/gm, '')
    page.fileName = '2026-12-26-circus-prototype.html'
  },
}

export default defineConfig({
  root: import.meta.dirname,
  base: './',
  plugins: [modelsInside, onePage],
  build: {
    outDir: join(import.meta.dirname, '..'), emptyOutDir: false, copyPublicDir: false, modulePreload: false, chunkSizeWarningLimit: 9000, assetsInlineLimit: 1e9,
    rolldownOptions: { output: { codeSplitting: false } },
  },
})
