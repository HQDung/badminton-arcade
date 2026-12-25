import { paintHarbour } from '../rendering/fx/voxelCatch.hot'
import { pondRun } from '../gameplay/fishing'
import { expect, it } from 'vitest'
import { paintShoreSky, shoreArtScale, shoreProjectedX, shoreProjectedY, zoomShore } from '../rendering/art/fishingArt.hot'
it('preserves existing landscape/short portrait projection and caps tall shore art at the waterline', () => {
  for (const scale of [.65, 1, 1.95, 3.2]) {
    const calls: number[][] = []
    const ctx = { save() {}, transform(...args: number[]) { calls.push(args) } } as unknown as CanvasRenderingContext2D
    zoomShore(ctx, scale)
    const [a, , , d, x, y] = calls[0]
    expect(a * 320 + x).toBeCloseTo(320)
    expect(d * 136 * scale + y).toBeCloseTo(136 * scale)
    expect(shoreProjectedY(97 * scale, scale)).toBeCloseTo(d * 97 * scale + y)
    if (scale <= 1.95) {
      expect(d).toBe(1)
      expect(y).toBeCloseTo(0)
      expect(shoreProjectedY(97 * scale, scale)).toBeCloseTo(97 * scale)
    } else {
      expect(a).toBe(1.95)
      expect(d * scale).toBeCloseTo(a)
      expect(shoreArtScale(scale)).toBe(1.95)
    }
    zoomShore(ctx, scale, 136)
    expect(calls[1][3] * 136 * scale + calls[1][5]).toBeCloseTo(136)
  }
})

it('projects offset crane tips with the same X transform as shore art', () => {
  for (const scale of [.65, 3.2]) {
    let transform: number[] = []
    const ctx = { save() {}, transform(...args: number[]) { transform = args } } as unknown as CanvasRenderingContext2D
    zoomShore(ctx, scale)
    for (const x of [240, 400]) {
      expect(shoreProjectedX(x, scale)).toBeCloseTo(transform[0] * x + transform[4])
      expect(shoreProjectedX(x, scale)).toBeCloseTo(320 + (x - 320) * (scale < 1 ? 1 : 1.95))
    }
  }
})

it('fills the exposed tall shore sky through the atlas top with twilight shades', () => {
  const rects: number[][] = []
  const colors: string[] = []
  const recorder = { fillStyle: '', fillRect(...args: number[]) { rects.push(args); colors.push(recorder.fillStyle) } }
  const ctx = recorder as unknown as CanvasRenderingContext2D
  paintShoreSky(ctx, 3.2, 110)
  expect(rects[0][1]).toBe(-110)
  const last = rects.at(-1)!
  expect(last[1] + last[3]).toBeGreaterThanOrEqual(136 * (3.2 - 1.95))
  expect(new Set(colors).size).toBeGreaterThan(20)
  expect(colors.at(-1)).toBe('#795b8c')
  rects.length = 0
  paintShoreSky(ctx, .65, 0)
  expect(rects).toHaveLength(0)
})
it('keeps the pier cat visible and its feet anchored to the capped shore scale', () => {
  for (const scale of [.65, 1.95, 3.2]) {
    const translations: number[][] = [], scales: number[][] = []
    const ctx = { fillStyle: '', fillRect() {}, save() {}, restore() {}, translate(...args: number[]) { translations.push(args) }, scale(...args: number[]) { scales.push(args) } } as unknown as CanvasRenderingContext2D
    paintHarbour(ctx, pondRun(42, { motor: false, album: 0 }, 30), 0, scale, 110, 136 * scale, -100, true)
    expect(scales[0][0]).toBeGreaterThan(0)
    expect(translations[0][1]).toBeCloseTo(136 * scale - 16 * shoreArtScale(scale))
    if (scale <= 1.95) expect(translations[0][1]).toBeCloseTo(120 * scale)
  }
})
