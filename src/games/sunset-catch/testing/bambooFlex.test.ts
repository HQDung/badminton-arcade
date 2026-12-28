import { expect, it } from 'vitest'
import { bambooFlexY, rodBody, rodLayout } from '../rendering/art/rodArt.hot'
import { tensionBend } from '../rendering/art/fishingArt.hot'
function render(flex: number, drop = 0) {
  const strips: { x: number; y: number; slope: number; width: number; source: number }[] = []
  let x = 0, y = 0, slope = 0
  const ctx = { save() {}, restore() {}, translate(a: number,b: number) { x = a; y = b },
    transform(_a: number,b: number) { slope = b },
    drawImage(_atlas: unknown, sx: number,_sy: number,sw: number) { strips.push({x,y,slope,width:sw/128*rodLayout[0].size,source:sx}) },
  } as unknown as CanvasRenderingContext2D
  rodBody(ctx, {} as HTMLCanvasElement, 0, rodLayout[0].size, 0, 0, true, 1, drop, 0, 0, flex)
  return strips
}
it('renders Bamboo strips with the palm and cable anchor fixed and flex only between them', () => {
  const strips = render(24), grip = rodLayout[0].gripX - 320
  expect(strips.length).toBeGreaterThan(32)
  expect(strips.find(s => Math.abs(s.x - grip) < .0001)?.y).toBeCloseTo(0)
  expect(strips.find(s => Math.abs(s.x) < .0001)?.y).toBeCloseTo(0)
  expect(strips.some(s => s.y > 20)).toBe(true)
  for (const s of strips) {
    expect(s.y).toBeCloseTo(bambooFlexY(s.x,grip,24))
    expect(s.y + s.slope*s.width).toBeCloseTo(bambooFlexY(s.x+s.width,grip,24))
  }
  expect(strips[0].source).toBe(256)
  expect(strips.at(-1)!.source + strips.at(-1)!.width / rodLayout[0].size * 128).toBeCloseTo(384)
})
it('increases rendered bend with load, and reduced motion removes the extra flex while preserving cast drop', () => {
  const low = render(tensionBend(1,0,false)), high = render(tensionBend(1,1,false))
  expect(Math.max(...high.map(s => s.y))).toBeGreaterThan(Math.max(...low.map(s => s.y)))
  expect(render(tensionBend(1,1,true),10)).toEqual(render(0,10))
})
