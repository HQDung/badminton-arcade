// The sheet of fish for the fishing game's menus, `src/assets/fishing/flat/fish.webp`, from the models under water.
// Two poses a row, in the order of `atlasRows` in `fishingFishArt.hot.ts`. The giants without a model are drawn.
import { createLagoon } from '../../src/games/sunset-catch/rendering/lagoon/lagoon'

const order = [0, 1, 2, 7, 4, 'balloon', 5, 'whale', 6] as const
const wide = 256, high = 192, cell = 512
const pass = createLagoon()
while (!pass.loaded) await new Promise((next) => setTimeout(next, 50))
pass.scene.getEngine().setSize(cell * 4, cell * 5)
await pass.material.forceCompilationAsync(pass.mesh)
const sheet = document.createElement('canvas')
sheet.width = wide * 2
sheet.height = high * order.length
const pen = sheet.getContext('2d', { willReadFrequently: true })!
for (const name of ['night', 'struggle', 'bossStyle', 'clampClaws', 'tailFlick', 'valveHeat', 'gearStep', 'sailLift', 'armSpread']) pass.material.setFloat(name, 0)
pass.material.setFloat('platesLeft', 3)
for (const frame of [0, 1]) {
  pass.material.setFloat('clock', frame ? 0.95 : 0.4)
  pass.scene.render(false)
  const all = document.createElement('canvas')
  all.width = cell * 4
  all.height = cell * 5
  const read = all.getContext('2d', { willReadFrequently: true })!
  read.drawImage(pass.canvas, 0, 0)
  for (const [row, id] of order.entries()) {
    if (typeof id === 'string') {
      const picture = new Image()
      picture.src = `/scripts/model-pictures/${id}.svg`
      await picture.decode()
      pen.drawImage(picture, frame * wide, row * high + frame * 3, wide, high)
      continue
    }
    // Cut to what is there, so that every fish fills its place.
    const left = id % 4 * cell, top = Math.floor(id / 4) * cell, { data } = read.getImageData(left, top, cell, cell)
    let x0 = cell, y0 = cell, x1 = 0, y1 = 0
    for (let i = 3; i < data.length; i += 4) if (data[i] > 20) { const x = (i >> 2) % cell, y = (i >> 2) / cell | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
    const size = Math.min((wide - 12) / (x1 - x0), (high - 12) / (y1 - y0)), w = (x1 - x0) * size, h = (y1 - y0) * size
    pen.drawImage(all, left + x0, top + y0, x1 - x0, y1 - y0, frame * wide + (wide - w) / 2, row * high + (high - h) / 2, w, h)
  }
}
pass.dispose()
const link = document.createElement('a')
link.href = sheet.toDataURL('image/webp', 0.9)
link.download = 'fish.webp'
link.append(sheet)
document.body.append(link)
