import { expect, it } from 'vitest'
import { makeFishingRun } from './fishing'
import { anglerV7Pose } from './fishingArt.hot'
it('selects idle, bite, struggle, advantage, miss and celebration poses', () => {
  const run = makeFishingRun(42)
  expect(anglerV7Pose(run)).toBe(0)
  run.biteEffectMs = 0
  expect(anglerV7Pose(run)).toBe(1)
  run.biteEffectMs = 200
  run.feedback = 'miss'
  run.feedbackAt = run.motion
  expect(anglerV7Pose(run)).toBe(4)
  run.phase = 'celebrate'
  expect(anglerV7Pose(run)).toBe(5)
})
it('stops independent limb motion under reduced motion', async () => {
  const { anglerV7Arm, anglerV7Reel } = await import('./fishingArt.hot')
  const run = makeFishingRun(42)
  run.caught = run.fish[0]
  run.motion = 300
  expect(anglerV7Arm(run, true)).toBe(0)
  expect(anglerV7Reel(run, true)).toBe(0)
  expect(anglerV7Reel(run, false)).not.toBe(0)
})
it('selects low and high tension fight expressions', () => {
  const run = makeFishingRun(42)
  run.phase = 'fight'
  run.caught = run.fish[0]
  run.fightAt = run.motion = 0
  expect(anglerV7Pose(run)).toBe(3)
  run.motion = 100
  run.pullWeight = 10
  expect(anglerV7Pose(run)).toBe(2)
})

it('keeps actual hand and reel pivots fixed at portrait and landscape scales', async () => {
  const { anglerV7Pivot } = await import('./fishingArt.hot')
  for (const scale of [.65, 2.55]) for (const y of [93, 99]) {
    const calls: Array<[string, number, number?]> = []
    const ctx = { translate(x: number, y: number) { calls.push(['t', x, y]) }, scale(x: number,y: number) { calls.push(['s',x,y]) }, rotate(a: number) { calls.push(['r',a]) } } as unknown as CanvasRenderingContext2D
    anglerV7Pivot(ctx, scale, y, .4)
    let x = 264, py = y * scale
    for (const [kind,a,b] of calls.reverse()) {
      if (kind === 't') { x += a; py += b! }
      else if (kind === 's') { x *= a; py *= b! }
      else { const nx = x * Math.cos(a) - py * Math.sin(a); py = x * Math.sin(a) + py * Math.cos(a); x = nx }
    }
    expect(x).toBeCloseTo(264)
    expect(py).toBeCloseTo(y * scale)
  }
})
it('scales bend and reel pitch with tension and disables bending for reduced motion', async () => {
  const { tensionBend, tensionPitch } = await import('./fishingArt.hot')
  expect(tensionBend(1,1,false)).toBe(24)
  expect(tensionBend(1,1,true)).toBe(0)
  expect(tensionBend(.2,.2,false)).toBeLessThan(tensionBend(1,1,false))
  expect(tensionPitch(0)).toBeLessThan(tensionPitch(1))
})

it('keeps one outlined temple sweat drop in the v7 struggle body, including reduced motion', async () => {
  const { readFile } = await import('node:fs/promises')
  const svg = await readFile(new URL('./assets/fishing/voxel/angler-v7-3-0.svg', import.meta.url), 'utf8')
  expect(svg.match(/fill="#91f6e6"/g)).toHaveLength(1)
  expect(svg).toContain('stroke="#30243f" stroke-width="1" d="M259 75h2v4h-2z"')
  expect(svg).toContain('rotate(-12 238 109)')
  const renderer = await readFile(new URL('./fishingArt.hot.ts', import.meta.url), 'utf8')
  expect(renderer).not.toContain('const sweatY')
  expect(renderer).not.toContain('ctx.fillRect(270, sweatY')
})
it('replaces only the illustrated catch, retaining the raised hand and fallback fish', async()=>{
 const {readFile}=await import('node:fs/promises')
 const empty=await readFile(new URL('./assets/fishing/voxel/angler-v7-catch-empty.svg',import.meta.url),'utf8')
 const fallback=await readFile(new URL('./assets/fishing/voxel/angler-v7-6-0.svg',import.meta.url),'utf8')
 expect(empty).not.toContain('fill="#82e5cf"')
 expect(fallback).toContain('fill="#82e5cf"')
 expect(empty).toContain('id="arm-lift"')
 expect(empty).toContain('M224 90H219L209 80H203V86H209L218 98H224Z')
 expect(fallback).not.toContain('M196 72h3v4h-3z')
})
