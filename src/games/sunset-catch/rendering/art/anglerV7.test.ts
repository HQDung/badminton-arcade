import { expect, it } from 'vitest'
import { makeFishingRun } from '../../gameplay/fishing'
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
  run.feedback = 'whale'
  run.bossLanded = true
  expect(anglerV7Pose(run)).toBe(0)
  expect(anglerV7Pose(run, true)).toBe(0)
  run.phase = 'aim'
  run.feedback = 'minnow'
  run.lastCatchCredited = true
  run.awarded = 10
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

const picture = async (name: string) => (await import('node:fs/promises')).readFile(new URL(`../../../../assets/fishing/flat/angler-${name}.svg`, import.meta.url), 'utf8')
it('draws the angler with curves alone, in the pose of each moment', async () => {
  const faces = { '1-0': 'calm', '2-0': 'heavy', '3-0': 'pull', '4-0': 'sad', '5-0': 'squint', '6-0': 'happy', blink: 'blink', bite: 'bite', 'catch-empty': 'happy' }
  for (const [name, face] of Object.entries(faces)) {
    const svg = await picture(name)
    expect(svg).toContain(`id="face-${face}"`)
    expect(svg).not.toMatch(/crispEdges|NaN|undefined/)
  }
})
it('leans back with bent knees, sweat and clenched teeth in a pull', async () => {
  for (const [name, lean] of [['2-0', 'rotate(-14 238 110)'], ['3-0', 'rotate(-12 238 109)']]) {
    const svg = await picture(name)
    expect(svg).toContain(lean)
    expect(svg).toMatch(/scale\(1 0?\.(85|9)\)/)
    expect(svg.match(/fill="#91f6e6"/g)).toHaveLength(1)
    expect(svg).toContain('fill="#ffffff"')
  }
})
it('holds the rod with both hands in a pull, and always at the grip', async () => {
  for (const pose of [1, 2, 3, 4, 5, 6]) {
    const arm = await picture(`${pose}-1`)
    // The square fist is 8.4 wide about x 264, its upper edge 4 above the palm.
    expect(arm).toMatch(/d="M259\.8 (?:91\.8|92\.2)\d* Q259\.8 (?:89|89\.4) /)
    expect(arm.includes('d="M252.8 91.29 ')).toBe(pose === 2 || pose === 3)
    expect(await picture(`${pose}-2`)).toContain('cx="264" cy="99"')
  }
})
it('replaces only the illustrated catch, retaining the raised hand', async () => {
  const empty = await picture('catch-empty'), full = await picture('6-0')
  for (const svg of [empty, full]) expect(svg).toContain('id="arm-lift"')
  expect(empty).not.toContain('id="held-fish"')
  expect(full).toContain('id="held-fish"')
})
