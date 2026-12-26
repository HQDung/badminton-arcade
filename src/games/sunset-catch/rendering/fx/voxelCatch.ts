import corgiUrl from '../../../../assets/fishing/flat/corgi.svg?no-inline'
import anglerUrls from '../art/anglerV7Assets'
import shoreUrl from '../../../../assets/fishing/flat/shore.svg?no-inline'
import fishUrl from '../../../../assets/fishing/flat/fish.webp?no-inline'
import seaUrl from '../../../../assets/fishing/flat/sea.svg?no-inline'
import { makeFishingLight } from '../art/fishingArt'

// Rasterize once so frame draws can crop the same atlas on every device.
async function bakeAtlas(url: string) {
  const image = new Image()
  image.src = url
  await image.decode()
  const atlas = document.createElement('canvas')
  atlas.width = image.naturalWidth
  atlas.height = image.naturalHeight
  atlas.getContext('2d')!.drawImage(image, 0, 0)
  return atlas
}

// Replace the default wide hat inside each angler pose SVG with Luffy's straw hat
// (brim 1.55x head, 3px thick, under-rim #a76732, crown 0.95x head h=8px, gold #efbd55,
// red band #ce4039 h=3px, eyes left clear below brim). Runs once at load time.
const pirateHatSvg =
  '<path fill="#a76732" d="M220.7 64.5 H257.3 Q257.3 67 255 67 H223 Q220.7 67 220.7 64.5Z"/>' +
  '<path fill="#efbd55" d="M220.7 64 H257.3 Q257.3 65.5 255.8 65.5 H222.2 Q220.7 65.5 220.7 64Z"/>' +
  '<path fill="#efbd55" d="M227.8 64 Q227.8 56 239 56 Q250.2 56 250.2 64Z"/>' +
  '<path fill="#ce4039" d="M227.8 61 H250.2 V64 H227.8Z"/>'
const oldHatPattern = /<path fill="#e9a94b"[\s\S]*?<path fill="#40d1b1"[^>]*\/>/

async function bakePirateHatLayer(url: string) {
  const res = await fetch(url)
  if (!res.ok) return bakeAtlas(url)
  const svg = (await res.text()).replace(oldHatPattern, pirateHatSvg)
  const blob = new Blob([svg], { type: 'image/svg+xml' })
  const objUrl = URL.createObjectURL(blob)
  try {
    return await bakeAtlas(objUrl)
  } finally {
    URL.revokeObjectURL(objUrl)
  }
}

async function bakeAngler(pirate = false) {
  const layers = await Promise.all(anglerUrls.map(url => pirate ? bakePirateHatLayer(url) : bakeAtlas(url)))
  const canvas = document.createElement('canvas')
  canvas.width = 640
  canvas.height = 240 * 11
  const ctx = canvas.getContext('2d')!
  layers.forEach((layer, i) => ctx.drawImage(layer, 320, 40, 320, 240, (i % 2) * 320, Math.floor(i / 2) * 240, 320, 240))
  return canvas
}

export async function voxelCatch() {
  const [shore, fish, sea, angler, anglerPirate, corgi] = await Promise.all([
    bakeAtlas(shoreUrl),
    bakeAtlas(fishUrl),
    bakeAtlas(seaUrl),
    bakeAngler(false).catch(() => undefined),
    bakeAngler(true).catch(() => undefined),
    bakeAtlas(corgiUrl).catch(() => undefined),
  ])
  ;(shore as HTMLCanvasElement & { angler?: HTMLCanvasElement }).angler = angler
  return { shore, fish, angler, anglerPirate, corgi, light: makeFishingLight(true), sea, voxel: true }
}
