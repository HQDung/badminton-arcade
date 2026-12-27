import { expect, it } from 'vitest'
import { actHeight, actWidth, distanceFor } from './frame'

it.each([[390, 844], [320, 900], [844, 390], [1440, 900]])('shows both bars and the net at %i × %i', (w, h) => {
  const fov = 0.8, far = distanceFor(w / h, fov), tall = 2 * far * Math.tan(fov / 2)
  expect(tall).toBeGreaterThanOrEqual(actHeight - 1e-6)
  expect(tall * w / h).toBeGreaterThanOrEqual(actWidth - 1e-6)
})
