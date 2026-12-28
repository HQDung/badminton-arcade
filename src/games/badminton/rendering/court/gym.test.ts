import { describe, expect, it } from 'vitest'
import { signYaw } from './gym'

describe('club signs', () => {
  it('keeps old calls that pass the shuttle emblem in the yaw slot', () => {
    // Older call sites handed the emblem flag to the yaw slot.
    expect(signYaw(true)).toEqual({ yaw: 0, shuttleIcon: true })
    expect(signYaw(false)).toEqual({ yaw: 0, shuttleIcon: false })
    // The current call passes a yaw and the emblem separately.
    expect(signYaw(Math.PI / 2, true)).toEqual({ yaw: Math.PI / 2, shuttleIcon: true })
    expect(signYaw(0)).toEqual({ yaw: 0, shuttleIcon: false })
    expect(signYaw(-1.2)).toEqual({ yaw: -1.2, shuttleIcon: false })
  })
})
