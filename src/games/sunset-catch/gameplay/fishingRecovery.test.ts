// @vitest-environment happy-dom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { bindCanvasRecovery, createRecoveryController, ensureSurfaceTransform } from './fishingRecovery'
import { paintCoastAtlas } from '../rendering/art/voyageArt'
import { pondStages } from '../modes/pond/pond.hot'

describe('Sunset Catch canvas and lifecycle recovery', () => {
  it('does not preventDefault on Canvas2D contextlost, tracks lost/restored state, and cleans up listeners', () => {
    const canvas = document.createElement('canvas')
    const onLost = vi.fn()
    const onRestored = vi.fn()
    const rec = bindCanvasRecovery(canvas, { onLost, onRestored })

    const lostEvent = new Event('contextlost', { cancelable: true })
    canvas.dispatchEvent(lostEvent)
    expect(lostEvent.defaultPrevented).toBe(false)
    expect(rec.isLost()).toBe(true)
    expect(onLost).toHaveBeenCalledTimes(1)

    canvas.dispatchEvent(new Event('contextrestored'))
    expect(rec.isLost()).toBe(false)
    expect(onRestored).toHaveBeenCalledTimes(1)

    rec.dispose()
    canvas.dispatchEvent(new Event('contextlost', { cancelable: true }))
    canvas.dispatchEvent(new Event('contextrestored'))
    expect(onLost).toHaveBeenCalledTimes(1)
    expect(onRestored).toHaveBeenCalledTimes(1)

    // WebGL context loss keeps preventDefault strictly on webglcontextlost handlers
    const pondLightSrc = readFileSync(resolve(process.cwd(), 'src/games/sunset-catch/rendering/lagoon/pondLight.ts'), 'utf8')
    expect(pondLightSrc).toMatch(/function handleLost\(event: Event\)\s*\{\s*event\.preventDefault\(\)/)
    expect(pondLightSrc).toContain("addEventListener('webglcontextlost', handleLost)")
    const sunsetSrc = readFileSync(resolve(process.cwd(), 'src/games/sunset-catch/ui/SunsetCatch.tsx'), 'utf8')
    expect(sunsetSrc).toContain('if (!lagoon.current.lost) rebuildGearRef.current?.()')
    expect(sunsetSrc).toContain('if (!needsGear || !renderer || renderer.atlas || renderer.lost) return')
  })

  it('restores surface transform when reset from 4.97 back to identity 1', () => {
    let a = 1
    let d = 1
    let e = 0
    let f = 0
    const ctx = {
      imageSmoothingEnabled: true,
      getTransform: () => ({ a, b: 0, c: 0, d, e, f }),
      setTransform: vi.fn((na: number, _nb: number, _nc: number, nd: number, ne: number, nf: number) => {
        a = na; d = nd; e = ne; f = nf
      }),
    } as unknown as CanvasRenderingContext2D

    expect(ensureSurfaceTransform(ctx, 4.97)).toBe(true)
    expect(ctx.setTransform).toHaveBeenCalledWith(4.97, 0, 0, 4.97, 0, 0)
    expect(ctx.imageSmoothingEnabled).toBe(false)
    expect(ensureSurfaceTransform(ctx, 4.97)).toBe(false)
  })

  it('defers restore while hidden, rebuilds on visible/pageshow, redraws when done, and never duplicates rAF loops', () => {
    let hidden = false
    let done = false
    let nextId = 1
    const active = new Set<number>()
    const resetClock = vi.fn()
    const onRestore = vi.fn()
    const onDraw = vi.fn()
    const scheduleFrame = vi.fn(() => {
      const id = nextId++
      active.add(id)
      return id
    })
    const cancelFrame = vi.fn((id: number) => { active.delete(id) })

    const ctrl = createRecoveryController({
      isHidden: () => hidden,
      isDone: () => done,
      resetClock,
      onRestore,
      onDraw,
      scheduleFrame,
      cancelFrame,
    })

    // Start loop once
    ctrl.onVisibilityChange()
    expect(active.size).toBe(1)
    expect(onDraw).toHaveBeenCalledTimes(1)

    // Hide screen -> stop loop, reset clock
    hidden = true
    ctrl.onVisibilityChange()
    expect(active.size).toBe(0)
    expect(resetClock).toHaveBeenCalledTimes(2)

    // contextrestored while hidden -> defer rebuild, do NOT draw while hidden
    ctrl.onAssetRestored(true)
    expect(ctrl.pendingRestore).toBe(true)
    expect(ctrl.pendingRebuild).toBe(true)
    expect(onRestore).toHaveBeenCalledTimes(0)

    // Return visible -> flush deferred rebuild + start exactly 1 loop
    hidden = false
    ctrl.onVisibilityChange()
    expect(onRestore).toHaveBeenCalledTimes(1)
    expect(onRestore).toHaveBeenLastCalledWith(true)
    expect(active.size).toBe(1)

    // Gear/asset lost while hidden (atlas cleared to undefined) still forces rebuild on return
    hidden = true
    ctrl.onVisibilityChange()
    ctrl.onAssetLost(true)
    expect(ctrl.pendingRestore).toBe(true)
    expect(ctrl.pendingRebuild).toBe(true)
    expect(onRestore).toHaveBeenCalledTimes(1)
    hidden = false
    ctrl.onVisibilityChange()
    expect(onRestore).toHaveBeenCalledTimes(2)
    expect(onRestore).toHaveBeenLastCalledWith(true)
    expect(active.size).toBe(1)

    // pageshow (bfcache / silent wipe) -> cancel prior loop, rebuild caches, start exactly 1 loop
    ctrl.onPageShow()
    expect(onRestore).toHaveBeenCalledTimes(3)
    expect(onRestore).toHaveBeenLastCalledWith(true)
    expect(active.size).toBe(1)

    // Even when run is done (or paused), pageshow still restores & redraws without scheduling rAF
    done = true
    ctrl.onPageShow()
    expect(onRestore).toHaveBeenCalledTimes(4)
    expect(active.size).toBe(0)

    ctrl.dispose()
    expect(ctrl.pendingRestore).toBe(false)
    expect(ctrl.pendingRebuild).toBe(false)
  })

  it('repaints coast fallback atlas cleanly after a silent dimension reset', () => {
    const calls: string[] = []
    const mockCtx = {
      fillStyle: '',
      setTransform: () => calls.push('setTransform'),
      clearRect: () => calls.push('clearRect'),
      scale: () => calls.push('scale'),
      fillRect: () => calls.push('fillRect'),
      beginPath: () => {},
      moveTo: () => {},
      lineTo: () => {},
      closePath: () => {},
      fill: () => {},
      stroke: () => {},
      arc: () => {},
      ellipse: () => {},
      save: () => {},
      restore: () => {},
      translate: () => {},
    }
    const canvas = document.createElement('canvas')
    canvas.getContext = (() => mockCtx) as unknown as typeof canvas.getContext

    const coast = pondStages[29].coast!
    expect(paintCoastAtlas(canvas, { coast })).toBe(true)
    expect(canvas.width).toBe(256)
    expect(canvas.height).toBe(384)
    expect(calls[0]).toBe('setTransform')
    expect(calls[1]).toBe('clearRect')
    expect(calls[2]).toBe('scale')
    expect(calls.filter(c => c === 'fillRect').length).toBeGreaterThan(20)
  })
})
