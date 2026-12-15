import { describe, expect, it } from 'vitest'
import { pondRun } from './fishing'
import { pondStages, regionSize } from './pond.hot'
import { boostHeld, raceStickControls } from './grandPrix'
import { lookTakesClick, shouldRequestLook } from './inputMode'

// Same LCG family as makeFeeds and invariants.test.ts, so every seeded run is reproducible.
const seeded = (seed: number) => {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
}

const targetKinds = new Set(['minnow', 'puffer', 'gold'])
const fresh = { album: 0, motor: false }

describe('fixed bug property — pond lanes (f0f9123)', () => {
  it('opens deeper target and reward lanes by area while hazards and extras keep a clear lane between targets (seed 0x10f1, 40 trials)', () => {
    const next = seeded(0x10f1)
    for (let trial = 0; trial < 40; trial++) {
      const seed = 1 + Math.floor(next() * 100000)
      const maxDeep = [-Infinity, -Infinity, -Infinity, -Infinity]
      const maxBonus = [-Infinity, -Infinity, -Infinity, -Infinity]

      for (let stage = 1; stage <= 16; stage++) {
        const level = pondStages[stage - 1]!
        if (level.boss || level.coast) continue
        const area = Math.floor((stage - 1) / regionSize)
        const run = pondRun(seed, fresh, stage)
        const targets = run.fish.filter((f) => !f.visitor && targetKinds.has(f.kind))
        const ys = targets.map((f) => f.y).sort((a, b) => a - b)
        expect(targets.length).toBeGreaterThanOrEqual(3)
        const shallow = ys[0]!
        const middle = ys[1]!
        const deep = ys.at(-1)!
        expect(middle).toBeGreaterThan(shallow + 30)
        expect(deep).toBeGreaterThan(middle + 30)
        for (const y of ys) {
          expect(Number.isFinite(y)).toBe(true)
          expect(y).toBeGreaterThanOrEqual(170)
          expect(y).toBeLessThanOrEqual(460)
        }
        if (ys.length === 4) {
          const extra = ys[2]!
          expect(extra).toBeGreaterThan(middle + 30)
          expect(extra).toBeLessThan(deep - 30)
        }

        const hazard = run.fish.find((f) => f.kind === level.hazard)
        if (level.hazard) {
          expect(hazard).toBeDefined()
          if (stage === 2) {
            // Tutorial bomb sits between the two puffer lanes, with clearance on both sides.
            expect(hazard!.y).toBeGreaterThan(middle + 30)
            expect(hazard!.y).toBeLessThan(deep - 30)
          } else {
            expect(hazard!.y).toBeGreaterThan(shallow + 30)
            expect(hazard!.y).toBeLessThan(middle - 30)
          }
        }

        const visitor = run.fish.find((f) => f.visitor)
        if (level.bonus === 'shield') {
          const shield = run.fish.find((f) => f.kind === 'shield')
          expect(shield).toBeDefined()
          expect(shield!.y).toBeLessThan(shallow)
        } else if (level.bonus) {
          expect(visitor).toBeDefined()
          expect(visitor!.y).toBeGreaterThan(deep + 20)
          expect(visitor!.y).toBeLessThanOrEqual(500)
          maxBonus[area] = Math.max(maxBonus[area]!, visitor!.y)
        }
        maxDeep[area] = Math.max(maxDeep[area]!, deep)
      }

      // As the pond opens up, the deepest target lane reaches deeper early and
      // reward lanes keep moving deeper; neither goes backwards.
      expect(maxDeep[1]).toBeGreaterThan(maxDeep[0])
      expect(maxDeep[2]).toBeGreaterThan(maxDeep[1])
      expect(maxDeep[3]).toBeGreaterThanOrEqual(maxDeep[2])
      for (let area = 1; area < 4; area++) {
        expect(maxBonus[area]).toBeGreaterThan(maxBonus[area - 1])
      }
    }
  })
})

describe('fixed bug property — touch race controls (e393efa)', () => {
  it('steers within [-1, 1], boosts only at full up (y >= 0.8), and keeps boost while either keyboard or pad is held (seed 0x7ace, 200 trials)', () => {
    const next = seeded(0x7ace)
    const specials = [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, 0.8, 0.7999999, -0.8, 1, -1, 0]
    for (let trial = 0; trial < 200; trial++) {
      const x = trial % 17 === 0 ? specials[Math.floor(next() * specials.length)]! : next() * 6 - 3
      const y = trial % 19 === 0 ? specials[Math.floor(next() * specials.length)]! : next() * 2.4 - 0.4
      const controls = raceStickControls(x, y)
      const expectedSteer = Number.isFinite(x) ? Math.max(-1, Math.min(1, x)) : 0
      expect(Number.isFinite(controls.steer)).toBe(true)
      expect(controls.steer).toBeGreaterThanOrEqual(-1)
      expect(controls.steer).toBeLessThanOrEqual(1)
      expect(controls.steer).toBe(expectedSteer)
      expect(controls.boost).toBe(Number.isFinite(y) && y >= 0.8)
      expect(raceStickControls(x, Number.NaN).steer).toBe(expectedSteer)
      expect(raceStickControls(x, 0.8 - 1e-9).boost).toBe(false)
      expect(raceStickControls(x, 0.8).boost).toBe(true)
      expect(raceStickControls(x, Number.NaN).boost).toBe(false)

      for (const keyDown of [false, true]) {
        for (const padDown of [false, true]) {
          expect(boostHeld(keyDown, padDown)).toBe(keyDown || padDown)
        }
      }
      expect(boostHeld(false, true), 'pad boost alone must survive the keyboard sync').toBe(true)
    }
  })
})

describe('fixed bug property — lobby pointer-lock click fallback (20a2e36)', () => {
  it('requests pointer lock only on unlocked supported desktop past retryAt, and swallows a click only when a request is pending or granted (seed 0x10c, 200 trials)', () => {
    const next = seeded(0x10c)
    const modes = ['desktop', 'touch'] as const
    for (let trial = 0; trial < 200; trial++) {
      const mode = modes[Math.floor(next() * 2)]!
      const menuOpen = next() < 0.5
      const locked = next() < 0.5
      const supported = next() < 0.5
      const retryAt = Math.floor(next() * 5) * 1000
      const now = Math.floor(next() * 5) * 1000
      const expectedRequest = mode === 'desktop' && !menuOpen && !locked && supported && now >= retryAt
      const requested = shouldRequestLook(mode, menuOpen, locked, supported, retryAt, now)
      expect(requested).toBe(expectedRequest)
      if (!expectedRequest) expect(requested).toBe(false)

      const granted = requested && next() < 0.35
      const failed = requested ? !granted && next() < 0.5 : next() < 0.5
      const takesClick = lookTakesClick(granted, requested, failed)
      expect(takesClick).toBe(granted || (requested && !failed))
      if (!requested) expect(takesClick, 'no lock request means the click walks').toBe(false)
      if (requested && failed && !granted) expect(takesClick, 'a refused request must fall back to click-to-walk').toBe(false)
      if (granted) expect(takesClick).toBe(true)

      for (const g of [false, true]) {
        for (const r of [false, true]) {
          for (const f of [false, true]) {
            expect(lookTakesClick(g, r, f)).toBe(g || (r && !f))
          }
        }
      }
    }
    expect(shouldRequestLook('desktop', false, false, true, 1200, 1199)).toBe(false)
    expect(shouldRequestLook('desktop', false, false, true, 1200, 1200)).toBe(true)
    expect(shouldRequestLook('desktop', false, false, false, 0, 1000)).toBe(false)
    expect(shouldRequestLook('touch', false, false, true, 0, 1000)).toBe(false)
  })
})
