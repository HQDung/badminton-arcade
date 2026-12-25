import { describe, expect, it } from 'vitest'
import { lilacGrip, trailPaletteForGrip } from './games/badminton/app/grip'
import { gullPose } from './atmosphere.hot'
import { butterflyOffset, formatGateRecord, juiceSipDurationMs, juiceSipProgress, lanternGlowLevel, lobbyIntroDurationMs, lobbyIntroState, sailboatX, visitorStateAt } from './outdoor'
import { route, stalls, startOutside } from './walkmap'

describe('Khu vực ngoài sân (Hướng 1 + Hướng 2) — Hành vi & Không khí', () => {
  it('makes club visitors stop in front of stalls, face the counter, and bounce rhythmically', () => {
    const path = {
      x: -5.3,
      z: 26.8,
      dx: stalls.juice.x + 5.3,
      dz: stalls.juice.z - 26.8,
      pause: 2.6,
      faceHeading: 0,
      pace: 1,
    }
    const len = Math.hypot(path.dx, path.dz)
    // Mid-walk
    const walking = visitorStateAt(Math.round((len * 0.4) * 1000), path, 0, true)
    expect(walking.moving).toBe(true)
    expect(walking.waiting).toBe(false)
    expect(walking.bounceY).toBe(0)

    // Stopped at stall during pause window -> faces stall and bounces rhythmically
    const pausedMs = Math.round((len + 1.1) * 1000)
    const stopped = visitorStateAt(pausedMs, path, 0, true)
    expect(stopped.moving).toBe(false)
    expect(stopped.waiting).toBe(true)
    expect(stopped.heading).toBe(0)
    expect(stopped.x).toBeCloseTo(stalls.juice.x, 3)
    expect(stopped.z).toBeCloseTo(stalls.juice.z, 3)
    // Sample multiple timestamps during pause to confirm rhythmic bobbing > 0
    const maxBounce = Math.max(...[0, 120, 240, 360].map(dt => visitorStateAt(pausedMs + dt, path, 0, true).bounceY))
    expect(maxBounce).toBeGreaterThan(0.05)
  })

  it('lights walkway lanterns warmly as nightFactor rises from afternoon to night', () => {
    expect(lanternGlowLevel(0)).toBe(0)
    expect(lanternGlowLevel(0.15)).toBe(0)
    expect(lanternGlowLevel(0.45)).toBeCloseTo(0.5, 3)
    expect(lanternGlowLevel(0.75)).toBe(1)
    expect(lanternGlowLevel(1)).toBe(1)
  })

  it('drifts horizon sailboats smoothly and flutters voxel butterflies without NaN', () => {
    const x0 = sailboatX(-18, 0.42, 0, 44)
    const x1 = sailboatX(-18, 0.42, 10_000, 44)
    expect(x1).toBeGreaterThan(x0)
    const wrapped = sailboatX(43, 1.0, 5_000, 44)
    expect(wrapped).toBeGreaterThanOrEqual(-44)
    expect(wrapped).toBeLessThan(44)

    const b0 = butterflyOffset(1, 0)
    const b1 = butterflyOffset(1, 500)
    expect(Number.isFinite(b0.dx)).toBe(true)
    expect(b1.dx).not.toBe(b0.dx)
    expect(b1.dy).toBeGreaterThan(0.2)
  })

  it('keeps courtyard walking routes unobstructed to both stalls and near the outdoor practice wall', () => {
    expect(route(startOutside, { x: stalls.juice.x, z: stalls.juice.z }, true).length).toBeGreaterThan(0)
    expect(route(startOutside, { x: stalls.strings.x, z: stalls.strings.z }, true).length).toBeGreaterThan(0)
    expect(route(startOutside, { x: 12.4, z: 36.4 }, true).length).toBeGreaterThan(0)
  })

  it('maps equipped grip color to shuttle trail palette, formats gate best streak board, and completes juice sip cleanly', () => {
    expect(trailPaletteForGrip(undefined)).toBeUndefined()
    expect(trailPaletteForGrip('invalid')).toBeUndefined()
    const lilac = trailPaletteForGrip(lilacGrip)
    expect(lilac).toBeDefined()
    expect(lilac!.rim.every((c) => c >= 0 && c <= 1)).toBe(true)
    expect(lilac!.core.every((c) => c >= 0 && c <= 1)).toBe(true)
    // Lilac blue channel stays higher than green channel (distinct from amber/fire)
    expect(lilac!.rim[2]).toBeGreaterThan(lilac!.rim[1])

    expect(formatGateRecord(0)).toBe('BEST STREAK · NONE YET')
    expect(formatGateRecord(14)).toBe('BEST STREAK ×14')

    expect(juiceSipProgress(undefined, 1000).active).toBe(false)
    const mid = juiceSipProgress(1000, 1000 + juiceSipDurationMs * 0.45)
    expect(mid.active).toBe(true)
    expect(mid.cupLift).toBeGreaterThan(0.8)
    const done = juiceSipProgress(1000, 1000 + juiceSipDurationMs)
    expect(done.active).toBe(false)
    expect(done.cupLift).toBe(0)
  })

  it('drives the ~1.15 s panoramic peninsula intro camera with instant skip and reduced-motion bypass, plus circling seabirds', () => {
    expect(lobbyIntroDurationMs).toBeGreaterThanOrEqual(1000)
    expect(lobbyIntroDurationMs).toBeLessThanOrEqual(1200)
    const start = lobbyIntroState(2000, 2000, false, false)
    expect(start.active).toBe(true)
    expect(start.eased).toBe(0)
    const mid = lobbyIntroState(2000, 2000 + lobbyIntroDurationMs / 2, false, false)
    expect(mid.active).toBe(true)
    expect(mid.eased).toBeGreaterThan(0.5)
    expect(mid.eased).toBeLessThan(1)
    const end = lobbyIntroState(2000, 2000 + lobbyIntroDurationMs, false, false)
    expect(end.active).toBe(false)
    expect(end.eased).toBe(1)
    // Instant skip on tap/drag or reduced motion
    expect(lobbyIntroState(2000, 2100, true, false)).toEqual({ active: false, progress: 1, eased: 1 })
    expect(lobbyIntroState(2000, 2100, false, true)).toEqual({ active: false, progress: 1, eased: 1 })

    const b0 = { x: 0, y: 0, z: 0, yaw: 0, bank: 0 }
    const b1 = { ...b0 }
    gullPose(b0, 0, 0)
    gullPose(b1, 0, 1)
    expect(Number.isFinite(b0.x)).toBe(true)
    expect(b0.y).toBeGreaterThan(10)
    expect(b1.x).not.toBe(b0.x)
  })
})
