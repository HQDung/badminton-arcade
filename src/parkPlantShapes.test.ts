import { expect, it } from 'vitest'
import { parkPlantIds } from './friends'
import { parkPlants, wholeParkPlant } from './parkPlantShapes'

const tall = (id: (typeof parkPlantIds)[number]) => Math.max(...wholeParkPlant(id).flatMap(({ shape }) => shape.positions.filter((_, i) => i % 3 === 1)))

it('stands every park plant at its own true height, none a giant fruit', () => {
  const bounds = { duaHau: [0.3, 0.6], ot: [0.6, 1.1], sauRieng: [2.3, 3], chuoi: [2.1, 3], chomChom: [1.9, 2.6], sen: [0.6, 0.95] }
  for (const id of parkPlantIds) {
    expect(tall(id), id).toBeGreaterThan(bounds[id][0])
    expect(tall(id), id).toBeLessThan(bounds[id][1])
  }
})

it('keeps each cheap enough to draw on a phone, with eyes that can close', () => {
  for (const id of parkPlantIds) {
    const triangles = wholeParkPlant(id).reduce((sum, { shape }) => sum + shape.indices.length / 3, 0)
    expect(triangles, id).toBeLessThan(110_000)
    expect(parkPlants[id].eyes.length).toBeGreaterThan(0)
  }
})
