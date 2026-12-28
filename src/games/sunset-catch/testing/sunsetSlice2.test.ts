import { describe, expect, it } from 'vitest'
import { pondRun } from '../gameplay/fishing'
import {
  floatDepthY,
  isFloatLit,
  isFloatStage,
  isKeyOrbStage,
  missionSide,
  recordCatch,
  useTool,
} from '../modes/voyage/voyage.hot'
import { chestMouthOffset, chestMouthX, chestMouthY } from '../rendering/art/voyageArt.hot'

const fresh = { motor: false, album: 0 }

describe('Slice 2: Float stages (26, 58, 94, 102)', () => {
  it.each([26, 58, 94, 102])('tracks float light state and charges on stage %i', stage => {
    expect(isFloatStage(stage)).toBe(true)
    const run = pondRun(42, fresh, stage)
    const v = run.voyage!
    const lantern = run.fish.find(f => f.tool === 'float')!
    expect(isFloatLit(run)).toBe(false)

    v.warnToolAt = 100
    run.motion = 200
    useTool(run, lantern)
    expect(isFloatLit(run)).toBe(true)
    expect(v.charges).toBeGreaterThan(0)
    expect(v.warnToolAt).toBeUndefined()
  })

  it('enforces f.y >= floatDepthY (320) scoring on stage 58 while keeping stage 94 unblocked by depth', () => {
    const r58 = pondRun(42, fresh, 58)
    const f58 = r58.fish.find(f => Boolean(f.species) && !f.tool)!
    useTool(r58, r58.fish.find(f => f.tool === 'float')!)
    r58.voyage!.contact = 200
    f58.y = floatDepthY - 20
    recordCatch(r58, f58)
    expect(r58.voyage!.progress).toBe(0)
    f58.y = floatDepthY
    recordCatch(r58, f58)
    expect(r58.voyage!.progress).toBe(1)

    const r94 = pondRun(42, fresh, 94)
    const f94 = r94.fish.find(f => Boolean(f.species) && !f.tool)!
    useTool(r94, r94.fish.find(f => f.tool === 'float')!)
    r94.voyage!.contact = 200
    f94.y = floatDepthY - 80
    recordCatch(r94, f94)
    expect(r94.voyage!.progress).toBe(1)
  })
})

describe('Slice 2: Key & Orb stages (38, 50, 78, 82)', () => {
  it.each([38, 50, 78])('records unlock metadata and marks target fish on stage %i', stage => {
    expect(isKeyOrbStage(stage)).toBe(true)
    const run = pondRun(42, fresh, stage)
    const v = run.voyage!
    const toolFish = run.fish.find(f => f.tool === 'orb' || f.tool === 'key')!
    v.warnToolAt = 100
    run.motion = 250
    useTool(run, toolFish)
    expect(v.unlockAt).toBe(250)
    expect(v.unlockGate === 0 || v.unlockGate === 1).toBe(true)
    const expectedX = stage === 38 ? (v.unlockGate ? 520 : 120) : chestMouthX(v.unlockGate!)
    expect(v.unlockX).toBe(expectedX)
    expect(v.warnToolAt).toBeUndefined()
    expect(v.marked).toBeDefined()
  })

  it('aligns left and right chest mouth coordinates with sprite seam', () => {
    expect(chestMouthX(0)).toBe(114)
    expect(chestMouthX(1)).toBe(526)
    expect(chestMouthX(0) + chestMouthX(1)).toBe(640)
    expect(chestMouthY(136, 384)).toBeCloseTo(136 + 384 - chestMouthOffset, 3)
  })

  it('opens timed gate and records guide target metadata on stage 82', () => {
    const run = pondRun(42, fresh, 82)
    const v = run.voyage!
    const orb = run.fish.find(f => f.tool === 'orb')!
    orb.x = 120
    run.motion = 300
    useTool(run, orb)
    expect(v.unlockAt).toBe(300)
    expect(v.unlockGate).toBe(0)
    expect(v.gates[0]).toBeGreaterThan(300)
    expect(v.unlockX).toBe(120)
  })
})

describe('Slice 2: Stage 74 hides firstCatch until pair complete or light expires', () => {
  it('keeps firstCatch hidden through the lit window and respawns after pair completion', () => {
    const run = pondRun(42, fresh, 74)
    const v = run.voyage!
    const [a, b] = run.fish.filter(f => Boolean(f.species) && !f.tool)
    const pearl = run.fish.find(f => f.tool === 'pearl')!
    run.motion = 0
    useTool(run, pearl)
    const expiry = v.until

    v.contact = 500
    v.pending = missionSide(run, a, 500, a.x)
    run.motion = 900
    recordCatch(run, a)
    expect(v.firstCatch).toBe(a)
    expect(a.readyAt).toBeGreaterThanOrEqual(expiry)

    // Completing the pair allows the first fish to respawn shortly after
    v.contact = 2000
    v.pending = missionSide(run, b, 2000, b.x)
    run.motion = 2400
    recordCatch(run, b)
    expect(v.progress).toBe(1)
    expect(v.firstCatch).toBeUndefined()
    expect(a.readyAt).toBeLessThanOrEqual(run.motion + 1200)
  })
})
