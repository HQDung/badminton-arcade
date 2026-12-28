import corgiUrl from '../../../../assets/fishing/flat/corgi.svg?no-inline'
import anglerUrls from '../art/anglerV7Assets'
import shoreUrl from '../../../../assets/fishing/flat/shore.svg?no-inline'
import fishUrl from '../../../../assets/fishing/flat/fish.webp?no-inline'
import seaUrl from '../../../../assets/fishing/flat/sea.svg?no-inline'
import { makeFishingLight } from '../art/fishingArt'
import { wearPirateHat } from '../art/pirateHat'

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

// Swap the everyday hat inside each angler pose for the pirate's straw hat. Runs once at load time.
async function bakePirateHatLayer(url: string) {
  const res = await fetch(url)
  if (!res.ok) return bakeAtlas(url)
  const svg = wearPirateHat(await res.text())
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
