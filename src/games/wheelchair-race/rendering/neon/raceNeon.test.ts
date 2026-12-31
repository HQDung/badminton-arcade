import { describe, expect, it } from 'vitest'
import {
  ABYSS, DRIFT_TIERS, NEON, NEON_ATMOSPHERES, NEON_PALETTE, NEON_VARIANTS, NEON_SKY_HORIZON,
  RIVAL_NEON, hexToRgb, neonAccent, neonFx, neonQualityForGovernor, paintNeonSkyDome, playerNeonColor, rgbToHex, rivalNeon,
  type SkyCanvas, type SkyGradient,
} from './raceNeon'

describe('neon palette', () => {
  it('lists the six brief colours with valid hex values', () => {
    expect(NEON_PALETTE.map((c) => c.id)).toEqual(['cyan', 'orange', 'violet', 'gold', 'red', 'carbon'])
    for (const color of NEON_PALETTE) expect(color.hex).toMatch(/^#[0-9A-F]{6}$/)
  })

  it('round-trips hex and rgb', () => {
    expect(rgbToHex(...hexToRgb('#00E5FF'))).toBe('#00E5FF')
    expect(hexToRgb('#FF7200')).toEqual([255, 114, 0])
    expect(hexToRgb('nope')).toEqual([0, 0, 0])
  })
})

describe('racer accent follows the chosen outfit', () => {
  it('keeps the default cyan until the player picks a custom outfit', () => {
    expect(playerNeonColor('#cbe86b', false)).toBe(NEON.cyan)
  })

  it('gives rivals orange/violet/green/pink neons never cyan, each distinct', () => {
    expect(RIVAL_NEON).toHaveLength(5)
    for (const hex of RIVAL_NEON) expect(hex).toMatch(/^#[0-9A-F]{6}$/)
    expect(new Set(RIVAL_NEON).size).toBe(5)
    for (let i = 1; i <= 5; i++) {
      expect(rivalNeon(i)).toBe(RIVAL_NEON[i - 1])
      expect(rivalNeon(i)).not.toBe(NEON.cyan)
    }
  })

  it('lifts a picked outfit into a luminous version of the same hue', () => {
    const accent = playerNeonColor('#cbe86b', true)
    expect(accent).toMatch(/^#[0-9A-F]{6}$/)
    expect(neonAccent('#cbe86b')).toBe(accent)
    // Same hue family as the jersey, not a repaint to cyan.
    const [r, g, b] = hexToRgb(accent)
    expect(g).toBeGreaterThan(r)
    expect(g).toBeGreaterThan(b)
    // Dark or muted cloth still brightens enough to read as a light, without
    // inventing a hue for neutral grey.
    const dark = hexToRgb(neonAccent('#222222'))
    expect(Math.max(...dark)).toBeGreaterThan(170)
    expect(Math.max(...dark) - Math.min(...dark)).toBeLessThan(8)
    const stone = hexToRgb(neonAccent('#84828c'))
    expect(Math.max(...stone) - Math.min(...stone)).toBeLessThan(24)
    // Red stays red, blue stays blue.
    const red = hexToRgb(neonAccent('#B03030'))
    expect(red[0]).toBeGreaterThan(red[1] + 40)
    const blue = hexToRgb(neonAccent('#3050B0'))
    expect(blue[2]).toBeGreaterThan(blue[0] + 40)
  })
})

describe('quality table maps onto the frame-time governor', () => {
  it('treats governor levels 0/1/2+ as high/medium/low', () => {
    expect(neonQualityForGovernor(0)).toBe('high')
    expect(neonQualityForGovernor(1)).toBe('medium')
    expect(neonQualityForGovernor(2)).toBe('low')
    expect(neonQualityForGovernor(3)).toBe('low')
    expect(neonQualityForGovernor(Number.NaN)).toBe('high')
  })

  it('keeps wheel neon, boost trails and road bounce at low, without bloom', () => {
    for (const q of ['low', 'medium', 'high'] as const) {
      const fx = neonFx(q)
      expect(fx.wheelNeon).toBe(true)
      expect(fx.boostTrails).toBe(true)
      expect(fx.roadBounce).toBe(true)
    }
    const low = neonFx('low')
    expect(low.bloom).toBe(false)
    expect(low.cruiseTrails).toBe(false)
    expect(low.railMotion).toBe(false)
    expect(low.hologram).toBe(false)
    expect(low.ambientParticles).toBe(false)
  })

  it('steps bloom at medium and holograms/motes only at high', () => {
    const medium = neonFx('medium')
    expect(medium.bloom).toBe(true)
    expect(medium.cruiseTrails).toBe(true)
    expect(medium.railMotion).toBe(true)
    expect(medium.hologram).toBe(false)
    expect(medium.ambientParticles).toBe(false)
    const high = neonFx('high')
    expect(high.hologram).toBe(true)
    expect(high.ambientParticles).toBe(true)
  })

  it('never turns more back on when quality drops', () => {
    const order = ['high', 'medium', 'low'] as const
    const keys = Object.keys(neonFx('high')) as (keyof ReturnType<typeof neonFx>)[]
    for (const key of keys) {
      const values = order.map((q) => neonFx(q)[key])
      // Non-increasing: a later tier can drop a feature but never re-enable it.
      for (let i = 1; i < values.length; i++) expect(values[i] <= values[i - 1]).toBe(true)
    }
  })
})

describe('atmospheres keep the bright variants and dim bloom there', () => {
  it('has one atmosphere per Festival Cup variant', () => {
    expect([...NEON_VARIANTS].sort()).toEqual(['dawn', 'lanternNight', 'seaBreeze'])
    expect(Object.keys(NEON_ATMOSPHERES).sort()).toEqual(['dawn', 'lanternNight', 'seaBreeze'])
  })

  it('gives Lantern Night the strongest glow, while dawn and sea breeze use emissive gain', () => {
    const night = NEON_ATMOSPHERES.lanternNight
    for (const variant of ['dawn', 'seaBreeze'] as const) {
      const at = NEON_ATMOSPHERES[variant]
      expect(at.glow).toBeLessThan(night.glow)
      // Brighter sky: the neon itself burns harder so it still reads.
      expect(at.neonGain).toBeGreaterThan(night.neonGain)
      expect(at.ambientIntensity).toBeGreaterThan(night.ambientIntensity)
    }
  })

  it('keeps three drift charge tiers from blue to pink violet', () => {
    expect(DRIFT_TIERS).toHaveLength(3)
    expect(DRIFT_TIERS[0]).toBe('#42B8FF')
    expect(ABYSS.neonGain).toBeGreaterThanOrEqual(1)
  })
})

describe('variant sky dome painter', () => {
  type Fill = { y: number; h: number; fill: string | { y0: number; y1: number; colors: string[] } }
  function fakeCanvas() {
    const fills: Fill[] = []
    let pending: { y0: number; y1: number; colors: string[] } | null = null
    let lastEllipse = { y: 0, ry: 0 }
    const canvas: SkyCanvas = {
      fillStyle: '#000000',
      createLinearGradient(_x0, y0, _x1, y1) {
        const g = { y0, y1, colors: [] as string[] }
        pending = g
        return { addColorStop(_offset, color) { g.colors.push(color) } }
      },
      fillRect(_x, y, _w, h) {
        const style = canvas.fillStyle
        fills.push({ y, h, fill: typeof style === 'string' ? style : pending! })
      },
      beginPath() {},
      ellipse(_x, y, _rx, ry) { lastEllipse = { y, ry } },
      fill() {
        const style = canvas.fillStyle
        fills.push({ y: lastEllipse.y - lastEllipse.ry, h: lastEllipse.ry * 2, fill: typeof style === 'string' ? style : pending! })
      },
    }
    return { canvas, fills }
  }

  it('paints the ground hemisphere in fog and the sky from horizon to zenith', () => {
    const { canvas, fills } = fakeCanvas()
    paintNeonSkyDome(canvas, 32, 512, 'seaBreeze')
    const horizon = Math.round(512 * NEON_SKY_HORIZON)
    expect(fills[0]).toMatchObject({
      y: 0, h: horizon,
      fill: { colors: [NEON_ATMOSPHERES.seaBreeze.fog, NEON_ATMOSPHERES.seaBreeze.fog, NEON_ATMOSPHERES.seaBreeze.skyBottom] },
    })
    const sky = fills[1]
    expect(sky.y).toBe(horizon)
    expect(sky.h).toBe(512 - horizon)
    expect(sky.fill).toMatchObject({
      y0: horizon, y1: 512,
      colors: [NEON_ATMOSPHERES.seaBreeze.skyBottom, NEON_ATMOSPHERES.seaBreeze.skyMid, NEON_ATMOSPHERES.seaBreeze.skyTop],
    })
  })

  it('paints the same sky twice for the same variant and differs per variant', () => {
    const draws = NEON_VARIANTS.map((variant) => {
      const a = fakeCanvas()
      const b = fakeCanvas()
      paintNeonSkyDome(a.canvas, 32, 512, variant)
      paintNeonSkyDome(b.canvas, 32, 512, variant)
      expect(a.fills).toEqual(b.fills)
      return a.fills
    })
    expect(draws[0]).not.toEqual(draws[1])
    expect(draws[1]).not.toEqual(draws[2])
    // Lantern Night paints the stars and horizon haze; the bright skies paint clouds and glow.
    expect(draws[0].length).toBeGreaterThan(150)
    expect(draws[1].length).toBeGreaterThan(10)
    expect(draws[1].length).toBeLessThan(40)
    expect(draws[2].length).toBe(draws[1].length)
  })
})
