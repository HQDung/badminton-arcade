// The sheet `src/assets/fishing/phase5a/fallback.webp`: the ten creatures of the last five regions from
// their models, two poses a row. The game draws a picture 32 x 24 times `room` where a model's cell is 38,
// so the same cut is taken here and a creature is as big as its model.
import { createLagoon, loadVoyage } from '../../src/games/sunset-catch/rendering/lagoon/lagoon'

const room = [1, 1.0155, 1, 1.0495, 1.7824, 1.081, 1.009, 1, 1, 1.1943], first = 52, wide = 128, high = 96, cell = 400
const pass = createLagoon()
while (!pass.loaded) await new Promise((next) => setTimeout(next, 50))
pass.scene.getEngine().setSize(cell * 4, cell * 5)
await pass.material.forceCompilationAsync(pass.mesh)
const models = [...(await loadVoyage(pass.scene, pass.material, new AbortController().signal))!.values()]
pass.mesh.setEnabled(false)
// One at a time in the middle of the stage: a long fin must not reach into its neighbour's picture.
models.forEach((model) => { model.unfreezeWorldMatrix(); model.position.set(4, -4, 0) })
for (const name of ['night', 'struggle', 'bossStyle', 'clampClaws', 'tailFlick', 'valveHeat', 'gearStep', 'sailLift', 'armSpread']) pass.material.setFloat(name, 0)
pass.material.setFloat('platesLeft', 3)
const sheet = document.createElement('canvas')
sheet.width = wide * 2
sheet.height = high * room.length
const pen = sheet.getContext('2d')!
pen.imageSmoothingQuality = 'high'
for (const frame of [0, 1]) {
  pass.material.setFloat('clock', frame ? 0.95 : 0.4)
  for (const [row, k] of room.entries()) {
    models.forEach((model, i) => model.setEnabled(i === first + row))
    pass.scene.render(false)
    const w = 32 * k / 38 * cell, h = 24 * k / 38 * cell
    pen.drawImage(pass.canvas, 1.5 * cell - w / 2, 1.5 * cell - h / 2, w, h, frame * wide, row * high, wide, high)
  }
}
pass.dispose()
const link = document.createElement('a')
link.href = sheet.toDataURL('image/webp', 0.9)
link.download = 'fallback.webp'
link.append(sheet)
document.body.append(link)
