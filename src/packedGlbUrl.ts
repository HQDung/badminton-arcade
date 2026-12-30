// Keep the original available for browsers without streaming gzip support.
export function chooseGlbUrl(raw: string, packed: string): string {
  return typeof DecompressionStream === 'function' ? packed : raw
}
