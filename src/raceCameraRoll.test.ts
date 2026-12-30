import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

describe('race chase camera aim', () => {
  it.each([0, Math.PI / 2, -Math.PI / 2, Math.PI])('rotates look drop with the track at roll %s', (roll) => {
    const source = readFileSync(new URL('./lobby.ts', import.meta.url), 'utf8')
    const start = Math.min(source.indexOf('        const lookX = pose.x + fx * 10'), source.indexOf('        const lookDrop = rear ? 0 : raceChaseLookDrop(aspect)'))
    const end = source.indexOf('        camera.rotation.set(', start)
    expect(start).toBeGreaterThan(-1)
    expect(end).toBeGreaterThan(start)
    const aim = new Function('rear', 'raceChaseLookDrop', 'aspect', 'neonChase', 'pose', 'fx', 'fz', 'sinRoll', 'cosRoll', 'camera', 'raceView', 'airLookDip', 'wingFraming', `${source.slice(start, end)}; return [lookX, lookY, lookZ]`)
    const result = aim(false, () => 2, 1, false, { x: 0, y: 0, z: 0 }, 0, 1, Math.sin(roll), Math.cos(roll), { position: { x: 0, y: 0, z: 0 } }, { lift: 0 }, 0, 0)
    expect(result[0]).toBeCloseTo(-Math.sin(roll) * -0.9)
    expect(result[1]).toBeCloseTo(Math.cos(roll) * -0.9)
    expect(result[2]).toBeCloseTo(10)
  })
})
