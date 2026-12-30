import { readFileSync } from 'node:fs'
import { basename, dirname, resolve } from 'node:path'
import { gzipSync } from 'node:zlib'
import type { Plugin } from 'vite'

// Opt-in only: these models are all fetched through loadGlb, which accepts gzip.
export function packedGlb(): Plugin {
  const prefix = '\0packed-glb:'
  let building = false
  return {
    name: 'packed-glb',
    enforce: 'pre',
    configResolved(config) { building = config.command === 'build' },
    resolveId(source, importer) {
      if (!source.endsWith('?packed-glb') || !importer) return
      return prefix + resolve(dirname(importer), source.slice(0, -'?packed-glb'.length))
    },
    load(id) {
      if (!id.startsWith(prefix)) return
      const file = id.slice(prefix.length)
      const rawImport = JSON.stringify(`${file}?url&no-inline`)
      if (!building) return `export { default } from ${rawImport}`
      const packed = this.emitFile({ type: 'asset', name: `${basename(file)}.gz`, source: gzipSync(readFileSync(file), { level: 9 }) })
      return `import raw from ${rawImport}; import { chooseGlbUrl } from '/src/packedGlbUrl.ts'; export default chooseGlbUrl(raw, import.meta.ROLLUP_FILE_URL_${packed})`
    },
  }
}
