import urls from './anglerV7Assets'
import mask7 from '../../../../assets/fishing/voxel/cabin-7-sprite-mask.png?url'
import mask10 from '../../../../assets/fishing/voxel/cabin-10-sprite-mask.png?url'
export const cabinSeats = [
  { cell: 7, headX: 25, headY: 54, handX: 40, handY: 62 },
  { cell: 10, headX: 53, headY: 35, handX: 74, handY: 43 },
] as const
async function image(url: string) {
  const img = new Image(); img.src = url; await img.decode(); return img
}
// Bake once in atlas coordinates. All later boom/body transforms share these pixels.
export async function bakeCabinV7(atlas: HTMLCanvasElement, signal: AbortSignal) {
  const loaded = await Promise.all([image(urls[0]), image(urls[1]), image(urls[2]), image(mask7), image(mask10)])
  if (signal.aborted) return
  const ctx = atlas.getContext('2d')!
  for (let i = 0; i < cabinSeats.length; i++) {
    const seat = cabinSeats[i]
    const layer = document.createElement('canvas'); layer.width = layer.height = 128
    const c = layer.getContext('2d')!
    const sx = (seat.handX - seat.headX) / 27
    const shear = ((seat.handY - seat.headY) - 14 * sx) / 27
    c.setTransform(sx, shear, 0, sx, seat.headX - 237 * sx, seat.headY - 237 * shear - 79 * sx)
    for (let n = 0; n < 3; n++) c.drawImage(loaded[n], 0, 0, 640, 136)
    c.resetTransform()
    const mask = document.createElement('canvas'); mask.width = mask.height = 128
    const m = mask.getContext('2d')!; m.drawImage(loaded[i + 3], 0, 0, 128, 128)
    const pixels = m.getImageData(0, 0, 128, 128)
    for (let p = 0; p < pixels.data.length; p += 4) pixels.data[p + 3] = pixels.data[p]
    m.putImageData(pixels, 0, 0)
    c.globalCompositeOperation = 'destination-in'; c.drawImage(mask, 0, 0)
    ctx.drawImage(layer, seat.cell % 4 * 128, Math.floor(seat.cell / 4) * 128)
  }
}
