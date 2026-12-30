import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { skyVisible } from './skyVisibility.hot'
import { SEA_Y } from './games/wheelchair-race/track/grandPrix'

describe('race sky visibility', () => {
  it('tracks the real camera across the surface, retry, and exit without overriding island visibility', () => {
    const lobby = readFileSync(new URL('./lobby.ts', import.meta.url), 'utf8')
    const condition = lobby.match(/setRaceSkyHidden\((raceActive && neonRaceAtmosphere !== null && camera\.position\.y < SEA_Y)\)/)?.[1]
    expect(condition).toBeDefined()
    const raceHidden = new Function('raceActive', 'neonRaceAtmosphere', 'camera', 'SEA_Y', `return ${condition}`) as (active: boolean, neon: string | null, camera: { position: { y: number } }, sea: number) => boolean
    const visible = (active: boolean, neon: string | null, y: number, islandHidden = false, enabled = true) =>
      skyVisible(enabled, islandHidden, raceHidden(active, neon, { position: { y } }, SEA_Y))
    expect(visible(true, 'lanternNight', SEA_Y + 0.1)).toBe(true)
    expect(visible(true, 'lanternNight', SEA_Y - 0.1)).toBe(false)
    expect(visible(true, 'lanternNight', SEA_Y)).toBe(true)
    expect(visible(true, 'lanternNight', SEA_Y - 0.1)).toBe(false)
    expect(visible(false, null, SEA_Y - 0.1)).toBe(true)
    expect(visible(true, 'lanternNight', SEA_Y + 0.1)).toBe(true)
    expect(visible(true, null, SEA_Y - 1)).toBe(true)
    expect(visible(false, null, SEA_Y + 1, true)).toBe(false)
    expect(visible(false, null, SEA_Y + 1, false, false)).toBe(false)
    expect(lobby).toContain('walkway.setRaceSkyHidden(false)')
  })

  it('combines race and existing visibility in both followSky and apply', () => {
    const walkway = readFileSync(new URL('./walkway.ts', import.meta.url), 'utf8')
    expect(walkway.match(/skyDome\.mesh\.setEnabled\(skyVisible\(enabled, skyHidden, raceSkyHidden\)\)/g)).toHaveLength(3)
    expect(walkway).toContain('skyHidden = hidden')
    expect(walkway).toContain('sunMesh.setEnabled(enabled && !hidden)')
  })
})
