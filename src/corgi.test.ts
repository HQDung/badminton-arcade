import { expect, it, vi } from 'vitest'
import { makeFishingRun } from './fishing'
import { paintHarbour } from './voxelCatch.hot'
import { readFileSync } from 'node:fs'
function context() {
  return { fillRect: vi.fn(), save: vi.fn(), restore: vi.fn(), translate: vi.fn(), scale: vi.fn(), drawImage: vi.fn() } as unknown as CanvasRenderingContext2D
}
it('draws the projected corgi once at the existing pier anchor', () => {
  const ctx=context(), run=makeFishingRun(42), sprite={} as HTMLCanvasElement
  paintHarbour(ctx,run,0,1,0,150,-1,false,264,sprite)
  expect(ctx.drawImage).toHaveBeenCalledExactlyOnceWith(sprite,-31,-52,62,52)
  expect(ctx.translate).toHaveBeenCalledWith(53,134)
})
it('keeps feet still in reduced motion and has a corgi fallback without an asset', () => {
  const ctx=context(), run=makeFishingRun(42)
  run.feedback='minnow'
  paintHarbour(ctx,run,1,1,0,150,320,true)
  expect(ctx.translate).toHaveBeenCalledWith(53,134)
  expect(ctx.drawImage).not.toHaveBeenCalled()
  expect(ctx.fillRect).toHaveBeenCalledWith(16,-21,5,7)
})
it('ships the approved source and its projected sprite', () => {
  expect(readFileSync('src/assets/fishing/forma/corgi.forma','utf8')).toContain('gold')
  expect(readFileSync('src/assets/fishing/voxel/corgi.svg','utf8')).toContain('<polygon')
})
