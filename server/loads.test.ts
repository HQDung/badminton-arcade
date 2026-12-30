import { spawnSync } from 'node:child_process'
import { expect, it } from 'vitest'

it('lets the Node server load the zombie game and its room', () => {
  const { status, stderr } = spawnSync(process.execPath, ['--input-type=module', '-e', "await import('./src/games/zombie-door/gameplay/guard.hot.ts'); await import('./server/houseRoom.ts')"], { encoding: 'utf8' })
  expect(stderr.replace(/.*ExperimentalWarning.*/g, '')).not.toContain('Error')
  expect(status).toBe(0)
})
