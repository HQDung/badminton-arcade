import { readFileSync, readdirSync } from 'node:fs'
import { expect, it } from 'vitest'
import { wearPirateHat } from './pirateHat'

it('swaps the whole everyday hat in every angler pose, leaving no piece of it behind', () => {
  const folder = new URL('../../../../assets/fishing/flat/', import.meta.url)
  const poses = readdirSync(folder).filter((name) => /^angler.*\.svg$/.test(name))
    .map((name) => readFileSync(new URL(name, folder), 'utf8')).filter((svg) => svg.includes('#e9a94b'))
  expect(poses.length).toBeGreaterThan(8)
  for (const pose of poses) {
    const pirate = wearPirateHat(pose)
    expect(pirate).toContain('#ce4039')
    expect(pirate).not.toMatch(/#e9a94b|M213\.43 59\.77|M207\.6 65\.05/)
    // The head and body stay as they are.
    expect(pirate.split('<path').length).toBe(pose.split('<path').length - 3)
  }
})
