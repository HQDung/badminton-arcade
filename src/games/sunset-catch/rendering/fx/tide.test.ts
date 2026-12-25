import { expect, it } from 'vitest'
import { fishDepthTint, paintTide } from './tide.hot'
import { fishingHeight, waterline } from '../../gameplay/fishing.hot'
function render(time: number, reduced = false, low = false) {
  const commands: unknown[] = []
  const ctx = new Proxy({}, { get(_target, key) { return (...args: unknown[]) => commands.push([key, ...args]) }, set(_target, key, value) { commands.push([key, value]); return true } }) as CanvasRenderingContext2D
  paintTide(ctx, {} as HTMLCanvasElement, 322, 1, time, true, 90, .8, reduced, low)
  return commands
}
it('freezes the entire tide under reduced motion, including dash-driven reef sway', () => {
  expect(render(1, true)).toEqual(render(40, true))
  expect(render(1)).not.toEqual(render(40))
})
it('reduces water drawing work on slow frames while retaining the backdrop', () => {
  const full = render(1), low = render(1, false, true)
  expect(low.length).toBeLessThan(full.length)
  expect((low[0] as unknown[])[0]).toBe('drawImage')
})
it('bounds depth tint at fourteen percent and leaves surface fish unchanged', () => {
  expect(fishDepthTint(waterline - 20)).toBe(0)
  expect(fishDepthTint(waterline)).toBe(0)
  expect(fishDepthTint((waterline + fishingHeight) / 2)).toBeCloseTo(.07)
  expect(fishDepthTint(fishingHeight + 1000)).toBe(.14)
})

it('disables fish tint only for slow frames, independently of static reduced water', () => {
  expect(fishDepthTint(fishingHeight, true)).toBe(0)
  expect(fishDepthTint(fishingHeight, false)).toBe(.14)
  expect(render(1, true, true)).toEqual(render(40, true, true))
  expect(render(1, false, true)).not.toEqual(render(40, false, true))
})
