import corgiUrl from '../../../../assets/fishing/voxel/corgi-248.png?no-inline'
import anglerUrls from '../art/anglerV7Assets'
import shoreUrl from '../../../../assets/fishing/voxel/shore.svg?no-inline'
import fishUrl from '../../../../assets/fishing/voxel/fish.svg?no-inline'
import { makeFishingLight } from '../art/fishingArt'
import { fishingHeight, fishingWidth, waterline } from '../../gameplay/fishing.hot'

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

function makeSea() {
  const sea = document.createElement('canvas')
  sea.width = fishingWidth * 2
  sea.height = (fishingHeight - waterline) * 2
  const ctx = sea.getContext('2d')!
  ctx.scale(2, 2)
  const water = ctx.createLinearGradient(0, 0, 0, sea.height / 2)
  water.addColorStop(0, '#2ec6b4')
  water.addColorStop(.35, '#137f99')
  water.addColorStop(.8, '#19446e')
  water.addColorStop(1, '#242751')
  ctx.fillStyle = water
  ctx.fillRect(0, 0, fishingWidth, sea.height / 2)
  for (const x of [35, 120, 190, 268]) {
    const h = 36 + x % 45
    ctx.fillStyle = '#27345282'
    ctx.fillRect(x, 0, 15, h)
    ctx.fillStyle = '#ffd69b52'
    ctx.fillRect(x + 11, 0, 4, h)
    ctx.fillRect(x - 2, 6, 19, 4)
    ctx.fillRect(x - 2, 12, 19, 2)
  }
  for (let i = 0; i < 32; i++) {
    ctx.fillStyle = i % 3 ? '#d4fff344' : '#22678033'
    ctx.fillRect(i * 79 % 640, i * 17 % 44, 12 + i % 5 * 7, 2)
  }
  return sea
}

async function bakeAngler() {
  const layers = await Promise.all(anglerUrls.map(bakeAtlas))
  const canvas = document.createElement('canvas')
  canvas.width = 640
  canvas.height = 240 * 11
  const ctx = canvas.getContext('2d')!
  layers.forEach((layer, i) => ctx.drawImage(layer, 320, 40, 320, 240, (i % 2) * 320, Math.floor(i / 2) * 240, 320, 240))
  return canvas
}

export async function voxelCatch() {
  const [shore, fish, angler, corgi] = await Promise.all([bakeAtlas(shoreUrl), bakeAtlas(fishUrl), bakeAngler().catch(() => undefined), bakeAtlas(corgiUrl).catch(() => undefined)])
  ;(shore as HTMLCanvasElement & { angler?: HTMLCanvasElement }).angler = angler
  return { shore, fish, angler, corgi, light: makeFishingLight(true), sea: makeSea(), voxel: true }
}
