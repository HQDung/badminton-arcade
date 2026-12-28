import { describe, expect, it } from 'vitest'
import {
  PVP_CORNER_X,
  PVP_FAR_Z,
  PVP_NEAR_Z,
  pvpCountdownLabel,
  pvpShuttlePoint,
  pvpTimingCue,
  viewCornerX,
  viewSide,
} from './pvpScene.ts'
import type { NextShot } from '../../../multiplayer/protocol.ts'

describe('pvpScene perspective & trajectory', () => {
  it('mirrors horizontal coordinates for guest while keeping host canonical', () => {
    expect(viewSide('left', 'host')).toBe('left')
    expect(viewSide('left', 'guest')).toBe('right')
    expect(viewCornerX('right', 'host')).toBe(PVP_CORNER_X)
    expect(viewCornerX('right', 'guest')).toBe(-PVP_CORNER_X)
  })

  it('computes incoming and outgoing shuttle Z from local player perspective', () => {
    const shotToGuest: NextShot = {
      shotId: 2,
      targetPlayer: 'guest',
      side: 'right',
      launchedAt: 1000,
      contactAt: 2000,
      deadlineAt: 2270,
    }

    // From guest perspective: shuttle comes from far (-Z) to near (+Z)
    const guestStart = pvpShuttlePoint(shotToGuest, 'guest', 1000)
    const guestEnd = pvpShuttlePoint(shotToGuest, 'guest', 2000)
    expect(guestStart.z).toBeCloseTo(PVP_FAR_Z)
    expect(guestEnd.z).toBeCloseTo(PVP_NEAR_Z)
    expect(guestEnd.x).toBeCloseTo(-PVP_CORNER_X)

    // From host perspective: shuttle flies from near (+Z) to far (-Z)
    const hostStart = pvpShuttlePoint(shotToGuest, 'host', 1000)
    const hostEnd = pvpShuttlePoint(shotToGuest, 'host', 2000)
    expect(hostStart.z).toBeCloseTo(PVP_NEAR_Z)
    expect(hostEnd.z).toBeCloseTo(PVP_FAR_Z)
    expect(hostEnd.x).toBeCloseTo(PVP_CORNER_X)
  })

  it('opens timing cue only for the player whose turn it is', () => {
    const shot: NextShot = {
      shotId: 1,
      targetPlayer: 'host',
      side: 'left',
      launchedAt: 1000,
      contactAt: 2000,
      deadlineAt: 2270,
    }
    expect(pvpTimingCue(shot, 'host', 900)).toBe('closed')
    expect(pvpTimingCue(shot, 'host', 1500)).toBe('closed')
    expect(pvpTimingCue(shot, 'host', 1850)).toBe('open')
    expect(pvpTimingCue(shot, 'host', 2010)).toBe('precise')
    expect(pvpTimingCue(shot, 'guest', 2010)).toBe('closed')
  })

  it('formats 5-to-1 and START! countdown labels accurately', () => {
    const startAt = 10_000
    expect(pvpCountdownLabel(null, 5000)).toBeNull()
    expect(pvpCountdownLabel(startAt, 5001)).toBe('5')
    expect(pvpCountdownLabel(startAt, 6001)).toBe('4')
    expect(pvpCountdownLabel(startAt, 7001)).toBe('3')
    expect(pvpCountdownLabel(startAt, 8001)).toBe('2')
    expect(pvpCountdownLabel(startAt, 9001)).toBe('1')
    expect(pvpCountdownLabel(startAt, 10_000)).toBe('START!')
    expect(pvpCountdownLabel(startAt, 10_699)).toBe('START!')
    expect(pvpCountdownLabel(startAt, 10_701)).toBeNull()
  })
})
