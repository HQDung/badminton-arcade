import { describe, expect, it } from 'vitest'
import {
  cancelHarryActions, createHarryActionState, H_AIM, H_FLASH, H_POSE_COUNT, H_RECOIL, H_RELOAD, H_SPECIAL,
  H_TORSO_YAW, harryActionBusy, HARRY_FIRE_AIMED_TOTAL, HARRY_FIRE_CARRY_TOTAL, HARRY_RELOAD_TOTAL,
  HARRY_SPECIAL_TOTAL, startHarryAction, stepHarryAction, toggleHarryAim,
} from './harryActions'
import { harryHudActions } from './harryActions'

const pose = new Float64Array(H_POSE_COUNT)
const at = (state: ReturnType<typeof createHarryActionState>, ms: number) => stepHarryAction(state, ms, pose)

describe('shared Harry timed pose controller', () => {
  it('toggles the two-handed aim stance and blocks one-shots on top of each other', () => {
    const state = createHarryActionState()
    expect(harryActionBusy(state)).toBe(false)
    expect(toggleHarryAim(state)).toBe(true)
    expect(state.aiming).toBe(true)
    at(state, 1000)
    expect(pose[H_AIM]).toBe(1)
    expect(startHarryAction(state, 'fire', 1000)).toBe(true)
    expect(harryActionBusy(state)).toBe(true)
    expect(toggleHarryAim(state)).toBe(false)
    expect(startHarryAction(state, 'reload', 1010)).toBe(false)
    cancelHarryActions(state)
    expect(harryActionBusy(state)).toBe(false)
    expect(state.aiming).toBe(false)
    at(state, 1020)
    expect(pose[H_AIM]).toBe(0)
    expect(pose[H_FLASH]).toBe(0)
  })

  it('fires from carry with a lift, flash, recoil and return to carry', () => {
    const state = createHarryActionState()
    expect(startHarryAction(state, 'fire', 1000)).toBe(true)
    at(state, 1080)
    expect(pose[H_AIM]).toBeGreaterThan(0)
    expect(pose[H_AIM]).toBeLessThan(1)
    expect(pose[H_FLASH]).toBe(0)
    at(state, 1200)
    expect(pose[H_AIM]).toBe(1)
    expect(pose[H_FLASH]).toBeGreaterThan(0)
    expect(pose[H_RECOIL]).toBeGreaterThan(0)
    at(state, 1400)
    expect(pose[H_RECOIL]).toBe(0)
    at(state, 1000 + (HARRY_FIRE_CARRY_TOTAL + 0.02) * 1000)
    expect(state.action).toBe('none')
    expect(state.aiming).toBe(false)
    expect(pose[H_AIM]).toBe(0)
    expect(pose[H_FLASH]).toBe(0)
  })

  it('reuses Fire from the raised aim pose without repeating the lift', () => {
    const state = createHarryActionState()
    toggleHarryAim(state)
    expect(startHarryAction(state, 'fire', 2000)).toBe(true)
    at(state, 2030)
    expect(pose[H_AIM]).toBe(1)
    expect(pose[H_FLASH]).toBeGreaterThan(0)
    expect(pose[H_RECOIL]).toBeGreaterThan(0)
    at(state, 2000 + (HARRY_FIRE_AIMED_TOTAL + 0.02) * 1000)
    expect(state.action).toBe('none')
    expect(state.aiming).toBe(true)
    expect(pose[H_AIM]).toBe(1)
    expect(HARRY_FIRE_AIMED_TOTAL).toBeLessThan(HARRY_FIRE_CARRY_TOTAL)
  })

  it('draws the prop in for Reload and returns to the previous aim stance', () => {
    const state = createHarryActionState()
    toggleHarryAim(state)
    expect(startHarryAction(state, 'reload', 3000)).toBe(true)
    at(state, 3180)
    expect(pose[H_RELOAD]).toBeGreaterThan(0)
    expect(pose[H_FLASH]).toBe(0)
    at(state, 3000 + (HARRY_RELOAD_TOTAL + 0.02) * 1000)
    expect(state.action).toBe('none')
    expect(state.aiming).toBe(true)
    expect(pose[H_RELOAD]).toBe(0)
    expect(pose[H_AIM]).toBe(1)
    toggleHarryAim(state)
    expect(startHarryAction(state, 'reload', 4200)).toBe(true)
    at(state, 4200 + (HARRY_RELOAD_TOTAL + 0.02) * 1000)
    expect(state.aiming).toBe(false)
    expect(pose[H_AIM]).toBe(0)
  })

  it('turns the torso and gives Special two distinct flash and recoil beats', () => {
    const state = createHarryActionState()
    expect(startHarryAction(state, 'special', 5000)).toBe(true)
    at(state, 5310)
    const firstFlash = pose[H_FLASH]
    const firstRecoil = pose[H_RECOIL]
    const firstYaw = pose[H_TORSO_YAW]
    expect(firstFlash).toBeGreaterThan(0.5)
    expect(firstRecoil).toBeGreaterThan(0.5)
    at(state, 5500)
    expect(pose[H_FLASH]).toBe(0)
    expect(pose[H_RECOIL]).toBe(0)
    at(state, 5730)
    expect(pose[H_FLASH]).toBeGreaterThan(0.5)
    expect(pose[H_RECOIL]).toBeGreaterThan(0.5)
    expect(Math.sign(pose[H_TORSO_YAW])).not.toBe(Math.sign(firstYaw))
    expect(pose[H_SPECIAL]).toBe(1)
    at(state, 5000 + (HARRY_SPECIAL_TOTAL + 0.02) * 1000)
    expect(state.action).toBe('none')
    expect(pose[H_FLASH]).toBe(0)
    expect(pose[H_TORSO_YAW]).toBe(0)
  })
})

it('shows Harry\'s four action buttons only in the city when he is selected and free to act', () => {
  expect(harryHudActions({ selected: false, available: true, aiming: false, busy: false }))
    .toEqual({ visible: false, aimPressed: false, aimDisabled: true, fireDisabled: true, reloadDisabled: true, specialDisabled: true })
  expect(harryHudActions({ selected: true, available: false, aiming: true, busy: false }))
    .toEqual({ visible: false, aimPressed: true, aimDisabled: true, fireDisabled: true, reloadDisabled: true, specialDisabled: true })
  expect(harryHudActions({ selected: true, available: true, aiming: false, busy: false }))
    .toEqual({ visible: true, aimPressed: false, aimDisabled: false, fireDisabled: false, reloadDisabled: false, specialDisabled: false })
  expect(harryHudActions({ selected: true, available: true, aiming: true, busy: true }))
    .toEqual({ visible: true, aimPressed: true, aimDisabled: true, fireDisabled: true, reloadDisabled: true, specialDisabled: true })
})
