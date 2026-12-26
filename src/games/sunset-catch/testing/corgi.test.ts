import { expect, it } from 'vitest'
import { makeFishingRun } from '../gameplay/fishing'
import { paintHarbour } from '../rendering/fx/voxelCatch.hot'
import { readFileSync } from 'node:fs'
import { pen as context } from './pen'
it('draws the projected corgi once at the existing pier anchor', () => {
  const ctx=context(), run=makeFishingRun(42), sprite={} as HTMLCanvasElement
  paintHarbour(ctx,run,0,1,0,150,-1,false,264,sprite)
  expect(ctx.drawImage).toHaveBeenCalledExactlyOnceWith(sprite,-31,-51,62,52)
  expect(ctx.translate).toHaveBeenCalledWith(53,134)
})
it('keeps feet still in reduced motion and has a corgi fallback without an asset', () => {
  const ctx=context(), run=makeFishingRun(42)
  run.feedback='minnow'
  paintHarbour(ctx,run,1,1,0,150,320,true)
  expect(ctx.translate).toHaveBeenCalledWith(53,134)
  expect(ctx.drawImage).not.toHaveBeenCalled()
  expect(ctx.ellipse).toHaveBeenCalledWith(14,-19,2.4,3,0,0,Math.PI*2)
})
it('ships the approved source and its projected sprite', () => {
  expect(readFileSync('src/assets/fishing/forma/corgi.forma','utf8')).toContain('gold')
  expect(readFileSync('src/assets/fishing/voxel/corgi-248.png').subarray(1,4).toString()).toBe('PNG')
  expect(readFileSync('src/assets/fishing/flat/corgi.svg','utf8')).toContain('viewBox="0 0 148 124"')
})

it('uses uniform scaling in landscape and grants tall Bamboo more room', () => {
  const run=makeFishingRun(42), ctx=context()
  paintHarbour(ctx,run,0,.65,0,150,320,false,233)
  const landscape=ctx.scale.mock.calls[0]
  expect(landscape[0]).toBe(landscape[1])
  const tall=context()
  paintHarbour(tall,run,0,2.55,0,150,320,false,233)
  const scale=tall.scale.mock.calls[0]
  expect(scale[0]).toBe(scale[1])
  const space=320+(233-45-320)*1.95
  expect(scale[0]).toBeCloseTo((space-4)/62)
})

it('slides tall Bamboo and its burst smoothly left without changing size or floor', () => {
  const run=makeFishingRun(42)
  run.feedback='minnow'
  for (const zoom of [1.85,1.9,1.95]) {
    const ctx=context(), baseline=context()
    paintHarbour(ctx,run,0,zoom,0,150,320,false,233)
    paintHarbour(baseline,run,0,zoom,0,150,320,false,234)
    const space=320+(233-45-320)*zoom
    const shift=5*Math.min(1,Math.max(0,(zoom-1.85)/.1))
    expect(ctx.translate).toHaveBeenCalledWith(Math.min(53*zoom,space/2)-shift,150-39*zoom)
    expect(ctx.scale).toHaveBeenCalledWith((space-4)/62,(space-4)/62)
    const burst=ctx.ellipse.mock.calls.slice(-14)
    const original=baseline.ellipse.mock.calls.slice(-14)
    expect(burst[0][0]).toBeCloseTo(original[0][0]-shift)
  }
})

it('keeps the approved flat ground projection for both pairs of feet', () => {
  expect(readFileSync('scripts/project-corgi.py','utf8')).toContain('(x+z)*.015')
  expect(readFileSync('scripts/project-corgi.py','utf8')).not.toContain('(x+z)*.24')
})

it('shows thin foot contact only at rest, landing or reduced motion', () => {
  const run=makeFishingRun(42)
  run.feedback='minnow'
  for (const age of [0,640]) {
    const ctx=context()
    paintHarbour(ctx,run,0,.65,0,150,age,false)
    expect(ctx.ellipse).toHaveBeenCalledWith(-14,.4,9,1.4,0,0,Math.PI*2)
    expect(ctx.ellipse).toHaveBeenCalledWith(13,.4,10,1.4,0,0,Math.PI*2)
  }
  const airborne=context()
  paintHarbour(airborne,run,0,.65,0,150,320,false)
  expect(airborne.ellipse).not.toHaveBeenCalledWith(-14,.4,9,1.4,0,0,Math.PI*2)
  const reduced=context()
  paintHarbour(reduced,run,0,.65,0,150,320,true)
  expect(reduced.ellipse).toHaveBeenCalledWith(-14,.4,9,1.4,0,0,Math.PI*2)
})

it('hides both the corgi sprite and its vector fallback when hideCorgi is true', () => {
  const ctx=context(), run=makeFishingRun(42), sprite={} as HTMLCanvasElement
  paintHarbour(ctx,run,0,1,0,150,-1,false,246,sprite,true)
  expect(ctx.drawImage).not.toHaveBeenCalled()
  expect(ctx.ellipse).not.toHaveBeenCalledWith(-14,.4,9,1.4,0,0,Math.PI*2)
  expect(ctx.ellipse).not.toHaveBeenCalledWith(14,-19,2.4,3,0,0,Math.PI*2)
  const fallback=context()
  paintHarbour(fallback,run,0,1,0,150,-1,false,253,undefined,true)
  expect(fallback.ellipse).not.toHaveBeenCalledWith(14,-19,2.4,3,0,0,Math.PI*2)
})
