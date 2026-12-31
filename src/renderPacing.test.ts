import { describe, expect, it } from 'vitest'
import { makeGovernor, canvasSharpSteps } from './perf'
import { concertNeedsFullRate, drawDue, lobbyRenderFps } from './renderPacing.hot'
import { concertStageAnchor, concertStageReach } from './games/tuan-tour/layout'
import { startOutside } from './walkmap'

describe('lobby pacing', () => {
  it.each([60, 90, 120])('paces dirty frames at %i Hz without gating elapsed time', refresh => {
    for (const target of [15, 20, 30, 60]) {
      const pacing = { fps: 0, next: 0 }
      const dt = 1000 / refresh
      let draws = 0
      let simulatedMs = 0
      for (let tick = 0; tick < refresh * 5; tick++) {
        simulatedMs += dt
        if (drawDue(pacing, tick * dt, target, false)) draws++
      }
      expect(draws).toBe(target * 5)
      expect(simulatedMs).toBeCloseTo(5000)
    }
  })

  it('caps outdoor idle (10 FPS mobile after 3 s), walking, races, and previously uncapped states at 60 FPS', () => {
    expect(lobbyRenderFps(true, false, true, false, false)).toBe(15)
    expect(lobbyRenderFps(true, false, true, false, false, 2999)).toBe(15)
    expect(lobbyRenderFps(true, false, true, false, false, 3000)).toBe(10)
    expect(lobbyRenderFps(false, false, true, false, false)).toBe(20)
    expect(lobbyRenderFps(false, false, true, false, false, 5000)).toBe(20)
    expect(lobbyRenderFps(true, false, true, false, true)).toBe(30)
    expect(lobbyRenderFps(false, false, true, false, true)).toBe(60)
    expect(lobbyRenderFps(true, true, false, true, false)).toBe(60)
    expect(lobbyRenderFps(true, false, true, true, false)).toBe(60)
    expect(lobbyRenderFps(true, false, false, false, true)).toBe(60)
  })

  it('paces spawn and walking even with a visible concert, and keeps full rate on the platform', () => {
    const { x, z } = startOutside
    expect(z).toBeGreaterThan(concertStageReach.z0)
    expect(z).toBeLessThan(concertStageReach.z1)
    const active = concertNeedsFullRate(true, x, z)
    expect(lobbyRenderFps(false, false, true, active, false)).toBe(20)
    expect(lobbyRenderFps(false, false, true, active, true)).toBe(60)
    expect(lobbyRenderFps(true, false, true, active, false)).toBe(15)
    expect(lobbyRenderFps(true, false, true, active, true)).toBe(30)
    expect(concertNeedsFullRate(true, concertStageAnchor.x, concertStageAnchor.z)).toBe(true)
    expect(concertNeedsFullRate(false, concertStageAnchor.x, concertStageAnchor.z)).toBe(false)
  })

  it('draws on input, mode change and resume, without catching up missed draws', () => {
    const pacing = { fps: 0, next: 0 }
    expect(drawDue(pacing, 0, 15, false)).toBe(true)
    expect(drawDue(pacing, 10, 15, false)).toBe(false)
    expect(drawDue(pacing, 12, 15, true)).toBe(true)
    expect(drawDue(pacing, 20, 30, false)).toBe(true)
    expect(drawDue(pacing, 30, 60, false)).toBe(true)
    expect(drawDue(pacing, 10_000, 60, false)).toBe(true)
    expect(drawDue(pacing, 10_001, 60, false)).toBe(false)
    expect(drawDue(pacing, 10_002, 0, false)).toBe(true)
    expect(drawDue(pacing, 10_003, 15, false)).toBe(true)
  })

  it('uses raw tick time after draws to distinguish pacing from a slow device', () => {
    const changes: number[] = []
    const governor = makeGovernor(level => changes.push(level), 1, left => changes.push(left))
    const pacing = { fps: 0, next: 0 }
    let previousDraw = false
    let now = 0
    for (const dt of [1000 / 60, 40]) {
      for (let tick = 0; tick < 1800; tick++) {
        now += dt
        if (previousDraw) governor.frame(dt)
        previousDraw = drawDue(pacing, now, 15, false)
      }
      expect(changes).toEqual(dt < 20 ? [] : [0, 1, 2, 3])
    }
  })
})

describe('3D canvas pixel budget', () => {
  it('preserves common Retina and mobile sizes', () => {
    expect(canvasSharpSteps(1440, 900, 2, false, 2).at(-1)).toBe(2)
    expect(canvasSharpSteps(390, 844, 3, true, 2).at(-1)).toBe(1.4)
  })

  it('recomputes for resize and DPR, with the same governor ceiling and a 1x floor', () => {
    const width = 2560, height = 1440
    const capped = canvasSharpSteps(width, height, 2, false, 2).at(-1)!
    expect(Math.floor(width * capped) * Math.floor(height * capped)).toBeLessThanOrEqual(6_500_000)
    expect(capped).toBeGreaterThan(1)
    expect(canvasSharpSteps(3840, 2160, 2, false, 2).at(-1)).toBe(1)
    expect(canvasSharpSteps(width, height, 1, false, 2).at(-1)).toBe(1)
    expect(canvasSharpSteps(1440, 900, 2, false, 1.4).at(-1)).toBe(1.4)
  })
})
