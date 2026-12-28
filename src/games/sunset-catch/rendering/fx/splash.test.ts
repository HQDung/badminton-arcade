import { describe, expect, it } from 'vitest'
import { createSplash, startSplash } from './splash'
import { updateSplash } from './splash.hot'
describe('splash', () => {
  it('uses a fixed pool and deterministic velocities', () => {
    const a = createSplash(), b = createSplash(), slots = a.particles
    startSplash(a, 100, 42, 50, 1, false); startSplash(b, 100, 42, 50, 1, false)
    expect(a.count).toBe(28); expect(a.particles).toEqual(b.particles); expect(a.particles).toBe(slots)
    for (const p of a.particles) expect(Math.abs(p.vx / p.vy)).toBeLessThanOrEqual(Math.tan(35 * Math.PI / 180))
    startSplash(a, 100, 42, 50, 0, false); expect(a.count).toBe(16)
  })
  it('lands at the surface, ripples for 300ms, then expires', () => {
    const pool = createSplash(); startSplash(pool, 0, 4, 100, 0, false)
    const p = pool.particles[0], land = -2 * p.vy / 360 * 1000
    updateSplash(pool, land + 1); expect(p.landed).toBe(true); expect(p.y).toBeCloseTo(0)
    updateSplash(pool, 2000); expect(pool.active).toBe(false)
  })
  it('uses a brief static ripple for reduced motion', () => {
    const pool = createSplash(); startSplash(pool, 10, 1, 10, 1, true)
    expect(pool.count).toBe(0); updateSplash(pool, 309); expect(pool.active).toBe(true)
    updateSplash(pool, 310); expect(pool.active).toBe(false)
  })
})
it('crosses once per fish, never on repeated renders or the first resized sample', async () => {
  const { splashCrossed } = await import('./splash.hot')
  const pool = createSplash(), fish = {}
  expect(splashCrossed(pool, fish, 120, 100)).toBe(false)
  expect(splashCrossed(pool, fish, 99, 100)).toBe(true)
  expect(splashCrossed(pool, fish, 99, 100)).toBe(false)
  expect(splashCrossed(pool, fish, 120, 100)).toBe(false)
  expect(splashCrossed(pool, fish, 90, 100)).toBe(false)
  pool.previousY = undefined
  expect(splashCrossed(pool, fish, 180, 200)).toBe(false)
  expect(splashCrossed(pool, {}, 90, 100)).toBe(false)
})
it('does not replay the same fish after detaching for a rehook', async () => {
  const { splashCrossed } = await import('./splash.hot')
  const pool = createSplash(), fish = {}
  splashCrossed(pool,fish,120,100)
  expect(splashCrossed(pool,fish,90,100)).toBe(true)
  splashCrossed(pool,null,120,100)
  splashCrossed(pool,fish,120,100)
  expect(splashCrossed(pool,fish,90,100)).toBe(false)
})
it('draws three polygon faces per particle and repeated draw/resize do not change the pool', async () => {
  const { drawSplash } = await import('./splash.hot')
  const pool = createSplash()
  startSplash(pool,0,42,200,1,false)
  updateSplash(pool,100)
  const before = structuredClone(pool)
  let faces = 0
  const ctx = new Proxy({}, { get(_t,key) { return key === 'fill' ? () => faces++ : () => {} }, set() { return true } }) as CanvasRenderingContext2D
  drawSplash(ctx,pool,100,136)
  expect(faces).toBe(3*pool.count)
  drawSplash(ctx,pool,100,322)
  expect(pool).toEqual(before)
  updateSplash(pool,100)
  expect(pool).toEqual(before)
})
it('uses the rendered post-arc fish position and emits once despite repeated frames and pause', async () => {
  const { makeFishingRun } = await import('../../gameplay/fishing')
  const { drawFishing } = await import('../art/fishingArt.hot')
  const run=makeFishingRun(42), pool=createSplash()
  run.caught=run.fish[0]
  run.phase='land'; run.landAt=1000; run.motion=1000; run.hookedAt=0
  run.hookX=320; run.hookY=170
  const canvas={width:640,height:640} as HTMLCanvasElement
  const art={light:canvas,shore:canvas,sea:canvas,fish:canvas}
  const ctx=new Proxy({}, { get() {return () => {}}, set() {return true} }) as CanvasRenderingContext2D
  const draw=() => drawFishing(ctx,canvas,run,false,1,1,null,1,art,0,1,null,null,null,null,null,undefined,false,null,undefined,false,pool)
  draw()
  expect(pool.event ?? 0).toBe(0)
  for (let ms=1010;ms<=1600;ms+=10) {run.motion=ms; draw()}
  expect(pool.event).toBe(1)
  const snapshot=structuredClone(pool)
  draw(); draw()
  expect(pool).toEqual(snapshot)
})
